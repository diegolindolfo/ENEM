export function C2TrailVisuals({ visualId }: { visualId: string }) {
  if (visualId === 'c2-triangle') {
    return <C2CriteriaDiagram />;
  }

  return <C2TransformDiagram />;
}

const FONT_STACK = 'Inter, ui-sans-serif, system-ui, sans-serif';

function C2CriteriaDiagram() {
  return (
    <svg
      role="img"
      aria-label="Progressão dos três critérios do INEP na Competência 2: legitimado, pertinente e produtivo, mostrando onde a nota trava até 160 pontos e como liberar 200 pontos."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_STACK }}
    >
      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="28"
        y="46"
        fontSize="16"
        fontWeight="600"
        fill="#0f172a"
      >
        Os 3 critérios do INEP na C2 e onde a nota trava
      </text>
      <line x1="28" y1="60" x2="732" y2="60" stroke="#e2e7ef" strokeWidth="1" />

      {/* Stage 1: Legitimado */}
      <g>
        <line x1="28" y1="82" x2="236" y2="82" stroke="#cbd5e1" strokeWidth="1.5" />
        <text
          x="28"
          y="110"
          fontSize="14"
          fontWeight="600"
          fill="#0f172a"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          1. Legitimado
        </text>
        <text x="28" y="136" fontSize="12.5" fill="#475569">
          Fonte externa reconhecida
        </text>
        <text x="28" y="154" fontSize="12.5" fill="#475569">
          (lei, obra, dado ou fato)
        </text>
        <line x1="28" y1="172" x2="64" y2="172" stroke="#e2e7ef" strokeWidth="1" />
        <text x="28" y="192" fontSize="12" fill="#475569">
          Sem fonte externa:
        </text>
        <text
          x="28"
          y="209"
          fontSize="12"
          fill="#475569"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          risco de 80 ou 120 pts
        </text>
      </g>

      {/* Connector 1 -> 2 */}
      <g>
        <line x1="244" y1="138" x2="266" y2="138" stroke="#94a3b8" strokeWidth="1.5" />
        <path d="M261 133 L268 138 L261 143" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
      </g>

      {/* Stage 2: Pertinente */}
      <g>
        <line x1="276" y1="82" x2="484" y2="82" stroke="#64748b" strokeWidth="1.5" />
        <text
          x="276"
          y="110"
          fontSize="14"
          fontWeight="600"
          fill="#0f172a"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          2. Pertinente
        </text>
        <text x="276" y="136" fontSize="12.5" fill="#475569">
          Liga-se ao recorte do tema
        </text>
        <text x="276" y="154" fontSize="12.5" fill="#475569">
          (evita fuga e tangência)
        </text>
        <line x1="276" y1="172" x2="312" y2="172" stroke="#e2e7ef" strokeWidth="1" />
        <text x="276" y="192" fontSize="12" fill="#475569">
          Repertório de bolso para
        </text>
        <text
          x="276"
          y="209"
          fontSize="12"
          fill="#475569"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          aqui: trava até 160 pts
        </text>
      </g>

      {/* Connector 2 -> 3 */}
      <g>
        <line x1="492" y1="138" x2="514" y2="138" stroke="#0284c7" strokeWidth="1.5" />
        <path d="M509 133 L516 138 L509 143" fill="none" stroke="#0284c7" strokeWidth="1.5" />
      </g>

      {/* Stage 3: Produtivo (focal accent) */}
      <g>
        <rect x="524" y="82" width="208" height="142" fill="#f0f9ff" />
        <line x1="524" y1="82" x2="732" y2="82" stroke="#0284c7" strokeWidth="2.5" />
        <text
          x="538"
          y="110"
          fontSize="14"
          fontWeight="600"
          fill="#0284c7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          3. Produtivo
        </text>
        <text x="538" y="136" fontSize="12.5" fill="#0f172a">
          Explica causa ou efeito
        </text>
        <text x="538" y="154" fontSize="12.5" fill="#0f172a">
          e sustenta a própria tese
        </text>
        <line x1="538" y1="172" x2="574" y2="172" stroke="#bae6fd" strokeWidth="1" />
        <text x="538" y="192" fontSize="12" fontWeight="600" fill="#0284c7">
          Libera o nível máximo:
        </text>
        <text
          x="538"
          y="209"
          fontSize="12"
          fontWeight="600"
          fill="#0284c7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          200 pts na C2
        </text>
      </g>

      {/* Bottom score scale */}
      <g style={{ fontVariantNumeric: 'tabular-nums' }}>
        <line x1="28" y1="254" x2="524" y2="254" stroke="#e2e7ef" strokeWidth="2" />
        <line x1="524" y1="254" x2="732" y2="254" stroke="#0284c7" strokeWidth="2.5" />

        <circle cx="28" cy="254" r="3" fill="#94a3b8" />
        <text x="28" y="276" fontSize="12.5" fontWeight="600" fill="#475569" textAnchor="start">
          40 pts
        </text>
        <text x="28" y="294" fontSize="12" fill="#475569" textAnchor="start">
          Tangência
        </text>

        <circle cx="192" cy="254" r="3" fill="#94a3b8" />
        <text x="192" y="276" fontSize="12.5" fontWeight="600" fill="#475569" textAnchor="middle">
          80 pts
        </text>
        <text x="192" y="294" fontSize="12" fill="#475569" textAnchor="middle">
          Cópia dos textos
        </text>

        <circle cx="348" cy="254" r="3" fill="#64748b" />
        <text x="348" y="276" fontSize="12.5" fontWeight="600" fill="#0f172a" textAnchor="middle">
          120 pts
        </text>
        <text x="348" y="294" fontSize="12" fill="#475569" textAnchor="middle">
          Previsível
        </text>

        <line x1="484" y1="246" x2="484" y2="262" stroke="#475569" strokeWidth="1.5" />
        <circle cx="484" cy="254" r="3.5" fill="#475569" />
        <text x="484" y="276" fontSize="12.5" fontWeight="600" fill="#0f172a" textAnchor="middle">
          160 pts
        </text>
        <text x="484" y="294" fontSize="12" fill="#475569" textAnchor="middle">
          Teto do bolso
        </text>

        <circle cx="732" cy="254" r="4.5" fill="#0284c7" />
        <text x="732" y="276" fontSize="12.5" fontWeight="600" fill="#0284c7" textAnchor="end">
          200 pts
        </text>
        <text x="732" y="294" fontSize="12" fill="#0284c7" textAnchor="end">
          Repertório produtivo
        </text>
      </g>
    </svg>
  );
}

