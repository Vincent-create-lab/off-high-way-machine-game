import { registerMachine } from '../../registries/machineRegistry.js';
import { buildMixModule, buildMixRig } from './model.js';

export function createMixPlugin() {
  const instance = buildMixModule();
  return {
    id: 'mix',
    meta: {
      zh: '搅拌车',
      short: '搅拌',
      kidZh: '混凝土搅拌车',
      en: 'Concrete Mixer',
      code: 'CM-90',
      verb: '浇',
      massT: 26,
      powerKw: 260
    },
    bounds: {
      halfW: 1.55,
      halfL: 3.95,
      height: 3.7,
      turnRadius: 6.4
    },
    controlSchema: [
      { id: 'pour', label: '浇筑', icon: '🌊', key: 'Space', mode: 'hold', primary: true, vibrate: 20 },
      { id: 'chute', label: '溜槽', icon: '📐', key: 'KeyF', mode: 'tap', vibrate: 14 },
      { id: 'drum', label: '快转', icon: '🌀', key: 'KeyR', mode: 'tap', vibrate: 12 },
      { id: 'horn', label: '鸣笛', icon: '📢', action: 'horn', mode: 'tap', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildMixRig,
    createController: () => instance,
    instance
  };
}

export function registerMix() {
  return registerMachine(createMixPlugin());
}
