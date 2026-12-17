export const PALETTE = {
  YELLOW: '#F2B418',
  YELLOW_DK: '#C48414',
  YELLOW_LT: '#FFD54F',
  RUST: '#9E734B',
  RUST_DK: '#64442E',
  STEEL: '#76828D',
  IRON: '#323438',
  GLASS: '#3B6580',
  INK_BROWN: '#2E1E12',
  DIRT_DRY: '#D8B98F',
  DIRT_WET: '#9B7550',
  ROCK: '#948B7E',
  ROCK_DK: '#5E574D',
  CONCRETE: '#CBC6BC',
  ASPHALT: '#3B3F46',
  SKY_TOP: '#5FA8E8',
  SKY_LOW: '#C9EBFA',
  SKY_WARM: '#FFF0CC',
  WATER: '#2D85C4',
  GREEN: '#52A847',
  UI_PLATE: '#4C4E56',
  UI_INK: '#222429',
  UI_TEXT: '#F5F2EA',
  UI_WARN: '#F06A24',
  HILL: '#6FA978',
  HILL_FAR: '#8BB8CE',
  CLOUD: '#FFFDF7',
  WATER_LT: '#58B4E3',
  RED: '#E0483B',
  RED_DK: '#A32D24',
  CORAL: '#FF785A',
  ORANGE: '#F37A22',
  ORANGE_DK: '#BF5810',
  TEAL: '#1EA69D',
  TEAL_DK: '#13756E',
  SKY_BLUE: '#3A9BDC',
  ROYAL_BLUE: '#2E6BC6',
  ROYAL_BLUE_DK: '#1E4C94',
  PURPLE: '#8E5CC4',
  PINK: '#F07AA6',
  BLOSSOM: '#F9B0CC',
  LEAF_AUTUMN: '#EB8B38',
  GREEN_LT: '#84CC5C',
  MINT: '#55C7A3',
  CREAM: '#FBF6EA',
  TERRACOTTA: '#D66B4D',
  TERRACOTTA_DK: '#9E4730',
  GOLD: '#F5C438',
  SIGNAL_RED: '#EE3B33',
  SIGNAL_GRN: '#2ECC71'
};

export const MACHINE_LIVERIES = {
  exc: { body: 'YELLOW', bodyDk: 'YELLOW_DK' },
  loa: { body: 'GOLD', bodyDk: 'ORANGE_DK' },
  drl: { body: 'ORANGE', bodyDk: 'RED_DK' },
  gar: { body: 'GREEN', bodyDk: 'TEAL_DK', cab: 'CREAM' },
  rol: { body: 'YELLOW', bodyDk: 'RED' },
  crn: { body: 'ROYAL_BLUE', bodyDk: 'CREAM', accent: 'RED' },
  mix: { body: 'CREAM', bodyDk: 'ORANGE', stripe: 'ORANGE' },
  dmp: { body: 'RED', bodyDk: 'ROYAL_BLUE' }
};

export const SANDBOX_CFG = {
  fov: 30,
  pitchDeg: 42,
  sunInt: 2.35,
  hemiInt: 1.15,
  fogNear: 150,
  fogFar: 520
};

export const OPERATING_CFG = {
  fov: 65,
  sunInt: 2.55,
  hemiInt: 1.05
};

export function hexToRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function applyHudSkin() {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(PALETTE)) {
    s.setProperty('--' + k.toLowerCase().replace(/_/g, '-'), v);
  }
  s.setProperty('--ui-ink-25', hexToRgba(PALETTE.UI_INK, 0.25));
  s.setProperty('--ui-ink-45', hexToRgba(PALETTE.UI_INK, 0.45));
  s.setProperty('--ui-ink-65', hexToRgba(PALETTE.UI_INK, 0.65));
  s.setProperty('--ui-ink-85', hexToRgba(PALETTE.UI_INK, 0.85));
  s.setProperty('--ui-ink-92', hexToRgba(PALETTE.UI_INK, 0.92));
  s.setProperty('--ui-plate-88', hexToRgba(PALETTE.UI_PLATE, 0.88));
  s.setProperty('--yellow-35', hexToRgba(PALETTE.YELLOW, 0.35));
  s.setProperty('--yellow-lt-45', hexToRgba(PALETTE.YELLOW_LT, 0.45));
  if (document.head) {
    let tc = document.querySelector('meta[name="theme-color"]');
    if (!tc) {
      tc = document.createElement('meta');
      tc.setAttribute('name', 'theme-color');
      document.head.appendChild(tc);
    }
    tc.setAttribute('content', PALETTE.YELLOW);
  }
}

export function createSharedGradientMap(THREE) {
  // 16-texel smooth storybook cel ramp: bright warm shadow floor (~150) -> mid (~192) -> lit (~232) -> highlight (255)
  const stops = [150, 152, 156, 168, 186, 192, 195, 206, 224, 232, 235, 242, 250, 254, 255, 255];
  const bytes = new Uint8Array(stops.length * 4);
  for (let i = 0; i < stops.length; i++) {
    const v = stops[i];
    bytes[i * 4] = v;
    bytes[i * 4 + 1] = v;
    bytes[i * 4 + 2] = v;
    bytes[i * 4 + 3] = 255;
  }
  const grad = new THREE.DataTexture(bytes, stops.length, 1, THREE.RGBAFormat);
  grad.minFilter = THREE.LinearFilter;
  grad.magFilter = THREE.LinearFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;
  return grad;
}

export function createMaterials(THREE) {
  const grad = createSharedGradientMap(THREE);
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: grad });
  const glass = new THREE.MeshToonMaterial({
    color: PALETTE.GLASS,
    gradientMap: grad,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  return {
    grad,
    body: toon(PALETTE.YELLOW),
    bodyDk: toon(PALETTE.YELLOW_DK),
    iron: toon(PALETTE.IRON),
    steel: toon(PALETTE.STEEL),
    glass,
    dirt: toon(PALETTE.DIRT_DRY),
    rust: toon(PALETTE.RUST_DK)
  };
}

export function createMachineMaterials(THREE, id, baseMats) {
  const base = baseMats || createMaterials(THREE);
  const liv = MACHINE_LIVERIES[id] || MACHINE_LIVERIES.exc;
  const grad = base.grad || base.body?.gradientMap || createSharedGradientMap(THREE);
  const toon = (key) => new THREE.MeshToonMaterial({ color: PALETTE[key] || PALETTE.YELLOW, gradientMap: grad });
  return {
    ...base,
    grad,
    body: toon(liv.body),
    bodyDk: toon(liv.bodyDk),
    cabBody: liv.cab ? toon(liv.cab) : toon(liv.body),
    accent: liv.accent ? toon(liv.accent) : toon(liv.bodyDk),
    stripe: liv.stripe ? toon(liv.stripe) : toon(liv.bodyDk)
  };
}
