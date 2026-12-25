(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const IS_SCREENSHOT = params.get('screenshot') === '1';
  const FORCE_REDUCED =
    params.get('reducedMotion') === '1' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IS_COARSE = window.matchMedia('(pointer: coarse)').matches;
  const PARAM_P = params.has('p') ? Number(params.get('p')) : null;

  const loader = document.getElementById('stage-loader');
  const header = document.getElementById('corner-header');
  const brandLink = document.getElementById('brand-home-link');

  const scenes = {
    1: document.getElementById('scene-1'),
    2: document.getElementById('scene-2'),
    3: document.getElementById('scene-3'),
    4: document.getElementById('scene-4'),
    5: document.getElementById('scene-5'),
  };

  const layers = {};
  for (const id of [1, 2, 3, 4, 5]) {
    const el = scenes[id];
    layers[id] = {
      scene: el.querySelector('[data-role="scene"]'),
      mid: el.querySelector('[data-role="mid"]'),
      near: el.querySelector('[data-role="near"]'),
      coverTitle: el.querySelector('[data-role="cover-title"]'),
    };
  }

  const wipes = {
    spine: document.getElementById('wipe-spine'),
    ruler: document.getElementById('wipe-ruler'),
    doorLeft: document.getElementById('wipe-door-left'),
    doorRight: document.getElementById('wipe-door-right'),
    arch: document.getElementById('wipe-arch'),
  };

  const copies = {
    1: document.getElementById('copy-1'),
    2: document.getElementById('copy-2'),
    3: document.getElementById('copy-3'),
    4: document.getElementById('copy-4'),
    5: document.getElementById('copy-5'),
  };

  // Transition boundaries (strictly matched with QA --transitions flag)
  const T1 = [0.14, 0.20]; // Scene 1 -> 2 (lateral right->left book spine)
  const T2 = [0.36, 0.42]; // Scene 2 -> 3 (vertical bottom->top editorial ruler)
  const T3 = [0.58, 0.64]; // Scene 3 -> 4 (symmetrical parting notebook covers)
  const T4 = [0.80, 0.86]; // Scene 4 -> 5 (zoom-through modernist architectural portal)

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };

  // Scroll & fine-pointer parallax state
  let targetP = Number.isFinite(PARAM_P) ? clamp01(PARAM_P) : 0;
  let currentP = targetP;
  let targetMX = 0;
  let targetMY = 0;
  let currentMX = 0;
  let currentMY = 0;
  let rafId = null;

  function setVisible(el, visible) {
    if (!el) return;
    if (visible) {
      el.style.visibility = 'visible';
    } else {
      el.style.visibility = 'hidden';
      el.style.willChange = 'auto';
      el.style.filter = 'none';
      el.style.clipPath = 'none';
    }
  }

  function setCopyState(el, opacity, yOffsetPx = 0) {
    if (!el) return;
    const active = opacity > 0.02;
    el.style.opacity = active ? opacity.toFixed(3) : '0';
    el.style.visibility = active ? 'visible' : 'hidden';
    el.setAttribute('aria-hidden', active ? 'false' : 'true');
    el.classList.toggle('is-interactive', opacity > 0.55);
    if (active && !FORCE_REDUCED) {
      const baseX = el.classList.contains('copy-center') || el.classList.contains('copy-cover-sub');
      el.style.transform = baseX
        ? `translate3d(-50%, ${yOffsetPx.toFixed(1)}px, 0)`
        : `translate3d(0, ${yOffsetPx.toFixed(1)}px, 0)`;
    } else if (el.classList.contains('copy-center') || el.classList.contains('copy-cover-sub')) {
      el.style.transform = 'translate3d(-50%, 0, 0)';
    } else {
      el.style.transform = 'none';
    }
  }

  function render(p, mx, my) {
    const px = FORCE_REDUCED || IS_COARSE ? 0 : mx;
    const py = FORCE_REDUCED || IS_COARSE ? 0 : my;

    // 1. Minimal corner top chrome: completely hidden at p = 0
    const showChrome = p > 0.04;
    if (showChrome) {
      header.classList.add('is-visible');
      header.removeAttribute('inert');
    } else {
      header.classList.remove('is-visible');
      header.setAttribute('inert', '');
    }

    // Header contrast theme switches cleanly at each scene midpoint
    const darkHeaderScene = (p >= 0.17 && p < 0.39) || (p >= 0.61 && p < 0.83);
    header.dataset.theme = darkHeaderScene ? 'dark' : 'light';
    // Scene 3 has a dark wooden bookshelf behind the top-left brand wordmark
    header.dataset.brandPlate = p >= 0.39 && p < 0.61 ? 'cream' : 'none';

    // 2. Scene visibility windows (strictly gated inside transition seams: zero pre-wipe flashes)
    const s1Active = p < T1[1];
    const s2Active = p >= T1[0] && p < T2[1];
    const s3Active = p >= T2[0] && p < T3[1];
    const s4Active = p >= T3[0] && p < T4[1];
    const s5Active = p >= T4[0];

    // Reset z-index order cleanly
    scenes[1].style.zIndex = '1';
    scenes[2].style.zIndex = '2';
    scenes[3].style.zIndex = '3';
    scenes[4].style.zIndex = '4';
    scenes[5].style.zIndex = '5';

    // -----------------------------------------------------------------------
    // SCENE 1 (0.00 -> 0.20): Opening monumental Z-sandwiched cover
    // -----------------------------------------------------------------------
    setVisible(scenes[1], s1Active);
    if (s1Active) {
      const local = clamp01(p / T1[1]);
      const motion = FORCE_REDUCED ? 0 : local;
      scenes[1].style.clipPath = 'none';

      // Background room drifts gently inward
      layers[1].scene.style.transform = `translate3d(${(-px * 0.45).toFixed(2)}%, ${(
        -motion * 1.6 - py * 0.35
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.035).toFixed(4)})`;

      // Monumental Z-sandwiched "Disserte" title drifts & fades softly at mid-depth speed
      const titleFade = 1 - smoothstep(0.06, 0.145, p);
      layers[1].coverTitle.style.opacity = titleFade.toFixed(3);
      layers[1].coverTitle.style.visibility = titleFade > 0.01 ? 'visible' : 'hidden';
      layers[1].coverTitle.style.transform = `translate3d(${(px * 0.3).toFixed(2)}%, ${(
        -motion * 7.5 + py * 0.25
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.06).toFixed(4)})`;

      // Midground books/notebook stack rises across lower edge of "Disserte" (anchored bottom)
      const midTy = clamp01(motion) * 3.8;
      layers[1].mid.style.transform = `translate3d(${(px * 1.1).toFixed(2)}%, ${(
        midTy + Math.max(0, py * 0.5)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.07).toFixed(4)})`;

      // Near-lens fountain pen & amber highlighter drift 2.6x faster outward
      const nearSpread = motion * 5.2;
      layers[1].near.style.transform = `translate3d(${(px * 2.1).toFixed(2)}%, ${(
        nearSpread + Math.max(0, py * 0.9)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.14).toFixed(4)})`;
    }

    // Brief cover subline beat (0.045..0.125)
    const c1In = smoothstep(0.042, 0.062, p);
    const c1Out = 1 - smoothstep(0.105, 0.132, p);
    setCopyState(copies[1], c1In * c1Out, (1 - c1In) * 14);

    // -----------------------------------------------------------------------
    // TRANSITION 1 -> 2 (0.14 .. 0.20): Right-to-Left solid cobalt book spine
    // -----------------------------------------------------------------------
    const inT1 = p >= T1[0] && p < T1[1];
    setVisible(wipes.spine, inT1);
    if (inT1) {
      const t = clamp01((p - T1[0]) / (T1[1] - T1[0]));
      // Spine solid band is x: 30.7%..69.3% (center 50%). Travel right (+76%) -> left (-76%)
      const spineTx = lerp(76, -76, t);
      wipes.spine.style.transform = `translate3d(${spineTx.toFixed(2)}%, 0, 0)`;
      // Reveal Scene 2 strictly along the opaque center of the spine (50% + spineTx)
      const revealLeftPct = Math.max(0, Math.min(100, 50 + spineTx));
      scenes[2].style.clipPath = `inset(0 0 0 ${revealLeftPct.toFixed(2)}%)`;
    } else if (s2Active) {
      scenes[2].style.clipPath = 'none';
    }

    // -----------------------------------------------------------------------
    // SCENE 2 (0.14 -> 0.42): Evening study desk (Smart writing assistant)
    // -----------------------------------------------------------------------
    setVisible(scenes[2], s2Active);
    if (s2Active) {
      const local = clamp01((p - T1[1]) / (T2[0] - T1[1]));
      const motion = FORCE_REDUCED ? 0 : local;

      layers[2].scene.style.transform = `translate3d(${(-motion * 1.4 - px * 0.45).toFixed(2)}%, ${(
        -py * 0.35
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.035).toFixed(4)})`;

      // Grounded lower-left flashcards & pocket notebook (anchored bottom)
      layers[2].mid.style.transform = `translate3d(${(-motion * 3.0 + px * 1.1).toFixed(2)}%, ${(
        motion * 2.4 + Math.max(0, py * 0.5)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.06).toFixed(4)})`;

      // Lower-right near-lens amber highlighter & terracotta ruler (anchored right+bottom)
      layers[2].near.style.transform = `translate3d(${(motion * 5.0 + Math.max(0, px * 2.0)).toFixed(
        2
      )}%, ${(motion * 4.5 + Math.max(0, py * 0.8)).toFixed(2)}%, 0) scale(${(
        1.0 +
        motion * 0.1
      ).toFixed(4)})`;
    }

    const c2In = smoothstep(0.20, 0.228, p);
    const c2Out = 1 - smoothstep(0.335, 0.362, p);
    setCopyState(copies[2], c2In * c2Out, (1 - c2In) * 18);

    // -----------------------------------------------------------------------
    // TRANSITION 2 -> 3 (0.36 .. 0.42): Bottom-to-Top solid horizontal ruler
    // -----------------------------------------------------------------------
    const inT2 = p >= T2[0] && p < T2[1];
    setVisible(wipes.ruler, inT2);
    if (inT2) {
      const t = clamp01((p - T2[0]) / (T2[1] - T2[0]));
      // Solid band is y: 30.5%..69.4% (center 50%). Travel bottom (+78%) -> top (-78%)
      const rulerTy = lerp(78, -78, t);
      wipes.ruler.style.transform = `translate3d(0, ${rulerTy.toFixed(2)}%, 0)`;
      // Reveal Scene 3 strictly below the opaque center of the rising ruler
      const revealTopPct = Math.max(0, Math.min(100, 50 + rulerTy));
      scenes[3].style.clipPath = `inset(${revealTopPct.toFixed(2)}% 0 0 0)`;
    } else if (s3Active) {
      scenes[3].style.clipPath = 'none';
    }

    // -----------------------------------------------------------------------
    // SCENE 3 (0.36 -> 0.64): Authorial Library (Anti-Cliché Repertoire)
    // -----------------------------------------------------------------------
    setVisible(scenes[3], s3Active);
    if (s3Active) {
      const local = clamp01((p - T2[1]) / (T3[0] - T2[1]));
      const motion = FORCE_REDUCED ? 0 : local;

      layers[3].scene.style.transform = `translate3d(${(motion * 1.4 - px * 0.45).toFixed(2)}%, ${(
        -motion * 1.0 - py * 0.35
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.035).toFixed(4)})`;

      // Lower-right magnifying loupe & highlighted sheet (anchored bottom+right)
      layers[3].mid.style.transform = `translate3d(${(motion * 3.4 + Math.max(0, px * 1.1)).toFixed(
        2
      )}%, ${(motion * 2.8 + Math.max(0, py * 0.5)).toFixed(2)}%, 0) scale(${(
        1.0 +
        motion * 0.065
      ).toFixed(4)})`;

      // Lower-left cobalt fountain pen (anchored left+bottom)
      layers[3].near.style.transform = `translate3d(${(-motion * 5.2 + Math.min(0, px * 2.0)).toFixed(
        2
      )}%, ${(motion * 4.4 + Math.max(0, py * 0.8)).toFixed(2)}%, 0) scale(${(
        1.0 +
        motion * 0.1
      ).toFixed(4)})`;
    }

    const c3In = smoothstep(0.42, 0.448, p);
    const c3Out = 1 - smoothstep(0.555, 0.582, p);
    setCopyState(copies[3], c3In * c3Out, (1 - c3In) * 18);

    // -----------------------------------------------------------------------
    // TRANSITION 3 -> 4 (0.58 .. 0.64): Symmetrical parting hardcover notebook doors
    // Closes completely at t = 0.50, swaps Scene 3 -> Scene 4 behind airtight seam, opens offscreen
    // -----------------------------------------------------------------------
    const inT3 = p >= T3[0] && p < T3[1];
    setVisible(wipes.doorLeft, inT3);
    setVisible(wipes.doorRight, inT3);
    if (inT3) {
      const t = clamp01((p - T3[0]) / (T3[1] - T3[0]));
      // Closing half (0..0.46): -56% -> 0%; Hold closed (0.46..0.54): 0%; Opening half (0.54..1.0): 0% -> -56%
      let openFrac = 0;
      if (t < 0.46) {
        openFrac = 1 - smoothstep(0, 0.46, t);
      } else if (t > 0.54) {
        openFrac = smoothstep(0.54, 1, t);
      }
      const leftTx = -openFrac * 56;
      const rightTx = openFrac * 56;
      wipes.doorLeft.style.transform = `translate3d(${leftTx.toFixed(2)}%, 0, 0)`;
      wipes.doorRight.style.transform = `translate3d(${rightTx.toFixed(2)}%, 0, 0)`;

      // Strictly hide Scene 4 before doors are fully closed at t = 0.50
      if (t < 0.5) {
        setVisible(scenes[4], false);
      } else {
        setVisible(scenes[3], false);
        setVisible(scenes[4], true);
        scenes[4].style.clipPath = 'none';
      }
    }

    // -----------------------------------------------------------------------
    // SCENE 4 (0.58 -> 0.86): Professor Audio Feedback Studio (90s Voice)
    // -----------------------------------------------------------------------
    const s4VisibleNow = s4Active && (!inT3 || (p - T3[0]) / (T3[1] - T3[0]) >= 0.5);
    setVisible(scenes[4], s4VisibleNow);
    if (s4VisibleNow) {
      const local = clamp01((p - T3[1]) / (T4[0] - T3[1]));
      const motion = FORCE_REDUCED ? 0 : local;
      scenes[4].style.clipPath = 'none';

      layers[4].scene.style.transform = `translate3d(${(-motion * 1.4 - px * 0.45).toFixed(2)}%, ${(
        -py * 0.35
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.035).toFixed(4)})`;

      // Lower-left reviewed essay stack + audio equalizer card (anchored bottom)
      layers[4].mid.style.transform = `translate3d(${(-motion * 3.0 + px * 1.1).toFixed(2)}%, ${(
        motion * 2.6 + Math.max(0, py * 0.5)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.06).toFixed(4)})`;

      // Lower-right teacher cobalt fountain pen (anchored right+bottom)
      layers[4].near.style.transform = `translate3d(${(motion * 5.0 + Math.max(0, px * 2.0)).toFixed(
        2
      )}%, ${(motion * 4.5 + Math.max(0, py * 0.8)).toFixed(2)}%, 0) scale(${(
        1.0 +
        motion * 0.1
      ).toFixed(4)})`;
    }

    const c4In = smoothstep(0.64, 0.668, p);
    const c4Out = 1 - smoothstep(0.775, 0.802, p);
    setCopyState(copies[4], c4In * c4Out, (1 - c4In) * 18);

    // -----------------------------------------------------------------------
    // TRANSITION 4 -> 5 (0.80 .. 0.86): Forward zoom through modernist portal
    // Portal opens from tight aperture around Scene 5 and zooms past camera cleanly
    // -----------------------------------------------------------------------
    const inT4 = p >= T4[0] && p < T4[1];
    setVisible(wipes.arch, inT4);
    if (inT4) {
      const t = clamp01((p - T4[0]) / (T4[1] - T4[0]));
      // Scale portal from 0.62 (framing Scene 5 inside its cutout) up to 2.65 (clears viewport 100%)
      const archScale = lerp(0.62, 2.65, smoothstep(0, 1, t));
      wipes.arch.style.transform = `scale(${archScale.toFixed(4)})`;

      // Selective optical defocus as portal rushes past the lens (cleared at end)
      if (!FORCE_REDUCED) {
        const blurPx = t > 0.52 ? lerp(0, 5.5, (t - 0.52) / 0.48) : 0;
        wipes.arch.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
      }

      // Clip Scene 5 strictly inside the portal opening (original hole: x 21.9%..78.1%, y 16.7%..86.1%)
      const halfOpenX = Math.min(50, 28.1 * archScale);
      const halfOpenY = Math.min(50, 34.7 * archScale);
      const insetX = Math.max(0, 50 - halfOpenX);
      const insetY = Math.max(0, 50 - halfOpenY);
      scenes[5].style.clipPath = `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(
        2
      )}% ${insetX.toFixed(2)}%)`;
    } else if (s5Active) {
      scenes[5].style.clipPath = 'none';
    }

    // -----------------------------------------------------------------------
    // SCENE 5 (0.80 -> 1.00): Finale Brazilian University Campus Morning
    // -----------------------------------------------------------------------
    setVisible(scenes[5], s5Active);
    if (s5Active) {
      const local = clamp01((p - T4[1]) / (1 - T4[1]));
      const motion = FORCE_REDUCED ? 0 : local;

      layers[5].scene.style.transform = `translate3d(${(-px * 0.45).toFixed(2)}%, ${(
        -motion * 1.4 - py * 0.35
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.032).toFixed(4)})`;

      // Tucked corner books & cobalt acceptance folder (anchored left/right/bottom)
      layers[5].mid.style.transform = `translate3d(${(px * 1.1).toFixed(2)}%, ${(
        motion * 2.5 + Math.max(0, py * 0.5)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.06).toFixed(4)})`;

      // Golden ipê-amarelo & sage outer-border foliage framing
      layers[5].near.style.transform = `translate3d(${(px * 2.1).toFixed(2)}%, ${(
        motion * 4.0 + Math.max(0, py * 0.85)
      ).toFixed(2)}%, 0) scale(${(1.0 + motion * 0.11).toFixed(4)})`;
    }

    const c5In = smoothstep(0.86, 0.892, p);
    setCopyState(copies[5], c5In, (1 - c5In) * 16);
  }

  function readScrollP() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function tick() {
    if (IS_SCREENSHOT || FORCE_REDUCED) {
      currentP = targetP;
      currentMX = 0;
      currentMY = 0;
      render(currentP, 0, 0);
      rafId = null;
      return;
    }

    currentP += (targetP - currentP) * 0.16;
    currentMX += (targetMX - currentMX) * 0.1;
    currentMY += (targetMY - currentMY) * 0.1;

    if (
      Math.abs(targetP - currentP) < 0.00015 &&
      Math.abs(targetMX - currentMX) < 0.0005 &&
      Math.abs(targetMY - currentMY) < 0.0005
    ) {
      currentP = targetP;
      currentMX = targetMX;
      currentMY = targetMY;
      render(currentP, currentMX, currentMY);
      rafId = null;
      return;
    }

    render(currentP, currentMX, currentMY);
    rafId = requestAnimationFrame(tick);
  }

  function scheduleTick() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (IS_SCREENSHOT && Number.isFinite(PARAM_P)) return;
      targetP = readScrollP();
      scheduleTick();
    },
    { passive: true }
  );

  if (!IS_COARSE && !FORCE_REDUCED && !IS_SCREENSHOT) {
    window.addEventListener(
      'pointermove',
      (ev) => {
        targetMX = (ev.clientX / window.innerWidth - 0.5) * 2;
        targetMY = (ev.clientY / window.innerHeight - 0.5) * 2;
        scheduleTick();
      },
      { passive: true }
    );
  }

  window.addEventListener(
    'resize',
    () => {
      render(currentP, currentMX, currentMY);
    },
    { passive: true }
  );

  // Smooth scroll back to top from corner wordmark
  brandLink?.addEventListener('click', (ev) => {
    ev.preventDefault();
    window.scrollTo({ top: 0, behavior: FORCE_REDUCED ? 'auto' : 'smooth' });
  });

  // Native <dialog> wiring
  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-open-dialog');
      const dlg = id ? document.getElementById(id) : null;
      if (dlg && typeof dlg.showModal === 'function') {
        dlg.showModal();
      }
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      dlg?.close();
    });
  });

  document.querySelectorAll('dialog.editorial-dialog').forEach((dlg) => {
    dlg.addEventListener('click', (ev) => {
      if (ev.target === dlg) dlg.close();
    });
  });

  // Interactive Anti-Cliché Repertoire Scanner (client-side, zero API calls)
  const CLICHE_RULES = [
    {
      re: /\bbauman\b|modernidade\s+l[ií]quida/i,
      label: 'Zygmunt Bauman / Modernidade líquida',
      tip: 'Muito usado de forma genérica. Mostre qual relação concreta do tema se tornou instável no Brasil hoje.',
    },
    {
      re: /constitui[çc][ãa]o\s+federal|carta\s+magna|artigo\s+5[º°]?/i,
      label: 'Constituição Federal sem recorte específico',
      tip: 'Cite o artigo exato ligado ao problema e conecte com um dado atual ou política pública concreta.',
    },
    {
      re: /\bplat[ãa]o\b|mito\s+da\s+caverna|a\s+rep[úu]blica/i,
      label: 'Platão / A República (citado na Cartilha INEP 2026)',
      tip: 'A Cartilha oficial destaca esse exemplo como ornamental quando pode ser retirado sem mudar o argumento.',
    },
    {
      re: /\barist[óo]teles\b|animal\s+pol[íi]tico/i,
      label: 'Aristóteles / Animal político',
      tip: 'Evite abrir o texto com essa frase pronta. Prefira um fato histórico brasileiro ou dado oficial do IBGE/IPEA.',
    },
    {
      re: /desde\s+os\s+prim[óo]rdios|ao\s+longo\s+da\s+hist[óo]ria|na\s+sociedade\s+contempor[âa]nea/i,
      label: 'Abertura genérica de modelo pronto',
      tip: 'Troque por um recorte temporal real e específico do tema proposto.',
    },
  ];

  const snippetInput = document.getElementById('lead-snippet');
  const testBtn = document.getElementById('btn-test-snippet');
  const outputEl = document.getElementById('tester-output');
  const raioxCtaLink = document.getElementById('raiox-cta-link');

  // Preserve UTM / ref / cupom attribution for the main app (matches src/lib/analytics.ts)
  (function captureShowcaseAcquisition() {
    try {
      const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'cupom'];
      const acq = {};
      for (const k of keys) {
        const v = params.get(k);
        if (v) acq[k] = v.slice(0, 120);
      }
      const external = document.referrer && !document.referrer.startsWith(window.location.origin);
      if (Object.keys(acq).length || external) {
        acq.landing = window.location.pathname;
        if (external) acq.referrer = document.referrer.slice(0, 200);
        acq.at = new Date().toISOString();
        if (!localStorage.getItem('enem_acq_first')) {
          localStorage.setItem('enem_acq_first', JSON.stringify(acq));
        }
        localStorage.setItem('enem_acq_last', JSON.stringify(acq));
      } else if (!localStorage.getItem('enem_acq_first')) {
        localStorage.setItem(
          'enem_acq_first',
          JSON.stringify({ landing: window.location.pathname, at: new Date().toISOString() })
        );
      }
    } catch {
      /* ignore storage errors */
    }
  })();

  raioxCtaLink?.addEventListener('click', () => {
    try {
      const raw = (snippetInput?.value || '').trim();
      if (raw.length >= 20) {
        localStorage.setItem('enem_lead_draft', raw);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'lead_magnet_cta', { source: 'conheca' });
      }
    } catch {
      /* ignore storage errors */
    }
  });

  testBtn?.addEventListener('click', () => {
    const raw = (snippetInput?.value || '').trim();
    if (raw.length < 20) {
      outputEl.innerHTML =
        '<div class="tester-result-line">Cole pelo menos uma frase completa (20 caracteres ou mais) para testar.</div>';
      return;
    }
    const hits = CLICHE_RULES.filter((r) => r.re.test(raw));
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'lead_magnet_used', { chars: raw.length, source: 'conheca' });
      }
    } catch {
      /* ignore analytics errors */
    }
    if (hits.length === 0) {
      outputEl.innerHTML =
        '<div class="tester-result-line"><strong>Nenhum clichê clássico detectado.</strong> Bom sinal de repertório autoral: confirme se a referência sustenta diretamente a sua tese.</div>';
    } else {
      const items = hits
        .map((h) => `<strong>${h.label}:</strong> ${h.tip}`)
        .join('<br />');
      outputEl.innerHTML = `<div class="tester-result-line">${items}</div>`;
    }
  });

  // Boot readiness: gate strictly on visible images (complete && naturalWidth > 0) + fonts
  function waitImage(img) {
    if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(done, 8000);
    });
  }

  function warmOffscreenLayers() {
    const allImgs = Array.from(document.querySelectorAll('#canvas-wrap img'));
    for (const img of allImgs) {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    }
  }

  async function boot() {
    if (Number.isFinite(PARAM_P)) {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, clamp01(PARAM_P) * maxScroll);
      targetP = clamp01(PARAM_P);
      currentP = targetP;
    } else {
      targetP = readScrollP();
      currentP = targetP;
    }

    render(currentP, 0, 0);

    // Wait for currently visible images + webfonts
    const visibleImgs = Array.from(document.querySelectorAll('#canvas-wrap img')).filter((img) => {
      const sec = img.closest('.scene');
      if (sec) return sec.style.visibility !== 'hidden';
      return img.style.visibility !== 'hidden';
    });

    await Promise.all([
      ...visibleImgs.map(waitImage),
      document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
    ]);

    if (IS_SCREENSHOT) {
      loader.style.display = 'none';
      render(currentP, 0, 0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = 'screenshot-ready';
        });
      });
    } else {
      loader.classList.add('is-hidden');
      setTimeout(() => {
        loader.style.display = 'none';
        warmOffscreenLayers();
      }, 260);
    }
  }

  boot();
})();
