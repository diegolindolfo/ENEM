import React, { useEffect, useState, useId } from 'react';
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
  UserCheck,
  RefreshCw,
  Share2,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { generateRewritePlan, createTutorChat } from '../../services/ai';
import { ApiQuotaError, resolveClientBilling } from '../../services/billing';
import { shareOrDownloadScoreCard } from '../../lib/shareCard';
import { useAuth } from '../../AuthContext';
import { useToast } from '../../components/Toast';
import { EssayMirror } from '../../components/EssayMirror';
import { UpgradeModal } from '../../components/UpgradeModal';
import type { Correction, Essay, Scores } from '../../types';
import { ESSAY_STATUS_META, formatDatePtBr } from '../../lib/design/tokens';
import { buttonStyles, inputClassName } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { AnnotatedEssayText } from '../../components/ui/AnnotatedEssayText';

const COMPETENCY_DETAILS: Record<
  number,
  { title: string; subtitle: string; description: string; tips: string[] }
> = {
  1: {
    title: 'Competência 1',
    subtitle: 'Domínio da norma padrão',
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
    subtitle: 'Compreensão do tema e repertório',
    description:
      'Avalia a compreensão da proposta temática, o atendimento ao texto dissertativo-argumentativo em 3 partes e o uso legitimado, pertinente e produtivo de repertório sociocultural.',
    tips: [
      'Evite "repertório de bolso": articule a citação diretamente ao seu argumento.',
      'Não copie os textos motivadores (cópia >= 25% trava a nota na C2; >= 70% anula).',
      'Garanta introdução, desenvolvimento e conclusão bem estruturados (sem monobloco).',
    ],
  },
  3: {
    title: 'Competência 3',
    subtitle: 'Projeto de texto e argumentação',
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
    subtitle: 'Coesão textual',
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
    subtitle: 'Proposta de intervenção',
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

  const [essay, setEssay] = useState<Essay | null>(null);
  const [originalEssay, setOriginalEssay] = useState<Essay | null>(null);
  const [correction, setCorrection] = useState<Partial<Correction> | null>(null);
  const [loading, setLoading] = useState(true);

  const [rewritePlan, setRewritePlan] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [themePrompt, setThemePrompt] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [selectedComp, setSelectedComp] = useState<number | null>(null);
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

  useEffect(() => {
    if (selectedComp === null) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedComp(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [selectedComp]);

  useEffect(() => {
    const fetchEssayAndCorrection = async () => {
      if (!id || !userProfile?.uid) return;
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
          const directCorr = await getDoc(doc(db, 'corrections', id));
          if (directCorr.exists()) {
            setCorrection({ id: directCorr.id, ...(directCorr.data() as Omit<Correction, 'id'>) });
          } else if (essayData.scores) {
            setCorrection({
              essayId: essayData.id,
              correctorName: essayData.correctorName || 'Equipe Enem AI',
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
  const effectiveFeedback = correction?.feedback ?? essay?.feedback ?? '';
  const isInstantAI = essay?.gradedBy === 'ai' || essay?.gradingMode === 'ai_instant';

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

  const handleOpenChat = () => {
    if (!essay || !effectiveScores) {
      showToast('Aguarde o carregamento da correção para abrir o Tutor IA.', 'info');
      return;
    }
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
    setIsChatOpen(true);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !chatSession) return;

    const userMsg = chatInput.trim();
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

  return (
    <div>
      <PageHeader
        title={essay.themeTitle || 'Redação'}
        subtitle={`Enviada em ${formatDatePtBr(essay.submittedAt)}`}
        backTo="/student/essays"
        backLabel="Voltar para Minhas Redações"
        badge={
          essay.status === 'graded' ? (
            <Badge
              tone={isInstantAI ? 'indigo' : 'emerald'}
              size="md"
              icon={isInstantAI ? <Sparkles className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
            >
              {isInstantAI ? 'Treino IA · Matriz INEP' : 'Correção Humana'}
            </Badge>
          ) : (
            <Badge tone={statusMeta.badgeTone} size="md" dot>
              {statusMeta.label}
            </Badge>
          )
        }
        actions={
          essay.status === 'graded' && effectiveScores ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={sharingCard}
              iconLeft={<Share2 className="w-4 h-4" />}
              onClick={handleShareScoreCard}
            >
              Compartilhar Nota
            </Button>
          ) : undefined
        }
      />

      <PageContainer className="space-y-6">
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
                className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 via-white to-sky-50/40"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <TrendingUp className="h-4 w-4 text-emerald-600" />
                        Evolução na Reescrita
                      </span>
                      <Badge
                        tone={delta > 0 ? 'emerald' : delta < 0 ? 'amber' : 'slate'}
                      >
                        {deltaLabel}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                      <span>
                        1ª versão:{' '}
                        <strong className="font-bold text-slate-800 tabular-nums">
                          {prevTotal}
                        </strong>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Atual:{' '}
                        <strong className="font-bold text-emerald-700 tabular-nums">
                          {currentTotalScore}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums ${
                            compDelta !== null && compDelta > 0
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : compDelta !== null && compDelta < 0
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <span>C{idx + 1}:</span>
                          <span>{compDeltaText}</span>
                        </span>
                      );
                    })}
                    <Link
                      to={`/student/essay/${originalEssay.id}`}
                      className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 hover:underline"
                    >
                      Ver 1ª versão
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })()}

        {/* Espelho oficial na matriz INEP quando disponível */}
        {effectiveGradingResult && (
          <EssayMirror
            result={effectiveGradingResult}
            essayText={essay.text}
            showTextSection={!correction?.annotations?.length}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: status + texto anotado */}
          <div className="lg:col-span-7 space-y-6">
            <Card padding="sm" className="flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Status
                </p>
                <Badge tone={statusMeta.badgeTone} size="md" dot>
                  {statusMeta.label}
                </Badge>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Enviada em
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatDatePtBr(essay.submittedAt)}
                </p>
              </div>
            </Card>

            {(!effectiveGradingResult || (correction?.annotations && correction.annotations.length > 0)) && (
              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900">
                    {correction?.annotations?.length ? 'Texto com Anotações do Corretor' : 'Seu Texto'}
                  </h2>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {essay.text.length} caracteres
                  </span>
                </div>
                <div className="p-5 sm:p-6">
                  <AnnotatedEssayText
                    text={essay.text}
                    annotations={correction?.annotations || []}
                    selectedAnnotationId={selectedAnnotationId}
                    onSelectAnnotation={setSelectedAnnotationId}
                  />
                </div>
              </Card>
            )}

            {correction?.annotations && correction.annotations.length > 0 && (
              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h2 className="text-sm font-bold text-slate-900">
                    Comentários do Corretor ({correction.annotations.length})
                  </h2>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {correction.annotations.map((ann) => {
                    const isSelected = selectedAnnotationId === ann.id;
                    return (
                      <button
                        key={ann.id}
                        type="button"
                        onClick={() => setSelectedAnnotationId(isSelected ? null : ann.id)}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          isSelected
                            ? 'bg-amber-50 border-amber-300'
                            : 'bg-slate-50 border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <p className="text-xs text-slate-600 italic mb-1 line-clamp-2">“{ann.text}”</p>
                        <p className="text-sm text-slate-900 font-medium">{ann.comment}</p>
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>

          {/* Coluna direita: Parecer / Resumo + Plano de Reescrita + Reescrever */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24 print:hidden">
            {essay.status === 'graded' && effectiveScores && (!effectiveGradingResult || effectiveFeedback) && (
              <Card padding="none" className="overflow-hidden">
                {!effectiveGradingResult && (
                  <div className="bg-indigo-600 px-5 py-7 text-center text-white">
                    <p className="text-indigo-100 text-xs font-semibold uppercase tracking-wider mb-1">
                      Nota Final
                    </p>
                    <p className="text-5xl font-black tracking-tight tabular-nums">
                      {correction?.totalScore ?? essay.totalScore ?? 0}
                      <span className="text-base font-semibold text-indigo-200 ml-1">/1000</span>
                    </p>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-5">
                  {!effectiveGradingResult && (
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                        Guia rápido por competência
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((c) => (
                          <button
                            type="button"
                            key={c}
                            onClick={() => setSelectedComp(c)}
                            aria-label={`Ver detalhes da Competência ${c}: ${effectiveScores[`c${c}` as keyof Scores]} pontos`}
                            className="bg-slate-50 rounded-xl p-2 text-center border border-slate-200/80 hover:bg-indigo-50 hover:border-indigo-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            <div className="text-xs font-bold text-slate-500 mb-0.5">C{c}</div>
                            <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                              {effectiveScores[`c${c}` as keyof Scores]}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {effectiveFeedback && (
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                        Parecer Final
                      </h2>
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {effectiveFeedback}
                      </div>
                      {correction?.correctorName && !isInstantAI && (
                        <p className="mt-2.5 text-xs text-slate-500 text-right font-medium">
                          Corrigido por: {correction.correctorName}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}

            {essay.status === 'graded' && (
              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-slate-900">Plano de Reescrita</h2>
                </div>

                <div className="p-5 sm:p-6">
                  {!rewritePlan && !generatingPlan && (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Receba um roteiro objetivo com o que ajustar em cada competência para elevar
                        sua nota na próxima versão.
                      </p>
                      <Button
                        variant="secondary"
                        fullWidth
                        iconLeft={<Sparkles className="w-4 h-4 text-indigo-600" />}
                        onClick={handleGenerateRewritePlan}
                      >
                        Gerar Plano com IA
                      </Button>
                    </div>
                  )}
                  {generatingPlan && (
                    <LoadingState label="Montando roteiro personalizado de reescrita..." className="py-6" />
                  )}
                  {rewritePlan && (
                    <div className="prose prose-sm prose-slate max-w-none text-slate-800">
                      <Markdown>{rewritePlan}</Markdown>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {essay.status === 'graded' && (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                iconLeft={<RefreshCw className="w-4 h-4" />}
                onClick={() =>
                  navigate('/student/new-essay', {
                    state: { themeId: essay.themeId, rewriteOf: essay.id },
                  })
                }
              >
                Reescrever esta Redação
              </Button>
            )}
          </div>
        </div>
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
          <div className="relative bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="bg-indigo-600 p-6 text-white shrink-0">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <h3 id={modalTitleId} className="text-xl font-bold tracking-tight">
                    {COMPETENCY_DETAILS[selectedComp].title}
                  </h3>
                  <p className="text-indigo-100 text-sm font-medium mt-0.5">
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
                <span className="text-4xl font-black tabular-nums">
                  {effectiveScores[`c${selectedComp}` as keyof Scores]}
                </span>
                <span className="text-indigo-100 text-sm font-semibold">/ 200 pontos</span>
              </div>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  O que é avaliado
                </h4>
                <p className="text-slate-700 text-sm leading-relaxed">
                  {COMPETENCY_DETAILS[selectedComp].description}
                </p>
              </div>

              <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-200/80">
                <h4 className="text-xs font-semibold text-indigo-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  Dicas para melhorar
                </h4>
                <ul className="space-y-2">
                  {COMPETENCY_DETAILS[selectedComp].tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-indigo-950">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0"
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

      {/* Floating Chat Button (acima da nav mobile) */}
      {essay.status === 'graded' && effectiveScores && !isChatOpen && (
        <button
          type="button"
          onClick={handleOpenChat}
          aria-label="Abrir Tutor IA"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-5 bg-indigo-600 text-white p-3.5 rounded-2xl shadow-lg hover:bg-indigo-700 transition-colors z-[60] flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 print:hidden"
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          <span className="text-xs font-semibold hidden sm:inline">Tutor IA</span>
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div
          role="dialog"
          aria-label="Tutor IA"
          className="fixed bottom-0 right-0 w-full sm:w-96 sm:bottom-6 sm:right-6 bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col z-[60] h-[80vh] sm:h-[520px] overflow-hidden print:hidden"
        >
          <div className="bg-indigo-600 px-4 py-3.5 flex justify-between items-center text-white">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-bold text-sm">Tutor IA ENEM</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              aria-label="Fechar Tutor IA"
              className="p-1.5 -mr-1.5 rounded-lg text-indigo-100 hover:bg-white/15 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto bg-slate-50 flex flex-col space-y-3">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-xs'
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
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs px-3.5 py-2.5 shadow-xs flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" aria-hidden="true" />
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
                className="bg-indigo-600 text-white p-2.5 rounded-full hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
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
