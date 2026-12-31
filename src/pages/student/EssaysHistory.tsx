import React, { useEffect, useMemo, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, EssayStatus } from '../../types';
import { Link } from 'react-router-dom';
import { FileText, Plus, ArrowRight, RefreshCw } from 'lucide-react';
import { ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { pluralize } from '../../lib/text/pluralize';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/FormField';
import { Alert, EmptyState, LoadingState } from '../../components/ui/States';
import { DEV_PREVIEW_ESSAYS, isDevStudentPreview } from '../../lib/devPreview';

type FilterStatus = 'all' | EssayStatus;

const FILTER_OPTIONS: Array<{ value: FilterStatus; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: 'Aguardando' },
  { value: 'grading', label: 'Em correção' },
  { value: 'review_requested', label: 'Revisão' },
  { value: 'graded', label: 'Corrigidas' },
];

export default function EssaysHistory() {
  const { userProfile } = useAuth();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!userProfile) return;

    if (import.meta.env.DEV && isDevStudentPreview()) {
      setEssays(DEV_PREVIEW_ESSAYS);
      setLoadError(null);
      setLoading(false);
      return;
    }

    setLoadError(null);
    const q = query(
      collection(db, 'essays'),
      where('studentId', '==', userProfile.uid),
      orderBy('submittedAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const essaysData = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Essay, 'id'>),
        }));
        setEssays(essaysData);
        setLoadError(null);
        setLoading(false);
      },
      () => {
        setLoadError(
          'Não foi possível carregar suas redações agora. Verifique sua conexão e tente novamente.'
        );
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userProfile, retryKey]);

  const searchMatchingEssays = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return essays;
    return essays.filter((essay) => (essay.themeTitle || '').toLowerCase().includes(q));
  }, [essays, searchTerm]);

  const statusCounts = useMemo(() => {
    const counts: Record<FilterStatus, number> = {
      all: searchMatchingEssays.length,
      pending: 0,
      grading: 0,
      review_requested: 0,
      graded: 0,
    };
    searchMatchingEssays.forEach((e) => {
      if (e.status in counts) {
        counts[e.status] += 1;
      }
    });
    return counts;
  }, [searchMatchingEssays]);

  const attemptMetaByEssayId = useMemo(() => {
    const groups = new Map<string, Essay[]>();
    essays.forEach((essay) => {
      const key = essay.themeId || (essay.themeTitle || '').trim().toLowerCase() || essay.id;
      const list = groups.get(key) || [];
      list.push(essay);
      groups.set(key, list);
    });

    const result = new Map<string, { attemptNumber: number; totalAttempts: number }>();
    groups.forEach((group) => {
      const sortedAsc = [...group].sort(
        (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
      );
      sortedAsc.forEach((item, idx) => {
        result.set(item.id, {
          attemptNumber: idx + 1,
          totalAttempts: sortedAsc.length,
        });
      });
    });
    return result;
  }, [essays]);

  const filteredEssays = useMemo(
    () =>
      searchMatchingEssays.filter(
        (essay) => filter === 'all' || essay.status === filter
      ),
    [searchMatchingEssays, filter]
  );

  return (
    <div>
      <PageHeader
        title="Minhas redações"
        subtitle={pluralize(essays.length, 'redação enviada', 'redações enviadas')}
        actions={
          <Link
            to="/student/new-essay"
            className={`${buttonStyles({ variant: 'primary', size: 'sm' })} min-h-[44px]`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova redação
          </Link>
        }
        tabs={
          <div className="relative">
            <div
              role="tablist"
              aria-label="Filtrar redações por status"
              className="flex items-center gap-4 overflow-x-auto no-scrollbar pr-8"
            >
              {FILTER_OPTIONS.filter(
                (opt) => opt.value === 'all' || statusCounts[opt.value] > 0 || filter === opt.value
              ).map((opt) => {
                const active = filter === opt.value;
                const count = statusCounts[opt.value];
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(opt.value)}
                    className={`shrink-0 inline-flex items-center gap-1.5 min-h-[44px] py-2 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      active
                        ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                        : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        active
                          ? 'bg-[#eff6ff] text-[#1d4ed8]'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#f7f8fa] to-transparent sm:hidden"
            />
          </div>
        }
      >
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Buscar por tema..."
          ariaLabel="Buscar redações por tema"
        />
      </PageHeader>

      <PageContainer className="space-y-4">
        {loadError && (
          <Alert variant="error" title="Erro ao carregar redações">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>{loadError}</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                iconLeft={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => setRetryKey((k) => k + 1)}
                className="shrink-0"
              >
                Tentar novamente
              </Button>
            </div>
          </Alert>
        )}
        {loading ? (
          <LoadingState label="Carregando suas redações..." />
        ) : filteredEssays.length === 0 && loadError ? null : filteredEssays.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-6 h-6" />}
            title={
              essays.length === 0 ? 'Você ainda não enviou redações' : 'Nenhuma redação encontrada'
            }
            description={
              essays.length === 0
                ? 'Escolha um tema oficial ou personalize o seu e receba o boletim da nota completo na matriz oficial do ENEM.'
                : 'Tente mudar o filtro de status ou buscar por outra palavra-chave.'
            }
            action={
              essays.length === 0 ? (
                <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary' })}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Escrever primeira redação
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearchTerm('');
                  }}
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  Limpar filtros
                </button>
              )
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredEssays.map((essay) => {
              const statusMeta = ESSAY_STATUS_META[essay.status] || ESSAY_STATUS_META.pending;
              const dotColor =
                essay.status === 'graded'
                  ? 'bg-emerald-600'
                  : essay.status === 'grading'
                  ? 'bg-sky-600'
                  : essay.status === 'review_requested'
                  ? 'bg-rose-600'
                  : 'bg-amber-500';
              const originLabel =
                essay.status === 'graded'
                  ? essay.gradedBy === 'ai'
                    ? 'IA INEP'
                    : essay.correctorName || 'Prof. Diego'
                  : null;
              const attemptInfo = attemptMetaByEssayId.get(essay.id);
              const showAttempt = Boolean(attemptInfo && attemptInfo.totalAttempts > 1);
              const submittedDate = formatDatePtBr(essay.submittedAt, {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
              const totalScore = essay.totalScore || 0;

              return (
                <Link
                  key={essay.id}
                  to={`/student/essay/${essay.id}`}
                  className="group block rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-2xs hover:border-blue-300 hover:shadow-sm transition-[border-color,box-shadow] space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-[12px] text-slate-600 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 whitespace-nowrap">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
                        {statusMeta.label}
                      </span>
                      {originLabel && (
                        <span className="text-slate-600 whitespace-nowrap">
                          · {originLabel}
                        </span>
                      )}
                      <span className="text-slate-500 whitespace-nowrap">
                        · {submittedDate}
                      </span>
                      {essay.rewriteOf && (
                        <Badge tone="indigo" size="sm">
                          Reescrita
                        </Badge>
                      )}
                      {showAttempt && attemptInfo && (
                        <Badge tone="slate" size="sm">
                          Tentativa {attemptInfo.attemptNumber}
                        </Badge>
                      )}
                    </div>

                    <div className="shrink-0 flex items-baseline gap-0.5 tabular-nums">
                      {essay.status === 'graded' ? (
                        <>
                          <span
                            className={`text-xl sm:text-2xl font-bold leading-none ${
                              totalScore >= 900 ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {totalScore}
                          </span>
                          <span className="text-xs font-medium text-slate-400">/1000</span>
                        </>
                      ) : (
                        <ArrowRight
                          className="w-4 h-4 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[transform,color] duration-200 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </div>

                  <h2 className="font-serif text-[16px] sm:text-[17px] font-semibold text-slate-900 leading-snug group-hover:text-[#1d4ed8] transition-colors line-clamp-2">
                    {essay.themeTitle || 'Redação sem título'}
                  </h2>

                  {essay.status === 'graded' && essay.scores && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-slate-100 text-[12px] font-medium text-slate-500 tabular-nums">
                      <span>C1 {essay.scores.c1}</span>
                      <span>C2 {essay.scores.c2}</span>
                      <span>C3 {essay.scores.c3}</span>
                      <span>C4 {essay.scores.c4}</span>
                      <span>C5 {essay.scores.c5}</span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
