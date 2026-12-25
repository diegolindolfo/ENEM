import type {
  ExtractedEvidence,
  GradingResult,
  CompetenciaScore,
  InputModality,
  AnulacaoMotivoHierarquia,
  LegacyAIAnalysis,
} from './rubricTypes.js';
import { pluralize } from '../text/pluralize.js';

const HIERARQUIA_ANULACAO_ORDEM: AnulacaoMotivoHierarquia[] = [
  'PROVA_ASSINADA',
  'DESENHO_OU_EMOJI',
  'NUMERO_ISOLADO',
  'SINAL_GRAFICO_ISOLADO',
  'ANULACAO_PROPOSITAL',
  'TEXTO_ILEGIVEL',
  'LINGUA_ESTRANGEIRA',
  'MENOS_DE_8_LINHAS_MANUSCRITO',
  'COPIA_MOTIVADORES',
  'FUGA_AO_TEMA',
  'NAO_ATENDIMENTO_TIPO_TEXTUAL',
  'IMPROPERIO',
  'OFENSA',
  'ZOMBARIA',
  'IDENTIFICACAO_CORPO_TEXTO',
  'REFLEXAO_SOBRE_PROVA',
  'RECADO_BILHETE',
  'ORACAO_RELIGIOSA',
  'MENSAGEM_POLITICA',
  'TEXTO_SOBRE_OUTRO_ASSUNTO',
  'MENSAGEM_DESCONECTADA',
];

