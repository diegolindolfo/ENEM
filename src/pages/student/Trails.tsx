import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Lock,
  Mic,
  PenLine,
  Sparkles,
} from 'lucide-react';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay } from '../../types';
import { resolveClientBilling } from '../../services/billing';
import { track } from '../../lib/analytics';
import { DEV_PREVIEW_ESSAYS, isDevStudentPreview } from '../../lib/devPreview';
import {
  TRAILS,
  evaluateTrailPractice,
  getTrailById,
  type PracticeEvaluation,
  type Trail,
  type TrailStep,
} from '../../lib/trails/data';
import { diagnoseCompetencies } from '../../lib/trails/diagnosis';
import { TRAIL_ENRICHMENTS } from '../../lib/trails/enrichments';
import { TrailVisualStage } from '../../components/trails/TrailVisualStage';
import { pushTrailsProgress, syncLearningState } from '../../lib/learningSync';
import {
  getOverallTrailsStats,
  getTrailCompletionStats,
  isStepCompleted,
  loadTrailsProgress,
  markStepCompleted,
  toggleStepCompleted,
  type TrailsProgressState,
} from '../../lib/trails/progress';
import { buttonStyles, textareaClassName } from '../../lib/design/styles';
import { PageContainer, PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert, EmptyState } from '../../components/ui/States';
import { Mascot } from '../../components/ui/Mascot';
import { useToast } from '../../components/Toast';

function computeAverageScores(essays: Essay[]) {
  const graded = essays.filter((e) => e.status === 'graded' && e.scores);
  if (graded.length === 0) return null;
  const sums = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
  for (const e of graded) {
    sums.c1 += e.scores?.c1 || 0;
    sums.c2 += e.scores?.c2 || 0;
    sums.c3 += e.scores?.c3 || 0;
    sums.c4 += e.scores?.c4 || 0;
    sums.c5 += e.scores?.c5 || 0;
  }
  const n = graded.length;
  return {
    c1: Math.round(sums.c1 / n),
    c2: Math.round(sums.c2 / n),
    c3: Math.round(sums.c3 / n),
    c4: Math.round(sums.c4 / n),
    c5: Math.round(sums.c5 / n),
  };
}

function hasFullTrailsAccess(
  billing: ReturnType<typeof resolveClientBilling>,
  role?: string
): boolean {
  if (role === 'admin' || role === 'corrector') return true;
  if (billing.plan !== 'free' && billing.status === 'active') return true;
  if (billing.humanCreditsRemaining > 0) return true;
  return false;
}

