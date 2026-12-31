import React, { useEffect, useState, useId, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  FileText,
  ListChecks,
  Loader2,
  MessageCircle,
  X,
  Send as SendIcon,
  Target,
  Sparkles,
  RefreshCw,
  Share2,
  ArrowRight,
  TrendingUp,
  Compass,
  Users,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { generateRewritePlan, createTutorChat } from '../../services/ai';
import { ApiQuotaError, resolveClientBilling } from '../../services/billing';
import { shareOrDownloadScoreCard } from '../../lib/shareCard';
import { track } from '../../lib/analytics';
import { diagnoseCompetencies } from '../../lib/trails/diagnosis';
import { getTrailById } from '../../lib/trails/data';
import { useAuth } from '../../AuthContext';
import { useToast } from '../../components/Toast';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { EssayMirror } from '../../components/EssayMirror';
import { HighlightedText } from '../../components/HighlightedText';
import { UpgradeModal } from '../../components/UpgradeModal';
import { separarParagrafosTexto } from '../../lib/enem/antiHallucinationValidator';
import { humanizePedagogicalText, isLegacyEngineFeedback } from '../../lib/text/pedagogicalFeedback';
import type { Correction, Essay, Scores } from '../../types';
import { ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { buttonStyles, essayReadingClassName, inputClassName } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { Mascot } from '../../components/ui/Mascot';
import {
  DEV_PREVIEW_AUDIO_FEEDBACK,
  DEV_PREVIEW_CORRECTION,
  DEV_PREVIEW_ESSAYS,
  DEV_PREVIEW_THEMES,
  isDevStudentPreview,
} from '../../lib/devPreview';
import { AnnotatedEssayText } from '../../components/ui/AnnotatedEssayText';
import { AudioFeedbackPlayer } from '../../components/AudioFeedbackPlayer';

const COMPETENCY_DETAILS: Record<
  number,
  { title: string; subtitle: string; description: string; tips: string[] }
> = {
  1: {
    title: 'Competência 1',
    subtitle: 'Norma Culta',
    description:
      'Avalia o domínio da escrita formal da Língua Portuguesa (gramática, ortografia, acentuação, regência, crase e pontuação) e a construção sintática dos períodos.',
    tips: [
      'Evite períodos truncados ou justapostos sem conectivo ou pontuação adequada.',
      'Revise concordância verbal/nominal e colocação pronominal (próclise após conjunções).',
      'Mantenha registro formal e evite maiúsculas indevidas no meio da frase.',
    ],
  },
  2: {
    title: 'Competência 2',
    subtitle: 'Tema & Repertório',
    description:
      'Avalia a compreensão da proposta temática, o atendimento ao texto dissertativo-argumentativo em 3 partes e o uso legitimado, pertinente e produtivo de repertório sociocultural.',
    tips: [
      'Evite citações decoradas ("repertório de bolso"): articule o repertório diretamente ao seu argumento.',
      'Não copie os textos motivadores (cópia >= 25% trava a nota na C2; >= 70% anula).',
      'Garanta introdução, desenvolvimento e conclusão bem estruturados (sem monobloco).',
    ],
  },
  3: {
    title: 'Competência 3',
    subtitle: 'Argumentação',
    description:
      'Avalia a capacidade de selecionar, relacionar, organizar e interpretar informações, fatos, opiniões e argumentos em defesa de um ponto de vista.',
    tips: [
      'Apresente tese clara na introdução e desdobre seus eixos nos parágrafos D1 e D2.',
      'Evite contradições graves entre o diagnóstico do texto e a conclusão.',
      'Não deixe argumentos apenas citados: interprete causas e consequências.',
    ],
  },
  4: {
    title: 'Competência 4',
    subtitle: 'Coesão',
    description:
      'Avalia os mecanismos linguísticos de articulação intra e interparágrafos e a ausência de repetições viciosas ou inadequações no uso de conectivos.',
    tips: [
      'Inicie pelo menos dois parágrafos (D1, D2 e/ou conclusão) com conectivos interparágrafos.',
      'Articule todas as frases dentro dos parágrafos com operadores semânticos variados.',
      'Substitua palavras repetidas por sinônimos e pronomes referenciais.',
    ],
  },
  5: {
    title: 'Competência 5',
    subtitle: 'Intervenção',
    description:
      'Avalia a elaboração de proposta de intervenção para o problema abordado, respeitando os direitos humanos e contendo Agente, Ação, Meio/Modo, Efeito e Detalhamento.',
    tips: [
      'Inclua explicitamente os 5 elementos válidos (nunca use agente nulo como "nós" ou "a gente").',
      'Detalhe o agente, a ação, o meio/modo ou o efeito com informação adicional concreta.',
      'Garanta que a proposta não seja condicional ("se o governo fizesse...") e respeite os direitos humanos.',
    ],
  },
};

export default function ViewEssay() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showToast } = useToast();
  const modalTitleId = useId();
  const chatTitleId = useId();
  const textTabsId = useId();
  const annotationCommentRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const compModalRef = useRef<HTMLDivElement | null>(null);
  const chatDialogRef = useRef<HTMLDivElement | null>(null);

  const [essay, setEssay] = useState<Essay | null>(null);
  const [originalEssay, setOriginalEssay] = useState<Essay | null>(null);
  const [correction, setCorrection] = useState<Partial<Correction> | null>(null);
  const [loading, setLoading] = useState(true);

  const [rewritePlan, setRewritePlan] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [themePrompt, setThemePrompt] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [selectedComp, setSelectedComp] = useState<number | null>(null);
  const [textTab, setTextTab] = useState<'destaques' | 'paragrafos'>('destaques');
  const [mobileTab, setMobileTab] = useState<'resumo' | 'texto' | 'reescrita' | 'tutor'>('resumo');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [sharingCard, setSharingCard] = useState(false);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatSession, setChatSession] = useState<ReturnType<typeof createTutorChat> | null>(null);

  useEffect(() => {
    if (!id) return;
    try {
      const cachedPlan = localStorage.getItem(`enem_rewrite_plan_${id}`);
      if (cachedPlan) setRewritePlan(cachedPlan);
    } catch {
      // Ignore storage error
    }
  }, [id]);

  useDialogFocusTrap({
    isOpen: selectedComp !== null,
    containerRef: compModalRef,
    onClose: () => setSelectedComp(null),
  });

  useDialogFocusTrap({
    isOpen: isChatOpen,
    containerRef: chatDialogRef,
    onClose: () => setIsChatOpen(false),
  });

  useEffect(() => {
    const fetchEssayAndCorrection = async () => {
      if (!id || !userProfile?.uid) return;
      if (import.meta.env.DEV && isDevStudentPreview()) {
        const found =
          DEV_PREVIEW_ESSAYS.find((e) => e.id === id) || DEV_PREVIEW_ESSAYS[0] || null;
        setEssay(found);
        if (found?.rewriteOf) {
          setOriginalEssay(DEV_PREVIEW_ESSAYS.find((e) => e.id === found.rewriteOf) || null);
        } else {
          setOriginalEssay(null);
        }
        if (found?.themeId) {
          const th = DEV_PREVIEW_THEMES.find((t) => t.id === found.themeId);
          setThemePrompt(th?.prompt || found.themeTitle);
        }
        if (found?.status === 'graded') {
          if (found.id === DEV_PREVIEW_CORRECTION.essayId) {
            setCorrection(DEV_PREVIEW_CORRECTION);
          } else if (found.scores) {
            setCorrection({
              essayId: found.id,
              correctorName: found.correctorName || 'Equipe Disserte',
              gradedBy: found.gradedBy || 'ai',
              scores: found.scores,
              totalScore: found.totalScore ?? 0,
              feedback: found.feedback || '',
              annotations: found.annotations || [],
              gradingResult: found.gradingResult || found.aiAnalysis?.gradingResult,
            });
          }
        }
        setLoading(false);
        return;
      }
      try {
        const essayDoc = await getDoc(doc(db, 'essays', id));
        if (!essayDoc.exists()) {
          setLoading(false);
          return;
        }
        const essayData = { id: essayDoc.id, ...(essayDoc.data() as Omit<Essay, 'id'>) };
        setEssay(essayData);
        if (essayData.rewritePlan) {
          setRewritePlan(essayData.rewritePlan);
        }

        if (essayData.rewriteOf) {
          try {
            const origSnap = await getDoc(doc(db, 'essays', essayData.rewriteOf));
            if (origSnap.exists()) {
              setOriginalEssay({ id: origSnap.id, ...(origSnap.data() as Omit<Essay, 'id'>) });
            }
          } catch {
            // Ignora falha silenciosamente se versão anterior estiver indisponível
          }
        } else {
          setOriginalEssay(null);
        }

        if (essayData.themeId) {
          const themeDoc = await getDoc(doc(db, 'themes', essayData.themeId));
          if (themeDoc.exists()) {
            setThemePrompt((themeDoc.data() as { prompt?: string }).prompt || essayData.themeTitle);
          } else {
            setThemePrompt(essayData.themeTitle);
          }
        } else {
          setThemePrompt(essayData.themeTitle);
        }

        if (essayData.status === 'graded') {
          if (essayData.gradedBy === 'ai' && essayData.scores) {
            setCorrection({
              essayId: essayData.id,
              correctorName: essayData.correctorName || 'Equipe Disserte',
              gradedBy: 'ai',
              scores: essayData.scores,
              totalScore: essayData.totalScore ?? 0,
              feedback: essayData.feedback || '',
              annotations: essayData.annotations || [],
              gradingResult: essayData.gradingResult || essayData.aiAnalysis?.gradingResult,
            });
          } else {
            let foundDirect = false;
            try {
              const directCorr = await getDoc(doc(db, 'corrections', id));
              if (directCorr.exists()) {
                setCorrection({ id: directCorr.id, ...(directCorr.data() as Omit<Correction, 'id'>) });
                foundDirect = true;
              }
            } catch {
              // Fallback silencioso para dados embutidos na redação ou query
            }

            if (!foundDirect) {
              if (essayData.scores) {
                setCorrection({
                  essayId: essayData.id,
                  correctorName: essayData.correctorName || 'Equipe Disserte',
                  gradedBy: essayData.gradedBy || 'ai',
                  scores: essayData.scores,
                  totalScore: essayData.totalScore ?? 0,
                  feedback: essayData.feedback || '',
                  annotations: essayData.annotations || [],
                  gradingResult: essayData.gradingResult || essayData.aiAnalysis?.gradingResult,
                });
              } else {
                try {
                  const q = query(
                    collection(db, 'corrections'),
                    where('essayId', '==', id),
                    where('studentId', '==', userProfile.uid)
                  );
                  const corrSnap = await getDocs(q);
                  if (!corrSnap.empty) {
                    setCorrection({
                      id: corrSnap.docs[0].id,
                      ...(corrSnap.docs[0].data() as Omit<Correction, 'id'>),
                    });
                  }
                } catch {
                  // Fallback silencioso
                }
              }
            }
          }
        }
      } catch (error) {
        console.error('Error fetching essay:', error);
        showToast('Erro ao carregar os dados da redação.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchEssayAndCorrection();
  }, [id, userProfile?.uid, showToast]);

  const effectiveGradingResult =
    correction?.gradingResult || essay?.gradingResult || essay?.aiAnalysis?.gradingResult;
  const effectiveScores: Scores | undefined = correction?.scores || essay?.scores;
  const rawFeedback = correction?.feedback ?? essay?.feedback ?? '';
  const isInstantAI = essay?.gradedBy === 'ai' || essay?.gradingMode === 'ai_instant';
  const effectiveFeedback =
    isInstantAI || isLegacyEngineFeedback(rawFeedback)
      ? humanizePedagogicalText(rawFeedback)
      : rawFeedback;

  const handleGenerateRewritePlan = async () => {
    if (!essay || !effectiveScores) return;
    setGeneratingPlan(true);
    try {
      const travas = effectiveGradingResult
        ? [
            ...effectiveGradingResult.c1.travas_acionadas,
            ...effectiveGradingResult.c2.travas_acionadas,
            ...effectiveGradingResult.c3.travas_acionadas,
            ...effectiveGradingResult.c4.travas_acionadas,
            ...effectiveGradingResult.c5.travas_acionadas,
          ]
        : [];

      const plan = await generateRewritePlan(
        essay.text,
        themePrompt || essay.themeTitle,
        effectiveFeedback,
        effectiveScores,
        travas,
        essay.id
      );
      const finalPlan = plan || 'Não foi possível gerar o plano.';
      setRewritePlan(finalPlan);
      try {
        localStorage.setItem(`enem_rewrite_plan_${essay.id}`, finalPlan);
      } catch {
        // Ignore storage error
      }
    } catch (error) {
      console.error('Failed to generate rewrite plan:', error);
      if (error instanceof ApiQuotaError) {
        setUpgradeOpen(true);
      }
      showToast(
        error instanceof Error ? error.message : 'Erro ao gerar plano de reescrita.',
        'error'
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleJumpToRewritePlan = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('reescrita');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document
      .getElementById('rewrite-plan-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const ensureChatSession = () => {
    if (!essay || !effectiveScores) return false;
    if (!chatSession) {
      const session = createTutorChat(
        essay.text,
        themePrompt || essay.themeTitle,
        effectiveFeedback,
        effectiveScores
      );
      setChatSession(session);
      setChatMessages([
        {
          role: 'model',
          text: 'Olá! Sou seu tutor de redação ENEM. Vi sua correção e posso tirar dúvidas sobre cada competência ou ajudar a planejar sua reescrita!',
        },
      ]);
    }
    return true;
  };

  const handleOpenChat = () => {
    if (!ensureChatSession()) {
      showToast('Aguarde o carregamento da correção para abrir o Tutor IA.', 'info');
      return;
    }
    setIsChatOpen(true);
  };

  const sendChatPrompt = async (rawMessage: string) => {
    const userMsg = rawMessage.trim();
    if (!userMsg || !chatSession) return;

    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setIsChatLoading(true);

    try {
      const response = await chatSession.sendMessage({ message: userMsg });
      setChatMessages((prev) => [...prev, { role: 'model', text: response.text }]);
    } catch (error) {
      console.error('Chat error:', error);
      if (error instanceof ApiQuotaError) {
        setUpgradeOpen(true);
      }
      setChatMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text:
            error instanceof Error
              ? error.message
              : 'Desculpe, tive um problema ao processar sua mensagem. Tente novamente.',
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendChatPrompt(chatInput);
  };

  const handleShareScoreCard = async () => {
    if (!essay || !effectiveScores) return;
    setSharingCard(true);
    try {
      const total =
        correction?.totalScore ??
        essay.totalScore ??
        effectiveScores.c1 +
          effectiveScores.c2 +
          effectiveScores.c3 +
          effectiveScores.c4 +
          effectiveScores.c5;
      const mode = await shareOrDownloadScoreCard({
        themeTitle: essay.themeTitle || 'Redação ENEM',
        totalScore: total,
        scores: effectiveScores,
        isHumanGraded: !isInstantAI,
        graderName: correction?.correctorName || 'Prof. Diego Lindolfo',
      });
      track('share_card', { score: total, mode });
      showToast(
        mode === 'shared'
          ? 'Card da nota compartilhado!'
          : 'Card da nota salvo em PNG para compartilhar!',
        'success'
      );
    } catch (error) {
      if ((error as { name?: string })?.name !== 'AbortError') {
        showToast('Não foi possível gerar a imagem do cartão.', 'error');
      }
    } finally {
      setSharingCard(false);
    }
  };

  const referralUrl =
    typeof window !== 'undefined' && userProfile?.uid
      ? `${window.location.origin}/login?ref=${encodeURIComponent(userProfile.uid)}`
      : '';

  const handleShareReferral = async () => {
    if (!referralUrl) return;
    const shareText = `Estou treinando redação do ENEM com correção nas 5 competências! Entre pelo meu link e ganhe +1 correção com IA grátis: ${referralUrl}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Convite para treinar redação do ENEM',
          text: shareText,
          url: referralUrl,
        });
        track('referral_shared', { source: 'view_essay', method: 'native_share' });
        showToast('Convite compartilhado!', 'success');
        return;
      }
      await navigator.clipboard.writeText(referralUrl);
      track('referral_shared', { source: 'view_essay', method: 'clipboard' });
      showToast('Link de convite copiado! Envie para seus amigos.', 'success');
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(referralUrl);
        track('referral_shared', { source: 'view_essay', method: 'clipboard' });
        showToast('Link de convite copiado! Envie para seus amigos.', 'success');
      } catch {
        showToast('Não foi possível copiar o link automaticamente.', 'error');
      }
    }
  };

  if (loading) {
    return <LoadingState label="Carregando detalhes da redação..." />;
  }

  if (!essay) {
    return (
      <PageContainer>
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="Redação não encontrada"
          description="Este envio pode ter sido removido ou o link está incorreto."
          action={
            <Link to="/student/essays" className={buttonStyles({ variant: 'primary' })}>
              Voltar para Minhas Redações
            </Link>
          }
        />
      </PageContainer>
    );
  }

  const statusMeta = ESSAY_STATUS_META[essay.status] || ESSAY_STATUS_META.pending;
  const annotations = correction?.annotations || [];
  const hasHumanAnnotations = annotations.length > 0;
  const paragrafos = essay.text
    ? separarParagrafosTexto(essay.text, effectiveGradingResult?.evidencias_auditadas?.eh_monobloco)
    : [];
  const diagnosis =
    essay.status === 'graded' && effectiveScores ? diagnoseCompetencies(effectiveScores) : null;
  const recommendedTrail = diagnosis ? getTrailById(diagnosis.recommendedTrailId) : undefined;

  const handleSelectAnnotationFromText = (annId: string | null) => {
    setSelectedAnnotationId(annId);
    if (annId) {
      annotationCommentRefs.current[annId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  };

  return (
    <div>
      <PageHeader
        title={essay.themeTitle || 'Redação'}
        subtitle={`Enviada em ${formatDatePtBr(essay.submittedAt)}`}
        backTo="/student/essays"
        backLabel="Voltar para Minhas redações"
        actions={
          essay.status === 'graded' && effectiveScores ? (
            <>
              <div className="flex sm:hidden items-center gap-2 w-full">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="flex-1 min-h-[44px]"
                  iconLeft={<RefreshCw className="w-4 h-4" />}
                  onClick={() =>
                    navigate('/student/new-essay', {
                      state: { themeId: essay.themeId, rewriteOf: essay.id },
                    })
                  }
                >
                  Reescrever
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  className="shrink-0 min-h-[44px]"
                  loading={sharingCard}
                  iconLeft={<Share2 className="w-4 h-4" />}
                  onClick={handleShareScoreCard}
                >
                  Compartilhar
                </Button>
              </div>
              <div className="hidden sm:flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  iconLeft={<RefreshCw className="w-4 h-4" />}
                  onClick={() =>
                    navigate('/student/new-essay', {
                      state: { themeId: essay.themeId, rewriteOf: essay.id },
                    })
                  }
                >
                  Reescrever redação
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  iconLeft={<ListChecks className="w-4 h-4" />}
                  onClick={handleJumpToRewritePlan}
                >
                  Ver plano de reescrita
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={sharingCard}
                  iconLeft={<Share2 className="w-4 h-4" />}
                  onClick={handleShareScoreCard}
                >
                  Compartilhar nota
                </Button>
              </div>
            </>
          ) : undefined
        }
      />

      {essay.status === 'graded' && effectiveScores && (
        <div
          role="tablist"
          aria-label="Seções da correção"
          className="lg:hidden sticky top-[53px] z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-2 print:hidden"
        >
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { key: 'resumo', label: 'Resumo' },
                { key: 'texto', label: 'Texto' },
                { key: 'reescrita', label: 'Reescrita' },
                { key: 'tutor', label: 'Tutor IA' },
              ] as const
            ).map((tab) => {
              const active = mobileTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (tab.key === 'tutor') ensureChatSession();
                    setMobileTab(tab.key);
                  }}
                  className={`min-h-[44px] px-1 text-[13px] border-b-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8] ${
                    active
                      ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <PageContainer className="space-y-5 lg:space-y-6 pb-10 lg:pb-28">
        {/* 1. Nota nas 5 competências na matriz INEP primeiro (foco imediato no mobile) */}
        {effectiveGradingResult && (
          <div className={essay.status !== 'graded' || mobileTab === 'resumo' ? 'block' : 'hidden lg:block'}>
            <EssayMirror
              result={effectiveGradingResult}
              essayText={essay.text}
              showTextSection={false}
            />
          </div>
        )}

        {essay.status === 'graded' &&
          effectiveScores &&
          originalEssay &&
          originalEssay.status === 'graded' &&
          (() => {
            const currentTotalScore =
              correction?.totalScore ??
              essay.totalScore ??
              effectiveScores.c1 +
                effectiveScores.c2 +
                effectiveScores.c3 +
                effectiveScores.c4 +
                effectiveScores.c5;
            const prevTotal = originalEssay.totalScore ?? 0;
            const delta = currentTotalScore - prevTotal;
            const deltaLabel =
              delta > 0 ? `+${delta} pts` : delta < 0 ? `${delta} pts` : '0 pts';

            return (
              <Card
                padding="md"
                className={`border-emerald-200/90 bg-emerald-50/35 ${
                  mobileTab === 'resumo' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-3.5">
                    <Mascot size="sm" mood={delta > 0 ? 'celebrate' : 'encourage'} />
                    <div className="space-y-1">
                      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-900">
                        <TrendingUp className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                        Evolução na reescrita
                      </h2>
                      <div className="flex flex-wrap items-center gap-2.5 text-[15px] text-slate-600">
                      <span>
                        1ª versão:{' '}
                        <strong className="font-semibold text-slate-900 tabular-nums">
                          {prevTotal}
                        </strong>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>
                        Atual:{' '}
                        <strong className="font-semibold text-slate-900 tabular-nums">
                          {currentTotalScore}
                        </strong>
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          delta > 0
                            ? 'text-emerald-700'
                            : delta < 0
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        ({deltaLabel})
                      </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="flex flex-wrap items-center divide-x divide-slate-200/80 text-[13px] font-medium tabular-nums">
                      {(['c1', 'c2', 'c3', 'c4', 'c5'] as const).map((key, idx) => {
                        const prevComp = originalEssay.scores?.[key];
                        const currComp = effectiveScores[key];
                        const compDelta =
                          typeof prevComp === 'number' ? currComp - prevComp : null;
                        const compDeltaText =
                          compDelta === null
                            ? `${currComp}`
                            : compDelta > 0
                            ? `+${compDelta}`
                            : `${compDelta}`;

                        return (
                          <span
                            key={key}
                            className={`px-2.5 first:pl-0 ${
                              compDelta !== null && compDelta > 0
                                ? 'text-emerald-700 font-semibold'
                                : compDelta !== null && compDelta < 0
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-600'
                            }`}
                          >
                            C{idx + 1} {compDeltaText}
                          </span>
                        );
                      })}
                    </div>
                    <Link
                      to={`/student/essay/${originalEssay.id}`}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1d4ed8] hover:underline whitespace-nowrap"
                    >
                      Ver 1ª versão →
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })()}

        {/* 1.5 Seu diagnóstico pós-correção */}
        {essay.status === 'graded' && diagnosis && recommendedTrail && (
          <Card
            as="section"
            padding="md"
            className={`border-blue-200/90 bg-[#f8faff]/50 print:hidden ${
              mobileTab === 'resumo' ? 'block' : 'hidden lg:block'
            }`}
            aria-labelledby="post-correction-diagnosis"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 max-w-[65ch]">
                <Mascot size="md" mood="coach" className="w-16 h-16 sm:w-20 sm:h-20" />
                <div className="space-y-1.5 min-w-0">
                  <p className="text-[13px] font-semibold text-[#1d4ed8] flex items-center gap-1.5">
                    <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Seu diagnóstico
                  </p>
                  <h2
                    id="post-correction-diagnosis"
                    className="font-serif text-xl font-semibold tracking-[-0.02em] text-slate-900"
                  >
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
                  Praticar {recommendedTrail.shortTitle}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Card>
        )}

        {/* 2. Parecer + Próximo passo (antes da leitura longa do texto) */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-start ${
            essay.status !== 'graded' || mobileTab === 'resumo' || mobileTab === 'reescrita'
              ? 'grid'
              : 'hidden lg:grid'
          }`}
        >
          <div
            className={`lg:col-span-7 space-y-6 ${
              essay.status !== 'graded' || mobileTab === 'resumo' ? 'block' : 'hidden lg:block'
            }`}
          >
            <Card padding="sm" className="flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-[13px] font-medium text-slate-600 mb-0.5">
                  Status e correção
                </p>
                <p className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      essay.status === 'graded'
                        ? 'bg-emerald-600'
                        : essay.status === 'grading'
                        ? 'bg-sky-600'
                        : 'bg-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                  {statusMeta.label}
                  {essay.status === 'graded' && (
                    <span className="font-normal text-slate-600">
                      · {isInstantAI ? 'Correção com IA (Matriz INEP)' : correction?.correctorName || 'Correção com professor'}
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[13px] font-medium text-slate-600 mb-0.5">
                  Enviada em
                </p>
                <p className="text-[14px] font-semibold text-slate-900 tabular-nums">
                  {formatDatePtBr(essay.submittedAt)}
                </p>
              </div>
            </Card>

            {essay.status === 'graded' &&
              (essay.hasAudioFeedback ||
                correction?.hasAudioFeedback ||
                (import.meta.env.DEV && isDevStudentPreview() && !isInstantAI)) && (
                <AudioFeedbackPlayer
                  essayId={essay.id}
                  correctorName={correction?.correctorName || essay.correctorName}
                  durationSeconds={
                    correction?.audioDurationSeconds ?? essay.audioDurationSeconds
                  }
                  previewAudio={
                    import.meta.env.DEV && isDevStudentPreview() && !isInstantAI
                      ? DEV_PREVIEW_AUDIO_FEEDBACK
                      : undefined
                  }
                />
              )}

            {essay.status === 'graded' && effectiveScores && (!effectiveGradingResult || effectiveFeedback) && (
              <Card padding="none" className="overflow-hidden">
                {!effectiveGradingResult && (
                  <div className="bg-[#1d4ed8] px-5 py-7 text-center text-white">
                    <p className="text-blue-100 text-[13px] font-medium mb-1">
                      Nota final
                    </p>
                    <p className="text-5xl font-bold tracking-tight tabular-nums">
                      {correction?.totalScore ?? essay.totalScore ?? 0}
                      <span className="text-base font-medium text-blue-200 ml-1">/1000</span>
                    </p>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-5">
                  {!effectiveGradingResult && (
                    <div>
                      <p className="text-[13px] font-medium text-slate-600 mb-3">
                        Guia rápido por competência
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((c) => (
                          <button
                            type="button"
                            key={c}
                            onClick={() => setSelectedComp(c)}
                            aria-label={`Ver detalhes da Competência ${c}: ${effectiveScores[`c${c}` as keyof Scores]} pontos`}
                            className="bg-slate-50 rounded-xl p-2 text-center border border-slate-200/80 hover:bg-[#eff6ff] hover:border-blue-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                          >
                            <div className="text-[13px] font-semibold text-slate-600 mb-0.5">C{c}</div>
                            <div className="text-sm font-bold text-slate-900 tabular-nums">
                              {effectiveScores[`c${c}` as keyof Scores]}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {effectiveFeedback && (
                    <div className="space-y-2.5">
                      <h2 className="text-[15px] font-semibold text-slate-900">
                        Parecer final
                      </h2>
                      <p className="text-[15px] text-slate-700 whitespace-pre-wrap leading-relaxed max-w-[65ch]">
                        {effectiveFeedback}
                      </p>
                      {correction?.correctorName && !isInstantAI && (
                        <p className="pt-2 border-t border-slate-200/70 text-[13px] text-slate-600 font-medium">
                          Corrigido por {correction.correctorName}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}
          </div>

          {/* Plano de reescrita e CTA de reescrita em destaque */}
          <div
            className={`lg:col-span-5 space-y-4 print:hidden ${
              essay.status !== 'graded' || mobileTab === 'reescrita' ? 'block' : 'hidden lg:block'
            }`}
          >
            {essay.status === 'graded' ? (
              <>
                <Card
                  id="rewrite-plan-section"
                  padding="none"
                  className="overflow-hidden scroll-mt-24"
                >
                  <div className="px-5 py-4 border-b border-slate-200/80 flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-[#1d4ed8]" aria-hidden="true" />
                    <h2 className="text-[15px] font-semibold text-slate-900">Plano de reescrita</h2>
                  </div>

                  <div className="p-5 sm:p-6">
                    {!rewritePlan && !generatingPlan && (
                      <div className="space-y-4">
                        <p className="text-[15px] text-slate-600 leading-relaxed">
                          Receba um roteiro objetivo com o que ajustar em cada competência para elevar
                          sua nota na próxima versão.
                        </p>
                        <Button
                          variant="secondary"
                          fullWidth
                          className="min-h-[44px]"
                          iconLeft={<Sparkles className="w-4 h-4 text-[#1d4ed8]" />}
                          onClick={handleGenerateRewritePlan}
                        >
                          Gerar plano com IA
                        </Button>
                        <p className="text-center text-xs text-slate-600">
                          Grátis · não desconta créditos de correção.
                        </p>
                      </div>
                    )}
                    {generatingPlan && (
                      <LoadingState
                        label="Montando roteiro personalizado de reescrita..."
                        showMascot={false}
                        className="py-6"
                      />
                    )}
                    {rewritePlan && (
                      <div className="prose prose-sm prose-slate max-w-none text-slate-800">
                        <Markdown>{rewritePlan}</Markdown>
                      </div>
                    )}
                  </div>
                </Card>

                {referralUrl && (
                  <div className="rounded-2xl bg-[#f1f4f9] border border-slate-200/80 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-slate-900">
                      <Users className="w-4 h-4 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                      <h3 className="text-[14px] font-semibold">
                        Convide um amigo e ganhe +1 correção com IA
                      </h3>
                    </div>
                    <p className="text-[13px] text-slate-600 leading-relaxed">
                      Quem entrar pelo seu link recebe +1 correção grátis na chegada e você ganha
                      +1 crédito bônus.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      iconLeft={<Share2 className="w-3.5 h-3.5" />}
                      onClick={handleShareReferral}
                    >
                      Compartilhar link de convite
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <Card padding="md" className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                <Mascot size="md" mood="thinking" className="w-16 h-16 sm:w-20 sm:h-20" />
                <div className="space-y-1.5 min-w-0">
                  <h2 className="text-[15px] font-semibold text-slate-900">Próximo passo</h2>
                  <p className="text-[14px] text-slate-600 leading-relaxed">
                    {statusMeta.description} Assim que a correção for concluída, você poderá gerar o plano de reescrita e enviar uma nova versão.
                  </p>
                </div>
              </Card>
            )}
          </div>
        </div>

        {/* 3. Texto da redação + Comentários laterais estilo Google Docs */}
        <div
          className={
            essay.status !== 'graded' || mobileTab === 'texto' ? 'block' : 'hidden lg:block'
          }
        >
        {hasHumanAnnotations ? (
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Texto com anotações do corretor
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clique em um trecho grifado ou em um comentário lateral para navegar entre eles.
                </p>
              </div>
              <span className="text-[13px] font-medium text-slate-600 tabular-nums">
                {essay.text.length} caracteres
              </span>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <AnnotatedEssayText
                  text={essay.text}
                  annotations={annotations}
                  selectedAnnotationId={selectedAnnotationId}
                  onSelectAnnotation={handleSelectAnnotationFromText}
                />
              </div>

              <aside
                aria-label="Comentários do corretor"
                className="lg:col-span-5 lg:sticky lg:top-24 lg:max-h-[640px] lg:overflow-y-auto space-y-2.5 pr-1 print:hidden"
              >
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
                  <h3 className="text-[13px] font-semibold text-slate-700">
                    Comentários do corretor ({annotations.length})
                  </h3>
                  {selectedAnnotationId && (
                    <button
                      type="button"
                      onClick={() => setSelectedAnnotationId(null)}
                      className="text-xs font-semibold text-[#1d4ed8] hover:underline cursor-pointer"
                    >
                      Limpar seleção
                    </button>
                  )}
                </div>

                {annotations.map((ann, idx) => {
                  const isSelected = selectedAnnotationId === ann.id;
                  return (
                    <button
                      key={ann.id}
                      ref={(el) => {
                        annotationCommentRefs.current[ann.id] = el;
                      }}
                      type="button"
                      onClick={() => setSelectedAnnotationId(isSelected ? null : ann.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-[background-color,border-color,color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50/80 shadow-xs'
                          : 'border-slate-200/80 bg-white hover:bg-slate-50/90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Anotação #{idx + 1}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 italic mb-1 line-clamp-2">
                        “{ann.text}”
                      </p>
                      <p className="text-[14px] text-slate-900 font-medium leading-snug">
                        {ann.comment}
                      </p>
                    </button>
                  );
                })}
              </aside>
            </div>
          </Card>
        ) : effectiveGradingResult ? (
          <Card padding="none" className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 border-b border-slate-200/80">
              <div
                role="tablist"
                aria-label="Modo de visualização do texto"
                className="flex items-center gap-5 text-[13px] print:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  id={`${textTabsId}-tab-destaques`}
                  aria-selected={textTab === 'destaques'}
                  aria-controls={`${textTabsId}-tabpanel`}
                  onClick={() => setTextTab('destaques')}
                  className={`py-3 border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    textTab === 'destaques'
                      ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  Destaques IA
                </button>
                <button
                  type="button"
                  role="tab"
                  id={`${textTabsId}-tab-paragrafos`}
                  aria-selected={textTab === 'paragrafos'}
                  aria-controls={`${textTabsId}-tabpanel`}
                  onClick={() => setTextTab('paragrafos')}
                  className={`py-3 border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    textTab === 'paragrafos'
                      ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  Parágrafos ({paragrafos.length})
                </button>
              </div>
              <span className="text-[13px] font-medium text-slate-600 tabular-nums py-2.5">
                {essay.text.length} caracteres
              </span>
            </div>

            <div
              id={`${textTabsId}-tabpanel`}
              role="tabpanel"
              aria-labelledby={
                textTab === 'destaques'
                  ? `${textTabsId}-tab-destaques`
                  : `${textTabsId}-tab-paragrafos`
              }
              className="p-5 sm:p-6"
            >
              {textTab === 'destaques' ? (
                <HighlightedText text={essay.text} gradingResult={effectiveGradingResult} />
              ) : (
                <div className={`pl-6 space-y-4 ${essayReadingClassName}`}>
                  {paragrafos.map((p, i) => (
                    <p key={i} className="indent-6 relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1 text-xs font-sans font-bold text-slate-500 select-none indent-0 tabular-nums"
                      >
                        {i + 1}
                      </span>
                      {p}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </Card>
        ) : (
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Seu texto</h2>
              <span className="text-[13px] font-medium text-slate-600 tabular-nums">
                {essay.text.length} caracteres
              </span>
            </div>
            <div className="p-5 sm:p-6">
              <div className={essayReadingClassName}>{essay.text}</div>
            </div>
          </Card>
        )}
        </div>

        {/* 4. Mobile inline Tutor IA tab (no floating overlap on phones) */}
        {essay.status === 'graded' && effectiveScores && mobileTab === 'tutor' && (
          <Card
            padding="none"
            className="lg:hidden flex flex-col h-[58dvh] min-h-[340px] max-h-[520px] overflow-hidden print:hidden"
          >
            <div className="bg-[#1d4ed8] px-4 py-3.5 flex items-center gap-2 text-white shrink-0">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-bold text-sm">Tutor IA ENEM</h2>
            </div>

            <div className="flex-1 p-4 overflow-y-auto bg-[#f7f8fa] flex flex-col space-y-3">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                      msg.role === 'user'
                        ? 'bg-[#1d4ed8] text-white rounded-br-xs'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                    }`}
                  >
                    {msg.role === 'model' ? (
                      <div className="prose prose-sm prose-slate max-w-none prose-p:my-1 prose-ul:my-1">
                        <Markdown>{msg.text}</Markdown>
                      </div>
                    ) : (
                      msg.text
                    )}
                  </div>
                </div>
              ))}
              {chatMessages.length <= 1 && !isChatLoading && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    'Por que perdi pontos na C1?',
                    'Como melhorar minha C5?',
                    'Me ajude a planejar a reescrita',
                  ].map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => void sendChatPrompt(promptText)}
                      className="rounded-full border border-blue-200 bg-white px-3.5 py-2 text-[13px] font-medium text-[#1d4ed8] hover:bg-[#eff6ff] transition-colors cursor-pointer min-h-[40px]"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              )}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs px-3.5 py-2.5 shadow-xs flex items-center gap-2 text-[13px] text-slate-600">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1d4ed8]" aria-hidden="true" />
                    <span>Analisando dúvida...</span>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 bg-white border-t border-slate-200 shrink-0">
              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Tire uma dúvida sobre a correção..."
                  aria-label="Mensagem para o Tutor IA"
                  className={`${inputClassName} rounded-full py-2.5 min-h-[44px]`}
                  disabled={isChatLoading}
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isChatLoading}
                  aria-label="Enviar mensagem"
                  className="bg-[#1d4ed8] text-white w-11 h-11 inline-flex items-center justify-center rounded-full hover:bg-[#1e40af] disabled:opacity-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
                >
                  <SendIcon className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </Card>
        )}
      </PageContainer>

      {/* Competency Detail Modal */}
      {selectedComp && effectiveScores && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
        >
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSelectedComp(null)}
          />
          <div
            ref={compModalRef}
            tabIndex={-1}
            className="relative bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col focus:outline-none"
          >
            <div className="bg-[#1d4ed8] p-6 text-white shrink-0">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <h3 id={modalTitleId} className="text-xl font-bold tracking-tight">
                    {COMPETENCY_DETAILS[selectedComp].title}
                  </h3>
                  <p className="text-blue-100 text-sm font-medium mt-0.5">
                    {COMPETENCY_DETAILS[selectedComp].subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedComp(null)}
                  aria-label="Fechar detalhes da competência"
                  className="bg-white/15 p-2 rounded-xl hover:bg-white/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-bold tabular-nums">
                  {effectiveScores[`c${selectedComp}` as keyof Scores]}
                </span>
                <span className="text-blue-100 text-sm font-semibold">/ 200 pontos</span>
              </div>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <div>
                <h4 className="text-[13px] font-semibold text-slate-600 mb-1.5">
                  O que é avaliado
                </h4>
                <p className="text-slate-700 text-[15px] leading-relaxed">
                  {COMPETENCY_DETAILS[selectedComp].description}
                </p>
              </div>

              <div className="bg-[#eff6ff] rounded-xl p-4 border border-blue-200/80">
                <h4 className="text-[13px] font-semibold text-[#1d4ed8] mb-2.5 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  Dicas para melhorar
                </h4>
                <ul className="space-y-2">
                  {COMPETENCY_DETAILS[selectedComp].tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-[14px] text-slate-800">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#1d4ed8] mt-2 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button variant="primary" size="lg" fullWidth onClick={() => setSelectedComp(null)}>
                Entendi
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Chat Button (somente desktop — no mobile vira aba dedicada) */}
      {essay.status === 'graded' && effectiveScores && !isChatOpen && (
        <button
          type="button"
          onClick={handleOpenChat}
          aria-label="Abrir Tutor IA"
          className="hidden lg:flex fixed bottom-6 right-5 bg-[#1d4ed8] text-white p-3.5 rounded-2xl shadow-lg hover:bg-[#1e40af] transition-colors z-[60] items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 print:hidden"
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          <span className="text-[13px] font-semibold">Tutor IA</span>
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div
          ref={chatDialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby={chatTitleId}
          className="fixed bottom-0 right-0 w-full sm:w-96 sm:bottom-6 sm:right-6 bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col z-[60] h-[80vh] sm:h-[520px] overflow-hidden print:hidden focus:outline-none"
        >
          <div className="bg-[#1d4ed8] px-4 py-3.5 flex justify-between items-center text-white">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <h2 id={chatTitleId} className="font-bold text-sm">Tutor IA ENEM</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              aria-label="Fechar Tutor IA"
              className="p-1.5 -mr-1.5 rounded-lg text-blue-100 hover:bg-white/15 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto bg-[#f7f8fa] flex flex-col space-y-3">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    msg.role === 'user'
                      ? 'bg-[#1d4ed8] text-white rounded-br-xs'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                  }`}
                >
                  {msg.role === 'model' ? (
                    <div className="prose prose-sm prose-slate max-w-none prose-p:my-1 prose-ul:my-1">
                      <Markdown>{msg.text}</Markdown>
                    </div>
                  ) : (
                    msg.text
                  )}
                </div>
              </div>
            ))}
            {isChatLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs px-3.5 py-2.5 shadow-xs flex items-center gap-2 text-[13px] text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1d4ed8]" aria-hidden="true" />
                  <span>Analisando dúvida...</span>
                </div>
              </div>
            )}
          </div>

          <div className="p-3 bg-white border-t border-slate-200">
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tire uma dúvida sobre a correção..."
                aria-label="Mensagem para o Tutor IA"
                className={`${inputClassName} rounded-full py-2`}
                disabled={isChatLoading}
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isChatLoading}
                aria-label="Enviar mensagem"
                className="bg-[#1d4ed8] text-white p-2.5 rounded-full hover:bg-[#1e40af] disabled:opacity-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
              >
                <SendIcon className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}

      <UpgradeModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason="daily_limit"
        billing={resolveClientBilling(userProfile?.billing)}
      />
    </div>
  );
}
