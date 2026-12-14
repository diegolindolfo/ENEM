import React from 'react';
import { Loader2, AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export function LoadingState({
  label = 'Carregando...',
  fullScreen = false,
  className = '',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-center ${
        fullScreen ? 'min-h-screen bg-slate-50 p-6' : 'py-14 px-4'
      } ${className}`}
    >
      <Loader2 className="w-7 h-7 animate-spin text-indigo-600" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-2xl bg-white border border-slate-200/90 shadow-xs px-6 py-12 text-center ${className}`}
    >
      <div
        className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

type AlertVariant = 'error' | 'warning' | 'info' | 'success';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const ALERT_STYLES: Record<
  AlertVariant,
  { box: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  error: {
    box: 'bg-rose-50 border-rose-200 text-rose-900',
    iconColor: 'text-rose-600',
    Icon: XCircle,
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 text-amber-950',
    iconColor: 'text-amber-600',
    Icon: AlertTriangle,
  },
  info: {
    box: 'bg-sky-50 border-sky-200 text-sky-950',
    iconColor: 'text-sky-600',
    Icon: Info,
  },
  success: {
    box: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    iconColor: 'text-emerald-600',
    Icon: CheckCircle2,
  },
};

export function Alert({
  variant = 'info',
  title,
  children,
  className = '',
}: AlertProps) {
  const { box, iconColor, Icon } = ALERT_STYLES[variant];
  const isAssertive = variant === 'error' || variant === 'warning';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${box} ${className}`}
    >
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="text-xs sm:text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
