import React, { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  Users,
  FileText,
  CheckCircle2,
  TrendingUp,
  BarChart3,
  Target,
  BookOpen,
  Plus,
  Wallet,
  Cpu,
  Clock,
  Receipt,
  LifeBuoy,
} from 'lucide-react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { buttonStyles } from '../../lib/design/styles';
import {
  fetchAdminBillingOverview,
  fetchAdminSupportRequests,
  type AdminBillingOverview,
} from '../../services/billing';
import { formatBrl } from '../../lib/billing/catalog';
import { pluralize } from '../../lib/text/pluralize';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { EmptyState, LoadingState } from '../../components/ui/States';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [billingOverview, setBillingOverview] = useState<AdminBillingOverview | null>(null);
  const [openSupportCount, setOpenSupportCount] = useState(0);

  const [stats, setStats] = useState({
    students: 0,
    totalEssays: 0,
    gradedEssays: 0,
    avgScore: 0,
  });

  const [volumeData, setVolumeData] = useState<
    Array<{ date: string; enviadas: number; corrigidas: number }>
  >([]);
  const [competencyData, setCompetencyData] = useState<
    Array<{ subject: string; media: number }>
  >([]);
  const [correctorStats, setCorrectorStats] = useState<
    Array<{ name: string; count: number; avgScore: number }>
  >([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersSnap, essaysSnap, correctionsSnap, overview, supportTickets] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'essays')),
          getDocs(collection(db, 'corrections')),
          fetchAdminBillingOverview().catch(() => null),
          fetchAdminSupportRequests().catch(() => [] as Array<{ status?: string }>),
        ]);
        setBillingOverview(overview);
        setOpenSupportCount(supportTickets.filter((t) => t.status === 'open').length);

        let studentCount = 0;
        usersSnap.forEach((docSnap) => {
          if (docSnap.data().role === 'student') studentCount++;
        });

        let gradedCount = 0;
        const volumeMap: Record<
          string,
          { isoKey: string; date: string; enviadas: number; corrigidas: number }
        > = {};

        const toDayBucket = (iso?: string) => {
          if (!iso) return null;
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return null;
          const isoKey = d.toISOString().slice(0, 10);
          const label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
          return { isoKey, label };
        };

        essaysSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status === 'graded') gradedCount++;

          const bucket = toDayBucket(data.submittedAt);
          if (bucket) {
            if (!volumeMap[bucket.isoKey]) {
              volumeMap[bucket.isoKey] = {
                isoKey: bucket.isoKey,
                date: bucket.label,
                enviadas: 0,
                corrigidas: 0,
              };
            }
            volumeMap[bucket.isoKey].enviadas++;
          }
        });

        let totalScoreSum = 0;
        const compSum = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
        const correctorMap: Record<
          string,
          { name: string; count: number; totalScoreGiven: number }
        > = {};

        correctionsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          totalScoreSum += data.totalScore || 0;

          if (data.scores) {
            compSum.c1 += data.scores.c1 || 0;
            compSum.c2 += data.scores.c2 || 0;
            compSum.c3 += data.scores.c3 || 0;
            compSum.c4 += data.scores.c4 || 0;
            compSum.c5 += data.scores.c5 || 0;
          }

          const bucket = toDayBucket(data.createdAt);
          if (bucket) {
            if (!volumeMap[bucket.isoKey]) {
              volumeMap[bucket.isoKey] = {
                isoKey: bucket.isoKey,
                date: bucket.label,
                enviadas: 0,
                corrigidas: 0,
              };
            }
            volumeMap[bucket.isoKey].corrigidas++;
          }

          const cId = data.correctorId;
          if (cId) {
            if (!correctorMap[cId]) {
              correctorMap[cId] = {
                name: data.correctorName || 'Desconhecido',
                count: 0,
                totalScoreGiven: 0,
              };
            }
            correctorMap[cId].count++;
            correctorMap[cId].totalScoreGiven += data.totalScore || 0;
          }
        });

        const correctionsCount = correctionsSnap.size;
        const avgScore = correctionsCount > 0 ? Math.round(totalScoreSum / correctionsCount) : 0;

        const sortedVolumeData = Object.values(volumeMap)
          .sort((a, b) => a.isoKey.localeCompare(b.isoKey))
          .slice(-14)
          .map(({ date, enviadas, corrigidas }) => ({ date, enviadas, corrigidas }));

        const compData = [
          { subject: 'C1', media: correctionsCount > 0 ? Math.round(compSum.c1 / correctionsCount) : 0 },
          { subject: 'C2', media: correctionsCount > 0 ? Math.round(compSum.c2 / correctionsCount) : 0 },
          { subject: 'C3', media: correctionsCount > 0 ? Math.round(compSum.c3 / correctionsCount) : 0 },
          { subject: 'C4', media: correctionsCount > 0 ? Math.round(compSum.c4 / correctionsCount) : 0 },
          { subject: 'C5', media: correctionsCount > 0 ? Math.round(compSum.c5 / correctionsCount) : 0 },
        ];

        const cStats = Object.values(correctorMap)
          .map((c) => ({
            name: c.name,
            count: c.count,
            avgScore: Math.round(c.totalScoreGiven / c.count),
          }))
          .sort((a, b) => b.count - a.count);

        setStats({
          students: studentCount,
          totalEssays: essaysSnap.size,
          gradedEssays: gradedCount,
          avgScore,
        });
        setVolumeData(sortedVolumeData);
        setCompetencyData(compData);
        setCorrectorStats(cStats);
      } catch (error) {
        console.error('Error fetching admin stats:', error);
        showToast('Erro ao carregar estatísticas da coordenação.', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [showToast]);

  return (
    <div>
      <PageHeader
        title="Painel de Gestão"
        subtitle="Visão geral da operação pedagógica e desempenho da plataforma."
        sticky={false}
        actions={
          <>
            <Link
              to="/admin/operations"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              <LifeBuoy className="w-4 h-4" aria-hidden="true" />
              Cupons &amp; Suporte
              {openSupportCount > 0 && (
                <span className="ml-1 inline-flex items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {openSupportCount}
                </span>
              )}
            </Link>
            <Link to="/admin/themes" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              Gerenciar Temas
            </Link>
            <Link
              to="/admin/themes?new=1"
              className={buttonStyles({ variant: 'primary', size: 'sm' })}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Novo Tema
            </Link>
          </>
        }
      />

      <PageContainer className="space-y-6">
        {loading ? (
          <LoadingState label="Carregando métricas da operação..." />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Alunos"
                value={stats.students}
                tone="sky"
                icon={<Users className="w-5 h-5" />}
              />
              <StatCard
                label="Enviadas"
                value={stats.totalEssays}
                tone="indigo"
                icon={<FileText className="w-5 h-5" />}
              />
              <StatCard
                label="Corrigidas"
                value={stats.gradedEssays}
                tone="emerald"
                icon={<CheckCircle2 className="w-5 h-5" />}
              />
              <StatCard
                label="Média Geral"
                value={stats.avgScore || '—'}
                tone="amber"
                icon={<TrendingUp className="w-5 h-5" />}
              />
            </div>

            {billingOverview && (
              <section aria-labelledby="finance-heading" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="finance-heading" className="text-base font-bold text-slate-900">
                    Financeiro &amp; Custos de IA
                  </h2>
                  <Link
                    to="/corrector"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    Abrir fila de correção →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                      label="Receita Aprovada"
                      value={formatBrl(billingOverview.approvedRevenueCents)}
                      sublabel={pluralize(billingOverview.approvedOrdersCount, 'pedido pago', 'pedidos pagos')}
                      tone="emerald"
                      icon={<Wallet className="w-5 h-5" />}
                    />
                    <StatCard
                      label="Pedidos Pendentes"
                      value={billingOverview.pendingOrdersCount}
                      sublabel={pluralize(billingOverview.refundedOrdersCount, 'reembolsado', 'reembolsados')}
                      tone="amber"
                      icon={<Receipt className="w-5 h-5" />}
                    />
                  <StatCard
                    label="Custo Estimado IA"
                    value={`R$ ${billingOverview.aiUsage.estimatedCostBrl.toFixed(2).replace('.', ',')}`}
                    sublabel={`${billingOverview.aiUsage.totalCalls} chamadas · US$ ${billingOverview.aiUsage.estimatedCostUsd.toFixed(4)}`}
                    tone="indigo"
                    icon={<Cpu className="w-5 h-5" />}
                  />
                  <StatCard
                    label="Fila Humana"
                    value={billingOverview.pendingHumanQueueCount}
                    sublabel="aguardando sua correção"
                    tone={billingOverview.pendingHumanQueueCount > 0 ? 'rose' : 'sky'}
                    icon={<Clock className="w-5 h-5" />}
                  />
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="md">
                <div className="mb-5">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    Volume Operacional
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Envios e correções nos últimos 14 dias ativos.
                  </p>
                </div>
                {volumeData.length === 0 ? (
                  <EmptyState
                    icon={<BarChart3 className="w-5 h-5" />}
                    title="Sem movimentação registrada"
                    description="Os gráficos aparecerão após os primeiros envios."
                  />
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={volumeData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                        />
                        <Tooltip
                          cursor={{ fill: '#f8fafc' }}
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 4px 12px -2px rgb(15 23 42 / 0.08)',
                          }}
                        />
                        <Bar dataKey="enviadas" name="Enviadas" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                        <Bar
                          dataKey="corrigidas"
                          name="Corrigidas"
                          fill="#10b981"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card padding="md">
                <div className="mb-5">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Target className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    Desempenho por Competência
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Média institucional nas 5 competências (escala 0–200).
                  </p>
                </div>
                {competencyData.every((c) => c.media === 0) ? (
                  <EmptyState
                    icon={<Target className="w-5 h-5" />}
                    title="Sem correções avaliadas"
                    description="As médias por competência aparecerão após a primeira correção."
                  />
                ) : (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="52%" outerRadius="64%" data={competencyData}>
                        <PolarGrid stroke="#e2e8f0" />
                        <PolarAngleAxis
                          dataKey="subject"
                          tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                        />
                        <PolarRadiusAxis
                          angle={54}
                          domain={[0, 200]}
                          ticks={[40, 80, 120, 160, 200]}
                          axisLine={false}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                        />
                        <Radar
                          name="Média"
                          dataKey="media"
                          stroke="#4f46e5"
                          fill="#4f46e5"
                          fillOpacity={0.35}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 4px 12px -2px rgb(15 23 42 / 0.08)',
                          }}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </div>

            <Card padding="none" className="overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  Produtividade dos Corretores
                </h2>
                <Link
                  to="/admin/users"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Gerenciar equipe
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200/80">
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Corretor
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Corrigidas
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Média Atribuída
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {correctorStats.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-6 py-10 text-center text-sm text-slate-500">
                          Nenhuma correção humana registrada ainda.
                        </td>
                      </tr>
                    ) : (
                      correctorStats.map((c, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 sm:px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar name={c.name} size="sm" />
                              <span className="text-sm font-semibold text-slate-900">
                                {c.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 sm:px-6 py-3.5">
                            <Badge tone="emerald" className="tabular-nums">
                              {c.count}
                            </Badge>
                          </td>
                          <td className="px-4 sm:px-6 py-3.5 text-sm font-semibold text-slate-700 tabular-nums">
                            {c.avgScore}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </PageContainer>
    </div>
  );
}
