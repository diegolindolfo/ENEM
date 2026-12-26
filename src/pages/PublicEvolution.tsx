import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, GraduationCap, Link2Off, Lock, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Alert, LoadingState } from '../components/ui/States';
import { COMPETENCIES, formatDatePtBr } from '../lib/design/tokens';
import { buttonStyles } from '../lib/design/styles';

interface PublicEssaySummary {
  id: string;
  themeTitle: string;
  gradedAt: string;
  totalScore: number;
  gradedBy: 'ai' | 'human';
  scores: { c1: number; c2: number; c3: number; c4: number; c5: number };
}

interface PublicEvolutionData {
  studentFirstName: string;
  goalScore: number | null;
  totalGraded: number;
  averageScore: number | null;
  bestScore: number | null;
  latestCompetencies: { c1: number; c2: number; c3: number; c4: number; c5: number } | null;
  essays: PublicEssaySummary[];
  updatedAt: string;
}

type ViewState = 'loading' | 'ready' | 'not_found' | 'error';

export default function PublicEvolution() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<ViewState>('loading');
  const [data, setData] = useState<PublicEvolutionData | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadEvolution = useCallback(async () => {
    if (!token || !token.trim()) {
      setState('not_found');
      setData(null);
      return;
    }

    setState('loading');
    setErrorMessage('');

    try {
      const response = await fetch(`/api/progress-share/view/${encodeURIComponent(token)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (response.status === 404) {
        setState('not_found');
        setData(null);
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || 'Não foi possível carregar este painel agora.');
      }

      const payload = (await response.json()) as PublicEvolutionData;
      setData(payload);
      setState('ready');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Erro de conexão. Verifique sua internet e tente novamente.'
      );
      setState('error');
    }
  }, [token]);

  useEffect(() => {
    void loadEvolution();
  }, [loadEvolution]);

  const goalProgress =
    data?.goalScore && data.bestScore !== null
      ? Math.min(100, Math.round((data.bestScore / data.goalScore) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-slate-900 flex flex-col">
      <header className="border-b border-stone-200/90 bg-[#f6f4ef]/95 backdrop-blur-xs sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <BrandLogo to="/" size="sm" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-medium text-stone-600">
            <Lock className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
            Somente leitura
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {state === 'loading' && (
          <div className="rounded-2xl bg-white border border-stone-200/90 p-8">
            <LoadingState label="Carregando relatório de evolução..." showMascot={false} />
          </div>
        )}

        {state === 'not_found' && (
          <section className="rounded-2xl bg-white border border-stone-200/90 p-8 sm:p-10 text-center max-w-lg mx-auto my-8 space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
              <Link2Off className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-2xl font-semibold tracking-[-0.02em] text-slate-900">
                Link inválido ou revogado
              </h1>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                Este link de acompanhamento não existe mais ou foi desativado pelo estudante.
                Peça um novo link para voltar a ver a evolução das notas.
              </p>
            </div>
            <div className="pt-2">
              <Link to="/" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Conhecer a Disserte
              </Link>
            </div>
          </section>
        )}

        {state === 'error' && (
          <section className="max-w-lg mx-auto my-8 space-y-4">
            <Alert variant="error" title="Não foi possível carregar o painel">
              <div className="space-y-3">
                <p>{errorMessage || 'Ocorreu um erro de rede ao buscar os dados.'}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  iconLeft={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => void loadEvolution()}
                >
                  Tentar novamente
                </Button>
              </div>
            </Alert>
          </section>
        )}

        {state === 'ready' && data && (
          <>
            <section className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1d4ed8]">
                Acompanhamento de redação ENEM
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-slate-900 leading-tight">
                Evolução de {data.studentFirstName}
              </h1>
              <p className="text-[15px] text-slate-600 leading-relaxed max-w-[65ch]">
                Painel compartilhado para responsáveis. Exibe apenas notas, competências e temas
                corrigidos — nunca o texto completo das redações.
              </p>
              {data.updatedAt && (
                <p className="text-xs text-stone-500 pt-1">
                  Atualizado em{' '}
                  {formatDatePtBr(data.updatedAt, {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              )}
            </section>

            {/* Resumo */}
            <section
              aria-label="Resumo de notas"
              className={`rounded-2xl bg-white border border-stone-200/90 shadow-xs grid divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80 ${
                data.goalScore ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
              }`}
            >
              <div className="p-5">
                <p className="text-xs font-medium text-stone-600">Média geral</p>
                <p className="mt-1.5 font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {data.averageScore ?? '—'}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">de 1000 pontos</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-stone-600">Maior nota</p>
                <p className="mt-1.5 font-serif text-3xl font-semibold text-[#1d4ed8] tabular-nums">
                  {data.bestScore ?? '—'}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">melhor resultado</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-stone-600">Corrigidas</p>
                <p className="mt-1.5 font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {data.totalGraded}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">
                  {data.totalGraded === 1 ? 'redação avaliada' : 'redações avaliadas'}
                </p>
              </div>
              {data.goalScore && (
                <div className="p-5 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-600">Meta definida</p>
                    <p className="mt-1.5 font-serif text-3xl font-semibold text-emerald-700 tabular-nums">
                      {data.goalScore}
                    </p>
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-[width] duration-300"
                        style={{ width: `${goalProgress}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-stone-500 tabular-nums">
                      {data.bestScore !== null && data.bestScore >= data.goalScore
                        ? 'Meta atingida'
                        : `${goalProgress}% da meta alcançada`}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Última redação: C1–C5 */}
            {data.latestCompetencies && (
              <section className="rounded-2xl bg-white border border-stone-200/90 shadow-xs p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Última redação por competência
                  </h2>
                  <p className="text-sm text-stone-600 mt-0.5">
                    Desempenho nos 5 critérios oficiais da matriz ENEM (escala 0 a 200).
                  </p>
                </div>

                <div className="space-y-3.5">
                  {COMPETENCIES.map((comp) => {
                    const value = data.latestCompetencies?.[comp.id] ?? 0;
                    const pct = Math.min(100, Math.max(0, (value / 200) * 100));
                    return (
                      <div key={comp.id}>
                        <div className="flex items-center justify-between text-sm mb-1.5">
                          <span className="font-medium text-slate-800">
                            {comp.code} · {comp.name}
                          </span>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {value}/200
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${comp.barClass} transition-[width] duration-300`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Lista cronológica */}
            <section className="rounded-2xl bg-white border border-stone-200/90 shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-stone-200/80 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Redações corrigidas
                  </h2>
                  <p className="text-sm text-stone-600 mt-0.5">
                    Histórico cronológico de temas, modalidade de correção e nota final.
                  </p>
                </div>
                <TrendingUp className="w-5 h-5 text-stone-400 shrink-0" aria-hidden="true" />
              </div>

              {data.essays.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-stone-600">
                  Ainda não há redações corrigidas para exibir neste relatório.
                </div>
              ) : (
                <>
                  {/* Tabela desktop */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200/80 bg-[#faf8f4] text-xs font-semibold uppercase tracking-wider text-stone-500">
                          <th className="py-3 px-6">Tema</th>
                          <th className="py-3 px-4">Data</th>
                          <th className="py-3 px-4">Correção</th>
                          <th className="py-3 px-6 text-right">Nota</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200/70 text-sm">
                        {data.essays.map((essay) => (
                          <tr key={essay.id} className="hover:bg-[#faf8f4]/70 transition-colors">
                            <td className="py-4 px-6">
                              <p className="font-medium text-slate-900 leading-snug">
                                {essay.themeTitle}
                              </p>
                              <p className="mt-1 text-xs text-stone-500 tabular-nums">
                                C1 {essay.scores.c1} · C2 {essay.scores.c2} · C3 {essay.scores.c3}{' '}
                                · C4 {essay.scores.c4} · C5 {essay.scores.c5}
                              </p>
                            </td>
                            <td className="py-4 px-4 text-stone-600 whitespace-nowrap tabular-nums">
                              {formatDatePtBr(essay.gradedAt, {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap">
                              {essay.gradedBy === 'human' ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                  <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                                  Professor
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] border border-blue-200/80 px-2.5 py-0.5 text-xs font-semibold text-[#1d4ed8]">
                                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                  IA INEP
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right whitespace-nowrap">
                              <span className="font-serif text-xl font-semibold text-slate-900 tabular-nums">
                                {essay.totalScore}
                              </span>
                              <span className="text-xs text-stone-400 ml-0.5">/1000</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Lista mobile */}
                  <div className="md:hidden divide-y divide-stone-200/70">
                    {data.essays.map((essay) => (
                      <div key={essay.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-[15px] font-medium text-slate-900 leading-snug">
                            {essay.themeTitle}
                          </h3>
                          <span className="shrink-0 font-serif text-xl font-semibold text-slate-900 tabular-nums">
                            {essay.totalScore}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-stone-400" aria-hidden="true" />
                            {formatDatePtBr(essay.gradedAt, {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          {essay.gradedBy === 'human' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 font-semibold text-emerald-800">
                              <GraduationCap className="w-3 h-3" aria-hidden="true" />
                              Professor
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#eff6ff] border border-blue-200/80 px-2 py-0.5 font-semibold text-[#1d4ed8]">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              IA INEP
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500 tabular-nums">
                          C1 {essay.scores.c1} · C2 {essay.scores.c2} · C3 {essay.scores.c3} · C4{' '}
                          {essay.scores.c4} · C5 {essay.scores.c5}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-stone-200/90 py-6 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <p>
            Relatório gerado pela{' '}
            <Link to="/" className="font-semibold text-slate-700 hover:text-[#1d4ed8]">
              Disserte
            </Link>{' '}
            · O estudante pode revogar este link a qualquer momento.
          </p>
          <Link to="/" className="font-medium text-[#1d4ed8] hover:underline">
            Ir para a Disserte
          </Link>
        </div>
      </footer>
    </div>
  );
}
