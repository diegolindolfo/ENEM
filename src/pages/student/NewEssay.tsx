import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import { useNavigate, useLocation, Link, useSearchParams } from 'react-router-dom';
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
  runDecisionChecklist,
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
import type { DecisionChecklistResponse } from '../../lib/enem/editorChecklistTypes';
import { applyGrammarReplacement } from '../../lib/text/grammarApply';
import type { Correction, Essay, GrammarMatch, Theme, UserBilling } from '../../types';
import {
  Send,
  Camera,
  RefreshCw,
  Clock,
  CheckCircle2,
  BookOpen,
  Sparkles,
  ChevronDown,
  FileText,
  Trash2,
  Check,
  PanelRightOpen,
  Compass,
  PenLine,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { track, trackOnce } from '../../lib/analytics';
import { getTrailById } from '../../lib/trails/data';
import { useToast } from '../../components/Toast';
import { PdfPreview } from '../../components/PdfPreview';
import { UpgradeModal } from '../../components/UpgradeModal';
import { ConfirmModal } from '../../components/ConfirmModal';
import { SmartEditorAssistant } from '../../components/SmartEditorAssistant';
import { buttonStyles } from '../../lib/design/styles';
import { THEME_AXES } from '../../lib/design/tokens';
import { pluralize } from '../../lib/text/pluralize';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert, EmptyState, LoadingState } from '../../components/ui/States';
import { Mascot } from '../../components/ui/Mascot';
import { SearchInput } from '../../components/ui/FormField';
import {
  DEV_PREVIEW_CORRECTION,
  DEV_PREVIEW_DECISION_CHECKLIST,
  DEV_PREVIEW_ESSAYS,
  DEV_PREVIEW_THEMES,
  buildDevPreviewGrammarMatches,
  isDevStudentPreview,
} from '../../lib/devPreview';

const MAX_ESSAY_CHARS = 15000;

interface MotivatingBlock {
  label: string;
  body: string;
}

function parseMotivatingTexts(raw?: string): MotivatingBlock[] {
  const normalized = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const headingRegex = /^TEXTO\s+[IVXLC\d]+(?:\s*[:\-–—.]|\s*$)/im;
  if (headingRegex.test(normalized)) {
    return normalized
      .split(/(?=^TEXTO\s+[IVXLC\d]+(?:\s*[:\-–—.]|\s*$))/gim)
      .map((section) => section.trim())
      .filter(Boolean)
      .map((section, index) => {
        const match = section.match(/^(TEXTO\s+[IVXLC\d]+)\s*(?:[:\-–—.]\s*|\n+)([\s\S]*)$/i);
        if (match && match[2].trim()) {
          return {
            label: match[1].toUpperCase(),
            body: match[2].trim(),
          };
        }
        return {
          label: `TEXTO ${index + 1}`,
          body: section,
        };
      });
  }

  const chunks = normalized
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length === 1) {
    return [{ label: 'TEXTO MOTIVADOR', body: chunks[0] }];
  }

  return chunks.map((body, index) => ({
    label: `TEXTO ${index + 1}`,
    body,
  }));
}

