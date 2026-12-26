import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { getAdminDb, hasServiceAccountCredentials } from '../lib/firebaseAdmin.js';

const TOKEN_REGEX = /^[a-f0-9]{24,64}$/;

export interface ProgressShareTokenRecord {
  token: string;
  uid: string;
  createdAt: string;
  active: boolean;
  revokedAt?: string | null;
}

export interface ProgressShareCompetencies {
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  c5: number;
}

export interface ProgressShareEssayInput {
  id: string;
  themeTitle?: string;
  gradedAt?: string | null;
  submittedAt?: string | null;
  totalScore?: number;
  gradedBy?: 'ai' | 'human';
  scores?: Partial<ProgressShareCompetencies> | null;
}

export interface ProgressShareEssayItem {
  id: string;
  themeTitle: string;
  gradedAt: string;
  totalScore: number;
  gradedBy: 'ai' | 'human';
  scores: ProgressShareCompetencies;
}

export interface ProgressSharePublicPayload {
  studentFirstName: string;
  goalScore: number | null;
  totalGraded: number;
  averageScore: number | null;
  bestScore: number | null;
  latestCompetencies: ProgressShareCompetencies | null;
  essays: ProgressShareEssayItem[];
  updatedAt: string;
}

export interface ProgressShareStore {
  getActiveByUid(uid: string): Promise<ProgressShareTokenRecord | null>;
  createOrReuse(uid: string, createdAt: string): Promise<ProgressShareTokenRecord>;
  revokeByUid(uid: string, revokedAt: string): Promise<void>;
  getByToken(token: string): Promise<ProgressShareTokenRecord | null>;
  getStudentProfile(uid: string): Promise<{ name?: string | null; goalScore?: string | number | null } | null>;
  getGradedEssays(uid: string): Promise<ProgressShareEssayInput[]>;
}

function generateShareToken(): string {
  return randomBytes(16).toString('hex');
}

function extractFirstName(rawName: unknown): string {
  if (typeof rawName !== 'string') return 'Estudante';
  const trimmed = rawName.trim();
  if (!trimmed) return 'Estudante';
  return trimmed.split(/\s+/)[0] || 'Estudante';
}

function parseGoalScore(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 && raw <= 1000) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const match = raw.match(/\d{3,4}/);
    if (match) {
      const value = Number(match[0]);
      if (Number.isFinite(value) && value >= 0 && value <= 1000) {
        return value;
      }
    }
  }
  return null;
}

function normalizeScores(raw: Partial<ProgressShareCompetencies> | null | undefined): ProgressShareCompetencies {
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    c1: num(raw?.c1),
    c2: num(raw?.c2),
    c3: num(raw?.c3),
    c4: num(raw?.c4),
    c5: num(raw?.c5),
  };
}

function buildPublicSummary(
  student: { name?: string | null; goalScore?: string | number | null } | null,
  rawEssays: ProgressShareEssayInput[],
  nowIso: string
): ProgressSharePublicPayload {
  const sorted = [...rawEssays].sort((a, b) => {
    const da = a.gradedAt || a.submittedAt || '';
    const db = b.gradedAt || b.submittedAt || '';
    return db.localeCompare(da);
  });

  const normalizedEssays: ProgressShareEssayItem[] = sorted.map((essay) => {
    const scores = normalizeScores(essay.scores);
    const totalScore =
      typeof essay.totalScore === 'number' && Number.isFinite(essay.totalScore)
        ? essay.totalScore
        : scores.c1 + scores.c2 + scores.c3 + scores.c4 + scores.c5;
    return {
      id: essay.id,
      themeTitle: typeof essay.themeTitle === 'string' && essay.themeTitle.trim()
        ? essay.themeTitle.trim()
        : 'Tema sem título',
      gradedAt: essay.gradedAt || essay.submittedAt || nowIso,
      totalScore,
      gradedBy: essay.gradedBy === 'human' ? 'human' : 'ai',
      scores,
    };
  });

  const totalGraded = normalizedEssays.length;
  const averageScore =
    totalGraded > 0
      ? Math.round(normalizedEssays.reduce((sum, item) => sum + item.totalScore, 0) / totalGraded)
      : null;
  const bestScore =
    totalGraded > 0 ? Math.max(...normalizedEssays.map((item) => item.totalScore)) : null;
  const latestCompetencies = totalGraded > 0 ? normalizedEssays[0].scores : null;
  const recentEssays = normalizedEssays.slice(0, 20);
  const updatedAt = recentEssays[0]?.gradedAt || nowIso;

  return {
    studentFirstName: extractFirstName(student?.name),
    goalScore: parseGoalScore(student?.goalScore),
    totalGraded,
    averageScore,
    bestScore,
    latestCompetencies,
    essays: recentEssays,
    updatedAt,
  };
}

