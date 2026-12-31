import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db, auth } from '../../firebase';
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
import { TrendingUp, Plus, Info, Copy, Check, Link2, Lock, MessageCircle, Trash2 } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { COMPETENCIES, formatDatePtBr } from '../../lib/design/tokens';
import { formatListPtBr, pluralize } from '../../lib/text/pluralize';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Mascot } from '../../components/ui/Mascot';
import { Alert, EmptyState, LoadingState } from '../../components/ui/States';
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

interface ProgressShareState {
  active: boolean;
  token: string | null;
  sharePath: string | null;
  createdAt: string | null;
}

export default function Evolution() {
  const { currentUser, userProfile } = useAuth();
  const { showToast } = useToast();
  const canShareProgress = Boolean(
    currentUser?.uid && !(import.meta.env.DEV && isDevStudentPreview())
  );
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [shareState, setShareState] = useState<ProgressShareState>({
    active: false,
    token: null,
    sharePath: null,
    createdAt: null,
  });
  const [shareLoading, setShareLoading] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    if (!canShareProgress) return;
    let active = true;
    const fetchShare = async () => {
      setShareLoading(true);
      setShareError(null);
      try {
        const user = auth.currentUser;
        if (!user) return;
        const idToken = await user.getIdToken();
        const res = await fetch('/api/progress-share/mine', {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error('Não foi possível verificar seu link de compartilhamento.');
        }
        const data = (await res.json()) as ProgressShareState;
        if (active) {
          setShareState({
            active: Boolean(data.active),
            token: data.token ?? null,
            sharePath: data.sharePath ?? null,
            createdAt: data.createdAt ?? null,
          });
        }
      } catch (err) {
        if (active) {
          setShareError(
            err instanceof Error
              ? err.message
              : 'Não foi possível verificar seu link de compartilhamento.'
          );
        }
      } finally {
        if (active) setShareLoading(false);
      }
    };
    void fetchShare();
    return () => {
      active = false;
    };
  }, [canShareProgress, currentUser?.uid]);

  const handleGenerateShareLink = async () => {
    setShareBusy(true);
    setShareError(null);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Faça login para gerar o link.');
      const idToken = await user.getIdToken();
      const res = await fetch('/api/progress-share', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || 'Não foi possível gerar o link agora.');
      }
      const data = (await res.json()) as {
        active: true;
        token: string;
        sharePath: string;
        createdAt: string;
      };
      setShareState({
        active: true,
        token: data.token,
        sharePath: data.sharePath,
        createdAt: data.createdAt,
      });
      showToast('Link somente leitura gerado!', 'success');
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : 'Não foi possível gerar o link agora.'
      );
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokeShareLink = async () => {
    setShareBusy(true);
    setShareError(null);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Faça login para revogar o link.');
      const idToken = await user.getIdToken();
      const res = await fetch('/api/progress-share', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || 'Não foi possível revogar o link agora.');
      }
      setShareState({ active: false, token: null, sharePath: null, createdAt: null });
      showToast('Link revogado. Quem tinha o endereço não poderá mais acessar.', 'success');
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : 'Não foi possível revogar o link agora.'
      );
    } finally {
      setShareBusy(false);
    }
  };

  const fullShareUrl =
    typeof window !== 'undefined' && shareState.active && shareState.sharePath
      ? `${window.location.origin}${shareState.sharePath}`
      : '';

  const handleCopyShareLink = async () => {
    if (!fullShareUrl) return;
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
      showToast('Link copiado! Envie para seu responsável.', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente. Copie o endereço manualmente.', 'info');
    }
  };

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
        setLoadError(null);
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
        setLoadError('Não foi possível carregar seu histórico de evolução agora.');
        showToast('Erro ao carregar dados de evolução.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchEssays();
  }, [userProfile, showToast, retryKey]);

  const totalEssays = essays.length;
  const highestScore =
    totalEssays > 0 ? Math.max(...essays.map((e) => e.totalScore || 0)) : 0;
  const averageScore =
    totalEssays > 0
      ? Math.round(
          essays.reduce((acc, curr) => acc + (curr.totalScore || 0), 0) / totalEssays
        )
      : 0;

  const chartData = essays.map((essay, index) => {
    const shortDate = formatDatePtBr(essay.submittedAt, { day: '2-digit', month: '2-digit' });
    return {
      name: shortDate !== '—' ? shortDate : `R${index + 1}`,
      nota: essay.totalScore || 0,
      date: formatDatePtBr(essay.submittedAt, { day: '2-digit', month: 'short' }),
      themeTitle: essay.themeTitle || 'Redação',
      c1: essay.scores?.c1 || 0,
      c2: essay.scores?.c2 || 0,
      c3: essay.scores?.c3 || 0,
      c4: essay.scores?.c4 || 0,
      c5: essay.scores?.c5 || 0,
    };
  });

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
        ) : loadError ? (
          <Alert variant="error" title="Erro ao carregar evolução">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>{loadError}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setLoading(true);
                  setRetryKey((k) => k + 1);
                }}
              >
                Tentar novamente
              </Button>
            </div>
          </Alert>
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
            <div className="rounded-2xl bg-white border border-slate-200/90 divide-x divide-slate-200/80 grid grid-cols-3">
              <div className="p-3.5 sm:p-6">
                <p className="text-xs sm:text-[13px] font-medium text-slate-600">Corrigidas</p>
                <p className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {totalEssays}
                </p>
              </div>
              <div className="p-3.5 sm:p-6">
                <p className="text-xs sm:text-[13px] font-medium text-slate-600">Média</p>
                <p className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {averageScore}
                </p>
              </div>
              <div className="p-3.5 sm:p-6">
                <p className="text-xs sm:text-[13px] font-medium text-slate-600">Maior nota</p>
                <p className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#1d4ed8] tabular-nums">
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
                          isAnimationActive={false}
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
                        tick={{ fontSize: 12, fill: '#475569' }}
                      />
                      <Radar
                        name="Média"
                        dataKey="A"
                        stroke="#1d4ed8"
                        fill="#1d4ed8"
                        fillOpacity={0.22}
                        isAnimationActive={false}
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
                  <Card padding="md" className="border-emerald-200/90 bg-emerald-50/35 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                      <Mascot size="md" mood="celebrate" />
                      <div className="space-y-1.5 min-w-0">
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
                  <Card padding="md" className="border-blue-200/90 bg-[#f8faff]/50 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                      <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                      <div className="space-y-1.5 min-w-0">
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
                      </div>
                    </div>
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
                  <Card padding="md" className="border-amber-200/90 bg-amber-50/45 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                      <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                      <div className="space-y-1.5 min-w-0">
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
                      </div>
                    </div>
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
                  <Card padding="md" className="border-amber-200/90 bg-amber-50/45 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                      <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                      <div className="space-y-1.5 min-w-0">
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
                      </div>
                    </div>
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

        {!loading && canShareProgress && (
          <Card padding="md" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1 max-w-[65ch]">
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Link2 className="w-5 h-5 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                  Compartilhar evolução com responsável
                </h2>
                <p className="text-[14px] text-slate-600 leading-relaxed flex items-start gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1" aria-hidden="true" />
                  <span>
                    O link é somente leitura e mostra apenas notas, competências e temas —{' '}
                    <strong className="font-semibold text-slate-800">
                      nunca o texto das redações
                    </strong>
                    . Você pode revogar quando quiser.
                  </span>
                </p>
              </div>
              {shareState.active && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 shrink-0 self-start">
                  Link ativo
                </span>
              )}
            </div>

            {shareError && <Alert variant="error">{shareError}</Alert>}

            {shareLoading ? (
              <p className="text-sm text-slate-500">Verificando status do compartilhamento...</p>
            ) : shareState.active && fullShareUrl ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    readOnly
                    value={fullShareUrl}
                    aria-label="Link somente leitura da evolução"
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-[13px] text-slate-700 font-mono truncate focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/25 focus:border-[#1d4ed8]"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    iconLeft={shareCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={handleCopyShareLink}
                    className="shrink-0"
                  >
                    {shareCopied ? 'Copiado!' : 'Copiar link'}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Acompanhe minha evolução de notas na redação do ENEM pela Disserte (somente leitura, sem o texto das redações): ${fullShareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Enviar no WhatsApp
                  </a>

                  <button
                    type="button"
                    disabled={shareBusy}
                    onClick={() => void handleRevokeShareLink()}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-rose-700 hover:text-rose-800 hover:underline disabled:opacity-50 cursor-pointer rounded-md px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {shareBusy ? 'Revogando...' : 'Revogar link'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={shareBusy}
                  iconLeft={<Link2 className="w-4 h-4" />}
                  onClick={() => void handleGenerateShareLink()}
                >
                  Gerar link somente leitura
                </Button>
              </div>
            )}
          </Card>
        )}
      </PageContainer>
    </div>
  );
}
