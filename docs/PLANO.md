# Plano Disserte — O que já foi e o que falta

**Última atualização:** 27 de dezembro de 2026  
**Produção:** [https://enem-delta.vercel.app](https://enem-delta.vercel.app)  
**Repositório:** [diegolindolfo/ENEM](https://github.com/diegolindolfo/ENEM)  
**Último commit de código publicado:** `945292f` (`feat(ux): focus traps, clarified submit & free copy, autosave badge, priority feedback, plan table`)

---

## Status atual de produção

- **Qualidade e build (`945292f`):** `npm run typecheck` (0 erros), `npm run lint` (`--max-warnings 0`, 0 warnings), `npm test` (15/15 suítes, 105/105 testes), `npm run build` + `prerender` (27 HTMLs estáticos + `sitemap.xml` de 29 URLs em ~133 ms) e `functions build` (`254.0kb`).
- **Vercel Production:** deploy de `945292f` em produção (`https://enem-delta.vercel.app`).
- **QA Playwright (`390×844` e `1440×900`):** `0` erros de console/pageerror, `0` overflow horizontal, header mobile sem CTA duplicado, alvos do scanner com `44px`, comparativo *"Compare em 10 segundos"* em `/planos`, acesso Google explícito em `/login` e **`0 KB` de Firebase baixado no boot de `/`**.

---

## ✅ O que já foi concluído

### 1. Motor de IA e núcleo do produto
- **`76f192b`** — Upgrade da plataforma para produção com motor Neuro-Symbolic 2025.
- **`7e5cd95`** — Atualização do modelo Gemini para v2.5.
- **`a6d6efb` / `a22e3c0`** — Integração com Gemini AI e refatoração dos prompts de correção e tutoria.
- **`fec7032`** — Permissão de câmera e rewrite de API na Vercel.

### 2. Cobrança, segurança e e-mail (Fase 1)
- **`2861e16`** — Billing Mercado Pago **Pix**, cotas transacionais, integração com e-mail via **Resend** e hardening de custo de IA.
- **`d5e2308`** — Extensões `.js` explícitas nos imports relativos do backend para compatibilidade com Vercel Node ESM.

### 3. Operação, compliance e professor/admin (Fase 2)
- **`91c658c`** — Temas ENEM curados, SLA e alertas do professor, painel financeiro e concessões do admin, compliance **LGPD/CDC** e seção de autoridade.

### 4. Crescimento, suporte e performance (Fase 3)
- **`3806734`** — Cupons promocionais, créditos por indicação (*referral*), cards compartilháveis de nota, área de suporte/cupons no admin, comentários rápidos e *code splitting* de rotas.

### 5. Retenção, repertório e SEO/PWA (Fase 4)
- **`a1ab96f`** — FAQ, JSON-LD e atalhos PWA na Landing; banco de repertório com 27 itens em 9 eixos e favoritos; comparação de notas na reescrita; faixa de indicação no perfil.

### 6. Design System e Redesign Editorial Cobalt (`gemini-frontend-design`)
- **`afa880b`** — Padronização inicial do design system em todas as páginas e componentes.
- **`7fc6370`** — Redesign editorial Cobalt (`#1d4ed8` + `#f7f8fa` + `Source Serif 4` + `Inter`) aplicado em:
  - Shell e componentes base (`BrandLogo`, `Card`, `PageHeader`, `StatCard`, `RadarChart`, `EssayMirror`, `AppLayout`, `styles.ts`, `index.css`, `index.html`).
  - Todas as 7 páginas do aluno (`Dashboard`, `EssaysHistory`, `NewEssay`, `ViewEssay`, `Evolution`, `Study`, `Repertoire`) + `Profile`.
  - Fixture `DEV`-only (`src/lib/devPreview.ts`) com proteção `import.meta.env.DEV` (tree-shaken em produção).

### 7. Diferenciação de Mercado e Reposicionamento Comercial (`57d0500`)
- **Áudio explicativo do professor (até 90s):** endpoints seguros (`POST/GET/DELETE /api/essays/:essayId/audio`) em coleção separada `essayAudioFeedback`, gravador/upload em `GradeEssay.tsx` e player com controle de velocidade (`1x / 1.25x / 1.5x`) em `ViewEssay.tsx`.
- **Combo Híbrido 30 dias (`combo_hybrid_30d`, R$ 54,90):** 30 créditos IA (30 dias) + 3 correções humanas com áudio (validade 12 meses), com suporte completo a cupom, webhook Mercado Pago e destaque em `/planos` e `UpgradeModal`.
- **Anti-Repertório de Bolso (Cartilha INEP 2025/2026):** campos `repertorio_de_bolso` e `alerta_bolso_motivo` no schema Gemini, trava/alerta em `engine2025.ts` e selo visual (`Selo Autoral` / `Repertório de bolso`) em `EssayMirror.tsx`.
- **Isca de conversão pública sem login (`PublicLeadMagnet`):** Termômetro Anti-Repertório de Bolso determinístico local (`pocketRepertoireScanner.ts`) + aba interativa com amostra real comentada do Prof. Diego.
- **Alinhamento Cobalt Editorial nas páginas públicas (`/`, `/planos`, `/login`):** `Source Serif 4`, Cobalt `#1d4ed8`, monograma `DL` pronto para troca de foto em `src/lib/brand/professor.ts`, e templates de e-mail atualizados para `#1d4ed8`.

### 8. Editor Inteligente de Redação (Gemini Decision 2 + LanguageTool 1-Clique)
- **Cliente Gemini Decision 2 (`server/lib/geminiDecisions.ts`):** integração REST oficial com `POST https://generativelanguage.googleapis.com/v1beta/decisions` (`gemini-decision-2`, 0 output tokens, US$ 0,10/1M input), avaliando 14 perguntas `noul` (adequação, tema, tangenciamento, tese, argumentos, repertório, anti-repertório de bolso, conectivos e os 5 elementos + DH da C5) e 1 `score` de prontidão (`0..3`).
- **Endpoint resiliente (`POST /api/ai/decision-checklist`):** cota diária própria (`decision`: 25 grátis / 150 passe), cálculo de custo correto em `estimateGeminiCostUsd` e fallback automático para `gemini-2.5-flash` caso a Decisions API esteja indisponível.
- **Painel `SmartEditorAssistant` (`NewEssay.tsx`):** termômetro instantâneo local (0 ms), auto-checklist com debounce (3,5s, toggleável), medidor de prontidão, 7 checks C2–C4, 5 pílulas C5 + alerta de Direitos Humanos e LanguageTool PT-BR com **aplicação em 1 clique** e ajuste automático de offsets (`grammarApply.ts`).
- **Posicionamento duplo em `/` e `/planos`:** destaque explícito para **Correção Híbrida com Áudio (90s)** e **Editor Inteligente de Redação**.

### 9. UX, Redução de Fricção e Copy de Conversão (`76ea3a4`)
- **Fluxo de escrita em 2 passos (`NewEssay.tsx`):** removida a etapa intermediária de 4 checkboxes (`Preparação`); proposta e textos motivadores abrem em gaveta recolhível no topo do editor, botões de envio mostram saldo e priorizam a IA quando o aluno só tem créditos IA, e `<textarea>` possui `id`/`name` acessíveis.
- **Continuidade do Lead Magnet sem login (`PublicLeadMagnet.tsx` → `NewEssay.tsx`):** testador de repertório aberto na home salva o trecho em `localStorage` (`enem_lead_draft`) ao clicar no CTA e oferece o banner *"Usar este trecho"* logo ao entrar no editor.
- **Primeiro acesso sem tela vazia (`Dashboard.tsx`):** card de boas-vindas para novos alunos com saldo gratuito e 3 temas clicáveis direto para o editor.
- **Copy acessível orientada ao aluno (`LandingPage.tsx`, `Login.tsx`, `Pricing.tsx`, `catalog.ts`, `SmartEditorAssistant.tsx`):** removidos jargões técnicos (`LanguageTool`, `Gemini Decision 2`, `OCR`, `auditoria determinística`), adicionado guia rápido *"Como escolher seu plano"* e cupom discreto/expansível (com auto-abertura via `?cupom=`).

### 10. Rebrand Disserte, Releases 1–3 e Auditoria de UX (Codex CLI)
- **`2256177` (Rebrand Disserte + Home mobile-first):** identidade **Disserte** aplicada em toda a UI, SEO/OG, PWA/favicon e e-mails; homepage enxugada para 5 seções (~5.400 px mobile) com testador recolhido no celular e visuais leves em `public/assets/home/`.
- **`b61d934` (Release 1 — Pronto para vender):** tema livre (`?custom=1`), paywall nas trilhas (etapa 1 grátis, etapas 2+ pagas), rótulo `Com Professor (30 dias)`, controle de 30 vagas/mês com lista de espera (`/api/billing/availability`), cota em `/api/ai/rewrite-plan`, nova `og-image.png`, suporte público e boot zero-Firebase em rotas públicas leves.
- **`b1953ac` (Release 2 — Retenção, Confiança e Segurança):** 5 trilhas completas C1–C5 (21 etapas) com sync no Firestore (`users/{uid}/learning/state`), painel somente leitura para responsáveis (`/evolucao/:token`), bottom nav com 5 itens, `Lições | Banco de Repertórios`, banners de erro com retry, `zod` + descadastro LGPD em leads, CSP e `firestore.rules` deployadas.
- **`a0a20d9` (Release 3 — SEO Programático):** 22 páginas públicas `/temas` e `/temas/:slug` (0 KB Firebase), `usePageMeta`/canonical por rota, prerender estático Node puro (`scripts/prerender.mjs`, 27 HTMLs) e `sitemap.xml` com 29 URLs.
- **`945292f` (Correções da Auditoria Independente de UX — Codex CLI):** hook reutilizável `useDialogFocusTrap` (+ teste) em `UpgradeModal`, `ConfirmModal` e modais/Tutor IA de `ViewEssay` (`aria-modal="true"`); acesso Google e copy unificada das *"2 correções completas com IA grátis (a 1ª já entrega diagnóstico C1–C5)"*; remoção do CTA duplicado no header mobile da landing; escopo parcial C2/C4 e alvos `44px` no scanner; indicador de auto-save no editor + cartões claros de IA vs Prof. Diego no envio; quadro *"Priorize estes ajustes primeiro"* em `EssayMirror`; affordance de rolagem lateral e preço inicial no paywall de `Trails`; tabela *"Compare em 10 segundos"* em `/planos`.

---

## Diretrizes operacionais do projeto
- **Marca e posicionamento:** **Disserte** — prática guiada com correção (não é curso em vídeo). Nunca prometer nota garantida (sempre *"matriz oficial do INEP C1–C5"*).
- **Professor e capacidade:** Prof. Diego Lindolfo (15 anos de experiência), sem foto real por enquanto (monograma `DL`); capacidade operacional de **30 alunos ativos/mês** no *Com Professor* (4–5 correções/dia, SLA 48h úteis, áudio 90s).
- **Suporte e analytics atuais:** `diegolindolfo100@gmail.com` / WhatsApp `5588998263356` (provisórios até domínio próprio); GA4 `G-5PEP3KRHPN`.
- **Restrições técnicas:** preservar chaves `localStorage` (`enem_*`, `disserte_has_auth`), caminhos do Firestore, rotas públicas leves sem Firebase (`/`, `/temas`, `/termos`, `/privacidade`, `/evolucao/*`) e `VITE_GA4_ID`.
- **Artefatos de referência (conversa anterior):** `implementation_plan.md` (migração Firebase dedicada), `auditoria_prd.md` e `auditoria_ux_codex.md` em `/home/diego/.gemini/antigravity-cli/brain/018d9ee1-afd1-4a56-9e52-43327a681b72/`.

---

## ⏳ O que ainda falta

### 1. Pré-requisitos comerciais (dependem do Prof. Diego)
- [ ] **Teste real ponta a ponta de pagamento Pix** (`R$ 19,90` ou passe): confirmar webhook Mercado Pago, liberação de créditos e estorno.
- [ ] **Domínio `disserte.com.br` + INPI (classes 41/42) + Resend:** verificar domínio no Resend (SPF/DKIM), atualizar `EMAIL_FROM`, `APP_URL`, `VITE_SUPPORT_EMAIL` e canonicals, confirmar entrega fora de spam e enviar `sitemap.xml` no **Google Search Console**.
- [ ] **Provas reais na home (`src/lib/brand/professor.ts`):** 1 áudio real autorizado (`SAMPLE_CORRECTION_AUDIO_URL`) e 2–3 depoimentos de alunos beta (`TESTIMONIALS`).
- [ ] **Formalização (quando escalar):** MEI/CNPJ para nota fiscal. *(Foto real do professor segue opcional.)*

### 2. Infraestrutura (opcional / quando decidir sair da conta atual)
- [ ] **Migração para conta Firebase dedicada (Fase 2 — `implementation_plan.md`):** nova conta Google/Firebase, Blaze + alerta de orçamento, Firestore `(default)` em `southamerica-east1`, nova `GEMINI_API_KEY`, Secret Manager, Hosting + Functions v2, seed dos 22 temas e virada do webhook Mercado Pago.

### 3. Melhorias opcionais de código (P2 / escala — não bloqueiam lançamento)
- [ ] **Automações de e-mail (cron):** reativação D+3 para quem cadastrou e não escreveu + disparo semanal do *Tema da semana* (preferencialmente após verificar o domínio no Resend).
- [ ] **Login alternativo além do Google** (caso deseje habilitar e-mail/senha ou link mágico no Firebase Console).
- [ ] **Hardening de backend para escala:** rate-limit distribuído (Firestore/Redis), reduzir `express.json` global de `6mb` para `100kb` (mantendo `6mb` só nas rotas de mídia/áudio), reforçar idempotência/replay no webhook e reserva transacional de cupons, e migrar `essayAudioFeedback` de base64 no Firestore para Cloud Storage quando o volume crescer.
- [ ] **Refatoração e upgrades:** fatiar páginas grandes (`NewEssay.tsx`, `ViewEssay.tsx`, `Profile.tsx`) e planejar upgrades major (`firebase@13`, `zod@4`, `vitest@5`).

### 4. Calendário orgânico
- [ ] Jan/2027 (notas ENEM 2026): campanha "Sua nota de redação veio baixa? Descubra por quê".
- [ ] Fev–Mar: "Comece o ENEM 2027 com um tema por semana".
- [ ] Reels/TikTok "corrigindo redação em 90s" + pautas com dados INEP (10 notas mil em 2025, 211 mil zeros, Cartilha 2026).

### Histórico concluído (resumo de verificação)
- [x] **Alinhar páginas públicas ao Cobalt Editorial** (`/`, `/planos`, `/login`, `/privacidade`, `/termos`):
  - Títulos `<h1>` e `<h2>` principais atualizados para `Source Serif 4` (`font-serif font-semibold tracking-[-0.025em]`).
  - Superfícies `bg-[#f7f8fa]`, destaques Cobalt `#1d4ed8` / `#1e40af` / `#eff6ff` (incluindo `"Nota 1000"`, `"900+"`, `"Voltar ao início"`, banner CTA, destaques de planos e links legais) e tom Cobalt em `Badge` e `StatCard`.
- [x] **Revisar e alinhar as áreas de Professor e Admin ao Cobalt Editorial**:
  - `corrector/` (`Dashboard`, `History`, `GradeEssay`) e `admin/` (`Dashboard`, `Operations`, `Themes`, `Users`) atualizados com acentos `#1d4ed8` / `#eff6ff`, focus rings `#1d4ed8` e títulos de modais em `Source Serif 4` (`<h1>` já herdava `Source Serif 4` via `PageHeader`).
- [ ] *(Opcional)* **Adicionar foto real do Prof. Diego Lindolfo** em `public/assets/prof-diego.jpg` e preencher `PROFESSOR_PROFILE.photoUrl` em `src/lib/brand/professor.ts` (por ora mantido sem foto, com monograma `DL`).

### B. Configuração operacional e comercial (depende de você)
- [x] **Canal de suporte configurado (provisório):** `VITE_SUPPORT_EMAIL=diegolindolfo100@gmail.com` e `VITE_SUPPORT_WHATSAPP=5588998263356` publicados na Vercel (production + preview) e expostos no rodapé/FAQ da home, Termos e Privacidade. *(Trocar por e-mail/WhatsApp de domínio próprio quando disponível.)*
- [ ] **Domínio próprio** (opcional para lançamento inicial, mas recomendado para credibilidade e entregabilidade de e-mail no Resend).
- [ ] **MEI / CNPJ** (quando escalar faturamento/nota fiscal; atualmente sem domínio próprio nem MEI).

### C. Verificações recomendadas antes de abrir vendas em escala
- [x] **Deploy das regras atualizadas do Firestore (`firestore.rules`)** com `hasAudioFeedback`, `audioDurationSeconds`, `essayAudioFeedback`, `users/{uid}/learning`, bloqueio explícito de `leads` e `progressShares`.
- [ ] **Teste real ponta a ponta de pagamento Pix** (gerar cobrança do Combo Híbrido ou pacote, confirmar webhook Mercado Pago e liberação de créditos).
- [ ] **Teste real de envio de e-mail via Resend** (API confirmada em produção: `POST /api/send-email` → `200`, `messageId: 01a2982c-b5ec-7f1c-bd43-38d75e637570`; falta confirmar na caixa de entrada que não cai em spam e migrar para remetente de domínio próprio quando disponível).
- [x] **Teste do fluxo completo autenticado em produção (texto):** aluno → IA (`essay_41c5831c-da10-4aae-b584-d6edc1ee21f2`, 1000/1000) → fila humana (`essay_701f9ef5-0833-40f9-84a1-7c9ab9116aae`) → professor (`800/1000` + e-mail) → visualização final do aluno com 0 erros de console.
- [x] **Teste autenticado do novo fluxo de Áudio 90s + Editor Inteligente (`57d0500`)** (`PublicLeadMagnet` 0ms, Combo Híbrido R$ 54,90 em `/planos`, `POST /api/ai/decision-checklist` via `gemini-decision-2` em 262ms, LanguageTool PT-BR 1-clique, upload/reprodução de áudio `1x/1.25x/1.5x` e liberação de `Permissions-Policy: microphone=(self)`).


### D. Produto & Marketing (revisão 25/12/2026)
> Detalhes: revisão de produto/marketing e estratégia de oferta discutidas com o Prof. Diego.

**Decisões estratégicas**
- [x] **Posicionamento:** prática guiada com correção (não é curso de vídeo, não é só créditos de IA; "treinar" usado como verbo na copy; capacidade do Prof. Diego: 4–5 correções humanas/dia = ~20–25/sem ≈ 28–35 alunos ativos no plano Com Professor/mês).
- [x] **Trilhas (MVP sem vídeo):** diagnóstico automático após a 1ª redação + trilhas práticas de **C5 (Intervenção)** e **C2 (Repertório)** com exercício imediato sem gastar crédito (`/student/trilhas`).
- [x] **Catálogo:** simplificado na vitrine para 3 planos (**Grátis**, **Com Professor** R$ 54,90, **Prática** R$ 24,90) + correção avulsa com o professor (destaque `human_1` R$ 19,90); `pass_ai_annual` oculto por padrão (acessível via `?anual=1` / `?sku=pass_ai_annual`).
- [x] **Marca oficial definida: `Disserte`** (aplicada em toda a interface, SEO/OG, PWA/favicon, share card, e-mails e termos; pendente apenas registro do domínio `disserte.com.br` + consulta INPI).
- [x] **Homepage enxuta e mobile-first (`LandingPage.tsx`, `PublicLeadMagnet.tsx`):** reduzida de 10 seções (~9.000 px) para 5 blocos objetivos (~5.400 px no mobile), testador recolhido em 1 toque no celular, planos ordenados com *Com Professor* primeiro no mobile, e integração sutil dos visuais editoriais da identidade **Disserte** (`public/assets/home/hero-desk-*.webp` e `professor-studio-960.webp`).

**Execução (aprovado)**
- [x] **Analytics + funil:** `src/lib/analytics.ts` (`VITE_GA4_ID` opcional), eventos `lead_magnet_used`, `lead_magnet_cta`, `lead_captured`, `signup`, `login`, `first_essay`, `essay_submitted`, `trail_step_completed`, `checkout_open`, `purchase`, `referral_shared`, `share_card` + gravação first/last-touch de `utm_*` via `POST /api/me/acquisition`.
- [x] **Novo hero:** lead magnet acima da dobra (2 colunas no desktop), headline orientada a resultado, 1 CTA principal (*"Começar grátis: 2 correções + diagnóstico"*), navegação limpa e bloco de dados reais INEP (2024/2025/Cartilha 2026).
- [x] **Trocar jargão:** removidos "IA auditável", "espelho oficial", "Selo Anti-Repertório de Bolso", "Tutor IA" como destaque e "Combo Híbrido" (→ "Com Professor"); FAQ com link clicável de suporte.
- [x] **Revisar claims:** "corretor no modelo oficial do ENEM" → "corrige seguindo a matriz oficial do INEP (C1–C5)"; removidas promessas de nota garantida.
- [x] **Bloco "Para pais"** (quem paga): acompanhamento pelo mesmo professor, evolução por competência, Pix/12x sem renovação automática, garantia 7 dias.
- [x] **Amostra de correção** na home (espelho interativo C1/C2 + transcrição de áudio; pronto para plugar `SAMPLE_CORRECTION_AUDIO_URL` com áudio real).
- [x] **Captura de leads sem login (base + Tema da semana):** `POST /api/leads` (Firestore `leads` deduplicado, LGPD, honeypot, rate limit) + `<LeadCaptureForm />` na home. *(Pendente: disparo automático semanal + PDF de repertórios + fluxo de descadastro LGPD.)*
- [x] **Indicação no momento de pico** (card discreto após ver a nota em `ViewEssay.tsx`) + tracking no **cartão de nota compartilhável**.
- [x] **Destacar "1ª correção com o professor por R$ 19,90"** (SKU `human_1`) como porta de entrada para o humano.
- [x] **Garantia em linguagem simples** (*"Não gostou? Devolvemos seu dinheiro em até 7 dias, desde que os créditos não tenham sido usados"*).
- [x] **Página visual de campanha (`/conheca`):** experiência paralaxe 2.5D integrada em `public/conheca/` (regras em `vercel.json` e `firebase.json`), com copy alinhada (Grátis / Prática / Com Professor + bio de 15 anos), preservação de `utm_*` e `enem_lead_draft`, sem adicionar peso à `/` principal.
- [ ] **E-mail de reativação** D+3 para quem cadastrou e não escreveu (exige cron/scheduled function).
- [x] **SEO programático (`/temas` e `/temas/<slug>`) + pré-renderização estática (`scripts/prerender.mjs`):** 22 temas curados com páginas públicas leves (0 KB de Firebase), `usePageMeta` + `<link rel="canonical">` por rota, 27 HTMLs estáticos pré-renderizados no build (~150 ms, Node puro) com JSON-LD (`LearningResource`/`BreadcrumbList`) e `sitemap.xml` com 29 URLs.
- [x] **Migrar progresso das trilhas** de `localStorage` (`src/lib/trails/progress.ts`) para Firestore (`users/{uid}/learning/state` via `src/lib/learningSync.ts`, incluindo lições de Estudo e favoritos de Repertório com migração automática 1x) e adicionar trilhas de **C1, C3 e C4** (total: 5 trilhas / 21 etapas com diagnóstico exato).
- [x] **Release 2 (Retenção, Confiança & Segurança, 25/12/2026):**
  - **Painel de evolução para responsáveis (`/evolucao/:token`):** link somente leitura gerável e revogável em `Evolution.tsx`, sem expor e-mail nem texto da redação, com 0 KB de Firebase na tela pública (`PublicEvolution.tsx` + `server/routes/progressShare.ts`).
  - **LGPD de leads + exportação:** validação com `zod` e `POST /api/leads/unsubscribe` em `server/routes/leads.ts`; `leads` incluído no JSON de `GET /api/billing/export-data`; regras explícitas de bloqueio no `firestore.rules`.
  - **Navegação e UX mobile:** bottom nav reduzida para 5 itens em `AppLayout.tsx`, abas unificadas `Lições | Banco de Repertórios` (`Study.tsx`/`Repertoire.tsx`), estados de erro com botão **"Tentar novamente"** (`Dashboard.tsx`, `EssaysHistory.tsx`, `Trails.tsx`) e atalho `Esc` no Tutor IA (`ViewEssay.tsx`).
  - **Segurança e confiabilidade:** `Content-Security-Policy` em `vercel.json`, verificação do destinatário real em `/api/send-email` para corretores, orçamento máximo de retry `< 45s` em `server/lib/gemini.ts` e preservação de créditos bônus no reset mensal do plano anual.
- [x] **Configurar `VITE_GA4_ID`** (`G-5PEP3KRHPN`) nas variáveis de ambiente da Vercel (production + preview) e na página `/conheca`.
- [x] **Release 1 (Auditoria + PRD, 25/12/2026):**
  - Nova imagem Open Graph Disserte (`public/assets/og-image.png`, 1200×630) e `/conheca/` adicionado ao `sitemap.xml`.
  - **Tema livre real** no editor (`NewEssay.tsx` com `?custom=1`, link direto do `Dashboard.tsx`, compatível com IA e professor).
  - **Paywall coerente nas trilhas (`Trails.tsx`):** Etapa 1 grátis para todos; etapas 2+ liberadas nos planos pagos ou com créditos humanos.
  - **Rótulo `Com Professor (30 dias)` (`combo_30d`)** corrigido no catálogo, backend, menu e perfil.
  - **Controle de 30 vagas/mês no Com Professor:** rota pública `GET /api/billing/availability`, bloqueio HTTP `409` (`PROFESSOR_SLOTS_FULL`) no checkout quando lotado e lista de espera (`com_professor_waitlist`) em `Pricing.tsx` / `LeadCaptureForm.tsx`.
  - **Cota diária obrigatória em `/api/ai/rewrite-plan`** (`rewrite_plan`: 3/dia grátis, 25/dia pago) + limpeza de jargão/microtipografia em `SmartEditorAssistant.tsx`.
  - **Boot da home sem Firebase:** `AuthContext` com dynamic import sob demanda + `AppLayout`/`RoleSwitcher` lazy + preload das imagens do hero (`0 KB` de Firebase baixado em `/` no 1º acesso).
  - **Dependências atualizadas (`npm audit fix`):** 0 vulnerabilidades críticas em produção.

**Depende do Prof. Diego**
- [x] Bio real com credenciais atualizada em `src/lib/brand/professor.ts` (15 anos de experiência, desenvolvedor de ferramentas digitais para ensino e criador de conteúdo sobre redação do ENEM; mantido sem foto por decisão do Prof. Diego).
- [ ] 2–3 depoimentos (alunos beta) e 1 antes/depois de nota autorizado (preencher `TESTIMONIALS` em `src/lib/brand/professor.ts`).
- [ ] 1 áudio real de correção (autorizado) para a amostra da home (preencher `SAMPLE_CORRECTION_AUDIO_URL` em `src/lib/brand/professor.ts`).

**Calendário orgânico**
- [ ] Jan/2027 (notas ENEM 2026): campanha "Sua nota de redação veio baixa? Descubra por quê".
- [ ] Fev–Mar: "Comece o ENEM 2027 com um tema por semana".
- [ ] Reels/TikTok "corrigindo redação em 90s" + pautas com dados INEP (10 notas mil em 2025, 211 mil zeros, Cartilha 2026).
