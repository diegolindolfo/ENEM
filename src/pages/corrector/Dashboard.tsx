import React, { useEffect, useState, useMemo } from 'react';
import { collection, query, where, onSnapshot, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, EssayStatus } from '../../types';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  User,
} from 'lucide-react';
import { ESSAY_STATUS_META, formatDatePtBr, type BadgeTone } from '../../lib/design/tokens';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { SearchInput } from '../../components/ui/FormField';
import { EmptyState, LoadingState } from '../../components/ui/States';

const SLA_HOURS = 48;

function getSlaMeta(submittedAt?: string): { label: string; tone: BadgeTone } {
  if (!submittedAt) return { label: 'SLA 48h', tone: 'slate' };
  const submittedMs = new Date(submittedAt).getTime();
  if (Number.isNaN(submittedMs)) return { label: 'SLA 48h', tone: 'slate' };
  const deadlineMs = submittedMs + SLA_HOURS * 60 * 60 * 1000;
  const remainingHours = Math.round((deadlineMs - Date.now()) / (60 * 60 * 1000));
  if (remainingHours < 0) {
    return { label: `SLA estourado (+${Math.abs(remainingHours)}h)`, tone: 'rose' };
  }
  if (remainingHours <= 12) {
    return { label: `Urgente · ${remainingHours}h restantes`, tone: 'amber' };
  }
  return { label: `SLA: ${remainingHours}h restantes`, tone: 'emerald' };
}

type QueueFilter = 'all' | 'pending' | 'grading' | 'review_requested';

const QUEUE_FILTERS: Array<{ value: QueueFilter; label: string }> = [
  { value: 'all', label: 'Todas na fila' },
  { value: 'pending', label: ESSAY_STATUS_META.pending.label },
  { value: 'grading', label: ESSAY_STATUS_META.grading.label },
  { value: 'review_requested', label: ESSAY_STATUS_META.review_requested.label },
];

export default function CorrectorDashboard() {
  const { userProfile } = useAuth();
  const [pendingEssays, setPendingEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<QueueFilter>('all');
  const [stats, setStats] = useState({
    pending: 0,
    review: 0,
    totalToday: 0,
  });

  useEffect(() => {
    if (!userProfile) return;

    const qPending = query(
      collection(db, 'essays'),
      where('status', 'in', ['pending', 'grading', 'review_requested']),
      orderBy('submittedAt', 'asc')
    );

    const fetchTodayCount = async () => {
      try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const startIso = startOfDay.toISOString();
        const qCorr = query(
          collection(db, 'corrections'),
          where('correctorId', '==', userProfile.uid)
        );
        const snap = await getDocs(qCorr);
        const todayCount = snap.docs.filter((d) => {
          const created = d.data()?.createdAt;
          return typeof created === 'string' && created >= startIso;
        }).length;
        setStats((prev) => ({ ...prev, totalToday: todayCount }));
      } catch (err) {
        console.error('Failed to count today corrections:', err);
      }
    };

    fetchTodayCount();

    const unsubPending = onSnapshot(
      qPending,
      (snapshot) => {
        const essaysData = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Essay, 'id'>) }))
          .filter((e) => e.gradingMode !== 'ai_instant');

        setPendingEssays(essaysData);
        setStats((prev) => ({
          ...prev,
          pending: essaysData.filter((e) => e.status === 'pending' || e.status === 'grading').length,
          review: essaysData.filter((e) => e.status === 'review_requested').length,
        }));
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => unsubPending();
  }, [userProfile]);

  const filteredQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return pendingEssays.filter((essay) => {
      const matchesStatus = statusFilter === 'all' || essay.status === statusFilter;
      const matchesSearch =
        !q ||
        (essay.themeTitle || '').toLowerCase().includes(q) ||
        (essay.studentName || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [pendingEssays, searchTerm, statusFilter]);

  const firstName = userProfile?.name?.split(' ')[0] || 'Corretor';

  return (
    <div>
      <PageHeader
        title="Painel do Corretor"
        subtitle={`Olá, ${firstName}. Confira a fila de correção humana e mantenha os feedbacks em dia.`}
        sticky={false}
      />

      <PageContainer className="space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Aguardando"
            value={stats.pending}
            tone="amber"
            icon={<ClipboardList className="w-5 h-5" />}
          />
          <StatCard
            label="Em Revisão"
            value={stats.review}
            tone="rose"
            icon={<AlertCircle className="w-5 h-5" />}
          />
          <StatCard
            label="Corrigidas Hoje"
            value={stats.totalToday}
            tone="emerald"
            icon={<CheckCircle2 className="w-5 h-5" />}
          />
        </div>

        <section aria-labelledby="queue-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="queue-heading" className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />
              Fila de Correção Humana
            </h2>
            <Badge tone="indigo" size="md" className="tabular-nums">
              {pendingEssays.length} na fila
            </Badge>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Buscar por aluno ou tema..."
              ariaLabel="Buscar redações na fila"
              className="sm:max-w-xs flex-1"
            />
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
              {QUEUE_FILTERS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.value)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      active
                        ? 'bg-[#1d4ed8] text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <LoadingState label="Carregando fila de correção..." />
          ) : filteredQueue.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
              title={pendingEssays.length === 0 ? 'Tudo em dia!' : 'Nenhum item encontrado'}
              description={
                pendingEssays.length === 0
                  ? 'Não há redações aguardando correção humana no momento.'
                  : 'Nenhuma redação na fila corresponde aos filtros selecionados.'
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredQueue.map((essay) => {
                const statusMeta =
                  ESSAY_STATUS_META[essay.status as EssayStatus] || ESSAY_STATUS_META.pending;
                const slaMeta = getSlaMeta(essay.submittedAt);
                return (
                  <Link
                    key={essay.id}
                    to={`/corrector/grade/${essay.id}`}
                    className="block group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                  >
                    <Card interactive padding="sm" className="flex items-center gap-4">
                      <div
                        className="bg-[#eff6ff] text-[#1d4ed8] w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <FileText className="w-6 h-6" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate group-hover:text-[#1d4ed8] transition-colors">
                            {essay.themeTitle || 'Redação sem tema'}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <Badge tone={slaMeta.tone}>{slaMeta.label}</Badge>
                            <Badge tone={statusMeta.badgeTone} dot>
                              {statusMeta.label}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            {essay.studentName || 'Aluno'}
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            {formatDatePtBr(essay.submittedAt)}
                          </span>
                        </div>
                      </div>

                      <ChevronRight
                        className="w-5 h-5 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[color,transform] shrink-0"
                        aria-hidden="true"
                      />
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>
    </div>
  );
}
