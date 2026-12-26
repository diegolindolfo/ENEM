import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SEED_THEMES_PATH = path.join(ROOT_DIR, 'scripts', 'seed-themes.mjs');

const BASE_URL = (process.env.SITE_URL || 'https://enem-delta.vercel.app').replace(/\/+$/, '');
const PRERENDER_START = '<!-- prerender:start -->';
const PRERENDER_END = '<!-- prerender:end -->';

function slugifyTheme(title) {
  return String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(data) {
  return JSON.stringify(data, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function truncateDescription(text, maxLen = 158) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,:;.\s-]+$/, '')}…`;
}

function loadThemesFromSeedScript() {
  const source = fs.readFileSync(SEED_THEMES_PATH, 'utf8');
  const startMarker = 'const EXISTING_CANONICAL_UPDATES =';
  const endMarker = 'function chooseCanonicalDoc';
  const startIdx = source.indexOf(startMarker);
  const endIdx = source.indexOf(endMarker);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(
      `[prerender] Não foi possível localizar EXISTING_CANONICAL_UPDATES/CURATED_THEMES em ${SEED_THEMES_PATH}.`
    );
  }

  const snippet = source.slice(startIdx, endIdx);
  if (/\b(?:import|require|process|globalThis|fetch|eval|Function)\b/.test(snippet)) {
    throw new Error('[prerender] Trecho extraído de seed-themes.mjs contém identificadores inesperados.');
  }

  const extracted = vm.runInNewContext(
    `${snippet}\n;({ EXISTING_CANONICAL_UPDATES, CURATED_THEMES });`,
    Object.freeze({}),
    { filename: 'seed-themes-data.vm', timeout: 500 }
  );

  const rawThemes = [
    ...(Array.isArray(extracted?.EXISTING_CANONICAL_UPDATES)
      ? extracted.EXISTING_CANONICAL_UPDATES
      : []),
    ...(Array.isArray(extracted?.CURATED_THEMES) ? extracted.CURATED_THEMES : []),
  ];

  if (rawThemes.length === 0) {
    throw new Error('[prerender] Nenhum tema encontrado em scripts/seed-themes.mjs.');
  }

  const seenSlugs = new Set();
  return rawThemes.map((theme) => {
    const slug = slugifyTheme(theme.title);
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
      throw new Error(`[prerender] Slug inválido gerado para tema: ${theme.title}`);
    }
    if (seenSlugs.has(slug)) {
      throw new Error(`[prerender] Slug duplicado detectado: ${slug}`);
    }
    seenSlugs.add(slug);
    return { ...theme, slug };
  });
}

function parseMotivatingTexts(raw) {
  const blocks = String(raw || '')
    .trim()
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1 && /^TEXTO\s+[IVX0-9]+$/i.test(lines[0])) {
      return {
        heading: lines[0],
        body: lines.slice(1).join(' '),
      };
    }
    return { heading: null, body: lines.join(' ') };
  });
}

function replaceOrThrow(html, regex, replacement, label) {
  if (!regex.test(html)) {
    throw new Error(`[prerender] Marcador não encontrado em dist/index.html: ${label}`);
  }
  return html.replace(regex, () => replacement);
}

function renderDocument(template, options) {
  const {
    title,
    description,
    canonicalUrl,
    ogTitle = title,
    ogDescription = description,
    twitterTitle = ogTitle,
    twitterDescription = ogDescription,
    ogType = 'website',
    jsonLd,
    rootHtml,
  } = options;

  let html = template;

  html = replaceOrThrow(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)}</title>`,
    '<title>'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta\n      name="description"\n      content="${escapeHtml(description)}"\n    />`,
    'meta description'
  );
  html = replaceOrThrow(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    'link canonical'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${escapeHtml(ogTitle)}" />`,
    'og:title'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta\n      property="og:description"\n      content="${escapeHtml(ogDescription)}"\n    />`,
    'og:description'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    'og:type'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    'og:url'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(twitterTitle)}" />`,
    'twitter:title'
  );
  html = replaceOrThrow(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta\n      name="twitter:description"\n      content="${escapeHtml(twitterDescription)}"\n    />`,
    'twitter:description'
  );

  if (jsonLd) {
    html = replaceOrThrow(
      html,
      /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">\n${safeJsonLd(jsonLd)}\n    </script>`,
      'application/ld+json'
    );
  }

  const markedRootRegex = new RegExp(
    `<div id="root">[\\s\\S]*?${PRERENDER_START}[\\s\\S]*?${PRERENDER_END}[\\s\\S]*?<\\/div>`,
    'i'
  );
  const wrappedRoot = `<div id="root">\n      ${PRERENDER_START}\n${rootHtml}\n      ${PRERENDER_END}\n    </div>`;

  if (markedRootRegex.test(html)) {
    html = html.replace(markedRootRegex, () => wrappedRoot);
  } else {
    html = replaceOrThrow(
      html,
      /<div id="root"><\/div>/i,
      wrappedRoot,
      '<div id="root">'
    );
  }

  return html;
}

