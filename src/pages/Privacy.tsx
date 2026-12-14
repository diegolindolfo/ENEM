import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';

export default function Privacy() {
  return (
    <div className="min-h-screen bg-white">
      <nav className="bg-white border-b border-gray-100 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center space-x-4">
          <Link to="/" aria-label="Voltar" className="text-gray-500 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-black text-gray-900 tracking-tight">Enem AI</span>
          </div>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-black text-gray-900 mb-8">Política de Privacidade</h1>
        <p className="text-sm text-gray-400 mb-8">Última atualização: Dezembro de 2026</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">1. Dados Coletados</h2>
            <p>Coletamos os seguintes dados quando você utiliza o Enem AI:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li><strong>Dados de conta:</strong> nome, email e foto do perfil (fornecidos pelo Google no login);</li>
              <li><strong>Dados de perfil:</strong> curso desejado e meta de nota (opcionais, fornecidos por você);</li>
              <li><strong>Redações:</strong> textos e folhas manuscritas enviadas para transcrição ou correção;</li>
              <li><strong>Dados de uso:</strong> interações com a plataforma para melhoria do serviço.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">2. Como Usamos seus Dados</h2>
            <p>Seus dados são utilizados para:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Autenticar seu acesso à plataforma;</li>
              <li>Processar, corrigir e auditar suas redações na matriz oficial INEP 2025;</li>
              <li>Gerar análises, espelhos de avaliação e acompanhar sua evolução;</li>
              <li>Enviar notificações sobre correções e novos temas;</li>
              <li>Melhorar a qualidade e segurança do serviço.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">3. Armazenamento</h2>
            <p>
              Seus dados são armazenados no Google Cloud Firestore, seguindo os padrões de segurança
              do Google Cloud Platform. Rascunhos temporários no editor podem ser salvos localmente no
              seu navegador para evitar perda acidental de texto.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">4. Processamento por IA e Gramática</h2>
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
            <h2 className="text-xl font-bold text-gray-900 mb-3">5. Compartilhamento</h2>
            <p>
              Suas redações são visíveis apenas para você, os corretores da plataforma e administradores
              autorizados. Não vendemos, alugamos ou compartilhamos seus dados pessoais com terceiros
              para fins de marketing.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">6. Seus Direitos (LGPD)</h2>
            <p>De acordo com a Lei Geral de Proteção de Dados, você tem direito a:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Acessar seus dados pessoais;</li>
              <li>Corrigir dados incompletos ou desatualizados;</li>
              <li>Solicitar a exclusão dos seus dados;</li>
              <li>Revogar o consentimento a qualquer momento;</li>
              <li>Solicitar a portabilidade dos seus dados.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">7. Cookies e Armazenamento Local</h2>
            <p>
              A plataforma utiliza armazenamento essencial do navegador para manter sua sessão
              autenticada e salvar rascunhos de redação. Não utilizamos cookies de rastreamento de
              terceiros.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">8. Contato</h2>
            <p>
              Para exercer seus direitos ou esclarecer dúvidas sobre privacidade, entre em contato pelo
              email{' '}
              <a href="mailto:contato@enemai.com" className="text-indigo-600 hover:underline">
                contato@enemai.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
