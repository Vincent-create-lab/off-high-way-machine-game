import { registerMachine } from '../../registries/machineRegistry.js';
import { buildGarModule, buildGarRig } from './model.js';

export function createGarPlugin() {
  const instance = buildGarModule();
  return {
    id: 'gar',
    meta: {
      zh: '垃圾车',
      short: '垃圾',
      kidZh: '垃圾车',
      en: 'Compactor Truck',
      code: 'GR-12',
      verb: '清',
      massT: 16,
      powerKw: 185
    },
    bounds: {
      halfW: 1.55,
      halfL: 3.9,
      height: 3.4,
      turnRadius: 6.0
    },
    controlSchema: [
      { id: 'compact', label: '压实', icon: '🗜', key: 'Space', mode: 'hold', primary: true, vibrate: 20 },
      { id: 'hopper', label: '后斗', icon: '📦', key: 'KeyF', mode: 'tap', vibrate: 15 },
      { id: 'horn', label: '鸣笛', icon: '📢', action: 'horn', mode: 'tap', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildGarRig,
    createController: () => instance,
    instance
  };
}

export function registerGar() {
  return registerMachine(createGarPlugin());
}
