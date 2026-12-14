import React, { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { signInWithGoogle } from '../firebase';
import { BookOpen, PenTool, BrainCircuit, ArrowRight, AlertTriangle } from 'lucide-react';
import { useToast } from '../components/Toast';

export default function Login() {
  const { currentUser, userProfile, loading, authError } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    if (!loading && currentUser && userProfile) {
      if (userProfile.role === 'student') navigate('/student');
      else if (userProfile.role === 'corrector') navigate('/corrector');
      else if (userProfile.role === 'admin') navigate('/admin');
    }
  }, [currentUser, userProfile, loading, navigate]);

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
      showToast('Erro ao fazer login com o Google.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-pulse flex flex-col items-center">
          <BookOpen className="h-12 w-12 text-indigo-300 mb-4" />
          <div className="h-4 w-24 bg-indigo-200 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob" />
      <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-purple-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000" />
      <div className="absolute bottom-[-20%] left-[20%] w-96 h-96 bg-pink-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center">
          <Link
            to="/"
            className="bg-indigo-600 p-3 rounded-2xl shadow-lg shadow-indigo-200 hover:scale-105 transition-transform"
          >
            <BookOpen size={40} className="text-white" />
          </Link>
        </div>
        <h2 className="mt-6 text-center text-4xl font-extrabold text-gray-900 tracking-tight">
          Enem AI
        </h2>
        <p className="mt-2 text-center text-base text-gray-600 max-w-sm mx-auto">
          A plataforma de correção de redação que une o motor oficial INEP 2025 à precisão humana.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-white/80 backdrop-blur-xl py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-3xl sm:px-10 border border-white/50">
          <div className="space-y-6">
            {authError && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{authError}</span>
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={handleLogin}
                className="w-full flex justify-center items-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all active:scale-[0.98]"
              >
                Entrar com Google
                <ArrowRight className="ml-2 h-4 w-4" />
              </button>
            </div>

            <div className="mt-8">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-4 bg-white/80 text-gray-500 font-medium">
                    Recursos da plataforma
                  </span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4">
                <div className="flex items-center p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                  <div className="bg-indigo-100 p-2 rounded-lg mr-3">
                    <PenTool className="h-5 w-5 text-indigo-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    Correção detalhada por competência (C1–C5)
                  </span>
                </div>
                <div className="flex items-center p-3 bg-purple-100/50 rounded-xl border border-purple-100">
                  <div className="bg-purple-100 p-2 rounded-lg mr-3">
                    <BrainCircuit className="h-5 w-5 text-purple-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    Treino instantâneo com IA ou revisão humana
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 text-center">
              <Link
                to="/"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-500 transition-colors"
              >
                Voltar para a página inicial
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
