import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';

export default function Terms() {
  return (
    <div className="min-h-screen bg-white">
      <nav className="bg-white border-b border-gray-100 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center space-x-4">
          <Link to="/" className="text-gray-500 hover:text-gray-900">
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
        <h1 className="text-3xl font-black text-gray-900 mb-8">Termos de Uso</h1>
        <p className="text-sm text-gray-400 mb-8">Última atualização: Abril de 2026</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">1. Aceitação dos Termos</h2>
            <p>
              Ao acessar e utilizar a plataforma Enem AI (&quot;Plataforma&quot;), você concorda com estes Termos de Uso. 
              Caso não concorde, por favor não utilize a Plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">2. Descrição do Serviço</h2>
            <p>
              O Enem AI é uma plataforma educacional que oferece correção de redações no formato ENEM, 
              combinando análise por Inteligência Artificial com revisão de corretores humanos. O serviço 
              inclui feedback por competência, tutor IA para dúvidas, plano de reescrita e acompanhamento 
              de evolução.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">3. Cadastro e Conta</h2>
            <p>
              O cadastro é realizado via autenticação Google. Você é responsável por manter a segurança 
              da sua conta e por todas as atividades realizadas por meio dela. Forneça informações 
              verdadeiras e atualizadas em seu perfil.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">4. Uso Permitido</h2>
            <p>Você se compromete a:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Utilizar a Plataforma apenas para fins educacionais legítimos;</li>
              <li>Não enviar conteúdo ofensivo, ilegal ou que viole direitos de terceiros;</li>
              <li>Não tentar contornar os mecanismos de segurança da Plataforma;</li>
              <li>Não utilizar bots ou scripts automatizados para acessar o serviço;</li>
              <li>Submeter apenas redações de sua própria autoria.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">5. Propriedade Intelectual</h2>
            <p>
              As redações enviadas permanecem de propriedade do aluno. Ao submeter uma redação, você 
              concede ao Enem AI uma licença limitada para processá-la, analisá-la via IA e armazená-la 
              para fins de feedback e acompanhamento de evolução. A plataforma, seu design, código e 
              conteúdos são propriedade do Enem AI.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">6. Limitação de Responsabilidade</h2>
            <p>
              As correções e feedbacks são de natureza educacional e não substituem a avaliação 
              oficial do ENEM/INEP. O Enem AI não garante notas específicas no exame. As análises 
              por IA são auxiliares e podem conter imprecisões.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">7. Modificações</h2>
            <p>
              Reservamo-nos o direito de modificar estes Termos a qualquer momento. Alterações 
              significativas serão comunicadas por email ou notificação na Plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">8. Contato</h2>
            <p>
              Para dúvidas sobre estes Termos, entre em contato pelo email{' '}
              <a href="mailto:contato@enemai.com" className="text-indigo-600 hover:underline">contato@enemai.com</a>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
