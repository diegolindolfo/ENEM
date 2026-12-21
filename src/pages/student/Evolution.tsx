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
import { TrendingUp, Plus, Info } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { COMPETENCIES, formatDatePtBr } from '../../lib/design/tokens';
import { formatListPtBr, pluralize } from '../../lib/text/pluralize';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Mascot } from '../../components/ui/Mascot';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { DEV_PREVIEW_ESSAYS, isDevStudentPreview } from '../../lib/devPreview';

interface AngleTickProps {
  x?: number;
  y?: number;
  cx?: number;
  cy?: number;
  payload?: { value: string };
}

function CompetencyAngleTick({ x = 0, y = 0, cx = 0, cy = 0, payload }: AngleTickProps) {
  const raw = payload?.value || '';
  const [code, ...rest] = raw.split(' · ');
  const label = rest.join(' · ');
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const offset = 12;
  const tx = x + (dx / dist) * offset;
  const ty = y + (dy / dist) * offset;

  return (
    <g transform={`translate(${tx}, ${ty})`}>
      <text
        x={0}
        y={-5}
        textAnchor="middle"
        fill="#0f172a"
        fontSize={12}
        fontWeight={700}
      >
        {code}
      </text>
      {label && (
        <text
          x={0}
          y={9}
          textAnchor="middle"
          fill="#475569"
          fontSize={11}
          fontWeight={500}
        >
          {label}
        </text>
      )}
    </g>
  );
}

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
    date: formatDatePtBr(essay.submittedAt, { day: '2-digit', month: 'short' }),
    themeTitle: essay.themeTitle || 'Redação',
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

    const minAvg = Math.min(...list.map((c) => c.avg));
    const allMaxed = list.every((c) => c.avg >= 200);
    const allTied = list.every((c) => c.avg === minAvg);
    const weakestList = list.filter((c) => c.avg === minAvg);

    return { list, minAvg, allMaxed, allTied, weakestList };
  }, [essays]);

  const radarData = competencyStats
    ? competencyStats.list.map((c) => ({
        subject: `${c.code} · ${c.name}`,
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
              <Card padding="md" className="h-full flex flex-col justify-between gap-4">
                <div>
                  <div className="mb-5">
                    <h2 className="text-lg font-semibold text-slate-900">
                      Histórico de notas
                    </h2>
                    <p className="text-[14px] text-slate-600 mt-0.5">
                      Progressão da nota total ao longo das redações corrigidas.
                    </p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
                      <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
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
                          formatter={(value) => [`${value} pts`, 'Nota']}
                          labelFormatter={(label, payload) => {
                            const row = payload?.[0]?.payload as { date?: string; themeTitle?: string } | undefined;
                            return row ? `${label} · ${row.date}` : String(label);
                          }}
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
                </div>

                {essays.length < 3 && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-slate-700">
                    <Info className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <span>
                        Poucos dados ainda: a curva de tendência fica mais clara a partir da 3ª redação corrigida.{' '}
                      </span>
                      <Link to="/student/new-essay" className="font-semibold text-[#1d4ed8] hover:underline whitespace-nowrap">
                        Enviar nova redação →
                      </Link>
                    </div>
                  </div>
                )}
              </Card>

              <Card padding="md" className="h-full">
                <div className="mb-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Equilíbrio das competências
                  </h2>
                  <p className="text-[14px] text-slate-600 mt-0.5">
                    Média acumulada em cada competência (escala 0 a 200).
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
                    <RadarChart cx="50%" cy="52%" outerRadius="62%" data={radarData}>
                      <PolarGrid stroke="#e2e7ef" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={<CompetencyAngleTick />}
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

            {/* Foco prioritário / Teto + Detalhamento */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {competencyStats && (
                competencyStats.allMaxed ? (
                  <Card padding="md" className="border-l-4 border-l-emerald-600 space-y-3">
                    <div className="flex items-start gap-3.5">
                      <Mascot size="sm" mood="celebrate" />
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                          Você está no teto: 200/200 em todas as competências
                        </h2>
                        <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
                          Mantenha a consistência testando eixos temáticos inéditos sob tempo de prova para chegar à prova oficial com segurança.
                        </p>
                      </div>
                    </div>
                    <div className="pt-1">
                      <Link
                        to="/student/new-essay"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
                      >
                        Desafiar um tema inédito →
                      </Link>
                    </div>
                  </Card>
                ) : competencyStats.allTied ? (
                  <Card padding="md" className="border-l-4 border-l-[#1d4ed8] space-y-3">
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                      Empate geral em {competencyStats.minAvg}/200
                    </h2>
                    <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
                      Suas cinco competências estão equilibradas com média de{' '}
                      <strong className="font-semibold text-slate-900 tabular-nums">
                        {pluralize(competencyStats.minAvg, 'ponto', 'pontos')}
                      </strong>
                      . Escolha uma das competências abaixo para avançar para o próximo nível da matriz.
                    </p>
                    <div className="pt-1">
                      <Link
                        to="/student/study"
                        state={{ categoryId: 'competencias' }}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4ed8] hover:underline"
                      >
                        Revisar matriz no módulo de estudos →
                      </Link>
                    </div>
                  </Card>
                ) : competencyStats.weakestList.length > 1 ? (
                  <Card padding="md" className="border-l-4 border-l-amber-500 space-y-3">
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                      Onde você ganha mais pontos:{' '}
                      {formatListPtBr(
                        competencyStats.weakestList.map((c) => `${c.code} · ${c.name}`)
                      )}
                    </h2>
                    <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
                      Estas competências estão empatadas com média atual de{' '}
                      <strong className="font-semibold text-slate-900 tabular-nums">
                        {pluralize(competencyStats.minAvg, 'ponto', 'pontos')}
                      </strong>
                      . Revisar esses critérios traz o ganho mais rápido para sua próxima redação.
                    </p>
                    <div className="pt-1">
                      <Link
                        to="/student/study"
                        state={{ categoryId: 'competencias' }}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4ed8] hover:underline"
                      >
                        Revisar competências no módulo de estudos →
                      </Link>
                    </div>
                  </Card>
                ) : (
                  <Card padding="md" className="border-l-4 border-l-amber-500 space-y-3">
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                      Onde você ganha mais pontos: {competencyStats.weakestList[0].code} ·{' '}
                      {competencyStats.weakestList[0].name}
                    </h2>
                    <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
                      Sua média atual nesta competência é de{' '}
                      <strong className="font-semibold text-slate-900 tabular-nums">
                        {pluralize(competencyStats.weakestList[0].avg, 'ponto', 'pontos')}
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
                )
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