export class InMemoryProgressShareStore implements ProgressShareStore {
  private tokens = new Map<string, ProgressShareTokenRecord>();
  private users = new Map<string, { name?: string | null; goalScore?: string | number | null; email?: string }>();
  private essays = new Map<string, Array<ProgressShareEssayInput & { status?: string; text?: string }>>();

  seedUser(
    uid: string,
    profile: { name?: string | null; goalScore?: string | number | null; email?: string }
  ) {
    this.users.set(uid, profile);
  }

  seedEssay(uid: string, essay: ProgressShareEssayInput & { status?: string; text?: string }) {
    const list = this.essays.get(uid) ?? [];
    list.push(essay);
    this.essays.set(uid, list);
  }

  async getActiveByUid(uid: string): Promise<ProgressShareTokenRecord | null> {
    for (const record of this.tokens.values()) {
      if (record.uid === uid && record.active) {
        return { ...record };
      }
    }
    return null;
  }

  async createOrReuse(uid: string, createdAt: string): Promise<ProgressShareTokenRecord> {
    const existing = await this.getActiveByUid(uid);
    if (existing) return existing;
    const token = generateShareToken();
    const record: ProgressShareTokenRecord = {
      token,
      uid,
      createdAt,
      active: true,
    };
    this.tokens.set(token, record);
    return { ...record };
  }

  async revokeByUid(uid: string, revokedAt: string): Promise<void> {
    for (const [token, record] of this.tokens.entries()) {
      if (record.uid === uid && record.active) {
        this.tokens.set(token, { ...record, active: false, revokedAt });
      }
    }
  }

  async getByToken(token: string): Promise<ProgressShareTokenRecord | null> {
    const record = this.tokens.get(token);
    return record ? { ...record } : null;
  }

  async getStudentProfile(uid: string) {
    const profile = this.users.get(uid);
    if (!profile) return null;
    return { name: profile.name ?? null, goalScore: profile.goalScore ?? null };
  }

  async getGradedEssays(uid: string): Promise<ProgressShareEssayInput[]> {
    const list = this.essays.get(uid) ?? [];
    return list
      .filter((essay) => !essay.status || essay.status === 'graded')
      .map((essay) => ({
        id: essay.id,
        themeTitle: essay.themeTitle,
        gradedAt: essay.gradedAt,
        submittedAt: essay.submittedAt,
        totalScore: essay.totalScore,
        gradedBy: essay.gradedBy,
        scores: essay.scores,
      }));
  }
}

export class FirestoreProgressShareStore implements ProgressShareStore {
  private get db() {
    return getAdminDb();
  }

  async getActiveByUid(uid: string): Promise<ProgressShareTokenRecord | null> {
    const snap = await this.db
      .collection('progressShares')
      .where('uid', '==', uid)
      .where('active', '==', true)
      .limit(1)
      .get();

    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    const data = docSnap.data() as { uid?: string; createdAt?: string; active?: boolean; revokedAt?: string | null };
    return {
      token: docSnap.id,
      uid: data.uid || uid,
      createdAt: data.createdAt || new Date().toISOString(),
      active: data.active === true,
      revokedAt: data.revokedAt ?? null,
    };
  }

  async createOrReuse(uid: string, createdAt: string): Promise<ProgressShareTokenRecord> {
    const existing = await this.getActiveByUid(uid);
    if (existing) return existing;

    const token = generateShareToken();
    const record = {
      uid,
      createdAt,
      active: true,
    };
    await this.db.collection('progressShares').doc(token).set(record);
    return { token, ...record };
  }

  async revokeByUid(uid: string, revokedAt: string): Promise<void> {
    const snap = await this.db
      .collection('progressShares')
      .where('uid', '==', uid)
      .where('active', '==', true)
      .get();

    if (snap.empty) return;
    const batch = this.db.batch();
    for (const docSnap of snap.docs) {
      batch.set(docSnap.ref, { active: false, revokedAt }, { merge: true });
    }
    await batch.commit();
  }

  async getByToken(token: string): Promise<ProgressShareTokenRecord | null> {
    const snap = await this.db.collection('progressShares').doc(token).get();
    if (!snap.exists) return null;
    const data = snap.data() as { uid?: string; createdAt?: string; active?: boolean; revokedAt?: string | null };
    if (!data?.uid) return null;
    return {
      token: snap.id,
      uid: data.uid,
      createdAt: data.createdAt || '',
      active: data.active === true,
      revokedAt: data.revokedAt ?? null,
    };
  }

