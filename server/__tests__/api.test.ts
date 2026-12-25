import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import type { Request } from 'express';
import { createApp } from '../app';
import { getGeminiClient } from '../lib/gemini';
import type { ServerUserRole } from '../middleware/auth';

function makeTestApp(options: {
  aiMockResponse?: object;
  onAiRequest?: (req: Request) => void;
  onSendMail?: (mail: { from: string; to?: string; bcc?: string[]; subject: string; html: string }) => void;
} = {}) {
  const sendMailSpy = vi.fn(async (mail) => {
    options.onSendMail?.(mail);
    return { messageId: 'mock-msg-id' };
  });

  const generateContentMock = vi.fn(async () => ({
    text: JSON.stringify(
      options.aiMockResponse || {
        qualidade_estrutura_sintatica: 'excelente',
        falhas_sintaticas: [],
        desvios_identificados: [],
        abordagem_tema: 'completa',
        tipo_textual: 'dissertativo_argumentativo',
        aglomerado_caotico_palavras: false,
        qtd_partes_texto: 3,
        partes_embrionarias_indices: [],
        conclusao_finalizada_ideia_incompleta: false,
        copia_excessiva_motivadores: false,
        repertorios: [
          {
            trecho_citado: 'Constituição Federal de 1988',
            fonte_ou_area: 'Legislação',
            legitimado: true,
            pertinente: true,
            uso_produtivo: true,
            baseado_textos_motivadores: false,
          },
        ],
        qualidade_projeto_texto: 'estrategico',
        desenvolvimento_argumentativo: 'todo_texto',
        possui_contradicao_grave: false,
        presenca_coesivos: 'expressiva',
        conectivos_interparagrafos_contagem: 3,
        inadequacoes_coesivas: [],
        repeticoes_excessivas_palavras: [],
        eh_monobloco: false,
        proposta_intervencao: {
          agente: { trecho: 'Ministério da Educação', valido: true },
          acao: { trecho: 'implementar oficinas digitais', valido: true },
          meio_modo: { trecho: 'por meio de parcerias escolares', valido: true },
          efeito: { trecho: 'a fim de reduzir a desigualdade', valido: true },
          detalhamento: { trecho: 'com acompanhamento pedagógico semestral', valido: true },
          eh_estrutura_condicional: false,
          desrespeita_direitos_humanos: false,
          nao_relacionada_ao_assunto: false,
        },
        anulacao_detectada: { houve_anulacao: false },
      }
    ),
    usageMetadata: {
      promptTokenCount: 120,
      candidatesTokenCount: 80,
      totalTokenCount: 200,
    },
    candidates: [{ groundingMetadata: { groundingChunks: [] } }],
  }));

  const app = createApp({
    authDeps: {
      verifyToken: async (token: string) => {
        if (token === 'token-student') {
          return { uid: 'u-student', email: 'aluno@example.com', email_verified: true };
        }
        if (token === 'token-corrector') {
          return { uid: 'u-corrector', email: 'prof@example.com', email_verified: true };
        }
        if (token === 'token-admin') {
          return { uid: 'u-admin', email: 'admin@example.com', email_verified: true };
        }
        throw new Error('Invalid token');
      },
      resolveRole: async (uid: string): Promise<ServerUserRole> => {
        if (uid === 'u-admin') return 'admin';
        if (uid === 'u-corrector') return 'corrector';
        return 'student';
      },
    },
    aiDeps: {
      enableRateLimit: false,
      canUseAdminDb: () => false,
      getAiClient: (req: Request) => {
        options.onAiRequest?.(req);
        return {
          models: { generateContent: generateContentMock },
          chats: {
            create: () => ({
              sendMessage: async () => ({ text: 'Resposta do tutor IA.' }),
            }),
          },
        } as any;
      },
    },
    grammarDeps: {
      enableRateLimit: false,
      checkFn: async () => ({ matches: [] }),
    },
    emailDeps: {
      enableRateLimit: false,
      sendMail: sendMailSpy,
    },
  });

  return { app, generateContentMock, sendMailSpy };
}

