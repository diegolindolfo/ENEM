import React from 'react';
import { LegalPageLayout } from '../components/ui/LegalPageLayout';

export default function Terms() {
  return (
    <LegalPageLayout
      title="Termos de Uso"
      updatedAt="Última atualização: Dezembro de 2026"
    >
      <section>
        <h2>1. Aceitação dos Termos</h2>
        <p>
          Ao acessar e utilizar a plataforma Enem AI (&quot;Plataforma&quot;), você concorda com
          estes Termos de Uso. Caso não concorde, por favor não utilize a Plataforma.
        </p>
      </section>

      <section>
        <h2>2. Descrição do Serviço</h2>
        <p>
          O Enem AI é uma plataforma educacional que oferece correção de redações no formato ENEM,
          combinando análise por Inteligência Artificial com revisão de corretores humanos. O
          serviço inclui feedback por competência, tutor IA para dúvidas, plano de reescrita e
          acompanhamento de evolução.
        </p>
      </section>

      <section>
        <h2>3. Cadastro e Conta</h2>
        <p>
          O cadastro é realizado via autenticação Google. Você é responsável por manter a segurança
          da sua conta e por todas as atividades realizadas por meio dela. Forneça informações
          verdadeiras e atualizadas em seu perfil.
        </p>
      </section>

      <section>
        <h2>4. Uso Permitido</h2>
        <p>Você se compromete a:</p>
        <ul>
          <li>Utilizar a Plataforma apenas para fins educacionais legítimos;</li>
          <li>Não enviar conteúdo ofensivo, ilegal ou que viole direitos de terceiros;</li>
          <li>Não tentar contornar os mecanismos de segurança da Plataforma;</li>
          <li>Não utilizar bots ou scripts automatizados para acessar o serviço;</li>
          <li>Submeter apenas redações de sua própria autoria.</li>
        </ul>
      </section>

      <section>
        <h2>5. Propriedade Intelectual</h2>
        <p>
          As redações enviadas permanecem de propriedade do aluno. Ao submeter uma redação, você
          concede ao Enem AI uma licença limitada para processá-la, analisá-la via IA e
          armazená-la para fins de feedback e acompanhamento de evolução. A plataforma, seu design,
          código e conteúdos são propriedade do Enem AI.
        </p>
      </section>

      <section>
        <h2>6. Limitação de Responsabilidade</h2>
        <p>
          As correções e feedbacks são de natureza educacional e não substituem a avaliação oficial
          do ENEM/INEP. O Enem AI não garante notas específicas no exame. As análises por IA são
          auxiliares e podem conter imprecisões.
        </p>
      </section>

      <section>
        <h2>7. Modificações</h2>
        <p>
          Reservamo-nos o direito de modificar estes Termos a qualquer momento. Alterações
          significativas serão comunicadas por email ou notificação na Plataforma.
        </p>
      </section>

      <section>
        <h2>8. Contato</h2>
        <p>
          Para dúvidas sobre estes Termos, entre em contato pelo email{' '}
          <a href="mailto:contato@enemai.com">contato@enemai.com</a>.
        </p>
      </section>
    </LegalPageLayout>
  );
}