export function calcularNotaEnem2025(
  redacaoId: string,
  evidencias: ExtractedEvidence,
  modalidade: InputModality,
  copiaPercentual?: number
): GradingResult {
  const motivosAnulacaoCandidatos: AnulacaoMotivoHierarquia[] = [];

  if (modalidade === 'handwritten_media' && typeof evidencias.total_linhas_manuscritas === 'number') {
    if (evidencias.total_linhas_manuscritas <= 7) {
      motivosAnulacaoCandidatos.push('MENOS_DE_8_LINHAS_MANUSCRITO');
    }
  }

  if (copiaPercentual !== undefined && copiaPercentual >= 70) {
    motivosAnulacaoCandidatos.push('COPIA_MOTIVADORES');
  }

  if (evidencias.abordagem_tema === 'fuga') {
    motivosAnulacaoCandidatos.push('FUGA_AO_TEMA');
  }

  if (evidencias.tipo_textual === 'outro_predominante') {
    motivosAnulacaoCandidatos.push('NAO_ATENDIMENTO_TIPO_TEXTUAL');
  }

  if (evidencias.anulacao_detectada?.houve_anulacao && evidencias.anulacao_detectada.motivo_hierarquico) {
    motivosAnulacaoCandidatos.push(evidencias.anulacao_detectada.motivo_hierarquico);
  }

  if (motivosAnulacaoCandidatos.length > 0) {
    motivosAnulacaoCandidatos.sort((a, b) => {
      const idxA = HIERARQUIA_ANULACAO_ORDEM.indexOf(a);
      const idxB = HIERARQUIA_ANULACAO_ORDEM.indexOf(b);
      return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
    });

    const motivoEscolhido = motivosAnulacaoCandidatos[0];
    const aiAnulacao = evidencias.anulacao_detectada;
    const detalheExtra =
      aiAnulacao?.houve_anulacao && aiAnulacao.motivo_hierarquico === motivoEscolhido
        ? [aiAnulacao.explicacao, aiAnulacao.evidencia_trecho ? `Trecho: "${aiAnulacao.evidencia_trecho}"` : '']
            .filter(Boolean)
            .join(' ')
        : '';

    const justificativaAnulacao = [
      `Nota zero conforme hierarquia da Grade 2025: ${motivoEscolhido}.`,
      detalheExtra,
    ]
      .filter(Boolean)
      .join(' ');

    const scoreZero: CompetenciaScore = {
      nivel: 0,
      pontos: 0,
      travas_acionadas: [`Redação anulada por: ${motivoEscolhido}`],
      justificativa_oficial: justificativaAnulacao,
    };

    return {
      redacao_id: redacaoId,
      anulada: true,
      motivo_anulacao: motivoEscolhido,
      justificativa_anulacao: justificativaAnulacao,
      c1: scoreZero,
      c2: scoreZero,
      c3: scoreZero,
      c4: scoreZero,
      c5: scoreZero,
      nota_total: 0,
      evidencias_auditadas: evidencias,
      desvios_c1_validados: evidencias.desvios_identificados,
      copia_percentual: copiaPercentual,
    };
  }

  const tangenciaTema = evidencias.abordagem_tema === 'tangencia';

  // --- COMPETÊNCIA I ---
  const qtdDesvios = (evidencias.desvios_identificados || []).length;
  const qtdFalhasSintaticas = (evidencias.falhas_sintaticas || []).length;
  const estrutura = evidencias.qualidade_estrutura_sintatica || 'regular';
  const ehDeficitaria = estrutura === 'deficitaria' || qtdFalhasSintaticas >= 5;
  const temMuitosDesvios = qtdDesvios >= 9;
  const ehColapsoNivel1 = estrutura === 'deficitaria' && qtdFalhasSintaticas >= 6 && qtdDesvios >= 16;

  let nivelC1: 0 | 1 | 2 | 3 | 4 | 5 = 3;
  let justificativaC1 = '';
  const travasC1: string[] = [];

  if (estrutura === 'inexistente') {
    nivelC1 = 0;
    justificativaC1 = 'Estrutura sintática inexistente, comprometendo a leitura do texto.';
  } else if (ehColapsoNivel1) {
    nivelC1 = 1;
    justificativaC1 = `A estrutura sintática precisa de atenção (${pluralize(qtdFalhasSintaticas, 'falha', 'falhas')}) e há muitos desvios gramaticais (${pluralize(qtdDesvios, 'desvio', 'desvios')}).`;
  } else if (ehDeficitaria || temMuitosDesvios) {
    nivelC1 = 2;
    justificativaC1 = `Há comprometimento na estrutura sintática (${pluralize(qtdFalhasSintaticas, 'falha', 'falhas')}) com ${pluralize(qtdDesvios, 'desvio registrado', 'desvios registrados')}.`;
  } else if (qtdFalhasSintaticas <= 1 && qtdDesvios <= 2 && estrutura !== 'regular') {
    nivelC1 = 5;
    if (qtdFalhasSintaticas === 0 && qtdDesvios === 0) {
      justificativaC1 =
        'Sua estrutura sintática está excelente e nenhum desvio gramatical foi registrado.';
    } else {
      const falhaTexto =
        qtdFalhasSintaticas === 0
          ? 'nenhuma falha sintática'
          : pluralize(qtdFalhasSintaticas, 'falha sintática', 'falhas sintáticas');
      const desvioTexto =
        qtdDesvios === 0
          ? 'e sem desvios gramaticais'
          : `e apenas ${pluralize(qtdDesvios, 'desvio registrado', 'desvios registrados')}`;
      justificativaC1 = `Sua estrutura sintática está excelente: ${falhaTexto} ${desvioTexto}.`;
    }
  } else if (qtdFalhasSintaticas <= 2 && qtdDesvios <= 5) {
    nivelC1 = 4;
    const falhaTexto =
      qtdFalhasSintaticas === 0
        ? 'sem falhas sintáticas'
        : pluralize(qtdFalhasSintaticas, 'falha sintática', 'falhas sintáticas');
    const desvioTexto =
      qtdDesvios === 0
        ? 'nenhum desvio'
        : pluralize(qtdDesvios, 'desvio registrado', 'desvios registrados');
    justificativaC1 = `Sua estrutura sintática está boa (${falhaTexto}), com poucos desvios (${desvioTexto}).`;
  } else {
    nivelC1 = 3;
    justificativaC1 = `Estrutura sintática regular (${pluralize(qtdFalhasSintaticas, 'falha sintática', 'falhas sintáticas')}) e ${pluralize(qtdDesvios, 'desvio registrado', 'desvios registrados')}.`;
  }

  // --- COMPETÊNCIA II ---
  let nivelC2: 0 | 1 | 2 | 3 | 4 | 5 = 2;
  let justificativaC2 = '';
  const travasC2: string[] = [];

  if (
    tangenciaTema ||
    evidencias.aglomerado_caotico_palavras ||
    evidencias.tipo_textual === 'tracos_constantes_outros'
  ) {
    nivelC2 = 1;
    justificativaC2 =
      'O texto tangenciou o tema ou apresentou traços constantes de outros tipos textuais.';
    if (tangenciaTema) travasC2.push('Trava C2 Nível 1: Tangência ao tema');
  } else {
    const qtdPartes = evidencias.qtd_partes_texto ?? 3;
    const qtdEmbrionarias = (evidencias.partes_embrionarias_indices || []).length;
    const conclusaoIncompleta = Boolean(evidencias.conclusao_finalizada_ideia_incompleta);
    const copiaExcessiva =
      Boolean(evidencias.copia_excessiva_motivadores) ||
      (copiaPercentual !== undefined && copiaPercentual >= 25);

    const reps = evidencias.repertorios || [];
    const temLegitimoPertinenteProdutivo = reps.some(
      (r) =>
        r.legitimado &&
        r.pertinente &&
        r.uso_produtivo &&
        !r.baseado_textos_motivadores &&
        !r.repertorio_de_bolso
    );
    const temLegitimoPertinenteSemProdutivo = reps.some(
      (r) => r.legitimado && r.pertinente && !r.uso_produtivo && !r.baseado_textos_motivadores
    );
    const temRepertorioDeBolso = reps.some((r) => Boolean(r.repertorio_de_bolso));

    if (!evidencias.eh_monobloco && (qtdPartes < 3 || qtdEmbrionarias >= 2 || conclusaoIncompleta)) {
      nivelC2 = 2;
      justificativaC2 =
        'Abordagem completa do tema, mas com estrutura incompleta (menos de 3 partes bem desenvolvidas, partes embrionárias ou conclusão inacabada).';
      if (conclusaoIncompleta) travasC2.push('Trava C2 Nível 2: Conclusão finalizada por ideia incompleta');
    } else if (qtdPartes >= 3 && qtdEmbrionarias === 0 && temLegitimoPertinenteProdutivo && !copiaExcessiva) {
      nivelC2 = 5;
      justificativaC2 = temRepertorioDeBolso
        ? 'Abordagem completa do tema em 3 partes com ao menos um repertório autoral legitimado, pertinente e produtivo. Atenção: há também uma citação genérica (repertório de bolso) que pode ser aprofundada ou substituída.'
        : 'Abordagem completa do tema em texto estruturado nas 3 partes, com repertório legitimado, pertinente e usado de forma produtiva.';
      if (temRepertorioDeBolso) {
        travasC2.push(
          'Alerta C2 (Cartilha INEP): Há uma referência classificada como repertório de bolso; o outro repertório autoral garantiu o Nível 5.'
        );
      }
    } else if (qtdPartes >= 3 && qtdEmbrionarias === 0 && temLegitimoPertinenteSemProdutivo && !copiaExcessiva) {
      nivelC2 = 4;
      justificativaC2 = temRepertorioDeBolso
        ? 'Abordagem completa do tema em 3 partes, mas o repertório foi usado de forma genérica (repertório de bolso/coringa), sem articulação produtiva direta ao recorte temático — o que limita a C2 abaixo de 200 pontos.'
        : 'Abordagem completa do tema e estrutura em 3 partes com repertório legitimado e pertinente, mas que ainda pode ser articulado de forma mais produtiva ao argumento.';
      if (temRepertorioDeBolso) {
        travasC2.push(
          'Alerta C2 (Cartilha INEP): Repertório de bolso/coringa detectado sem articulação produtiva ao recorte temático.'
        );
      }
    } else {
      nivelC2 = 3;
      justificativaC2 = temRepertorioDeBolso
        ? 'Abordagem completa do tema em 3 partes, porém com repertório genérico (repertório de bolso/coringa) sem articulação produtiva ao recorte temático.'
        : 'Abordagem completa do tema em 3 partes, porém com parte embrionária ou repertório ainda apoiado nos motivadores ou pouco legitimado.';
      if (temRepertorioDeBolso) {
        travasC2.push(
          'Alerta C2 (Cartilha INEP): Repertório de bolso/coringa detectado sem articulação produtiva ao recorte temático.'
        );
      }
    }

    if (copiaExcessiva && nivelC2 > 2) {
      nivelC2 = 2;
      travasC2.push('Trava C2 Nível 2: Redações com muitos trechos de cópia não devem ultrapassar este nível.');
    }

    if (evidencias.eh_monobloco && nivelC2 > 3) {
      nivelC2 = 3;
      travasC2.push(
        'Trava C2 Nível 3: Redações em que não é possível reconhecer as 3 partes (monobloco) não devem ultrapassar este nível.'
      );
    }

    if (
      modalidade === 'handwritten_media' &&
      typeof evidencias.total_linhas_manuscritas === 'number' &&
      evidencias.total_linhas_manuscritas <= 8 &&
      nivelC2 > 3
    ) {
      nivelC2 = 3;
      travasC2.push('Trava C2 Nível 3: Redações com até 8 linhas não devem ultrapassar este nível.');
    }
  }

  // --- COMPETÊNCIA III ---
  let nivelC3: 0 | 1 | 2 | 3 | 4 | 5 = 3;
  let justificativaC3 = '';
  const travasC3: string[] = [];

  if (evidencias.aglomerado_caotico_palavras) {
    nivelC3 = 0;
    justificativaC3 = 'Aglomerado caótico de palavras, independentemente da abordagem do tema.';
  } else if (tangenciaTema || evidencias.qualidade_projeto_texto === 'sem_foco_ou_distorcido') {
    nivelC3 = 1;
    justificativaC3 = 'Projeto de texto sem foco temático ou com foco distorcido.';
    if (tangenciaTema) {
      travasC3.push('Trava em cascata C3 Nível 1: Textos tangentes não devem ultrapassar este nível.');
    }
  } else {
    const proj = evidencias.qualidade_projeto_texto;
    const desenv = evidencias.desenvolvimento_argumentativo;

    const mapaProj: Record<string, number> = {
      estrategico: 5,
      poucas_falhas: 4,
      algumas_falhas: 3,
      muitas_falhas: 2,
      sem_foco_ou_distorcido: 1,
    };
    const mapaDesenv: Record<string, number> = {
      todo_texto: 5,
      poucas_lacunas: 4,
      algumas_lacunas: 3,
      apenas_uma_informacao: 2,
      sem_desenvolvimento: 2,
    };

    const nProj = mapaProj[proj] ?? 3;
    const nDesenv = mapaDesenv[desenv] ?? 3;
    const nivelCombinadoC3 = Math.min(nProj, nDesenv);

    if (nivelCombinadoC3 === 5) {
      nivelC3 = 5;
      justificativaC3 =
        'Projeto de texto estratégico, com informações, fatos e opiniões bem desenvolvidos ao longo de toda a redação.';
    } else if (nivelCombinadoC3 === 4) {
      nivelC3 = 4;
      justificativaC3 =
        'Projeto de texto consistente, com poucas falhas e pequenas lacunas no desenvolvimento dos argumentos.';
    } else if (nivelCombinadoC3 === 3) {
      nivelC3 = 3;
      justificativaC3 =
        'Projeto de texto regular, com algumas falhas de organização e lacunas no desenvolvimento dos argumentos.';
    } else {
      nivelC3 = 2;
      justificativaC3 =
        'Projeto de texto com muitas falhas e pouco desenvolvimento das informações, fatos e opiniões apresentadas.';
    }

    if (evidencias.possui_contradicao_grave && nivelC3 > 2) {
      nivelC3 = 2;
      travasC3.push('Trava C3 Nível 2: Textos que apresentam contradição grave não devem ultrapassar este nível.');
    }
  }

  // Coerência C2-C3
  if (nivelC3 <= 2 && nivelC2 > 3) {
    nivelC2 = 3;
    justificativaC2 =
      'Abordagem completa do tema em 3 partes, com parte embrionária ou repertório sem articulação ao desenvolvimento.';
  }

  // --- COMPETÊNCIA IV ---
  let nivelC4: 0 | 1 | 2 | 3 | 4 | 5 = 3;
  let justificativaC4 = '';
  const travasC4: string[] = [];

  const coesivos = evidencias.presenca_coesivos;
  const qtdInadequacoes = evidencias.inadequacoes_coesivas?.length || 0;
  const qtdRepeticoes = evidencias.repeticoes_excessivas_palavras?.length || 0;
  const interparagrafos = evidencias.conectivos_interparagrafos_contagem || 0;

  if (coesivos === 'ausente') {
    nivelC4 = 0;
    justificativaC4 = 'Ausência de articulação: palavras e períodos desconexos ao longo de todo o texto.';
  } else if (coesivos === 'rara' || qtdRepeticoes >= 10 || qtdInadequacoes >= 7) {
    nivelC4 = 1;
    justificativaC4 = 'Presença rara de elementos coesivos, com excesso de repetições ou inadequações no uso de conectivos.';
  } else if (coesivos === 'pontual' || qtdRepeticoes >= 5 || qtdInadequacoes >= 4) {
    nivelC4 = 2;
    justificativaC4 =
      'Presença pontual de conectivos entre ou dentro dos parágrafos, com várias repetições ou inadequações coesivas.';
  } else if (coesivos === 'expressiva' && interparagrafos >= 2 && qtdRepeticoes <= 1 && qtdInadequacoes === 0) {
    nivelC4 = 5;
    justificativaC4 =
      'Articulação expressiva dentro e entre os parágrafos, sem inadequações e com raras ou nenhuma repetição.';
  } else if (
    (coesivos === 'constante' || coesivos === 'expressiva') &&
    interparagrafos >= 1 &&
    qtdInadequacoes <= 2 &&
    qtdRepeticoes <= 2
  ) {
    nivelC4 = 4;
    justificativaC4 =
      'Presença constante de elementos coesivos entre e dentro dos parágrafos, com poucas repetições ou inadequações.';
  } else {
    nivelC4 = 3;
    justificativaC4 =
      'Presença regular de elementos coesivos, com algumas repetições ou inadequações pontuais.';
  }

  if (evidencias.eh_monobloco && nivelC4 > 2) {
    nivelC4 = 2;
    travasC4.push('Trava C4 Nível 2: Textos em forma de monobloco não devem ultrapassar este nível.');
  }

  // --- COMPETÊNCIA V ---
  let nivelC5: 0 | 1 | 2 | 3 | 4 | 5 = 0;
  let justificativaC5 = '';
  const travasC5: string[] = [];

  const prop = evidencias.proposta_intervencao || {};

  if (prop.desrespeita_direitos_humanos) {
    nivelC5 = 0;
    justificativaC5 = 'Proposta de intervenção que desrespeita os direitos humanos (Nível 0 na C5).';
  } else if (prop.nao_relacionada_ao_assunto) {
    nivelC5 = 0;
    justificativaC5 = 'Proposta de intervenção não relacionada sequer ao assunto.';
  } else if (tangenciaTema) {
    nivelC5 = 1;
    justificativaC5 = 'Tangenciamento do tema.';
    travasC5.push('Trava em cascata C5 Nível 1: Tangenciamento do tema trava C5 no Nível 1.');
  } else {
    let elementosValidos = 0;
    if (prop.agente?.valido) elementosValidos++;
    if (prop.acao?.valido) elementosValidos++;
    if (prop.meio_modo?.valido) elementosValidos++;
    if (prop.efeito?.valido) elementosValidos++;
    if (prop.detalhamento?.valido) elementosValidos++;

    if (elementosValidos === 0) {
      const hasAttemptedProposal = [prop.agente, prop.acao, prop.meio_modo, prop.efeito, prop.detalhamento].some(
        (el) => Boolean(el?.trecho?.trim()) || Boolean((el as { nulo_motivo?: string } | undefined)?.nulo_motivo?.trim())
      );
      nivelC5 = hasAttemptedProposal ? 1 : 0;
      justificativaC5 =
        nivelC5 === 1
          ? 'A proposta apresentou apenas elementos nulos ou imprecisos.'
          : 'Não foi identificada uma proposta de intervenção.';
    } else if (elementosValidos < 5) {
      nivelC5 = elementosValidos as 1 | 2 | 3 | 4;
      justificativaC5 = `Sua proposta apresentou ${pluralize(elementosValidos, 'elemento válido', 'elementos válidos')} de 5 possíveis.`;
    } else {
      nivelC5 = 5;
      justificativaC5 = 'Proposta completa com os 5 elementos válidos (Agente, Ação, Meio/Modo, Efeito e Detalhamento).';
    }

    if (!prop.acao?.valido && nivelC5 > 2) {
      nivelC5 = 2;
      travasC5.push('Trava C5 Nível 2: Propostas em que não conste o elemento AÇÃO não devem ultrapassar este nível.');
    }

    if (prop.eh_estrutura_condicional && elementosValidos >= 2 && nivelC5 > 2) {
      nivelC5 = 2;
      travasC5.push(
        'Trava C5 Nível 2: Estruturas condicionais com 2 ou mais elementos válidos não devem ultrapassar este nível.'
      );
    }
  }

  const c1Score: CompetenciaScore = {
    nivel: nivelC1,
    pontos: nivelC1 * 40,
    travas_acionadas: travasC1,
    justificativa_oficial: justificativaC1,
  };
  const c2Score: CompetenciaScore = {
    nivel: nivelC2,
    pontos: nivelC2 * 40,
    travas_acionadas: travasC2,
    justificativa_oficial: justificativaC2,
  };
  const c3Score: CompetenciaScore = {
    nivel: nivelC3,
    pontos: nivelC3 * 40,
    travas_acionadas: travasC3,
    justificativa_oficial: justificativaC3,
  };
  const c4Score: CompetenciaScore = {
    nivel: nivelC4,
    pontos: nivelC4 * 40,
    travas_acionadas: travasC4,
    justificativa_oficial: justificativaC4,
  };
  const c5Score: CompetenciaScore = {
    nivel: nivelC5,
    pontos: nivelC5 * 40,
    travas_acionadas: travasC5,
    justificativa_oficial: justificativaC5,
  };

  const notaTotal = c1Score.pontos + c2Score.pontos + c3Score.pontos + c4Score.pontos + c5Score.pontos;

  return {
    redacao_id: redacaoId,
    anulada: false,
    c1: c1Score,
    c2: c2Score,
    c3: c3Score,
    c4: c4Score,
    c5: c5Score,
    nota_total: notaTotal,
    evidencias_auditadas: evidencias,
    desvios_c1_validados: evidencias.desvios_identificados,
    copia_percentual: copiaPercentual,
  };
}

