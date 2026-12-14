import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { preGradeEssay, verifyRepertoire, generateQuickComment } from '../../services/ai';
import { sendEmailNotification } from '../../services/email';
import type { Annotation, Essay, RepertoireSource, Scores } from '../../types';
import type { GradingResult } from '../../lib/enem/rubricTypes';
import { generateId } from '../../lib/enem/mediaUtils';
import {
  ArrowLeft,
  BrainCircuit,
  Save,
  Loader2,
  Search,
  MessageSquarePlus,
  Copy,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import { EssayMirror } from '../../components/EssayMirror';

export default function GradeEssay() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [essay, setEssay] = useState<Essay | null>(null);
  const [themePrompt, setThemePrompt] = useState('');
  const [motivatingTexts, setMotivatingTexts] = useState('');
  const [loading, setLoading] = useState(true);

  const [gradingResult, setGradingResult] = useState<GradingResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [scores, setScores] = useState<Scores>({ c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 });
  const [feedback, setFeedback] = useState('');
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
      showToast('Pré-correção ENEM 2025 concluída! Clique em "Aplicar notas" se desejar adotá-las.', 'success');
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

    if (!textRef.current.contains(selection.anchorNode) || !textRef.current.contains(selection.focusNode)) {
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

        setSelectionRange({
          start,
          end,
          text: selectedText,
          top: Math.max(8, rect.top - containerRect.top),
          left: Math.min(Math.max(80, rect.left - containerRect.left + rect.width / 2), containerRect.width - 80),
        });
      }
    } catch (e) {
      console.error('Error getting selection:', e);
    }
  };

  const renderAnnotatedText = () => {
    if (!essay?.text) return null;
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
      showToast('Rascunho salvo com sucesso!', 'success');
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
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  if (!essay) {
    return (
      <div className="min-h-screen flex items-center justify-center">Redação não encontrada.</div>
    );
  }

  const totalScore = scores.c1 + scores.c2 + scores.c3 + scores.c4 + scores.c5;

  return (
    <div className="min-h-screen bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap justify-between items-center gap-4">
          <Link to="/corrector" className="flex items-center text-indigo-600 hover:text-indigo-800 font-semibold text-sm">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Voltar para a Fila
          </Link>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmReviewOpen(true)}
              disabled={flaggingReview || saving || savingDraft}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-semibold rounded-xl shadow-xs text-red-700 bg-white hover:bg-red-50 disabled:opacity-50"
            >
              Sinalizar Revisão
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={savingDraft || saving || flaggingReview}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-semibold rounded-xl shadow-xs text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              {savingDraft ? <Loader2 className="animate-spin h-4 w-4 mr-1.5" /> : null}
              Salvar Rascunho
            </button>
            <button
              type="button"
              onClick={handleSaveCorrection}
              disabled={saving || savingDraft || flaggingReview}
              className="inline-flex items-center px-4 py-2 text-sm font-bold rounded-xl shadow-sm text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="animate-spin mr-2 h-4 w-4" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Finalizar Correção
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: texto do aluno + ferramentas rápidas */}
          <div className="xl:col-span-7 flex flex-col space-y-6">
            <div className="bg-white shadow-sm border border-gray-100 rounded-2xl flex flex-col min-h-[420px] lg:h-[calc(100vh-14rem)]">
              <div className="px-4 py-4 border-b border-gray-200 bg-gray-50 rounded-t-2xl flex justify-between items-center gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-gray-900 truncate">{essay.themeTitle}</h3>
                  <p className="text-xs text-gray-500">Aluno: {essay.studentName}</p>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyRepertoire}
                  disabled={checkingRepertoire}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-semibold rounded-lg shadow-xs text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 shrink-0"
                  title="Verificar fatos e citações na web"
                >
                  {checkingRepertoire ? (
                    <Loader2 className="animate-spin h-4 w-4 mr-1" />
                  ) : (
                    <Search className="h-4 w-4 mr-1" />
                  )}
                  Checar Fatos
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                {/* Container relativo externo para popups sem poluir textRef.current */}
                <div className="relative">
                  <div
                    ref={textRef}
                    onMouseUp={handleMouseUp}
                    className="prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed font-serif text-[17px]"
                  >
                    {renderAnnotatedText()}
                  </div>

                  {selectionRange && !showAnnotationInput && (
                    <div
                      className="absolute z-10 transform -translate-x-1/2 -translate-y-full pb-2"
                      style={{ top: selectionRange.top, left: selectionRange.left }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowAnnotationInput(true)}
                        className="bg-gray-900 text-white px-3 py-1.5 rounded-lg shadow-lg text-xs font-semibold flex items-center hover:bg-gray-800"
                      >
                        <MessageSquare className="w-3 h-3 mr-1.5" />
                        Comentar
                      </button>
                    </div>
                  )}

                  {showAnnotationInput && selectionRange && (
                    <div
                      className="absolute z-20 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 transform -translate-x-1/2 mt-2"
                      style={{ top: selectionRange.top + 20, left: selectionRange.left }}
                    >
                      <textarea
                        autoFocus
                        value={newAnnotationComment}
                        onChange={(e) => setNewAnnotationComment(e.target.value)}
                        placeholder="Digite seu comentário..."
                        className="w-full text-sm border border-gray-300 rounded-lg p-2 focus:ring-indigo-500 focus:border-indigo-500 mb-2"
                        rows={3}
                      />
                      <div className="flex justify-end space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAnnotationInput(false);
                            setSelectionRange(null);
                            setNewAnnotationComment('');
                            window.getSelection()?.removeAllRanges();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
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
                          className="px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {annotations.length > 0 && (
                  <div className="mt-8 border-t border-gray-200 pt-6">
                    <h4 className="text-sm font-semibold text-gray-900 mb-4 flex items-center">
                      <MessageSquare className="h-4 w-4 mr-2 text-indigo-500" />
                      Comentários Inline ({annotations.length})
                    </h4>
                    <div className="space-y-3">
                      {annotations.map((ann) => (
                        <div
                          key={ann.id}
                          className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                            selectedAnnotationId === ann.id
                              ? 'bg-yellow-50 border-yellow-300'
                              : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                          }`}
                          onClick={() => setSelectedAnnotationId(ann.id)}
                        >
                          <p className="text-xs text-gray-500 italic mb-1">“{ann.text}”</p>
                          <p className="text-sm text-gray-900">{ann.comment}</p>
                          <div className="mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnnotations((prev) => prev.filter((a) => a.id !== ann.id));
                                if (selectedAnnotationId === ann.id) setSelectedAnnotationId(null);
                              }}
                              className="text-xs text-red-600 hover:text-red-800 font-semibold"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {repertoireCheck && (
                  <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <h4 className="text-sm font-semibold text-blue-900 mb-2 flex items-center">
                      <Search className="h-4 w-4 mr-1.5" /> Resultado da Checagem de Fatos
                    </h4>
                    <div className="text-sm text-blue-900 prose prose-sm max-w-none">
                      <Markdown>{repertoireCheck}</Markdown>
                    </div>
                    {repertoireSources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-blue-200/80 space-y-1">
                        <p className="text-xs font-bold text-blue-800 uppercase">Fontes consultadas:</p>
                        <ul className="space-y-1">
                          {repertoireSources.map((src, i) => (
                            <li key={i}>
                              <a
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center text-xs text-blue-700 hover:underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 mr-1 shrink-0" />
                                {src.title || src.uri}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRepertoireCheck('');
                        setRepertoireSources([]);
                      }}
                      className="mt-3 text-xs font-bold text-blue-700 hover:underline"
                    >
                      Fechar
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Gerador de Comentário Rápido */}
            <div className="bg-white shadow-sm border border-gray-100 rounded-2xl p-4">
              <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center">
                <MessageSquarePlus className="h-4 w-4 mr-2 text-indigo-500" />
                Gerador de Comentário Rápido (IA)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <input
                  type="text"
                  placeholder="Cole o trecho com problema..."
                  value={snippet}
                  onChange={(e) => setSnippet(e.target.value)}
                  className="block w-full text-sm border-gray-300 rounded-xl border p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <div className="flex space-x-2">
                  <input
                    type="text"
                    placeholder="Qual o erro? (ex: crase, coesão)"
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    className="block w-full text-sm border-gray-300 rounded-xl border p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateComment}
                    disabled={generatingComment || !snippet.trim() || !issue.trim()}
                    className="inline-flex items-center px-3.5 py-2 text-sm font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {generatingComment ? <Loader2 className="animate-spin h-4 w-4" /> : 'Gerar'}
                  </button>
                </div>
              </div>
              {generatedComment && (
                <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-100 flex justify-between items-start gap-3">
                  <p className="text-sm text-indigo-900">{generatedComment}</p>
                  <button
                    type="button"
                    onClick={appendCommentToFeedback}
                    className="shrink-0 inline-flex items-center px-2.5 py-1.5 border border-indigo-200 text-xs font-bold rounded-lg text-indigo-700 bg-white hover:bg-indigo-50"
                  >
                    <Copy className="h-3 w-3 mr-1" /> Adicionar ao Parecer
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Coluna direita: Espelho IA ENEM 2025 + Grade */}
          <div className="xl:col-span-5 flex flex-col space-y-4">
            <div className="bg-white shadow-sm border border-gray-100 rounded-2xl overflow-hidden">
              <div className="px-4 py-4 border-b border-gray-200 bg-indigo-50 flex justify-between items-center">
                <h3 className="text-base font-bold text-indigo-900 flex items-center">
                  <BrainCircuit className="mr-2 h-5 w-5 text-indigo-600" />
                  Assistente ENEM 2025
                </h3>
                <button
                  type="button"
                  onClick={handleRunAI}
                  disabled={analyzing}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-bold rounded-lg shadow-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {analyzing ? 'Auditando...' : gradingResult ? 'Reavaliar com IA' : 'Gerar Pré-Correção'}
                </button>
              </div>

              <div className="p-4 max-h-[420px] overflow-y-auto">
                {!gradingResult && !analyzing && (
                  <p className="text-sm text-gray-500 text-center py-8">
                    Clique em “Gerar Pré-Correção” para executar o motor neuro-simbólico INEP 2025
                    (travas, desvios C1, cópia e C5).
                  </p>
                )}
                {analyzing && (
                  <div className="flex flex-col items-center justify-center py-10">
                    <Loader2 className="animate-spin h-8 w-8 text-indigo-600 mb-3" />
                    <p className="text-sm text-gray-500">
                      Extraindo evidências e aplicando travas oficiais...
                    </p>
                  </div>
                )}
                {gradingResult && !analyzing && (
                  <EssayMirror
                    result={gradingResult}
                    compact
                    showPrintButton={false}
                    onApplyToGrade={handleApplyAiToGrade}
                  />
                )}
              </div>
            </div>

            {/* Grade de Correção */}
            <div className="bg-white shadow-sm border border-gray-100 rounded-2xl">
              <div className="px-4 py-4 border-b border-gray-200 bg-gray-50 rounded-t-2xl flex justify-between items-center">
                <h3 className="text-base font-bold text-gray-900">Grade Final do Corretor</h3>
                <span className="text-2xl font-black text-indigo-600 tabular-nums">{totalScore}</span>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-5 gap-2">
                  {([1, 2, 3, 4, 5] as const).map((c) => {
                    const key = `c${c}` as keyof Scores;
                    return (
                      <div key={c}>
                        <label className="block text-xs font-bold text-gray-700 text-center mb-1">
                          C{c}
                        </label>
                        <select
                          value={scores[key]}
                          onChange={(e) => handleScoreChange(key, e.target.value)}
                          className="block w-full px-2 py-1.5 text-sm border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-lg border font-bold text-center"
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

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Parecer Final</label>
                  <textarea
                    rows={6}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    className="shadow-xs focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border border-gray-300 rounded-xl p-3"
                    placeholder="Escreva o feedback final para o aluno..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmReviewOpen}
        title="Sinalizar para revisão?"
        description="A redação sairá da fila padrão e ficará marcada como 'Em Revisão' para análise da coordenação."
        confirmLabel="Enviar para revisão"
        variant="danger"
        loading={flaggingReview}
        onConfirm={handleFlagReview}
        onCancel={() => setConfirmReviewOpen(false)}
      />
    </div>
  );
}
