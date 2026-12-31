import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Search, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePageMeta } from '../lib/seo';
import { PUBLIC_THEMES, PUBLIC_THEME_AXES } from '../lib/themes/catalog';
import { PROFESSOR_PROFILE } from '../lib/brand/professor';
import { buttonStyles } from '../lib/design/styles';
import { BrandLogo } from '../components/ui/BrandLogo';

const DIFFICULTY_STYLES: Record<string, string> = {
  Fácil: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Média: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Difícil: 'bg-rose-50 text-rose-800 border-rose-200/80',
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function PublicThemes() {
  const { currentUser, userProfile } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedAxis, setSelectedAxis] = useState<string>('Todos');

  usePageMeta({
    title: 'Temas de Redação do ENEM (2016–2025 e Inéditos) | Disserte',
    description:
      'Banco completo com 22 propostas de redação do ENEM e temas inéditos comentados, textos motivadores e dicas de C2, C3 e C5 para treinar grátis na Disserte.',
    canonicalPath: '/temas',
  });

  const isLoggedIn = Boolean(currentUser && userProfile);
  const dashboardPath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
        ? '/corrector'
        : '/student';

  const officialCount = useMemo(
    () => PUBLIC_THEMES.filter((t) => t.source === 'oficial').length,
    []
  );
  const unpublishedCount = PUBLIC_THEMES.length - officialCount;

  const filteredThemes = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return PUBLIC_THEMES.filter((theme) => {
      if (selectedAxis !== 'Todos' && theme.axis !== selectedAxis) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = normalizeSearch(
        `${theme.title} ${theme.axis} ${theme.source === 'oficial' ? `enem ${theme.year}` : 'inedito'} ${theme.motivatingTexts}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [query, selectedAxis]);

  const hasActiveFilters = query.trim().length > 0 || selectedAxis !== 'Todos';

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900 flex flex-col">
      {/* Header fixo enxuto */}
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
              aria-current="page"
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

      <main className="flex-1">
        {/* Hero editorial */}
        <section className="pt-10 pb-8 sm:pt-14 sm:pb-10 border-b border-stone-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#1d4ed8] mb-3">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Banco editorial Disserte
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-[-0.025em] leading-[1.1] text-slate-950">
                Temas de redação do ENEM para treinar agora
              </h1>
              <p className="mt-3 sm:mt-4 text-base sm:text-lg text-slate-700 leading-relaxed max-w-[60ch]">
                {officialCount} provas oficiais anteriores (2016–2025) e {unpublishedCount} temas
                inéditos com textos motivadores completos e orientações para C2, C3 e C5.
              </p>
            </div>

            {/* Busca e filtro por eixo */}
            <div className="mt-8 space-y-4">
              <div className="relative max-w-xl">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por tema, palavra-chave ou eixo..."
                  aria-label="Buscar temas de redação"
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-white border border-stone-300/90 text-sm text-slate-900 placeholder:text-slate-500 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-[#1d4ed8] transition"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-stone-100 transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Filtrar por eixo temático"
                className="flex flex-wrap items-center gap-2"
              >
                {['Todos', ...PUBLIC_THEME_AXES].map((axis) => {
                  const isActive = selectedAxis === axis;
                  return (
                    <button
                      key={axis}
                      type="button"
                      onClick={() => setSelectedAxis(axis)}
                      aria-pressed={isActive}
                      className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        isActive
                          ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]'
                          : 'bg-white text-slate-700 border-stone-200 hover:border-[#1d4ed8]/40 hover:text-[#1d4ed8]'
                      }`}
                    >
                      {axis}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Grid de temas */}
        <section className="py-10 sm:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4 mb-6">
              <p className="text-sm text-slate-600 tabular-nums">
                {filteredThemes.length === 1
                  ? '1 tema encontrado'
                  : `${filteredThemes.length} temas encontrados`}
                {selectedAxis !== 'Todos' ? ` em ${selectedAxis}` : ''}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedAxis('Todos');
                  }}
                  className="text-sm font-semibold text-[#1d4ed8] hover:text-[#1e40af] underline underline-offset-4 cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {filteredThemes.length === 0 ? (
              <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center max-w-lg mx-auto">
                <p className="font-serif text-xl font-semibold text-slate-900">
                  Nenhum tema encontrado
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Tente buscar outro termo ou limpar os filtros para ver todas as{' '}
                  {PUBLIC_THEMES.length} propostas disponíveis.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedAxis('Todos');
                  }}
                  className={`mt-5 ${buttonStyles({ variant: 'primary', size: 'sm' })}`}
                >
                  Mostrar todos os temas
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredThemes.map((theme) => {
                  const isOfficial = theme.source === 'oficial';
                  return (
                    <Link
                      key={theme.id}
                      to={`/temas/${theme.slug}`}
                      className="group rounded-2xl bg-white border border-stone-200/90 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-2xs hover:border-[#1d4ed8]/50 hover:shadow-md transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              isOfficial
                                ? 'bg-[#eff6ff] text-[#1d4ed8] border-blue-200/90'
                                : 'bg-stone-100 text-slate-700 border-stone-200'
                            }`}
                          >
                            {isOfficial ? `ENEM ${theme.year}` : 'Tema inédito'}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                              DIFFICULTY_STYLES[theme.difficulty] || DIFFICULTY_STYLES.Média
                            }`}
                          >
                            {theme.difficulty}
                          </span>
                        </div>

                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                          {theme.axis}
                        </p>

                        <h2 className="font-serif text-lg sm:text-[1.2rem] font-semibold leading-snug text-slate-950 group-hover:text-[#1d4ed8] transition-colors">
                          {theme.title}
                        </h2>
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-sm font-semibold text-[#1d4ed8]">
                        <span>Ver proposta e textos</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* CTA editorial inferior */}
        <section className="py-12 border-t border-stone-200/80 bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">
              Escolha um tema e receba nota C1–C5 grátis
            </h2>
            <p className="mt-2.5 text-base text-slate-600 max-w-[54ch] mx-auto">
              Crie sua conta gratuita para ganhar 2 correções instantâneas com IA e conhecer a
              devolutiva em áudio do {PROFESSOR_PROFILE.shortName}.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to={isLoggedIn ? '/student/new-essay' : '/login'}
                className={buttonStyles({ variant: 'primary', size: 'lg' })}
              >
                {isLoggedIn ? 'Escrever uma redação' : 'Começar grátis'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link to="/planos" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                Conhecer planos
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Disserte */}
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
    </div>
  );
}
