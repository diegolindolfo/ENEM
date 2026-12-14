import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  onBack?: () => void;
  backLabel?: string;
  badge?: React.ReactNode;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  sticky?: boolean;
  wide?: boolean;
  children?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  onBack,
  backLabel = 'Voltar',
  badge,
  leading,
  actions,
  sticky = true,
  wide = false,
  children,
}: PageHeaderProps) {
  const maxWidthClass = wide ? 'max-w-7xl' : 'max-w-6xl';

  return (
    <header
      className={`bg-white border-b border-slate-200/90 print:hidden ${
        sticky ? 'sticky top-0 z-20' : ''
      }`}
    >
      <div className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {backTo ? (
              <Link
                to={backTo}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </Link>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            ) : null}

            {leading && <div className="shrink-0">{leading}</div>}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
                  {title}
                </h1>
                {badge && <div className="shrink-0">{badge}</div>}
              </div>
              {subtitle && (
                <p className="mt-0.5 text-sm text-slate-600 line-clamp-2">{subtitle}</p>
              )}
            </div>
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
        </div>

        {children && <div className="mt-4">{children}</div>}
      </div>
    </header>
  );
}

interface PageContainerProps {
  wide?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function PageContainer({ wide = false, className = '', children }: PageContainerProps) {
  const maxWidthClass = wide ? 'max-w-7xl' : 'max-w-6xl';
  return (
    <div className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${className}`}>
      {children}
    </div>
  );
}
