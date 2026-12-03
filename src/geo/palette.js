export const PALETTE = {
  YELLOW: '#E8A821',
  YELLOW_DK: '#9C6E1E',
  YELLOW_LT: '#F4C845',
  RUST: '#8D6B47',
  RUST_DK: '#584030',
  STEEL: '#6A6E72',
  IRON: '#33322F',
  GLASS: '#2C3B45',
  INK_BROWN: '#33200E',
  DIRT_DRY: '#C2A585',
  DIRT_WET: '#8E6E4E',
  ROCK: '#8A8073',
  ROCK_DK: '#565046',
  CONCRETE: '#B0ADA4',
  ASPHALT: '#2E2C29',
  SKY_TOP: '#AFC6D4',
  SKY_LOW: '#DCE6EA',
  SKY_WARM: '#E6D2B0',
  WATER: '#33587C',
  GREEN: '#6E8A4A',
  UI_PLATE: '#565559',
  UI_INK: '#262528',
  UI_TEXT: '#E4E0D8',
  UI_WARN: '#E09A1A',
  HILL: '#7C8C84',
  HILL_FAR: '#93A6AE',
  CLOUD: '#F2EFE6',
  WATER_LT: '#4C7291'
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
  s.setProperty('--ui-ink-65', hexToRgba(PALETTE.UI_INK, 0.65));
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

export function createMaterials(THREE) {
  const grad = new THREE.DataTexture(
    new Uint8Array([89, 89, 89, 255, 178, 178, 178, 255, 255, 255, 255, 255]),
    3,
    1,
    THREE.RGBAFormat
  );
  grad.minFilter = THREE.NearestFilter;
  grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: grad });
  const glass = new THREE.MeshToonMaterial({
    color: PALETTE.GLASS,
    gradientMap: grad,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  return {
    body: toon(PALETTE.YELLOW),
    bodyDk: toon(PALETTE.YELLOW_DK),
    iron: toon(PALETTE.IRON),
    steel: toon(PALETTE.STEEL),
    glass,
    dirt: toon(PALETTE.DIRT_DRY),
    rust: toon(PALETTE.RUST_DK)
  };
}
