import React, { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Sparkles, GraduationCap, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BILLING_CATALOG, type BillingSku } from '../lib/billing/catalog';
import { track } from '../lib/analytics';
import { createCheckout } from '../services/billing';
import type { UserBilling } from '../types';
import { useToast } from './Toast';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { buttonStyles } from '../lib/design/styles';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  reason: 'ai' | 'human' | 'daily_limit';
  billing?: UserBilling | null;
}

export function UpgradeModal({ isOpen, onClose, reason, billing }: UpgradeModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const { showToast } = useToast();
  const [loadingSku, setLoadingSku] = useState<BillingSku | null>(null);

  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    canClose: !loadingSku,
  });

  if (!isOpen) return null;

  const isHuman = reason === 'human';
  const featuredSkus: BillingSku[] = isHuman
    ? ['combo_hybrid_30d', 'human_1']
    : ['combo_hybrid_30d', 'pass_ai_30d'];

  const title =
    reason === 'human'
      ? 'Adquira correções com o Prof. Diego'
      : reason === 'daily_limit'
      ? 'Limite diário de apoio atingido'
      : 'Seus créditos de correção com IA acabaram';

  const subtitle =
    reason === 'human'
      ? 'Sua redação é corrigida pessoalmente pelo Prof. Diego Lindolfo com anotações linha a linha e áudio explicativo de até 90s em até 48h úteis.'
      : reason === 'daily_limit'
      ? 'Ative o plano Com Professor ou o plano Prática para liberar mais análises de rascunho, envio por foto e trilhas de prática.'
      : 'Ative o plano Com Professor para treinar com IA e validar 3 versões finais com áudio do Prof. Diego, ou escolha o plano Prática.';

  const handleCheckout = async (sku: BillingSku) => {
    setLoadingSku(sku);
    track('checkout_open', { sku, has_coupon: false });
    try {
      window.sessionStorage.setItem('enem_last_checkout_sku', sku);
    } catch {
      // Ignore storage errors
    }
    try {
      const { checkoutUrl } = await createCheckout(sku);
      window.location.href = checkoutUrl;
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Erro ao iniciar pagamento.',
        'error'
      );
      setLoadingSku(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
        onClick={() => {
          if (!loadingSku) onClose();
        }}
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col focus:outline-none"
      >
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-[#f7f8fa]">
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#1d4ed8] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {isHuman ? (
                <GraduationCap className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 id={titleId} className="font-serif text-xl font-bold text-slate-900">
                {title}
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(loadingSku)}
            aria-label="Fechar janela de planos"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {billing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f8fa] border border-slate-200/80 px-4 py-3 text-xs font-semibold text-slate-700">
              <span>Saldo atual na sua conta:</span>
              <div className="flex items-center gap-3 tabular-nums">
                <Badge tone="slate" className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200">IA: {billing.aiCreditsRemaining} créd.</Badge>
                <Badge tone="emerald">Professor: {billing.humanCreditsRemaining} créd.</Badge>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {featuredSkus.map((sku) => {
              const item = BILLING_CATALOG[sku];
              return (
                <div
                  key={sku}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                    item.highlighted
                      ? 'border-[#1d4ed8] bg-[#eff6ff]/60 ring-1 ring-blue-200'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">{item.name}</h3>
                      {item.badge && (
                        <Badge tone="slate" className="bg-[#eff6ff] text-[#1d4ed8] border-blue-200" size="sm">
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">
                      {item.shortDescription}
                    </p>
                    <p className="text-2xl font-black text-slate-950 tabular-nums">
                      {item.priceFormatted}
                    </p>
                    {item.installmentsNote && (
                      <p className="text-xs text-slate-500 mt-0.5">{item.installmentsNote}</p>
                    )}

                    <ul className="mt-4 space-y-1.5">
                      {item.features.slice(0, 3).map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2 text-xs text-slate-700"
                        >
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    variant={item.highlighted ? 'primary' : 'secondary'}
                    size="md"
                    fullWidth
                    loading={loadingSku === sku}
                    disabled={Boolean(loadingSku && loadingSku !== sku)}
                    onClick={() => handleCheckout(sku)}
                    iconRight={<ArrowRight className="w-4 h-4" />}
                  >
                    {loadingSku === sku ? 'Abrindo Mercado Pago...' : 'Pagar com Pix / Cartão'}
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              Pagamento seguro via Mercado Pago · Garantia de 7 dias se os créditos não forem usados · Seu rascunho não foi perdido
            </span>
            <Link
              to="/planos"
              onClick={onClose}
              className={buttonStyles({ variant: 'ghost', size: 'sm' })}
            >
              Ver todos os planos
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
