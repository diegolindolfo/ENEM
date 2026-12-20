# Plano ENEM AI — O que já foi e o que falta

**Última atualização:** 20 de dezembro de 2026  
**Produção:** [https://enem-delta.vercel.app](https://enem-delta.vercel.app)  
**Repositório:** [diegolindolfo/ENEM](https://github.com/diegolindolfo/ENEM)  
**Último commit publicado:** `7fc6370be080b2bfc795b02aef813c591ebb012b` (`7fc6370`)

---

## Status atual de produção

- **GitHub Actions CI:** run `49661382211` (`quality-and-build`) aprovado em 43s (`Typecheck`, `Lint`, `Run tests`, `Build production bundle`).
- **Vercel Production:** deploy `dpl_5BtJ5PuVgq1hg5fnxCkB4EGbz3e9` em estado `READY`.
- **Smoke test público (`/`, `/planos`, `/login`):** `200 OK`, `0` erros de console, `0` imagens quebradas e sem extravasamento horizontal em desktop (`1440x900`) e mobile (`390x844`).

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

---

## ⏳ O que ainda falta

### A. Visual / Design (pequenas pendências encontradas no smoke test)
- [x] **Alinhar páginas públicas ao Cobalt Editorial** (`/`, `/planos`, `/login`, `/privacidade`, `/termos`):
  - Títulos `<h1>` e `<h2>` principais atualizados para `Source Serif 4` (`font-serif font-semibold tracking-[-0.025em]`).
  - Superfícies `bg-[#f7f8fa]`, destaques Cobalt `#1d4ed8` / `#1e40af` / `#eff6ff` (incluindo `"Nota 1000"`, `"900+"`, `"Voltar ao início"`, banner CTA, destaques de planos e links legais) e tom Cobalt em `Badge` e `StatCard`.
- [x] **Revisar e alinhar as áreas de Professor e Admin ao Cobalt Editorial**:
  - `corrector/` (`Dashboard`, `History`, `GradeEssay`) e `admin/` (`Dashboard`, `Operations`, `Themes`, `Users`) atualizados com acentos `#1d4ed8` / `#eff6ff`, focus rings `#1d4ed8` e títulos de modais em `Source Serif 4` (`<h1>` já herdava `Source Serif 4` via `PageHeader`).

### B. Configuração operacional e comercial (depende de você)
- [ ] **E-mail e telefone profissionais** exclusivos para trabalho/suporte (você informou que ainda não criou).
- [ ] **Domínio próprio** (opcional para lançamento inicial, mas recomendado para credibilidade e entregabilidade de e-mail no Resend).
- [ ] **MEI / CNPJ** (quando escalar faturamento/nota fiscal; atualmente sem domínio próprio nem MEI).

### C. Verificações recomendadas antes de abrir vendas em escala
- [ ] **Teste real ponta a ponta de pagamento Pix** (gerar cobrança, pagar valor mínimo/sandbox, confirmar webhook Mercado Pago e liberação de créditos/plano).
- [ ] **Teste real de envio de e-mail via Resend** (confirmar que não cai em spam e usa remetente de trabalho).
- [ ] **Teste do fluxo completo autenticado em produção** (aluno enviando redação → correção IA → fila do professor humano → devolutiva → visualização da nota).
