import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Sparkles, GraduationCap, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BILLING_CATALOG, type BillingSku } from '../lib/billing/catalog';
import { createCheckout } from '../services/billing';
import type { UserBilling } from '../types';
import { useToast } from './Toast';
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
  const { showToast } = useToast();
  const [loadingSku, setLoadingSku] = useState<BillingSku | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loadingSku) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose, loadingSku]);

  if (!isOpen) return null;

  const isHuman = reason === 'human';
  const featuredSkus: BillingSku[] = isHuman
    ? ['human_1', 'human_5']
    : ['pass_ai_30d', 'pass_ai_annual'];

  const title =
    reason === 'human'
      ? 'Adquira créditos de correção humana'
      : reason === 'daily_limit'
      ? 'Limite diário de apoio atingido'
      : 'Seus créditos de correção IA acabaram';

  const subtitle =
    reason === 'human'
      ? 'Sua redação é corrigida pessoalmente por professor de Língua Portuguesa com anotações linha a linha em até 24h úteis.'
      : reason === 'daily_limit'
      ? 'Ative um Passe ENEM IA para liberar mais análises de rascunho, OCR e sessões diárias do Tutor IA.'
      : 'Ative o Passe ENEM IA para continuar corrigindo e reescrevendo na hora pelo motor auditável INEP.';

  const handleCheckout = async (sku: BillingSku) => {
    setLoadingSku(sku);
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

      <div className="relative bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {isHuman ? (
                <GraduationCap className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 id={titleId} className="text-lg font-bold text-slate-900">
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {billing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs font-semibold text-slate-700">
              <span>Saldo atual na sua conta:</span>
              <div className="flex items-center gap-3 tabular-nums">
                <Badge tone="indigo">IA: {billing.aiCreditsRemaining} créd.</Badge>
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
                      ? 'border-indigo-400 bg-indigo-50/40 ring-1 ring-indigo-200'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">{item.name}</h3>
                      {item.badge && (
                        <Badge tone="indigo" size="sm">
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
              Pagamento seguro via Mercado Pago · Garantia de 7 dias · Seu rascunho não foi perdido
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
