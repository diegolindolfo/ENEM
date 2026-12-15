import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, EssayStatus } from '../../types';
import { Link } from 'react-router-dom';
import { FileText, RefreshCw, Plus, ArrowRight } from 'lucide-react';
import { ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { SearchInput } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../components/ui/States';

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
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!userProfile) return;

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
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsubscribe();
  }, [userProfile]);

  const filteredEssays = essays.filter((essay) => {
    const matchesFilter = filter === 'all' || essay.status === filter;
    const matchesSearch = (essay.themeTitle || '')
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div>
      <PageHeader
        title="Minhas Redações"
        subtitle={`${essays.length} redação(ões) enviada(s)`}
        actions={
          <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova Redação
          </Link>
        }
      >
        <div className="space-y-3">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar por tema..."
            ariaLabel="Buscar redações por tema"
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter(opt.value)}
                  aria-pressed={active}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </PageHeader>

      <PageContainer>
        {loading ? (
          <LoadingState label="Carregando suas redações..." />
        ) : filteredEssays.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-6 h-6" />}
            title={
              essays.length === 0 ? 'Você ainda não enviou redações' : 'Nenhuma redação encontrada'
            }
            description={
              essays.length === 0
                ? 'Escolha um tema oficial ou personalize o seu e receba o espelho completo na matriz oficial do ENEM.'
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEssays.map((essay) => {
              const statusMeta = ESSAY_STATUS_META[essay.status] || ESSAY_STATUS_META.pending;
              return (
                <Link
                  key={essay.id}
                  to={`/student/essay/${essay.id}`}
                  className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <Card interactive padding="md" className="h-full flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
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

                        {essay.status === 'graded' && (
                          <div className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-2.5 py-1 rounded-xl text-center shrink-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                              Nota
                            </span>
                            <span className="font-extrabold text-base leading-none tabular-nums">
                              {essay.totalScore || 0}
                            </span>
                          </div>
                        )}
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-indigo-700 transition-colors">
                        {essay.themeTitle || 'Redação sem título'}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {formatDatePtBr(essay.submittedAt, {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <ArrowRight
                        className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all"
                        aria-hidden="true"
                      />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