function renderShell(contentHtml) {
  return `      <div style="min-height:100vh;background:#fafaf9;color:#1c1917;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.6;">
        <header style="border-bottom:1px solid #e7e5e4;background:#ffffff;">
          <nav aria-label="Navegação principal" style="max-width:72rem;margin:0 auto;padding:1rem 1.25rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
            <a href="/" style="font-weight:800;font-size:1.125rem;color:#1d4ed8;text-decoration:none;">Disserte</a>
            <div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;font-size:0.9375rem;">
              <a href="/temas" style="color:#44403c;text-decoration:none;font-weight:500;">Temas</a>
              <a href="/planos" style="color:#44403c;text-decoration:none;font-weight:500;">Planos</a>
              <a href="/conheca/" style="color:#44403c;text-decoration:none;font-weight:500;">Como funciona</a>
              <a href="/login" style="background:#1d4ed8;color:#ffffff;padding:0.5rem 1rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Entrar</a>
            </div>
          </nav>
        </header>
        <main style="max-width:72rem;margin:0 auto;padding:2.5rem 1.25rem;">
${contentHtml}
        </main>
        <footer style="border-top:1px solid #e7e5e4;background:#ffffff;margin-top:3rem;">
          <div style="max-width:72rem;margin:0 auto;padding:1.5rem 1.25rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;font-size:0.875rem;color:#57534e;">
            <span>Disserte · Prática guiada e correção de redação do ENEM (C1–C5)</span>
            <nav aria-label="Links institucionais" style="display:flex;gap:1.25rem;flex-wrap:wrap;">
              <a href="/temas" style="color:#44403c;text-decoration:none;">Temas</a>
              <a href="/planos" style="color:#44403c;text-decoration:none;">Planos</a>
              <a href="/termos" style="color:#44403c;text-decoration:none;">Termos de Uso</a>
              <a href="/privacidade" style="color:#44403c;text-decoration:none;">Privacidade</a>
            </nav>
          </div>
        </footer>
      </div>`;
}

function buildHomeHtml(themeCount) {
  return renderShell(`          <section style="max-width:48rem;">
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2.25rem;line-height:1.15;font-weight:700;margin:0 0 1rem;color:#0c0a09;">
              Redação do ENEM corrigida pelo mesmo professor
            </h1>
            <p style="font-size:1.125rem;color:#44403c;margin:0 0 1.5rem;">
              Não é curso de vídeo. É prática guiada de redação do ENEM com correção instantânea com IA e versão final corrigida pelo Prof. Diego com áudio de até 90s seguindo a matriz oficial do INEP (C1–C5).
            </p>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-bottom:2rem;">
              <a href="/login" style="background:#1d4ed8;color:#ffffff;padding:0.75rem 1.25rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Começar grátis</a>
              <a href="/temas" style="border:1px solid #d6d3d1;background:#ffffff;color:#1c1917;padding:0.75rem 1.25rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Explorar ${themeCount} temas de redação</a>
              <a href="/planos" style="border:1px solid #d6d3d1;background:#ffffff;color:#1c1917;padding:0.75rem 1.25rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Ver planos</a>
            </div>
          </section>
          <section style="display:grid;gap:1.25rem;margin-top:1.5rem;">
            <h2 style="font-size:1.375rem;font-weight:700;margin:0;">Como a Disserte acelera sua nota</h2>
            <ul style="padding-left:1.25rem;color:#44403c;margin:0;">
              <li>2 correções gratuitas com IA ao criar sua conta, com diagnóstico nas 5 competências do ENEM (C1–C5).</li>
              <li>Versão final corrigida linha a linha pelo Prof. Diego com áudio explicativo de até 90 segundos em até 48h úteis.</li>
              <li>Banco com ${themeCount} propostas de redação (temas oficiais do ENEM e inéditos) com textos motivadores completos.</li>
              <li>Alerta de citação decorada (repertório de bolso), corretor de português em 1 clique e envio por foto da folha manuscrita.</li>
            </ul>
          </section>`);
}

