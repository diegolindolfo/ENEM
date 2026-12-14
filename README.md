# Enem AI — Plataforma de Correção de Redação ENEM 2025

Plataforma educacional SaaS para prática e correção de redações no padrão oficial **INEP 2025**, combinando um **Motor Neuro-Simbólico determinístico** com **revisão de corretores humanos** e gestão pedagógica completa.

## Principais Recursos

- **Motor Neuro-Simbólico ENEM 2025 (`src/lib/enem/`):**
  - A IA extrai exclusivamente evidências literais em JSON estrito (`temperature: 0`, `responseSchema`), enquanto o motor determinístico calcula os níveis **C1–C5 (0–200)**, aplica a **hierarquia oficial de 22 motivos de anulação**, trava notas pelas regras do INEP (tangenciamento, monobloco, contradição grave, ausência de Ação, estrutura condicional, direitos humanos na C5) e valida citações com filtro **anti-alucinação**.
  - **Detector de Cópia 5-gram:** detecta cópia dos textos motivadores com custo zero de tokens (trava C2 ≥ 25% e anulação ≥ 70%).
- **Dois Modos de Correção:**
  - **Treino Instantâneo com IA:** o aluno recebe na hora o **Espelho ENEM 2025** imprimível, gráfico Radar, texto destacado por competência, plano de reescrita e Tutor IA.
  - **Fila Híbrida com Corretor Humano:** o corretor conta com pré-correção neuro-simbólica, checagem de fatos na web com fontes clicáveis, anotações inline, histórico e notificação padronizada por e-mail.
- **OCR de Folha Manuscrita (Foto + PDF):**
  - Compressão automática de imagens no navegador (`<= 1600px`) e suporte a PDFs digitalizados (incluindo CamScanner com decodificadores WASM JBIG2/OpenJPEG em `pdfjs-dist`).
- **Segurança & RBAC SaaS:**
  - Login Google aberto (todo novo usuário entra como `student`); gestão de papéis (`student` / `corrector` / `admin`) pelo painel `/admin/users`.
  - Autenticação verificada via Firebase Admin SDK, rate limiting por UID, Helmet, Zod em todas as rotas de API, proteção contra prompt injection, templates HTML seguros para e-mail e regras Firestore rígidas contra adulteração de notas ou vazamento de PII.

## Pré-requisitos e Instalação Local

```bash
npm install
cp .env.example .env.local
# Preencha GEMINI_API_KEY e, se desejar persistência Admin/SMTP, as demais variáveis
npm run dev
```

Acesse `http://localhost:3000`.

## Scripts Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Sobe o servidor Express + Vite HMR em modo desenvolvimento |
| `npm run build` | Sincroniza worker/WASM do `pdfjs-dist` e gera o build de produção em `dist/` |
| `npm start` | Executa o servidor em modo produção (`NODE_ENV=production`) |
| `npm run typecheck` | Executa verificação de tipos TypeScript (`tsc --noEmit`) |
| `npm run lint` | Executa ESLint 9 com `--max-warnings 0` |
| `npm run test` | Executa toda a suíte de testes unitários e de API com Vitest |
| `npm run sync:pdfjs` | Atualiza os arquivos de `public/pdfjs/` a partir do `pdfjs-dist` instalado |

## Deploy (Vercel + Firebase)

1. **Firebase Firestore:** publique regras e índices compostos:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
2. **Vercel:** configure as variáveis de ambiente:
   - `GEMINI_API_KEY`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (JSON completo da conta de serviço)
   - `FIREBASE_DATABASE_ID` (se usar banco nomeado)
   - `ADMIN_EMAILS`, `APP_URL`, `ALLOWED_ORIGINS` e variáveis `SMTP_*`
3. O roteamento unificado (`vercel.json`) direciona `/api/(.*)` para `api/index.ts` (Express sem dependência de `vite` em produção).