  async getStudentProfile(uid: string) {
    const snap = await this.db.collection('users').doc(uid).get();
    if (!snap.exists) return null;
    const data = snap.data() as { name?: string | null; goalScore?: string | number | null } | undefined;
    return {
      name: data?.name ?? null,
      goalScore: data?.goalScore ?? null,
    };
  }

  async getGradedEssays(uid: string): Promise<ProgressShareEssayInput[]> {
    const snap = await this.db
      .collection('essays')
      .where('studentId', '==', uid)
      .where('status', '==', 'graded')
      .get();

    return snap.docs.map((docSnap) => {
      const data = docSnap.data() as {
        themeTitle?: string;
        gradedAt?: string | null;
        submittedAt?: string | null;
        totalScore?: number;
        gradedBy?: 'ai' | 'human';
        scores?: Partial<ProgressShareCompetencies> | null;
      };
      return {
        id: docSnap.id,
        themeTitle: data.themeTitle,
        gradedAt: data.gradedAt ?? null,
        submittedAt: data.submittedAt ?? null,
        totalScore: data.totalScore,
        gradedBy: data.gradedBy,
        scores: data.scores ?? null,
      };
    });
  }
}

export interface ProgressShareRouterDeps {
  getStore?: () => ProgressShareStore;
  canUseAdminDb?: () => boolean;
  enableRateLimit?: boolean;
  now?: () => Date;
}

export function createProgressShareRouters(deps: ProgressShareRouterDeps = {}) {
  const publicShareRouter = Router();
  const protectedShareRouter = Router();

  const canUseDb =
    deps.canUseAdminDb ?? (deps.getStore ? () => true : hasServiceAccountCredentials);
  const getStore = deps.getStore ?? (() => new FirestoreProgressShareStore());
  const useRateLimit = deps.enableRateLimit ?? true;
  const now = deps.now ?? (() => new Date());

  const publicLimiter = useRateLimit
    ? rateLimit({
        windowMs: 60 * 1000,
        max: 30,
        keyGenerator: (req: Request) => req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas requisições. Aguarde um minuto e tente novamente.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  // GET /api/progress-share/view/:token — rota pública sem login
  publicShareRouter.get('/:token', publicLimiter, async (req: Request, res: Response) => {
    const token = String(req.params.token || '').trim().toLowerCase();
    if (!TOKEN_REGEX.test(token)) {
      return res.status(404).json({ error: 'Link de acompanhamento não encontrado ou inválido.' });
    }

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      const store = getStore();
      const record = await store.getByToken(token);
      if (!record || !record.active) {
        return res.status(404).json({ error: 'Link de acompanhamento não encontrado ou revogado.' });
      }

      const [student, essays] = await Promise.all([
        store.getStudentProfile(record.uid),
        store.getGradedEssays(record.uid),
      ]);

      const payload = buildPublicSummary(student, essays, now().toISOString());
      return res.json(payload);
    } catch (error) {
      console.error('GET /api/progress-share/view/:token error:', error);
      return res.status(500).json({ error: 'Não foi possível carregar o painel de evolução.' });
    }
  });

  // GET /api/progress-share/mine — protegido
  protectedShareRouter.get('/mine', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      const activeRecord = await getStore().getActiveByUid(uid);
      if (!activeRecord || !activeRecord.active) {
        return res.json({
          active: false,
          token: null,
          sharePath: null,
          createdAt: null,
        });
      }

      return res.json({
        active: true,
        token: activeRecord.token,
        sharePath: `/evolucao/${activeRecord.token}`,
        createdAt: activeRecord.createdAt,
      });
    } catch (error) {
      console.error('GET /api/progress-share/mine error:', error);
      return res.status(500).json({ error: 'Não foi possível consultar o link de compartilhamento.' });
    }
  });

  // POST /api/progress-share — cria ou reutiliza token ativo
  protectedShareRouter.post('/', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      const record = await getStore().createOrReuse(uid, now().toISOString());
      return res.json({
        active: true,
        token: record.token,
        sharePath: `/evolucao/${record.token}`,
        createdAt: record.createdAt,
      });
    } catch (error) {
      console.error('POST /api/progress-share error:', error);
      return res.status(500).json({ error: 'Não foi possível gerar o link de compartilhamento.' });
    }
  });

  // DELETE /api/progress-share — revoga tokens ativos do usuário
  protectedShareRouter.delete('/', async (req: Request, res: Response) => {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Não autorizado.' });

    if (!canUseDb()) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
      });
    }

    try {
      await getStore().revokeByUid(uid, now().toISOString());
      return res.json({ active: false });
    } catch (error) {
      console.error('DELETE /api/progress-share error:', error);
      return res.status(500).json({ error: 'Não foi possível revogar o link de compartilhamento.' });
    }
  });

  return { publicShareRouter, protectedShareRouter };
}
