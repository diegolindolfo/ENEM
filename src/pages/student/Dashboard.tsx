import React, { useEffect, useMemo, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, Theme } from '../../types';
import { Link } from 'react-router-dom';
import {
  Plus,
  FileText,
  RefreshCw,
  ArrowRight,
  Sparkles,
  BookOpen,
  ChevronRight,
  Target,
  Trophy,
} from 'lucide-react';
import { COMPETENCIES, ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/States';

export default function StudentDashboard() {
  const { userProfile } = useAuth();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [suggestedThemes, setSuggestedThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [themesLoading, setThemesLoading] = useState(true);

  useEffect(() => {
    if (!userProfile) return;

    const qAll = query(
      collection(db, 'essays'),
      where('studentId', '==', userProfile.uid),
      orderBy('submittedAt', 'desc')
    );

    const unsubscribeAll = onSnapshot(
      qAll,
      (snapshot) => {
        const essaysData = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Essay, 'id'>),
        }));
        setEssays(essaysData);
        setLoading(false);
      },
      () => setLoading(false)
    );

    const fetchThemes = async () => {
      try {
        const qThemes = query(collection(db, 'themes'), where('active', '==', true), limit(4));
        const themesSnapshot = await getDocs(qThemes);
        setSuggestedThemes(
          themesSnapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) }))
        );
      } finally {
        setThemesLoading(false);
      }
    };

    fetchThemes();

    return () => unsubscribeAll();
  }, [userProfile]);

  const gradedEssays = useMemo(() => essays.filter((e) => e.status === 'graded'), [essays]);
  const recentEssays = useMemo(() => essays.slice(0, 4), [essays]);

  const averageScore = useMemo(() => {
    if (gradedEssays.length === 0) return 0;
    return Math.round(
      gradedEssays.reduce((acc, curr) => acc + (curr.totalScore || 0), 0) / gradedEssays.length
    );
  }, [gradedEssays]);

  const highestScore = useMemo(() => {
    if (gradedEssays.length === 0) return 0;
    return Math.max(...gradedEssays.map((e) => e.totalScore || 0));
  }, [gradedEssays]);

  const { categories: competencyAverages, weakestId } = useMemo(() => {
    if (gradedEssays.length === 0) {
      return {
        weakestId: null as string | null,
        categories: COMPETENCIES.map((comp) => ({
          ...comp,
          progress: 0,
          avgLabel: '—',
        })),
      };
    }

    const sums = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
    gradedEssays.forEach((e) => {
      sums.c1 += e.scores?.c1 || 0;
      sums.c2 += e.scores?.c2 || 0;
      sums.c3 += e.scores?.c3 || 0;
      sums.c4 += e.scores?.c4 || 0;
      sums.c5 += e.scores?.c5 || 0;
    });
    const n = gradedEssays.length;

    const list = COMPETENCIES.map((comp) => {
      const avg = Math.round(sums[comp.id] / n);
      return {
        ...comp,
        progress: Math.round((sums[comp.id] / n / 200) * 100),
        avgLabel: `${avg}/200`,
      };
    });
    const sorted = [...list].sort((a, b) => a.progress - b.progress);
    return { categories: list, weakestId: sorted[0].id };
  }, [gradedEssays]);

  const firstName = userProfile?.name?.split(' ')[0] || 'Estudante';

  return (
    <div>
      <PageHeader
        title={`Olá, ${firstName}!`}
        subtitle="Acompanhe seu desempenho nas 5 competências e envie sua próxima redação."
        sticky={false}
        leading={
          <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 p-1.5 items-center justify-center">
            <img
              src="/assets/escritor.png"
              alt="Mascote Escritor"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        }
        actions={
          <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary' })}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova Redação
          </Link>
        }
      />

      <PageContainer className="space-y-8">
        {/* KPIs */}
        <section aria-label="Resumo de desempenho">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Redações"
                value={essays.length}
                tone="indigo"
                icon={<FileText className="w-5 h-5" />}
              />
              <StatCard
                label="Média Geral"
                value={averageScore || '—'}
                tone="sky"
                icon={<Target className="w-5 h-5" />}
              />
              <StatCard
                label="Maior Nota"
                value={highestScore || '—'}
                tone="emerald"
                icon={<Trophy className="w-5 h-5" />}
              />
              <StatCard
                label="Corrigidas"
                value={gradedEssays.length}
                tone="amber"
                icon={<Sparkles className="w-5 h-5" />}
              />
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Competencies & Suggested Themes */}
          <div className="lg:col-span-8 space-y-8">
            <section aria-labelledby="comp-perf-heading">
              <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
                <div>
                  <h2 id="comp-perf-heading" className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                    Desempenho por Competência
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Média acumulada das suas redações corrigidas.
                  </p>
                </div>
                <Link
                  to="/student/study"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700 rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Estudar
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <Card padding="none" className="divide-y divide-slate-100 overflow-hidden">
                {competencyAverages.map((comp) => {
                  const isWeakest = weakestId === comp.id;
                  return (
                    <Link
                      key={comp.id}
                      to="/student/evolution"
                      className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 hover:bg-slate-50/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${comp.dotClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {comp.code} · {comp.name}
                            </span>
                            {isWeakest && (
                              <Badge tone="amber">Foco prioritário</Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:w-56 shrink-0 pl-5 sm:pl-0">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${comp.barClass} transition-all duration-500`}
                            style={{ width: `${comp.progress}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-700 tabular-nums w-14 text-right">
                          {comp.avgLabel}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </Card>
            </section>

            <section aria-labelledby="themes-heading">
              <div className="flex items-end justify-between gap-2 mb-4">
                <div>
                  <h2 id="themes-heading" className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                    Temas em Alta
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Pratique com propostas atualizadas no padrão oficial do ENEM.
                  </p>
                </div>
              </div>

              {themesLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-36 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
                    />
                  ))}
                </div>
              ) : suggestedThemes.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="w-6 h-6" />}
                  title="Nenhum tema disponível no momento"
                  description="Você ainda pode enviar uma redação com tema personalizado."
                  action={
                    <Link
                      to="/student/new-essay"
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                    >
                      Escrever tema livre
                    </Link>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {suggestedThemes.map((theme) => (
                    <Link
                      key={theme.id}
                      to="/student/new-essay"
                      state={{ themeId: theme.id }}
                      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl"
                    >
                      <Card interactive padding="md" className="h-full flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="bg-indigo-50 text-indigo-600 w-9 h-9 rounded-xl inline-flex items-center justify-center">
                              <BookOpen className="w-4 h-4" aria-hidden="true" />
                            </span>
                            {theme.axis && <Badge tone="slate">{theme.axis}</Badge>}
                          </div>
                          <h3 className="text-base font-semibold text-slate-900 line-clamp-2 leading-snug mb-4 group-hover:text-indigo-700 transition-colors">
                            {theme.title}
                          </h3>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                          Escrever agora
                          <ArrowRight
                            className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                          />
                        </span>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Recent Activity */}
          <aside className="lg:col-span-4 lg:sticky lg:top-8" aria-labelledby="activity-heading">
            <div className="flex items-end justify-between gap-2 mb-4">
              <div>
                <h2 id="activity-heading" className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  Atividade Recente
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">Suas últimas redações enviadas.</p>
              </div>
              <Link
                to="/student/essays"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700 rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Histórico
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
                  />
                ))}
              </div>
            ) : recentEssays.length === 0 ? (
              <EmptyState
                icon={<FileText className="w-6 h-6" />}
                title="Nenhuma redação ainda"
                description="Envie sua primeira redação para treino instantâneo com IA ou revisão humana."
                action={
                  <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Nova Redação
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {recentEssays.map((essay) => {
                  const statusMeta = ESSAY_STATUS_META[essay.status] || ESSAY_STATUS_META.pending;
                  return (
                    <Link
                      key={essay.id}
                      to={`/student/essay/${essay.id}`}
                      className="block group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <Card interactive padding="sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-2">
                              <Badge tone={statusMeta.badgeTone} dot>
                                {statusMeta.label}
                              </Badge>
                              {essay.gradedBy === 'ai' && <Badge tone="indigo">IA 2025</Badge>}
                              {essay.rewriteOf && (
                                <Badge tone="sky" icon={<RefreshCw className="w-2.5 h-2.5" />}>
                                  Reescrita
                                </Badge>
                              )}
                            </div>
                            <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-indigo-700 transition-colors">
                              {essay.themeTitle || 'Redação sem título'}
                            </h3>
                          </div>

                          {essay.status === 'graded' && (
                            <div className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-2.5 py-1.5 rounded-xl text-center shrink-0">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                                Nota
                              </span>
                              <span className="text-base font-extrabold tabular-nums leading-none">
                                {essay.totalScore || 0}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span>
                            {formatDatePtBr(essay.submittedAt, {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </PageContainer>

      <Link
        to="/student/new-essay"
        aria-label="Escrever nova redação"
        className="md:hidden fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-5 bg-indigo-600 text-white w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg hover:bg-indigo-700 transition-colors z-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        <Plus className="w-6 h-6" aria-hidden="true" />
      </Link>
    </div>
  );
}