function buildPlansHtml() {
  return renderShell(`          <section>
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2rem;line-height:1.2;font-weight:700;margin:0 0 0.75rem;">
              Planos e preços da Disserte
            </h1>
            <p style="font-size:1.0625rem;color:#44403c;max-width:46rem;margin:0 0 2rem;">
              Comece grátis e evolua no seu ritmo. Passes únicos de 30 dias sem renovação automática surpresa e créditos de professor com validade de 12 meses.
            </p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:1.25rem;">
              <article style="background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.5rem;">
                <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.25rem;">Grátis</h2>
                <p style="font-size:1.75rem;font-weight:800;margin:0 0 0.5rem;color:#0c0a09;">R$ 0</p>
                <p style="color:#57534e;margin:0 0 1rem;">Experimente a plataforma antes de pagar qualquer valor.</p>
                <ul style="padding-left:1.25rem;color:#44403c;margin:0 0 1.25rem;">
                  <li>2 correções instantâneas com IA na matriz C1–C5</li>
                  <li>Diagnóstico por competência e plano de estudo</li>
                  <li>Acesso ao catálogo completo de temas com textos motivadores</li>
                </ul>
                <a href="/login?redirect=/planos" style="color:#1d4ed8;font-weight:600;text-decoration:none;">Começar grátis →</a>
              </article>
              <article style="background:#ffffff;border:2px solid #1d4ed8;border-radius:0.75rem;padding:1.5rem;">
                <p style="font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#1d4ed8;margin:0 0 0.25rem;">Recomendado</p>
                <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.25rem;">Com Professor</h2>
                <p style="font-size:1.75rem;font-weight:800;margin:0 0 0.5rem;color:#0c0a09;">R$ 54,90</p>
                <p style="color:#57534e;margin:0 0 1rem;">Passe único de 30 dias · sem renovação automática.</p>
                <ul style="padding-left:1.25rem;color:#44403c;margin:0 0 1.25rem;">
                  <li>Trilhas de prática + 30 correções com IA por 30 dias</li>
                  <li>3 correções com o Prof. Diego + áudio de até 90s (retorno em até 48h úteis)</li>
                  <li>Alerta de repertório de bolso e corretor em 1 clique</li>
                  <li>Créditos com o professor válidos por 12 meses</li>
                </ul>
                <a href="/login?redirect=/planos" style="color:#1d4ed8;font-weight:600;text-decoration:none;">Assinar Com Professor →</a>
              </article>
              <article style="background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.5rem;">
                <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.25rem;">Prática</h2>
                <p style="font-size:1.75rem;font-weight:800;margin:0 0 0.5rem;color:#0c0a09;">R$ 24,90</p>
                <p style="color:#57534e;margin:0 0 1rem;">Passe único de 30 dias · sem renovação automática.</p>
                <ul style="padding-left:1.25rem;color:#44403c;margin:0 0 1.25rem;">
                  <li>Trilhas de prática + 30 correções com IA por 30 dias</li>
                  <li>Nota nas 5 competências (C1–C5) e plano de estudo</li>
                  <li>Corretor de português em 1 clique + envio por foto</li>
                </ul>
                <a href="/login?redirect=/planos" style="color:#1d4ed8;font-weight:600;text-decoration:none;">Escolher Prática →</a>
              </article>
            </div>
            <section style="margin-top:2rem;background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.5rem;">
              <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.75rem;">Correções avulsas e pacotes com o Professor</h2>
              <p style="color:#44403c;margin:0 0 0.75rem;">
                Prefere enviar no seu ritmo? Adquira créditos avulsos válidos por 12 meses, com áudio explicativo de até 90s e retorno em até 48 horas úteis:
              </p>
              <ul style="padding-left:1.25rem;color:#44403c;margin:0 0 1rem;">
                <li><strong>1 Correção com o Professor:</strong> R$ 19,90 (avulsa)</li>
                <li><strong>5 Correções com o Professor:</strong> R$ 79,90 (R$ 15,98 por redação)</li>
                <li><strong>12 Correções com o Professor:</strong> R$ 159,90 (R$ 13,32 por redação)</li>
              </ul>
              <p style="font-size:0.875rem;color:#57534e;margin:0;">
                Pagamento seguro via Pix ou Cartão de Crédito pelo Mercado Pago. Garantia de arrependimento de 7 dias corridos (Art. 49 do CDC).
              </p>
            </section>
          </section>`);
}

