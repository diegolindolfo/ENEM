import { describe, it, expect } from 'vitest';
import { analisarCopiaMotivadores } from '../copyDetector';

describe('Detector Determinístico de Cópia 5-gram', () => {
  it('retorna 0% de cópia quando não há interseção de 5-gramas', () => {
    const motivador =
      'A desigualdade digital no Brasil afeta principalmente estudantes de escolas públicas em regiões rurais.';
    const redacao =
      'A democratização do acesso à cultura constitui pilar indispensável para a cidadania plena no país.';

    const res = analisarCopiaMotivadores(redacao, motivador);
    expect(res.percentualCopia).toBe(0);
    expect(res.ehCopiaExcessivaC2).toBe(false);
    expect(res.ehCopiaMassivaAnulacao).toBe(false);
  });

  it('deduplica sobreposição de 5-gramas sem ultrapassar 100% e detecta trava C2 (>=25%)', () => {
    const motivador =
      'O acesso universal à internet banda larga fortalece o ensino público em todo o território nacional brasileiro.';
    const redacao =
      'Conforme o texto base, o acesso universal à internet banda larga fortalece o ensino público. ' +
      'Além disso, investimentos em capacitação docente e infraestrutura escolar são fundamentais para garantir a equidade educacional no Brasil contemporâneo.';

    const res = analisarCopiaMotivadores(redacao, motivador);
    expect(res.percentualCopia).toBeGreaterThanOrEqual(25);
    expect(res.percentualCopia).toBeLessThanOrEqual(100);
    expect(res.ehCopiaExcessivaC2).toBe(true);
    expect(res.ehCopiaMassivaAnulacao).toBe(false);
    expect(res.trechosCopiados.length).toBeGreaterThan(0);
  });

  it('sinaliza anulação por cópia massiva quando >= 70% das palavras vêm dos motivadores', () => {
    const motivador =
      'A valorização do trabalho de cuidado exercido majoritariamente por mulheres exige políticas públicas integradas e reconhecimento social urgente no Brasil.';
    const redacao =
      'A valorização do trabalho de cuidado exercido majoritariamente por mulheres exige políticas públicas integradas e reconhecimento social urgente no Brasil hoje.';

    const res = analisarCopiaMotivadores(redacao, motivador);
    expect(res.percentualCopia).toBeGreaterThanOrEqual(70);
    expect(res.ehCopiaMassivaAnulacao).toBe(true);
  });
});
