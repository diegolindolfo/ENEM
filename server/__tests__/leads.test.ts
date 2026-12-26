import { createHash } from 'node:crypto';
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import type { ServerUserRole } from '../middleware/auth';

interface StoredWrite {
  collection: string;
  docId: string;
  data: Record<string, unknown>;
  options?: { merge?: boolean };
}

function createFakeFirestore(initial: Record<string, Record<string, Record<string, unknown>>> = {}) {
  const collections = new Map<string, Map<string, Record<string, unknown>>>();
  for (const [colName, docs] of Object.entries(initial)) {
    const map = new Map<string, Record<string, unknown>>();
    for (const [id, data] of Object.entries(docs)) {
      map.set(id, { ...data });
    }
    collections.set(colName, map);
  }

  const writes: StoredWrite[] = [];

  const getColMap = (name: string) => {
    let map = collections.get(name);
    if (!map) {
      map = new Map();
      collections.set(name, map);
    }
    return map;
  };

  const applyWrite = (
    colName: string,
    docId: string,
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ) => {
    writes.push({ collection: colName, docId, data, options });
    const map = getColMap(colName);
    const prev = options?.merge ? map.get(docId) ?? {} : {};
    map.set(docId, { ...prev, ...data });
  };

  const makeDocRef = (colName: string, docId: string) => ({
    _colName: colName,
    _docId: docId,
    get: vi.fn(async () => {
      const existing = getColMap(colName).get(docId);
      return {
        exists: existing !== undefined,
        data: () => (existing ? { ...existing } : undefined),
      };
    }),
    set: vi.fn(async (data: Record<string, unknown>, options?: { merge?: boolean }) => {
      applyWrite(colName, docId, data, options);
    }),
  });

  const db = {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((docId: string) => makeDocRef(colName, docId)),
    })),
    runTransaction: vi.fn(async <T>(fn: (tx: {
      get: (ref: ReturnType<typeof makeDocRef>) => Promise<{ exists: boolean; data: () => Record<string, unknown> | undefined }>;
      set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, options?: { merge?: boolean }) => void;
    }) => Promise<T>) => {
      const tx = {
        get: async (ref: ReturnType<typeof makeDocRef>) => {
          const existing = getColMap(ref._colName).get(ref._docId);
          return {
            exists: existing !== undefined,
            data: () => (existing ? { ...existing } : undefined),
          };
        },
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, options?: { merge?: boolean }) => {
          applyWrite(ref._colName, ref._docId, data, options);
        },
      };
      return fn(tx);
    }),
  };

  return { db, collections, writes };
}

function makeLeadsTestApp(initialDocs: Record<string, Record<string, Record<string, unknown>>> = {}) {
  const fake = createFakeFirestore(initialDocs);
  const app = createApp({
    authDeps: {
      verifyToken: async (token: string) => {
        if (token === 'token-student') {
          return { uid: 'u-student', email: 'aluno@example.com', email_verified: true };
        }
        throw new Error('Invalid token');
      },
      resolveRole: async (): Promise<ServerUserRole> => 'student',
    },
    leadsDeps: {
      enableRateLimit: false,
      canUseAdminDb: () => true,
      getDb: () => fake.db as unknown as ReturnType<typeof import('../lib/firebaseAdmin').getAdminDb>,
      now: () => new Date('2026-05-10T12:00:00.000Z'),
    },
  });

  return { app, ...fake };
}

