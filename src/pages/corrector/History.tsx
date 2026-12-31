import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay } from '../../types';
import { Clock, FileText, CheckCircle2, ChevronRight, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDatePtBr } from '../../lib/design/tokens';
import { pluralize } from '../../lib/text/pluralize';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { SearchInput } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../components/ui/States';

export default function CorrectorHistory() {
  const { currentUser } = useAuth();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    const fetchHistory = async () => {
      try {
        const q = query(
          collection(db, 'essays'),
          where('correctorId', '==', currentUser.uid),
          where('status', '==', 'graded'),
          orderBy('gradedAt', 'desc')
        );
        const snapshot = await getDocs(q);
        setEssays(
          snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Essay, 'id'>) }))
        );
      } catch (err) {
        console.error('Error fetching history:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [currentUser]);

  const filtered = essays.filter(
    (e) =>
      (e.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.themeTitle || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Histórico de Correções"
        subtitle={pluralize(essays.length, 'redação corrigida', 'redações corrigidas')}
        backTo="/corrector"
        backLabel="Voltar ao painel do corretor"
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar por aluno ou tema..."
          ariaLabel="Buscar correções por aluno ou tema"
        />
      </PageHeader>

      <PageContainer>
        {loading ? (
          <LoadingState label="Carregando histórico de correções..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-6 h-6" />}
            title={
              essays.length === 0 ? 'Nenhuma redação corrigida ainda' : 'Nenhum resultado encontrado'
            }
            description={
              essays.length === 0
                ? 'Suas correções finalizadas aparecerão aqui para consulta e revisão.'
                : 'Tente buscar por outro nome de aluno ou proposta temática.'
            }
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((essay) => (
              <Link
                key={essay.id}
                to={`/corrector/grade/${essay.id}`}
                className="block group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <Card interactive padding="sm" className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl shrink-0"
                      aria-hidden="true"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate group-hover:text-[#1d4ed8] transition-colors">
                        {essay.themeTitle || 'Sem tema'}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {essay.studentName || 'Aluno'}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {formatDatePtBr(essay.gradedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <Badge tone="emerald" size="md" className="tabular-nums">
                      Nota {essay.totalScore || 0}
                    </Badge>
                    <ChevronRight
                      className="w-5 h-5 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[color,transform]"
                      aria-hidden="true"
                    />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
