import React, { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { signInWithGoogle } from '../firebase';
import { track } from '../lib/analytics';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useToast } from '../components/Toast';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert, LoadingState } from '../components/ui/States';

function GoogleGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
      />
    </svg>
  );
}

export default function Login() {
  const { currentUser, userProfile, loading, authError } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const [signingIn, setSigningIn] = useState(false);

  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '';
  const refParam = (searchParams.get('ref') || '').trim();

  useEffect(() => {
    if (refParam && refParam.length <= 128) {
      try {
        localStorage.setItem('enem_pending_ref', refParam);
      } catch {
        // Ignore storage errors
      }
    }
  }, [refParam]);

  useEffect(() => {
    if (!loading && currentUser && userProfile) {
      if (safeRedirect) {
        navigate(safeRedirect, { replace: true });
        return;
      }
      if (userProfile.role === 'student') navigate('/student');
      else if (userProfile.role === 'corrector') navigate('/corrector');
      else if (userProfile.role === 'admin') navigate('/admin');
    }
  }, [currentUser, userProfile, loading, navigate, safeRedirect]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      const user = await signInWithGoogle();
      if (user) {
        const createdMs = user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : NaN;
        const lastSignInMs = user.metadata?.lastSignInTime ? Date.parse(user.metadata.lastSignInTime) : NaN;
        const isNewUser =
          Number.isFinite(createdMs) &&
          Number.isFinite(lastSignInMs) &&
          Math.abs(lastSignInMs - createdMs) < 10_000;
        if (isNewUser) {
          track('signup', { method: 'google' });
        }
        track('login', { method: 'google' });
      }
    } catch (error) {
      console.error(error);
      showToast('Erro ao fazer login com o Google.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  if (loading) {
    return <LoadingState fullScreen label="Carregando sessão..." />;
  }

  const highlights = [
    '2 correções completas grátis com IA — a 1ª já gera nota e diagnóstico nas 5 competências',
    'Diagnóstico por competência e plano de estudo personalizado',
    'Digite na hora ou envie foto da sua folha escrita à mão',
  ];

  return (
    <main className="min-h-screen bg-[#f7f8fa] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center mb-5">
          <BrandLogo to="/" size="lg" showWordmark={false} />
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-950 tracking-tight">
          Entrar na Disserte
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-sm mx-auto">
          Comece grátis com 2 correções completas por IA — a 1ª já entrega seu diagnóstico nas 5 competências e plano de estudo.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card padding="lg" className="shadow-sm space-y-6">
          {authError && <Alert variant="error">{authError}</Alert>}
          {refParam && (
            <Alert variant="success">
              Convite detectado: ganhe +1 crédito de IA bônus ao entrar!
            </Alert>
          )}

          <Button
            variant="primary"
            size="lg"
            fullWidth
            loading={signingIn}
            onClick={handleLogin}
            iconLeft={<GoogleGlyph />}
            iconRight={<ArrowRight className="w-4 h-4" />}
          >
            {signingIn ? 'Conectando...' : 'Entrar com Google'}
          </Button>
          <div className="-mt-3 text-center space-y-1 text-xs text-slate-500">
            <p>Acesso com conta Google · sem senha nova nem cartão de crédito</p>
            <p className="text-slate-500">
              Não tem conta Google? Você pode criar uma gratuitamente ao clicar acima.
            </p>
          </div>

          <div className="border-t border-slate-200/80 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              O que você encontra na plataforma
            </p>
            <ul className="space-y-2.5">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-200/80 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <Link
              to="/"
              className="font-semibold text-[#1d4ed8] hover:text-[#1e40af] rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              Voltar ao início
            </Link>
            <div className="flex items-center gap-3">
              <Link
                to="/termos"
                className="hover:text-slate-900 rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Termos
              </Link>
              <Link
                to="/privacidade"
                className="hover:text-slate-900 rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                Privacidade
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