describe('POST /api/leads & POST /api/me/acquisition', () => {
  describe('POST /api/leads', () => {
    it('rejeita com 400 quando consent está ausente ou falso', async () => {
      const { app, writes } = makeLeadsTestApp();

      const resMissing = await request(app).post('/api/leads').send({
        email: 'estudante@example.com',
        interest: 'tema_semana',
      });
      expect(resMissing.status).toBe(400);

      const resFalse = await request(app).post('/api/leads').send({
        email: 'estudante@example.com',
        interest: 'tema_semana',
        consent: false,
      });
      expect(resFalse.status).toBe(400);
      expect(writes).toHaveLength(0);
    });

    it('rejeita com 400 quando email e whatsapp são inválidos ou ausentes', async () => {
      const { app, writes } = makeLeadsTestApp();

      const resNone = await request(app).post('/api/leads').send({
        interest: 'tema_semana',
        consent: true,
      });
      expect(resNone.status).toBe(400);

      const resBadEmail = await request(app).post('/api/leads').send({
        email: 'email-invalido',
        interest: 'tema_semana',
        consent: true,
      });
      expect(resBadEmail.status).toBe(400);

      const resBadWa = await request(app).post('/api/leads').send({
        whatsapp: '(11) 999',
        interest: 'tema_semana',
        consent: true,
      });
      expect(resBadWa.status).toBe(400);

      const resBadInterest = await request(app).post('/api/leads').send({
        email: 'estudante@example.com',
        interest: 'outro_invalido',
        consent: true,
      });
      expect(resBadInterest.status).toBe(400);

      expect(writes).toHaveLength(0);
    });

    it('responde 200 silenciosamente sem chamar Firestore quando honeypot website vem preenchido', async () => {
      const { app, db, writes } = makeLeadsTestApp();

      const res = await request(app).post('/api/leads').send({
        email: 'bot@spam.com',
        interest: 'tema_semana',
        consent: true,
        website: 'https://spam.example',
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(db.collection).not.toHaveBeenCalled();
      expect(writes).toHaveLength(0);
    });

    it('grava email válido com docId sha256 deduplicado e retorna apenas { ok: true }', async () => {
      const { app, writes } = makeLeadsTestApp();
      const expectedHash = createHash('sha256').update('estudante@example.com').digest('hex');

      const res = await request(app).post('/api/leads').send({
        email: '  Estudante@Example.com  ',
        name: 'Maria',
        interest: 'tema_semana',
        consent: true,
        acquisition: {
          first: { utm_source: 'instagram', landing: '/', invalid_key: 'ignored' },
        },
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(writes).toHaveLength(1);
      expect(writes[0].collection).toBe('leads');
      expect(writes[0].docId).toBe(expectedHash);
      expect(writes[0].options).toEqual({ merge: true });
      expect(writes[0].data.email).toBe('estudante@example.com');
      expect(writes[0].data.name).toBe('Maria');
      expect(writes[0].data.consent).toBe(true);
      expect(writes[0].data.consentAt).toBe('2026-05-10T12:00:00.000Z');
      expect(writes[0].data.createdAt).toBeDefined();
      expect(writes[0].data.updatedAt).toBeDefined();
      expect(writes[0].data.interests).toBeDefined();
      expect(writes[0].data.acquisition).toEqual({
        first: { utm_source: 'instagram', landing: '/' },
      });

      // Segundo envio do mesmo email não sobrescreve createdAt nem vaza dados
      const res2 = await request(app).post('/api/leads').send({
        email: 'estudante@example.com',
        interest: 'repertorios_pdf',
        consent: true,
      });

      expect(res2.status).toBe(200);
      expect(res2.body).toEqual({ ok: true });
      expect(writes).toHaveLength(2);
      expect(writes[1].docId).toBe(expectedHash);
      expect(writes[1].data.createdAt).toBeUndefined();
    });

    it('normaliza whatsapp com máscara (11) 99999-8888 para 11999998888 e grava em wa:11999998888', async () => {
      const { app, writes } = makeLeadsTestApp();

      const res = await request(app).post('/api/leads').send({
        whatsapp: '(11) 99999-8888',
        interest: 'diagnostico',
        consent: true,
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(writes).toHaveLength(1);
      expect(writes[0].collection).toBe('leads');
      expect(writes[0].docId).toBe('wa:11999998888');
      expect(writes[0].options).toEqual({ merge: true });
      expect(writes[0].data.whatsapp).toBe('11999998888');
      expect(writes[0].data.email).toBeUndefined();
    });

    it('aceita interest com_professor_waitlist para lista de espera do plano Com Professor', async () => {
      const { app, writes } = makeLeadsTestApp();

      const res = await request(app).post('/api/leads').send({
        email: 'espera@example.com',
        name: 'João Espera',
        interest: 'com_professor_waitlist',
        consent: true,
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
      expect(writes).toHaveLength(1);
      expect(writes[0].collection).toBe('leads');
      expect(writes[0].data.email).toBe('espera@example.com');
    });
  });

  describe('POST /api/leads/unsubscribe', () => {
    it('rejeita com 400 quando nenhum contato é informado ou contato é inválido', async () => {
      const { app, writes } = makeLeadsTestApp();

      const resEmpty = await request(app).post('/api/leads/unsubscribe').send({});
      expect(resEmpty.status).toBe(400);

      const resBadEmail = await request(app)
        .post('/api/leads/unsubscribe')
        .send({ email: 'nao-e-email' });
      expect(resBadEmail.status).toBe(400);

      const resBadWa = await request(app)
        .post('/api/leads/unsubscribe')
        .send({ whatsapp: '123' });
      expect(resBadWa.status).toBe(400);

      expect(writes).toHaveLength(0);
    });

    it('marca consent=false e unsubscribedAt para lead existente por e-mail', async () => {
      const email = 'sair@example.com';
      const docId = createHash('sha256').update(email).digest('hex');
      const { app, collections, writes } = makeLeadsTestApp({
        leads: {
          [docId]: { email, consent: true, interests: ['tema_semana'] },
        },
      });

      const res = await request(app)
        .post('/api/leads/unsubscribe')
        .send({ email: '  Sair@Example.com ' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true, unsubscribed: true });
      expect(writes).toHaveLength(1);
      expect(writes[0].collection).toBe('leads');
      expect(writes[0].docId).toBe(docId);
      expect(writes[0].options).toEqual({ merge: true });

      const updated = collections.get('leads')?.get(docId);
      expect(updated?.consent).toBe(false);
      expect(updated?.unsubscribedAt).toBe('2026-05-10T12:00:00.000Z');
    });

    it('marca consent=false e unsubscribedAt por WhatsApp e retorna ok mesmo se contato não existir', async () => {
      const { app, collections, writes } = makeLeadsTestApp({
        leads: {
          'wa:11988887777': { whatsapp: '11988887777', consent: true },
        },
      });

      const resExisting = await request(app)
        .post('/api/leads/unsubscribe')
        .send({ whatsapp: '(11) 98888-7777' });

      expect(resExisting.status).toBe(200);
      expect(resExisting.body).toEqual({ ok: true, unsubscribed: true });
      expect(writes).toHaveLength(1);
      expect(collections.get('leads')?.get('wa:11988887777')?.consent).toBe(false);
      expect(collections.get('leads')?.get('wa:11988887777')?.unsubscribedAt).toBe(
        '2026-05-10T12:00:00.000Z'
      );

      // Contato inexistente retorna 200 sem criar documento nem vazar existência
      const resMissing = await request(app)
        .post('/api/leads/unsubscribe')
        .send({ email: 'naoexiste@example.com' });

      expect(resMissing.status).toBe(200);
      expect(resMissing.body).toEqual({ ok: true, unsubscribed: true });
      expect(writes).toHaveLength(1);
    });
  });

  describe('POST /api/me/acquisition', () => {
    it('exige autenticação (401 sem token)', async () => {
      const { app } = makeLeadsTestApp();
      const res = await request(app)
        .post('/api/me/acquisition')
        .send({ first: { utm_source: 'google' } });
      expect(res.status).toBe(401);
    });

    it('sanitiza campos permitidos (<=200 chars), grava na 1ª vez e nunca sobrescreve', async () => {
      const { app, collections, writes } = makeLeadsTestApp({
        users: {
          'u-student': { uid: 'u-student', email: 'aluno@example.com', role: 'student' },
        },
      });

      const longCampaign = 'c'.repeat(260);
      const res1 = await request(app)
        .post('/api/me/acquisition')
        .set('Authorization', 'Bearer token-student')
        .send({
          first: {
            utm_source: '  tiktok  ',
            utm_campaign: longCampaign,
            ref: 'prof-ana',
            evilField: 'drop-me',
            numericField: 123,
          },
          last: {
            cupom: 'ENEM20',
            landing: '/planos',
          },
        });

      expect(res1.status).toBe(200);
      expect(res1.body).toEqual({ ok: true, saved: true });
      expect(writes).toHaveLength(1);
      expect(writes[0].collection).toBe('users');
      expect(writes[0].docId).toBe('u-student');

      const savedDoc = collections.get('users')?.get('u-student') as {
        acquisition?: { first?: Record<string, string>; last?: Record<string, string>; savedAt?: string };
      };
      expect(savedDoc?.acquisition?.first).toEqual({
        utm_source: 'tiktok',
        utm_campaign: 'c'.repeat(200),
        ref: 'prof-ana',
      });
      expect(savedDoc?.acquisition?.last).toEqual({
        cupom: 'ENEM20',
        landing: '/planos',
      });
      expect(savedDoc?.acquisition?.savedAt).toBe('2026-05-10T12:00:00.000Z');

      // Segunda tentativa NÃO deve sobrescrever
      const res2 = await request(app)
        .post('/api/me/acquisition')
        .set('Authorization', 'Bearer token-student')
        .send({
          first: { utm_source: 'should-not-overwrite' },
        });

      expect(res2.status).toBe(200);
      expect(res2.body).toEqual({ ok: true, saved: false });
      expect(writes).toHaveLength(1);
      expect(savedDoc?.acquisition?.first?.utm_source).toBe('tiktok');
    });
  });
});