describe('Server API Security, RBAC & ENEM 2025 Integration', () => {
  const prevServerKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'server-secret-key-for-tests';
  });

  afterEach(() => {
    if (prevServerKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevServerKey;
  });

  it('GET /api/health retorna ok sem vazar dados ou prefixos de segredos', async () => {
    const { app } = makeTestApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeTypeOf('string');
    expect(res.body).not.toHaveProperty('geminiKeyPrefix');
    expect(res.body).not.toHaveProperty('hasGeminiKey');
    expect(res.body).not.toHaveProperty('hasApiKey');
  });

  it('bloqueia endpoints protegidos com 401 quando não autenticado', async () => {
    const { app } = makeTestApp();

    const r1 = await request(app).post('/api/ai/evaluate').send({ themePrompt: 'Tema' });
    const r2 = await request(app).post('/api/send-email').send({});
    const r3 = await request(app).post('/api/grammar/check').send({ text: 'Texto qualquer.' });

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r3.status).toBe(401);
  });

  it('bloqueia endpoints exclusivos de corretor/admin com 403 para aluno', async () => {
    const { app } = makeTestApp();
    const auth = { Authorization: 'Bearer token-student' };

    const r1 = await request(app).post('/api/ai/verify-repertoire').set(auth).send({ text: 'Bauman' });
    const r2 = await request(app)
      .post('/api/ai/quick-comment')
      .set(auth)
      .send({ text: 'trecho', issue: 'vírgula' });
    const r3 = await request(app)
      .post('/api/ai/pre-grade')
      .set(auth)
      .send({ text: 'Texto', themePrompt: 'Tema' });
    const r4 = await request(app)
      .post('/api/send-email')
      .set(auth)
      .send({
        type: 'essay_graded',
        to: 'a@b.com',
        studentName: 'Ana',
        themeTitle: 'Tema',
        totalScore: 900,
        essayId: 'e1',
      });

    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
    expect(r3.status).toBe(403);
    expect(r4.status).toBe(403);
  });

  it('POST /api/send-email rejeita HTML livre, escapa entidades XSS e respeita RBAC de admin/lotes', async () => {
    const { app, sendMailSpy } = makeTestApp();

    // Raw HTML livre rejeitado (400)
    const rawRes = await request(app)
      .post('/api/send-email')
      .set('Authorization', 'Bearer token-corrector')
      .send({ to: 'a@b.com', subject: 'Phish', html: '<script>alert(1)</script>' });
    expect(rawRes.status).toBe(400);

    // Corretor envia notificação padronizada com escape HTML
    const gradedRes = await request(app)
      .post('/api/send-email')
      .set('Authorization', 'Bearer token-corrector')
      .send({
        type: 'essay_graded',
        to: 'aluno@example.com',
        studentName: '<script>alert(1)</script>',
        themeTitle: 'Tema "Teste" & <tag>',
        totalScore: 920,
        essayId: 'essay-123',
      });
    expect(gradedRes.status).toBe(200);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    const sentHtml = sendMailSpy.mock.calls[0][0].html;
    expect(sentHtml).not.toContain('<script>');
    expect(sentHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    // Corretor tentando new_theme -> 403
    const forbiddenTheme = await request(app)
      .post('/api/send-email')
      .set('Authorization', 'Bearer token-corrector')
      .send({
        type: 'new_theme',
        bcc: ['a@example.com'],
        themeTitle: 'Novo Tema',
      });
    expect(forbiddenTheme.status).toBe(403);

    // Admin enviando new_theme para 65 emails -> 2 lotes (50 + 15)
    const emails65 = Array.from({ length: 65 }, (_, i) => `user${i}@example.com`);
    const adminRes = await request(app)
      .post('/api/send-email')
      .set('Authorization', 'Bearer token-admin')
      .send({
        type: 'new_theme',
        bcc: emails65,
        themeTitle: 'Inclusão Digital',
      });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.batchesSent).toBe(2);
    expect(sendMailSpy).toHaveBeenCalledTimes(3);
  });

  it('POST /api/ai/evaluate aplica pré-filtros custo-zero (branco e >=70% cópia) sem chamar Gemini', async () => {
    const { app, generateContentMock } = makeTestApp();
    const auth = { Authorization: 'Bearer token-student' };

    const blankRes = await request(app).post('/api/ai/evaluate').set(auth).send({
      modalidade: 'text',
      text: '   ',
      themePrompt: 'Educação no Brasil',
      mode: 'instant',
    });
    expect(blankRes.status).toBe(200);
    expect(blankRes.body.resultado.anulada).toBe(true);
    expect(blankRes.body.tokensUsage.totalTokens).toBe(0);
    expect(generateContentMock).not.toHaveBeenCalled();

    const motivators =
      'A persistência da desigualdade regional no saneamento básico brasileiro exige políticas públicas estruturantes urgentes.';
    const copyRes = await request(app).post('/api/ai/evaluate').set(auth).send({
      modalidade: 'text',
      text: motivators,
      themePrompt: 'Saneamento básico no Brasil',
      motivatingTexts: motivators,
      mode: 'instant',
    });
    expect(copyRes.status).toBe(200);
    expect(copyRes.body.resultado.anulada).toBe(true);
    expect(copyRes.body.resultado.motivo_anulacao).toBe('COPIA_MOTIVADORES');
    expect(copyRes.body.tokensUsage.totalTokens).toBe(0);
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('POST /api/ai/evaluate rejeita MIME inválido e calcula nota determinística em fluxo completo', async () => {
    const { app } = makeTestApp();

    const badMime = await request(app)
      .post('/api/ai/evaluate')
      .set('Authorization', 'Bearer token-student')
      .send({
        modalidade: 'handwritten_media',
        base64Data: 'AAAA',
        mimeType: 'application/x-msdownload',
        themePrompt: 'Tema válido',
        mode: 'instant',
      });
    expect(badMime.status).toBe(400);

    const essayText =
      'A Constituição Federal de 1988 assegura direitos fundamentais à cidadania brasileira.\n\n' +
      'Sob essa ótica, observa-se que o acesso à educação digital permanece desigual no país.\n\n' +
      'Portanto, cabe ao Ministério da Educação implementar oficinas digitais, por meio de parcerias escolares com acompanhamento pedagógico semestral, a fim de reduzir a desigualdade.';

    const okRes = await request(app)
      .post('/api/ai/evaluate')
      .set('Authorization', 'Bearer token-student')
      .send({
        modalidade: 'text',
        text: essayText,
        themePrompt: 'Democratização do acesso digital',
        mode: 'instant',
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.resultado.nota_total).toBe(1000);
    expect(okRes.body.legacyAnalysis.competencies.c5).toBe(200);
  });

  it('getGeminiClient ignora x-api-key para aluno e aceita para corretor/admin', () => {
    const studentReq = {
      authUser: { uid: 'u1', email: 'a@b.com', emailVerified: true, role: 'student' },
      headers: { 'x-api-key': 'student-injected-key' },
    } as unknown as Request;

    const correctorReq = {
      authUser: { uid: 'u2', email: 'c@b.com', emailVerified: true, role: 'corrector' },
      headers: { 'x-api-key': 'corrector-byok-key' },
    } as unknown as Request;

    const studentClient = getGeminiClient(studentReq) as unknown as { apiKey?: string };
    const correctorClient = getGeminiClient(correctorReq) as unknown as { apiKey?: string };

    expect(studentClient.apiKey).toBe('server-secret-key-for-tests');
    expect(correctorClient.apiKey).toBe('corrector-byok-key');
  });

  it('POST /api/ai/tutor-chat rejeita histórico inválido ou acima de 20 turnos', async () => {
    const { app } = makeTestApp();
    const oversizedHistory = Array.from({ length: 21 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'model',
      parts: [{ text: 'mensagem' }],
    }));

    const res = await request(app)
      .post('/api/ai/tutor-chat')
      .set('Authorization', 'Bearer token-student')
      .send({
        message: 'Como melhorar a C1?',
        history: oversizedHistory,
        context: { themePrompt: 'Tema' },
      });

    expect(res.status).toBe(400);
  });

  it('POST/GET/DELETE /api/essays/:essayId/audio respeita RBAC, validação e dono da redação', async () => {
    const audioRecords = new Map<string, any>();
    const essays = new Map<string, { studentId: string }>([
      ['essay-1', { studentId: 'u-student' }],
      ['essay-no-audio', { studentId: 'u-student' }],
    ]);

    const app = createApp({
      authDeps: {
        verifyToken: async (token: string) => {
          if (token === 'token-student') return { uid: 'u-student', email: 'a@x.com', email_verified: true };
          if (token === 'token-other') return { uid: 'u-other', email: 'b@x.com', email_verified: true };
          if (token === 'token-corrector') return { uid: 'u-corrector', email: 'p@x.com', email_verified: true };
          throw new Error('Invalid token');
        },
        resolveRole: async (uid: string): Promise<ServerUserRole> =>
          uid === 'u-corrector' ? 'corrector' : 'student',
      },
      essaysDeps: {
        canUseAdminDb: () => false,
        audioStore: {
          async getEssayMeta(essayId) {
            const found = essays.get(essayId);
            return found ? { exists: true, studentId: found.studentId } : { exists: false };
          },
          async getAudio(essayId) {
            return audioRecords.get(essayId) ?? null;
          },
          async saveAudio(essayId, record) {
            audioRecords.set(essayId, record);
          },
          async deleteAudio(essayId) {
            audioRecords.delete(essayId);
          },
        },
      },
    });

    const validPayload = {
      mimeType: 'audio/webm;codecs=opus',
      audioBase64: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEA',
      durationSeconds: 42,
    };

    // Aluno não pode subir áudio
    const studentPost = await request(app)
      .post('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-student')
      .send(validPayload);
    expect(studentPost.status).toBe(403);

    // MIME inválido rejeitado
    const badMime = await request(app)
      .post('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-corrector')
      .send({ ...validPayload, mimeType: 'application/pdf' });
    expect(badMime.status).toBe(400);

    // Payload acima do limite rejeitado
    const tooLarge = await request(app)
      .post('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-corrector')
      .send({ ...validPayload, audioBase64: 'A'.repeat(950_001) });
    expect(tooLarge.status).toBe(400);

    // Corretor salva áudio com sucesso
    const okPost = await request(app)
      .post('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-corrector')
      .send(validPayload);
    expect(okPost.status).toBe(200);
    expect(okPost.body.ok).toBe(true);
    expect(okPost.body.durationSeconds).toBe(42);

    // Outro aluno não pode ouvir
    const otherGet = await request(app)
      .get('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-other');
    expect(otherGet.status).toBe(403);

    // Dono da redação pode ouvir
    const ownerGet = await request(app)
      .get('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-student');
    expect(ownerGet.status).toBe(200);
    expect(ownerGet.body.mimeType).toBe('audio/webm;codecs=opus');
    expect(ownerGet.body.durationSeconds).toBe(42);

    // Redação sem áudio retorna 404
    const missingGet = await request(app)
      .get('/api/essays/essay-no-audio/audio')
      .set('Authorization', 'Bearer token-student');
    expect(missingGet.status).toBe(404);

    // Aluno não pode deletar áudio
    const studentDel = await request(app)
      .delete('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-student');
    expect(studentDel.status).toBe(403);

    // Corretor deleta áudio e GET subsequente retorna 404
    const okDel = await request(app)
      .delete('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-corrector');
    expect(okDel.status).toBe(200);
    const afterDelGet = await request(app)
      .get('/api/essays/essay-1/audio')
      .set('Authorization', 'Bearer token-student');
    expect(afterDelGet.status).toBe(404);
  });

  it('POST /api/ai/decision-checklist valida entrada, retorna Gemini Decision 2 e cai para fallback Flash em falha', async () => {
    const mockDecisionResult = {
      engine: 'gemini-decision-2' as const,
      modelUsed: 'gemini-decision-2',
      latencyMs: 135,
      isAppropriate: true,
      readiness: { level: 2 as const, label: 'Bom rascunho', score: 2.1, confidence: 0.8 },
      items: [],
      c5Count: 3,
      summary: { hasTheme: true, hasThesis: true, hasArguments: true, hasProposal: true },
    };

    let shouldFailDecision = false;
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
      aiDeps: {
        enableRateLimit: false,
        canUseAdminDb: () => false,
        decisionChecklistFn: async () => {
          if (shouldFailDecision) {
            throw new Error('DECISIONS_API_503');
          }
          return {
            result: mockDecisionResult,
            usage: { promptTokens: 400, candidatesTokens: 0, totalTokens: 400 },
          };
        },
        getAiClient: () =>
          ({
            models: {
              generateContent: vi.fn(async () => ({
                text: JSON.stringify({
                  isAppropriate: true,
                  hasTheme: true,
                  noTangency: true,
                  hasThesis: true,
                  hasArguments: true,
                  hasRepertoire: true,
                  repertoireAuthorial: true,
                  hasConnectives: true,
                  c5Agent: true,
                  c5Action: true,
                  c5Means: true,
                  c5Effect: true,
                  c5Detail: false,
                  c5HumanRights: true,
                  readinessLevel: 2,
                }),
                usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 60, totalTokenCount: 260 },
              })),
            },
          }) as any,
      },
    });

    const unauth = await request(app)
      .post('/api/ai/decision-checklist')
      .send({ text: 'Um texto com mais de trinta caracteres para testar autorização.' });
    expect(unauth.status).toBe(401);

    const tooShort = await request(app)
      .post('/api/ai/decision-checklist')
      .set('Authorization', 'Bearer token-student')
      .send({ text: 'Curto demais.' });
    expect(tooShort.status).toBe(400);

    const okRes = await request(app)
      .post('/api/ai/decision-checklist')
      .set('Authorization', 'Bearer token-student')
      .send({
        text: 'A Constituição Federal assegura o direito à cultura, mas ainda há desafios estruturais no ensino público brasileiro.',
        themePrompt: 'Valorização da herança africana',
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.engine).toBe('gemini-decision-2');
    expect(okRes.body.c5Count).toBe(3);

    shouldFailDecision = true;
    const fallbackRes = await request(app)
      .post('/api/ai/decision-checklist')
      .set('Authorization', 'Bearer token-student')
      .send({
        text: 'A Constituição Federal assegura o direito à cultura, mas ainda há desafios estruturais no ensino público brasileiro.',
        themePrompt: 'Valorização da herança africana',
      });
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.engine).toBe('gemini-flash-fallback');
    expect(fallbackRes.body.c5Count).toBe(4);
    expect(fallbackRes.body.readiness.level).toBe(2);
  });
});
