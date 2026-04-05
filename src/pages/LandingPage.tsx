import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  BookOpen, 
  PenTool, 
  BrainCircuit, 
  ArrowRight, 
  CheckCircle2, 
  MessageSquare, 
  TrendingUp, 
  Users, 
  ShieldCheck,
  Zap,
  ChevronRight,
  Star
} from 'lucide-react';
import { useAuth } from '../AuthContext';

export default function LandingPage() {
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();

  const handleCTA = () => {
    if (currentUser && userProfile) {
      if (userProfile.role === 'student') navigate('/student');
      else if (userProfile.role === 'corrector') navigate('/corrector');
      else if (userProfile.role === 'admin') navigate('/admin');
    } else {
      navigate('/login');
    }
  };

  const features = [
    {
      title: "Correção Híbrida",
      description: "O melhor dos dois mundos: a sensibilidade humana de corretores experientes unida à agilidade da Inteligência Artificial.",
      icon: <Zap className="w-6 h-6 text-amber-500" />,
      color: "bg-amber-50"
    },
    {
      title: "Tutor IA 24/7",
      description: "Tire dúvidas sobre sua correção a qualquer momento com nosso tutor especializado nas competências do ENEM.",
      icon: <MessageSquare className="w-6 h-6 text-indigo-500" />,
      color: "bg-indigo-50"
    },
    {
      title: "Plano de Reescrita",
      description: "Receba um roteiro passo a passo gerado por IA para transformar sua redação atual em uma nota 1000.",
      icon: <PenTool className="w-6 h-6 text-emerald-500" />,
      color: "bg-emerald-50"
    },
    {
      title: "Análise por Competência",
      description: "Feedback detalhado em cada uma das 5 competências do ENEM, identificando exatamente onde você precisa melhorar.",
      icon: <TrendingUp className="w-6 h-6 text-blue-500" />,
      color: "bg-blue-50"
    }
  ];



  return (
    <div className="min-h-screen bg-white font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="bg-indigo-600 p-1.5 rounded-lg">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black text-gray-900 tracking-tight">Enem AI</span>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="#features" className="text-sm font-medium text-gray-600 hover:text-indigo-600 transition-colors">Recursos</a>
              <a href="#how-it-works" className="text-sm font-medium text-gray-600 hover:text-indigo-600 transition-colors">Como Funciona</a>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/login" className="text-sm font-bold text-gray-700 hover:text-indigo-600 transition-colors">Entrar</Link>
              <button 
                onClick={handleCTA}
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
              >
                Começar Agora
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden">
        {/* Background Blobs */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-indigo-50 rounded-full blur-3xl -z-10 opacity-50"></div>
        
        <div className="max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-widest mb-6 border border-indigo-100">
              <Star className="w-3 h-3 mr-2 fill-indigo-500" />
              Correção Inteligente de Redações
            </span>
            
            <div className="flex flex-col items-center mb-8">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="relative mb-4"
              >
                <div className="absolute inset-0 bg-indigo-400/20 rounded-full blur-2xl animate-pulse"></div>
                <img 
                  src="/assets/escritor.png" 
                  alt="Mascote Escritor" 
                  className="w-32 h-32 md:w-40 md:h-40 object-contain relative z-10 drop-shadow-2xl"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
              <h1 className="text-5xl md:text-7xl font-black text-gray-900 tracking-tight leading-[1.1] mb-6">
                Sua jornada rumo à <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">Nota 1000</span> começa aqui.
              </h1>
            </div>
            <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto mb-10 leading-relaxed">
              A única plataforma que combina a precisão de corretores humanos com a agilidade da Inteligência Artificial para acelerar sua aprovação.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button 
                onClick={handleCTA}
                className="w-full sm:w-auto bg-indigo-600 text-white px-8 py-4 rounded-2xl text-lg font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 flex items-center justify-center group"
              >
                Começar agora gratuitamente
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                onClick={() => navigate('/login')}
                className="w-full sm:w-auto bg-white text-gray-700 px-8 py-4 rounded-2xl text-lg font-bold border border-gray-200 hover:bg-gray-50 transition-all flex items-center justify-center"
              >
                Entrar na plataforma
              </button>
            </div>
          </motion.div>

          {/* App Preview Mockup */}
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-20 relative"
          >
            <div className="relative mx-auto max-w-4xl rounded-3xl border border-gray-200 bg-white shadow-2xl overflow-hidden p-2">
              <div className="rounded-2xl w-full bg-gradient-to-br from-indigo-50 via-white to-purple-50 aspect-[3/2] flex items-center justify-center">
                <div className="text-center">
                  <div className="bg-indigo-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <BookOpen className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-2xl font-black text-gray-900 mb-2">Enem AI</p>
                  <p className="text-gray-500 font-medium">Correção inteligente para sua redação</p>
                </div>
              </div>
              {/* Floating UI elements */}
              <div className="absolute top-1/4 -right-10 bg-white p-4 rounded-2xl shadow-xl border border-gray-100 hidden lg:block animate-bounce animation-delay-1000">
                <div className="flex items-center space-x-3">
                  <div className="bg-green-100 p-2 rounded-xl">
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase">Nota Final</p>
                    <p className="text-xl font-black text-gray-900">960</p>
                  </div>
                </div>
              </div>
              <div className="absolute bottom-1/4 -left-10 bg-white p-4 rounded-2xl shadow-xl border border-gray-100 hidden lg:block animate-bounce">
                <div className="flex items-center space-x-3">
                  <div className="bg-indigo-100 p-2 rounded-xl">
                    <BrainCircuit className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase">Tutor IA</p>
                    <p className="text-sm font-bold text-gray-900">Sugestão de melhoria enviada!</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Value Props Section */}
      <section className="py-12 border-y border-gray-100 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { icon: <BrainCircuit className="w-6 h-6 text-indigo-600" />, label: 'IA + Humano' },
              { icon: <PenTool className="w-6 h-6 text-emerald-600" />, label: 'Por Competência' },
              { icon: <TrendingUp className="w-6 h-6 text-blue-600" />, label: 'Plano de Reescrita' },
              { icon: <ShieldCheck className="w-6 h-6 text-amber-600" />, label: 'Critérios Oficiais' },
            ].map((item, idx) => (
              <div key={idx} className="text-center flex flex-col items-center">
                <div className="bg-white w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm border border-gray-100 mb-3">
                  {item.icon}
                </div>
                <p className="text-sm font-bold text-gray-700">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-sm font-bold text-indigo-600 uppercase tracking-[0.2em] mb-3">Recursos Exclusivos</h2>
            <p className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight">Tudo o que você precisa para evoluir.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, idx) => (
              <motion.div 
                key={idx}
                whileHover={{ y: -5 }}
                className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-xl hover:shadow-indigo-50 transition-all"
              >
                <div className={`${feature.color} w-14 h-14 rounded-2xl flex items-center justify-center mb-6`}>
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section id="how-it-works" className="py-24 px-4 bg-indigo-900 text-white overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-0 left-0 w-96 h-96 bg-indigo-400 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-400 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-sm font-bold text-indigo-300 uppercase tracking-[0.2em] mb-4">Metodologia</h2>
              <h3 className="text-4xl md:text-5xl font-black mb-8 tracking-tight">O caminho mais curto para a sua aprovação.</h3>
              
              <div className="space-y-8">
                {[
                  { step: "01", title: "Escreva e envie", desc: "Escolha um dos nossos temas atualizados e envie sua redação diretamente pela plataforma." },
                  { step: "02", title: "Correção em tempo recorde", desc: "Nossa IA faz uma pré-análise instantânea e um corretor humano finaliza com feedback detalhado." },
                  { step: "03", title: "Aprenda com o Tutor", desc: "Use o Chat Tutor para tirar dúvidas específicas sobre os erros apontados na sua correção." },
                  { step: "04", title: "Reescreva e evolua", desc: "Siga o plano de reescrita gerado por IA para corrigir seus pontos fracos e subir sua nota." }
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start space-x-6">
                    <span className="text-3xl font-black text-indigo-400/30">{item.step}</span>
                    <div>
                      <h4 className="text-xl font-bold mb-2">{item.title}</h4>
                      <p className="text-indigo-100/70 text-sm leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square bg-indigo-800 rounded-[3rem] p-8 shadow-2xl border border-indigo-700/50 flex items-center justify-center">
                <div className="text-center">
                  <div className="bg-indigo-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                    <TrendingUp className="w-10 h-10 text-white" />
                  </div>
                  <p className="text-4xl font-black mb-2">5 Competências</p>
                  <p className="text-indigo-200 font-medium">Feedback detalhado em cada área avaliada</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4">
        <div className="max-w-5xl mx-auto bg-gradient-to-br from-indigo-600 to-purple-700 rounded-[3rem] p-12 md:p-20 text-center text-white shadow-2xl shadow-indigo-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
          
          <h2 className="text-3xl md:text-5xl font-black mb-6 relative z-10">Pronto para garantir sua vaga na universidade?</h2>
          <p className="text-indigo-100 text-lg mb-10 max-w-2xl mx-auto relative z-10">
            Comece a transformar sua escrita com o Enem AI. Crie sua conta e receba sua primeira correção.
          </p>
          <button 
            onClick={handleCTA}
            className="bg-white text-indigo-600 px-10 py-5 rounded-2xl text-xl font-bold hover:bg-indigo-50 transition-all shadow-xl active:scale-95 relative z-10"
          >
            Criar minha conta grátis
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-gray-100 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex items-center space-x-2">
              <div className="bg-indigo-600 p-1.5 rounded-lg">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black text-gray-900 tracking-tight">Enem AI</span>
            </div>
            <div className="flex space-x-8">
              <Link to="/termos" className="text-sm font-medium text-gray-500 hover:text-indigo-600">Termos de Uso</Link>
              <Link to="/privacidade" className="text-sm font-medium text-gray-500 hover:text-indigo-600">Privacidade</Link>
              <a href="mailto:contato@enemai.com" className="text-sm font-medium text-gray-500 hover:text-indigo-600">Contato</a>
            </div>
            <p className="text-sm text-gray-400">© 2026 Enem AI. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
