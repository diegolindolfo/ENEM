export function escapeHtml(input: string): string {
  return (input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function chunkArray<T>(items: T[], chunkSize: number = 50): T[][] {
  if (chunkSize <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export function buildEssayGradedEmail(params: {
  studentName: string;
  themeTitle: string;
  totalScore: number;
  essayId: string;
  appUrl: string;
}): { subject: string; html: string } {
  const safeName = escapeHtml(params.studentName || 'Estudante');
  const safeTheme = escapeHtml(params.themeTitle || 'Redação ENEM');
  const safeScore = Number.isFinite(params.totalScore) ? Math.round(params.totalScore) : 0;
  const safeBaseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const safeEssayUrl = `${safeBaseUrl}/student/essay/${encodeURIComponent(params.essayId)}`;

  return {
    subject: `Sua redação sobre "${params.themeTitle}" foi corrigida!`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">Olá, ${safeName}!</h2>
        <p style="line-height: 1.6;">Sua redação sobre o tema <strong>"${safeTheme}"</strong> acabou de ser corrigida.</p>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 700;">Nota Final</div>
          <div style="font-size: 40px; font-weight: 900; color: #1d4ed8; margin-top: 4px;">${safeScore}</div>
        </div>
        <p style="line-height: 1.6;">Acesse a plataforma para conferir o espelho detalhado por competência, anotações no texto, áudio explicativo (quando disponível) e seu plano de reescrita.</p>
        <a href="${safeEssayUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: 700; margin-top: 8px;">Ver Correção Completa</a>
      </div>
    `,
  };
}

export function buildNewThemeEmail(params: {
  themeTitle: string;
  appUrl: string;
}): { subject: string; html: string } {
  const safeTheme = escapeHtml(params.themeTitle || 'Novo Tema ENEM');
  const safeBaseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const writeUrl = `${safeBaseUrl}/student/new-essay`;

  return {
    subject: `Novo Tema de Redação Disponível: ${params.themeTitle}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">Novo Tema Disponível!</h2>
        <p style="line-height: 1.6;">Um novo tema de redação acabou de ser liberado na plataforma:</p>
        <div style="background: #ffffff; border-left: 4px solid #1d4ed8; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <strong style="font-size: 17px; color: #0f172a;">"${safeTheme}"</strong>
        </div>
        <p style="line-height: 1.6;">Acesse o Enem AI para ler a proposta completa, consultar os textos motivadores e enviar sua redação.</p>
        <a href="${writeUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: 700; margin-top: 8px;">Escrever Redação</a>
      </div>
    `,
  };
}

export function buildPaymentConfirmedEmail(params: {
  studentName: string;
  productName: string;
  amountFormatted: string;
  aiCreditsAdded: number;
  humanCreditsAdded: number;
  appUrl: string;
}): { subject: string; html: string } {
  const safeName = escapeHtml(params.studentName || 'Estudante');
  const safeProduct = escapeHtml(params.productName);
  const safeAmount = escapeHtml(params.amountFormatted);
  const safeBaseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const writeUrl = `${safeBaseUrl}/student/new-essay`;

  const creditLines: string[] = [];
  if (params.aiCreditsAdded > 0) {
    creditLines.push(`<strong>+${params.aiCreditsAdded}</strong> correções com IA auditável`);
  }
  if (params.humanCreditsAdded > 0) {
    creditLines.push(
      `<strong>+${params.humanCreditsAdded}</strong> ${
        params.humanCreditsAdded === 1
          ? 'correção com professor de Língua Portuguesa'
          : 'correções com professor de Língua Portuguesa'
      }`
    );
  }

  return {
    subject: `Pagamento confirmado: ${params.productName} — Enem AI`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">Pagamento confirmado, ${safeName}!</h2>
        <p style="line-height: 1.6;">Recebemos a confirmação da sua compra de <strong>${safeProduct}</strong> (${safeAmount}).</p>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 18px 0;">
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 700; margin-bottom: 6px;">Saldo liberado na sua conta</div>
          <p style="margin: 0; font-size: 15px; color: #0f172a; line-height: 1.6;">${creditLines.join(' · ') || 'Acesso atualizado com sucesso.'}</p>
        </div>
        <p style="line-height: 1.6;">Seus créditos já estão prontos para uso.</p>
        <a href="${writeUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: 700; margin-top: 8px;">Escrever Agora</a>
      </div>
    `,
  };
}

export function buildNewHumanEssayAlertEmail(params: {
  studentName: string;
  themeTitle: string;
  essayId: string;
  submittedAt: string;
  appUrl: string;
}): { subject: string; html: string } {
  const safeStudent = escapeHtml(params.studentName || 'Estudante');
  const safeTheme = escapeHtml(params.themeTitle || 'Redação ENEM');
  const safeBaseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const gradeUrl = `${safeBaseUrl}/corrector/grade/${encodeURIComponent(params.essayId)}`;
  const dateLabel = (() => {
    const parsed = new Date(params.submittedAt);
    return Number.isNaN(parsed.getTime())
      ? escapeHtml(params.submittedAt)
      : parsed.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  })();

  return {
    subject: `Nova redação para correção humana: ${params.themeTitle}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">Nova Redação na Fila Humana</h2>
        <p style="line-height: 1.6;">Um aluno enviou uma redação para correção humana com <strong>prazo SLA de 48h úteis</strong>.</p>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0; line-height: 1.7;">
          <div><strong>Aluno:</strong> ${safeStudent}</div>
          <div><strong>Tema:</strong> ${safeTheme}</div>
          <div><strong>Enviada em:</strong> ${dateLabel}</div>
        </div>
        <a href="${gradeUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: 700; margin-top: 8px;">Corrigir Redação Agora</a>
      </div>
    `,
  };
}

export function buildSupportRequestEmail(params: {
  studentName: string;
  studentEmail: string;
  uid: string;
  category: string;
  message: string;
  ticketId: string;
  appUrl: string;
}): { subject: string; html: string } {
  const safeName = escapeHtml(params.studentName || 'Estudante');
  const safeEmail = escapeHtml(params.studentEmail || '—');
  const safeUid = escapeHtml(params.uid);
  const safeCategory = escapeHtml(params.category);
  const safeMessage = escapeHtml(params.message).replace(/\n/g, '<br/>');
  const safeTicket = escapeHtml(params.ticketId);
  const safeBaseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const adminUrl = `${safeBaseUrl}/admin/users`;

  return {
    subject: `[Suporte Enem AI] (${params.category}) — ${params.studentName || params.studentEmail}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">Nova Solicitação de Suporte / LGPD</h2>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0; line-height: 1.65;">
          <div><strong>Protocolo:</strong> ${safeTicket}</div>
          <div><strong>Categoria:</strong> ${safeCategory}</div>
          <div><strong>Usuário:</strong> ${safeName} (${safeEmail})</div>
          <div><strong>UID:</strong> <code>${safeUid}</code></div>
        </div>
        <div style="background: #ffffff; border-left: 4px solid #1d4ed8; padding: 16px; border-radius: 8px; margin: 16px 0; line-height: 1.6;">
          ${safeMessage}
        </div>
        <a href="${adminUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 10px; font-weight: 700;">Abrir Painel de Usuários</a>
      </div>
    `,
  };
}
