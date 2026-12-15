import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay } from '../../types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { TrendingUp, Plus } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { COMPETENCIES } from '../../lib/design/tokens';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { DEV_PREVIEW_ESSAYS, isDevStudentPreview } from '../../lib/devPreview';

export default function Evolution() {
  const { userProfile } = useAuth();
  const { showToast } = useToast();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEssays = async () => {
      if (!userProfile) return;
      if (import.meta.env.DEV && isDevStudentPreview()) {
        const gradedAsc = [...DEV_PREVIEW_ESSAYS]
          .filter((e) => e.status === 'graded')
          .sort(
            (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
          );
        setEssays(gradedAsc);
        setLoading(false);
        return;
      }
      try {
        const q = query(
          collection(db, 'essays'),
          where('studentId', '==', userProfile.uid),
          where('status', '==', 'graded'),
          orderBy('submittedAt', 'asc')
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Essay, 'id'>),
        }));
        setEssays(data);
      } catch (err) {
        console.error('Error loading evolution data:', err);
        showToast('Erro ao carregar dados de evolução.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchEssays();
  }, [userProfile, showToast]);

  const totalEssays = essays.length;
  const highestScore =
    totalEssays > 0 ? Math.max(...essays.map((e) => e.totalScore || 0)) : 0;
  const averageScore =
    totalEssays > 0
      ? Math.round(
          essays.reduce((acc, curr) => acc + (curr.totalScore || 0), 0) / totalEssays
        )
      : 0;

  const chartData = essays.map((essay, index) => ({
    name: `R${index + 1}`,
    nota: essay.totalScore || 0,
    c1: essay.scores?.c1 || 0,
    c2: essay.scores?.c2 || 0,
    c3: essay.scores?.c3 || 0,
    c4: essay.scores?.c4 || 0,
    c5: essay.scores?.c5 || 0,
  }));

  const competencyStats = React.useMemo(() => {
    if (essays.length === 0) return null;
    const sums = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
    essays.forEach((e) => {
      sums.c1 += e.scores?.c1 || 0;
      sums.c2 += e.scores?.c2 || 0;
      sums.c3 += e.scores?.c3 || 0;
      sums.c4 += e.scores?.c4 || 0;
      sums.c5 += e.scores?.c5 || 0;
    });

    const list = COMPETENCIES.map((comp) => ({
      ...comp,
      avg: Math.round(sums[comp.id] / essays.length),
    }));

    const weakest = [...list].sort((a, b) => a.avg - b.avg)[0];
    return { list, weakest };
  }, [essays]);

  const radarData = competencyStats
    ? competencyStats.list.map((c) => ({
        subject: `${c.code} (${c.shortName})`,
        A: c.avg,
        fullMark: 200,
      }))
    : [];

  return (
    <div>
      <PageHeader
        title="Sua evolução"
        subtitle="Acompanhe seu histórico de notas e o domínio em cada competência."
      />

      <PageContainer className="space-y-6">
        {loading ? (
          <LoadingState label="Calculando estatísticas de evolução..." />
        ) : essays.length === 0 ? (
          <EmptyState
            icon={<TrendingUp className="w-6 h-6" />}
            title="Você ainda não tem redações corrigidas"
            description="Envie sua primeira redação para acompanhar a evolução das suas notas e competências."
            action={
              <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary' })}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Escrever primeira redação
              </Link>
            }
          />
        ) : (
          <>
            {/* Faixa horizontal unificada */}
            <div className="rounded-2xl bg-white border border-slate-200/90 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 grid grid-cols-1 sm:grid-cols-3">
              <div className="p-5 sm:p-6">
                <p className="text-[13px] font-medium text-slate-600">Redações corrigidas</p>
                <p className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {totalEssays}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-[13px] font-medium text-slate-600">Média geral</p>
                <p className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {averageScore}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-[13px] font-medium text-slate-600">Maior nota</p>
                <p className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1d4ed8] tabular-nums">
                  {highestScore}
                </p>
              </div>
            </div>

            {/* Gráficos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card padding="md" className="h-full">
                <div className="mb-5">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Histórico de notas
                  </h2>
                  <p className="text-[14px] text-slate-600 mt-0.5">
                    Progressão da nota total ao longo das redações corrigidas.
                  </p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e7ef" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 13, fill: '#475569' }}
                      />
                      <YAxis
                        domain={[0, 1000]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 13, fill: '#475569' }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e7ef',
                          boxShadow: '0 4px 12px -2px rgb(15 23 42 / 0.08)',
                        }}
                        labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="nota"
                        stroke="#1d4ed8"
                        strokeWidth={2.5}
                        dot={{ r: 4, strokeWidth: 2, fill: '#ffffff', stroke: '#1d4ed8' }}
                        activeDot={{ r: 6, strokeWidth: 0, fill: '#1d4ed8' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card padding="md" className="h-full">
                <div className="mb-5">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Equilíbrio das competências
                  </h2>
                  <p className="text-[14px] text-slate-600 mt-0.5">
                    Média acumulada em cada competência (escala 0 a 200).
                  </p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                      <PolarGrid stroke="#e2e7ef" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 200]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickCount={6}
                      />
                      <Radar
                        name="Média"
                        dataKey="A"
                        stroke="#1d4ed8"
                        fill="#1d4ed8"
                        fillOpacity={0.22}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e7ef',
                          boxShadow: '0 4px 12px -2px rgb(15 23 42 / 0.08)',
                        }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Foco prioritário + Detalhamento */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {competencyStats?.weakest && (
                <Card padding="md" className="border-l-4 border-l-amber-500 space-y-3">
                  <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                    Onde você ganha mais pontos: {competencyStats.weakest.code} ·{' '}
                    {competencyStats.weakest.name}
                  </h2>
                  <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
                    Sua média atual nesta competência é de{' '}
                    <strong className="font-semibold text-slate-900 tabular-nums">
                      {competencyStats.weakest.avg} pontos
                    </strong>
                    . Revisar essa matriz traz o ganho mais rápido para sua próxima redação.
                  </p>
                  <div className="pt-1">
                    <Link
                      to="/student/study"
                      state={{ categoryId: 'competencias' }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4ed8] hover:underline"
                    >
                      Revisar competência no módulo de estudos →
                    </Link>
                  </div>
                </Card>
              )}

              <Card padding="md">
                <h2 className="text-lg font-semibold text-slate-900 mb-5">
                  Detalhamento por competência
                </h2>
                <div className="space-y-4">
                  {competencyStats?.list.map((comp) => {
                    const percentage = (comp.avg / 200) * 100;
                    return (
                      <div key={comp.id}>
                        <div className="flex items-center justify-between text-[13px] font-medium mb-1.5">
                          <span className="text-slate-700">
                            {comp.code} · {comp.name}
                          </span>
                          <span className="text-slate-900 font-semibold tabular-nums">
                            {comp.avg}/200
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${comp.barClass} transition-[width] duration-300`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          </>
        )}
      </PageContainer>
    </div>
  );
}
