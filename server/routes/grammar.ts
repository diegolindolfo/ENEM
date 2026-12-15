import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { checkGrammarWithLanguageTool } from '../lib/languageTool.js';

const grammarSchema = z.object({
  text: z.string().max(15000),
});

export interface GrammarRouterDeps {
  checkFn?: typeof checkGrammarWithLanguageTool;
  enableRateLimit?: boolean;
}

export function createGrammarRouter(deps: GrammarRouterDeps = {}) {
  const router = Router();
  const check = deps.checkFn ?? checkGrammarWithLanguageTool;
  const useRateLimit = deps.enableRateLimit ?? true;

  const grammarLimiter = useRateLimit
    ? rateLimit({
        windowMs: 60 * 1000,
        max: 45,
        keyGenerator: (req: Request) => req.authUser?.uid || req.ip || 'anon',
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas verificações gramaticais em sequência. Aguarde um momento.' },
      })
    : (_req: Request, _res: Response, next: () => void) => next();

  router.post('/check', grammarLimiter, async (req, res) => {
    const parsed = grammarSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Texto inválido ou excede 15.000 caracteres.' });
    }

    const result = await check(parsed.data.text);
    return res.json(result);
  });

  return router;
}