function TrailsIndexView({
  progress,
  uid,
  canAccessAllSteps,
}: {
  progress: TrailsProgressState;
  uid?: string | null;
  canAccessAllSteps: boolean;
}) {
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loadingDiagnosis, setLoadingDiagnosis] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadEssays = useCallback(async () => {
    if (!uid) {
      if (mountedRef.current) {
        setLoadError(false);
        setLoadingDiagnosis(false);
      }
      return;
    }
    if (import.meta.env.DEV && isDevStudentPreview()) {
      if (mountedRef.current) {
        setEssays(DEV_PREVIEW_ESSAYS);
        setLoadError(false);
        setLoadingDiagnosis(false);
      }
      return;
    }
    if (mountedRef.current) {
      setLoadingDiagnosis(true);
      setLoadError(false);
    }
    try {
      const q = query(
        collection(db, 'essays'),
        where('studentId', '==', uid),
        orderBy('submittedAt', 'desc')
      );
      const snap = await getDocs(q);
      if (mountedRef.current) {
        setEssays(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Essay, 'id'>) })));
        setLoadError(false);
      }
    } catch {
      if (mountedRef.current) {
        setLoadError(true);
      }
    } finally {
      if (mountedRef.current) {
        setLoadingDiagnosis(false);
      }
    }
  }, [uid]);

  useEffect(() => {
    void loadEssays();
  }, [loadEssays]);

  const avgScores = useMemo(() => computeAverageScores(essays), [essays]);
  const diagnosis = useMemo(
    () => (avgScores ? diagnoseCompetencies(avgScores) : null),
    [avgScores]
  );
  const overall = useMemo(() => getOverallTrailsStats(progress, TRAILS), [progress]);
  const recommendedTrail = diagnosis ? getTrailById(diagnosis.recommendedTrailId) : undefined;

  return (
    <div>
      <PageHeader
        title="Trilhas"
        sticky={false}
      />

      <PageContainer className="space-y-8">
        {/* Recomendação personalizada ou convite para diagnóstico */}
        {!loadingDiagnosis && loadError && (
          <Alert variant="error" title="Não foi possível carregar seu histórico de redações">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                As trilhas continuam disponíveis normalmente, mas não conseguimos calcular sua
                recomendação personalizada agora.
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="shrink-0"
                onClick={() => void loadEssays()}
              >
                Tentar novamente
              </Button>
            </div>
          </Alert>
        )}

        {!loadingDiagnosis && !loadError && (
          <section aria-label="Recomendação de trilha">
            {diagnosis && recommendedTrail ? (
              <Card padding="md" className="border-blue-200/90 bg-[#f8faff]/50">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 max-w-[65ch]">
                    <div className="hidden sm:block shrink-0">
                      <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900">
                        {diagnosis.headline}
                      </h2>
                      <p className="text-[15px] text-slate-600 leading-relaxed">{diagnosis.reason}</p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <Link
                      to={`/student/trilhas/${recommendedTrail.id}`}
                      className={buttonStyles({ variant: 'primary' })}
                    >
                      Ir para {recommendedTrail.shortTitle}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Card>
            ) : (
              <Card padding="md" className="bg-[#f1f4f9] border-slate-200/90">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 max-w-[65ch]">
                    <div className="hidden sm:block shrink-0">
                      <Mascot size="md" mood="writing" className="w-16 h-16 sm:w-20 sm:h-20" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h2 className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900">
                        Quer saber qual trilha priorizar primeiro?
                      </h2>
                      <p className="text-[15px] text-slate-600 leading-relaxed">
                        Envie sua primeira redação grátis para receber a nota nas 5 competências e um
                        diagnóstico automático. A 1ª etapa de cada trilha é grátis para todos; as
                        seguintes fazem parte dos planos Prática e Com Professor.
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <Link
                      to="/student/new-essay"
                      className={buttonStyles({ variant: 'primary' })}
                    >
                      Fazer diagnóstico grátis
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Card>
            )}
          </section>
        )}

        {/* Progresso geral discreto quando já começou */}
        {overall.completedSteps > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="text-[14px] font-medium text-slate-700 tabular-nums">
              Progresso geral: <strong className="text-slate-900">{overall.completedSteps}</strong>{' '}
              de {overall.totalSteps} etapas concluídas ({overall.percent}%)
            </p>
            <div className="w-full sm:w-56 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1d4ed8] transition-[width] duration-300"
                style={{ width: `${overall.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Lista de trilhas */}
        <section aria-labelledby="trails-list-heading" className="space-y-5">
          <div>
            <h2
              id="trails-list-heading"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              Trilhas disponíveis
            </h2>
            {!canAccessAllSteps && (
              <p className="text-[14px] text-slate-600 mt-0.5">
                1ª etapa grátis · etapas seguintes nos planos Prática e Com Professor.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {TRAILS.map((trail) => {
              const stats = getTrailCompletionStats(progress, trail);
              const isRecommended = diagnosis?.recommendedTrailId === trail.id;
              const nextStepIndex = stats.nextStepId
                ? trail.steps.findIndex((s) => s.id === stats.nextStepId) + 1
                : null;
              const ctaText = stats.isDone
                ? 'Revisar trilha'
                : stats.completedCount > 0 && nextStepIndex
                ? !canAccessAllSteps && nextStepIndex > 1
                  ? `Desbloquear etapa ${nextStepIndex}`
                  : `Continuar etapa ${nextStepIndex}`
                : canAccessAllSteps
                ? 'Começar trilha'
                : 'Começar etapa 1 grátis';

              return (
                <Card
                  key={trail.id}
                  padding="md"
                  className={`flex flex-col justify-between gap-5 ${
                    isRecommended ? 'border-[#1d4ed8]/40 ring-1 ring-blue-100' : ''
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 text-[13px] text-slate-600 tabular-nums">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge tone="indigo" size="sm">
                          {trail.competencyCode}
                        </Badge>
                        <span className="text-[12px] font-medium text-slate-500">
                          {trail.steps.length} etapas
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {trail.estimatedMinutes} min
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900 leading-snug">
                        {trail.title}
                      </h3>
                      <p className="text-[14px] text-slate-600 leading-relaxed">{trail.summary}</p>
                    </div>

                    {/* Progresso da trilha */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[13px] font-medium text-slate-700 tabular-nums">
                        <span>
                          {stats.completedCount} de {stats.totalCount} etapas concluídas
                        </span>
                        <span className="text-[#1d4ed8] font-semibold">{stats.percent}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1d4ed8] transition-[width] duration-300"
                          style={{ width: `${stats.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Prévia das etapas (visível a partir de tablet/desktop) */}
                    <ol className="hidden sm:block space-y-2 pt-2 border-t border-slate-200/80">
                      {trail.steps.map((step, index) => {
                        const done = isStepCompleted(progress, trail.id, step.id);
                        const isLocked = !canAccessAllSteps && index > 0;
                        return (
                          <li
                            key={step.id}
                            className="flex items-start justify-between gap-2 text-[14px] leading-snug"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {done && !isLocked ? (
                                <CheckCircle2
                                  className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              ) : isLocked ? (
                                <Lock
                                  className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="w-4 h-4 text-slate-300 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={
                                  done && !isLocked
                                    ? 'text-slate-600 line-through'
                                    : isLocked
                                    ? 'text-slate-500'
                                    : 'text-slate-800'
                                }
                              >
                                {step.order}. {step.title}
                              </span>
                            </div>
                            {!canAccessAllSteps && index === 0 && (
                              <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                Grátis
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  <div className="pt-2">
                    <Link
                      to={`/student/trilhas/${trail.id}`}
                      className={buttonStyles({
                        variant: stats.isDone ? 'secondary' : 'primary',
                        fullWidth: true,
                      })}
                    >
                      {ctaText}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      </PageContainer>
    </div>
  );
}

function TrailDetailView({
  trail,
  progress,
  uid,
  humanCreditsRemaining,
  canAccessAllSteps,
  onProgressChange,
}: {
  trail: Trail;
  progress: TrailsProgressState;
  uid?: string | null;
  humanCreditsRemaining: number;
  canAccessAllSteps: boolean;
  onProgressChange: (next: TrailsProgressState) => void;
}) {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const stats = getTrailCompletionStats(progress, trail);

  const initialStepId = useMemo(() => {
    const paramStep = searchParams.get('step');
    if (paramStep && trail.steps.some((s) => s.id === paramStep)) {
      return paramStep;
    }
    return stats.nextStepId || trail.steps[0].id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trail.id]);

  const [activeStepId, setActiveStepId] = useState<string>(initialStepId);
  const [stepPhase, setStepPhase] = useState<'entender' | 'praticar' | 'aplicar'>('entender');
  const [draftsByStep, setDraftsByStep] = useState<Record<string, string>>({});
  const [evaluationsByStep, setEvaluationsByStep] = useState<
    Record<string, PracticeEvaluation | undefined>
  >({});
  const stepTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const paramStep = searchParams.get('step');
    setStepPhase('entender');
    if (paramStep && trail.steps.some((s) => s.id === paramStep)) {
      setActiveStepId(paramStep);
    } else {
      const nextStats = getTrailCompletionStats(progress, trail);
      setActiveStepId(nextStats.nextStepId || trail.steps[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trail.id]);

  const activeStepIndex = Math.max(
    0,
    trail.steps.findIndex((s) => s.id === activeStepId)
  );
  const activeStep: TrailStep = trail.steps[activeStepIndex] || trail.steps[0];
  const isLastStep = activeStepIndex === trail.steps.length - 1;
  const isActiveStepLocked = !canAccessAllSteps && activeStepIndex > 0;
  const stepDone = isStepCompleted(progress, trail.id, activeStep.id);

  useEffect(() => {
    stepTabRefs.current[activeStep.id]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeStep.id]);

  const currentDraft = draftsByStep[activeStep.id] ?? '';
  const currentEvaluation = evaluationsByStep[activeStep.id];
  const liveWordCount = currentDraft.trim()
    ? currentDraft.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const selectStep = (stepId: string) => {
    setActiveStepId(stepId);
    setStepPhase('entender');
    setSearchParams({ step: stepId }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDraftChange = (value: string) => {
    setDraftsByStep((prev) => ({ ...prev, [activeStep.id]: value }));
    if (evaluationsByStep[activeStep.id]) {
      const updated = evaluateTrailPractice(activeStep, value);
      setEvaluationsByStep((prev) => ({ ...prev, [activeStep.id]: updated }));
    }
  };

  const handleEvaluatePractice = () => {
    if (!currentDraft.trim()) {
      showToast('Escreva sua prática no campo antes de analisar.', 'info');
      return;
    }
    const result = evaluateTrailPractice(activeStep, currentDraft);
    setEvaluationsByStep((prev) => ({ ...prev, [activeStep.id]: result }));

    if (result.passed && !stepDone) {
      const next = markStepCompleted(uid, trail.id, activeStep.id);
      onProgressChange(next);
      if (uid && !(import.meta.env.DEV && isDevStudentPreview())) {
        void pushTrailsProgress(uid, next);
      }
      showToast('Etapa concluída! Seu progresso foi salvo.', 'success');
    }
  };

  const handleToggleComplete = () => {
    const { state: next, completed } = toggleStepCompleted(uid, trail.id, activeStep.id);
    onProgressChange(next);
    if (uid && !(import.meta.env.DEV && isDevStudentPreview())) {
      void pushTrailsProgress(uid, next);
    }
    showToast(
      completed ? 'Etapa marcada como concluída.' : 'Conclusão da etapa desmarcada.',
      completed ? 'success' : 'info'
    );
  };

  const applyUrl = `/student/new-essay?trail=${encodeURIComponent(trail.id)}&focus=${encodeURIComponent(trail.competency)}`;
  const checkpointUrl = `${applyUrl}&checkpoint=professor`;

  const enrichment = TRAIL_ENRICHMENTS[trail.competency];
  const stepVisual = enrichment?.stepVisuals[activeStep.id];

  return (
    <div>
      <PageHeader
        title={trail.title}
        subtitle={`${stats.completedCount} de ${stats.totalCount} etapas concluídas`}
        backTo="/student/trilhas"
        backLabel="Voltar para Trilhas de prática"
        sticky={false}
      >
        <div className="space-y-3">
          <div className="h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1d4ed8] transition-[width] duration-300"
              style={{ width: `${stats.percent}%` }}
            />
          </div>

          <div
            role="tablist"
            aria-label="Etapas da trilha"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
          >
            {trail.steps.map((step, index) => {
              const selected = step.id === activeStep.id;
              const done = isStepCompleted(progress, trail.id, step.id);
              const isLocked = !canAccessAllSteps && index > 0;
              return (
                <button
                  key={step.id}
                  ref={(el) => {
                    stepTabRefs.current[step.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectStep(step.id)}
                  className={`flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl border text-[13px] text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    selected
                      ? 'bg-[#eff6ff] border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                      : isLocked
                      ? 'bg-slate-50 border-slate-200/80 text-slate-500 hover:bg-slate-100 font-medium'
                      : 'bg-white border-slate-200/90 text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  {done && !isLocked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <span
                      className={`w-5 h-5 rounded-full text-[12px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0 ${
                        selected ? 'bg-[#1d4ed8] text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {step.order}
                    </span>
                  )}
                  <span className="leading-snug">{step.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </PageHeader>

      <PageContainer className="space-y-6 max-w-4xl">
        {/* Cabeçalho da etapa ativa */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-[#1d4ed8] tabular-nums">
              Etapa {activeStep.order} de {trail.steps.length} · Leitura de {activeStep.readingMinutes}{' '}
              min
              {isActiveStepLocked ? ' · Exclusiva dos planos pagos' : ''}
            </p>
            <h2 className="font-serif text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.02em] text-slate-900 mt-1">
              {activeStep.title}
            </h2>
          </div>
          {stepDone && !isActiveStepLocked && (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Etapa concluída
            </span>
          )}
        </div>

        {isActiveStepLocked ? (
          <Card padding="lg" className="border-blue-200/90 bg-gradient-to-b from-[#eff6ff]/70 to-white space-y-6">
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 rounded-2xl bg-[#1d4ed8]/10 text-[#1d4ed8] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-2 max-w-[60ch]">
                <h3 className="font-serif text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-slate-900">
                  Desbloqueie as próximas etapas desta trilha
                </h3>
                <p className="text-[15px] text-slate-700 leading-relaxed">
                  A 1ª etapa é grátis para você testar o método. A partir da etapa 2, você continua
                  com exercícios guiados, comparação entre acertos e erros comuns e feedback imediato
                  no navegador — sem descontar créditos de correção.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200/90 p-4 sm:p-5 space-y-3">
              <p className="text-[13px] font-semibold text-slate-800">
                O que você libera em {trail.shortTitle} (e em todas as outras trilhas):
              </p>
              <ul className="space-y-2 text-[14px] text-slate-700">
                {trail.steps.slice(1).map((step) => (
                  <li key={step.id} className="flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-slate-900">
                        Etapa {step.order}:
                      </strong>{' '}
                      {step.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                to="/planos"
                onClick={() =>
                  track('checkout_open', { source: 'trails_paywall', trailId: trail.id })
                }
                className={buttonStyles({ variant: 'primary', size: 'lg' })}
              >
                Desbloquear todas as trilhas
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => selectStep(trail.steps[0].id)}
                className={buttonStyles({ variant: 'secondary', size: 'lg' })}
              >
                Voltar à etapa 1 grátis
              </button>
            </div>

            <p className="text-[13px] text-slate-600">
              A partir de R$ 24,90 (plano Prática · 30 dias) — libera as{' '}
              {trail.steps.length - 1} etapas restantes desta trilha e todas as 5 trilhas C1–C5.
            </p>
          </Card>
        ) : (
        <>
        {/* 3 fases curtas e focadas: Entender -> Praticar -> Aplicar */}
        <div
          role="tablist"
          aria-label="Fases da etapa"
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 p-1"
        >
          {(
            [
              { key: 'entender', label: '1. Entender' },
              { key: 'praticar', label: '2. Praticar' },
              { key: 'aplicar', label: '3. Aplicar' },
            ] as const
          ).map((phase) => {
            const active = stepPhase === phase.key;
            return (
              <button
                key={phase.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStepPhase(phase.key);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[44px] rounded-lg px-2 py-2 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  active
                    ? 'bg-white text-[#1d4ed8] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {phase.label}
              </button>
            );
          })}
        </div>

        {/* BLOCO 1: ENTENDER */}
        {stepPhase === 'entender' && (
        <Card as="section" padding="lg" className="space-y-6" aria-labelledby="block-understand">
          <div className="space-y-3 max-w-[65ch]">
            <h3 id="block-understand" className="font-serif text-xl font-semibold text-slate-900">
              {activeStep.understand.conceptTitle}
            </h3>
            <p className="text-[15px] text-slate-700 leading-relaxed">
              {activeStep.understand.concept}
            </p>
          </div>

          <ul className="space-y-2 max-w-[65ch]">
            {activeStep.understand.keyPoints.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[15px] text-slate-700 leading-relaxed"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#1d4ed8] mt-2.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          {stepVisual && (
            <TrailVisualStage competency={trail.competency} meta={stepVisual} />
          )}

          {enrichment && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[13px] font-semibold text-slate-900">
                  Escada oficial INEP: 120 → 160 → 200
                </p>
                <span className="text-xs text-slate-500">{enrichment.sourceLabel}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 border-t border-b border-slate-200/80">
                {enrichment.rubricLadder.map((lvl) => (
                  <div key={lvl.score} className="py-3 md:px-4 first:md:pl-0 last:md:pr-0 space-y-1">
                    <p className="text-[13px] font-semibold text-slate-900 tabular-nums">
                      {lvl.score} pts · {lvl.label}
                    </p>
                    <p className="text-[13px] text-slate-600 leading-relaxed">{lvl.criteria}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/90 p-4 space-y-2">
              <p className="text-[13px] font-semibold text-emerald-800">
                {activeStep.understand.goodExample.label}
              </p>
              <p className="text-[14px] text-slate-900 leading-relaxed font-serif">
                “{activeStep.understand.goodExample.text}”
              </p>
              <p className="text-[13px] text-emerald-900/90 leading-relaxed pt-1 border-t border-emerald-200/70">
                {activeStep.understand.goodExample.whyItWorks}
              </p>
            </div>

            <div className="rounded-xl bg-rose-50/60 border border-rose-200/90 p-4 space-y-2">
              <p className="text-[13px] font-semibold text-rose-800">
                {activeStep.understand.commonMistake.label}
              </p>
              <p className="text-[14px] text-slate-900 leading-relaxed font-serif">
                “{activeStep.understand.commonMistake.text}”
              </p>
              <p className="text-[13px] text-rose-900/90 leading-relaxed pt-1 border-t border-rose-200/70">
                {activeStep.understand.commonMistake.whyItLosesPoints}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="min-h-[48px]"
              iconRight={<ArrowRight className="w-4 h-4" />}
              onClick={() => {
                setStepPhase('praticar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Ir para o exercício
            </Button>
          </div>
        </Card>
        )}

        {/* BLOCO 2: PRATICAR */}
        {stepPhase === 'praticar' && (
        <Card as="section" padding="lg" className="space-y-5" aria-labelledby="block-practice">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <PenLine className="w-5 h-5 text-[#1d4ed8] shrink-0" aria-hidden="true" />
              <h3 id="block-practice" className="text-base font-semibold text-slate-900">
                2. Praticar
              </h3>
            </div>
            <span className="text-[13px] font-medium text-slate-600">
              Feedback imediato no navegador · sem gastar crédito
            </span>
          </div>

          <div className="space-y-3 max-w-[65ch]">
            <p className="text-[15px] font-medium text-slate-900 leading-relaxed">
              {activeStep.practice.prompt}
            </p>
            {activeStep.practice.context && (
              <div className="rounded-xl bg-[#f1f4f9] border border-slate-200/90 p-4 text-[14px] text-slate-800 leading-relaxed">
                {activeStep.practice.context}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[13px] text-slate-600">
              <label htmlFor={`practice-${activeStep.id}`} className="font-medium text-slate-700">
                Sua resposta prática
              </label>
              <span className="tabular-nums">
                {liveWordCount} {liveWordCount === 1 ? 'palavra' : 'palavras'} (mín.{' '}
                {activeStep.practice.minWords})
              </span>
            </div>
            <textarea
              id={`practice-${activeStep.id}`}
              rows={5}
              value={currentDraft}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder={activeStep.practice.placeholder}
              className={`${textareaClassName} font-serif text-[15px] leading-relaxed`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="primary"
              iconLeft={<Sparkles className="w-4 h-4" />}
              onClick={handleEvaluatePractice}
            >
              Analisar minha prática
            </Button>

            <button
              type="button"
              onClick={handleToggleComplete}
              className="text-[13px] font-semibold text-slate-700 hover:text-[#1d4ed8] underline-offset-4 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] rounded-md px-1 py-1"
            >
              {stepDone ? 'Desmarcar etapa concluída' : 'Marcar etapa como concluída'}
            </button>
          </div>

          {/* Resultado da análise imediata */}
          {currentEvaluation && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border p-4 sm:p-5 space-y-4 ${
                currentEvaluation.passed
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-amber-50/60 border-amber-200'
              }`}
            >
              <p
                className={`text-[15px] font-semibold ${
                  currentEvaluation.passed ? 'text-emerald-900' : 'text-amber-900'
                }`}
              >
                {currentEvaluation.summary}
              </p>

              <ul className="space-y-2.5">
                {currentEvaluation.checks.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-[14px]">
                    {item.ok ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-0.5">
                      <span className={item.ok ? 'text-slate-900 font-medium' : 'text-slate-900 font-semibold'}>
                        {item.label}
                      </span>
                      {!item.ok && item.hint && (
                        <p className="text-[13px] text-slate-700 leading-relaxed">{item.hint}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {currentEvaluation.pocketAlerts.length > 0 && (
                <div className="rounded-xl bg-white border border-rose-200 p-4 space-y-2.5">
                  <p className="text-[13px] font-semibold text-rose-800">
                    Alerta de citação decorada
                  </p>
                  <ul className="space-y-2">
                    {currentEvaluation.pocketAlerts.map((alert) => (
                      <li key={alert.id} className="text-[13px] text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">{alert.label}</strong> (trecho:{' '}
                        <span className="italic">“{alert.matchedText}”</span>): {alert.tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Button
              type="button"
              variant="secondary"
              className="min-h-[44px]"
              iconLeft={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                setStepPhase('entender');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Rever conceito
            </Button>
            <Button
              type="button"
              variant="primary"
              className="min-h-[44px] sm:ml-auto"
              iconRight={<ArrowRight className="w-4 h-4" />}
              onClick={() => {
                setStepPhase('aplicar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Continuar para aplicar
            </Button>
          </div>
        </Card>
        )}

        {/* BLOCO 3: APLICAR */}
        {stepPhase === 'aplicar' && (
        <Card as="section" padding="lg" className="space-y-5" aria-labelledby="block-apply">
          {stepDone && (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50/70 border border-emerald-200/90 px-4 py-3">
              <Mascot size="sm" mood="celebrate" />
              <p className="text-[14px] font-semibold text-emerald-900">
                Etapa concluída! Agora leve essa técnica para uma redação real.
              </p>
            </div>
          )}
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/80">
            <Compass className="w-5 h-5 text-[#1d4ed8] shrink-0" aria-hidden="true" />
            <h3 id="block-apply" className="text-base font-semibold text-slate-900">
              3. Aplicar na redação
            </h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-[15px] text-slate-700 leading-relaxed max-w-[65ch]">
              {activeStep.apply.focusHint}
            </p>
            <Link
              to={applyUrl}
              className={buttonStyles({ variant: 'primary', className: 'shrink-0' })}
            >
              {activeStep.apply.ctaLabel}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Checkpoint do Professor na última etapa */}
          {isLastStep && (
            <div className="rounded-xl bg-[#eff6ff] border border-blue-200/90 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#1d4ed8]">
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h4 className="text-[15px] font-semibold">Checkpoint do Professor</h4>
              </div>
              <p className="text-[14px] text-slate-800 leading-relaxed max-w-[65ch]">
                {trail.checkpointPrompt}
              </p>
              <div className="pt-1">
                {humanCreditsRemaining > 0 ? (
                  <Link
                    to={checkpointUrl}
                    className={buttonStyles({ variant: 'primary', size: 'sm' })}
                  >
                    Enviar versão final para o Prof. Diego ({humanCreditsRemaining}{' '}
                    {humanCreditsRemaining === 1 ? 'crédito disponível' : 'créditos disponíveis'})
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/planos"
                      className={buttonStyles({ variant: 'primary', size: 'sm' })}
                    >
                      Ver planos com áudio de 90s do Prof. Diego
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <span className="text-[13px] text-slate-600">
                      Você está sem créditos de correção humana no momento.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
        )}
        </>
        )}

        {/* Navegação entre etapas */}
        <nav
          aria-label="Navegação entre etapas"
          className="flex items-center justify-between gap-3 pt-2"
        >
          {activeStepIndex > 0 ? (
            <Button
              type="button"
              variant="secondary"
              iconLeft={<ArrowLeft className="w-4 h-4" />}
              onClick={() => selectStep(trail.steps[activeStepIndex - 1].id)}
            >
              Etapa anterior
            </Button>
          ) : (
            <Link to="/student/trilhas" className={buttonStyles({ variant: 'secondary' })}>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Todas as trilhas
            </Link>
          )}

          {!isLastStep ? (
            <Button
              type="button"
              variant={canAccessAllSteps ? 'primary' : 'secondary'}
              iconLeft={!canAccessAllSteps ? <Lock className="w-4 h-4" /> : undefined}
              iconRight={<ArrowRight className="w-4 h-4" />}
              onClick={() => selectStep(trail.steps[activeStepIndex + 1].id)}
            >
              {canAccessAllSteps ? 'Próxima etapa' : `Etapa ${activeStepIndex + 2}`}
            </Button>
          ) : (
            <Link to="/student/trilhas" className={buttonStyles({ variant: 'secondary' })}>
              Voltar para trilhas
            </Link>
          )}
        </nav>
      </PageContainer>
    </div>
  );
}

export default function Trails() {
  const { trailId } = useParams();
  const { userProfile } = useAuth();
  const uid = userProfile?.uid;
  const studentBilling = resolveClientBilling(userProfile?.billing);
  const canAccessAllSteps = hasFullTrailsAccess(studentBilling, userProfile?.role);

  const [progress, setProgress] = useState<TrailsProgressState>(() => loadTrailsProgress(uid));

  useEffect(() => {
    let active = true;
    setProgress(loadTrailsProgress(uid));
    if (uid && !(import.meta.env.DEV && isDevStudentPreview())) {
      void syncLearningState(uid).then((synced) => {
        if (active && synced) {
          setProgress(synced.trails);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [uid]);

  if (!trailId) {
    return (
      <TrailsIndexView
        progress={progress}
        uid={uid}
        canAccessAllSteps={canAccessAllSteps}
      />
    );
  }

  const trail = getTrailById(trailId);
  if (!trail) {
    return (
      <PageContainer>
        <EmptyState
          icon={<Compass className="w-6 h-6" />}
          title="Trilha não encontrada"
          description="Escolha uma das trilhas disponíveis para praticar passo a passo."
          action={
            <Link to="/student/trilhas" className={buttonStyles({ variant: 'primary' })}>
              Ver trilhas de prática
            </Link>
          }
        />
      </PageContainer>
    );
  }

  return (
    <TrailDetailView
      trail={trail}
      progress={progress}
      uid={uid}
      humanCreditsRemaining={studentBilling.humanCreditsRemaining}
      canAccessAllSteps={canAccessAllSteps}
      onProgressChange={setProgress}
    />
  );
}
