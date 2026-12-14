import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { buttonStyles } from '../lib/design/styles';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Erro inesperado na interface.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <Card padding="lg" className="max-w-md w-full text-center shadow-sm">
            <div
              className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4"
              aria-hidden="true"
            >
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
              Algo deu errado
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Ocorreu uma falha inesperada ao exibir esta tela. Você pode recarregar a página ou
              voltar ao início.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="primary"
                fullWidth
                iconLeft={<RotateCcw className="w-4 h-4" />}
                onClick={() => window.location.reload()}
              >
                Recarregar
              </Button>
              <a
                href="/"
                className={buttonStyles({ variant: 'secondary', fullWidth: true })}
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                Início
              </a>
            </div>
          </Card>
        </main>
      );
    }

    return this.props.children;
  }
}
