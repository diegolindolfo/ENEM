import React, { useEffect, useRef, useState, useId } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { preGradeEssay, verifyRepertoire, generateQuickComment } from '../../services/ai';
import { sendEmailNotification } from '../../services/email';
import type { Annotation, Essay, EssayStatus, RepertoireSource, Scores } from '../../types';
import type { GradingResult } from '../../lib/enem/rubricTypes';
import { generateId } from '../../lib/enem/mediaUtils';
import {
  BrainCircuit,
  Save,
  Search,
  MessageSquarePlus,
  Copy,
  MessageSquare,
  ExternalLink,
  FileText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import { EssayMirror } from '../../components/EssayMirror';
import { COMPETENCIES, ESSAY_STATUS_META } from '../../lib/design/tokens';
import {
  buttonStyles,
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { AnnotatedEssayText } from '../../components/ui/AnnotatedEssayText';
import { Field } from '../../components/ui/FormField';
import { AudioFeedbackRecorder } from '../../components/AudioFeedbackRecorder';

type WorkspaceTab = 'text' | 'ai' | 'facts';

const QUICK_COMMENTS_BY_COMP: Record<keyof Scores, Array<{ label: string; text: string }>> = {
  c1: [
    {
      label: 'Crase / Regência',
      text: '[C1] Atenção ao emprego da crase e à regência verbal/nominal; revise a ocorrência antes de substantivos femininos determinados e verbos transitivos.',
    },
    {
      label: 'Vírgula / Pontuação',
      text: '[C1] Evite separar sujeito e verbo ou verbo e complemento por vírgula; use pontuação precisa para marcar orações intercaladas e adjuntos deslocados.',
    },
    {
      label: 'Período truncado',
      text: '[C1] Há período longo ou truncado que compromete a fluidez sintática; prefira períodos bem delimitados com subordinação clara.',
    },
  ],
  c2: [
    {
      label: 'Articular repertório',
      text: '[C2] O repertório citado é pertinente, mas precisa de vínculo produtivo mais explícito com a tese defendida no parágrafo.',
    },
    {
      label: 'Recorte do tema',
      text: '[C2] Aprofunde todos os termos do recorte temático na tese e na retomada dos parágrafos para afastar qualquer risco de tangenciamento.',
    },
    {
      label: 'Cópia dos motivadores',
      text: '[C2] Evite parafrasear de perto ou reproduzir dados exclusivos dos textos motivadores sem mobilizar conhecimento sociocultural próprio.',
    },
  ],
  c3: [
    {
      label: 'Aprofundar argumento',
      text: '[C3] Bom ponto de partida argumentativo, porém faltou aprofundar causa e consequência do problema para consolidar a defesa do ponto de vista.',
    },
    {
      label: 'Retomar a tese',
      text: '[C3] Articule mais claramente o D1 e o D2 aos dois eixos anunciados na introdução para fortalecer seu projeto de texto.',
    },
    {
      label: 'Projeto estratégico',
      text: '[C3] Excelente seleção, hierarquização e interpretação dos argumentos ao longo de todo o texto, sustentando a tese com consistência.',
    },
  ],
  c4: [
    {
      label: 'Variar conectivos',
      text: '[C4] Diversifique os operadores argumentativos interparágrafos (ex.: ademais, sob essa ótica, outrossim) para evitar repetições.',
    },
    {
      label: 'Coesão intraparágrafo',
      text: '[C4] Reforce a articulação interna entre as frases usando pronomes referenciais e conectivos de causa, consequência e oposição.',
    },
    {
      label: 'Repetição vocabular',
      text: '[C4] Substitua palavras repetidas próximas por sinônimos ou hiperônimos para dar maior elegância e fluidez ao texto.',
    },
  ],
  c5: [
    {
      label: 'Falta detalhamento',
      text: '[C5] Sua proposta apresentou os elementos centrais, mas precisa explicitar um detalhamento concreto (do agente, meio/modo ou efeito) para atingir 200 pontos.',
    },
    {
      label: 'Agente específico',
      text: '[C5] Evite agentes vagos ("a sociedade", "todos"); nomeie um órgão ou ministério responsável pela execução da ação interventiva.',
    },
    {
      label: '5 elementos completos',
      text: '[C5] Proposta de intervenção completa, respeitando os direitos humanos e contendo agente, ação, meio/modo, finalidade e detalhamento articulados ao texto.',
    },
  ],
};

export default function GradeEssay() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showToast } = useToast();
  const feedbackFieldId = useId();
  const scoreSelectBaseId = useId();

  const [essay, setEssay] = useState<Essay | null>(null);
  const [themePrompt, setThemePrompt] = useState('');
  const [motivatingTexts, setMotivatingTexts] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('text');
  const [quickBankComp, setQuickBankComp] = useState<keyof Scores>('c1');

  const [gradingResult, setGradingResult] = useState<GradingResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [scores, setScores] = useState<Scores>({ c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 });
  const [feedback, setFeedback] = useState('');
  const [hasAudioFeedback, setHasAudioFeedback] = useState(false);
  const [audioDurationSeconds, setAudioDurationSeconds] = useState(0);
  const [existingCorrectionCreatedAt, setExistingCorrectionCreatedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [flaggingReview, setFlaggingReview] = useState(false);
  const [confirmReviewOpen, setConfirmReviewOpen] = useState(false);

  const [repertoireCheck, setRepertoireCheck] = useState('');
  const [repertoireSources, setRepertoireSources] = useState<RepertoireSource[]>([]);
  const [checkingRepertoire, setCheckingRepertoire] = useState(false);

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const textRef = useRef<HTMLDivElement>(null);
  const [selectionRange, setSelectionRange] = useState<{
    start: number;
    end: number;
    text: string;
    top: number;
    left: number;
  } | null>(null);
  const [showAnnotationInput, setShowAnnotationInput] = useState(false);
  const [newAnnotationComment, setNewAnnotationComment] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);

  const [snippet, setSnippet] = useState('');
  const [issue, setIssue] = useState('');
  const [generatedComment, setGeneratedComment] = useState('');
  const [generatingComment, setGeneratingComment] = useState(false);

  useEffect(() => {
    const fetchEssay = async () => {
      if (!id) return;
      try {
        const essayDoc = await getDoc(doc(db, 'essays', id));
        if (essayDoc.exists()) {
          const data = { id: essayDoc.id, ...(essayDoc.data() as Omit<Essay, 'id'>) };
          setEssay(data);
          setHasAudioFeedback(Boolean(data.hasAudioFeedback));
          setAudioDurationSeconds(data.audioDurationSeconds ?? 0);

          if (data.themeId) {
            const themeDoc = await getDoc(doc(db, 'themes', data.themeId));
            if (themeDoc.exists()) {
              const tData = themeDoc.data() as { prompt?: string; motivatingTexts?: string };
              setThemePrompt(tData.prompt || data.themeTitle);
              setMotivatingTexts(tData.motivatingTexts || '');
            } else {
              setThemePrompt(data.themeTitle);
            }
          } else {
            setThemePrompt(data.themeTitle);
          }

          if (data.gradingResult || data.aiAnalysis?.gradingResult) {
            setGradingResult(data.gradingResult || data.aiAnalysis?.gradingResult || null);
          }

          if (data.status === 'graded' && data.scores) {
            setScores(data.scores);
            setFeedback(data.feedback || '');
            setAnnotations(data.annotations || []);
            const corrDoc = await getDoc(doc(db, 'corrections', id));
            if (corrDoc.exists()) {
              const cData = corrDoc.data() as { createdAt?: string };
              if (cData.createdAt) setExistingCorrectionCreatedAt(cData.createdAt);
            }
          } else if (data.draftScores) {
            setScores(data.draftScores);
            setFeedback(data.draftFeedback || '');
            if (data.draftAnnotations) setAnnotations(data.draftAnnotations);
          } else if (data.aiAnalysis) {
            setScores(data.aiAnalysis.competencies);
            setFeedback(data.aiAnalysis.feedback);
          }
        }
      } catch (error) {
        console.error('Error fetching essay:', error);
        showToast('Erro ao carregar redação.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchEssay();
  }, [id, showToast]);

  const handleRunAI = async () => {
    if (!essay) return;
    setAnalyzing(true);
    setActiveTab('ai');
    try {
      const evalRes = await preGradeEssay(
        essay.text,
        themePrompt || essay.themeTitle,
        motivatingTexts,
        essay.themeTitle,
        essay.id
      );

      const cleanAiAnalysis = JSON.parse(JSON.stringify(evalRes.legacyAnalysis));
      const cleanGradingResult = JSON.parse(JSON.stringify(evalRes.resultado));
      setGradingResult(cleanGradingResult);
      await updateDoc(doc(db, 'essays', essay.id), {
        aiAnalysis: cleanAiAnalysis,
        gradingResult: cleanGradingResult,
        status: essay.status === 'graded' ? 'graded' : 'grading',
      });
      showToast(
        'Pré-correção Matriz INEP concluída! Clique em "Aplicar notas" se desejar adotá-las.',
        'success'
      );
    } catch (error) {
      console.error('AI Analysis failed:', error);
      showToast(
        error instanceof Error ? error.message : 'Erro ao executar análise da IA.',
        'error'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApplyAiToGrade = (aiScores: Scores, summary: string) => {
    setScores(aiScores);
    setFeedback((prev) => (prev.trim() ? prev : summary));
    showToast('Notas e resumo da IA aplicados à grade!', 'success');
  };

  const handleVerifyRepertoire = async () => {
    if (!essay) return;
    setCheckingRepertoire(true);
    setActiveTab('facts');
    try {
      const { result, sources } = await verifyRepertoire(essay.text);
      setRepertoireCheck(result || 'Nenhum resultado retornado.');
      setRepertoireSources(sources);
    } catch (error) {
      console.error('Repertoire check failed:', error);
      showToast(
        error instanceof Error ? error.message : 'Erro ao verificar repertório.',
        'error'
      );
    } finally {
      setCheckingRepertoire(false);
    }
  };

  const handleGenerateComment = async () => {
    if (!snippet.trim() || !issue.trim()) return;
    setGeneratingComment(true);
    try {
      const comment = await generateQuickComment(snippet, issue);
      setGeneratedComment(comment || '');
    } catch (error) {
      console.error('Quick comment generation failed:', error);
      showToast(
        error instanceof Error ? error.message : 'Erro ao gerar comentário.',
        'error'
      );
    } finally {
      setGeneratingComment(false);
    }
  };

  const appendCommentToFeedback = () => {
    if (generatedComment) {
      const block = `[Comentário sobre: "${snippet.slice(0, 35)}..."]\n${generatedComment}`;
      setFeedback((prev) => (prev ? `${prev}\n\n${block}` : block));
      setSnippet('');
      setIssue('');
      setGeneratedComment('');
    }
  };

  const handleScoreChange = (comp: keyof Scores, value: string) => {
    const num = parseInt(value, 10) || 0;
    setScores((prev) => ({ ...prev, [comp]: num }));
  };

  const handleMouseUp = () => {
    if (!essay?.text) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !textRef.current) {
      if (!showAnnotationInput) setSelectionRange(null);
      return;
    }

    if (
      !textRef.current.contains(selection.anchorNode) ||
      !textRef.current.contains(selection.focusNode)
    ) {
      return;
    }

    try {
      const range = selection.getRangeAt(0);
      const preCaretRange = range.cloneRange();
      preCaretRange.selectNodeContents(textRef.current);
      preCaretRange.setEnd(range.startContainer, range.startOffset);
      const start = preCaretRange.toString().length;

      preCaretRange.setEnd(range.endContainer, range.endOffset);
      const end = preCaretRange.toString().length;

      const selectedText = essay.text.slice(start, end);

      if (selectedText.trim().length > 0 && end > start) {
        const rect = range.getBoundingClientRect();
        const containerRect = textRef.current.getBoundingClientRect();
        const rawLeft = rect.left - containerRect.left + rect.width / 2;
        const clampedLeft = Math.min(
          Math.max(120, rawLeft),
          Math.max(120, containerRect.width - 120)
        );

        setSelectionRange({
          start,
          end,
          text: selectedText,
          top: Math.max(40, rect.top - containerRect.top),
          left: clampedLeft,
        });
      }
    } catch (e) {
      console.error('Error getting selection:', e);
    }
  };

  const handleSaveDraft = async () => {
    if (!essay) return;
    setSavingDraft(true);
    try {
      await updateDoc(doc(db, 'essays', essay.id), {
        draftScores: scores,
        draftFeedback: feedback,
        draftAnnotations: annotations,
        status: essay.status === 'graded' ? 'graded' : 'grading',
      });
      showToast('Rascunho da correção salvo com sucesso.', 'info');
    } catch (error) {
      console.error('Error saving draft:', error);
      showToast('Erro ao salvar rascunho.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleFlagReview = async () => {
    if (!essay) return;
    setFlaggingReview(true);
    try {
      await updateDoc(doc(db, 'essays', essay.id), {
        draftScores: scores,
        draftFeedback: feedback,
        draftAnnotations: annotations,
        status: 'review_requested',
      });
      setConfirmReviewOpen(false);
      showToast('Redação encaminhada para revisão da coordenação.', 'info');
      navigate('/corrector');
    } catch (error) {
      console.error('Error flagging for review:', error);
      showToast('Erro ao sinalizar para revisão.', 'error');
    } finally {
      setFlaggingReview(false);
    }
  };

  const handleSaveCorrection = async () => {
    if (!essay || !userProfile) return;
    setSaving(true);
    try {
      const totalScore = scores.c1 + scores.c2 + scores.c3 + scores.c4 + scores.c5;
      const now = new Date().toISOString();

      const batch = writeBatch(db);
      const correctionRef = doc(db, 'corrections', essay.id);

      const cleanGradingResult = gradingResult
        ? JSON.parse(JSON.stringify(gradingResult))
        : null;

      batch.set(correctionRef, {
        essayId: essay.id,
        studentId: essay.studentId,
        correctorId: userProfile.uid,
        correctorName: userProfile.name,
        gradedBy: 'human',
        scores,
        totalScore,
        feedback,
        annotations,
        hasAudioFeedback,
        audioDurationSeconds: hasAudioFeedback ? audioDurationSeconds : 0,
        ...(cleanGradingResult ? { gradingResult: cleanGradingResult } : {}),
        createdAt: existingCorrectionCreatedAt || now,
        updatedAt: now,
      });

      const essayRef = doc(db, 'essays', essay.id);
      batch.update(essayRef, {
        status: 'graded',
        gradedBy: 'human',
        totalScore,
        scores,
        correctorId: userProfile.uid,
        correctorName: userProfile.name,
        feedback,
        annotations,
        hasAudioFeedback,
        audioDurationSeconds: hasAudioFeedback ? audioDurationSeconds : 0,
        ...(cleanGradingResult ? { gradingResult: cleanGradingResult } : {}),
        gradedAt: now,
      });

      await batch.commit();

      try {
        const studentDoc = await getDoc(doc(db, 'users', essay.studentId));
        if (studentDoc.exists()) {
          const studentEmail = (studentDoc.data() as { email?: string }).email;
          if (studentEmail) {
            await sendEmailNotification({
              type: 'essay_graded',
              to: studentEmail,
              studentName: essay.studentName,
              themeTitle: essay.themeTitle,
              totalScore,
              essayId: essay.id,
            });
          }
        }
      } catch (emailError) {
        console.error('Failed to send email notification:', emailError);
      }

      showToast('Correção finalizada e enviada ao aluno!', 'success');
      navigate('/corrector');
    } catch (error) {
      console.error('Error saving correction:', error);
      showToast('Erro ao finalizar correção.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label="Carregando redação para correção..." />;
  }

  if (!essay) {
    return (
      <PageContainer>
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="Redação não encontrada"
          description="Este envio pode ter sido removido ou não está mais disponível."
          action={
            <Link to="/corrector" className={buttonStyles({ variant: 'primary' })}>
              Voltar para a Fila
            </Link>
          }
        />
      </PageContainer>
    );
  }

  const totalScore = scores.c1 + scores.c2 + scores.c3 + scores.c4 + scores.c5;
  const statusMeta =
    ESSAY_STATUS_META[essay.status as EssayStatus] || ESSAY_STATUS_META.pending;

  return (
    <div>
      <PageHeader
        wide
        title={essay.themeTitle || 'Avaliação de Redação'}
        subtitle={`Aluno: ${essay.studentName || 'Aluno'}`}
        backTo="/corrector"
        backLabel="Voltar para a fila de correção"
        badge={
          <Badge tone={statusMeta.badgeTone} size="md" dot>
            {statusMeta.label}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
              disabled={flaggingReview || saving || savingDraft}
              onClick={() => setConfirmReviewOpen(true)}
            >
              Sinalizar Revisão
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={savingDraft}
              disabled={saving || flaggingReview}
              onClick={handleSaveDraft}
            >
              Salvar Rascunho
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saving}
              disabled={savingDraft || flaggingReview}
              iconLeft={<Save className="w-4 h-4" />}
              onClick={handleSaveCorrection}
            >
              Finalizar Correção
            </Button>
          </>
        }
      />

      <PageContainer wide>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: Workspace com abas (Texto & Anotações | Assistente IA | Checagem) + Comentário Rápido */}
          <div className="xl:col-span-7 space-y-6">
            <Card padding="none" className="overflow-hidden">
              <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 bg-slate-50/90 flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Ferramentas de análise da redação"
                  className="inline-flex p-1 bg-slate-200/70 rounded-xl text-xs font-semibold"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'text'}
                    onClick={() => setActiveTab('text')}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      activeTab === 'text'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Texto ({annotations.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'ai'}
                    onClick={() => setActiveTab('ai')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      activeTab === 'ai'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BrainCircuit className="w-3.5 h-3.5 text-[#1d4ed8]" aria-hidden="true" />
                    Pré-correção IA
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'facts'}
                    onClick={() => setActiveTab('facts')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      activeTab === 'facts'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    Checagem
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={checkingRepertoire}
                    iconLeft={<Search className="w-3.5 h-3.5" />}
                    onClick={handleVerifyRepertoire}
                    title="Verificar fatos e citações na web"
                  >
                    Checar Fatos
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    loading={analyzing}
                    iconLeft={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={handleRunAI}
                  >
                    {gradingResult ? 'Reavaliar IA' : 'Pré-corrigir IA'}
                  </Button>
                </div>
              </div>

              {activeTab === 'text' && (
                <div className="p-5 sm:p-6 space-y-6">
                  <p className="text-xs text-slate-500">
                    Selecione qualquer trecho do texto com o cursor para adicionar um comentário
                    inline.
                  </p>

                  <div className="relative">
                    <AnnotatedEssayText
                      text={essay.text}
                      annotations={annotations}
                      selectedAnnotationId={selectedAnnotationId}
                      onSelectAnnotation={setSelectedAnnotationId}
                      containerRef={textRef}
                      onMouseUp={handleMouseUp}
                    />

                    {selectionRange && !showAnnotationInput && (
                      <div
                        className="absolute z-20 -translate-x-1/2 -translate-y-full pb-2"
                        style={{ top: selectionRange.top, left: selectionRange.left }}
                      >
                        <button
                          type="button"
                          onClick={() => setShowAnnotationInput(true)}
                          className="bg-slate-900 text-white px-3 py-1.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          Comentar trecho
                        </button>
                      </div>
                    )}

                    {showAnnotationInput && selectionRange && (
                      <div
                        className="absolute z-30 w-64 sm:w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 -translate-x-1/2 mt-2"
                        style={{ top: selectionRange.top + 12, left: selectionRange.left }}
                      >
                        <textarea
                          autoFocus
                          value={newAnnotationComment}
                          onChange={(e) => setNewAnnotationComment(e.target.value)}
                          placeholder="Digite seu comentário pedagógico..."
                          aria-label="Comentário para o trecho selecionado"
                          className={`${textareaClassName} text-xs mb-2.5`}
                          rows={3}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setShowAnnotationInput(false);
                              setSelectionRange(null);
                              setNewAnnotationComment('');
                              window.getSelection()?.removeAllRanges();
                            }}
                          >
                            Cancelar
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              if (!newAnnotationComment.trim()) return;
                              const newAnn: Annotation = {
                                id: generateId(),
                                start: selectionRange.start,
                                end: selectionRange.end,
                                text: selectionRange.text,
                                comment: newAnnotationComment.trim(),
                              };
                              setAnnotations((prev) => [...prev, newAnn]);
                              setShowAnnotationInput(false);
                              setSelectionRange(null);
                              setNewAnnotationComment('');
                              window.getSelection()?.removeAllRanges();
                            }}
                          >
                            Salvar
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {annotations.length > 0 && (
                    <div className="pt-5 border-t border-slate-200/80 space-y-3">
                      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-[#1d4ed8]" aria-hidden="true" />
                        Comentários Inline ({annotations.length})
                      </h2>
                      <div className="space-y-2.5">
                        {annotations.map((ann) => {
                          const isSelected = selectedAnnotationId === ann.id;
                          return (
                            <div
                              key={ann.id}
                              onClick={() => setSelectedAnnotationId(isSelected ? null : ann.id)}
                              className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                                isSelected
                                  ? 'bg-amber-50 border-amber-300'
                                  : 'bg-slate-50 border-slate-200/80 hover:border-slate-300'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-600 italic mb-1 line-clamp-2">
                                  “{ann.text}”
                                </p>
                                <p className="text-sm text-slate-900 font-medium">{ann.comment}</p>
                              </div>
                              <button
                                type="button"
                                aria-label="Remover comentário inline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAnnotations((prev) => prev.filter((a) => a.id !== ann.id));
                                  if (selectedAnnotationId === ann.id) setSelectedAnnotationId(null);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ai' && (
                <div className="p-5 sm:p-6">
                  {analyzing ? (
                    <LoadingState label="Extraindo evidências e aplicando travas oficiais Matriz INEP..." />
                  ) : gradingResult ? (
                    <EssayMirror
                      result={gradingResult}
                      compact
                      showPrintButton={false}
                      onApplyToGrade={handleApplyAiToGrade}
                    />
                  ) : (
                    <EmptyState
                      icon={<BrainCircuit className="w-6 h-6 text-[#1d4ed8]" />}
                      title="Pré-correção IA ainda não executada"
                      description="Execute o motor neuro-simbólico Matriz INEP para auditar desvios C1, cópia, repertórios e os 5 elementos da proposta."
                      action={
                        <Button
                          variant="primary"
                          iconLeft={<Sparkles className="w-4 h-4" />}
                          onClick={handleRunAI}
                        >
                          Gerar Pré-Correção Matriz INEP
                        </Button>
                      }
                    />
                  )}
                </div>
              )}

              {activeTab === 'facts' && (
                <div className="p-5 sm:p-6">
                  {checkingRepertoire ? (
                    <LoadingState label="Consultando referências e citações na web..." />
                  ) : repertoireCheck ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Search className="w-4 h-4 text-sky-600" aria-hidden="true" />
                          Resultado da Checagem de Fatos
                        </h2>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setRepertoireCheck('');
                            setRepertoireSources([]);
                          }}
                        >
                          Limpar
                        </Button>
                      </div>
                      <div className="rounded-xl bg-sky-50/80 border border-sky-200 p-4 prose prose-sm prose-slate max-w-none text-slate-800">
                        <Markdown>{repertoireCheck}</Markdown>
                      </div>
                      {repertoireSources.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Fontes consultadas
                          </p>
                          <ul className="space-y-1">
                            {repertoireSources.map((src, i) => (
                              <li key={i}>
                                <a
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d4ed8] hover:underline break-all rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  {src.title || src.uri}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<Search className="w-6 h-6 text-sky-600" />}
                      title="Nenhuma checagem de fatos executada"
                      description="Valide nomes de autores, obras, legislações e dados históricos citados na redação."
                      action={
                        <Button
                          variant="secondary"
                          iconLeft={<Search className="w-4 h-4" />}
                          onClick={handleVerifyRepertoire}
                        >
                          Verificar Repertórios Agora
                        </Button>
                      }
                    />
                  )}
                </div>
              )}
            </Card>

            {/* Gerador de Comentário Rápido */}
            <Card padding="md" className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-[#1d4ed8]" aria-hidden="true" />
                Gerador de Comentário Rápido (IA)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Cole o trecho com problema..."
                  aria-label="Trecho com problema"
                  value={snippet}
                  onChange={(e) => setSnippet(e.target.value)}
                  className={inputClassName}
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Qual o erro? (ex: crase, coesão)"
                    aria-label="Descrição do erro"
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    className={`${inputClassName} min-w-0 flex-1`}
                  />
                  <Button
                    variant="primary"
                    loading={generatingComment}
                    disabled={!snippet.trim() || !issue.trim()}
                    onClick={handleGenerateComment}
                  >
                    Gerar
                  </Button>
                </div>
              </div>
              {generatedComment && (
                <div className="bg-[#eff6ff] p-3.5 rounded-xl border border-blue-200/80 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <p className="text-sm text-slate-900 leading-relaxed">{generatedComment}</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    iconLeft={<Copy className="w-3.5 h-3.5" />}
                    onClick={appendCommentToFeedback}
                  >
                    Adicionar ao Parecer
                  </Button>
                </div>
              )}
            </Card>
          </div>

          {/* Coluna direita: Grade Final do Corretor */}
          <aside className="xl:col-span-5 xl:sticky xl:top-24">
            <Card padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200/80 bg-slate-50/90 flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">Grade Final do Corretor</h2>
                <p className="text-2xl font-black text-[#1d4ed8] tabular-nums">
                  {totalScore}
                  <span className="text-xs font-semibold text-slate-500 ml-1">/1000</span>
                </p>
              </div>

              <div className="p-5 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {COMPETENCIES.map((comp) => {
                    const selectId = `${scoreSelectBaseId}-${comp.id}`;
                    return (
                      <div key={comp.id}>
                        <label
                          htmlFor={selectId}
                          className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${comp.dotClass}`}
                            aria-hidden="true"
                          />
                          {comp.code}
                        </label>
                        <select
                          id={selectId}
                          value={scores[comp.id]}
                          onChange={(e) => handleScoreChange(comp.id, e.target.value)}
                          className={`${selectClassName} px-2 py-2 text-center font-bold tabular-nums`}
                        >
                          {[0, 40, 80, 120, 160, 200].map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Banco rápido C1–C5 (1 clique)
                    </span>
                    <div className="flex items-center gap-1">
                      {COMPETENCIES.map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => setQuickBankComp(comp.id)}
                          aria-pressed={quickBankComp === comp.id}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                            quickBankComp === comp.id
                              ? 'bg-[#1d4ed8] text-white'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {comp.code}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_COMMENTS_BY_COMP[quickBankComp].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setFeedback((prev) =>
                            prev.trim() ? `${prev.trimEnd()}\n\n${chip.text}` : chip.text
                          );
                          showToast(`Comentário "${chip.label}" inserido no parecer.`, 'info');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-[#1d4ed8] hover:bg-[#eff6ff] transition-colors cursor-pointer"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                <AudioFeedbackRecorder
                  essayId={essay.id}
                  hasExistingAudio={hasAudioFeedback}
                  existingDuration={audioDurationSeconds}
                  onAudioSaved={(dur) => {
                    setHasAudioFeedback(true);
                    setAudioDurationSeconds(dur);
                    setEssay((prev) =>
                      prev
                        ? { ...prev, hasAudioFeedback: true, audioDurationSeconds: dur }
                        : prev
                    );
                  }}
                  onAudioDeleted={() => {
                    setHasAudioFeedback(false);
                    setAudioDurationSeconds(0);
                    setEssay((prev) =>
                      prev
                        ? { ...prev, hasAudioFeedback: false, audioDurationSeconds: 0 }
                        : prev
                    );
                  }}
                />

                <Field label="Parecer Final" htmlFor={feedbackFieldId}>
                  <textarea
                    id={feedbackFieldId}
                    rows={9}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    className={textareaClassName}
                    placeholder="Escreva o feedback final para o aluno..."
                  />
                </Field>
              </div>
            </Card>
          </aside>
        </div>
      </PageContainer>

      <ConfirmModal
        open={confirmReviewOpen}
        title="Sinalizar para revisão?"
        description="A redação sairá da fila padrão e ficará marcada como 'Em revisão' para análise da coordenação."
        confirmLabel="Enviar para revisão"
        variant="danger"
        loading={flaggingReview}
        onConfirm={handleFlagReview}
        onCancel={() => setConfirmReviewOpen(false)}
      />
    </div>
  );
}
