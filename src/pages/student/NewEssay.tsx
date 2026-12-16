import React, { useState, useEffect, useRef, useId } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import {
  transcribeMedia,
  analyzeEssayDraft,
  checkGrammar,
} from '../../services/ai';
import {
  ApiQuotaError,
  fetchBillingMe,
  resolveClientBilling,
  submitHumanEssay,
  submitInstantEssay,
} from '../../services/billing';
import { estimateEnemLines, prepareMediaForUpload } from '../../lib/enem/mediaUtils';
import type { Correction, Essay, GrammarMatch, Theme, UserBilling } from '../../types';
import {
  Send,
  Camera,
  RefreshCw,
  CheckSquare,
  Clock,
  Play,
  CheckCircle2,
  BookOpen,
  Sparkles,
  ChevronDown,
  FileText,
  Trash2,
  Check,
  PanelRightOpen,
  SpellCheck,
} from 'lucide-react';
import { useToast } from '../../components/Toast';
import { PdfPreview } from '../../components/PdfPreview';
import { UpgradeModal } from '../../components/UpgradeModal';
import { buttonStyles } from '../../lib/design/styles';
import { THEME_AXES, DIFFICULTY_META } from '../../lib/design/tokens';
import { pluralize } from '../../lib/text/pluralize';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert, EmptyState, LoadingState } from '../../components/ui/States';
import { SearchInput } from '../../components/ui/FormField';
import {
  DEV_PREVIEW_CORRECTION,
  DEV_PREVIEW_ESSAYS,
  DEV_PREVIEW_THEMES,
  isDevStudentPreview,
} from '../../lib/devPreview';

const MAX_ESSAY_CHARS = 15000;

