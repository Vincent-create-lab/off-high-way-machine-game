import { registerMachine } from '../../registries/machineRegistry.js';
import { buildRolModule, buildRolRig } from './model.js';

export function createRolPlugin() {
  const instance = buildRolModule();
  return {
    id: 'rol',
    meta: {
      zh: '压路机',
      short: '压路',
      kidZh: '压路机',
      en: 'Vibratory Roller',
      code: 'XS-203',
      verb: '压',
      massT: 20,
      powerKw: 140
    },
    bounds: {
      halfW: 1.55,
      halfL: 2.9,
      height: 3.1,
      turnRadius: 5.0
    },
    controlSchema: [
      { id: 'vib', label: '启振', icon: '〰', key: 'KeyV', mode: 'tap', primary: true, vibrate: 22 },
      { id: 'horn', label: '鸣笛', icon: '📢', action: 'horn', mode: 'tap', vibrate: 12 },
      { id: 'cam', label: '归位', icon: '🎯', action: 'camReset', mode: 'tap', vibrate: 10 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildRolRig,
    createController: () => instance,
    instance
  };
}

export function registerRol() {
  return registerMachine(createRolPlugin());
}