function buildTermsHtml() {
  return renderShell(`          <article style="max-width:48rem;">
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2rem;font-weight:700;margin:0 0 0.5rem;">Termos de Uso</h1>
            <p style="color:#57534e;margin:0 0 2rem;">Última atualização: Dezembro de 2026</p>
            <section><h2>1. Aceitação dos Termos</h2><p>Ao acessar e utilizar a plataforma Disserte, você concorda com estes Termos de Uso. Caso não concorde, por favor não utilize a Plataforma.</p></section>
            <section><h2>2. Descrição do Serviço</h2><p>A Disserte é uma plataforma educacional de prática guiada e correção de redações no formato ENEM que combina correção instantânea por Inteligência Artificial na matriz oficial do INEP (C1–C5) com correção individual por Professor de Língua Portuguesa.</p></section>
            <section><h2>3. Cadastro e Usuários Menores de 18 Anos</h2><p>O cadastro é realizado via autenticação Google. Estudantes menores de 18 anos devem contar com ciência e autorização de pais ou responsáveis legais para uso e contratação de planos pagos.</p></section>
            <section><h2>4. Planos, Créditos, Validade e Prazos</h2><ul><li>Novos cadastros recebem créditos gratuitos iniciais para testar a correção instantânea com IA.</li><li>Planos Prática e Com Professor (30 dias ou Anual) liberam trilhas e cotas de correção durante a vigência contratada, sem renovação automática surpresa.</li><li>Créditos de Professor Humano (1, 5 ou 12 redações) têm validade de 12 meses e prazo de devolutiva de até 48 horas úteis após o envio.</li></ul></section>
            <section><h2>5. Pagamentos, Direito de Arrependimento e Reembolso</h2><p>Pagamentos via Pix ou Cartão de Crédito são processados pelo Mercado Pago. Conforme o Art. 49 do CDC, você pode solicitar cancelamento e reembolso integral em até 7 dias corridos após a compra, caso os créditos não tenham sido integralmente consumidos.</p></section>
            <section><h2>6. Uso Permitido</h2><p>A plataforma deve ser utilizada exclusivamente para fins educacionais legítimos, com redações de autoria própria, sem tentativas de contornar limites de uso ou segurança.</p></section>
            <section><h2>7. Propriedade Intelectual e Limitação Educacional</h2><p>As redações enviadas permanecem de propriedade do aluno. As correções têm caráter educacional e não substituem a banca oficial do ENEM/INEP.</p></section>
            <section><h2>8. Modificações</h2><p>Estes Termos podem ser atualizados conforme a evolução do serviço ou exigências legais, com indicação de data no topo da página.</p></section>
            <section><h2>9. Suporte, Reembolsos e Contato</h2><p>Para dúvidas ou solicitações de reembolso, acesse a área de suporte em seu perfil na plataforma.</p></section>
          </article>`);
}

function buildPrivacyHtml() {
  return renderShell(`          <article style="max-width:48rem;">
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2rem;font-weight:700;margin:0 0 0.5rem;">Política de Privacidade</h1>
            <p style="color:#57534e;margin:0 0 2rem;">Última atualização: Dezembro de 2026</p>
            <section><h2>1. Dados Coletados</h2><p>Coletamos dados de conta (nome, email e foto via login Google), dados opcionais de perfil (curso e meta de nota), redações enviadas para transcrição ou correção, registros de compra retornados pelo Mercado Pago e dados de consumo de cotas.</p></section>
            <section><h2>2. Como Usamos seus Dados</h2><p>Utilizamos seus dados para autenticar seu acesso, corrigir e auditar redações na matriz oficial INEP, conciliar créditos adquiridos, enviar notificações transacionais e proteger a segurança do serviço.</p></section>
            <section><h2>3. Armazenamento e Operadores de Serviço</h2><p>Os dados ficam armazenados no Google Cloud Firestore / Firebase, com uso estritamente necessário de Google Gemini API, LanguageTool, Mercado Pago e Resend.</p></section>
            <section><h2>4. Crianças e Adolescentes (LGPD Art. 14)</h2><p>Estudantes menores de 18 anos devem utilizar a Plataforma sob ciência e supervisão de pais ou responsáveis legais.</p></section>
            <section><h2>5. Compartilhamento</h2><p>Suas redações são visíveis apenas para você, o professor corretor e administradores autorizados. Não vendemos nem cedemos dados pessoais para marketing de terceiros.</p></section>
            <section><h2>6. Seus Direitos (LGPD)</h2><p>Conforme a Lei nº 13.709/2018, você pode exportar uma cópia estruturada dos seus dados em JSON, corrigir dados cadastrais e solicitar exclusão da conta ou revogação de consentimento.</p></section>
            <section><h2>7. Armazenamento Local</h2><p>Usamos armazenamento essencial do navegador para manter sua sessão e salvar rascunhos locais, sem cookies de rastreamento publicitário de terceiros.</p></section>
            <section><h2>8. Contato do Encarregado / Suporte</h2><p>Pedidos formais via LGPD e dúvidas de privacidade podem ser encaminhados pelo canal de suporte no perfil do usuário.</p></section>
          </article>`);
}

