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
  tabs?: React.ReactNode;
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
  tabs,
  sticky = true,
  wide = false,
  children,
}: PageHeaderProps) {
  const maxWidthClass = wide ? 'max-w-7xl' : 'max-w-6xl';

  return (
    <header
      className={`bg-[#f7f8fa]/95 backdrop-blur-xs border-b border-slate-200/80 print:hidden ${
        sticky ? 'md:sticky md:top-0 z-20' : ''
      }`}
    >
      <div
        className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 ${
          tabs ? 'pt-5 sm:pt-6 pb-0' : 'py-5 sm:py-6'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {backTo ? (
              <Link
                to={backTo}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-xl text-slate-600 hover:bg-white hover:text-slate-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </Link>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-xl text-slate-600 hover:bg-white hover:text-slate-900 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            ) : null}

            {leading && <div className="shrink-0">{leading}</div>}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-2xl sm:text-[1.875rem] font-semibold tracking-[-0.025em] text-slate-900 break-words leading-tight">
                  {title}
                </h1>
                {badge && <div className="shrink-0">{badge}</div>}
              </div>
              {subtitle && (
                <p className="mt-1 text-[15px] text-slate-600 line-clamp-2 max-w-[65ch]">{subtitle}</p>
              )}
            </div>
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
        </div>

        {children && <div className={tabs ? 'mt-4' : 'mt-4'}>{children}</div>}
        {tabs && <div className="mt-4">{tabs}</div>}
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
    <div className={`w-full ${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${className}`}>
      {children}
    </div>
  );
}
