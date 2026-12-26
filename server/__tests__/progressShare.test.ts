import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { InMemoryProgressShareStore } from '../routes/progressShare';
import type { ServerUserRole } from '../middleware/auth';

function makeShareTestApp() {
  const store = new InMemoryProgressShareStore();
  store.seedUser('u-student', {
    name: 'Maria Clara Oliveira',
    email: 'maria.privado@example.com',
    goalScore: '920',
  });
  store.seedEssay('u-student', {
    id: 'essay-1',
    themeTitle: 'Desafios da educação digital no Brasil',
    status: 'graded',
    gradedAt: '2026-06-01T10:00:00.000Z',
    totalScore: 840,
    gradedBy: 'ai',
    text: 'TEXTO PRIVADO DA REDAÇÃO 1 QUE NÃO PODE VAZAR',
    scores: { c1: 160, c2: 160, c3: 160, c4: 200, c5: 160 },
  });
  store.seedEssay('u-student', {
    id: 'essay-2',
    themeTitle: 'Valorização do trabalho de cuidado',
    status: 'graded',
    gradedAt: '2026-06-10T15:30:00.000Z',
    totalScore: 920,
    gradedBy: 'human',
    text: 'TEXTO PRIVADO DA REDAÇÃO 2 QUE NÃO PODE VAZAR',
    scores: { c1: 180, c2: 200, c3: 180, c4: 180, c5: 180 },
  });
  store.seedEssay('u-student', {
    id: 'essay-pending',
    themeTitle: 'Redação ainda não corrigida',
    status: 'pending',
    submittedAt: '2026-06-12T08:00:00.000Z',
    totalScore: 0,
    text: 'TEXTO PENDENTE PRIVADO',
  });

  const app = createApp({
    authDeps: {
      verifyToken: async (token: string) => {
        if (token === 'token-student') {
          return { uid: 'u-student', email: 'maria.privado@example.com', email_verified: true };
        }
        throw new Error('Invalid token');
      },
      resolveRole: async (): Promise<ServerUserRole> => 'student',
    },
    progressShareDeps: {
      getStore: () => store,
      canUseAdminDb: () => true,
      enableRateLimit: false,
      now: () => new Date('2026-06-15T12:00:00.000Z'),
    },
  });

  return { app, store };
}

describe('Progress Share API (Painel do Responsável)', () => {
  it('exige autenticação nas rotas protegidas /mine, POST e DELETE', async () => {
    const { app } = makeShareTestApp();

    const r1 = await request(app).get('/api/progress-share/mine');
    const r2 = await request(app).post('/api/progress-share');
    const r3 = await request(app).delete('/api/progress-share');

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r3.status).toBe(401);
  });

  it('cria link, reutiliza token ativo, lê publicamente sem vazar dados privados e retorna 404 após revogação', async () => {
    const { app } = makeShareTestApp();
    const auth = { Authorization: 'Bearer token-student' };

    // Inicialmente não há link ativo
    const initialMine = await request(app).get('/api/progress-share/mine').set(auth);
    expect(initialMine.status).toBe(200);
    expect(initialMine.body).toEqual({
      active: false,
      token: null,
      sharePath: null,
      createdAt: null,
    });

    // Cria link
    const createRes = await request(app).post('/api/progress-share').set(auth);
    expect(createRes.status).toBe(200);
    expect(createRes.body.active).toBe(true);
    expect(createRes.body.token).toMatch(/^[a-f0-9]{32}$/);
    expect(createRes.body.sharePath).toBe(`/evolucao/${createRes.body.token}`);
    expect(createRes.body.createdAt).toBe('2026-06-15T12:00:00.000Z');

    const token = createRes.body.token as string;

    // Chamada subsequente reutiliza o mesmo token ativo
    const createAgain = await request(app).post('/api/progress-share').set(auth);
    expect(createAgain.status).toBe(200);
    expect(createAgain.body.token).toBe(token);

    // Consulta /mine retorna o token ativo
    const mineActive = await request(app).get('/api/progress-share/mine').set(auth);
    expect(mineActive.status).toBe(200);
    expect(mineActive.body).toEqual({
      active: true,
      token,
      sharePath: `/evolucao/${token}`,
      createdAt: '2026-06-15T12:00:00.000Z',
    });

    // Leitura pública sem autenticação
    const publicRes = await request(app).get(`/api/progress-share/view/${token}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body).toEqual({
      studentFirstName: 'Maria',
      goalScore: 920,
      totalGraded: 2,
      averageScore: 880,
      bestScore: 920,
      latestCompetencies: { c1: 180, c2: 200, c3: 180, c4: 180, c5: 180 },
      essays: [
        {
          id: 'essay-2',
          themeTitle: 'Valorização do trabalho de cuidado',
          gradedAt: '2026-06-10T15:30:00.000Z',
          totalScore: 920,
          gradedBy: 'human',
          scores: { c1: 180, c2: 200, c3: 180, c4: 180, c5: 180 },
        },
        {
          id: 'essay-1',
          themeTitle: 'Desafios da educação digital no Brasil',
          gradedAt: '2026-06-01T10:00:00.000Z',
          totalScore: 840,
          gradedBy: 'ai',
          scores: { c1: 160, c2: 160, c3: 160, c4: 200, c5: 160 },
        },
      ],
      updatedAt: '2026-06-10T15:30:00.000Z',
    });

    // Garantir que nenhum dado sensível vazou no JSON
    const serialized = JSON.stringify(publicRes.body);
    expect(serialized).not.toContain('maria.privado@example.com');
    expect(serialized).not.toContain('u-student');
    expect(serialized).not.toContain('TEXTO PRIVADO');
    expect(serialized).not.toContain('billing');
    expect(publicRes.body).not.toHaveProperty('email');
    expect(publicRes.body).not.toHaveProperty('uid');

    // Token inválido retorna 404
    const invalidRes = await request(app).get('/api/progress-share/view/token-invalido');
    expect(invalidRes.status).toBe(404);

    // Revoga link
    const revokeRes = await request(app).delete('/api/progress-share').set(auth);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body).toEqual({ active: false });

    // Após revogação, leitura pública retorna 404 e /mine retorna active: false
    const afterRevokePublic = await request(app).get(`/api/progress-share/view/${token}`);
    expect(afterRevokePublic.status).toBe(404);

    const afterRevokeMine = await request(app).get('/api/progress-share/mine').set(auth);
    expect(afterRevokeMine.status).toBe(200);
    expect(afterRevokeMine.body.active).toBe(false);
    expect(afterRevokeMine.body.token).toBeNull();
  });
});
