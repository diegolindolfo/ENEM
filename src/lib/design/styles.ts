export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'subtle' | 'inverted';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#1d4ed8] text-white hover:bg-[#1e40af] border border-transparent shadow-xs',
  secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-xs',
  subtle: 'bg-[#eff6ff] text-[#1d4ed8] border border-blue-200/80 hover:bg-blue-100/70',
  ghost: 'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-xs',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 border border-transparent shadow-xs',
  inverted: 'bg-white text-[#1d4ed8] hover:bg-blue-50 border border-transparent shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-[13px] rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3.5 text-[15px] rounded-xl gap-2',
};

export function buttonStyles({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
}: ButtonStyleOptions = {}): string {
  return [
    'inline-flex items-center justify-center font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2',
    'disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] cursor-pointer',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export const inputClassName =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-500 transition-[border-color,box-shadow] duration-200 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/25 disabled:bg-slate-50 disabled:text-slate-500';

export const selectClassName =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] font-medium text-slate-900 transition-[border-color,box-shadow] duration-200 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/25 disabled:bg-slate-50 disabled:text-slate-500';

export const textareaClassName =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-500 transition-[border-color,box-shadow] duration-200 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/25 disabled:bg-slate-50 disabled:text-slate-500';

export const essayReadingClassName =
  'font-serif text-[16px] sm:text-[17px] leading-[1.85] text-slate-900 max-w-[65ch] whitespace-pre-wrap break-words';
