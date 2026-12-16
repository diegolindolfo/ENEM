import { pluralize } from './pluralize.js';

const LEGACY_ENGINE_MARKERS = [
  /\(s\)|\(es\)|\(ões\)/i,
  /\b(?:E|OU|E\/OU|COM|SEM)\b/,
  /Nota Total \(Matriz INEP 2025\):/,
  /Estrutura sintática (?:excelente|boa|regular|deficitária)/,
];

export function isLegacyEngineFeedback(raw: string): boolean {
  if (!raw) return false;
  return LEGACY_ENGINE_MARKERS.some((pattern) => pattern.test(raw));
}

function replaceCountedPlurals(text: string): string {
  return text
    .replace(/(\d+)\s+falha\(s\)\s+sintática\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'falha sintática', 'falhas sintáticas')
    )
    .replace(/(\d+)\s+falha\(s\)/gi, (_, n) => pluralize(Number(n), 'falha', 'falhas'))
    .replace(/(\d+)\s+desvio\(s\)\s+registrado\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'desvio registrado', 'desvios registrados')
    )
    .replace(/(\d+)\s+desvio\(s\)/gi, (_, n) => pluralize(Number(n), 'desvio', 'desvios'))
    .replace(/(\d+)\s+elemento\(s\)\s+válido\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'elemento válido', 'elementos válidos')
    )
    .replace(/elemento\(s\)\s+nulo\(s\)/gi, 'elementos nulos')
    .replace(/(\d+)\s+repertório\(s\)\s+produtivo\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'repertório produtivo', 'repertórios produtivos')
    )
    .replace(/(\d+)\s+repertório\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'repertório', 'repertórios')
    )
    .replace(/(\d+)\s+conectivo\(s\)/gi, (_, n) =>
      pluralize(Number(n), 'conectivo', 'conectivos')
    )
    .replace(/(\d+)\s+inadequação\(ões\)/gi, (_, n) =>
      pluralize(Number(n), 'inadequação', 'inadequações')
    )
    .replace(/(\d+)\s+repetição\(ões\)/gi, (_, n) =>
      pluralize(Number(n), 'repetição', 'repetições')
    )
    .replace(/(\d+)\s+redação\(ões\)/gi, (_, n) =>
      pluralize(Number(n), 'redação', 'redações')
    );
}

function rewriteLegacyC1(text: string): string {
  return text
    .replace(
      /Estrutura sintática excelente \((\d+) falha\(s\) sintática\(s\), máx\. 1\) E, no máximo, dois desvios \((\d+) desvio\(s\) registrado\(s\)\)\./g,
      (_, fStr, dStr) => {
        const f = Number(fStr);
        const d = Number(dStr);
        const fPart =
          f === 0 ? 'nenhuma falha sintática' : pluralize(f, 'falha sintática', 'falhas sintáticas');
        const dPart =
          d === 0
            ? 'nenhum desvio registrado'
            : `apenas ${pluralize(d, 'desvio registrado', 'desvios registrados')}`;
        return `Sua estrutura sintática está excelente: ${fPart} e ${dPart}.`;
      }
    )
    .replace(
      /Estrutura sintática boa \((\d+) falha\(s\) sintática\(s\)\) E poucos desvios \((\d+) desvio\(s\) registrado\(s\)\)\./g,
      (_, fStr, dStr) => {
        const f = Number(fStr);
        const d = Number(dStr);
        const fPart =
          f === 0 ? 'sem falhas sintáticas' : pluralize(f, 'falha sintática', 'falhas sintáticas');
        const dPart =
          d === 0 ? 'nenhum desvio' : pluralize(d, 'desvio registrado', 'desvios registrados');
        return `Sua estrutura sintática está boa (${fPart}), com poucos desvios (${dPart}).`;
      }
    )
    .replace(
      /Estrutura sintática regular \((\d+) falha\(s\) sintática\(s\)\) E alguns desvios \((\d+) desvio\(s\) registrado\(s\)\)\./g,
      (_, fStr, dStr) => {
        const f = Number(fStr);
        const d = Number(dStr);
        return `Estrutura sintática regular (${pluralize(f, 'falha sintática', 'falhas sintáticas')}) e ${pluralize(d, 'desvio registrado', 'desvios registrados')}.`;
      }
    )
    .replace(
      /Estrutura sintática deficitária \((\d+) falha\(s\)\) COM muitos desvios \((\d+) desvio\(s\)\)\./g,
      (_, fStr, dStr) =>
        `A estrutura sintática precisa de atenção (${pluralize(Number(fStr), 'falha', 'falhas')}) e há muitos desvios (${pluralize(Number(dStr), 'desvio', 'desvios')}).`
    )
    .replace(
      /Estrutura sintática deficitária \((\d+) falha\(s\)\) OU muitos desvios \((\d+) desvio\(s\)\)\./g,
      (_, fStr, dStr) =>
        `Há pontos de atenção na estrutura sintática (${pluralize(Number(fStr), 'falha', 'falhas')}) e ${pluralize(Number(dStr), 'desvio registrado', 'desvios registrados')}.`
    );
}

const COMP_LABELS: Record<string, string> = {
  C1: 'C1 · Norma Culta',
  C2: 'C2 · Tema & Repertório',
  C3: 'C3 · Argumentação',
  C4: 'C4 · Coesão',
  C5: 'C5 · Intervenção',
};

export function humanizePedagogicalText(raw: string): string {
  if (!raw) return '';
  if (!isLegacyEngineFeedback(raw)) {
    return raw;
  }

  let output = rewriteLegacyC1(raw);
  output = replaceCountedPlurals(output);

  output = output
    .replace(/Nota Total \(Matriz INEP 2025\):/g, 'Resumo da avaliação (Matriz INEP):')
    .replace(/• (C[1-5]) \((\d+\/200)\):/g, (_, code, score) => {
      const label = COMP_LABELS[code] || code;
      return `• ${label} (${score}):`;
    })
    .replace(/\s+E\/OU\s+/g, ' e/ou ')
    .replace(/\s+E,\s+/g, ' e, ')
    .replace(/\s+E\s+/g, ' e ')
    .replace(/\s+OU\s+/g, ' ou ')
    .replace(/\s+COM\s+/g, ' com ')
    .replace(/\s+SEM\s+/g, ' sem ');

  return output;
}