function sortThemesForCatalog(themes) {
  return [...themes].sort((a, b) => {
    if (a.source !== b.source) return a.source === 'oficial' ? -1 : 1;
    if ((b.year || 0) !== (a.year || 0)) return (b.year || 0) - (a.year || 0);
    return String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
  });
}

function buildThemesIndexHtml(sortedThemes) {
  const officialCount = sortedThemes.filter((t) => t.source === 'oficial').length;
  const originalCount = sortedThemes.length - officialCount;

  const listItems = sortedThemes
    .map((theme) => {
      const sourceLabel =
        theme.source === 'oficial' ? `Oficial ENEM ${theme.year}` : `Inédito ${theme.year}`;
      return `              <li style="background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.25rem;list-style:none;">
                <p style="font-size:0.8125rem;color:#57534e;margin:0 0 0.375rem;">
                  <strong style="color:${theme.source === 'oficial' ? '#1d4ed8' : '#0f766e'};">${escapeHtml(sourceLabel)}</strong>
                  · ${escapeHtml(theme.axis)} · Dificuldade ${escapeHtml(theme.difficulty)}
                </p>
                <h2 style="font-size:1.125rem;font-weight:700;margin:0 0 0.5rem;">
                  <a href="/temas/${escapeHtml(theme.slug)}" style="color:#0c0a09;text-decoration:none;">${escapeHtml(theme.title)}</a>
                </h2>
                <p style="font-size:0.9375rem;color:#44403c;margin:0 0 0.75rem;">${escapeHtml(truncateDescription(theme.prompt, 190))}</p>
                <a href="/temas/${escapeHtml(theme.slug)}" style="font-size:0.9375rem;font-weight:600;color:#1d4ed8;text-decoration:none;">Ler proposta e textos motivadores →</a>
              </li>`;
    })
    .join('\n');

  return renderShell(`          <section>
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2rem;line-height:1.2;font-weight:700;margin:0 0 0.75rem;">
              Temas de redação do ENEM (${sortedThemes.length} propostas)
            </h1>
            <p style="font-size:1.0625rem;color:#44403c;max-width:48rem;margin:0 0 2rem;">
              Pratique com ${officialCount} temas oficiais do ENEM e ${originalCount} propostas inéditas, todos com textos motivadores completos e prontos para correção na matriz oficial do INEP (C1–C5).
            </p>
            <ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(20rem,1fr));gap:1rem;padding:0;margin:0;">
${listItems}
            </ul>
          </section>`);
}

