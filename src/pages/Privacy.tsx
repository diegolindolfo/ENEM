import React from 'react';
import { LegalPageLayout } from '../components/ui/LegalPageLayout';

export default function Privacy() {
  return (
    <LegalPageLayout
      title="Política de Privacidade"
      updatedAt="Última atualização: Dezembro de 2026"
    >
      <section>
        <h2>1. Dados Coletados</h2>
        <p>Coletamos os seguintes dados quando você utiliza o Enem AI:</p>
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
            <strong>Dados de uso:</strong> interações com a plataforma para melhoria do serviço.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Como Usamos seus Dados</h2>
        <p>Seus dados são utilizados para:</p>
        <ul>
          <li>Autenticar seu acesso à plataforma;</li>
          <li>Processar, corrigir e auditar suas redações na matriz oficial INEP 2025;</li>
          <li>Gerar análises, espelhos de avaliação e acompanhar sua evolução;</li>
          <li>Enviar notificações sobre correções e novos temas;</li>
          <li>Melhorar a qualidade e segurança do serviço.</li>
        </ul>
      </section>

      <section>
        <h2>3. Armazenamento</h2>
        <p>
          Seus dados são armazenados no Google Cloud Firestore, seguindo os padrões de segurança do
          Google Cloud Platform. Rascunhos temporários no editor podem ser salvos localmente no seu
          navegador para evitar perda acidental de texto.
        </p>
      </section>

      <section>
        <h2>4. Processamento por IA e Gramática</h2>
        <p>
          As redações enviadas são processadas via servidor pela API Gemini (Google) para extração
          de evidências segundo os critérios do ENEM, transcrição de manuscritos, checagem de
          repertório e tutoria educacional. Durante a escrita no editor, trechos de rascunho podem
          ser verificados pelo serviço de análise gramatical LanguageTool exclusivamente para
          apontamento ortográfico e gramatical em tempo real. Não vendemos nem utilizamos seus
          textos para treinar modelos próprios de publicidade.
        </p>
      </section>

      <section>
        <h2>5. Compartilhamento</h2>
        <p>
          Suas redações são visíveis apenas para você, os corretores da plataforma e administradores
          autorizados. Não vendemos, alugamos ou compartilhamos seus dados pessoais com terceiros
          para fins de marketing.
        </p>
      </section>

      <section>
        <h2>6. Seus Direitos (LGPD)</h2>
        <p>De acordo com a Lei Geral de Proteção de Dados, você tem direito a:</p>
        <ul>
          <li>Acessar seus dados pessoais;</li>
          <li>Corrigir dados incompletos ou desatualizados;</li>
          <li>Solicitar a exclusão dos seus dados;</li>
          <li>Revogar o consentimento a qualquer momento;</li>
          <li>Solicitar a portabilidade dos seus dados.</li>
        </ul>
      </section>

      <section>
        <h2>7. Cookies e Armazenamento Local</h2>
        <p>
          A plataforma utiliza armazenamento essencial do navegador para manter sua sessão
          autenticada e salvar rascunhos de redação. Não utilizamos cookies de rastreamento de
          terceiros.
        </p>
      </section>

      <section>
        <h2>8. Contato</h2>
        <p>
          Para exercer seus direitos ou esclarecer dúvidas sobre privacidade, entre em contato pelo
          email <a href="mailto:contato@enemai.com">contato@enemai.com</a>.
        </p>
      </section>
    </LegalPageLayout>
  );
}
