import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  PenLine,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePageMeta } from '../lib/seo';
import { getPublicThemeBySlug, getRelatedThemes } from '../lib/themes/catalog';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import { buttonStyles } from '../lib/design/styles';
import { BrandLogo } from '../components/ui/BrandLogo';

interface MotivatingBlock {
  label: string;
  body: string;
}

function parseMotivatingTexts(raw: string): MotivatingBlock[] {
  const chunks = String(raw || '')
    .trim()
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);

  return chunks.map((chunk, index) => {
    const match = chunk.match(/^(TEXTO\s+[IVXLC]+)\s*\n+([\s\S]+)$/i);
    if (match) {
      return {
        label: match[1].toUpperCase(),
        body: match[2].trim(),
      };
    }
    return {
      label: `TEXTO ${index + 1}`,
      body: chunk,
    };
  });
}

interface AxisGuidance {
  c2: string;
  c3: string;
  c5: string;
}

const DEFAULT_AXIS_GUIDANCE: AxisGuidance = {
  c2: 'Articule dados históricos, leis ou referências culturais diretamente às palavras-chave do recorte temático — evite citações genéricas que caberiam em qualquer tema.',
  c3: 'Defina uma tese clara já na introdução e desdobre dois argumentos complementares (causas ou consequências distintas), explicando o "porquê" e o "como" em cada parágrafo.',
  c5: 'Apresente pelo menos uma proposta completa com os 5 elementos exigidos pelo ENEM: agente, ação, modo/meio, efeito (finalidade) e detalhamento, respeitando os direitos humanos.',
};

