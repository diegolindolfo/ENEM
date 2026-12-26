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
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/FormField';
import { Alert, EmptyState, LoadingState } from '../../components/ui/States';
import { DEV_PREVIEW_ESSAYS, isDevStudentPreview } from '../../lib/devPreview';

type FilterStatus = 'all' | EssayStatus;

const FILTER_OPTIONS: Array<{ value: FilterStatus; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: ESSAY_STATUS_META.pending.label },
  { value: 'grading', label: ESSAY_STATUS_META.grading.label },
  { value: 'review_requested', label: ESSAY_STATUS_META.review_requested.label },
  { value: 'graded', label: ESSAY_STATUS_META.graded.label },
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
          <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova redação
          </Link>
        }
        tabs={
          <div
            role="tablist"
            aria-label="Filtrar redações por status"
            className="flex items-center gap-5 overflow-x-auto no-scrollbar"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              const count = statusCounts[opt.value];
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.value)}
                  className={`inline-flex items-center gap-2 py-2.5 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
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
          <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-200/80 overflow-hidden">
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
              const parsedTime = new Date(essay.submittedAt);
              const submittedTime = !Number.isNaN(parsedTime.getTime())
                ? parsedTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                : null;

              return (
                <Link
                  key={essay.id}
                  to={`/student/essay/${essay.id}`}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                >
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="text-[15px] sm:text-base font-semibold text-slate-900 leading-snug group-hover:text-[#1d4ed8] transition-colors">
                      {essay.themeTitle || 'Redação sem título'}
                    </h2>
                    <div className="text-[12px] text-slate-600 tabular-nums flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 bg-slate-100/90 rounded-md px-2 py-0.5 whitespace-nowrap">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
                        {statusMeta.label}
                      </span>
                      {originLabel && (
                        <span className="inline-flex items-center bg-slate-100/90 rounded-md px-2 py-0.5 text-slate-700 whitespace-nowrap">
                          {originLabel}
                        </span>
                      )}
                      {showAttempt && attemptInfo && (
                        <span className="inline-flex items-center bg-indigo-50 text-indigo-700 font-semibold rounded-md px-2 py-0.5 whitespace-nowrap">
                          Tentativa {attemptInfo.attemptNumber}
                        </span>
                      )}
                      {essay.rewriteOf && (
                        <span className="inline-flex items-center bg-blue-50 text-[#1d4ed8] font-medium rounded-md px-2 py-0.5 whitespace-nowrap">
                          Reescrita
                        </span>
                      )}
                      <span className="inline-flex items-center text-slate-500 whitespace-nowrap">
                        {submittedDate}
                        {submittedTime ? `, ${submittedTime}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-6 shrink-0">
                    {essay.status === 'graded' && essay.scores && (
                      <div className="hidden lg:flex items-center gap-3 text-[13px] text-slate-600 tabular-nums">
                        <span>C1 {essay.scores.c1}</span>
                        <span>C2 {essay.scores.c2}</span>
                        <span>C3 {essay.scores.c3}</span>
                        <span>C4 {essay.scores.c4}</span>
                        <span>C5 {essay.scores.c5}</span>
                      </div>
                    )}
                    <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-3">
                      {essay.status === 'graded' && (
                        <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                          {essay.totalScore || 0}
                        </span>
                      )}
                      <ArrowRight
                        className={`w-4 h-4 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[transform,color] duration-200 ${
                          essay.status !== 'graded' ? 'ml-auto sm:ml-0' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
