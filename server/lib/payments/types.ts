export interface CreateCheckoutInput {
  orderId: string;
  sku: string;
  title: string;
  description: string;
  priceCents: number;
  payerEmail: string;
  payerName: string;
  successUrl: string;
  failureUrl: string;
  pendingUrl: string;
  notificationUrl: string;
}

export interface CreateCheckoutResult {
  checkoutUrl: string;
  preferenceId: string;
}

export interface VerifiedPaymentInfo {
  paymentId: string;
  status: string;
  externalReference: string;
  transactionAmountCents: number;
  payerEmail?: string;
}

export interface PaymentProvider {
  isConfigured(): boolean;
  hasWebhookSecret(): boolean;
  createCheckoutPreference(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  verifyWebhookSignature(params: {
    xSignature?: string;
    xRequestId?: string;
    dataId?: string;
  }): boolean;
  fetchPayment(paymentId: string): Promise<VerifiedPaymentInfo>;
}
