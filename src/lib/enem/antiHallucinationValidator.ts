import type {
  ExtractedEvidence,
  DesvioItem,
  FalhaSintaticaItem,
  InputModality,
  ValidationSummary,
} from './rubricTypes.js';

/**
 * Normaliza espaçamentos e pontuações para conferência semântica de substring.
 */
function simplificar(texto: string): string {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normaliza apenas espaços preservando maiúsculas/minúsculas e acentuação
 * (necessário para não descartar desvios legítimos de capitalização na C1).
 */
function normalizarEspacosPreservandoCaixa(texto: string): string {
  return (texto || '').replace(/\s+/g, ' ').trim();
}

function normalizarParaDedup(texto: string): string {
  return (texto || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Verifica se um trecho citado existe no texto original, tolerando:
 * 1. Substring contínua exata (após normalização de acentos/pontuação); OU
 * 2. Orações intercaladas (ex.: C5 com aposto/detalhamento entre vírgulas), usando
 *    correspondência por tokens inteiros para evitar falsos positivos curtos.
 */
export function trechoExisteNoTexto(
  textoSimples: string,
  trechoCitado: string,
  tolerarIntercalacao: boolean = false
): boolean {
  const trechoSimp = simplificar(trechoCitado);
  if (!trechoSimp) return false;

  if (tolerarIntercalacao) {
    const escaped = trechoSimp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^| )${escaped}(?:$| )`).test(textoSimples)) {
      return true;
    }
  } else if (textoSimples.includes(trechoSimp)) {
    return true;
  }

  if (!tolerarIntercalacao) {
    return false;
  }

  const palavrasSignificativas = trechoSimp
    .split(' ')
    .filter((w) => w.length >= 3);

  if (palavrasSignificativas.length === 0) {
    return textoSimples.includes(trechoSimp);
  }

  const tokensTexto = new Set(textoSimples.split(' ').filter(Boolean));
  let encontradas = 0;
  for (const palavra of palavrasSignificativas) {
    if (tokensTexto.has(palavra) || (palavra.length >= 6 && textoSimples.includes(palavra))) {
      encontradas++;
    }
  }

  return encontradas / palavrasSignificativas.length >= 0.75;
}

const AGENTES_NULOS = [
  'alguem',
  'ninguem',
  'alguns',
  'muitos',
  'poucos',
  'todos',
  'todos nos',
  'nos todos',
  'a gente',
  'a gente tem que',
  'nos',
  'eu',
  'voce',
  'voces',
  'cada um',
  'cada pessoa',
  'qualquer um',
  'qualquer pessoa',
  'quem sabe',
  'a sociedade como um todo',
  'o ser humano',
  'os seres humanos',
  'as pessoas',
  'todo mundo',
  'temos',
  'temos que',
  'precisamos',
  'precisamos de',
  'devemos',
  'podemos',
  'vamos',
];

/**
 * Une palavras divididas na troca de linha ("sa-\ncrifícios" -> "sacrifícios").
 */
export function unirTranslineacao(texto: string): string {
  return (texto || '').replace(/(\p{L})-[ \t]*\r?\n[ \t]*(\p{L})/gu, '$1$2');
}

/**
 * Separa os parágrafos do texto transcrito ou digitado.
 */
export function separarParagrafosTexto(texto: string, ehMonobloco?: boolean): string[] {
  const limpo = (texto || '').replace(/\r\n/g, '\n').trim();
  if (!limpo) return [];
  if (ehMonobloco) return [limpo.replace(/\n+/g, ' ')];

  const porQuebra = limpo
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (porQuebra.length >= 2) {
    return porQuebra;
  }

  const partes = limpo
    .split(
      /(?<=[.!?])\s+(?=(?:Nesse sentido,\s+destaca-se|Diante desse cen[aá]rio,|Sob ess[ea] (?:[oó]tica|[oó]ptica|prisma|l[oó]gica|vi[eé]s),|Em primeira an[aá]lise,|Em primeiro lugar,|A princ[ií]pio,|De in[ií]cio,|Primeiramente,|Ademais,|Outrossim,|Al[eé]m disso,|Por outro lado,|Em contrapartida,|Portanto,|Em s[ií]ntese,|Dessa forma,\s+tendo em vista|Infere-se,\s+portanto,|Logo,\s+(?:cabe|urge|torna-se)|É\s+(?:urgente|premente|imprescind[ií]vel),\s+portanto,))/g
    )
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return partes.length >= 2 ? partes : [limpo];
}

export function validarEvidenciasAntiAlucinacao(
  textoRedacaoBruto: string,
  rawEvidence: ExtractedEvidence,
  modalidade: InputModality = 'text'
): ValidationSummary {
  const textoRedacao = unirTranslineacao(textoRedacaoBruto);
  const textoSimples = simplificar(textoRedacao);
  const avisosAuditoria: string[] = [];
  const desviosValidados: DesvioItem[] = [];
  const desviosDescartadosPorAlucinacao: DesvioItem[] = [];
  const falhasSintaticasValidadas: FalhaSintaticaItem[] = [];

  // 1. Validação C1: Desvios
  const desviosVistos = new Set<string>();
  if (Array.isArray(rawEvidence.desvios_identificados)) {
    for (const d of rawEvidence.desvios_identificados) {
      if (!d?.trecho_original || d.trecho_original.trim().length === 0) continue;

      const trechoLimpo = unirTranslineacao(d.trecho_original);
      const chaveTrecho = normalizarParaDedup(trechoLimpo);
      if (desviosVistos.has(chaveTrecho)) continue;

      if (simplificar(trechoLimpo).length < 2) {
        desviosDescartadosPorAlucinacao.push(d);
        avisosAuditoria.push(`Desvio descartado por citação curta/ambígua demais ("${d.trecho_original}").`);
        continue;
      }

      // Compara preservando caixa (evita descartar erros de maiúscula/minúscula como "Eu" -> "eu")
      if (
        typeof d.forma_correta === 'string' &&
        d.forma_correta.trim().length > 0 &&
        normalizarEspacosPreservandoCaixa(d.forma_correta) === normalizarEspacosPreservandoCaixa(trechoLimpo)
      ) {
        desviosDescartadosPorAlucinacao.push(d);
        avisosAuditoria.push(`Desvio descartado: a forma correta proposta é idêntica ao original ("${d.trecho_original}").`);
        continue;
      }

      if (trechoExisteNoTexto(textoSimples, trechoLimpo, false)) {
        desviosVistos.add(chaveTrecho);
        desviosValidados.push(d);
      } else {
        desviosDescartadosPorAlucinacao.push(d);
        avisosAuditoria.push(`Desvio descartado por não existir no texto original: "${d.trecho_original}"`);
      }
    }
  }

  // 2. Validação C1: Falhas Sintáticas (com translineação e deduplicação)
  const falhasVistas = new Set<string>();
  if (Array.isArray(rawEvidence.falhas_sintaticas)) {
    for (const f of rawEvidence.falhas_sintaticas) {
      if (!f?.trecho_original || f.trecho_original.trim().length === 0) continue;

      const trechoLimpo = unirTranslineacao(f.trecho_original);
      const chaveFalha = normalizarParaDedup(trechoLimpo);
      if (falhasVistas.has(chaveFalha)) continue;

      if (trechoExisteNoTexto(textoSimples, trechoLimpo, false)) {
        falhasVistas.add(chaveFalha);
        falhasSintaticasValidadas.push(f);
      } else {
        avisosAuditoria.push(`Falha sintática descartada por não existir no texto: "${f.trecho_original}"`);
      }
    }
  }

  // 3. Validação C4: Inadequações Coesivas, Monobloco e Partes do Texto
  const inadequacoesValidadas = Array.isArray(rawEvidence.inadequacoes_coesivas)
    ? rawEvidence.inadequacoes_coesivas.filter((inad) => {
        if (!inad?.conectivo) return false;
        const existe = trechoExisteNoTexto(textoSimples, inad.conectivo, false);
        if (!existe) {
          avisosAuditoria.push(`Inadequação coesiva descartada por não constar no texto: "${inad.conectivo}"`);
        }
        return existe;
      })
    : [];

  const paragrafosReais = (textoRedacao || '')
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  let ehMonoblocoSaneado = Boolean(rawEvidence.eh_monobloco);
  if (modalidade === 'text' && paragrafosReais.length >= 2) {
    ehMonoblocoSaneado = false;
  }

  let qtdPartesMacro = rawEvidence.qtd_partes_texto ?? 3;
  if (ehMonoblocoSaneado) {
    qtdPartesMacro = Math.min(qtdPartesMacro, 1);
  } else if (modalidade === 'text' && paragrafosReais.length === 2) {
    qtdPartesMacro = Math.min(qtdPartesMacro, 2);
  } else if (qtdPartesMacro > 3) {
    qtdPartesMacro = 3;
  }

  // 4. Validação C5: Agente Nulo e Citações dos 5 Elementos
  const proposta = {
    eh_estrutura_condicional: false,
    desrespeita_direitos_humanos: false,
    nao_relacionada_ao_assunto: false,
    ...(rawEvidence.proposta_intervencao || {}),
  };

  if (proposta.agente && proposta.agente.trecho) {
    const agenteSimples = simplificar(proposta.agente.trecho);
    const contemIndicadorOculto = /\b(oculto|implicito|desinencial|indeterminado|inexistente|eliptico)\b/.test(
      agenteSimples
    );
    const ehNulo =
      contemIndicadorOculto ||
      AGENTES_NULOS.some(
        (nulo) =>
          agenteSimples === nulo ||
          agenteSimples === `o ${nulo}` ||
          agenteSimples === `a ${nulo}` ||
          agenteSimples === `os ${nulo}` ||
          agenteSimples === `as ${nulo}`
      );
    if (ehNulo) {
      proposta.agente = {
        ...proposta.agente,
        valido: false,
        nulo_motivo: 'Agente considerado nulo/indeterminado pela banca do ENEM',
      };
      avisosAuditoria.push(`Agente anulado por indefinição ("${proposta.agente.trecho}")`);
    }
  }

  const elementos = ['agente', 'acao', 'meio_modo', 'efeito', 'detalhamento'] as const;
  for (const elem of elementos) {
    const item = proposta[elem];
    if (!item) continue;
    if (!item.trecho || item.trecho.trim().length === 0) {
      if (item.valido) {
        proposta[elem] = { ...item, valido: false };
        avisosAuditoria.push(`Elemento ${elem.toUpperCase()} invalidado: trecho vazio.`);
      }
      continue;
    }
    if (!trechoExisteNoTexto(textoSimples, item.trecho, true)) {
      proposta[elem] = { ...item, valido: false };
      avisosAuditoria.push(`Elemento ${elem.toUpperCase()} invalidado: trecho não localizado no texto original.`);
    }
  }

  // 5. Proteção contra falso positivo de PROVA_ASSINADA no cabeçalho oficial da folha
  let anulacaoSaneada = rawEvidence.anulacao_detectada
    ? { ...rawEvidence.anulacao_detectada }
    : undefined;
  if (
    anulacaoSaneada?.houve_anulacao &&
    (anulacaoSaneada.motivo_hierarquico === 'PROVA_ASSINADA' ||
      anulacaoSaneada.motivo_hierarquico === 'IDENTIFICACAO_CORPO_TEXTO') &&
    textoSimples.length > 0
  ) {
    const trechoAssinatura = anulacaoSaneada.evidencia_trecho || '';
    if (!trechoAssinatura || !trechoExisteNoTexto(textoSimples, trechoAssinatura, false)) {
      anulacaoSaneada = { houve_anulacao: false };
      avisosAuditoria.push(
        'Anulação por assinatura descartada: a assinatura consta apenas no cabeçalho oficial externo da folha, não no corpo do texto.'
      );
    }
  }

  // 5b. Saneamento de repertórios contraditórios
  const repertoriosSaneados = Array.isArray(rawEvidence.repertorios)
    ? rawEvidence.repertorios.map((rep) => {
        const areaSimp = simplificar(rep?.fonte_ou_area || '');
        const ehNaoLegitimado =
          /\b(nao legitimad\w*|nao identificad\w*|nao verificav\w*|inventad\w*|desconhecid\w*|inexistent\w*)\b/.test(
            areaSimp
          );
        if (ehNaoLegitimado) {
          avisosAuditoria.push(
            `Repertório marcado como não legitimado pela própria classificação ("${rep.trecho_citado}").`
          );
          return {
            ...rep,
            legitimado: false,
            uso_produtivo: false,
          };
        }
        return rep;
      })
    : [];

  const transcricaoNormalizada =
    typeof rawEvidence.transcricao === 'string' && rawEvidence.transcricao.trim().length > 0
      ? separarParagrafosTexto(rawEvidence.transcricao, ehMonoblocoSaneado).join('\n\n')
      : rawEvidence.transcricao;

  const evidenciasSaneadas: ExtractedEvidence = {
    ...rawEvidence,
    ...(transcricaoNormalizada !== undefined ? { transcricao: transcricaoNormalizada } : {}),
    anulacao_detectada: anulacaoSaneada,
    desvios_identificados: desviosValidados,
    falhas_sintaticas: falhasSintaticasValidadas,
    partes_embrionarias_indices: Array.isArray(rawEvidence.partes_embrionarias_indices)
      ? rawEvidence.partes_embrionarias_indices
      : [],
    repertorios: repertoriosSaneados,
    inadequacoes_coesivas: inadequacoesValidadas,
    repeticoes_excessivas_palavras: Array.isArray(rawEvidence.repeticoes_excessivas_palavras)
      ? rawEvidence.repeticoes_excessivas_palavras
      : [],
    eh_monobloco: ehMonoblocoSaneado,
    qtd_partes_texto: qtdPartesMacro,
    proposta_intervencao: proposta,
  };

  return {
    evidenciasSaneadas,
    desviosValidados,
    falhasSintaticasValidadas,
    desviosDescartadosPorAlucinacao,
    avisosAuditoria,
  };
}
