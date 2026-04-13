import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { preGradeEssay, verifyRepertoire, generateQuickComment } from '../../services/ai';
import { sendEmailNotification } from '../../services/email';
import { ArrowLeft, BrainCircuit, Save, Loader2, Search, MessageSquarePlus, Copy, MessageSquare } from 'lucide-react';
import Markdown from 'react-markdown';
import { useToast } from '../../components/Toast';

interface Annotation {
  id: string;
  start: number;
  end: number;
  text: string;
  comment: string;
}

export default function GradeEssay() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showToast } = useToast();
  
  const [essay, setEssay] = useState<any>(null);
  const [themePrompt, setThemePrompt] = useState('');
  const [loading, setLoading] = useState(true);
  
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [scores, setScores] = useState({ c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 });
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [flaggingReview, setFlaggingReview] = useState(false);

  const [repertoireCheck, setRepertoireCheck] = useState('');
  const [checkingRepertoire, setCheckingRepertoire] = useState(false);

  // Inline Annotations State
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const textRef = React.useRef<HTMLDivElement>(null);
  const [selectionRange, setSelectionRange] = useState<{start: number, end: number, text: string, top: number, left: number} | null>(null);
  const [showAnnotationInput, setShowAnnotationInput] = useState(false);
  const [newAnnotationComment, setNewAnnotationComment] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);

  // Quick Comment State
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
          const data = essayDoc.data();
          setEssay({ id: essayDoc.id, ...data });
          
          const themeDoc = await getDoc(doc(db, 'themes', data.themeId));
          if (themeDoc.exists()) {
            setThemePrompt(themeDoc.data().prompt);
          }

          // Load draft scores/feedback if they exist, otherwise fallback to AI analysis
          if (data.draftScores) {
            setScores(data.draftScores);
            setFeedback(data.draftFeedback || '');
            if (data.draftAnnotations) setAnnotations(data.draftAnnotations);
          } else if (data.aiAnalysis) {
            setAiAnalysis(data.aiAnalysis);
            setScores(data.aiAnalysis.competencies);
            setFeedback(data.aiAnalysis.feedback);
          }
        }
      } catch (error) {
        console.error("Error fetching essay", error);
      } finally {
        setLoading(false);
      }
    };
    fetchEssay();
  }, [id]);

  const handleRunAI = async () => {
    if (!essay || !themePrompt) return;
    setAnalyzing(true);
    try {
      const analysis = await preGradeEssay(essay.text, themePrompt);
      setAiAnalysis(analysis);
      setScores(analysis.competencies);
      setFeedback(analysis.feedback);
      
      await updateDoc(doc(db, 'essays', essay.id), {
        aiAnalysis: analysis,
        status: 'grading'
      });
    } catch (error: any) {
      console.error("AI Analysis failed", error);
      showToast(error.message || "Erro ao executar análise da IA.", 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleVerifyRepertoire = async () => {
    if (!essay) return;
    setCheckingRepertoire(true);
    try {
      const result = await verifyRepertoire(essay.text);
      setRepertoireCheck(result || "Nenhum resultado retornado.");
    } catch (error: any) {
      console.error("Repertoire check failed", error);
      showToast(error.message || "Erro ao verificar repertório.", 'error');
    } finally {
      setCheckingRepertoire(false);
    }
  };

  const handleGenerateComment = async () => {
    if (!snippet.trim() || !issue.trim()) return;
    setGeneratingComment(true);
    try {
      const comment = await generateQuickComment(snippet, issue);
      setGeneratedComment(comment || "");
    } catch (error: any) {
      console.error("Quick comment generation failed", error);
      showToast(error.message || "Erro ao gerar comentário.", 'error');
    } finally {
      setGeneratingComment(false);
    }
  };

  const appendCommentToFeedback = () => {
    if (generatedComment) {
      setFeedback(prev => prev ? `${prev}\n\n[Comentário sobre: "${snippet.substring(0, 30)}..."]\n${generatedComment}` : `[Comentário sobre: "${snippet.substring(0, 30)}..."]\n${generatedComment}`);
      setSnippet('');
      setIssue('');
      setGeneratedComment('');
    }
  };

  const handleScoreChange = (comp: string, value: string) => {
    const num = parseInt(value) || 0;
    setScores(prev => ({ ...prev, [comp]: num }));
  };

  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !textRef.current) {
      if (!showAnnotationInput) {
        setSelectionRange(null);
      }
      return;
    }

    if (!textRef.current.contains(selection.anchorNode)) return;

    try {
      const range = selection.getRangeAt(0);
      const preCaretRange = range.cloneRange();
      preCaretRange.selectNodeContents(textRef.current);
      preCaretRange.setEnd(range.startContainer, range.startOffset);
      const start = preCaretRange.toString().length;
      
      preCaretRange.setEnd(range.endContainer, range.endOffset);
      const end = preCaretRange.toString().length;

      const text = essay.text.substring(start, end);

      if (text.trim().length > 0) {
        const rect = range.getBoundingClientRect();
        const containerRect = textRef.current.getBoundingClientRect();
        
        setSelectionRange({ 
          start, 
          end, 
          text, 
          top: rect.top - containerRect.top, 
          left: rect.left - containerRect.left + (rect.width / 2) 
        });
      }
    } catch (e) {
      console.error("Error getting selection", e);
    }
  };

  const renderAnnotatedText = () => {
    if (!essay?.text) return null;
    if (annotations.length === 0) return essay.text;

    const sorted = [...annotations].sort((a, b) => a.start - b.start);
    const elements = [];
    let lastIndex = 0;

    sorted.forEach((ann, i) => {
      if (ann.start > lastIndex) {
        elements.push(<span key={`text-${i}`}>{essay.text.substring(lastIndex, ann.start)}</span>);
      }
      const isSelected = selectedAnnotationId === ann.id;
      elements.push(
        <span 
          key={`ann-${ann.id}`} 
          onClick={() => setSelectedAnnotationId(isSelected ? null : ann.id)}
          className={`cursor-pointer rounded px-0.5 transition-colors ${isSelected ? 'bg-yellow-300 border-b-2 border-yellow-500' : 'bg-yellow-100 hover:bg-yellow-200 border-b border-yellow-300'}`}
        >
          {essay.text.substring(ann.start, ann.end)}
        </span>
      );
      lastIndex = ann.end;
    });

    if (lastIndex < essay.text.length) {
      elements.push(<span key="text-last">{essay.text.substring(lastIndex)}</span>);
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
        status: 'grading'
      });
      showToast("Rascunho salvo com sucesso!", 'success');
    } catch (error) {
      console.error("Error saving draft", error);
      showToast("Erro ao salvar rascunho.", 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleFlagReview = async () => {
    if (!essay) return;
    const confirm = window.confirm("Deseja enviar esta redação para revisão da coordenação?");
    if (!confirm) return;

    setFlaggingReview(true);
    try {
      await updateDoc(doc(db, 'essays', essay.id), {
        draftScores: scores,
        draftFeedback: feedback,
        draftAnnotations: annotations,
        status: 'review_requested'
      });
      navigate('/corrector');
    } catch (error) {
      console.error("Error flagging for review", error);
      showToast("Erro ao sinalizar para revisão.", 'error');
    } finally {
      setFlaggingReview(false);
    }
  };

  const handleSaveCorrection = async () => {
    if (!essay || !userProfile) return;
    setSaving(true);
    try {
      const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
      
      const correctionData = {
        essayId: essay.id,
        correctorId: userProfile.uid,
        correctorName: userProfile.name,
        scores,
        totalScore,
        feedback,
        annotations,
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'corrections'), correctionData);
      await updateDoc(doc(db, 'essays', essay.id), {
        status: 'graded',
        totalScore: totalScore,
        scores: scores,
        correctorId: userProfile.uid,
        correctorName: userProfile.name,
        feedback,
        annotations,
        gradedAt: new Date().toISOString(),
      });

      // Fetch student email and send notification
      try {
        const studentDoc = await getDoc(doc(db, 'users', essay.studentId));
        if (studentDoc.exists()) {
          const studentEmail = studentDoc.data().email;
          if (studentEmail) {
            await sendEmailNotification({
              to: studentEmail,
              subject: `Sua redação sobre "${essay.themeTitle}" foi corrigida!`,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #4f46e5;">Olá, ${essay.studentName}!</h2>
                  <p>Sua redação sobre o tema <strong>"${essay.themeTitle}"</strong> acabou de ser corrigida.</p>
                  <p>Sua nota final foi: <strong style="font-size: 24px; color: #4f46e5;">${totalScore}</strong></p>
                  <p>Acesse a plataforma para ver os comentários detalhados do corretor e o seu plano de reescrita.</p>
                  <a href="${window.location.origin}/student/essays" style="display: inline-block; background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 10px;">Ver Correção</a>
                </div>
              `
            });
          }
        }
      } catch (emailError) {
        console.error("Failed to send email notification", emailError);
      }

      navigate('/corrector');
    } catch (error) {
      console.error("Error saving correction", error);
      showToast("Erro ao salvar correção.", 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  if (!essay) return <div className="min-h-screen flex items-center justify-center">Redação não encontrada.</div>;

  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex justify-between items-center">
          <Link to="/corrector" className="flex items-center text-indigo-600 hover:text-indigo-800">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Voltar para a Fila
          </Link>
          <div className="flex space-x-3">
            <button
              onClick={handleFlagReview}
              disabled={flaggingReview || saving || savingDraft}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-red-700 bg-white hover:bg-red-50 disabled:opacity-50"
            >
              {flaggingReview ? <Loader2 className="animate-spin h-5 w-5" /> : 'Sinalizar Revisão'}
            </button>
            <button
              onClick={handleSaveDraft}
              disabled={savingDraft || saving || flaggingReview}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              {savingDraft ? <Loader2 className="animate-spin h-5 w-5" /> : 'Salvar Rascunho'}
            </button>
            <button
              onClick={handleSaveCorrection}
              disabled={saving || savingDraft || flaggingReview}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5" /> : <Save className="-ml-1 mr-2 h-5 w-5" />}
              Finalizar Correção
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left Column: Essay Text & Quick Tools */}
          <div className="xl:col-span-2 flex flex-col space-y-6">
            <div className="bg-white shadow sm:rounded-lg flex flex-col h-[calc(100vh-24rem)]">
              <div className="px-4 py-4 border-b border-gray-200 bg-gray-50 rounded-t-lg flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">{essay.themeTitle}</h3>
                  <p className="text-sm text-gray-500">Aluno: {essay.studentName}</p>
                </div>
                <button
                  onClick={handleVerifyRepertoire}
                  disabled={checkingRepertoire}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded shadow-sm text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  title="Verificar fatos e citações na web"
                >
                  {checkingRepertoire ? <Loader2 className="animate-spin h-4 w-4 mr-1" /> : <Search className="h-4 w-4 mr-1" />}
                  Checar Fatos
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <div 
                  ref={textRef}
                  onMouseUp={handleMouseUp}
                  className="prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed relative"
                >
                  {renderAnnotatedText()}
                  
                  {selectionRange && !showAnnotationInput && (
                    <div 
                      className="absolute z-10 transform -translate-x-1/2 -translate-y-full pb-2"
                      style={{ top: selectionRange.top, left: selectionRange.left }}
                    >
                      <button
                        onClick={() => setShowAnnotationInput(true)}
                        className="bg-gray-900 text-white px-3 py-1.5 rounded shadow-lg text-xs font-medium flex items-center hover:bg-gray-800"
                      >
                        <MessageSquare className="w-3 h-3 mr-1.5" />
                        Comentar
                      </button>
                    </div>
                  )}

                  {showAnnotationInput && selectionRange && (
                    <div 
                      className="absolute z-20 w-64 bg-white rounded-lg shadow-xl border border-gray-200 p-3 transform -translate-x-1/2 mt-2"
                      style={{ top: selectionRange.top + 20, left: selectionRange.left }}
                    >
                      <textarea
                        autoFocus
                        value={newAnnotationComment}
                        onChange={(e) => setNewAnnotationComment(e.target.value)}
                        placeholder="Digite seu comentário..."
                        className="w-full text-sm border-gray-300 rounded-md p-2 focus:ring-indigo-500 focus:border-indigo-500 mb-2"
                        rows={3}
                      />
                      <div className="flex justify-end space-x-2">
                        <button 
                          onClick={() => {
                            setShowAnnotationInput(false);
                            setSelectionRange(null);
                            setNewAnnotationComment('');
                            window.getSelection()?.removeAllRanges();
                          }}
                          className="px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded"
                        >
                          Cancelar
                        </button>
                        <button 
                          onClick={() => {
                            if (!newAnnotationComment.trim()) return;
                            const newAnn = {
                              id: Date.now().toString(),
                              start: selectionRange.start,
                              end: selectionRange.end,
                              text: selectionRange.text,
                              comment: newAnnotationComment
                            };
                            setAnnotations([...annotations, newAnn]);
                            setShowAnnotationInput(false);
                            setSelectionRange(null);
                            setNewAnnotationComment('');
                            window.getSelection()?.removeAllRanges();
                          }}
                          className="px-2 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded"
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
                      {annotations.map(ann => (
                        <div 
                          key={ann.id} 
                          className={`p-3 rounded-md border cursor-pointer transition-colors ${selectedAnnotationId === ann.id ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'}`}
                          onClick={() => setSelectedAnnotationId(ann.id)}
                        >
                          <p className="text-xs text-gray-500 italic mb-1">"{ann.text}"</p>
                          <p className="text-sm text-gray-900">{ann.comment}</p>
                          <div className="mt-2 flex justify-end">
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnnotations(annotations.filter(a => a.id !== ann.id));
                                if (selectedAnnotationId === ann.id) setSelectedAnnotationId(null);
                              }}
                              className="text-xs text-red-600 hover:text-red-800"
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
                  <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
                    <h4 className="text-sm font-semibold text-blue-900 mb-2 flex items-center">
                      <Search className="h-4 w-4 mr-1" /> Resultado da Checagem de Fatos
                    </h4>
                    <div className="text-sm text-blue-800 prose prose-sm">
                      <Markdown>{repertoireCheck}</Markdown>
                    </div>
                    <button onClick={() => setRepertoireCheck('')} className="mt-2 text-xs text-blue-600 hover:underline">Fechar</button>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Comment Generator */}
            <div className="bg-white shadow sm:rounded-lg p-4">
              <h4 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <MessageSquarePlus className="h-4 w-4 mr-2 text-indigo-500" />
                Gerador de Comentário Rápido (IA)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                <input
                  type="text"
                  placeholder="Cole o trecho com problema..."
                  value={snippet}
                  onChange={(e) => setSnippet(e.target.value)}
                  className="block w-full sm:text-sm border-gray-300 rounded-md border p-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <div className="flex space-x-2">
                  <input
                    type="text"
                    placeholder="Qual o erro? (ex: vírgula, fuga ao tema)"
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    className="block w-full sm:text-sm border-gray-300 rounded-md border p-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <button
                    onClick={handleGenerateComment}
                    disabled={generatingComment || !snippet.trim() || !issue.trim()}
                    className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {generatingComment ? <Loader2 className="animate-spin h-4 w-4" /> : 'Gerar'}
                  </button>
                </div>
              </div>
              {generatedComment && (
                <div className="bg-indigo-50 p-3 rounded-md border border-indigo-100 flex justify-between items-start">
                  <p className="text-sm text-indigo-900 mr-4">{generatedComment}</p>
                  <button
                    onClick={appendCommentToFeedback}
                    className="shrink-0 inline-flex items-center px-2 py-1 border border-indigo-200 text-xs font-medium rounded text-indigo-700 bg-white hover:bg-indigo-50"
                  >
                    <Copy className="h-3 w-3 mr-1" /> Adicionar ao Parecer
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: AI Assistant & Grading */}
          <div className="flex flex-col h-[calc(100vh-8rem)] space-y-4">
            
            {/* AI Assistant Panel */}
            <div className="bg-white shadow sm:rounded-lg flex-1 overflow-y-auto">
              <div className="px-4 py-4 border-b border-gray-200 bg-indigo-50 rounded-t-lg flex justify-between items-center sticky top-0">
                <h3 className="text-lg font-medium text-indigo-900 flex items-center">
                  <BrainCircuit className="mr-2 h-5 w-5 text-indigo-600" />
                  Assistente de IA
                </h3>
                {!aiAnalysis && (
                  <button
                    onClick={handleRunAI}
                    disabled={analyzing}
                    className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {analyzing ? 'Analisando...' : 'Gerar Pré-Correção'}
                  </button>
                )}
              </div>
              
              <div className="p-4">
                {!aiAnalysis && !analyzing && (
                  <p className="text-sm text-gray-500 text-center py-8">
                    Clique em "Gerar Pré-Correção" para obter sugestões da IA.
                  </p>
                )}
                {analyzing && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="animate-spin h-8 w-8 text-indigo-600 mb-4" />
                    <p className="text-sm text-gray-500">A IA está lendo e avaliando a redação...</p>
                  </div>
                )}
                {aiAnalysis && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2">Tese Extraída</h4>
                      <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded border border-gray-200">{aiAnalysis.thesis}</p>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2">Proposta de Intervenção</h4>
                      <div className="bg-gray-50 p-3 rounded border border-gray-200 text-sm space-y-2">
                        <p><span className="font-medium">Ação:</span> {aiAnalysis.intervention.acao}</p>
                        <p><span className="font-medium">Agente:</span> {aiAnalysis.intervention.agente}</p>
                        <p><span className="font-medium">Modo/Meio:</span> {aiAnalysis.intervention.modoMeio}</p>
                        <p><span className="font-medium">Efeito:</span> {aiAnalysis.intervention.efeito}</p>
                        <p><span className="font-medium">Detalhamento:</span> {aiAnalysis.intervention.detalhamento}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Grading Panel */}
            <div className="bg-white shadow sm:rounded-lg shrink-0">
              <div className="px-4 py-4 border-b border-gray-200 bg-gray-50 rounded-t-lg flex justify-between items-center">
                <h3 className="text-lg font-medium text-gray-900">Grade de Correção</h3>
                <span className="text-2xl font-bold text-indigo-600">{totalScore}</span>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map(c => (
                    <div key={c}>
                      <label className="block text-xs font-medium text-gray-700 text-center mb-1">C{c}</label>
                      <select
                        value={scores[`c${c}` as keyof typeof scores]}
                        onChange={(e) => handleScoreChange(`c${c}`, e.target.value)}
                        className="block w-full pl-3 pr-8 py-1.5 text-sm border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-md border"
                      >
                        <option value="0">0</option>
                        <option value="40">40</option>
                        <option value="80">80</option>
                        <option value="120">120</option>
                        <option value="160">160</option>
                        <option value="200">200</option>
                      </select>
                    </div>
                  ))}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Parecer Final</label>
                  <textarea
                    rows={6}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border border-gray-300 rounded-md p-2"
                    placeholder="Escreva o feedback final para o aluno..."
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
