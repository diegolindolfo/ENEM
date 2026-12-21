import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface LegalPageLayoutProps {
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}

export function LegalPageLayout({ title, updatedAt, children }: LegalPageLayoutProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200/90 bg-white sticky top-0 z-20">
        <nav
          aria-label="Navegação institucional"
          className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2">
            <Link
              to="/"
              aria-label="Voltar para a página inicial"
              className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </Link>
            <BrandLogo to="/" size="sm" />
          </div>
          <Link
            to="/login"
            className="text-sm font-semibold text-[#1d4ed8] hover:text-[#1e40af] rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Entrar
          </Link>
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="mb-8 pb-6 border-b border-slate-200">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-slate-900">
            {title}
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-500">{updatedAt}</p>
        </div>

        <article className="prose prose-slate max-w-none prose-headings:font-serif prose-headings:tracking-[-0.025em] prose-headings:font-semibold prose-a:text-[#1d4ed8] hover:prose-a:text-[#1e40af] prose-a:font-semibold">
          {children}
        </article>
      </main>
    </div>
  );
}