export default function NewEssay() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const location = useLocation();
  const themeSelectId = useId();

  const state = (location.state || {}) as { themeId?: string; rewriteOf?: string };
  const initialThemeId = state.themeId || '';
  const rewriteOf = state.rewriteOf || null;

  const [themes, setThemes] = useState<Theme[]>([]);
  const [themesLoading, setThemesLoading] = useState(true);
  const [selectedTheme, setSelectedTheme] = useState(initialThemeId);
  const [themeSearch, setThemeSearch] = useState('');
  const [themeAxisFilter, setThemeAxisFilter] = useState('Todos');
  const [text, setText] = useState('');
  const [submittingMode, setSubmittingMode] = useState<'human' | 'ai_instant' | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [upgradeReason, setUpgradeReason] = useState<'ai' | 'human' | 'daily_limit' | null>(null);

  const [mediaPreview, setMediaPreview] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [showMotivatorsDrawer, setShowMotivatorsDrawer] = useState(false);
  const [showInspector, setShowInspector] = useState(true);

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
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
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
    setBilling(resolveClientBilling(userProfile?.billing));
  }, [userProfile?.billing]);

  useEffect(() => {
    if (!userProfile?.uid || (import.meta.env.DEV && isDevStudentPreview())) return;
    let active = true;
    fetchBillingMe()
      .then((res) => {
        if (active) setBilling(res.billing);
      })
      .catch(() => {
        // Fallback silencioso
      });
    return () => {
      active = false;
    };
  }, [userProfile?.uid]);

  useEffect(() => {
    const fetchThemes = async () => {
      if (import.meta.env.DEV && isDevStudentPreview()) {
        setThemes(DEV_PREVIEW_THEMES);
        setThemesLoading(false);
        return;
      }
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

  // Métricas locais instantâneas e gratuitas (sem disparos automáticos de API durante a digitação)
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
  }, [text]);

  // Busca da redação original em modo Reescrita
  useEffect(() => {
    const fetchOriginalData = async () => {
      if (!rewriteOf || !userProfile?.uid) return;
      if (import.meta.env.DEV && isDevStudentPreview()) {
        const orig = DEV_PREVIEW_ESSAYS.find((e) => e.id === rewriteOf) || null;
        setOriginalEssay(orig);
        if (orig) {
          setOriginalCorrection(
            orig.id === DEV_PREVIEW_CORRECTION.essayId
              ? DEV_PREVIEW_CORRECTION
              : { feedback: orig.feedback || '', annotations: orig.annotations || [] }
          );
        }
        return;
      }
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
          let color = 'bg-amber-200/70';
          if (h.type === 'tese') color = 'bg-indigo-200/70';
          if (h.type === 'repertorio') color = 'bg-sky-200/70';
          if (h.type === 'argumento') color = 'bg-emerald-200/70';
          if (h.type === 'intervencao') color = 'bg-amber-200/70';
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
            color: 'bg-rose-200/70 border-b-2 border-rose-500',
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
      if (error instanceof ApiQuotaError) {
        setUpgradeReason('daily_limit');
      }
      showToast(
        error instanceof Error ? error.message : 'Erro ao processar arquivo.',
        'error'
      );
    } finally {
      setIsTranscribing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRunDraftAnalysis = async () => {
    if (text.trim().length <= 60) {
      showToast('Escreva pelo menos 60 caracteres para analisar a estrutura.', 'info');
      return;
    }
    setIsAnalyzing(true);
    try {
      const activeThemeData = themes.find((t) => t.id === selectedTheme);
      const analysis = await analyzeEssayDraft(text, activeThemeData?.prompt || '');
      if (analysis) {
        setAiAnalysis(analysis);
        showToast('Análise de estrutura concluída!', 'success');
      }
    } catch (err) {
      if (err instanceof ApiQuotaError) {
        setUpgradeReason('daily_limit');
      }
      showToast(err instanceof Error ? err.message : 'Erro na análise do rascunho.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRunGrammarCheck = async () => {
    if (text.trim().length <= 15) {
      showToast('Escreva um trecho maior para revisar a gramática.', 'info');
      return;
    }
    setIsCheckingGrammar(true);
    try {
      const data = await checkGrammar(text);
      setGrammarErrors(data.matches || []);
      if (data.degraded) {
        showToast('Revisor gramatical externo indisponível no momento.', 'info');
      } else if ((data.matches || []).length === 0) {
        showToast('Nenhum desvio gramatical detectado pelo revisor.', 'success');
      }
    } catch {
      showToast('Erro ao consultar o revisor gramatical.', 'error');
    } finally {
      setIsCheckingGrammar(false);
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

    const isStudent = userProfile.role === 'student';
    if (isStudent && mode === 'human' && billing.humanCreditsRemaining < 1) {
      setUpgradeReason('human');
      return;
    }
    if (isStudent && mode === 'ai_instant' && billing.aiCreditsRemaining < 1) {
      setUpgradeReason('ai');
      return;
    }

    setSubmittingMode(mode);
    setIsTimerRunning(false);

    try {
      if (mode === 'human') {
        const res = await submitHumanEssay({
          themeId: theme.id,
          themeTitle: theme.title,
          text: text.trim(),
          rewriteOf,
          timeSpent: timeElapsed,
        });
        setBilling(res.billing);
        clearDraftStorage();
        setStep('success');
        return;
      }

      const evalRes = await submitInstantEssay({
        themeId: theme.id,
        themeTitle: theme.title,
        themePrompt: theme.prompt,
        motivatingTexts: theme.motivatingTexts || '',
        text: text.trim(),
        rewriteOf,
        timeSpent: timeElapsed,
      });

      setBilling(evalRes.billing);
      clearDraftStorage();
      showToast('Correção instantânea concluída!', 'success');
      navigate(`/student/essay/${evalRes.essayId}`);
    } catch (error) {
      console.error('Error submitting essay:', error);
      if (error instanceof ApiQuotaError) {
        setUpgradeReason(error.status === 402 ? (mode === 'human' ? 'human' : 'ai') : 'daily_limit');
      }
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
      <PageContainer className="flex items-center justify-center py-16">
        <Card padding="lg" className="max-w-md w-full text-center">
          <div
            className="bg-emerald-50 text-emerald-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            aria-hidden="true"
          >
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
            Redação Enviada!
          </h1>
          <p className="text-sm text-slate-600 mb-7 leading-relaxed">
            Sua redação entrou na fila de correção humana. Você será notificado assim que a nota
            sair.
          </p>
          <div className="space-y-3">
            <Link
              to="/student/essays"
              className={buttonStyles({ variant: 'primary', fullWidth: true })}
            >
              Ver Histórico
            </Link>
            <Link
              to="/student/study"
              className={buttonStyles({ variant: 'secondary', fullWidth: true })}
            >
              Continuar Estudando
            </Link>
          </div>
        </Card>
      </PageContainer>
    );
  }

  const inspectorAlertsCount =
    grammarErrors.length + Object.keys(repeatedWords).length + (inappropriateLanguage ? 1 : 0);

  return (
    <div className="flex flex-col min-h-[calc(100vh-5rem)] md:min-h-screen">
      <PageHeader
        wide={step === 'write'}
        title={
          step === 'select'
            ? 'Escolher tema'
            : step === 'prep'
            ? 'Preparação'
            : activeTheme?.title || 'Escrevendo redação'
        }
        subtitle={
          step === 'select'
            ? 'Etapa 1 de 3 · Selecione a proposta temática'
            : step === 'prep'
            ? 'Etapa 2 de 3 · Leia os motivadores e revise seu projeto de texto'
            : 'Etapa 3 de 3 · Redação dissertativo-argumentativa'
        }
        onBack={() => {
          if (step === 'write') setStep('prep');
          else if (step === 'prep' && !initialThemeId) setStep('select');
          else navigate('/student');
        }}
        actions={
          step === 'write' ? (
            <div className="flex flex-wrap items-center gap-2">
              {activeTheme?.motivatingTexts && (
                <Button
                  variant={showMotivatorsDrawer ? 'subtle' : 'secondary'}
                  size="sm"
                  onClick={() => setShowMotivatorsDrawer((v) => !v)}
                  iconLeft={<BookOpen className="w-3.5 h-3.5" />}
                  iconRight={
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        showMotivatorsDrawer ? 'rotate-180' : ''
                      }`}
                    />
                  }
                >
                  Motivadores
                </Button>
              )}
              <Button
                variant={showInspector ? 'subtle' : 'secondary'}
                size="sm"
                onClick={() => setShowInspector((v) => !v)}
                iconLeft={<PanelRightOpen className="w-3.5 h-3.5" />}
              >
                Análise IA
                {inspectorAlertsCount > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[12px] font-semibold tabular-nums">
                    {inspectorAlertsCount}
                  </span>
                )}
              </Button>
              <div
                aria-label="Tempo decorrido"
                className="inline-flex items-center gap-1.5 bg-[#eff6ff] text-[#1d4ed8] border border-blue-200/80 px-3 py-1.5 rounded-lg font-semibold text-[13px] tabular-nums"
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatTime(timeElapsed)}
              </div>
            </div>
          ) : (
            <ol
              aria-label="Etapas da redação"
              className="hidden sm:flex items-center gap-2.5 text-[13px] font-medium"
            >
              {[
                { key: 'select', label: '1. Tema' },
                { key: 'prep', label: '2. Preparação' },
                { key: 'write', label: '3. Redação' },
              ].map((item, idx, arr) => {
                const current = step === item.key;
                return (
                  <li key={item.key} className="flex items-center gap-2.5">
                    <span className={current ? 'text-[#1d4ed8] font-semibold' : 'text-slate-500'}>
                      {item.label}
                    </span>
                    {idx < arr.length - 1 && (
                      <span className="w-5 h-px bg-slate-300" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ol>
          )
        }
      />

      {/* Collapsible Motivators Drawer during writing */}
      {step === 'write' && showMotivatorsDrawer && activeTheme && (
        <div className="bg-[#f1f4f9] border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-7xl mx-auto">
            <p className="text-[13px] font-semibold text-[#1d4ed8] mb-2">
              Textos motivadores · {activeTheme.title}
            </p>
            <div className="text-[15px] text-slate-800 whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto bg-white p-4 rounded-xl border border-slate-200/80">
              {activeTheme.motivatingTexts}
            </div>
          </div>
        </div>
      )}

      <PageContainer wide={step === 'write'} className="flex-1 flex flex-col">
        {/* STEP 1: SELECT THEME */}
        {step === 'select' && (() => {
          const availableAxes = ['Todos', ...Array.from(new Set([...THEME_AXES, ...themes.map((t) => t.axis).filter(Boolean) as string[]]))];
          const normalizedQuery = themeSearch.trim().toLowerCase();
          const sortedThemes = [...themes].sort((a, b) => {
            const yearDiff = (b.year || 0) - (a.year || 0);
            if (yearDiff !== 0) return yearDiff;
            return (a.title || '').localeCompare(b.title || '', 'pt-BR');
          });
          const filteredThemes = sortedThemes.filter((t) => {
            const matchesAxis = themeAxisFilter === 'Todos' || (t.axis || 'Outros') === themeAxisFilter;
            const matchesSearch =
              !normalizedQuery ||
              (t.title || '').toLowerCase().includes(normalizedQuery) ||
              (t.axis || '').toLowerCase().includes(normalizedQuery) ||
              String(t.year || '').includes(normalizedQuery);
            return matchesAxis && matchesSearch;
          });

          return (
            <div className="max-w-3xl mx-auto w-full space-y-5">
              <Card padding="lg" className="space-y-5">
                <div className="space-y-1">
                  <h2
                    id={themeSelectId}
                    className="block text-lg font-semibold text-slate-900"
                  >
                    Qual tema você quer treinar hoje?
                  </h2>
                  <p className="text-[14px] text-slate-600">
                    Escolha uma proposta ativa com textos motivadores e detecção automática de cópia.
                  </p>
                </div>

                {themesLoading ? (
                  <LoadingState label="Carregando temas disponíveis..." className="py-8" />
                ) : (
                  <>
                    <SearchInput
                      value={themeSearch}
                      onChange={setThemeSearch}
                      placeholder="Buscar por tema, palavra-chave ou ano (ex: 2024, saúde)..."
                      ariaLabel="Buscar tema de redação"
                    />

                    <div
                      role="tablist"
                      aria-label="Filtrar temas por eixo"
                      className="flex items-center gap-5 overflow-x-auto border-b border-slate-200/80 no-scrollbar"
                    >
                      {availableAxes.map((ax) => {
                        const active = themeAxisFilter === ax;
                        return (
                          <button
                            key={ax}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setThemeAxisFilter(ax)}
                            className={`py-2.5 text-[13px] whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                              active
                                ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                                : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                            }`}
                          >
                            {ax}
                          </button>
                        );
                      })}
                    </div>

                    {filteredThemes.length === 0 ? (
                      <EmptyState
                        icon={<BookOpen className="w-5 h-5" />}
                        title="Nenhum tema encontrado"
                        description="Limpe o filtro de eixo ou altere o termo buscado."
                      />
                    ) : (
                      <div className="rounded-xl border border-slate-200/90 divide-y divide-slate-200/80 bg-white max-h-[26rem] overflow-y-auto">
                        {filteredThemes.map((theme) => {
                          const isSelected = selectedTheme === theme.id;
                          const diffMeta = DIFFICULTY_META[theme.difficulty || 'Média'] || {
                            label: theme.difficulty || 'Média',
                            tone: 'slate' as const,
                          };
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setSelectedTheme(theme.id)}
                              className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8] ${
                                isSelected
                                  ? 'bg-[#eff6ff]/70'
                                  : 'bg-white hover:bg-slate-50/90'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <p className="text-[13px] text-slate-600">
                                    {theme.axis || 'Tema atual'}
                                    {theme.source === 'oficial' && theme.year
                                      ? ` · ENEM ${theme.year}`
                                      : theme.source === 'inedito'
                                      ? ` · Inédito ${theme.year || 2026}`
                                      : ''}
                                    {' · '}Dificuldade {diffMeta.label.toLowerCase()}
                                  </p>
                                  <p className="text-[15px] font-semibold text-slate-900 leading-snug">
                                    {theme.title}
                                  </p>
                                </div>
                                <span
                                  aria-hidden="true"
                                  className={`mt-1 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3" />}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={!selectedTheme || themesLoading}
                  onClick={() => setStep('prep')}
                >
                  Avançar para preparação
                </Button>
              </Card>
            </div>
          );
        })()}

        {/* STEP 2: PREPARATION */}
        {step === 'prep' && themesLoading && <LoadingState label="Carregando tema selecionado..." />}

        {step === 'prep' && !themesLoading && !activeTheme && (
          <div className="max-w-md mx-auto w-full py-8">
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Tema indisponível ou inativo"
              description="Selecione outro tema ativo para continuar escrevendo."
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedTheme('');
                    setStep('select');
                  }}
                >
                  Escolher outro tema
                </Button>
              }
            />
          </div>
        )}

        {step === 'prep' && activeTheme && (
          <div className="max-w-4xl mx-auto w-full space-y-6">
            {rewriteOf && (
              <Alert variant="info" title="Modo reescrita de redação">
                Aplique o feedback recebido na versão anterior para elevar sua nota.
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-6">
                <Card padding="md" className="space-y-4">
                  <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                    {activeTheme.title}
                  </h2>
                  <div className="bg-[#eff6ff] rounded-xl p-4 border border-blue-200/80">
                    <p className="text-[13px] font-semibold text-[#1d4ed8] mb-1.5">
                      Proposta temática
                    </p>
                    <p className="text-[15px] text-slate-900 leading-relaxed whitespace-pre-wrap">
                      {activeTheme.prompt}
                    </p>
                  </div>
                </Card>

                <Card padding="md">
                  <h3 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                    Textos motivadores
                  </h3>
                  {activeTheme.motivatingTexts ? (
                    <div className="text-[15px] text-slate-700 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto pr-2">
                      {activeTheme.motivatingTexts}
                    </div>
                  ) : (
                    <p className="text-[14px] text-slate-500 italic">
                      Este tema não possui textos motivadores extras cadastrados. Use a proposta
                      acima para construir seu projeto de texto.
                    </p>
                  )}
                </Card>
              </div>

              <Card padding="md" className="flex flex-col space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                    Checklist de planejamento
                  </h3>
                  <p className="text-[14px] text-slate-600 mt-1">
                    Antes de começar a escrever, confirme os pontos essenciais para evitar
                    tangenciamento.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'theme' as const,
                      title: 'Compreensão do tema',
                      desc: 'Li o recorte temático completo e os motivadores.',
                    },
                    {
                      key: 'thesis' as const,
                      title: 'Tese clara',
                      desc: 'Defini meu posicionamento principal e dois eixos causais.',
                    },
                    {
                      key: 'arguments' as const,
                      title: 'Argumentos e repertório',
                      desc: 'Planejei os dois desenvolvimentos com repertório legitimado.',
                    },
                    {
                      key: 'proposal' as const,
                      title: 'Proposta de intervenção',
                      desc: 'Defini agente, ação, meio/modo, efeito e detalhamento.',
                    },
                  ].map((item) => {
                    const checked = manualChecklist[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#eff6ff]/70 border-blue-200'
                            : 'bg-slate-50/60 border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setManualChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="sr-only peer"
                        />
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#1d4ed8] ${
                            checked
                              ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold text-slate-900">
                            {item.title}
                          </span>
                          <span className="block text-[13px] text-slate-600 mt-0.5">{item.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  iconLeft={<Play className="w-4 h-4" />}
                  onClick={() => {
                    setStep('write');
                    setIsTimerRunning(true);
                  }}
                >
                  Começar a escrever
                </Button>
              </Card>
            </div>
          </div>
        )}

        {/* STEP 3: WRITING */}
        {step === 'write' && (
          <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <Card
              padding="none"
              className={`overflow-hidden flex flex-col ${
                rewriteOf ? 'xl:col-span-8' : 'xl:col-span-12'
              }`}
            >
              {rewriteOf && (
                <div className="flex xl:hidden border-b border-slate-200 bg-[#f7f8fa]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('new')}
                    className={`flex-1 py-3 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8] ${
                      activeTab === 'new'
                        ? 'bg-white text-[#1d4ed8] border-b-2 border-[#1d4ed8]'
                        : 'text-slate-600'
                    }`}
                  >
                    Nova versão
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('old')}
                    className={`flex-1 py-3 text-[13px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8] ${
                      activeTab === 'old'
                        ? 'bg-white text-[#1d4ed8] border-b-2 border-[#1d4ed8]'
                        : 'text-slate-600'
                    }`}
                  >
                    Versão anterior
                  </button>
                </div>
              )}

              {activeTab === 'new' && (
                <div className="flex-1 flex flex-col">
                  {/* Toolbar */}
                  <div className="px-4 sm:px-6 py-3 border-b border-slate-200/80 flex flex-wrap justify-between items-center gap-3 bg-[#f7f8fa]/90">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium tabular-nums">
                      <span className="text-slate-600">{paragraphCount} parágrafos</span>
                      <span className="text-slate-600">{wordCount} palavras</span>
                      <span
                        className={
                          estimatedLines > 0 && estimatedLines < 8
                            ? 'text-amber-700 font-semibold'
                            : estimatedLines > 30
                            ? 'text-rose-700 font-semibold'
                            : 'text-slate-600'
                        }
                      >
                        ~{estimatedLines} linhas (ENEM: 8 a 30)
                      </span>
                      <span className="text-slate-500">
                        {text.length}/{MAX_ESSAY_CHARS}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {text.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Limpar rascunho"
                          title="Limpar rascunho"
                          className="text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                          onClick={() => {
                            setText('');
                            clearDraftStorage();
                            setMediaPreview(null);
                          }}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      )}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleMediaUpload}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={isTranscribing}
                        disabled={submittingMode !== null}
                        iconLeft={<Camera className="w-4 h-4 text-[#1d4ed8]" />}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {isTranscribing ? 'Lendo folha...' : 'Foto ou PDF (OCR)'}
                      </Button>
                    </div>
                  </div>

                  {mediaPreview && (
                    <div className="border-b border-slate-200 bg-[#eff6ff]/60">
                      <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <span className="text-[13px] font-semibold text-[#1d4ed8] flex items-center gap-1.5 truncate">
                          <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Arquivo anexado para OCR: {mediaPreview.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setMediaPreview(null)}
                          className="text-[13px] font-semibold text-[#1d4ed8] hover:underline shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] rounded-md px-1"
                        >
                          Ocultar prévia
                        </button>
                      </div>
                      <div className="p-4 bg-slate-100 border-t border-slate-200 max-h-64 overflow-y-auto">
                        {mediaPreview.mimeType === 'application/pdf' ? (
                          <PdfPreview src={mediaPreview.dataUrl} />
                        ) : (
                          <img
                            src={mediaPreview.dataUrl}
                            alt="Folha manuscrita enviada para leitura"
                            className="max-h-56 mx-auto rounded-xl border border-slate-200 bg-white"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Editor + Toggleable Real-time Inspector */}
                  <div className="flex-1 flex flex-col md:flex-row min-h-[440px]">
                    <div className="relative flex-1 min-h-[400px] bg-white">
                      <div
                        ref={backdropRef}
                        className="absolute inset-0 p-5 sm:p-8 text-[16px] sm:text-[17px] font-serif leading-[1.85] whitespace-pre-wrap break-words text-transparent pointer-events-none overflow-y-auto"
                        aria-hidden="true"
                      >
                        {renderHighlightedText()}
                      </div>
                      <textarea
                        value={text}
                        maxLength={MAX_ESSAY_CHARS}
                        onChange={(e) => setText(e.target.value)}
                        onScroll={handleScroll}
                        aria-label="Texto da redação"
                        className="absolute inset-0 w-full h-full min-h-[400px] p-5 sm:p-8 resize-none focus:outline-none text-slate-900 leading-[1.85] text-[16px] sm:text-[17px] font-serif bg-transparent overflow-y-auto"
                        placeholder="Comece a digitar sua redação aqui (ou envie uma foto/PDF da folha manuscrita)..."
                      />
                    </div>

                    {showInspector && (
                      <aside
                        aria-label="Assistente de revisão"
                        className="border-t md:border-t-0 md:border-l border-slate-200/80 bg-[#f7f8fa]/80 p-5 md:w-72 shrink-0 space-y-4 overflow-y-auto"
                      >
                        <div>
                          <h2 className="font-semibold text-slate-900 text-[15px]">
                            Assistente de escrita
                          </h2>
                          <p className="text-[13px] text-slate-600 mt-0.5">
                            Métricas locais gratuitas e revisão sob demanda.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            loading={isAnalyzing}
                            disabled={isAnalyzing || submittingMode !== null || text.trim().length <= 60}
                            iconLeft={<Sparkles className="w-3.5 h-3.5 text-[#1d4ed8]" />}
                            onClick={handleRunDraftAnalysis}
                          >
                            {isAnalyzing ? 'Analisando...' : 'Analisar estrutura (IA)'}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            loading={isCheckingGrammar}
                            disabled={isCheckingGrammar || submittingMode !== null || text.trim().length <= 15}
                            iconLeft={<SpellCheck className="w-3.5 h-3.5 text-[#1d4ed8]" />}
                            onClick={handleRunGrammarCheck}
                          >
                            {isCheckingGrammar ? 'Verificando...' : 'Revisar gramática'}
                          </Button>
                        </div>

                        {inappropriateLanguage && (
                          <Alert variant="error">
                            Linguagem inadequada detectada. Revise seu texto antes de enviar.
                          </Alert>
                        )}

                        {aiChecklist && (
                          <div>
                            <h3 className="text-[13px] font-semibold text-slate-700 mb-2.5">
                              Estrutura detectada
                            </h3>
                            <div className="space-y-2">
                              {[
                                { label: 'Tema', ok: Boolean(aiChecklist.hasTheme) },
                                { label: 'Tese', ok: Boolean(aiChecklist.hasThesis) },
                                { label: 'Argumentos', ok: Boolean(aiChecklist.hasArguments) },
                                { label: 'Intervenção', ok: Boolean(aiChecklist.hasProposal) },
                              ].map((row) => (
                                <div
                                  key={row.label}
                                  className={`flex items-center gap-2 text-sm ${
                                    row.ok ? 'text-emerald-700 font-semibold' : 'text-slate-600'
                                  }`}
                                >
                                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>{row.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {Object.keys(repeatedWords).length > 0 && (
                          <div>
                            <h3 className="text-[13px] font-semibold text-slate-700 mb-2">
                              Palavras repetidas
                            </h3>
                            <p className="text-[13px] text-amber-800 leading-relaxed tabular-nums">
                              {Object.entries(repeatedWords)
                                .map(([word, count]) => `${word} (${count}x)`)
                                .join(' · ')}
                            </p>
                          </div>
                        )}

                        {grammarErrors.length > 0 && (
                          <div>
                            <h3 className="text-[13px] font-semibold text-slate-700 mb-2 tabular-nums">
                              Gramática ({grammarErrors.length})
                            </h3>
                            <div className="space-y-2">
                              {grammarErrors.slice(0, 5).map((err, i) => (
                                <div
                                  key={i}
                                  className="bg-rose-50 p-2.5 rounded-xl text-[13px] text-rose-900 border border-rose-200/80"
                                >
                                  <span className="font-semibold line-through mr-1">
                                    {text.slice(err.offset, err.offset + err.length)}
                                  </span>
                                  {err.replacements?.[0]?.value && (
                                    <span className="font-semibold text-emerald-700 mr-1">
                                      → {err.replacements[0].value}
                                    </span>
                                  )}
                                  <p className="mt-1 text-rose-800">{err.message}</p>
                                </div>
                              ))}
                              {grammarErrors.length > 5 && (
                                <p className="text-[13px] text-slate-500 italic">
                                  + {pluralize(grammarErrors.length - 5, 'alerta', 'alertas')}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </aside>
                    )}
                  </div>

                  {/* Dual Submit Bar */}
                  <div className="p-4 sm:px-6 border-t border-slate-200/80 bg-[#f7f8fa]/90 space-y-3">
                    {userProfile?.role === 'student' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-600 px-1">
                        <span className="tabular-nums">
                          Saldo disponível: <strong className="text-[#1d4ed8]">{billing.aiCreditsRemaining} IA</strong> ·{' '}
                          <strong className="text-emerald-700">{billing.humanCreditsRemaining} Professor</strong>
                        </span>
                        <Link
                          to="/planos"
                          className="font-semibold text-[#1d4ed8] hover:underline"
                        >
                          Adquirir créditos (Pix / Cartão)
                        </Link>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Button
                        variant="secondary"
                        size="lg"
                        fullWidth
                        loading={submittingMode === 'ai_instant'}
                        disabled={submittingMode !== null || !text.trim() || isTranscribing}
                        iconLeft={<Sparkles className="w-4 h-4 text-[#1d4ed8]" />}
                        onClick={() => handleSubmitEssay('ai_instant')}
                      >
                        {submittingMode === 'ai_instant'
                          ? 'Avaliando (Matriz ENEM)...'
                          : 'Corrigir agora com IA'}
                      </Button>

                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        loading={submittingMode === 'human'}
                        disabled={submittingMode !== null || !text.trim() || isTranscribing}
                        iconLeft={<Send className="w-4 h-4" />}
                        onClick={() => handleSubmitEssay('human')}
                      >
                        {submittingMode === 'human' ? 'Enviando...' : 'Enviar para professor'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {rewriteOf && activeTab === 'old' && (
                <div className="xl:hidden p-5 space-y-5 bg-[#f7f8fa]">
                  <div>
                    <p className="text-[13px] font-semibold text-slate-600 mb-2">
                      Texto original
                    </p>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 text-[15px] text-slate-700 leading-relaxed whitespace-pre-wrap italic font-serif">
                      {originalEssay?.text || 'Carregando redação original...'}
                    </div>
                  </div>
                  {originalCorrection?.feedback && (
                    <div>
                      <p className="text-[13px] font-semibold text-[#1d4ed8] mb-2">
                        Feedback do corretor
                      </p>
                      <div className="bg-[#eff6ff] p-4 rounded-xl border border-blue-200/80 text-[15px] text-slate-900 leading-relaxed whitespace-pre-wrap">
                        {originalCorrection.feedback}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {rewriteOf && (
              <Card
                padding="none"
                className="hidden xl:flex xl:col-span-4 flex-col overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-200/80 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                  <h2 className="font-semibold text-[15px] text-slate-900">Guia de reescrita</h2>
                </div>
                <div className="p-5 space-y-5 bg-[#f7f8fa]/70 max-h-[680px] overflow-y-auto">
                  <div>
                    <p className="text-[13px] font-semibold text-slate-600 mb-2">
                      Texto original
                    </p>
                    <div className="bg-white p-4 rounded-xl border border-slate-200/80 text-[14px] text-slate-700 leading-relaxed whitespace-pre-wrap italic font-serif">
                      {originalEssay?.text || 'Carregando redação original...'}
                    </div>
                  </div>

                  {originalCorrection && (
                    <div className="space-y-4">
                      {originalCorrection.feedback && (
                        <div>
                          <p className="text-[13px] font-semibold text-[#1d4ed8] mb-2">
                            Feedback recebido
                          </p>
                          <div className="bg-[#eff6ff] p-4 rounded-xl border border-blue-200/80 text-[14px] text-slate-900 leading-relaxed whitespace-pre-wrap">
                            {originalCorrection.feedback}
                          </div>
                        </div>
                      )}

                      {originalCorrection.annotations && originalCorrection.annotations.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-[13px] font-semibold text-slate-600">
                            Comentários específicos
                          </p>
                          {originalCorrection.annotations.map((ann, idx) => (
                            <div
                              key={idx}
                              className="bg-white p-3 rounded-xl border border-slate-200/80"
                            >
                              <p className="text-[13px] text-slate-500 italic mb-1">“{ann.text}”</p>
                              <p className="text-[14px] text-slate-800 font-medium">{ann.comment}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}
          </div>
        )}
      </PageContainer>

      <UpgradeModal
        isOpen={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason || 'ai'}
        billing={billing}
      />
    </div>
  );
}