function C2TransformDiagram() {
  return (
    <svg
      role="img"
      aria-label="Fluxo de transformação em três etapas: de citação genérica de bolso para recorte específico com o Estatuto da Pessoa Idosa e vínculo causal produtivo com a tese."
      className="w-full h-auto"
      viewBox="0 0 760 320"
      style={{ fontFamily: FONT_STACK }}
    >
      <rect x="0" y="0" width="760" height="320" fill="#FFFFFF" />

      <text
        x="28"
        y="46"
        fontSize="16"
        fontWeight="600"
        fill="#0f172a"
      >
        De citação decorada a repertório produtivo
      </text>
      <line x1="28" y1="60" x2="732" y2="60" stroke="#e2e7ef" strokeWidth="1" />

      {/* Column 1: Genérico */}
      <g>
        <line x1="28" y1="80" x2="236" y2="80" stroke="#cbd5e1" strokeWidth="1.5" />
        <text
          x="28"
          y="108"
          fontSize="14"
          fontWeight="600"
          fill="#0f172a"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          1. Genérico (bolso)
        </text>
        <text x="28" y="127" fontSize="12" fill="#475569">
          Serve para qualquer tema
        </text>
        <line x1="28" y1="140" x2="208" y2="140" stroke="#e2e7ef" strokeWidth="1" />
        <text x="28" y="162" fontSize="12.5" fill="#475569">
          &ldquo;A Constituição garante
        </text>
        <text x="28" y="180" fontSize="12.5" fill="#475569">
          direitos a todos, mas o
        </text>
        <text x="28" y="198" fontSize="12.5" fill="#475569">
          problema ainda existe.&rdquo;
        </text>
        <line x1="28" y1="214" x2="64" y2="214" stroke="#e2e7ef" strokeWidth="1" />
        <text x="28" y="233" fontSize="12" fill="#475569">
          Sem recorte nem prova
        </text>
      </g>

      {/* Connector 1 -> 2 */}
      <g>
        <line x1="244" y1="168" x2="266" y2="168" stroke="#94a3b8" strokeWidth="1.5" />
        <path d="M261 163 L268 168 L261 173" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
      </g>

      {/* Column 2: Recorte específico */}
      <g>
        <line x1="276" y1="80" x2="484" y2="80" stroke="#64748b" strokeWidth="1.5" />
        <text
          x="276"
          y="108"
          fontSize="14"
          fontWeight="600"
          fill="#0f172a"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          2. Recorte específico
        </text>
        <text x="276" y="127" fontSize="12" fill="#475569">
          Fonte real ligada ao tema
        </text>
        <line x1="276" y1="140" x2="456" y2="140" stroke="#e2e7ef" strokeWidth="1" />
        <text x="276" y="162" fontSize="12.5" fill="#475569">
          &ldquo;O Estatuto da Pessoa
        </text>
        <text
          x="276"
          y="180"
          fontSize="12.5"
          fill="#475569"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          Idosa (Lei 10.741/2003)
        </text>
        <text x="276" y="198" fontSize="12.5" fill="#475569">
          assegura cidadania ativa.&rdquo;
        </text>
        <line x1="276" y1="214" x2="312" y2="214" stroke="#e2e7ef" strokeWidth="1" />
        <text x="276" y="233" fontSize="12" fill="#475569">
          Legitimado e pertinente
        </text>
      </g>

      {/* Connector 2 -> 3 */}
      <g>
        <line x1="492" y1="168" x2="514" y2="168" stroke="#0284c7" strokeWidth="1.5" />
        <path d="M509 163 L516 168 L509 173" fill="none" stroke="#0284c7" strokeWidth="1.5" />
      </g>

      {/* Column 3: Vínculo causal com a tese */}
      <g>
        <rect x="524" y="80" width="208" height="164" fill="#f0f9ff" />
        <line x1="524" y1="80" x2="732" y2="80" stroke="#0284c7" strokeWidth="2.5" />
        <text
          x="538"
          y="108"
          fontSize="14"
          fontWeight="600"
          fill="#0284c7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          3. Vínculo com a tese
        </text>
        <text x="538" y="127" fontSize="12" fill="#0284c7">
          Causa e efeito articulados
        </text>
        <line x1="538" y1="140" x2="718" y2="140" stroke="#bae6fd" strokeWidth="1" />
        <text x="538" y="162" fontSize="12.5" fill="#0f172a">
          &ldquo;Sem inclusão digital,
        </text>
        <text x="538" y="180" fontSize="12.5" fill="#0f172a">
          a lei falha e expõe idosos
        </text>
        <text x="538" y="198" fontSize="12.5" fill="#0f172a">
          a golpes em serviços.&rdquo;
        </text>
        <line x1="538" y1="214" x2="574" y2="214" stroke="#bae6fd" strokeWidth="1" />
        <text
          x="538"
          y="233"
          fontSize="12"
          fontWeight="600"
          fill="#0284c7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          Uso produtivo (200 pts)
        </text>
      </g>

      {/* Bottom quick-test takeaway */}
      <line x1="28" y1="262" x2="732" y2="262" stroke="#e2e7ef" strokeWidth="1" />
      <text x="28" y="286" fontSize="12.5" fill="#475569">
        <tspan fontWeight="600" fill="#0284c7">
          Teste rápido:{' '}
        </tspan>
        retire a citação do parágrafo. Se o argumento seguir igual, ela ainda está decorativa.
      </text>
    </svg>
  );
}