export default function NewEssay() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const customThemeInputId = useId();

  const state = (location.state || {}) as { themeId?: string; rewriteOf?: string };
  const themeQueryParam = (searchParams.get('theme') || '').trim();
  const customQueryParam = searchParams.get('custom') === '1';
  const trailQueryParam = (searchParams.get('trail') || '').trim();
  const focusQueryParam = (searchParams.get('focus') || '').trim();
  const isProfessorCheckpoint = searchParams.get('checkpoint') === 'professor';
  const activeTrail = getTrailById(trailQueryParam);

  const initialThemeId = state.themeId || '';
  const rewriteOf = state.rewriteOf || null;

  const [themes, setThemes] = useState<Theme[]>([]);
  const [themesLoading, setThemesLoading] = useState(true);
  const [themesError, setThemesError] = useState<string | null>(null);
  const [themesRetryKey, setThemesRetryKey] = useState(0);
  const [selectedTheme, setSelectedTheme] = useState(initialThemeId);
  const [themeMode, setThemeMode] = useState<'platform' | 'custom'>(
    customQueryParam && !initialThemeId ? 'custom' : 'platform'
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customTitleTouched, setCustomTitleTouched] = useState(false);
  const [themeSearch, setThemeSearch] = useState('');
  const [themeAxisFilter, setThemeAxisFilter] = useState('Todos');
  const [text, setText] = useState('');
  const [submittingMode, setSubmittingMode] = useState<'human' | 'ai_instant' | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [upgradeReason, setUpgradeReason] = useState<'ai' | 'human' | 'daily_limit' | null>(null);
  const [confirmClearDraftOpen, setConfirmClearDraftOpen] = useState(false);
  const [confirmOutOfRange, setConfirmOutOfRange] = useState(false);
  const [showReviewText, setShowReviewText] = useState(false);

  const [mediaPreview, setMediaPreview] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [showMotivatorsDrawer, setShowMotivatorsDrawer] = useState(false);
  const [showInspector, setShowInspector] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [hideFocusTimer, setHideFocusTimer] = useState(false);
  const [draftSaveStatus, setDraftSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [draftSavedTime, setDraftSavedTime] = useState('');
  const [pendingLeadDraft, setPendingLeadDraft] = useState<string>(() => {
    try {
      return (localStorage.getItem('enem_lead_draft') || '').trim();
    } catch {
      return '';
    }
  });

  const [step, setStep] = useState<'select' | 'prompt' | 'write' | 'review' | 'success'>(
    initialThemeId ? 'write' : 'select'
  );
  const [activeTab, setActiveTab] = useState<'new' | 'old'>('new');
  const [originalEssay, setOriginalEssay] = useState<Essay | null>(null);
  const [originalCorrection, setOriginalCorrection] = useState<Partial<Correction> | null>(null);

  const [timeElapsed, setTimeElapsed] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(Boolean(initialThemeId));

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
  const [decisionChecklist, setDecisionChecklist] = useState<DecisionChecklistResponse | null>(null);
  const [isCheckingDecision, setIsCheckingDecision] = useState(false);
  const [autoCheckEnabled, setAutoCheckEnabled] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const draftRestoredRef = useRef<string>('');
  const lastAutoCheckedLenRef = useRef(0);
  const lastAutoCheckedTextRef = useRef('');
  const decisionAbortRef = useRef<AbortController | null>(null);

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
        setThemesError(null);
        const q = query(collection(db, 'themes'), where('active', '==', true));
        const snapshot = await getDocs(q);
        setThemes(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) })));
      } catch (err) {
        console.error('Failed to load themes:', err);
        setThemesError('Não foi possível carregar os temas agora. Verifique sua conexão e tente novamente.');
        showToast('Erro ao carregar temas ativos.', 'error');
      } finally {
        setThemesLoading(false);
      }
    };
    fetchThemes();
  }, [showToast, themesRetryKey]);

  const trimmedCustomTitle = customTitle.trim();
  const customTitleValid = trimmedCustomTitle.length >= 10 && trimmedCustomTitle.length <= 200;
  const customTheme = useMemo<Theme | null>(() => {
    if (!customTitleValid) return null;
    return {
      id: 'custom',
      title: trimmedCustomTitle,
      prompt: trimmedCustomTitle,
      motivatingTexts: '',
      axis: 'Tema livre',
      active: true,
      createdAt: '',
    };
  }, [customTitleValid, trimmedCustomTitle]);

  const activeTheme = useMemo(
    () =>
      selectedTheme === 'custom'
        ? customTheme
        : themes.find((t) => t.id === selectedTheme),
    [selectedTheme, customTheme, themes]
  );

  // Abrir no modo tema livre quando ?custom=1 estiver presente
  useEffect(() => {
    if (customQueryParam && !initialThemeId && !themeQueryParam && step === 'select') {
      setThemeMode('custom');
    }
  }, [customQueryParam, initialThemeId, themeQueryParam, step]);

  // Pré-selecionar tema via query param opcional (?theme=...)
  useEffect(() => {
    if (customQueryParam || !themeQueryParam || initialThemeId || themesLoading || themes.length === 0 || selectedTheme) {
      return;
    }
    const exactMatch = themes.find((t) => t.id === themeQueryParam);
    if (exactMatch) {
      setSelectedTheme(exactMatch.id);
      setStep('write');
      setIsTimerRunning(true);
      return;
    }
    const normalized = themeQueryParam.toLowerCase();
    const fuzzyMatch = themes.find(
      (t) =>
        (t.title || '').toLowerCase().includes(normalized) ||
        (t.axis || '').toLowerCase().includes(normalized)
    );
    if (fuzzyMatch) {
      setSelectedTheme(fuzzyMatch.id);
    }
  }, [customQueryParam, themeQueryParam, initialThemeId, themesLoading, themes, selectedTheme]);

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
    if (!text.trim()) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore quota errors
      }
      setDraftSaveStatus('idle');
      return;
    }
    setDraftSaveStatus('saving');
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(key, text);
        setDraftSavedTime(
          new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        );
        setDraftSaveStatus('saved');
      } catch {
        // Ignore quota errors
        setDraftSaveStatus('idle');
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

  useEffect(() => {
    if (step !== 'write' && isFocusMode) {
      setIsFocusMode(false);
    }
  }, [step, isFocusMode]);

  useEffect(() => {
    if (!isFocusMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmClearDraftOpen && upgradeReason === null) {
        setIsFocusMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFocusMode, confirmClearDraftOpen, upgradeReason]);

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
          if (h.type === 'tese') color = 'bg-blue-200/70';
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
      const analysis = await analyzeEssayDraft(text, activeTheme?.prompt || '');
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

  const handleRunDecisionChecklist = async (silent = false) => {
    const trimmed = text.trim();
    if (trimmed.length < 30) {
      if (!silent) {
        showToast('Escreva ao menos 30 caracteres para checar estrutura e elementos.', 'info');
      }
      return;
    }

    decisionAbortRef.current?.abort();
    const controller = new AbortController();
    decisionAbortRef.current = controller;
    setIsCheckingDecision(true);

    try {
      if (import.meta.env.DEV && isDevStudentPreview()) {
        await new Promise((resolve) => setTimeout(resolve, 180));
        if (controller.signal.aborted) return;
        setDecisionChecklist(DEV_PREVIEW_DECISION_CHECKLIST);
        lastAutoCheckedLenRef.current = trimmed.length;
        lastAutoCheckedTextRef.current = trimmed;
        if (!silent) showToast('Checklist atualizado (prévia DEV).', 'success');
        return;
      }

      const res = await runDecisionChecklist(
        trimmed,
        activeTheme?.prompt || '',
        controller.signal
      );
      if (controller.signal.aborted) return;
      setDecisionChecklist(res);
      lastAutoCheckedLenRef.current = trimmed.length;
      lastAutoCheckedTextRef.current = trimmed;
      if (!silent) {
        showToast('Checklist de estrutura e elementos atualizado!', 'success');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiQuotaError) {
        setAutoCheckEnabled(false);
        if (!silent) setUpgradeReason('daily_limit');
      }
      if (!silent) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao atualizar checklist inteligente.',
          'error'
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsCheckingDecision(false);
      }
    }
  };

  useEffect(() => {
    if (step !== 'write' || !autoCheckEnabled || isFocusMode) return;
    const trimmed = text.trim();
    if (trimmed.length < 120) return;
    if (trimmed === lastAutoCheckedTextRef.current) return;
    if (Math.abs(trimmed.length - lastAutoCheckedLenRef.current) < 40) return;

    const timer = setTimeout(() => {
      void handleRunDecisionChecklist(true);
    }, 3500);

    return () => {
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, step, autoCheckEnabled, isFocusMode, selectedTheme]);

  useEffect(() => {
    return () => {
      decisionAbortRef.current?.abort();
    };
  }, []);

  const handleRunGrammarCheck = async () => {
    if (text.trim().length <= 15) {
      showToast('Escreva um trecho maior para revisar a gramática.', 'info');
      return;
    }
    setIsCheckingGrammar(true);
    try {
      if (import.meta.env.DEV && isDevStudentPreview()) {
        const previewMatches = buildDevPreviewGrammarMatches(text);
        setGrammarErrors(previewMatches);
        if (previewMatches.length === 0) {
          showToast('Nenhum desvio detectado na prévia DEV.', 'success');
        } else {
          showToast(`${pluralize(previewMatches.length, 'sugestão encontrada', 'sugestões encontradas')} (prévia DEV).`, 'info');
        }
        return;
      }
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

  const handleApplyGrammarFix = (matchIndex: number, replacement: string) => {
    const { nextText, nextMatches } = applyGrammarReplacement(
      text,
      grammarErrors,
      matchIndex,
      replacement
    );
    setText(nextText);
    setGrammarErrors(nextMatches);
    showToast(`Correção aplicada: "${replacement}".`, 'success');
  };

  const handleDismissGrammar = (matchIndex: number) => {
    setGrammarErrors((prev) => prev.filter((_, idx) => idx !== matchIndex));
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
    const theme = activeTheme;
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
        trackOnce('first_essay', { mode: 'human' });
        track('essay_submitted', { mode: 'human' });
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
      trackOnce('first_essay', { mode: 'ai_instant' });
      track('essay_submitted', { mode: 'ai_instant' });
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

  const inappropriateLanguage =
    aiAnalysis?.isAppropriate === false || decisionChecklist?.isAppropriate === false;

  if (step === 'success') {
    return (
      <PageContainer className="flex items-center justify-center py-16">
        <Card padding="lg" className="max-w-md w-full text-center">
          <Mascot size="xl" mood="celebrate" priority className="mx-auto mb-4" />
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-slate-900 mb-2">
            Redação enviada para o professor!
          </h1>
          <p className="text-sm text-slate-600 mb-7 leading-relaxed">
            Seu texto já está na fila de correção humana. Assim que o parecer e o áudio ficarem
            prontos, avisamos por e-mail.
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
  const inFocusMode = isFocusMode && step === 'write';

  return (
    <div
      className={
        inFocusMode
          ? 'fixed inset-0 z-50 bg-[#fcfbf8] flex flex-col overflow-y-auto'
          : 'flex flex-col min-h-[calc(100vh-5rem)] md:min-h-screen'
      }
    >
      {inFocusMode ? (
        <header
          className={`sticky top-0 z-20 bg-[#fcfbf8]/92 backdrop-blur-xs px-4 sm:px-8 py-3 ${
            showMotivatorsDrawer ? 'border-b border-stone-200/70' : ''
          }`}
        >
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {activeTheme && (
                <button
                  type="button"
                  onClick={() => setShowMotivatorsDrawer((v) => !v)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-2 -ml-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    showMotivatorsDrawer
                      ? 'text-[#1d4ed8] bg-[#eff6ff]/80'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-stone-200/50'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Proposta</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      showMotivatorsDrawer ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
              {draftSaveStatus !== 'idle' && (
                <span aria-live="polite" className="text-xs text-slate-400 truncate">
                  {draftSaveStatus === 'saving' ? 'Salvando…' : 'Salvo'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setHideFocusTimer((v) => !v)}
                aria-label={hideFocusTimer ? 'Mostrar cronômetro' : 'Ocultar cronômetro'}
                title={hideFocusTimer ? 'Mostrar cronômetro' : 'Ocultar cronômetro'}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2 rounded-lg text-[13px] font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  hideFocusTimer
                    ? 'text-slate-300 hover:text-slate-600 hover:bg-stone-200/50'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-stone-200/50'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {!hideFocusTimer && <span>{formatTime(timeElapsed)}</span>}
              </button>
              <button
                type="button"
                onClick={() => setIsFocusMode(false)}
                aria-label="Sair do modo foco"
                title="Sair do modo foco (Esc)"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 -mr-2 rounded-lg text-[13px] font-medium text-slate-500 hover:text-slate-900 hover:bg-stone-200/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        </header>
      ) : (
      <PageHeader
        wide={step === 'write'}
        title={
          step === 'select'
            ? 'Escolher tema'
            : step === 'prompt'
            ? 'Proposta'
            : step === 'review'
            ? 'Revisar e enviar'
            : 'Escrever'
        }
        subtitle={
          step === 'write'
            ? activeTheme?.title
            : undefined
        }
        onBack={() => {
          if (step === 'review') {
            setStep('write');
            window.scrollTo(0, 0);
          } else if (step === 'write') {
            if (activeTheme && activeTheme.id !== 'custom' && !initialThemeId) {
              setStep('prompt');
            } else if (!initialThemeId) {
              setStep('select');
            } else {
              navigate('/student');
            }
          } else if (step === 'prompt') {
            setStep('select');
          } else {
            navigate('/student');
          }
        }}
        actions={
          step === 'write' ? (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2">
              {activeTheme && (
                <Button
                  variant={showMotivatorsDrawer ? 'subtle' : 'secondary'}
                  size="sm"
                  className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 gap-1 sm:gap-1.5"
                  onClick={() => setShowMotivatorsDrawer((v) => !v)}
                  iconLeft={<BookOpen className="w-3.5 h-3.5" />}
                  iconRight={
                    <ChevronDown
                      className={`hidden sm:block w-3.5 h-3.5 transition-transform ${
                        showMotivatorsDrawer ? 'rotate-180' : ''
                      }`}
                    />
                  }
                >
                  Proposta
                </Button>
              )}
              <Button
                variant={showInspector ? 'subtle' : 'secondary'}
                size="sm"
                className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 gap-1 sm:gap-1.5"
                onClick={() => setShowInspector((v) => !v)}
                iconLeft={<PanelRightOpen className="w-3.5 h-3.5" />}
              >
                Assistente
                {inspectorAlertsCount > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[12px] font-semibold tabular-nums">
                    {inspectorAlertsCount}
                  </span>
                )}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 gap-1 sm:gap-1.5"
                onClick={() => setIsFocusMode(true)}
                aria-label="Modo foco"
                title="Modo foco"
                iconLeft={<Maximize2 className="w-3.5 h-3.5" />}
              >
                <span className="hidden sm:inline">Foco</span>
              </Button>
              <div
                aria-label={isTimerRunning ? 'Tempo decorrido (em contagem)' : 'Tempo decorrido (pausado)'}
                className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[38px] sm:min-h-[40px] bg-[#eff6ff] text-[#1d4ed8] border border-blue-200/80 px-2 sm:px-3 py-1.5 rounded-lg font-semibold text-[13px] tabular-nums shrink-0"
              >
                {isTimerRunning && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                )}
                <Clock className="w-3.5 h-3.5 hidden sm:block" aria-hidden="true" />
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
                { key: 'prompt', label: '2. Proposta' },
                { key: 'write', label: '3. Escrever' },
                { key: 'review', label: '4. Enviar' },
              ].map((item, idx, arr) => {
                const current = step === item.key;
                return (
                  <li key={item.key} className="flex items-center gap-2.5">
                    <span className={current ? 'text-[#1d4ed8] font-semibold' : 'text-slate-500'}>
                      {item.label}
                    </span>
                    {idx < arr.length - 1 && (
                      <span className="w-4 h-px bg-slate-300" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ol>
          )
        }
      />
      )}

      {/* Faixa discreta de foco da trilha quando veio de /student/trilhas */}
      {activeTrail && !inFocusMode && (
        <div className="bg-[#eff6ff] border-b border-blue-200/80 px-4 sm:px-6 lg:px-8 py-2.5">
          <div
            className={`${
              step === 'write' ? 'max-w-7xl' : 'max-w-6xl'
            } mx-auto flex flex-wrap items-center justify-between gap-2 text-[13px]`}
          >
            <div className="flex items-center gap-2 text-slate-800 min-w-0">
              <Compass className="w-4 h-4 text-[#1d4ed8] shrink-0" aria-hidden="true" />
              <span className="truncate sm:whitespace-normal">
                <strong className="font-semibold text-[#1d4ed8]">
                  {isProfessorCheckpoint ? 'Checkpoint do Professor' : `Foco ${(focusQueryParam || activeTrail.competencyCode).toUpperCase()}`}
                </strong>
                {' · '}
                {isProfessorCheckpoint
                  ? `${activeTrail.shortTitle}: ao terminar, envie para correção com professor para receber o áudio de 90s do Prof. Diego.`
                  : `Aplicando a trilha ${activeTrail.title}.`}
              </span>
            </div>
            <Link
              to={`/student/trilhas/${activeTrail.id}`}
              className="font-semibold text-[#1d4ed8] hover:underline shrink-0"
            >
              Voltar à trilha →
            </Link>
          </div>
        </div>
      )}

      {/* Collapsible Proposal & Motivators Drawer during writing */}
      {step === 'write' && showMotivatorsDrawer && activeTheme && (() => {
        const motivatingBlocks = parseMotivatingTexts(activeTheme.motivatingTexts);
        const gridColsClass =
          motivatingBlocks.length === 1
            ? 'grid-cols-1'
            : motivatingBlocks.length === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

        return (
          <div
            className={
              inFocusMode
                ? 'bg-[#f4f2ec] border-b border-stone-200/80 px-4 sm:px-8 py-4'
                : 'bg-[#f1f4f9] border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-4'
            }
          >
            <div className={`${inFocusMode ? 'max-w-2xl' : 'max-w-7xl'} mx-auto space-y-3 max-h-72 overflow-y-auto`}>
              {activeTheme.prompt && (
                <p className="border-l-2 border-[#1d4ed8] pl-3.5 text-[14px] text-slate-800 leading-relaxed">
                  {activeTheme.prompt}
                </p>
              )}
              {motivatingBlocks.length > 0 && (
                <div className={`grid ${gridColsClass} gap-3`}>
                  {motivatingBlocks.map((block) => (
                    <article
                      key={block.label}
                      className="rounded-xl bg-white border border-slate-200/90 p-3.5 space-y-1.5"
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1d4ed8]">
                        {block.label}
                      </span>
                      <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {block.body}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <PageContainer
        wide={step === 'write' && !inFocusMode}
        className={
          inFocusMode
            ? 'flex-1 flex flex-col max-w-2xl! px-5! sm:px-8! pt-6! sm:pt-10! pb-0!'
            : 'flex-1 flex flex-col'
        }
      >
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

          const selectedThemeObj = themes.find((t) => t.id === selectedTheme);
          const hasActiveFilters = themeSearch.trim().length > 0 || themeAxisFilter !== 'Todos';

          return (
            <div
              className={`mx-auto w-full space-y-5 pb-28 sm:pb-6 ${
                themeMode === 'platform' ? 'max-w-5xl' : 'max-w-3xl'
              }`}
            >
              <Card padding="md" className="space-y-4">
                {/* Toggle Temas ENEM | Tema livre */}
                <div
                  role="tablist"
                  aria-label="Origem do tema"
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={themeMode === 'platform'}
                    onClick={() => {
                      setThemeMode('platform');
                      if (selectedTheme === 'custom') setSelectedTheme('');
                    }}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg px-3 py-2 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      themeMode === 'platform'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Temas ENEM</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={themeMode === 'custom'}
                    onClick={() => setThemeMode('custom')}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg px-3 py-2 text-[13px] sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      themeMode === 'custom'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tema livre</span>
                  </button>
                </div>

                {themeMode === 'custom' ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label
                        htmlFor={customThemeInputId}
                        className="block text-sm font-semibold text-slate-900"
                      >
                        Escrever sobre tema livre
                      </label>
                      <input
                        id={customThemeInputId}
                        type="text"
                        maxLength={200}
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        onBlur={() => setCustomTitleTouched(true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && customTitleValid) {
                            e.preventDefault();
                            setSelectedTheme('custom');
                            setStep('write');
                            setIsTimerRunning(true);
                            setShowMotivatorsDrawer(false);
                          }
                        }}
                        placeholder="Ex.: Desafios para reduzir o sedentarismo entre jovens no Brasil"
                        aria-invalid={customTitleTouched && !customTitleValid}
                        aria-describedby={`${customThemeInputId}-help`}
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-500 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <p
                          id={`${customThemeInputId}-help`}
                          className={
                            (customTitleTouched || trimmedCustomTitle.length > 0) && !customTitleValid
                              ? 'text-rose-600 font-medium'
                              : 'text-slate-600'
                          }
                        >
                          {(customTitleTouched || trimmedCustomTitle.length > 0) &&
                          trimmedCustomTitle.length < 10
                            ? 'Digite pelo menos 10 caracteres para definir o título ou recorte do tema.'
                            : 'Informe o título ou recorte completo do tema (10 a 200 caracteres).'}
                        </p>
                        <span className="text-slate-500 tabular-nums">
                          {trimmedCustomTitle.length}/200
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#f1f4f9] border border-slate-200/80 px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
                      Dica: no tema livre não há textos motivadores, então capriche no recorte do
                      problema. A correção com IA e com o professor funciona normalmente usando o
                      tema que você digitou.
                    </div>

                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      disabled={!customTitleValid}
                      onClick={() => {
                        setCustomTitleTouched(true);
                        if (!customTitleValid) return;
                        setSelectedTheme('custom');
                        setStep('write');
                        setIsTimerRunning(true);
                        setShowMotivatorsDrawer(false);
                      }}
                    >
                      Continuar para o editor
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <SearchInput
                      value={themeSearch}
                      onChange={setThemeSearch}
                      placeholder="Buscar tema ou ano..."
                      ariaLabel="Buscar tema de redação"
                    />

                    <div className="relative">
                      <div
                        role="tablist"
                        aria-label="Filtrar temas por eixo"
                        className="flex items-center gap-3 overflow-x-auto border-b border-slate-200/80 no-scrollbar pr-8"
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
                              className={`shrink-0 min-h-[44px] min-w-[44px] px-2 py-2 text-[13px] whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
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
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 top-0 bottom-px w-10 bg-gradient-to-l from-white to-transparent"
                      />
                    </div>
                  </div>
                )}
              </Card>

              {themeMode === 'platform' && (
                <>
                  {themesLoading ? (
                    <Card padding="lg">
                      <LoadingState label="Carregando temas disponíveis..." className="py-8" />
                    </Card>
                  ) : themesError ? (
                    <Alert variant="error" title="Erro ao carregar temas">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span>{themesError}</span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setThemesLoading(true);
                            setThemesRetryKey((k) => k + 1);
                          }}
                        >
                          Tentar novamente
                        </Button>
                      </div>
                    </Alert>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3 px-1">
                        <p className="text-[13px] text-slate-600 tabular-nums">
                          {filteredThemes.length === 1
                            ? '1 tema encontrado'
                            : `${filteredThemes.length} temas encontrados`}
                          {themeAxisFilter !== 'Todos' ? ` em ${themeAxisFilter}` : ''}
                        </p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setThemeSearch('');
                              setThemeAxisFilter('Todos');
                            }}
                            className="text-[13px] font-semibold text-[#1d4ed8] hover:text-[#1e40af] underline underline-offset-4 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                          >
                            Limpar filtros
                          </button>
                        )}
                      </div>

                      {filteredThemes.length === 0 ? (
                        <Card padding="lg">
                          <EmptyState
                            icon={<BookOpen className="w-5 h-5" />}
                            title="Nenhum tema encontrado"
                            description="Limpe o filtro de eixo ou altere o termo buscado."
                          />
                        </Card>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                          {filteredThemes.map((theme) => {
                            const isSelected = selectedTheme === theme.id;
                            const isOfficial = theme.source === 'oficial';
                            return (
                              <button
                                key={theme.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setSelectedTheme(theme.id)}
                                onDoubleClick={() => {
                                  setSelectedTheme(theme.id);
                                  setStep('prompt');
                                  window.scrollTo(0, 0);
                                }}
                                className={`group w-full h-full rounded-2xl border p-4 sm:p-5 text-left flex flex-col gap-3 transition-[border-color,box-shadow,background-color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                                  isSelected
                                    ? 'bg-[#eff6ff]/80 border-[#1d4ed8] ring-1 ring-[#1d4ed8] shadow-xs'
                                    : 'bg-white border-slate-200/90 shadow-2xs hover:border-blue-300 hover:shadow-sm'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {theme.source === 'oficial' && theme.year ? (
                                      <Badge tone="indigo" size="sm">
                                        ENEM {theme.year}
                                      </Badge>
                                    ) : theme.source === 'inedito' ? (
                                      <Badge tone="slate" size="sm">
                                        Inédito {theme.year || 2026}
                                      </Badge>
                                    ) : isOfficial ? (
                                      <Badge tone="indigo" size="sm">
                                        Oficial
                                      </Badge>
                                    ) : null}
                                    <span className="text-[12px] font-medium text-slate-500 truncate">
                                      {theme.axis || 'Tema atual'}
                                    </span>
                                  </div>
                                  <span
                                    aria-hidden="true"
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                      isSelected
                                        ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                        : 'border-slate-300 bg-white group-hover:border-blue-400'
                                    }`}
                                  >
                                    {isSelected && <Check className="w-3 h-3" />}
                                  </span>
                                </div>

                                <p
                                  className={`font-serif text-[16px] sm:text-[17px] font-semibold leading-snug transition-colors ${
                                    isSelected
                                      ? 'text-[#1d4ed8]'
                                      : 'text-slate-900 group-hover:text-[#1d4ed8]'
                                  }`}
                                >
                                  {theme.title}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:sticky sm:bottom-4 sm:border sm:border-slate-200/90 sm:rounded-2xl sm:shadow-md sm:px-5 sm:py-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <p className="hidden sm:block text-[14px] text-slate-600 truncate">
                        {selectedThemeObj ? (
                          <>
                            Selecionado:{' '}
                            <span className="font-semibold text-slate-900">
                              {selectedThemeObj.title}
                            </span>
                          </>
                        ) : (
                          'Clique em um card para selecionar o tema.'
                        )}
                      </p>
                      <Button
                        variant="primary"
                        size="lg"
                        className="min-h-[48px] w-full sm:w-auto sm:shrink-0"
                        disabled={!selectedTheme || themesLoading}
                        onClick={() => {
                          setStep('prompt');
                          window.scrollTo(0, 0);
                        }}
                      >
                        {!selectedTheme && !themesLoading
                          ? 'Selecione um tema para continuar'
                          : 'Ler proposta e começar →'}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })()}

        {/* STEP 2: PROMPT & MOTIVATING TEXTS */}
        {step === 'prompt' && themesLoading && selectedTheme !== 'custom' && (
          <LoadingState label="Carregando proposta..." />
        )}

        {step === 'prompt' && !themesLoading && !activeTheme && (
          <div className="max-w-md mx-auto w-full py-8">
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Tema indisponível ou inativo"
              description="Selecione outro tema ativo para continuar."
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

        {step === 'prompt' && !themesLoading && activeTheme && (() => {
          const motivatingBlocks = parseMotivatingTexts(activeTheme.motivatingTexts);
          const isOfficial = activeTheme.source === 'oficial';
          const gridColsClass =
            motivatingBlocks.length === 1
              ? 'grid-cols-1'
              : motivatingBlocks.length === 2
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

          return (
            <div className="max-w-5xl mx-auto w-full space-y-5 pb-28 sm:pb-6">
              <Card padding="md" className="space-y-3">
                <div className="flex items-center gap-2 min-w-0">
                  {activeTheme.source === 'oficial' && activeTheme.year ? (
                    <Badge tone="indigo" size="sm">
                      ENEM {activeTheme.year}
                    </Badge>
                  ) : activeTheme.source === 'inedito' ? (
                    <Badge tone="slate" size="sm">
                      Inédito {activeTheme.year || 2026}
                    </Badge>
                  ) : isOfficial ? (
                    <Badge tone="indigo" size="sm">
                      Oficial
                    </Badge>
                  ) : null}
                  <span className="text-[12px] font-medium text-slate-500 truncate">
                    {activeTheme.axis || 'Tema atual'}
                  </span>
                </div>

                <h2 className="font-serif text-xl sm:text-2xl font-semibold leading-snug text-slate-900">
                  {activeTheme.title}
                </h2>

                {activeTheme.prompt && (
                  <p className="border-l-2 border-[#1d4ed8] pl-3.5 text-[14px] sm:text-[15px] text-slate-700 leading-relaxed">
                    {activeTheme.prompt}
                  </p>
                )}
              </Card>

              {motivatingBlocks.length > 0 && (
                <div className="space-y-3">
                  <p className="px-1 text-[13px] text-slate-600 tabular-nums">
                    {motivatingBlocks.length === 1
                      ? '1 texto motivador'
                      : `${motivatingBlocks.length} textos motivadores`}
                  </p>
                  <div className={`grid ${gridColsClass} gap-3.5 sm:gap-4`}>
                    {motivatingBlocks.map((block) => (
                      <article
                        key={block.label}
                        className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs flex flex-col gap-2.5"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1d4ed8]">
                          {block.label}
                        </span>
                        <p className="text-[14px] sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {block.body}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:sticky sm:bottom-4 sm:border sm:border-slate-200/90 sm:rounded-2xl sm:shadow-md sm:px-5 sm:py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="hidden sm:block">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => {
                        setStep('select');
                        window.scrollTo(0, 0);
                      }}
                    >
                      Trocar tema
                    </Button>
                  </div>
                  <Button
                    variant="primary"
                    size="lg"
                    className="min-h-[48px] w-full sm:w-auto sm:shrink-0"
                    onClick={() => {
                      setStep('write');
                      setIsTimerRunning(true);
                      setShowMotivatorsDrawer(false);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Abrir folha de escrita →
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* STEP 2: WRITING */}
        {step === 'write' && themesLoading && selectedTheme !== 'custom' && (
          <LoadingState label="Carregando tema selecionado..." />
        )}

        {step === 'write' && (selectedTheme === 'custom' || !themesLoading) && !activeTheme && (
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

        {step === 'write' && (selectedTheme === 'custom' || !themesLoading) && activeTheme && (
          <div className={inFocusMode ? 'flex-1 flex flex-col pb-4' : 'flex-1 space-y-4 pb-24 sm:pb-6'}>
            {inFocusMode && activeTheme.title && (
              <p className="font-serif text-[15px] sm:text-[16px] font-medium text-slate-400 leading-snug mb-5 select-none">
                {activeTheme.title}
              </p>
            )}

            {rewriteOf && !inFocusMode && (
              <Alert variant="info" title="Modo reescrita de redação">
                Aplique o feedback recebido na versão anterior para elevar sua nota.
              </Alert>
            )}

            {pendingLeadDraft && !text.trim() && !inFocusMode && (
              <div className="rounded-2xl bg-[#eff6ff] border border-blue-200/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    Quer continuar o trecho que você testou na página inicial?
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-1 mt-0.5 italic">
                    “{pendingLeadDraft}”
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setText(pendingLeadDraft);
                      setPendingLeadDraft('');
                      setShowMotivatorsDrawer(false);
                      try {
                        localStorage.removeItem('enem_lead_draft');
                      } catch {
                        // Ignore
                      }
                      showToast('Trecho carregado no editor!', 'success');
                    }}
                  >
                    Usar este trecho
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPendingLeadDraft('');
                      try {
                        localStorage.removeItem('enem_lead_draft');
                      } catch {
                        // Ignore
                      }
                    }}
                  >
                    Descartar
                  </Button>
                </div>
              </div>
            )}

            <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <Card
              padding="none"
              className={
                inFocusMode
                  ? 'bg-transparent! border-0! shadow-none! rounded-none! overflow-visible flex flex-col flex-1 xl:col-span-12'
                  : `overflow-hidden flex flex-col ${
                      rewriteOf ? 'xl:col-span-8' : 'xl:col-span-12'
                    }`
              }
            >
              {rewriteOf && !inFocusMode && (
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
                  {!inFocusMode && (
                  <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200/80 flex flex-wrap justify-between items-center gap-2 sm:gap-3 bg-[#f7f8fa]/90">
                    <div className="hidden sm:flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium tabular-nums text-slate-600">
                      <span
                        className={
                          estimatedLines > 0 && estimatedLines < 8
                            ? 'text-amber-700 font-semibold'
                            : estimatedLines > 30
                            ? 'text-rose-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        ~{estimatedLines}/30 linhas
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{wordCount} palavras</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{paragraphCount} parágrafos</span>
                      {text.length > 10000 && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-500">
                            {text.length}/{MAX_ESSAY_CHARS}
                          </span>
                        </>
                      )}
                      {draftSaveStatus !== 'idle' && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span
                            aria-live="polite"
                            className={`inline-flex items-center gap-1 text-xs font-medium ${
                              draftSaveStatus === 'saved' ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {draftSaveStatus === 'saving' ? (
                              'Salvando…'
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                Salvo{draftSavedTime ? ` às ${draftSavedTime}` : ''}
                              </>
                            )}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="sm:hidden flex items-center gap-2 text-xs font-medium text-slate-500 min-w-0">
                      {draftSaveStatus === 'saving' ? (
                        <span>Salvando…</span>
                      ) : draftSaveStatus === 'saved' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Salvo{draftSavedTime ? ` às ${draftSavedTime}` : ''}
                        </span>
                      ) : (
                        <span>Folha de redação</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {text.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Limpar rascunho"
                          title="Limpar rascunho"
                          className="min-w-[40px] min-h-[40px] text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                          onClick={() => setConfirmClearDraftOpen(true)}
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
                        className="min-h-[40px]"
                        loading={isTranscribing}
                        disabled={submittingMode !== null}
                        iconLeft={<Camera className="w-4 h-4 text-[#1d4ed8]" />}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {isTranscribing ? 'Lendo...' : 'Foto / PDF'}
                      </Button>
                    </div>
                  </div>
                  )}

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
                  <div
                    className={`flex-1 flex flex-col md:flex-row ${
                      inFocusMode ? 'min-h-[calc(100dvh-14rem)]' : 'min-h-[500px]'
                    }`}
                  >
                    <div
                      className={`relative flex-1 ${
                        inFocusMode
                          ? 'bg-transparent min-h-[calc(100dvh-14rem)]'
                          : 'bg-white min-h-[480px] focus-within:ring-2 focus-within:ring-[#1d4ed8]/25 focus-within:ring-inset'
                      }`}
                    >
                      <div
                        ref={backdropRef}
                        className={`absolute inset-0 font-serif whitespace-pre-wrap break-words text-transparent pointer-events-none overflow-y-auto ${
                          inFocusMode
                            ? 'p-0 text-[18px] sm:text-[19px] leading-[1.9]'
                            : 'p-5 sm:p-8 text-[16px] sm:text-[17px] leading-[1.85]'
                        }`}
                        aria-hidden="true"
                      >
                        {!inFocusMode && renderHighlightedText()}
                      </div>
                      <textarea
                        id="essay-editor-textarea"
                        name="essayText"
                        value={text}
                        maxLength={MAX_ESSAY_CHARS}
                        onChange={(e) => setText(e.target.value)}
                        onScroll={handleScroll}
                        aria-label="Texto da redação"
                        className={`absolute inset-0 w-full h-full resize-none focus:outline-none text-slate-900 font-serif bg-transparent overflow-y-auto ${
                          inFocusMode
                            ? 'min-h-[calc(100dvh-14rem)] p-0 text-[18px] sm:text-[19px] leading-[1.9] placeholder:text-slate-300'
                            : 'min-h-[480px] p-5 sm:p-8 text-[16px] sm:text-[17px] leading-[1.85]'
                        }`}
                        placeholder="Escreva sua redação aqui..."
                      />
                    </div>

                    {showInspector && !inFocusMode && (
                      <SmartEditorAssistant
                        text={text}
                        repeatedWords={repeatedWords}
                        checklist={decisionChecklist}
                        isCheckingDecision={isCheckingDecision}
                        autoCheckEnabled={autoCheckEnabled}
                        onToggleAutoCheck={setAutoCheckEnabled}
                        onRunDecisionChecklist={() => {
                          void handleRunDecisionChecklist(false);
                        }}
                        isAnalyzingHighlights={isAnalyzing}
                        onRunHighlightAnalysis={handleRunDraftAnalysis}
                        grammarErrors={grammarErrors}
                        isCheckingGrammar={isCheckingGrammar}
                        onRunGrammarCheck={handleRunGrammarCheck}
                        onApplyGrammarFix={handleApplyGrammarFix}
                        onDismissGrammar={handleDismissGrammar}
                        disabled={submittingMode !== null}
                      />
                    )}
                  </div>
                </div>
              )}

              {rewriteOf && !inFocusMode && activeTab === 'old' && (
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

            {rewriteOf && !inFocusMode && (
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

            {/* Unified bottom action bar */}
            {inFocusMode ? (
              <div className="sticky bottom-0 z-20 bg-[#fcfbf8]/92 backdrop-blur-xs py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={`text-[13px] tabular-nums ${
                      estimatedLines > 30 ? 'text-rose-600 font-medium' : 'text-slate-400'
                    }`}
                  >
                    ~{estimatedLines}/30 linhas
                  </span>
                  <button
                    type="button"
                    disabled={!text.trim() || isTranscribing}
                    onClick={() => {
                      setIsFocusMode(false);
                      setConfirmOutOfRange(false);
                      setShowReviewText(false);
                      setStep('review');
                      window.scrollTo(0, 0);
                    }}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-2.5 rounded-lg text-[13px] font-semibold text-slate-600 hover:text-[#1d4ed8] hover:bg-stone-200/50 disabled:text-slate-300 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                  >
                    Revisar e enviar →
                  </button>
                </div>
              </div>
            ) : (
            <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:sticky sm:bottom-4 sm:border sm:border-slate-200/90 sm:rounded-2xl sm:shadow-md sm:px-5 sm:py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-[13px] font-medium text-slate-600 tabular-nums">
                  <p className="sm:hidden truncate">
                    ~{estimatedLines}/30 linhas · {wordCount} pal.
                  </p>
                  <div className="hidden sm:flex items-center gap-2.5 truncate">
                    <span>
                      ~{estimatedLines}/30 linhas · {wordCount} palavras
                    </span>
                    {userProfile?.role === 'student' && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>
                          Saldo:{' '}
                          <strong className="text-[#1d4ed8]">
                            {billing.aiCreditsRemaining} IA
                          </strong>{' '}
                          ·{' '}
                          <strong className="text-emerald-700">
                            {billing.humanCreditsRemaining} Prof.
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  className="min-h-[44px] sm:min-h-[48px] shrink-0"
                  disabled={!text.trim() || isTranscribing}
                  onClick={() => {
                    setIsFocusMode(false);
                    setConfirmOutOfRange(false);
                    setShowReviewText(false);
                    setStep('review');
                    window.scrollTo(0, 0);
                  }}
                >
                  Revisar e enviar →
                </Button>
              </div>
            </div>
            )}
          </div>
        )}
        {/* STEP 4: REVIEW & SUBMIT */}
        {step === 'review' && (() => {
          const isStudent = userProfile?.role === 'student';
          const hasHumanCredits = !isStudent || billing.humanCreditsRemaining > 0;
          const isOutOfRange = estimatedLines < 8 || estimatedLines > 30;
          const needsOutOfRangeAck = isOutOfRange && !confirmOutOfRange;
          const aiIsPrimary =
            isStudent && billing.humanCreditsRemaining < 1 && billing.aiCreditsRemaining > 0;
          const aiLabel =
            submittingMode === 'ai_instant'
              ? 'Corrigindo sua redação...'
              : 'Corrigir agora com IA';
          const humanLabel =
            submittingMode === 'human'
              ? 'Enviando...'
              : hasHumanCredits
              ? 'Enviar para o Prof. Diego'
              : 'Adquirir correção';
          const isOfficial = activeTheme?.source === 'oficial';

          return (
            <div className="max-w-3xl mx-auto w-full space-y-5 pb-8">
              <Card padding="md" className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {activeTheme?.id === 'custom' ? (
                      <Badge tone="slate" size="sm">
                        Tema livre
                      </Badge>
                    ) : activeTheme?.source === 'oficial' && activeTheme.year ? (
                      <Badge tone="indigo" size="sm">
                        ENEM {activeTheme.year}
                      </Badge>
                    ) : activeTheme?.source === 'inedito' ? (
                      <Badge tone="slate" size="sm">
                        Inédito {activeTheme.year || 2026}
                      </Badge>
                    ) : isOfficial ? (
                      <Badge tone="indigo" size="sm">
                        Oficial
                      </Badge>
                    ) : null}
                    {rewriteOf && (
                      <Badge tone="sky" size="sm">
                        Reescrita
                      </Badge>
                    )}
                    {activeTheme?.axis && activeTheme.id !== 'custom' && (
                      <span className="text-[12px] font-medium text-slate-500 truncate">
                        {activeTheme.axis}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-expanded={showReviewText}
                    onClick={() => setShowReviewText((v) => !v)}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-2 rounded-lg text-[13px] font-semibold text-[#1d4ed8] hover:bg-[#eff6ff] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                  >
                    <span>{showReviewText ? 'Ocultar texto' : 'Ver texto'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        showReviewText ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-slate-900 leading-snug">
                  {activeTheme?.title || 'Redação'}
                </h2>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-slate-600 tabular-nums">
                  <span
                    className={
                      estimatedLines < 8
                        ? 'text-amber-700 font-semibold'
                        : estimatedLines > 30
                        ? 'text-rose-700 font-semibold'
                        : 'text-slate-700'
                    }
                  >
                    ~{estimatedLines}/30 linhas
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>
                    {wordCount} <span className="sm:hidden">pal.</span>
                    <span className="hidden sm:inline">palavras</span>
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>
                    {paragraphCount} <span className="sm:hidden">par.</span>
                    <span className="hidden sm:inline">parágrafos</span>
                  </span>
                  {timeElapsed > 0 && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{formatTime(timeElapsed)}</span>
                    </>
                  )}
                </div>

                {showReviewText && (
                  <div className="pt-3 border-t border-slate-200/80">
                    <div className="rounded-xl bg-[#fcfbf8] border border-stone-200/80 p-4 sm:p-5 max-h-72 overflow-y-auto font-serif text-[15px] leading-[1.85] text-slate-800 whitespace-pre-wrap break-words">
                      {text}
                    </div>
                  </div>
                )}

                {isOutOfRange && (
                  <div className="space-y-2 pt-1">
                    <Alert variant="warning">
                      No ENEM oficial, a folha exige de 8 a 30 linhas (atualmente ~{estimatedLines}).
                    </Alert>
                    <label className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/40 px-3.5 py-2.5 text-[13px] font-medium text-slate-800 cursor-pointer min-h-[44px]">
                      <input
                        type="checkbox"
                        checked={confirmOutOfRange}
                        onChange={(e) => setConfirmOutOfRange(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#1d4ed8] shrink-0"
                      />
                      <span>
                        Confirmar envio mesmo fora do padrão de 8 a 30 linhas (~{estimatedLines} linhas)
                      </span>
                    </label>
                  </div>
                )}

                {inappropriateLanguage ? (
                  <Alert variant="error">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>Linguagem inadequada detectada. Revise seu texto antes de enviar.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStep('write');
                          window.scrollTo(0, 0);
                        }}
                        className="font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        Voltar ao editor
                      </button>
                    </div>
                  </Alert>
                ) : grammarErrors.length > 0 ? (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px] text-amber-950">
                    <span className="tabular-nums">
                      {pluralize(
                        grammarErrors.length,
                        'sugestão de português pendente',
                        'sugestões de português pendentes'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('write');
                        setShowInspector(true);
                        window.scrollTo(0, 0);
                      }}
                      className="font-semibold text-amber-900 hover:underline cursor-pointer"
                    >
                      Revisar no editor
                    </button>
                  </div>
                ) : null}
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card padding="md" className="flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-slate-900">
                        Correção com IA
                      </h3>
                      {isStudent && (
                        <Badge
                          tone={billing.aiCreditsRemaining > 0 ? 'indigo' : 'slate'}
                          size="sm"
                        >
                          {pluralize(billing.aiCreditsRemaining, 'crédito', 'créditos')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[13px] text-slate-600 leading-snug">
                      {isStudent
                        ? 'Nota C1–C5 e parecer em ~30s · 1 crédito'
                        : 'Nota C1–C5 e parecer em ~30s'}
                    </p>
                  </div>
                  <Button
                    variant={aiIsPrimary ? 'primary' : 'secondary'}
                    size="lg"
                    fullWidth
                    className="min-h-[48px]"
                    loading={submittingMode === 'ai_instant'}
                    disabled={submittingMode !== null || !text.trim() || isTranscribing || needsOutOfRangeAck}
                    iconLeft={
                      <Sparkles
                        className={`w-4 h-4 ${aiIsPrimary ? 'text-white' : 'text-[#1d4ed8]'}`}
                      />
                    }
                    onClick={() => handleSubmitEssay('ai_instant')}
                  >
                    {aiLabel}
                  </Button>
                </Card>

                <Card padding="md" className="flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-slate-900">
                        Prof. Diego
                      </h3>
                      {isStudent && (
                        <Badge
                          tone={billing.humanCreditsRemaining > 0 ? 'emerald' : 'slate'}
                          size="sm"
                        >
                          {pluralize(billing.humanCreditsRemaining, 'crédito', 'créditos')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[13px] text-slate-600 leading-snug">
                      {hasHumanCredits
                        ? isStudent
                          ? 'Parecer e áudio de 90s em até 48h úteis · 1 crédito'
                          : 'Parecer e áudio de 90s em até 48h úteis'
                        : 'Áudio de 90s em até 48h úteis · a partir de R$ 19,90'}
                    </p>
                  </div>
                  <Button
                    variant={!aiIsPrimary && hasHumanCredits ? 'primary' : 'secondary'}
                    size="lg"
                    fullWidth
                    className="min-h-[48px]"
                    loading={submittingMode === 'human'}
                    disabled={submittingMode !== null || !text.trim() || isTranscribing || needsOutOfRangeAck}
                    iconLeft={<Send className="w-4 h-4" />}
                    onClick={() => handleSubmitEssay('human')}
                  >
                    {humanLabel}
                  </Button>
                </Card>
              </div>

              {isStudent &&
                (billing.aiCreditsRemaining < 1 || billing.humanCreditsRemaining < 1) && (
                  <p className="text-center text-[13px] text-slate-500">
                    Precisa de créditos?{' '}
                    <Link to="/planos" className="font-semibold text-[#1d4ed8] hover:underline">
                      Ver planos →
                    </Link>
                  </p>
                )}
            </div>
          );
        })()}
      </PageContainer>

      <UpgradeModal
        isOpen={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason || 'ai'}
        billing={billing}
      />

      <ConfirmModal
        open={confirmClearDraftOpen}
        title="Limpar rascunho atual?"
        description="Todo o texto digitado e qualquer prévia de folha digitalizada serão apagados deste dispositivo."
        confirmLabel="Limpar rascunho"
        variant="danger"
        onCancel={() => setConfirmClearDraftOpen(false)}
        onConfirm={() => {
          setText('');
          clearDraftStorage();
          setMediaPreview(null);
          setDraftSaveStatus('idle');
          setConfirmClearDraftOpen(false);
          showToast('Rascunho limpo.', 'info');
        }}
      />
    </div>
  );
}