const AXIS_GUIDANCE_MAP: Record<string, AxisGuidance> = {
  'Direitos Humanos': {
    c2: 'Conecte o recorte à Constituição Federal de 1988, a tratados internacionais ou a marcos legais específicos da minoria/grupo em debate, evitando citar a Constituição de forma vaga.',
    c3: 'Explique a distância entre o direito previsto em lei e a prática social cotidiana, sustentando com causas estruturais (ex.: negligência estatal, estigma cultural ou barreira geográfica).',
    c5: 'Priorize agentes públicos competentes (ministérios, Defensoria Pública, escolas) com ações concretas de acesso, fiscalização e educação em direitos humanos, detalhando como serão executadas.',
  },
  Saúde: {
    c2: 'Use dados da OMS, diretrizes do SUS ou referências históricas da saúde pública brasileira para contextualizar o problema sem parafrasear integralmente os textos motivadores.',
    c3: 'Evite tratar a questão apenas como escolha individual: mostre como fatores sociais, econômicos, informacionais e de acesso a serviços públicos moldam o cenário analisado.',
    c5: 'Envolva o Ministério da Saúde, secretarias estaduais/municipais ou escolas em campanhas informativas e ampliação da rede de atendimento (CAPS, UBS, busca ativa), especificando meio e finalidade.',
  },
  Educação: {
    c2: 'Articule o tema ao art. 205 da Constituição, à LDB ou a pensadores da educação (como Paulo Freire ou Anísio Teixeira), explicando a relação exata entre o repertório e o problema proposto.',
    c3: 'Diferencie barreiras de acesso, permanência e qualidade de aprendizagem. Mostre o impacto de longo prazo das desigualdades regionais e socioeconômicas na trajetória escolar.',
    c5: 'Combine ações do MEC, secretarias de educação e comunidade escolar com verba, formação continuada docente, tutoria ou infraestrutura concreta, sempre detalhando o modo de execução.',
  },
  Cultura: {
    c2: 'Valorize repertórios brasileiros — literatura, cinema, patrimônio histórico, leis de fomento ou pensadores como Antonio Candido e Abdias do Nascimento — para demonstrar domínio produtivo.',
    c3: 'Analise tanto a dimensão material (acesso, verba, equipamentos culturais) quanto a simbólica (apagamento, estereótipos ou falta de representatividade) do problema cultural.',
    c5: 'Acione o Ministério da Cultura, prefeituras e redes de ensino para ações de preservação, circulação e educação patrimonial, detalhando público-alvo e continuidade da política.',
  },
  Tecnologia: {
    c2: 'Relacione o debate a legislações atuais (Marco Civil, LGPD, Estatuto Digital) ou conceitos de comunicação e sociologia contemporânea (como pós-verdade ou arquitetura de escolha).',
    c3: 'Discuta o equilíbrio entre inovação tecnológica e proteção social: explique como modelos de negócio algorítmicos e baixa educação midiática retroalimentam o problema.',
    c5: 'Proponha atuação articulada entre Poder Legislativo/órgãos reguladores, plataformas digitais e escolas (transparência, rotulagem, fiscalização e letramento digital), com os 5 elementos claros.',
  },
  'Meio Ambiente': {
    c2: 'Mobilize conceitos como justiça climática, racismo ambiental, relatórios do IPCC ou dispositivos legais ambientais, conectando-os diretamente à realidade urbana ou regional brasileira.',
    c3: 'Mostre como decisões econômicas e de planejamento territorial recaem de forma desigual sobre populações vulneráveis, evitando culpar exclusivamente o comportamento individual.',
    c5: 'Direcione medidas ao Ministério do Meio Ambiente, prefeituras e Defesa Civil — unindo fiscalização, infraestrutura verde, ordenamento territorial e participação comunitária.',
  },
  'Trabalho e Economia': {
    c2: 'Recorra a indicadores do IBGE, referências sobre o mundo do trabalho (ex.: OIT, CLT, economia do cuidado ou plataformização) para sustentar sua argumentação com precisão.',
    c3: 'Evidencie as consequências concretas sobre renda, proteção previdenciária, desigualdade de gênero/raça e dignidade humana, mostrando quem ganha e quem arca com os custos.',
    c5: 'Articule Ministério do Trabalho, Congresso Nacional e empresas para políticas de proteção social, formalização, fiscalização ou ampliação de serviços públicos de apoio.',
  },
  'Sociedade e Cidadania': {
    c2: 'Use autores brasileiros (ex.: Gilberto Dimenstein, Josué de Castro, Milton Santos) ou o pacto constitucional de 1988 para tensionar o ideal democrático frente à realidade social.',
    c3: 'Investigue como desigualdade socioeconômica, falta de infraestrutura pública e preconceitos estruturais limitam o exercício pleno da cidadania no cotidiano brasileiro.',
    c5: 'Combine políticas públicas intersetoriais (saúde, assistência, mobilidade ou urbanismo) com participação social e metas claras de execução, detalhando agente ou ação.',
  },
  Segurança: {
    c2: 'Apoie-se em marcos legais (Lei Maria da Penha, Marco Civil, LGPD, tipificações penais recentes) e dados de segurança pública, conectando-os à prevenção e à impunidade.',
    c3: 'Diferencie falha de investigação/fiscalização, vulnerabilidade das vítimas e causas culturais ou tecnológicas que facilitam a prática criminosa.',
    c5: 'Proponha ações respeitosas aos direitos humanos envolvendo Ministério da Justiça, polícias especializadas, plataformas/bancos e campanhas preventivas de educação cidadã.',
  },
};

function buildMetaDescription(title: string, axis: string, source: 'oficial' | 'inedito', year: number): string {
  const origin = source === 'oficial' ? `ENEM ${year}` : 'tema inédito';
  const base = `Proposta completa de redação (${origin}, eixo ${axis}): "${title}". Leia os textos motivadores e veja como abordar C2, C3 e C5.`;
  return base.length <= 160 ? base : `${base.slice(0, 157)}...`;
}

