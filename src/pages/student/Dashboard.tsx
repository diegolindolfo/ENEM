import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  limit,
  getDocs,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, Theme } from '../../types';
import { Link } from 'react-router-dom';
import {
  Plus,
  FileText,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Copy,
  Check,
  Sparkles,
  Compass,
  RefreshCw,
} from 'lucide-react';
import { COMPETENCIES, ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { getFriendlyGreeting, pluralize } from '../../lib/text/pluralize';
import { claimReferral, resolveClientBilling } from '../../services/billing';
import { diagnoseCompetencies } from '../../lib/trails/diagnosis';
import { getTrailById } from '../../lib/trails/data';
import { getTrailCompletionStats, loadTrailsProgress } from '../../lib/trails/progress';
import { useToast } from '../../components/Toast';
import { buttonStyles, inputClassName } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Alert, EmptyState } from '../../components/ui/States';
import { Mascot } from '../../components/ui/Mascot';
import { DEV_PREVIEW_ESSAYS, DEV_PREVIEW_THEMES, isDevStudentPreview } from '../../lib/devPreview';

export default function StudentDashboard() {
  const { currentUser, userProfile } = useAuth();
  const { showToast } = useToast();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [suggestedThemes, setSuggestedThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [themesLoading, setThemesLoading] = useState(true);
  const [essaysError, setEssaysError] = useState<string | null>(null);
  const [themesError, setThemesError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [savingNickname, setSavingNickname] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);

  useEffect(() => {
    if (
      !userProfile?.uid ||
      userProfile.role !== 'student' ||
      (import.meta.env.DEV && isDevStudentPreview())
    ) {
      return;
    }
    let pendingRef = '';
    try {
      pendingRef = (localStorage.getItem('enem_pending_ref') || '').trim();
    } catch {
      return;
    }
    if (!pendingRef || pendingRef === userProfile.uid) {
      try {
        localStorage.removeItem('enem_pending_ref');
      } catch {
        // Ignore storage error
      }
      return;
    }

    let active = true;
    claimReferral(pendingRef)
      .then((res) => {
        try {
          localStorage.removeItem('enem_pending_ref');
        } catch {
          // Ignore storage error
        }
        if (active && res.claimed) {
          showToast('+1 crédito de IA bônus liberado pelo convite!', 'success');
        }
      })
      .catch(() => {
        // Mantém pendente para próxima abertura caso haja falha temporária
      });

    return () => {
      active = false;
    };
  }, [userProfile?.uid, userProfile?.role, showToast]);

  useEffect(() => {
    if (!userProfile) return;

    if (import.meta.env.DEV && isDevStudentPreview()) {
      setEssays(DEV_PREVIEW_ESSAYS);
      setSuggestedThemes(DEV_PREVIEW_THEMES);
      setLoading(false);
      setThemesLoading(false);
      return;
    }

    setEssaysError(null);
    setThemesError(null);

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
        setEssaysError(null);
        setLoading(false);
      },
      () => {
        setEssaysError(
          'Não foi possível carregar suas redações agora. Verifique sua conexão e tente novamente.'
        );
        setLoading(false);
      }
    );

    const fetchThemes = async () => {
      try {
        const qThemes = query(collection(db, 'themes'), where('active', '==', true), limit(4));
        const themesSnapshot = await getDocs(qThemes);
        setSuggestedThemes(
          themesSnapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) }))
        );
        setThemesError(null);
      } catch {
        setThemesError('Não foi possível carregar os temas sugeridos no momento.');
      } finally {
        setThemesLoading(false);
      }
    };

    fetchThemes();

    return () => unsubscribeAll();
  }, [userProfile, retryKey]);

  const gradedEssays = useMemo(() => essays.filter((e) => e.status === 'graded'), [essays]);
  const recentEssays = useMemo(() => essays.slice(0, 4), [essays]);

  const weeklyCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return essays.filter((e) => new Date(e.submittedAt).getTime() >= cutoff).length;
  }, [essays]);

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

  const {
    categories: competencyAverages,
    weakestIds,
    allMaxed,
    allTied,
    minAvg,
  } = useMemo(() => {
    if (gradedEssays.length === 0) {
      return {
        weakestIds: [] as string[],
        allMaxed: false,
        allTied: false,
        minAvg: 0,
        categories: COMPETENCIES.map((comp) => ({
          ...comp,
          avg: 0,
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
        avg,
        progress: Math.round((sums[comp.id] / n / 200) * 100),
        avgLabel: `${avg}/200`,
      };
    });

    const minVal = Math.min(...list.map((c) => c.avg));
    const maxed = list.every((c) => c.avg >= 200);
    const tied = list.every((c) => c.avg === minVal);
    const weakest =
      !maxed && !tied ? list.filter((c) => c.avg === minVal).map((c) => c.id) : [];

    return {
      categories: list,
      weakestIds: weakest,
      allMaxed: maxed,
      allTied: tied,
      minAvg: minVal,
    };
  }, [gradedEssays]);

  const greeting = getFriendlyGreeting(
    userProfile?.name,
    currentUser?.displayName,
    currentUser?.email
  );
  const studentBilling = resolveClientBilling(userProfile?.billing);
  const parsedGoal = Number(String(userProfile?.goalScore || '').replace(/\D/g, ''));
  const targetScore = parsedGoal >= 400 && parsedGoal <= 1000 ? parsedGoal : 0;
  const goalProgress =
    targetScore > 0 ? Math.min(100, Math.round((highestScore / targetScore) * 100)) : 0;
  const referralUrl =
    typeof window !== 'undefined' && userProfile?.uid
      ? `${window.location.origin}/login?ref=${encodeURIComponent(userProfile.uid)}`
      : '';

  const trailsProgress = useMemo(() => loadTrailsProgress(userProfile?.uid), [userProfile?.uid]);
  const dashboardDiagnosis = useMemo(() => {
    if (gradedEssays.length === 0) return null;
    const scoreMap: Record<string, number> = {};
    for (const c of competencyAverages) {
      scoreMap[c.id] = c.avg;
    }
    return diagnoseCompetencies({
      c1: scoreMap.c1,
      c2: scoreMap.c2,
      c3: scoreMap.c3,
      c4: scoreMap.c4,
      c5: scoreMap.c5,
    });
  }, [gradedEssays.length, competencyAverages]);
  const recommendedTrail = dashboardDiagnosis
    ? getTrailById(dashboardDiagnosis.recommendedTrailId)
    : undefined;
  const recommendedTrailStats = recommendedTrail
    ? getTrailCompletionStats(trailsProgress, recommendedTrail)
    : null;

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nicknameInput.trim();
    if (cleaned.length < 2) {
      showToast('Digite pelo menos 2 letras para seu nome ou apelido.', 'error');
      return;
    }
    if (!currentUser || (import.meta.env.DEV && isDevStudentPreview())) {
      setEditingNickname(false);
      showToast('Apelido atualizado na pré-visualização.', 'success');
      return;
    }
    setSavingNickname(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        name: cleaned.slice(0, 120),
        updatedAt: new Date().toISOString(),
      });
      setEditingNickname(false);
      showToast('Nome atualizado! Bem-vindo(a), ' + cleaned.split(' ')[0] + '.', 'success');
    } catch {
      showToast('Não foi possível salvar seu apelido agora.', 'error');
    } finally {
      setSavingNickname(false);
    }
  };

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setReferralCopied(true);
      window.setTimeout(() => setReferralCopied(false), 2000);
      showToast('Link de convite copiado! Compartilhe com seus amigos.', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente. Use o botão do WhatsApp.', 'info');
    }
  };

  return (
    <div>
      <PageHeader
        title={greeting.isImpersonalHandle ? 'Olá!' : `Olá, ${greeting.firstName}`}
        subtitle="Acompanhe seu desempenho nas 5 competências e envie sua próxima redação."
        sticky={false}
        actions={
          <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary' })}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova redação
          </Link>
        }
      >
        {greeting.isImpersonalHandle && (
          <div className="flex flex-wrap items-center gap-2.5">
            {!editingNickname ? (
              <button
                type="button"
                onClick={() => {
                  setNicknameInput('');
                  setEditingNickname(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#eff6ff] px-3 py-1 text-xs font-semibold text-[#1d4ed8] hover:bg-blue-100/70 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Como prefere ser chamado? Definir apelido →
              </button>
            ) : (
              <form onSubmit={handleSaveNickname} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nicknameInput}
                  onChange={(e) => setNicknameInput(e.target.value)}
                  placeholder="Seu nome ou apelido..."
                  aria-label="Como prefere ser chamado"
                  maxLength={60}
                  autoFocus
                  className={`${inputClassName} w-52 py-1.5 text-sm`}
                />
                <Button type="submit" size="sm" variant="primary" loading={savingNickname}>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Salvar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingNickname(false)}
                >
                  Cancelar
                </Button>
              </form>
            )}
          </div>
        )}
      </PageHeader>

      <PageContainer className="space-y-8">
        {/* Boas-vindas para primeiro acesso OU faixa de desempenho */}
        <section aria-label="Resumo de desempenho" className="space-y-4">
          {essaysError && (
            <Alert variant="error" title="Erro ao carregar dados">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>{essaysError}</span>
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
            <div className="h-32 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
          ) : essays.length === 0 && essaysError ? null : essays.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#1d4ed8]/25 ring-1 ring-blue-100 p-6 sm:p-7 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 max-w-2xl">
                  <Mascot size="lg" mood="welcome" priority className="w-20 h-20 sm:w-24 sm:h-24" />
                  <div className="space-y-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] border border-blue-200/80 px-3 py-1 text-xs font-semibold text-[#1d4ed8]">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      Você tem {pluralize(studentBilling.aiCreditsRemaining, 'correção completa grátis', 'correções completas grátis')} com IA
                    </span>
                    <h2 className="font-serif text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-slate-950">
                      Comece pela sua 1ª redação e desbloqueie seu diagnóstico C1–C5
                    </h2>
                    <p className="text-[15px] text-slate-600 leading-relaxed">
                      Clique em qualquer tema abaixo para abrir o editor na hora. Sua 1ª redação usa 1 crédito grátis e já monta seu plano de estudo — digitando ou enviando foto da folha.
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  <Link
                    to="/student/new-essay"
                    className={buttonStyles({ variant: 'primary', size: 'lg' })}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Ver todos os temas
                  </Link>
                </div>
              </div>

              {!themesLoading && suggestedThemes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  {suggestedThemes.slice(0, 3).map((theme) => (
                    <Link
                      key={theme.id}
                      to="/student/new-essay"
                      state={{ themeId: theme.id }}
                      className="group rounded-xl border border-slate-200/90 bg-[#f7f8fa] hover:bg-[#eff6ff]/60 hover:border-blue-300 p-4 flex flex-col justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-slate-600">
                          {theme.axis || 'Tema atual'}
                          {theme.source === 'oficial' && theme.year
                            ? ` · ENEM ${theme.year}`
                            : ''}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 group-hover:text-[#1d4ed8] line-clamp-2 leading-snug">
                          {theme.title}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d4ed8]">
                        Começar este tema
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200/90 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 grid grid-cols-1 md:grid-cols-3">
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-2">
                <p className="text-[13px] font-medium text-slate-600">Desempenho geral</p>
                <div className="flex items-baseline gap-6">
                  <div>
                    <span className="text-[13px] text-slate-600 block">Média</span>
                    <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {averageScore || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[13px] text-slate-600 block">Maior nota</span>
                    <span className="text-3xl font-semibold tracking-tight text-[#1d4ed8] tabular-nums">
                      {highestScore || '—'}
                    </span>
                  </div>
                </div>
                <p className="text-[13px] text-slate-600 tabular-nums">
                  {pluralize(essays.length, 'redação enviada', 'redações enviadas')} ·{' '}
                  {pluralize(gradedEssays.length, 'corrigida', 'corrigidas')}
                </p>
              </div>

              <div className="p-5 sm:p-6 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-600">
                    {userProfile?.dreamCourse || 'Sua meta no ENEM'}
                  </span>
                  {targetScore > 0 && (
                    <span className="text-[13px] font-semibold text-[#1d4ed8] tabular-nums">
                      {highestScore || 0} / {targetScore}
                    </span>
                  )}
                </div>
                {targetScore > 0 ? (
                  <>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-[#1d4ed8] transition-[width] duration-300"
                        style={{ width: `${goalProgress}%` }}
                      />
                    </div>
                    <p className="text-[13px] text-slate-600 leading-relaxed mt-auto pt-1">
                      {highestScore >= targetScore
                        ? 'Meta atingida. Mantenha a constância acima de 900.'
                        : `Faltam ${Math.max(0, targetScore - highestScore)} pontos na melhor nota para alcançar seu objetivo.`}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-base font-semibold text-slate-900">
                      Curso e nota ainda não definidos
                    </p>
                    <p className="text-[13px] text-slate-600 leading-relaxed">
                      Defina seu objetivo para acompanhar quantos pontos faltam.
                    </p>
                    <Link
                      to="/profile"
                      className="mt-auto pt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#1d4ed8] hover:underline"
                    >
                      Configurar meta →
                    </Link>
                  </>
                )}
              </div>

              <div className="p-5 sm:p-6 flex flex-col justify-between gap-2">
                <p className="text-[13px] font-medium text-slate-600">Ritmo e créditos</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">
                  {weeklyCount === 0
                    ? 'Envie 1 redação esta semana'
                    : `${pluralize(weeklyCount, 'redação', 'redações')} em 7 dias`}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="text-slate-600 tabular-nums">
                    IA: <strong className="font-semibold text-slate-900">{studentBilling.aiCreditsRemaining}</strong> ·{' '}
                    Prof.: <strong className="font-semibold text-slate-900">{studentBilling.humanCreditsRemaining}</strong>
                  </span>
                  <Link
                    to="/planos"
                    className="font-semibold text-[#1d4ed8] hover:underline whitespace-nowrap"
                  >
                    Recarregar →
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Seu próximo passo: diagnóstico grátis ou continuidade da trilha */}
        {!loading && !(essays.length === 0 && essaysError) && (
          <section aria-labelledby="next-step-heading">
            {gradedEssays.length === 0 ? (
              <div className="rounded-2xl bg-[#f8faff]/60 border border-blue-200/90 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 max-w-[65ch]">
                  <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-[13px] font-semibold text-[#1d4ed8] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Seu próximo passo
                    </p>
                    <h2
                      id="next-step-heading"
                      className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900"
                    >
                      Faça seu diagnóstico grátis
                    </h2>
                    <p className="text-[15px] text-slate-600 leading-relaxed">
                      Envie uma redação para receber sua nota nas 5 competências e descobrir qual
                      trilha de prática gera mais pontos para você.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-2 shrink-0">
                  <Link
                    to="/student/new-essay"
                    className={buttonStyles({ variant: 'primary' })}
                  >
                    Fazer diagnóstico grátis
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/student/trilhas"
                    className="text-[13px] font-semibold text-[#1d4ed8] hover:underline"
                  >
                    Ou praticar nas trilhas agora →
                  </Link>
                </div>
              </div>
            ) : dashboardDiagnosis && recommendedTrail && recommendedTrailStats ? (
              <div className="rounded-2xl bg-[#f8faff]/60 border border-blue-200/90 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 flex-1 max-w-[65ch]">
                  <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                  <div className="space-y-2 flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-[#1d4ed8] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Seu próximo passo
                    </p>
                    <h2
                      id="next-step-heading"
                      className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900"
                    >
                      Continue sua trilha: {recommendedTrail.shortTitle}
                    </h2>
                    <p className="text-[14px] text-slate-600 leading-relaxed">
                      {dashboardDiagnosis.reason}
                    </p>
                    <div className="pt-1 space-y-1.5 max-w-md">
                      <div className="flex items-center justify-between text-[13px] font-medium text-slate-700 tabular-nums">
                        <span>
                          {recommendedTrailStats.completedCount} de {recommendedTrailStats.totalCount}{' '}
                          etapas concluídas
                        </span>
                        <span className="font-semibold text-[#1d4ed8]">
                          {recommendedTrailStats.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1d4ed8] transition-[width] duration-300"
                          style={{ width: `${recommendedTrailStats.percent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <Link
                    to={`/student/trilhas/${recommendedTrail.id}`}
                    className={buttonStyles({ variant: 'primary' })}
                  >
                    {recommendedTrailStats.completedCount > 0
                      ? 'Continue sua trilha'
                      : 'Começar trilha'}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : null}
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Esquerda (7 cols): Competências e Temas */}
          <div className="lg:col-span-7 space-y-8">
            <section aria-labelledby="comp-perf-heading">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="comp-perf-heading" className="text-lg font-semibold tracking-tight text-slate-900">
                      Desempenho por competência
                    </h2>
                    {gradedEssays.length > 0 && allMaxed && (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        Você está no teto (200/200) · Mantenha a consistência
                      </span>
                    )}
                    {gradedEssays.length > 0 && allTied && !allMaxed && (
                      <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        Todas empatadas em {minAvg}/200
                      </span>
                    )}
                  </div>
                  <p className="text-[15px] text-slate-600">
                    Média acumulada das suas redações corrigidas.
                  </p>
                </div>
                <Link
                  to="/student/study"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1d4ed8] hover:underline rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                >
                  Estudar competências
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-200/80 overflow-hidden">
                {competencyAverages.map((comp) => {
                  const isWeakest = weakestIds.includes(comp.id);
                  return (
                    <Link
                      key={comp.id}
                      to="/student/evolution"
                      className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 hover:bg-slate-50/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${comp.dotClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[15px] font-medium text-slate-900">
                            {comp.code} · {comp.name}
                          </span>
                          {isWeakest && (
                            <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[12px] font-semibold text-amber-800 whitespace-nowrap">
                              Foco prioritário
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:w-52 shrink-0 pl-5 sm:pl-0">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${comp.barClass} transition-[width] duration-300`}
                            style={{ width: `${comp.progress}%` }}
                          />
                        </div>
                        <span className="text-[13px] font-semibold text-slate-900 tabular-nums w-14 text-right">
                          {comp.avgLabel}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="themes-heading">
              <div className="mb-4">
                <h2 id="themes-heading" className="text-lg font-semibold tracking-tight text-slate-900">
                  Temas em alta
                </h2>
                <p className="text-[15px] text-slate-600 mt-0.5">
                  Propostas atualizadas no padrão oficial do ENEM.
                </p>
              </div>

              {themesError && (
                <Alert variant="error" title="Erro ao carregar temas" className="mb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>{themesError}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      iconLeft={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setThemesLoading(true);
                        setRetryKey((k) => k + 1);
                      }}
                      className="shrink-0"
                    >
                      Tentar novamente
                    </Button>
                  </div>
                </Alert>
              )}

              {themesLoading ? (
                <div className="h-56 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
              ) : suggestedThemes.length === 0 && themesError ? null : suggestedThemes.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="w-6 h-6" />}
                  title="Nenhum tema disponível no momento"
                  description="Você ainda pode enviar uma redação com tema personalizado."
                  action={
                    <Link
                      to="/student/new-essay?custom=1"
                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                    >
                      Escrever tema livre
                    </Link>
                  }
                />
              ) : (
                <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-200/80 overflow-hidden">
                  {suggestedThemes.map((theme) => (
                    <Link
                      key={theme.id}
                      to="/student/new-essay"
                      state={{ themeId: theme.id }}
                      className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-[13px] text-slate-600">
                          {theme.axis || 'Tema atual'}
                          {theme.source === 'oficial' && theme.year
                            ? ` · ENEM ${theme.year}`
                            : theme.source === 'inedito'
                            ? ` · Inédito ${theme.year || 2026}`
                            : ''}
                        </p>
                        <h3 className="text-[15px] font-semibold text-slate-900 leading-snug group-hover:text-[#1d4ed8] transition-colors">
                          {theme.title}
                        </h3>
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[transform,color] duration-200 shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Direita (5 cols): Atividade recente e Indicação */}
          <aside className="lg:col-span-5 lg:sticky lg:top-8 space-y-6" aria-labelledby="activity-heading">
            <section>
              <div className="flex items-baseline justify-between gap-2 mb-4">
                <div>
                  <h2 id="activity-heading" className="text-lg font-semibold tracking-tight text-slate-900">
                    Atividade recente
                  </h2>
                  <p className="text-[15px] text-slate-600 mt-0.5">Suas últimas redações enviadas.</p>
                </div>
                <Link
                  to="/student/essays"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1d4ed8] hover:underline rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                >
                  Histórico
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              {loading ? (
                <div className="h-64 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
              ) : recentEssays.length === 0 && essaysError ? (
                <Alert variant="error" title="Lista indisponível">
                  <div className="space-y-2.5">
                    <p>Não foi possível atualizar sua atividade recente.</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      iconLeft={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => setRetryKey((k) => k + 1)}
                    >
                      Tentar novamente
                    </Button>
                  </div>
                </Alert>
              ) : recentEssays.length === 0 ? (
                <EmptyState
                  icon={<FileText className="w-6 h-6" />}
                  title="Nenhuma redação ainda"
                  description="Envie sua primeira redação para treino instantâneo com IA ou revisão humana."
                  action={
                    <Link to="/student/new-essay" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Nova redação
                    </Link>
                  }
                />
              ) : (
                <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-200/80 overflow-hidden">
                  {recentEssays.map((essay) => {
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

                    return (
                      <Link
                        key={essay.id}
                        to={`/student/essay/${essay.id}`}
                        className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <h3 className="text-[15px] font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-[#1d4ed8] transition-colors">
                            {essay.themeTitle || 'Redação sem título'}
                          </h3>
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
                            {essay.rewriteOf && (
                              <span className="inline-flex items-center bg-blue-50 text-[#1d4ed8] font-medium rounded-md px-2 py-0.5 whitespace-nowrap">
                                Reescrita
                              </span>
                            )}
                            <span className="inline-flex items-center text-slate-500 whitespace-nowrap">
                              {formatDatePtBr(essay.submittedAt, {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </span>
                          </div>
                        </div>

                        {essay.status === 'graded' ? (
                          <span className="text-xl font-semibold text-slate-900 tabular-nums shrink-0">
                            {essay.totalScore || 0}
                          </span>
                        ) : (
                          <ArrowRight
                            className="w-4 h-4 text-slate-400 group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-[transform,color] duration-200 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {referralUrl && (
              <div className="rounded-2xl bg-[#f1f4f9] p-5 space-y-3">
                <h3 className="text-[15px] font-semibold text-slate-900">
                  Indique amigos e ganhe créditos IA
                </h3>
                <p className="text-[14px] text-slate-700 leading-relaxed">
                  Quem entrar pelo seu link recebe +1 correção IA de boas-vindas e você ganha +1
                  crédito bônus (até 10 convites).
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    iconLeft={referralCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={handleCopyReferral}
                  >
                    {referralCopied ? 'Link copiado!' : 'Copiar link de convite'}
                  </Button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Estou treinando redação do ENEM na Disserte! Entre pelo meu link e ganhe +1 correção IA grátis: ${referralUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] font-semibold text-[#1d4ed8] hover:underline"
                  >
                    Compartilhar no WhatsApp →
                  </a>
                </div>
              </div>
            )}
          </aside>
        </div>
      </PageContainer>
    </div>
  );
}
