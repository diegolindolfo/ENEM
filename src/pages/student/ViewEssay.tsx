import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  AlertCircle,
  FileText,
  ListChecks,
  Loader2,
  MessageCircle,
  X,
  Send as SendIcon,
  Target,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { generateRewritePlan, createTutorChat } from '../../services/ai';
import { useAuth } from '../../AuthContext';
import { useToast } from '../../components/Toast';
import { EssayMirror } from '../../components/EssayMirror';
import type { Annotation, Correction, Essay, Scores } from '../../types';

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

  const [essay, setEssay] = useState<Essay | null>(null);
  const [correction, setCorrection] = useState<Partial<Correction> | null>(null);
  const [loading, setLoading] = useState(true);

  const [rewritePlan, setRewritePlan] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [themePrompt, setThemePrompt] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [selectedComp, setSelectedComp] = useState<number | null>(null);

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
        travas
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
          text: 'Olá! Sou seu tutor de redação ENEM 2025. Vi sua correção e posso tirar dúvidas sobre cada competência ou ajudar a planejar sua reescrita!',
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  if (!essay) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <p className="text-gray-700 font-bold mb-4">Redação não encontrada.</p>
        <Link to="/student" className="text-indigo-600 font-bold text-sm hover:underline">
          Voltar ao início
        </Link>
      </div>
    );
  }

  const statusConfig = {
    pending: {
      icon: Clock,
      text: 'Aguardando Correção',
      color: 'text-yellow-700',
      bg: 'bg-yellow-100',
    },
    grading: {
      icon: AlertCircle,
      text: 'Em Correção',
      color: 'text-blue-700',
      bg: 'bg-blue-100',
    },
    review_requested: {
      icon: AlertCircle,
      text: 'Em Revisão',
      color: 'text-purple-700',
      bg: 'bg-purple-100',
    },
    graded: {
      icon: CheckCircle,
      text: 'Corrigida',
      color: 'text-green-700',
      bg: 'bg-green-100',
    },
  } as const;

  const currentStatus =
    statusConfig[essay.status as keyof typeof statusConfig] || statusConfig.pending;
  const StatusIcon = currentStatus.icon;

  const renderAnnotatedText = () => {
    if (!essay?.text) return null;
    const annotations: Annotation[] = correction?.annotations || [];
    if (annotations.length === 0) return essay.text;

    const sorted = [...annotations]
      .filter((a) => typeof a.start === 'number' && typeof a.end === 'number' && a.end > a.start)
      .sort((a, b) => a.start - b.start);

    const elements: React.ReactNode[] = [];
    let lastIndex = 0;

    sorted.forEach((ann, i) => {
      const start = Math.max(ann.start, lastIndex);
      const end = Math.min(ann.end, essay.text.length);
      if (start >= end) return;

      if (start > lastIndex) {
        elements.push(<span key={`text-${i}`}>{essay.text.slice(lastIndex, start)}</span>);
      }
      const isSelected = selectedAnnotationId === ann.id;
      elements.push(
        <span
          key={`ann-${ann.id}`}
          onClick={() => setSelectedAnnotationId(isSelected ? null : ann.id)}
          className={`cursor-pointer rounded px-0.5 transition-colors ${
            isSelected
              ? 'bg-yellow-300 border-b-2 border-yellow-500'
              : 'bg-yellow-100 hover:bg-yellow-200 border-b border-yellow-300'
          }`}
        >
          {essay.text.slice(start, end)}
        </span>
      );
      lastIndex = end;
    });

    if (lastIndex < essay.text.length) {
      elements.push(<span key="text-last">{essay.text.slice(lastIndex)}</span>);
    }

    return elements;
  };

  return (
    <div className="bg-gray-50 min-h-screen pb-24">
      <div className="bg-white border-b border-gray-200 px-4 py-4 flex items-center justify-between sticky top-0 z-10 print:hidden">
        <div className="flex items-center min-w-0">
          <Link to="/student" aria-label="Voltar" className="mr-4 text-gray-500 hover:text-gray-900">
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <h1 className="text-lg font-bold text-gray-900 truncate pr-4">{essay.themeTitle}</h1>
        </div>
        {essay.status === 'graded' && (
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
              isInstantAI ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {isInstantAI ? (
              <>
                <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Treino IA ENEM 2025
              </>
            ) : (
              <>
                <UserCheck className="w-3.5 h-3.5 mr-1.5" /> Correção Humana Certificada
              </>
            )}
          </span>
        )}
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {/* Espelho ENEM 2025 completo quando disponível */}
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
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex justify-between items-center">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">
                  Status
                </p>
                <div
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${currentStatus.bg} ${currentStatus.color}`}
                >
                  <StatusIcon className="mr-1.5 h-3.5 w-3.5" />
                  {currentStatus.text}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">
                  Enviada em
                </p>
                <p className="text-sm font-bold text-gray-900">
                  {new Date(essay.submittedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            {(!effectiveGradingResult || (correction?.annotations && correction.annotations.length > 0)) && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-gray-900">
                    {correction?.annotations?.length ? 'Texto com Anotações do Corretor' : 'Seu Texto'}
                  </h3>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {essay.text.length} caracteres
                  </span>
                </div>
                <div className="p-6">
                  <div className="prose prose-indigo max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed text-lg font-serif">
                    {renderAnnotatedText()}
                  </div>
                </div>
              </div>
            )}

            {correction?.annotations && correction.annotations.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-4 py-4 border-b border-gray-100">
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Comentários do Corretor ({correction.annotations.length})
                  </h4>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {correction.annotations.map((ann) => (
                    <div
                      key={ann.id}
                      className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                        selectedAnnotationId === ann.id
                          ? 'bg-yellow-50 border-yellow-300'
                          : 'bg-gray-50 border-gray-100'
                      }`}
                      onClick={() => setSelectedAnnotationId(ann.id)}
                    >
                      <p className="text-xs text-gray-500 italic mb-1">“{ann.text}”</p>
                      <p className="text-sm text-gray-900">{ann.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Coluna direita: Resumo/Parecer + Plano de Reescrita + Reescrever */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24 print:hidden">
            {essay.status === 'graded' && effectiveScores && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {!effectiveGradingResult && (
                  <div className="bg-indigo-600 px-4 py-8 text-center">
                    <p className="text-indigo-100 text-sm font-medium uppercase tracking-wider mb-1">
                      Nota Final
                    </p>
                    <p className="text-6xl font-black text-white">
                      {correction?.totalScore ?? essay.totalScore ?? 0}
                    </p>
                  </div>
                )}

                <div className="p-6">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 px-1">
                    Guia rápido por competência
                  </p>
                  <div className="grid grid-cols-5 gap-2 mb-6">
                    {[1, 2, 3, 4, 5].map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setSelectedComp(c)}
                        className="bg-gray-50 rounded-xl p-2 text-center border border-gray-100 hover:bg-indigo-50 hover:border-indigo-200 transition active:scale-95 group"
                      >
                        <div className="text-[10px] font-bold text-gray-400 mb-1 group-hover:text-indigo-400">
                          C{c}
                        </div>
                        <div className="text-sm font-bold text-gray-900 group-hover:text-indigo-600">
                          {effectiveScores[`c${c}` as keyof Scores]}
                        </div>
                      </button>
                    ))}
                  </div>

                  {effectiveFeedback && (
                    <div>
                      <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center">
                        <FileText className="w-4 h-4 mr-1.5 text-indigo-500" />
                        Parecer Final
                      </h4>
                      <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {effectiveFeedback}
                      </div>
                      {correction?.correctorName && !isInstantAI && (
                        <p className="mt-3 text-xs text-gray-400 text-right font-medium">
                          Corrigido por: {correction.correctorName}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {essay.status === 'graded' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-4 py-4 bg-green-50 border-b border-green-100 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-green-900 flex items-center">
                    <ListChecks className="mr-2 h-4 w-4" />
                    Plano de Reescrita
                  </h3>
                </div>

                <div className="p-6">
                  {!rewritePlan && !generatingPlan && (
                    <div className="text-center py-2">
                      <p className="text-sm text-gray-600 mb-4">
                        Quer saber exatamente o que mudar para alcançar a nota máxima?
                      </p>
                      <button
                        type="button"
                        onClick={handleGenerateRewritePlan}
                        className="w-full inline-flex justify-center items-center px-4 py-3 text-sm font-bold rounded-xl shadow-sm text-white bg-green-600 hover:bg-green-700 transition"
                      >
                        Gerar Plano com IA
                      </button>
                    </div>
                  )}
                  {generatingPlan && (
                    <div className="flex flex-col items-center justify-center py-6">
                      <Loader2 className="animate-spin h-8 w-8 text-green-600 mb-3" />
                      <p className="text-sm text-gray-500 text-center">
                        Montando roteiro personalizado de reescrita...
                      </p>
                    </div>
                  )}
                  {rewritePlan && (
                    <div className="prose prose-sm prose-green max-w-none text-gray-800">
                      <Markdown>{rewritePlan}</Markdown>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() =>
                  navigate('/student/new-essay', {
                    state: { themeId: essay.themeId, rewriteOf: essay.id },
                  })
                }
                className="w-full inline-flex justify-center items-center px-4 py-4 text-base font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-all"
              >
                Reescrever esta Redação
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Competency Detail Modal */}
      {selectedComp && effectiveScores && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setSelectedComp(null)}
          />
          <div className="relative bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-indigo-600 p-6 text-white">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="text-2xl font-black">{COMPETENCY_DETAILS[selectedComp].title}</h3>
                  <p className="text-indigo-100 font-medium">
                    {COMPETENCY_DETAILS[selectedComp].subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedComp(null)}
                  aria-label="Fechar detalhes"
                  className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-4 flex items-baseline space-x-2">
                <span className="text-4xl font-black">
                  {effectiveScores[`c${selectedComp}` as keyof Scores]}
                </span>
                <span className="text-indigo-200 font-bold">/ 200 pontos</span>
              </div>
            </div>

            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  O que é avaliado?
                </h4>
                <p className="text-gray-700 text-sm leading-relaxed">
                  {COMPETENCY_DETAILS[selectedComp].description}
                </p>
              </div>

              <div className="bg-indigo-50 rounded-2xl p-4 border border-indigo-100">
                <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-3 flex items-center">
                  <Target className="w-3.5 h-3.5 mr-1.5" />
                  Dicas para melhorar
                </h4>
                <ul className="space-y-2">
                  {COMPETENCY_DETAILS[selectedComp].tips.map((tip, i) => (
                    <li key={i} className="flex items-start text-sm text-indigo-900">
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 mr-2 shrink-0" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setSelectedComp(null)}
                className="w-full bg-gray-900 text-white font-bold py-4 rounded-2xl hover:bg-gray-800 transition"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Chat Button (posicionamento seguro acima da nav mobile) */}
      {essay.status === 'graded' && effectiveScores && !isChatOpen && (
        <button
          type="button"
          onClick={handleOpenChat}
          aria-label="Abrir Tutor IA"
          className="fixed bottom-20 md:bottom-6 right-6 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 transition-transform hover:scale-105 z-50 flex items-center justify-center print:hidden"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div className="fixed bottom-0 right-0 w-full md:w-96 md:bottom-6 md:right-6 bg-white rounded-t-2xl md:rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-50 h-[80vh] md:h-[500px] overflow-hidden print:hidden">
          <div className="bg-indigo-600 px-4 py-3 flex justify-between items-center text-white">
            <div className="flex items-center">
              <MessageCircle className="w-5 h-5 mr-2" />
              <h3 className="font-bold text-sm">Tutor IA</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              aria-label="Fechar Tutor IA"
              className="text-indigo-100 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto bg-gray-50 flex flex-col space-y-4">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-none'
                      : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-xs'
                  }`}
                >
                  {msg.role === 'model' ? (
                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1">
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
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-none px-4 py-3 shadow-xs flex items-center space-x-2">
                  <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" />
                  <div
                    className="w-2 h-2 bg-gray-300 rounded-full animate-bounce"
                    style={{ animationDelay: '150ms' }}
                  />
                  <div
                    className="w-2 h-2 bg-gray-300 rounded-full animate-bounce"
                    style={{ animationDelay: '300ms' }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="p-3 bg-white border-t border-gray-100">
            <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tire uma dúvida sobre a correção..."
                className="flex-1 bg-gray-100 border-transparent focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-full px-4 py-2 text-sm transition-all"
                disabled={isChatLoading}
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isChatLoading}
                aria-label="Enviar mensagem"
                className="bg-indigo-600 text-white p-2 rounded-full hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                <SendIcon className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
