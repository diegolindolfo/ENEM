import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { transcribeImage } from '../../services/ai';
import { ArrowLeft, Send, Loader2, Camera, RefreshCw, CheckSquare, Clock, Play, CheckCircle, BookOpen } from 'lucide-react';
import { useToast } from '../../components/Toast';

export default function NewEssay() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const location = useLocation();
  
  const initialThemeId = location.state?.themeId || '';
  const rewriteOf = location.state?.rewriteOf || null;

  const [themes, setThemes] = useState<any[]>([]);
  const [selectedTheme, setSelectedTheme] = useState(initialThemeId);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const [step, setStep] = useState<'select' | 'prep' | 'write' | 'success'>(initialThemeId ? 'prep' : 'select');
  const [activeTab, setActiveTab] = useState<'new' | 'old'>('new');
  const [originalEssay, setOriginalEssay] = useState<any>(null);
  const [originalCorrection, setOriginalCorrection] = useState<any>(null);
  const [checklist, setChecklist] = useState({
    theme: false,
    thesis: false,
    arguments: false,
    proposal: false
  });
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchThemes = async () => {
      const q = query(collection(db, 'themes'), where('active', '==', true));
      const snapshot = await getDocs(q);
      setThemes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    };
    fetchThemes();
  }, []);

  useEffect(() => {
    const fetchOriginalData = async () => {
      if (!rewriteOf) return;
      try {
        const essayDoc = await getDocs(query(collection(db, 'essays'), where('__name__', '==', rewriteOf)));
        if (!essayDoc.empty) {
          const essayData = essayDoc.docs[0].data();
          setOriginalEssay({ id: essayDoc.docs[0].id, ...essayData });
          
          const corrQ = query(collection(db, 'corrections'), where('essayId', '==', rewriteOf));
          const corrSnapshot = await getDocs(corrQ);
          if (!corrSnapshot.empty) {
            setOriginalCorrection({ id: corrSnapshot.docs[0].id, ...corrSnapshot.docs[0].data() });
          }
        }
      } catch (error) {
        console.error("Error fetching original essay data", error);
      }
    };
    fetchOriginalData();
  }, [rewriteOf]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const base64 = await new Promise<{data: string, mime: string}>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          const data = result.split(',')[1];
          resolve({ data, mime: file.type });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const transcribedText = await transcribeImage(base64.data, base64.mime);
      
      if (transcribedText) {
        setText(prev => prev ? prev + '\n\n' + transcribedText : transcribedText);
      }
    } catch (error) {
      console.error("Transcription failed", error);
      showToast("Erro ao transcrever a imagem. Tente novamente ou digite o texto.", 'error');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async () => {
    if (!selectedTheme || !text.trim() || !userProfile) return;

    setLoading(true);
    setIsTimerRunning(false);
    try {
      const theme = themes.find(t => t.id === selectedTheme);
      
      const essayData = {
        studentId: userProfile.uid,
        studentName: userProfile.name,
        themeId: theme.id,
        themeTitle: theme.title,
        text: text,
        status: 'pending',
        submittedAt: new Date().toISOString(),
        rewriteOf: rewriteOf,
        timeSpent: timeElapsed
      };
      
      await addDoc(collection(db, 'essays'), essayData);
      setStep('success');
    } catch (error) {
      console.error("Error submitting essay", error);
      showToast("Erro ao enviar redação.", 'error');
      setIsTimerRunning(true);
    } finally {
      setLoading(false);
    }
  };

  const activeTheme = themes.find(t => t.id === selectedTheme);

  if (step === 'success') {
    return (
      <div className="bg-gray-50 min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-green-100 w-24 h-24 rounded-full flex items-center justify-center mb-6">
          <CheckCircle className="w-12 h-12 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Redação Enviada!</h1>
        <p className="text-gray-600 mb-8 max-w-xs">
          Sua redação foi enviada para correção. Você receberá uma notificação assim que o resultado estiver pronto.
        </p>
        <div className="space-y-3 w-full max-w-xs">
          <Link 
            to="/student/essays"
            className="w-full flex justify-center items-center px-4 py-3 border border-transparent text-sm font-bold rounded-xl shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 transition"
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
            onClick={() => {
              if (step === 'write') setStep('prep');
              else if (step === 'prep' && !initialThemeId) setStep('select');
              else navigate('/student');
            }} 
            className="mr-4 text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">
            {step === 'select' ? 'Escolher Tema' : step === 'prep' ? 'Preparação' : 'Escrevendo'}
          </h1>
        </div>
        
        {step === 'write' && (
          <div className="flex items-center bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg font-mono font-bold text-sm">
            <Clock className="w-4 h-4 mr-2" />
            {formatTime(timeElapsed)}
          </div>
        )}
      </div>

      <div className="flex-1 p-4 flex flex-col max-w-6xl mx-auto w-full">
        {/* STEP 1: SELECT THEME */}
        {step === 'select' && (
          <div className="space-y-6 max-w-xl mx-auto w-full py-8">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
              <label htmlFor="theme" className="block text-sm font-bold text-gray-700 mb-4">
                Qual tema você quer treinar hoje?
              </label>
              <select
                id="theme"
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value)}
                className="block w-full pl-4 pr-10 py-4 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-2xl border bg-gray-50 transition-all"
              >
                <option value="">Selecione um tema...</option>
                {themes.map(theme => (
                  <option key={theme.id} value={theme.id}>{theme.title}</option>
                ))}
              </select>
            </div>
            
            <button
              onClick={() => setStep('prep')}
              disabled={!selectedTheme}
              className="w-full flex justify-center items-center px-4 py-5 border border-transparent text-lg font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-[0.98] hover:shadow-indigo-200"
            >
              Avançar para Preparação
            </button>
          </div>
        )}

        {/* STEP 2: PREPARATION CHECKLIST */}
        {step === 'prep' && activeTheme && (
          <div className="space-y-6 flex-1 flex flex-col max-w-4xl mx-auto w-full py-4">
            {rewriteOf && (
              <div className="bg-blue-50 border-l-4 border-blue-500 p-5 rounded-r-2xl shadow-sm">
                <div className="flex">
                  <RefreshCw className="h-6 w-6 text-blue-500 shrink-0" />
                  <div className="ml-4">
                    <p className="text-base text-blue-800 font-bold">Reescrita de Redação</p>
                    <p className="text-sm text-blue-600 mt-1">Aplique o feedback recebido na versão anterior para alcançar a nota máxima.</p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                  <h2 className="font-bold text-gray-900 mb-4 leading-tight text-xl">{activeTheme.title}</h2>
                  <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100">
                    <p className="text-sm text-indigo-900 leading-relaxed">
                      <strong className="block mb-2 text-indigo-700 text-base">Proposta:</strong> 
                      {activeTheme.prompt}
                    </p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                  <h3 className="font-bold text-gray-900 mb-4 flex items-center">
                    <BookOpen className="w-5 h-5 text-indigo-500 mr-2" />
                    Textos Motivadores
                  </h3>
                  <p className="text-sm text-gray-500 italic">
                    Consulte os textos motivadores na plataforma para embasar seus argumentos.
                  </p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center">
                  <CheckSquare className="w-5 h-5 text-indigo-500 mr-2" />
                  Checklist de Planejamento
                </h3>
                <p className="text-xs text-gray-500 mb-6">Antes de começar a escrever, confirme que você já pensou nestes pontos para evitar tangenciamento.</p>
                
                <div className="space-y-4 flex-1">
                  <label className="flex items-start space-x-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 cursor-pointer transition-all group">
                    <input type="checkbox" checked={checklist.theme} onChange={e => setChecklist({...checklist, theme: e.target.checked})} className="mt-1 w-6 h-6 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500 transition-all" />
                    <div>
                      <span className="block text-base font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">Compreensão do Tema</span>
                      <span className="block text-sm text-gray-500">Li os textos motivadores e entendi o recorte temático.</span>
                    </div>
                  </label>
                  <label className="flex items-start space-x-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 cursor-pointer transition-all group">
                    <input type="checkbox" checked={checklist.thesis} onChange={e => setChecklist({...checklist, thesis: e.target.checked})} className="mt-1 w-6 h-6 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500 transition-all" />
                    <div>
                      <span className="block text-base font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">Tese Clara</span>
                      <span className="block text-sm text-gray-500">Já defini qual será meu posicionamento principal.</span>
                    </div>
                  </label>
                  <label className="flex items-start space-x-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 cursor-pointer transition-all group">
                    <input type="checkbox" checked={checklist.arguments} onChange={e => setChecklist({...checklist, arguments: e.target.checked})} className="mt-1 w-6 h-6 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500 transition-all" />
                    <div>
                      <span className="block text-base font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">Argumentos e Repertório</span>
                      <span className="block text-sm text-gray-500">Sei quais serão meus 2 argumentos e qual repertório usar.</span>
                    </div>
                  </label>
                  <label className="flex items-start space-x-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 cursor-pointer transition-all group">
                    <input type="checkbox" checked={checklist.proposal} onChange={e => setChecklist({...checklist, proposal: e.target.checked})} className="mt-1 w-6 h-6 text-indigo-600 rounded-lg border-gray-300 focus:ring-indigo-500 transition-all" />
                    <div>
                      <span className="block text-base font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">Proposta de Intervenção</span>
                      <span className="block text-sm text-gray-500">Pensei em quem vai fazer o quê, como, e para quê.</span>
                    </div>
                  </label>
                </div>

                <button
                  onClick={() => {
                    setStep('write');
                    setIsTimerRunning(true);
                  }}
                  className="w-full flex justify-center items-center px-4 py-5 border border-transparent text-lg font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-all active:scale-[0.98] mt-8 hover:shadow-indigo-200"
                >
                  <Play className="w-5 h-5 mr-2" />
                  Começar a Escrever
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: WRITING (DISTRACTION FREE / GUIDED REWRITE) */}
        {step === 'write' && (
          <div className="flex-1 flex flex-col lg:flex-row gap-6 h-full min-h-0">
            {/* Main Writing Area */}
            <div className={`flex-1 flex flex-col bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden ${rewriteOf ? 'lg:w-2/3' : 'w-full'}`}>
              {/* Mobile Tabs for Rewrite */}
              {rewriteOf && (
                <div className="flex lg:hidden border-b border-gray-100 bg-gray-50">
                  <button 
                    onClick={() => setActiveTab('new')}
                    className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'new' ? 'bg-white text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
                  >
                    Nova Versão
                  </button>
                  <button 
                    onClick={() => setActiveTab('old')}
                    className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'old' ? 'bg-white text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-400 hover:text-gray-600'}`}
                  >
                    Versão Anterior
                  </button>
                </div>
              )}

              <div className="flex-1 flex flex-col overflow-hidden">
                {(activeTab === 'new') && (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                      <div className="flex items-center space-x-4">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                          {text.split(/\s+/).filter(w => w.length > 0).length} palavras
                        </span>
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                          {text.length} caracteres
                        </span>
                      </div>
                      
                      <div>
                        <input 
                          type="file" 
                          accept="image/*" 
                          className="hidden" 
                          ref={fileInputRef}
                          onChange={handleImageUpload}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          className="inline-flex items-center px-4 py-2 border border-indigo-200 shadow-sm text-xs font-bold rounded-xl text-indigo-700 bg-white hover:bg-indigo-50 focus:outline-none disabled:opacity-50 transition-all"
                        >
                          {isUploading ? (
                            <><Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" /> Lendo...</>
                          ) : (
                            <><Camera className="-ml-1 mr-2 h-4 w-4" /> Foto (OCR)</>
                          )}
                        </button>
                      </div>
                    </div>
                    
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      className="flex-1 w-full p-8 resize-none focus:outline-none text-gray-800 leading-relaxed text-lg font-serif"
                      placeholder="Comece a digitar sua redação aqui..."
                    />

                    <div className="p-4 border-t border-gray-100 bg-gray-50">
                      <button
                        onClick={handleSubmit}
                        disabled={loading || !text.trim() || isUploading}
                        className="w-full flex justify-center items-center px-4 py-4 border border-transparent text-lg font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none disabled:opacity-50 transition-all active:scale-[0.98] hover:shadow-indigo-200"
                      >
                        {loading ? (
                          <><Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5" /> Enviando...</>
                        ) : (
                          <><Send className="-ml-1 mr-2 h-5 w-5" /> Enviar Redação</>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Desktop Sidebar for Rewrite Feedback */}
            {rewriteOf && (
              <div className={`hidden lg:flex lg:w-1/3 flex-col bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden h-full`}>
                <div className="bg-indigo-600 px-4 py-4 text-white">
                  <h3 className="font-bold text-sm flex items-center">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Guia de Reescrita
                  </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-gray-50">
                  <div>
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Texto Original</h4>
                    <div className="bg-white p-5 rounded-2xl border border-gray-100 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap italic font-serif">
                      {originalEssay?.text}
                    </div>
                  </div>
                  
                  {originalCorrection && (
                    <div className="space-y-6">
                      <div>
                        <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3">Feedback do Corretor</h4>
                        <div className="bg-indigo-50 p-5 rounded-2xl border border-indigo-100 text-sm text-indigo-900 leading-relaxed whitespace-pre-wrap">
                          {originalCorrection.feedback}
                        </div>
                      </div>
                      
                      {originalCorrection.annotations && originalCorrection.annotations.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Comentários Específicos</h4>
                          {originalCorrection.annotations.map((ann: any, idx: number) => (
                            <div key={idx} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm hover:border-indigo-200 transition-colors">
                              <p className="text-[10px] text-gray-400 italic mb-2">"{ann.text}"</p>
                              <p className="text-xs text-gray-700 font-medium leading-relaxed">{ann.comment}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Mobile Version of Version Anterior (only shown when tab is active) */}
            {rewriteOf && activeTab === 'old' && (
              <div className="lg:hidden flex-1 overflow-y-auto p-4 space-y-6 bg-gray-50">
                <div>
                  <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Texto Original</h4>
                  <div className="bg-white p-4 rounded-2xl border border-gray-100 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap italic">
                    {originalEssay?.text}
                  </div>
                </div>
                
                {originalCorrection && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Feedback do Corretor</h4>
                      <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 text-sm text-indigo-900 leading-relaxed whitespace-pre-wrap">
                        {originalCorrection.feedback}
                      </div>
                    </div>
                    
                    {originalCorrection.annotations && originalCorrection.annotations.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Comentários Específicos</h4>
                        {originalCorrection.annotations.map((ann: any, idx: number) => (
                          <div key={idx} className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                            <p className="text-[10px] text-gray-400 italic mb-1">"{ann.text}"</p>
                            <p className="text-xs text-gray-700 font-medium">{ann.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