function PublicHeader({
  isLoggedIn,
  dashboardPath,
}: {
  isLoggedIn: boolean;
  dashboardPath: string;
}) {
  return (
    <header className="sticky top-0 z-40 bg-[#f6f4ef]/90 backdrop-blur-md border-b border-stone-200/70">
      <nav
        aria-label="Navegação principal"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3"
      >
        <BrandLogo to="/" />

        <div className="hidden md:flex items-center gap-7">
          <Link
            to="/"
            className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Início
          </Link>
          <Link
            to="/temas"
            className="text-sm font-semibold text-[#1d4ed8] rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Temas
          </Link>
          <Link
            to="/planos"
            className="text-sm font-medium text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Planos
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isLoggedIn ? (
            <Link to={dashboardPath} className={buttonStyles({ variant: 'primary', size: 'sm' })}>
              Meu painel
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-semibold text-slate-700 hover:text-[#1d4ed8] transition-colors rounded-lg px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Entrar
              </Link>
              <Link to="/login" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                Começar grátis
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="py-8 border-t border-stone-200/90 bg-[#f6f4ef]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-5">
          <BrandLogo to="/" size="sm" />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors"
            >
              Início
            </Link>
            <Link
              to="/temas"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors"
            >
              Temas
            </Link>
            <Link
              to="/planos"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors"
            >
              Planos
            </Link>
            <Link
              to="/termos"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors"
            >
              Termos de Uso
            </Link>
            <Link
              to="/privacidade"
              className="text-sm font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors"
            >
              Privacidade
            </Link>
          </div>
          <p className="text-sm text-slate-600">
            © 2026 Disserte · {PROFESSOR_PROFILE.name}.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function PublicThemeDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { currentUser, userProfile } = useAuth();

  const theme = useMemo(() => getPublicThemeBySlug(slug || ''), [slug]);
  const isLoggedIn = Boolean(currentUser && userProfile);
  const dashboardPath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
        ? '/corrector'
        : '/student';

  usePageMeta({
    title: theme
      ? `${theme.title} · Tema de Redação ENEM | Disserte`
      : 'Tema não encontrado | Disserte',
    description: theme
      ? buildMetaDescription(theme.title, theme.axis, theme.source, theme.year)
      : 'O tema de redação solicitado não foi encontrado. Explore todos os temas oficiais e inéditos na Disserte.',
    canonicalPath: theme ? `/temas/${theme.slug}` : '/temas',
  });

  if (!theme) {
    return (
      <div className="min-h-screen bg-[#f6f4ef] text-slate-900 flex flex-col">
        <PublicHeader isLoggedIn={isLoggedIn} dashboardPath={dashboardPath} />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full rounded-2xl bg-white border border-stone-200 p-8 text-center shadow-2xs">
            <p className="text-5xl font-black tracking-tight text-[#1d4ed8] tabular-nums mb-2">
              404
            </p>
            <h1 className="font-serif text-2xl font-semibold tracking-[-0.025em] text-slate-900 mb-2">
              Tema não encontrado
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Não encontramos uma proposta de redação com esse endereço. Explore nosso catálogo
              completo com temas oficiais do ENEM e inéditos.
            </p>
            <Link to="/temas" className={buttonStyles({ variant: 'primary', fullWidth: true })}>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Ver todos os temas
            </Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const targetEditorUrl = `/student/new-essay?theme=${theme.id}`;
  const writeHref = isLoggedIn
    ? targetEditorUrl
    : `/login?redirect=${encodeURIComponent(targetEditorUrl)}`;

  const motivatingBlocks = parseMotivatingTexts(theme.motivatingTexts);
  const guidance = AXIS_GUIDANCE_MAP[theme.axis] || DEFAULT_AXIS_GUIDANCE;
  const relatedThemes = getRelatedThemes(theme, 3);
  const isOfficial = theme.source === 'oficial';

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900 flex flex-col">
      <PublicHeader isLoggedIn={isLoggedIn} dashboardPath={dashboardPath} />

      <main className="flex-1">
        <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600 mb-6"
          >
            <Link to="/" className="hover:text-[#1d4ed8] transition-colors">
              Início
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <Link to="/temas" className="hover:text-[#1d4ed8] transition-colors">
              Temas
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-medium text-slate-900">{theme.axis}</span>
          </nav>

          {/* Cabeçalho do tema */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                  isOfficial
                    ? 'bg-[#eff6ff] text-[#1d4ed8] border-blue-200'
                    : 'bg-white text-slate-700 border-stone-300'
                }`}
              >
                {isOfficial ? `ENEM ${theme.year}` : 'Tema inédito'}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white border border-stone-200 text-slate-700">
                {theme.axis}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white border border-stone-200 text-slate-600">
                Dificuldade: {theme.difficulty}
              </span>
            </div>

            <h1 className="font-serif text-[1.9rem] sm:text-4xl lg:text-[2.65rem] font-semibold tracking-[-0.025em] leading-[1.14] text-slate-950 text-balance">
              {theme.title}
            </h1>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link to={writeHref} className={buttonStyles({ variant: 'primary', size: 'lg' })}>
                <PenLine className="w-4 h-4" aria-hidden="true" />
                Escrever redação sobre este tema grátis
              </Link>
              <Link to="/temas" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                Ver outros temas
              </Link>
            </div>
          </header>

          {/* Proposta completa */}
          <section
            aria-labelledby="proposta-heading"
            className="mt-10 rounded-2xl bg-white border border-stone-200/90 p-6 sm:p-8 shadow-2xs"
          >
            <h2
              id="proposta-heading"
              className="flex items-center gap-2 font-serif text-xl sm:text-2xl font-semibold text-slate-950 mb-3"
            >
              <BookOpen className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />
              Proposta de redação
            </h2>
            <p className="text-base sm:text-[1.05rem] text-slate-800 leading-relaxed">
              {theme.prompt}
            </p>
          </section>

          {/* Textos motivadores */}
          <section aria-labelledby="textos-motivadores-heading" className="mt-8 space-y-4">
            <h2
              id="textos-motivadores-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-slate-950"
            >
              Textos motivadores
            </h2>

            <div className="space-y-4">
              {motivatingBlocks.map((block) => (
                <div
                  key={block.label}
                  className="rounded-2xl bg-white border border-stone-200/90 p-5 sm:p-6 shadow-2xs"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#1d4ed8] mb-2">
                    {block.label}
                  </p>
                  <p className="text-base text-slate-800 leading-relaxed">{block.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Como abordar este tema (C2, C3 e C5) */}
          <section
            aria-labelledby="como-abordar-heading"
            className="mt-10 rounded-2xl bg-[#faf9f6] border border-stone-200/90 p-6 sm:p-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <Compass className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />
              <h2
                id="como-abordar-heading"
                className="font-serif text-xl sm:text-2xl font-semibold text-slate-950"
              >
                Como abordar este tema na redação (C2, C3 e C5)
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="border-t-2 border-[#1d4ed8] pt-3 space-y-1.5">
                <p className="text-sm font-bold text-[#1d4ed8]">C2 · Repertório e tema</p>
                <p className="text-sm text-slate-700 leading-relaxed">{guidance.c2}</p>
              </div>
              <div className="border-t-2 border-stone-300 pt-3 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">C3 · Argumentação</p>
                <p className="text-sm text-slate-700 leading-relaxed">{guidance.c3}</p>
              </div>
              <div className="border-t-2 border-stone-300 pt-3 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">C5 · Intervenção</p>
                <p className="text-sm text-slate-700 leading-relaxed">{guidance.c5}</p>
              </div>
            </div>
          </section>

          {/* Bloco de conversão final */}
          <section className="mt-10 rounded-2xl bg-[#1d4ed8] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="font-serif text-2xl sm:text-[1.75rem] font-semibold leading-tight">
                Pronto para escrever sobre este tema?
              </h2>
              <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                Envie sua redação e receba correção instantânea nas 5 competências (C1–C5) com
                alerta de repertório de bolso — grátis na sua conta.
              </p>
            </div>
            <Link
              to={writeHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-[#1d4ed8] hover:bg-blue-50 font-semibold px-6 py-3.5 text-sm sm:text-base shadow-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d4ed8]"
            >
              Escrever redação sobre este tema grátis
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </section>
        </article>

        {/* Outros temas do mesmo eixo */}
        {relatedThemes.length > 0 && (
          <section
            aria-labelledby="related-themes-heading"
            className="py-12 border-t border-stone-200/80 bg-white"
          >
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                <h2
                  id="related-themes-heading"
                  className="font-serif text-2xl font-semibold text-slate-950"
                >
                  Outros temas do mesmo eixo
                </h2>
                <Link
                  to="/temas"
                  className="text-sm font-semibold text-[#1d4ed8] hover:text-[#1e40af] inline-flex items-center gap-1"
                >
                  Ver todos os temas
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relatedThemes.map((related) => (
                  <Link
                    key={related.id}
                    to={`/temas/${related.slug}`}
                    className="group rounded-2xl bg-[#faf9f6] border border-stone-200/90 p-5 flex flex-col justify-between gap-4 hover:border-[#1d4ed8]/50 hover:bg-white transition-[background-color,border-color]"
                  >
                    <div className="space-y-2">
                      <span className="inline-flex items-center text-xs font-semibold text-[#1d4ed8]">
                        {related.source === 'oficial' ? `ENEM ${related.year}` : 'Tema inédito'}
                      </span>
                      <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">
                        {related.axis}
                      </p>
                      <h3 className="font-serif text-base font-semibold leading-snug text-slate-950 group-hover:text-[#1d4ed8] transition-colors">
                        {related.title}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#1d4ed8]">
                      Ler proposta
                      <ArrowRight
                        className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