function buildThemeDetailHtml(theme, allThemes) {
  const sourceLabel =
    theme.source === 'oficial' ? `Oficial ENEM ${theme.year}` : `Inédito ${theme.year}`;
  const blocks = parseMotivatingTexts(theme.motivatingTexts);
  const motivatingHtml = blocks
    .map((block) => {
      const headingHtml = block.heading
        ? `                <h3 style="font-size:1rem;font-weight:700;color:#1c1917;margin:1.25rem 0 0.375rem;">${escapeHtml(block.heading)}</h3>\n`
        : '';
      return `${headingHtml}                <p style="color:#44403c;margin:0 0 0.75rem;">${escapeHtml(block.body)}</p>`;
    })
    .join('\n');

  const related = allThemes
    .filter((item) => item.slug !== theme.slug && item.axis === theme.axis)
    .slice(0, 3);
  const fallbackRelated =
    related.length >= 2
      ? related
      : [
          ...related,
          ...allThemes.filter(
            (item) => item.slug !== theme.slug && !related.some((r) => r.slug === item.slug)
          ),
        ].slice(0, 3);

  const relatedHtml = fallbackRelated
    .map(
      (item) =>
        `                <li><a href="/temas/${escapeHtml(item.slug)}" style="color:#1d4ed8;text-decoration:none;font-weight:500;">${escapeHtml(item.title)}</a> <span style="color:#57534e;font-size:0.875rem;">(${escapeHtml(item.axis)})</span></li>`
    )
    .join('\n');

  const loginRedirect = `/login?redirect=${encodeURIComponent(`/temas/${theme.slug}`)}`;

  return renderShell(`          <article style="max-width:48rem;">
            <nav aria-label="Breadcrumb" style="font-size:0.875rem;color:#57534e;margin-bottom:1.25rem;">
              <a href="/" style="color:#44403c;text-decoration:none;">Início</a>
              <span aria-hidden="true"> / </span>
              <a href="/temas" style="color:#44403c;text-decoration:none;">Temas de redação</a>
              <span aria-hidden="true"> / </span>
              <span>${escapeHtml(theme.axis)}</span>
            </nav>
            <p style="font-size:0.875rem;color:#57534e;margin:0 0 0.5rem;">
              <strong style="color:${theme.source === 'oficial' ? '#1d4ed8' : '#0f766e'};">${escapeHtml(sourceLabel)}</strong>
              · Eixo: ${escapeHtml(theme.axis)} · Dificuldade: ${escapeHtml(theme.difficulty)}
            </p>
            <h1 style="font-family:'Source Serif 4',Georgia,serif;font-size:2rem;line-height:1.2;font-weight:700;margin:0 0 1.25rem;color:#0c0a09;">
              ${escapeHtml(theme.title)}
            </h1>
            <section style="background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.5rem;margin-bottom:1.5rem;">
              <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.75rem;">Proposta de redação</h2>
              <p style="color:#292524;margin:0;">${escapeHtml(theme.prompt)}</p>
            </section>
            <section style="background:#ffffff;border:1px solid #e7e5e4;border-radius:0.75rem;padding:1.5rem;margin-bottom:1.5rem;">
              <h2 style="font-size:1.25rem;font-weight:700;margin:0 0 0.5rem;">Textos motivadores</h2>
${motivatingHtml}
            </section>
            <section style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:0.75rem;padding:1.5rem;margin-bottom:2rem;">
              <h2 style="font-size:1.125rem;font-weight:700;margin:0 0 0.5rem;color:#1e3a8a;">Pratique este tema e receba correção nas 5 competências</h2>
              <p style="color:#1e40af;margin:0 0 1rem;">
                Comece grátis com 2 correções instantâneas com IA na matriz oficial do INEP (C1–C5) e opção de revisão final pelo Prof. Diego com áudio de até 90s.
              </p>
              <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
                <a href="${escapeHtml(loginRedirect)}" style="background:#1d4ed8;color:#ffffff;padding:0.75rem 1.25rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Escrever e corrigir grátis</a>
                <a href="/planos" style="border:1px solid #93c5fd;background:#ffffff;color:#1d4ed8;padding:0.75rem 1.25rem;border-radius:0.5rem;text-decoration:none;font-weight:600;">Ver planos</a>
              </div>
            </section>
            <section style="border-top:1px solid #e7e5e4;padding-top:1.25rem;">
              <h2 style="font-size:1.125rem;font-weight:700;margin:0 0 0.75rem;">Outros temas para praticar</h2>
              <ul style="padding-left:1.25rem;margin:0 0 1rem;display:grid;gap:0.5rem;">
${relatedHtml}
              </ul>
              <a href="/temas" style="color:#1d4ed8;font-weight:600;text-decoration:none;">← Ver todos os ${allThemes.length} temas de redação</a>
            </section>
          </article>`);
}