/**
 * Converte um GradingResult completo para o formato legado AIAnalysis
 * para compatibilidade com visões e resumos do corretor/aluno.
 */
export function buildLegacyAIAnalysis(result: GradingResult): LegacyAIAnalysis {
  const prop = result.evidencias_auditadas.proposta_intervencao || {};
  const reps = result.evidencias_auditadas.repertorios || [];

  const summaryLines = result.anulada
    ? [
        `Redação anulada (${result.motivo_anulacao}): ${result.justificativa_anulacao || ''}`,
      ]
    : [
        `Resumo da avaliação (Matriz INEP): ${result.nota_total}/1000`,
        `• C1 · Norma Culta (${result.c1.pontos}/200): ${result.c1.justificativa_oficial}`,
        `• C2 · Tema & Repertório (${result.c2.pontos}/200): ${result.c2.justificativa_oficial}`,
        `• C3 · Argumentação (${result.c3.pontos}/200): ${result.c3.justificativa_oficial}`,
        `• C4 · Coesão (${result.c4.pontos}/200): ${result.c4.justificativa_oficial}`,
        `• C5 · Intervenção (${result.c5.pontos}/200): ${result.c5.justificativa_oficial}`,
      ];

  const firstRep = reps[0];
  const thesisText = result.anulada
    ? result.justificativa_anulacao || 'Texto anulado na triagem oficial.'
    : firstRep
    ? `Abordagem: ${result.evidencias_auditadas.abordagem_tema}. Projeto de texto: ${result.evidencias_auditadas.qualidade_projeto_texto}. Repertório principal: "${firstRep.trecho_citado}".`
    : `Abordagem: ${result.evidencias_auditadas.abordagem_tema}. Projeto de texto: ${result.evidencias_auditadas.qualidade_projeto_texto}.`;

  return {
    thesis: thesisText,
    competencies: {
      c1: result.c1.pontos,
      c2: result.c2.pontos,
      c3: result.c3.pontos,
      c4: result.c4.pontos,
      c5: result.c5.pontos,
    },
    intervention: {
      acao: prop.acao?.trecho || 'Não identificada',
      agente: prop.agente?.trecho || 'Não identificado',
      modoMeio: prop.meio_modo?.trecho || 'Não identificado',
      efeito: prop.efeito?.trecho || 'Não identificado',
      detalhamento: prop.detalhamento?.trecho || 'Não identificado',
    },
    feedback: summaryLines.join('\n'),
    gradingResult: result,
  };
}
