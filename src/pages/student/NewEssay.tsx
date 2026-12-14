import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import {
  transcribeMedia,
  analyzeEssayDraft,
  checkGrammar,
  evaluateEssay,
} from '../../services/ai';
import { estimateEnemLines, prepareMediaForUpload } from '../../lib/enem/mediaUtils';
import type { Correction, Essay, GrammarMatch, Theme } from '../../types';
import {
  ArrowLeft,
  Send,
  Loader2,
  Camera,
  RefreshCw,
  CheckSquare,
  Clock,
  Play,
  CheckCircle,
  BookOpen,
  Sparkles,
  ChevronDown,
  FileText,
  Trash2,
} from 'lucide-react';
import { useToast } from '../../components/Toast';
import { PdfPreview } from '../../components/PdfPreview';

const MAX_ESSAY_CHARS = 15000;

export default function NewEssay() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const location = useLocation();

  const state = (location.state || {}) as { themeId?: string; rewriteOf?: string };
  const initialThemeId = state.themeId || '';
  const rewriteOf = state.rewriteOf || null;

  const [themes, setThemes] = useState<Theme[]>([]);
  const [themesLoading, setThemesLoading] = useState(true);
  const [selectedTheme, setSelectedTheme] = useState(initialThemeId);
  const [text, setText] = useState('');
  const [submittingMode, setSubmittingMode] = useState<'human' | 'ai_instant' | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const [mediaPreview, setMediaPreview] = useState<{ dataUrl: string; mimeType: string; name: string } | null>(
    null
  );
  const [showMotivatorsDrawer, setShowMotivatorsDrawer] = useState(false);

  const [step, setStep] = useState<'select' | 'prep' | 'write' | 'success'>(
    initialThemeId ? 'prep' : 'select'
  );
  const [activeTab, setActiveTab] = useState<'new' | 'old'>('new');
  const [originalEssay, setOriginalEssay] = useState<Essay | null>(null);
  const [originalCorrection, setOriginalCorrection] = useState<Partial<Correction> | null>(null);

  const [manualChecklist, setManualChecklist] = useState({
    theme: false,
    thesis: false,
    arguments: false,
    proposal: false,
  });

  const [timeElapsed, setTimeElapsed] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const [wordCount, setWordCount] = useState(0);
  const [paragraphCount, setParagraphCount] = useState(0);
  const [estimatedLines, setEstimatedLines] = useState(0);
  const [repeatedWords, setRepeatedWords] = useState<Record<string, number>>({});
  const [grammarErrors, setGrammarErrors] = useState<GrammarMatch[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<{
    isAppropriate?: boolean;
    checklist?: {
      hasTheme: boolean;
      hasThesis: boolean;
      hasArguments: boolean;
      hasProposal: boolean;
    };
    highlights?: Array<{ type: string; text: string }>;
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const draftRestoredRef = useRef<string>('');

  useEffect(() => {
    const fetchThemes = async () => {
      try {
        const q = query(collection(db, 'themes'), where('active', '==', true));
        const snapshot = await getDocs(q);
        setThemes(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) })));
      } catch (err) {
        console.error('Failed to load themes:', err);
        showToast('Erro ao carregar temas ativos.', 'error');
      } finally {
        setThemesLoading(false);
      }
    };
    fetchThemes();
  }, [showToast]);

  // Restaurar rascunho local quando tema for selecionado
  useEffect(() => {
    if (!userProfile?.uid || !selectedTheme || rewriteOf) return;
    const key = `enem_draft_${userProfile.uid}_${selectedTheme}`;
    if (draftRestoredRef.current === key) return;
    draftRestoredRef.current = key;

    try {
      const saved = localStorage.getItem(key);
      if (saved && !text.trim()) {
        setText(saved);
        showToast('Rascunho anterior restaurado automaticamente.', 'info');
      }
    } catch {
      // Ignore storage failures
    }
  }, [userProfile?.uid, selectedTheme, rewriteOf, text, showToast]);

  // Auto-save do rascunho local
  useEffect(() => {
    if (!userProfile?.uid || !selectedTheme || step !== 'write') return;
    const key = `enem_draft_${userProfile.uid}_${selectedTheme}`;
    const timer = setTimeout(() => {
      try {
        if (text.trim()) localStorage.setItem(key, text);
        else localStorage.removeItem(key);
      } catch {
        // Ignore quota errors
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [text, userProfile?.uid, selectedTheme, step]);

  // Métricas locais + verificação gramatical + análise de estrutura com AbortController e cleanup
  useEffect(() => {
    const words = text.trim().split(/\s+/).filter((w) => w.length > 0);
    setWordCount(words.length);
    setParagraphCount(text.split(/\n+/).filter((p) => p.trim().length > 0).length);
    setEstimatedLines(estimateEnemLines(text));

    const stopWords = new Set([
      'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
      'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'que', 'e', 'ou', 'mas',
      'como', 'se', 'não', 'mais', 'ao', 'aos', 'pelo', 'pela', 'pelos', 'pelas',
      'são', 'ser', 'sua', 'seu', 'suas', 'seus', 'isso', 'este', 'esta',
    ]);
    const wordCounts: Record<string, number> = {};
    words.forEach((w) => {
      const cleanWord = w.toLowerCase().replace(/[.,!?;:()"]/g, '');
      if (cleanWord.length > 3 && !stopWords.has(cleanWord)) {
        wordCounts[cleanWord] = (wordCounts[cleanWord] || 0) + 1;
      }
    });
    setRepeatedWords(
      Object.fromEntries(Object.entries(wordCounts).filter(([, count]) => count > 3))
    );

    if (step !== 'write') return;

    const ltController = new AbortController();
    const ltTimer = setTimeout(async () => {
      if (text.trim().length > 15) {
        try {
          const data = await checkGrammar(text, ltController.signal);
          setGrammarErrors(data.matches || []);
        } catch (err) {
          if ((err as { name?: string })?.name !== 'AbortError') {
            console.error('Grammar check error:', err);
          }
        }
      } else {
        setGrammarErrors([]);
      }
    }, 1500);

    const aiController = new AbortController();
    const aiTimer = setTimeout(async () => {
      if (text.trim().length > 60) {
        setIsAnalyzing(true);
        try {
          const activeThemeData = themes.find((t) => t.id === selectedTheme);
          const analysis = await analyzeEssayDraft(
            text,
            activeThemeData?.prompt || '',
            aiController.signal
          );
          if (analysis) {
            setAiAnalysis(analysis);
          }
        } catch (err) {
          if ((err as { name?: string })?.name !== 'AbortError') {
            console.error('Draft analysis error:', err);
          }
        } finally {
          setIsAnalyzing(false);
        }
      } else {
        setAiAnalysis(null);
      }
    }, 4000);

    return () => {
      clearTimeout(ltTimer);
      clearTimeout(aiTimer);
      ltController.abort();
      aiController.abort();
    };
  }, [text, selectedTheme, themes, step]);

  // Busca da redação original em modo Reescrita (usando getDoc direto para respeitar Firestore Rules)
  useEffect(() => {
    const fetchOriginalData = async () => {
      if (!rewriteOf || !userProfile?.uid) return;
      try {
        const essaySnap = await getDoc(doc(db, 'essays', rewriteOf));
        if (essaySnap.exists()) {
          const essayData = { id: essaySnap.id, ...(essaySnap.data() as Omit<Essay, 'id'>) };
          setOriginalEssay(essayData);

          const directCorrSnap = await getDoc(doc(db, 'corrections', rewriteOf));
          if (directCorrSnap.exists()) {
            setOriginalCorrection({
              id: directCorrSnap.id,
              ...(directCorrSnap.data() as Omit<Correction, 'id'>),
            });
          } else {
            try {
              const corrQ = query(
                collection(db, 'corrections'),
                where('essayId', '==', rewriteOf),
                where('studentId', '==', userProfile.uid)
              );
              const corrSnapshot = await getDocs(corrQ);
              if (!corrSnapshot.empty) {
                setOriginalCorrection({
                  id: corrSnapshot.docs[0].id,
                  ...(corrSnapshot.docs[0].data() as Omit<Correction, 'id'>),
                });
              } else if (essayData.feedback) {
                setOriginalCorrection({
                  feedback: essayData.feedback,
                  annotations: essayData.annotations,
                });
              }
            } catch {
              if (essayData.feedback) {
                setOriginalCorrection({
                  feedback: essayData.feedback,
                  annotations: essayData.annotations,
                });
              }
            }
          }
        }
      } catch (error) {
        console.error('Error fetching original essay data:', error);
      }
    };
    fetchOriginalData();
  }, [rewriteOf, userProfile?.uid]);

  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => {
      setTimeElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s
        .toString()
        .padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (backdropRef.current) {
      backdropRef.current.scrollTop = e.currentTarget.scrollTop;
      backdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  const renderHighlightedText = () => {
    if (!text) return null;
    const ranges: { start: number; end: number; type: string; color: string }[] = [];

    if (aiAnalysis?.highlights) {
      aiAnalysis.highlights.forEach((h) => {
        if (!h?.text) return;
        const index = text.indexOf(h.text);
        if (index !== -1) {
          let color = 'bg-yellow-200/70';
          if (h.type === 'tese') color = 'bg-blue-200/70';
          if (h.type === 'repertorio') color = 'bg-purple-200/70';
          if (h.type === 'argumento') color = 'bg-green-200/70';
          if (h.type === 'intervencao') color = 'bg-pink-200/70';
          ranges.push({ start: index, end: index + h.text.length, type: h.type, color });
        }
      });
    }

    if (grammarErrors.length > 0) {
      grammarErrors.forEach((err) => {
        if (typeof err.offset === 'number' && typeof err.length === 'number') {
          ranges.push({
            start: err.offset,
            end: err.offset + err.length,
            type: 'grammar',
            color: 'bg-red-200/70 border-b-2 border-red-500',
          });
        }
      });
    }

    ranges.sort((a, b) => a.start - b.start);

    const nonOverlapping: typeof ranges = [];
    let lastEnd = 0;
    for (const r of ranges) {
      if (r.start >= lastEnd && r.end <= text.length) {
        nonOverlapping.push(r);
        lastEnd = r.end;
      }
    }

    const elements: React.ReactNode[] = [];
    let currentIndex = 0;
    nonOverlapping.forEach((r, i) => {
      if (r.start > currentIndex) {
        elements.push(<span key={`t-${i}`}>{text.slice(currentIndex, r.start)}</span>);
      }
      elements.push(
        <span key={`h-${i}`} className={`${r.color} rounded-xs`}>
          {text.slice(r.start, r.end)}
        </span>
      );
      currentIndex = r.end;
    });

    if (currentIndex < text.length) {
      elements.push(<span key="t-end">{text.slice(currentIndex)}</span>);
    }

    return elements;
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsTranscribing(true);
    try {
      const prepared = await prepareMediaForUpload(file);
      setMediaPreview({
        dataUrl: prepared.dataUrl,
        mimeType: prepared.mimeType,
        name: prepared.fileName,
      });

      const transcribedText = await transcribeMedia(prepared.base64, prepared.mimeType);
      if (transcribedText) {
        setText((prev) => {
          const combined = prev.trim() ? `${prev.trim()}\n\n${transcribedText}` : transcribedText;
          return combined.slice(0, MAX_ESSAY_CHARS);
        });
        showToast('Folha transcrita! Confira o texto antes de enviar.', 'success');
      } else {
        showToast('Não foi possível extrair texto legível do arquivo.', 'error');
      }
    } catch (error) {
      console.error('Transcription failed:', error);
      showToast(
        error instanceof Error ? error.message : 'Erro ao processar arquivo.',
        'error'
      );
    } finally {
      setIsTranscribing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearDraftStorage = () => {
    if (!userProfile?.uid || !selectedTheme) return;
    try {
      localStorage.removeItem(`enem_draft_${userProfile.uid}_${selectedTheme}`);
    } catch {
      // Ignore
    }
  };

  const handleSubmitEssay = async (mode: 'human' | 'ai_instant') => {
    if (!selectedTheme || !text.trim() || !userProfile) return;
    const theme = themes.find((t) => t.id === selectedTheme);
    if (!theme) {
      showToast('Tema selecionado não encontrado. Recarregue a página.', 'error');
      return;
    }

    if (text.length > MAX_ESSAY_CHARS) {
      showToast(`O texto excede o limite de ${MAX_ESSAY_CHARS} caracteres.`, 'error');
      return;
    }

    setSubmittingMode(mode);
    setIsTimerRunning(false);

    try {
      const docRef = await addDoc(collection(db, 'essays'), {
        studentId: userProfile.uid,
        studentName: userProfile.name,
        themeId: theme.id,
        themeTitle: theme.title,
        text: text.trim(),
        status: 'pending',
        gradingMode: mode,
        submittedAt: new Date().toISOString(),
        rewriteOf,
        timeSpent: timeElapsed,
      });

      if (mode === 'human') {
        clearDraftStorage();
        setStep('success');
        return;
      }

      // Modo Treino Instantâneo IA (Motor Neuro-Simbólico ENEM 2025)
      const evalRes = await evaluateEssay({
        essayId: docRef.id,
        modalidade: 'text',
        text: text.trim(),
        themeTitle: theme.title,
        themePrompt: theme.prompt,
        motivatingTexts: theme.motivatingTexts || '',
        mode: 'instant',
      });

      if (!evalRes.persistedByServer) {
        const cleanAiAnalysis = JSON.parse(JSON.stringify(evalRes.legacyAnalysis));
        const cleanGradingResult = JSON.parse(JSON.stringify(evalRes.resultado));
        await updateDoc(doc(db, 'essays', docRef.id), {
          status: 'graded',
          gradedBy: 'ai',
          scores: evalRes.legacyAnalysis.competencies,
          totalScore: evalRes.resultado.nota_total,
          feedback: evalRes.legacyAnalysis.feedback,
          aiAnalysis: cleanAiAnalysis,
          gradingResult: cleanGradingResult,
          gradedAt: new Date().toISOString(),
        });
      }

      clearDraftStorage();
      showToast('Correção instantânea concluída!', 'success');
      navigate(`/student/essay/${docRef.id}`);
    } catch (error) {
      console.error('Error submitting essay:', error);
      showToast(
        error instanceof Error ? error.message : 'Erro ao enviar redação.',
        'error'
      );
      setIsTimerRunning(true);
    } finally {
      setSubmittingMode(null);
    }
  };

  const activeTheme = themes.find((t) => t.id === selectedTheme);
  const inappropriateLanguage = aiAnalysis?.isAppropriate === false;
  const aiChecklist = aiAnalysis?.checklist;

  if (step === 'success') {
    return (
      <div className="bg-gray-50 min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-green-100 w-24 h-24 rounded-full flex items-center justify-center mb-6">
          <CheckCircle className="w-12 h-12 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Redação Enviada!</h1>
        <p className="text-gray-600 mb-8 max-w-xs">
          Sua redação entrou na fila de correção humana. Você será notificado assim que a nota sair.
        </p>
        <div className="space-y-3 w-full max-w-xs">
          <Link
            to="/student/essays"
            className="w-full flex justify-center items-center px-4 py-3 text-sm font-bold rounded-xl shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 transition"
          >
            Ver Histórico
          </Link>
          <Link
            to="/student/study"
            className="w-full flex justify-center items-center px-4 py-3 border border-indigo-200 text-sm font-bold rounded-xl text-indigo-700 bg-white hover:bg-indigo-50 transition"
          >
            Continuar Estudando
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => {
              if (step === 'write') setStep('prep');
              else if (step === 'prep' && !initialThemeId) setStep('select');
              else navigate('/student');
            }}
            aria-label="Voltar"
            className="mr-4 text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">
            {step === 'select' ? 'Escolher Tema' : step === 'prep' ? 'Preparação' : 'Escrevendo'}
          </h1>
        </div>

        {step === 'write' && (
          <div className="flex items-center gap-2">
            {activeTheme?.motivatingTexts && (
              <button
                type="button"
                onClick={() => setShowMotivatorsDrawer((v) => !v)}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 transition"
              >
                <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                Motivadores
                <ChevronDown
                  className={`w-3.5 h-3.5 ml-1 transition-transform ${
                    showMotivatorsDrawer ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
            <div className="flex items-center bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg font-mono font-bold text-sm">
              <Clock className="w-4 h-4 mr-2" />
              {formatTime(timeElapsed)}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Motivators Drawer during writing */}
      {step === 'write' && showMotivatorsDrawer && activeTheme && (
        <div className="bg-indigo-50 border-b border-indigo-100 px-4 py-4">
          <div className="max-w-5xl mx-auto">
            <p className="text-xs font-black uppercase tracking-wider text-indigo-700 mb-2">
              Textos Motivadores — {activeTheme.title}
            </p>
            <p className="text-sm text-indigo-950 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto bg-white p-4 rounded-2xl border border-indigo-100">
              {activeTheme.motivatingTexts}
            </p>
          </div>
        </div>
      )}

      <div className="flex-1 p-4 flex flex-col max-w-6xl mx-auto w-full">
        {/* STEP 1: SELECT THEME */}
        {step === 'select' && (
          <div className="space-y-6 max-w-xl mx-auto w-full py-8">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
              <label htmlFor="theme" className="block text-sm font-bold text-gray-700 mb-4">
                Qual tema você quer treinar hoje?
              </label>
              {themesLoading ? (
                <div className="flex items-center text-sm text-gray-500 py-3">
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Carregando temas disponíveis...
                </div>
              ) : (
                <select
                  id="theme"
                  value={selectedTheme}
                  onChange={(e) => setSelectedTheme(e.target.value)}
                  className="block w-full pl-4 pr-10 py-4 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-2xl border bg-gray-50 transition-all"
                >
                  <option value="">Selecione um tema...</option>
                  {themes.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => setStep('prep')}
              disabled={!selectedTheme || themesLoading}
              className="w-full flex justify-center items-center px-4 py-5 text-lg font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-[0.98]"
            >
              Avançar para Preparação
            </button>
          </div>
        )}

        {/* STEP 2: PREPARATION */}
        {step === 'prep' && themesLoading && (
          <div className="flex-1 flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          </div>
        )}

        {step === 'prep' && !themesLoading && !activeTheme && (
          <div className="max-w-md mx-auto bg-white rounded-3xl p-8 text-center shadow-sm border border-gray-100 my-12">
            <p className="text-gray-700 font-bold mb-4">Tema indisponível ou inativo.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedTheme('');
                setStep('select');
              }}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold"
            >
              Escolher outro tema
            </button>
          </div>
        )}

        {step === 'prep' && activeTheme && (
          <div className="space-y-6 flex-1 flex flex-col max-w-4xl mx-auto w-full py-4">
            {rewriteOf && (
              <div className="bg-blue-50 border-l-4 border-blue-500 p-5 rounded-r-2xl shadow-sm">
                <div className="flex">
                  <RefreshCw className="h-6 w-6 text-blue-500 shrink-0" />
                  <div className="ml-4">
                    <p className="text-base text-blue-800 font-bold">Reescrita de Redação</p>
                    <p className="text-sm text-blue-600 mt-1">
                      Aplique o feedback recebido na versão anterior para elevar sua nota.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                  <h2 className="font-bold text-gray-900 mb-4 leading-tight text-xl">
                    {activeTheme.title}
                  </h2>
                  <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100">
                    <p className="text-sm text-indigo-900 leading-relaxed whitespace-pre-wrap">
                      <strong className="block mb-2 text-indigo-700 text-base">Proposta:</strong>
                      {activeTheme.prompt}
                    </p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                  <h3 className="font-bold text-gray-900 mb-3 flex items-center">
                    <BookOpen className="w-5 h-5 text-indigo-500 mr-2" />
                    Textos Motivadores
                  </h3>
                  {activeTheme.motivatingTexts ? (
                    <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto pr-2">
                      {activeTheme.motivatingTexts}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 italic">
                      Este tema não possui textos motivadores extras cadastrados. Use a proposta acima
                      para construir seu projeto de texto.
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center">
                  <CheckSquare className="w-5 h-5 text-indigo-500 mr-2" />
                  Checklist de Planejamento
                </h3>
                <p className="text-xs text-gray-500 mb-6">
                  Antes de começar a escrever, confirme os pontos essenciais para evitar tangenciamento.
                </p>

                <div className="space-y-4 flex-1">
                  {[
                    {
                      key: 'theme' as const,
                      title: 'Compreensão do Tema',
                      desc: 'Li o recorte temático e os motivadores.',
                    },
                    {
                      key: 'thesis' as const,
                      title: 'Tese Clara',
                      desc: 'Defini qual será meu posicionamento principal.',
                    },
                    {
                      key: 'arguments' as const,
                      title: 'Argumentos e Repertório',
                      desc: 'Planejei meus 2 argumentos e repertório legitimado.',
                    },
                    {
                      key: 'proposal' as const,
                      title: 'Proposta de Intervenção',
                      desc: 'Defini agente, ação, meio/modo, efeito e detalhamento.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start space-x-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 cursor-pointer transition-all group"
                    >
                      <input
                        type="checkbox"
                        checked={manualChecklist[item.key]}
                        onChange={(e) =>
                          setManualChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="mt-1 w-6 h-6 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="block text-base font-bold text-gray-900 group-hover:text-indigo-600">
                          {item.title}
                        </span>
                        <span className="block text-sm text-gray-500">{item.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStep('write');
                    setIsTimerRunning(true);
                  }}
                  className="w-full flex justify-center items-center px-4 py-5 text-lg font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-all active:scale-[0.98] mt-8"
                >
                  <Play className="w-5 h-5 mr-2" />
                  Começar a Escrever
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: WRITING */}
        {step === 'write' && (
          <div className="flex-1 flex flex-col lg:flex-row gap-6 h-full min-h-0">
            <div
              className={`flex-1 flex flex-col bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden ${
                rewriteOf ? 'lg:w-2/3' : 'w-full'
              }`}
            >
              {rewriteOf && (
                <div className="flex lg:hidden border-b border-gray-100 bg-gray-50">
                  <button
                    type="button"
                    onClick={() => setActiveTab('new')}
                    className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider ${
                      activeTab === 'new'
                        ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                        : 'text-gray-400'
                    }`}
                  >
                    Nova Versão
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('old')}
                    className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider ${
                      activeTab === 'old'
                        ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                        : 'text-gray-400'
                    }`}
                  >
                    Versão Anterior
                  </button>
                </div>
              )}

              {activeTab === 'new' && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Toolbar */}
                  <div className="p-4 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3 bg-gray-50">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {paragraphCount} parágrafos
                      </span>
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {wordCount} palavras
                      </span>
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          estimatedLines > 0 && estimatedLines < 8
                            ? 'text-amber-600'
                            : estimatedLines > 30
                            ? 'text-rose-600'
                            : 'text-gray-500'
                        }`}
                      >
                        ~{estimatedLines} linhas (ENEM: 8–30)
                      </span>
                      <span className="text-xs font-bold text-gray-400">
                        {text.length}/{MAX_ESSAY_CHARS}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {text.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setText('');
                            clearDraftStorage();
                            setMediaPreview(null);
                          }}
                          title="Limpar rascunho"
                          className="inline-flex items-center px-3 py-2 rounded-xl text-xs font-bold text-gray-500 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleMediaUpload}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isTranscribing || submittingMode !== null}
                        className="inline-flex items-center px-4 py-2 border border-indigo-200 shadow-xs text-xs font-bold rounded-xl text-indigo-700 bg-white hover:bg-indigo-50 disabled:opacity-50 transition-all"
                      >
                        {isTranscribing ? (
                          <>
                            <Loader2 className="animate-spin mr-2 h-4 w-4" /> Lendo folha...
                          </>
                        ) : (
                          <>
                            <Camera className="mr-2 h-4 w-4" /> Foto ou PDF (OCR)
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {mediaPreview && (
                    <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-indigo-800 flex items-center truncate">
                        <FileText className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                        Arquivo anexado para OCR: {mediaPreview.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMediaPreview(null)}
                        className="text-xs font-bold text-indigo-600 hover:underline shrink-0"
                      >
                        Ocultar prévia
                      </button>
                    </div>
                  )}

                  {mediaPreview && (
                    <div className="p-4 bg-gray-100 border-b border-gray-200 max-h-64 overflow-y-auto">
                      {mediaPreview.mimeType === 'application/pdf' ? (
                        <PdfPreview src={mediaPreview.dataUrl} />
                      ) : (
                        <img
                          src={mediaPreview.dataUrl}
                          alt="Folha manuscrita"
                          className="max-h-56 mx-auto rounded-lg shadow-xs"
                        />
                      )}
                    </div>
                  )}

                  <div className="flex-1 flex overflow-hidden min-h-[380px]">
                    {/* Editor */}
                    <div className="relative flex-1 w-full min-h-[380px]">
                      <div
                        ref={backdropRef}
                        className="absolute inset-0 p-6 sm:p-8 text-lg font-serif leading-relaxed whitespace-pre-wrap break-words text-transparent pointer-events-none overflow-y-auto"
                        aria-hidden="true"
                      >
                        {renderHighlightedText()}
                      </div>
                      <textarea
                        value={text}
                        maxLength={MAX_ESSAY_CHARS}
                        onChange={(e) => setText(e.target.value)}
                        onScroll={handleScroll}
                        className="absolute inset-0 w-full h-full min-h-[380px] p-6 sm:p-8 resize-none focus:outline-none text-gray-800 leading-relaxed text-lg font-serif bg-transparent overflow-y-auto"
                        placeholder="Comece a digitar sua redação aqui (ou envie uma foto/PDF da folha manuscrita)..."
                      />
                    </div>

                    {/* Side Real-time Analysis */}
                    <div className="hidden md:flex bg-gray-50 p-4 border-l border-gray-200 w-64 flex-col overflow-y-auto">
                      <h3 className="font-bold text-gray-900 mb-4 text-sm">
                        Análise em Tempo Real
                      </h3>

                      {inappropriateLanguage && (
                        <div className="bg-red-100 text-red-800 p-3 rounded-xl text-xs mb-4 font-medium">
                          Linguagem inadequada detectada. Revise seu texto antes de enviar.
                        </div>
                      )}

                      <div className="mb-6">
                        <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                          Estrutura Detectada
                        </h4>
                        <div className="space-y-2">
                          {[
                            { label: 'Tema', ok: Boolean(aiChecklist?.hasTheme) },
                            { label: 'Tese', ok: Boolean(aiChecklist?.hasThesis) },
                            { label: 'Argumentos', ok: Boolean(aiChecklist?.hasArguments) },
                            { label: 'Intervenção', ok: Boolean(aiChecklist?.hasProposal) },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className={`flex items-center text-sm ${
                                row.ok ? 'text-green-600 font-semibold' : 'text-gray-400'
                              }`}
                            >
                              <CheckCircle className="w-4 h-4 mr-2" /> {row.label}
                            </div>
                          ))}
                        </div>
                      </div>

                      {Object.keys(repeatedWords).length > 0 && (
                        <div className="mb-6">
                          <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Palavras Repetidas
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(repeatedWords).map(([word, count]) => (
                              <span
                                key={word}
                                className="bg-orange-100 text-orange-800 px-2 py-1 rounded-md text-xs font-medium"
                              >
                                {word} ({count}x)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {grammarErrors.length > 0 && (
                        <div>
                          <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                            Gramática ({grammarErrors.length})
                          </h4>
                          <div className="space-y-2">
                            {grammarErrors.slice(0, 5).map((err, i) => (
                              <div
                                key={i}
                                className="bg-red-50 p-2 rounded-lg text-xs text-red-800 border border-red-100"
                              >
                                <span className="font-bold line-through mr-1">
                                  {text.slice(err.offset, err.offset + err.length)}
                                </span>
                                {err.replacements?.[0]?.value && (
                                  <span className="font-bold text-green-700 mr-1">
                                    → {err.replacements[0].value}
                                  </span>
                                )}
                                <p className="mt-1 opacity-80">{err.message}</p>
                              </div>
                            ))}
                            {grammarErrors.length > 5 && (
                              <p className="text-xs text-gray-500 italic">
                                + {grammarErrors.length - 5} alertas
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {isAnalyzing && (
                        <div className="mt-auto flex items-center justify-center text-xs text-gray-400 pt-4">
                          <Loader2 className="w-3 h-3 animate-spin mr-2" /> Analisando estrutura...
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dual Submit Bar */}
                  <div className="p-4 border-t border-gray-100 bg-gray-50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSubmitEssay('ai_instant')}
                      disabled={submittingMode !== null || !text.trim() || isTranscribing}
                      className="w-full flex justify-center items-center px-4 py-3.5 text-sm sm:text-base font-bold rounded-2xl shadow-md text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 transition-all active:scale-[0.99]"
                    >
                      {submittingMode === 'ai_instant' ? (
                        <>
                          <Loader2 className="animate-spin mr-2 h-5 w-5" /> Avaliando (ENEM 2025)...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-5 w-5" /> Corrigir Agora com IA
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSubmitEssay('human')}
                      disabled={submittingMode !== null || !text.trim() || isTranscribing}
                      className="w-full flex justify-center items-center px-4 py-3.5 text-sm sm:text-base font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-[0.99]"
                    >
                      {submittingMode === 'human' ? (
                        <>
                          <Loader2 className="animate-spin mr-2 h-5 w-5" /> Enviando...
                        </>
                      ) : (
                        <>
                          <Send className="mr-2 h-5 w-5" /> Enviar para Corretor
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {rewriteOf && activeTab === 'old' && (
                <div className="lg:hidden flex-1 overflow-y-auto p-4 space-y-6 bg-gray-50">
                  <div>
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                      Texto Original
                    </h4>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap italic">
                      {originalEssay?.text}
                    </div>
                  </div>
                  {originalCorrection && (
                    <div>
                      <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">
                        Feedback do Corretor
                      </h4>
                      <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 text-sm text-indigo-900 leading-relaxed whitespace-pre-wrap">
                        {originalCorrection.feedback}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {rewriteOf && (
              <div className="hidden lg:flex lg:w-1/3 flex-col bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden h-full">
                <div className="bg-indigo-600 px-4 py-4 text-white">
                  <h3 className="font-bold text-sm flex items-center">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Guia de Reescrita
                  </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50">
                  <div>
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                      Texto Original
                    </h4>
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap italic font-serif">
                      {originalEssay?.text || 'Carregando redação original...'}
                    </div>
                  </div>

                  {originalCorrection && (
                    <div className="space-y-4">
                      <div>
                        <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">
                          Feedback Recebido
                        </h4>
                        <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 text-sm text-indigo-900 leading-relaxed whitespace-pre-wrap">
                          {originalCorrection.feedback}
                        </div>
                      </div>

                      {originalCorrection.annotations && originalCorrection.annotations.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Comentários Específicos
                          </h4>
                          {originalCorrection.annotations.map((ann, idx) => (
                            <div
                              key={idx}
                              className="bg-white p-3 rounded-2xl border border-gray-100 shadow-xs"
                            >
                              <p className="text-[11px] text-gray-400 italic mb-1">“{ann.text}”</p>
                              <p className="text-xs text-gray-700 font-medium">{ann.comment}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
