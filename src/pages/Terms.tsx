import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPageLayout } from '../components/ui/LegalPageLayout';
import { usePageMeta } from '../lib/seo';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '../lib/support';

export default function Terms() {
  usePageMeta({
    title: 'Termos de Uso | Disserte',
    description:
      'Consulte os Termos de Uso da Disserte: planos, créditos, prazos de correção, direito de arrependimento e diretrizes de uso da plataforma de redação ENEM.',
    canonicalPath: '/termos',
  });

  return (
    <LegalPageLayout
      title="Termos de Uso"
      updatedAt="Última atualização: Dezembro de 2026"
    >
      <section>
        <h2>1. Aceitação dos Termos</h2>
        <p>
          Ao acessar e utilizar a plataforma Disserte (&quot;Plataforma&quot;), você concorda com
          estes Termos de Uso. Caso não concorde, por favor não utilize a Plataforma.
        </p>
      </section>

      <section>
        <h2>2. Descrição do Serviço</h2>
        <p>
          A Disserte é uma plataforma educacional de prática guiada e correção de redações no
          formato ENEM que combina correção instantânea por Inteligência Artificial na matriz
          oficial do INEP (C1–C5) com correção individual por Professor de Língua Portuguesa. O
          serviço inclui diagnóstico por competência (C1–C5), trilhas de prática, tutor IA, plano de
          reescrita e acompanhamento de evolução.
        </p>
      </section>

      <section>
        <h2>3. Cadastro e Usuários Menores de 18 Anos</h2>
        <p>
          O cadastro é realizado via autenticação Google. Você é responsável por manter a segurança
          da sua conta e fornecer informações verdadeiras. Caso tenha menos de 18 anos, sua
          utilização e eventual contratação de planos pagos devem contar com ciência e autorização
          de seus pais ou responsáveis legais.
        </p>
      </section>

      <section>
        <h2>4. Planos, Créditos, Validade e Prazos</h2>
        <ul>
          <li>
            <strong>Créditos gratuitos iniciais:</strong> novos cadastros recebem créditos
            gratuitos para experimentar a correção instantânea com IA antes de qualquer compra.
          </li>
          <li>
            <strong>Planos Prática e Com Professor (30 dias ou Anual):</strong> liberam acesso às
            trilhas de prática e cota de correções instantâneas com IA durante o período contratado
            (além dos créditos de correção humana inclusos no plano Com Professor), com expiração
            automática ao final da vigência (sem renovação automática surpresa no Checkout Pro).
          </li>
          <li>
            <strong>Créditos de Professor Humano:</strong> créditos avulsos ou em pacote (1, 5 ou
            12 redações) têm <strong>validade de 12 meses</strong> a partir da data da compra. A devolutiva
            comentada pelo professor tem prazo de até <strong>48 horas úteis</strong> após o envio.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Pagamentos, Direito de Arrependimento e Reembolso</h2>
        <p>
          Os pagamentos por Pix ou Cartão de Crédito são processados com segurança pelo{' '}
          <strong>Mercado Pago</strong>. Conforme o Art. 49 do Código de Defesa do Consumidor (CDC),
          você pode solicitar cancelamento e reembolso integral em até <strong>7 dias corridos</strong>{' '}
          após a compra, caso os créditos não tenham sido integralmente consumidos. Em caso de
          reembolso ou estorno, os créditos correspondentes à transação são cancelados no saldo.
        </p>
      </section>

      <section>
        <h2>6. Uso Permitido</h2>
        <p>Você se compromete a:</p>
        <ul>
          <li>Utilizar a Plataforma apenas para fins educacionais legítimos;</li>
          <li>Não enviar conteúdo ofensivo, ilegal ou que viole direitos de terceiros;</li>
          <li>Não tentar contornar limites de uso, cotas ou mecanismos de segurança;</li>
          <li>Não utilizar bots ou scripts automatizados para extrair análises em massa;</li>
          <li>Submeter apenas redações de sua própria autoria.</li>
        </ul>
      </section>

      <section>
        <h2>7. Propriedade Intelectual e Limitação Educacional</h2>
        <p>
          As redações enviadas permanecem de propriedade do aluno. As correções e feedbacks têm
          caráter educacional e não substituem a banca oficial do ENEM/INEP. A Disserte não garante
          notas específicas no exame oficial.
        </p>
      </section>

      <section>
        <h2>8. Modificações</h2>
        <p>
          Reservamo-nos o direito de atualizar estes Termos quando houver evolução do serviço ou
          exigência legal, indicando a data de revisão no topo desta página.
        </p>
      </section>

      <section>
        <h2>9. Suporte, Reembolsos e Contato</h2>
        <p>
          Para dúvidas, solicitações de reembolso (Art. 49 do CDC) ou suporte comercial, acesse a
          área{' '}
          <Link to="/profile#suporte" className="text-[#1d4ed8] hover:text-[#1e40af] font-semibold hover:underline">
            Privacidade e Suporte em Meu Perfil
          </Link>
          {SUPPORT_EMAIL && (
            <>
              {' '}
              ou escreva para{' '}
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
              (também disponível via{' '}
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
