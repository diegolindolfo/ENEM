import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { ArrowLeft, CheckCircle, Clock, AlertCircle, FileText, ListChecks, Loader2, MessageCircle, X, Send as SendIcon, Target } from 'lucide-react';
import Markdown from 'react-markdown';
import { generateRewritePlan, createTutorChat } from '../../services/ai';
import { sendEmailNotification } from '../../services/email';
import { useAuth } from '../../AuthContext';

export default function ViewEssay() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [essay, setEssay] = useState<any>(null);
  const [correction, setCorrection] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [rewritePlan, setRewritePlan] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [themePrompt, setThemePrompt] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [selectedComp, setSelectedComp] = useState<number | null>(null);

  const COMPETENCY_DETAILS: Record<number, { title: string, subtitle: string, description: string, tips: string[] }> = {
    1: {
      title: "Competência 1",
      subtitle: "Domínio da norma culta",
      description: "Avalia se você domina as regras de gramática, ortografia, concordância e regência da língua portuguesa escrita.",
      tips: [
        "Revise pontuação, especialmente o uso da vírgula.",
        "Cuidado com a concordância verbal e nominal.",
        "Evite gírias e marcas de oralidade no texto."
      ]
    },
    2: {
      title: "Competência 2",
      subtitle: "Compreender a proposta",
      description: "Avalia se você entendeu o tema, se não fugiu dele e se usou repertório sociocultural (conhecimentos de outras áreas) de forma produtiva.",
      tips: [
        "Garanta que citou todas as palavras-chave do tema na introdução.",
        "Use pelo menos um repertório legitimado (filme, livro, fato histórico).",
        "Mantenha a estrutura dissertativo-argumentativa (Intro, Desenv, Conclusão)."
      ]
    },
    3: {
      title: "Competência 3",
      subtitle: "Organização e Argumentação",
      description: "Avalia sua capacidade de selecionar, relacionar e organizar fatos e opiniões em defesa de um ponto de vista (projeto de texto).",
      tips: [
        "Faça um roteiro antes de escrever para garantir a ordem lógica.",
        "Cada parágrafo de desenvolvimento deve ter uma ideia central clara.",
        "Evite apenas citar fatos; você deve interpretá-los para defender sua tese."
      ]
    },
    4: {
      title: "Competência 4",
      subtitle: "Coesão Textual",
      description: "Avalia o uso de conectivos (conjunções, advérbios, pronomes) para ligar as frases e os parágrafos de forma fluida.",
      tips: [
        "Use conectivos no início de todos os parágrafos (exceto a introdução).",
        "Varie os conectivos para evitar repetições excessivas.",
        "Garanta que as frases dentro do parágrafo também estejam ligadas."
      ]
    },
    5: {
      title: "Competência 5",
      subtitle: "Proposta de Intervenção",
      description: "Avalia sua proposta de solução para o problema, que deve respeitar os direitos humanos e conter 5 elementos obrigatórios.",
      tips: [
        "A proposta deve ter: Agente, Ação, Meio/Modo, Efeito e Detalhamento.",
        "O detalhamento pode ser uma explicação extra sobre qualquer um dos outros 4 elementos.",
        "Garanta que sua proposta resolve o problema que você discutiu no texto."
      ]
    }
  };

  // Chat state
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'model', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatSession, setChatSession] = useState<any>(null);

  useEffect(() => {
    const fetchEssayAndCorrection = async () => {
      if (!id) return;
      try {
        const essayDoc = await getDoc(doc(db, 'essays', id));
        if (essayDoc.exists()) {
          const essayData = essayDoc.data();
          setEssay({ id: essayDoc.id, ...essayData });
          
          const themeDoc = await getDoc(doc(db, 'themes', essayData.themeId));
          if (themeDoc.exists()) {
            setThemePrompt(themeDoc.data().prompt);
          }
          
          if (essayData.status === 'graded') {
            const q = query(collection(db, 'corrections'), where('essayId', '==', id));
            const corrSnapshot = await getDocs(q);
            if (!corrSnapshot.empty) {
              setCorrection({ id: corrSnapshot.docs[0].id, ...corrSnapshot.docs[0].data() });
            }
          }
        }
      } catch (error) {
        console.error("Error fetching essay", error);
      } finally {
        setLoading(false);
      }
    };
    fetchEssayAndCorrection();
  }, [id]);

  const handleGenerateRewritePlan = async () => {
    if (!essay || !correction || !themePrompt) return;
    setGeneratingPlan(true);
    try {
      const plan = await generateRewritePlan(
        essay.text,
        themePrompt,
        correction.feedback,
        correction.scores
      );
      setRewritePlan(plan || "Não foi possível gerar o plano.");
    } catch (error) {
      console.error("Failed to generate rewrite plan", error);
      alert("Erro ao gerar plano de reescrita.");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleOpenChat = () => {
    if (!chatSession && essay && correction && themePrompt) {
      const session = createTutorChat(essay.text, themePrompt, correction.feedback, correction.scores);
      setChatSession(session);
      setChatMessages([
        { role: 'model', text: 'Olá! Sou seu tutor de redação. Vi que você recebeu sua correção. Como posso te ajudar a entender melhor seus erros ou planejar sua reescrita?' }
      ]);
    }
    setIsChatOpen(true);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !chatSession) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsChatLoading(true);

    try {
      const response = await chatSession.sendMessage({ message: userMsg });
      setChatMessages(prev => [...prev, { role: 'model', text: response.text }]);
      
      // Send email notification for AI tutor message
      if (userProfile?.email) {
        sendEmailNotification({
          to: userProfile.email,
          subject: `Nova mensagem do Tutor IA sobre sua redação`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #4f46e5;">O Tutor IA respondeu!</h2>
              <p>Você tem uma nova mensagem do seu tutor sobre a redação <strong>"${essay.themeTitle}"</strong>.</p>
              <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0; color: #374151; font-style: italic;">
                "${response.text.substring(0, 150)}${response.text.length > 150 ? '...' : ''}"
              </div>
              <a href="${window.location.origin}/student/essays" style="display: inline-block; background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Continuar Conversa</a>
            </div>
          `
        }).catch(err => console.error("Failed to send tutor email", err));
      }
    } catch (error) {
      console.error("Chat error:", error);
      setChatMessages(prev => [...prev, { role: 'model', text: 'Desculpe, tive um problema ao processar sua mensagem. Pode tentar novamente?' }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  if (!essay) return <div className="min-h-screen flex items-center justify-center">Redação não encontrada.</div>;

  const statusConfig = {
    pending: { icon: Clock, text: 'Aguardando Correção', color: 'text-yellow-600', bg: 'bg-yellow-100' },
    grading: { icon: AlertCircle, text: 'Em Correção', color: 'text-blue-600', bg: 'bg-blue-100' },
    graded: { icon: CheckCircle, text: 'Corrigida', color: 'text-green-600', bg: 'bg-green-100' },
  };

  const currentStatus = statusConfig[essay.status as keyof typeof statusConfig];
  const StatusIcon = currentStatus.icon;

  const renderAnnotatedText = () => {
    if (!essay?.text) return null;
    const annotations = correction?.annotations || [];
    if (annotations.length === 0) return essay.text;

    const sorted = [...annotations].sort((a: any, b: any) => a.start - b.start);
    const elements = [];
    let lastIndex = 0;

    sorted.forEach((ann: any, i: number) => {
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

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-4 py-4 flex items-center sticky top-0 z-10">
        <Link to="/student" className="mr-4 text-gray-500 hover:text-gray-900">
          <ArrowLeft className="h-6 w-6" />
        </Link>
        <h1 className="text-lg font-bold text-gray-900 truncate pr-4">{essay.themeTitle}</h1>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Essay Text (Main Content) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Status Card */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex justify-between items-center">
              <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">Status</p>
                <div className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${currentStatus.bg} ${currentStatus.color}`}>
                  <StatusIcon className="mr-1.5 h-3.5 w-3.5" />
                  {currentStatus.text}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">Enviada em</p>
                <p className="text-sm font-bold text-gray-900">
                  {new Date(essay.submittedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            {/* Original Text */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-sm font-bold text-gray-900">Seu Texto Original</h3>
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

            {correction?.annotations && correction.annotations.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-4 py-4 border-b border-gray-100">
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Comentários do Corretor</h4>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {correction.annotations.map((ann: any) => (
                    <div 
                      key={ann.id} 
                      className={`p-3 rounded-xl border transition-colors cursor-pointer ${selectedAnnotationId === ann.id ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50 border-gray-100'}`}
                      onClick={() => setSelectedAnnotationId(ann.id)}
                    >
                      <p className="text-xs text-gray-500 italic mb-1">"{ann.text}"</p>
                      <p className="text-sm text-gray-900">{ann.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Results and Actions */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            {/* Correction Results */}
            {correction && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="bg-indigo-600 px-4 py-8 text-center">
                  <p className="text-indigo-100 text-sm font-medium uppercase tracking-wider mb-1">Nota Final</p>
                  <p className="text-6xl font-black text-white">{correction.totalScore}</p>
                </div>
                
                <div className="p-6">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3 px-1">Toque para ver detalhes</p>
                  <div className="grid grid-cols-5 gap-2 mb-8">
                    {[1, 2, 3, 4, 5].map(c => (
                      <button 
                        key={c} 
                        onClick={() => setSelectedComp(c)}
                        className="bg-gray-50 rounded-xl p-2 text-center border border-gray-100 hover:bg-indigo-50 hover:border-indigo-200 transition active:scale-95 group"
                      >
                        <div className="text-[10px] font-bold text-gray-400 mb-1 group-hover:text-indigo-400">C{c}</div>
                        <div className="text-sm font-bold text-gray-900 group-hover:text-indigo-600">{correction.scores[`c${c}`]}</div>
                      </button>
                    ))}
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center">
                      <FileText className="w-4 h-4 mr-1.5 text-indigo-500" />
                      Parecer do Corretor
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {correction.feedback}
                    </div>
                    <p className="mt-3 text-xs text-gray-400 text-right font-medium">
                      Corrigido por: {correction.correctorName}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Rewrite Plan Section */}
            {correction && (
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
                        Quer saber exatamente o que mudar para tirar uma nota maior?
                      </p>
                      <button
                        onClick={handleGenerateRewritePlan}
                        className="w-full inline-flex justify-center items-center px-4 py-3 border border-transparent text-sm font-bold rounded-xl shadow-sm text-white bg-green-600 hover:bg-green-700 transition active:scale-[0.98]"
                      >
                        Gerar Plano com IA
                      </button>
                    </div>
                  )}
                  {generatingPlan && (
                    <div className="flex flex-col items-center justify-center py-6">
                      <Loader2 className="animate-spin h-8 w-8 text-green-600 mb-3" />
                      <p className="text-sm text-gray-500 text-center">Analisando seus erros e montando um plano de ação...</p>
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

            {/* Rewrite Action */}
            <div className="pt-2">
              <button
                onClick={() => navigate('/student/new-essay', { state: { themeId: essay.themeId, rewriteOf: essay.id } })}
                className="w-full inline-flex justify-center items-center px-4 py-4 border border-transparent text-base font-bold rounded-2xl shadow-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-all hover:shadow-indigo-200 active:scale-[0.98]"
              >
                Reescrever esta Redação
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Competency Detail Modal */}
      {selectedComp && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedComp(null)}></div>
          <div className="relative bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom duration-300">
            <div className="bg-indigo-600 p-6 text-white">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="text-2xl font-black">{COMPETENCY_DETAILS[selectedComp].title}</h3>
                  <p className="text-indigo-100 font-medium">{COMPETENCY_DETAILS[selectedComp].subtitle}</p>
                </div>
                <button onClick={() => setSelectedComp(null)} className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-4 flex items-baseline space-x-2">
                <span className="text-4xl font-black">{correction.scores[`c${selectedComp}`]}</span>
                <span className="text-indigo-200 font-bold">/ 200 pontos</span>
              </div>
            </div>
            
            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">O que é avaliado?</h4>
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
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 mr-2 shrink-0"></div>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>

              <button 
                onClick={() => setSelectedComp(null)}
                className="w-full bg-gray-900 text-white font-bold py-4 rounded-2xl hover:bg-gray-800 transition active:scale-[0.98]"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Chat Button */}
      {correction && !isChatOpen && (
        <button
          onClick={handleOpenChat}
          className="fixed bottom-6 right-6 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 transition-transform hover:scale-105 z-50 flex items-center justify-center"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div className="fixed bottom-0 right-0 w-full md:w-96 md:bottom-6 md:right-6 bg-white rounded-t-2xl md:rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-50 h-[80vh] md:h-[500px] overflow-hidden">
          {/* Chat Header */}
          <div className="bg-indigo-600 px-4 py-3 flex justify-between items-center text-white">
            <div className="flex items-center">
              <MessageCircle className="w-5 h-5 mr-2" />
              <h3 className="font-bold text-sm">Tutor IA</h3>
            </div>
            <button onClick={() => setIsChatOpen(false)} className="text-indigo-100 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 p-4 overflow-y-auto bg-gray-50 flex flex-col space-y-4">
            {chatMessages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-sm'}`}>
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
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm flex items-center space-x-2">
                  <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
              </div>
            )}
          </div>

          {/* Chat Input */}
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
                className="bg-indigo-600 text-white p-2 rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