function buildSitemapXml(sortedThemes) {
  const entries = [
    { loc: `${BASE_URL}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${BASE_URL}/conheca/`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${BASE_URL}/planos`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${BASE_URL}/temas`, changefreq: 'weekly', priority: '0.9' },
    ...sortedThemes.map((theme) => ({
      loc: `${BASE_URL}/temas/${theme.slug}`,
      changefreq: 'monthly',
      priority: '0.8',
    })),
    { loc: `${BASE_URL}/login`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${BASE_URL}/termos`, changefreq: 'yearly', priority: '0.3' },
    { loc: `${BASE_URL}/privacidade`, changefreq: 'yearly', priority: '0.3' },
  ];

  const urlsXml = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n');

  return {
    count: entries.length,
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`,
  };
}

function writeRouteFile(relativePath, html) {
  const outPath = path.join(DIST_DIR, relativePath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

function writeIfChanged(filePath, content) {
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === content) {
    return false;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function main() {
  const startedAt = performance.now();
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`[prerender] Arquivo não encontrado: ${indexHtmlPath}. Execute "vite build" antes.`);
  }

  const baseTemplate = fs.readFileSync(indexHtmlPath, 'utf8');
  const themes = loadThemesFromSeedScript();
  const sortedThemes = sortThemesForCatalog(themes);

  const generatedFiles = [];

  // 1. Home (/)
  const homeHtml = renderDocument(baseTemplate, {
    title: 'Disserte · Redação do ENEM corrigida pelo mesmo professor',
    description:
      'Não é curso de vídeo. É prática guiada de redação do ENEM com correção instantânea com IA e versão final corrigida pelo Prof. Diego com áudio de até 90s seguindo a matriz oficial do INEP (C1–C5). Comece grátis.',
    canonicalUrl: `${BASE_URL}/`,
    ogTitle: 'Disserte · Redação do ENEM corrigida pelo mesmo professor',
    ogDescription:
      'Comece grátis: 2 correções com IA + diagnóstico nas 5 competências e plano de estudo. Na versão final, o Prof. Diego corrige linha a linha com áudio de até 90s.',
    twitterTitle: 'Disserte · Redação do ENEM corrigida pelo mesmo professor',
    twitterDescription:
      'Prática guiada de redação do ENEM com correção na hora e devolutiva em áudio de até 90s do Prof. Diego seguindo a matriz oficial do INEP (C1–C5).',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Disserte',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      inLanguage: 'pt-BR',
      url: `${BASE_URL}/`,
      description:
        'Plataforma de prática guiada e correção de redação do ENEM com correção instantânea com IA e revisão linha a linha do Prof. Diego com áudio de até 90s seguindo a matriz oficial do INEP (C1–C5).',
      publisher: {
        '@type': 'Organization',
        name: 'Disserte',
        url: `${BASE_URL}/`,
      },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'BRL',
        lowPrice: '0',
        highPrice: '159.90',
        offerCount: '6',
      },
    },
    rootHtml: buildHomeHtml(sortedThemes.length),
  });
  writeRouteFile('index.html', homeHtml);
  generatedFiles.push('dist/index.html');

  // 2. Planos (/planos)
  writeRouteFile(
    'planos/index.html',
    renderDocument(baseTemplate, {
      title: 'Planos e Preços · Disserte',
      description:
        'Comece grátis com 2 correções com IA. Escolha Prática (R$ 24,90), Com Professor (R$ 54,90 com áudio do Prof. Diego) ou correção avulsa a partir de R$ 19,90.',
      canonicalUrl: `${BASE_URL}/planos`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Planos e Preços · Disserte',
        url: `${BASE_URL}/planos`,
        inLanguage: 'pt-BR',
        mainEntity: {
          '@type': 'OfferCatalog',
          name: 'Planos Disserte',
          itemListElement: [
            {
              '@type': 'Offer',
              name: 'Grátis',
              price: '0',
              priceCurrency: 'BRL',
              description: '2 correções com IA + diagnóstico nas 5 competências do ENEM.',
            },
            {
              '@type': 'Offer',
              name: 'Com Professor (30 dias)',
              price: '54.90',
              priceCurrency: 'BRL',
              description:
                '30 correções com IA por 30 dias + 3 correções com o Prof. Diego e áudio de até 90s.',
            },
            {
              '@type': 'Offer',
              name: 'Prática (30 dias)',
              price: '24.90',
              priceCurrency: 'BRL',
              description: 'Trilhas de prática e 30 correções com IA por 30 dias.',
            },
            {
              '@type': 'Offer',
              name: '1 Correção com o Professor',
              price: '19.90',
              priceCurrency: 'BRL',
              description: 'Correção avulsa do Prof. Diego com áudio de até 90s.',
            },
          ],
        },
      },
      rootHtml: buildPlansHtml(),
    })
  );
  generatedFiles.push('dist/planos/index.html');

  // 3. Termos (/termos)
  writeRouteFile(
    'termos/index.html',
    renderDocument(baseTemplate, {
      title: 'Termos de Uso · Disserte',
      description:
        'Termos de Uso da plataforma Disserte: planos, créditos, validade de 12 meses, direito de arrependimento (Art. 49 do CDC) e uso permitido.',
      canonicalUrl: `${BASE_URL}/termos`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Termos de Uso · Disserte',
        url: `${BASE_URL}/termos`,
        inLanguage: 'pt-BR',
      },
      rootHtml: buildTermsHtml(),
    })
  );
  generatedFiles.push('dist/termos/index.html');

  // 4. Privacidade (/privacidade)
  writeRouteFile(
    'privacidade/index.html',
    renderDocument(baseTemplate, {
      title: 'Política de Privacidade · Disserte',
      description:
        'Política de Privacidade da Disserte conforme a LGPD (Lei nº 13.709/2018): dados coletados, uso, operadores, direitos do titular e armazenamento.',
      canonicalUrl: `${BASE_URL}/privacidade`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Política de Privacidade · Disserte',
        url: `${BASE_URL}/privacidade`,
        inLanguage: 'pt-BR',
      },
      rootHtml: buildPrivacyHtml(),
    })
  );
  generatedFiles.push('dist/privacidade/index.html');

  // 5. Temas (/temas)
  writeRouteFile(
    'temas/index.html',
    renderDocument(baseTemplate, {
      title: `Temas de Redação do ENEM (${sortedThemes.length} Propostas) · Disserte`,
      description: `Explore ${sortedThemes.length} propostas de redação do ENEM com textos motivadores completos: temas oficiais (2016 e 2020–2025) e inéditos organizados por eixo temático.`,
      canonicalUrl: `${BASE_URL}/temas`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `Temas de Redação do ENEM (${sortedThemes.length} Propostas)`,
        url: `${BASE_URL}/temas`,
        inLanguage: 'pt-BR',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: sortedThemes.length,
          itemListElement: sortedThemes.map((theme, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: theme.title,
            url: `${BASE_URL}/temas/${theme.slug}`,
          })),
        },
      },
      rootHtml: buildThemesIndexHtml(sortedThemes),
    })
  );
  generatedFiles.push('dist/temas/index.html');

  // 6. Temas individuais (/temas/<slug>)
  for (const theme of sortedThemes) {
    const sourceLabel =
      theme.source === 'oficial' ? `ENEM ${theme.year}` : `Tema inédito ${theme.year}`;
    const canonicalUrl = `${BASE_URL}/temas/${theme.slug}`;
    const description = truncateDescription(
      `${sourceLabel} (${theme.axis}): proposta de redação e textos motivadores sobre "${theme.title}". Pratique e receba correção nas 5 competências do INEP.`
    );

    writeRouteFile(
      path.join('temas', theme.slug, 'index.html'),
      renderDocument(baseTemplate, {
        title: `${theme.title} · Tema de Redação ENEM · Disserte`,
        description,
        canonicalUrl,
        ogType: 'article',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'LearningResource',
              name: theme.title,
              description,
              url: canonicalUrl,
              inLanguage: 'pt-BR',
              educationalLevel: 'Ensino Médio',
              educationalUse: 'Prática de redação do ENEM',
              learningResourceType: 'Proposta de redação',
              about: {
                '@type': 'Thing',
                name: theme.axis,
              },
              isAccessibleForFree: true,
              isPartOf: {
                '@type': 'CollectionPage',
                name: 'Temas de Redação do ENEM · Disserte',
                url: `${BASE_URL}/temas`,
              },
              provider: {
                '@type': 'Organization',
                name: 'Disserte',
                url: `${BASE_URL}/`,
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Início',
                  item: `${BASE_URL}/`,
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: 'Temas',
                  item: `${BASE_URL}/temas`,
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: theme.title,
                  item: canonicalUrl,
                },
              ],
            },
          ],
        },
        rootHtml: buildThemeDetailHtml(theme, sortedThemes),
      })
    );
    generatedFiles.push(`dist/temas/${theme.slug}/index.html`);
  }

  // 7. Sitemap XML
  const { count: sitemapCount, xml: sitemapXml } = buildSitemapXml(sortedThemes);
  writeRouteFile('sitemap.xml', sitemapXml);
  const publicSitemapUpdated = writeIfChanged(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml);

  const elapsedMs = (performance.now() - startedAt).toFixed(1);
  console.log(
    `[prerender] Gerados ${generatedFiles.length} HTMLs (${sortedThemes.length} temas) + sitemap.xml (${sitemapCount} URLs${publicSitemapUpdated ? ', public/sitemap.xml atualizado' : ', public/sitemap.xml sem alterações'}) em ${elapsedMs}ms.`
  );
}

main();
