import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPageLayout } from '../components/ui/LegalPageLayout';
import { usePageMeta } from '../lib/seo';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '../lib/support';

export default function Privacy() {
  usePageMeta({
    title: 'Política de Privacidade | Disserte',
    description:
      'Saiba como a Disserte coleta, protege e utiliza seus dados pessoais e redações em conformidade com a LGPD.',
    canonicalPath: '/privacidade',
  });

  return (
    <LegalPageLayout
      title="Política de Privacidade"
      updatedAt="Última atualização: Dezembro de 2026"
    >
      <section>
        <h2>1. Dados Coletados</h2>
        <p>Coletamos os seguintes dados quando você utiliza a Disserte:</p>
        <ul>
          <li>
            <strong>Dados de conta:</strong> nome, email e foto do perfil (fornecidos pelo Google no
            login);
          </li>
          <li>
            <strong>Dados de perfil:</strong> curso desejado e meta de nota (opcionais, fornecidos
            por você);
          </li>
          <li>
            <strong>Redações:</strong> textos e folhas manuscritas enviadas para transcrição ou
            correção;
          </li>
          <li>
            <strong>Registros de compra:</strong> identificador do pedido, plano adquirido e status
            de pagamento retornados pelo Mercado Pago (não armazenamos números de cartão de crédito
            ou senhas bancárias);
          </li>
          <li>
            <strong>Dados de uso e segurança:</strong> registros de consumo de cotas e créditos.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Como Usamos seus Dados</h2>
        <p>Seus dados são utilizados para:</p>
        <ul>
          <li>Autenticar seu acesso à plataforma;</li>
          <li>Processar, corrigir e auditar suas redações na matriz oficial INEP;</li>
          <li>Liberar e conciliar créditos e passes adquiridos via Pix ou Cartão;</li>
          <li>Enviar notificações sobre correções, compras confirmadas e novos temas;</li>
          <li>Prevenir abusos, fraudes e garantir a segurança do serviço.</li>
        </ul>
      </section>

      <section>
        <h2>3. Armazenamento e Operadores de Serviço</h2>
        <p>
          Seus dados ficam armazenados no <strong>Google Cloud Firestore / Firebase</strong>. Para
          executar os recursos da plataforma, compartilhamos apenas o necessário com:
        </p>
        <ul>
          <li>
            <strong>Google Gemini API:</strong> extração de evidências da redação, transcrição OCR
            e tutor educacional;
          </li>
          <li>
            <strong>LanguageTool:</strong> revisão ortográfica e gramatical sob demanda no editor;
          </li>
          <li>
            <strong>Mercado Pago:</strong> processamento seguro de pagamentos via Pix e Cartão;
          </li>
          <li>
            <strong>Resend:</strong> envio de e-mails transacionais de confirmação e avisos de
            correção.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Crianças e Adolescentes (LGPD Art. 14)</h2>
        <p>
          Estudantes menores de 18 anos devem utilizar a Plataforma sob ciência e supervisão de seus
          pais ou responsáveis legais, inclusive para eventuais contratações de planos pagos.
        </p>
      </section>

      <section>
        <h2>5. Compartilhamento</h2>
        <p>
          Suas redações são visíveis apenas para você, o professor corretor e administradores
          autorizados. Não vendemos, alugamos ou cedemos seus dados pessoais ou textos para fins de
          marketing de terceiros.
        </p>
      </section>

      <section>
        <h2>6. Seus Direitos (LGPD)</h2>
        <p>De acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode:</p>
        <ul>
          <li>Exportar uma cópia estruturada dos seus dados pessoais e redações em JSON;</li>
          <li>Corrigir dados incompletos ou desatualizados em seu perfil;</li>
          <li>Solicitar a exclusão da conta e dos dados associados ou revogar consentimento.</li>
        </ul>
        <p>
          Você pode exercer esses direitos diretamente em{' '}
          <Link to="/profile#suporte" className="text-[#1d4ed8] hover:text-[#1e40af] font-semibold hover:underline">
            Meu Perfil → Privacidade (LGPD) e Suporte
          </Link>
          .
        </p>
      </section>

      <section>
        <h2>7. Armazenamento Local</h2>
        <p>
          Utilizamos armazenamento essencial do navegador para manter sua sessão autenticada e salvar
          rascunhos locais de redação, sem cookies de rastreamento publicitário de terceiros.
        </p>
      </section>

      <section>
        <h2>8. Contato do Encarregado / Suporte</h2>
        <p>
          Para dúvidas sobre privacidade ou pedidos formais via LGPD, utilize o formulário em{' '}
          <Link to="/profile#suporte" className="text-[#1d4ed8] hover:text-[#1e40af] font-semibold hover:underline">
            Meu Perfil → Suporte
          </Link>
          {SUPPORT_EMAIL && (
            <>
              {' '}
              ou envie e-mail para{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-[#1d4ed8] hover:text-[#1e40af] font-semibold hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
            </>
          )}
          {SUPPORT_WHATSAPP_URL && (
            <>
              {' '}
              (ou{' '}
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1d4ed8] hover:text-[#1e40af] font-semibold hover:underline"
              >
                WhatsApp comercial
              </a>
              )
            </>
          )}
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
