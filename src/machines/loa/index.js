import { registerMachine } from '../../registries/machineRegistry.js';
import { buildLoaModule, buildLoaRig } from './model.js';

export function createLoaPlugin() {
  const instance = buildLoaModule();
  return {
    id: 'loa',
    meta: {
      zh: '装载机',
      short: '装载',
      kidZh: '装载机',
      en: 'Wheel Loader',
      code: 'CAT-950',
      verb: '运',
      massT: 17,
      powerKw: 160
    },
    bounds: {
      halfW: 1.65,
      halfL: 3.45,
      height: 3.3,
      turnRadius: 5.2
    },
    controlSchema: [
      { id: 'scoop', label: '铲/卸', icon: '🪣', key: 'Space', mode: 'hold', primary: true, vibrate: 20 },
      { id: 'boom_up', label: '升臂', icon: '⬆', key: 'KeyR', mode: 'hold', vibrate: 12 },
      { id: 'boom_dn', label: '降臂', icon: '⬇', key: 'KeyF', mode: 'hold', vibrate: 12 },
      { id: 'tilt', label: '翻斗', altLabel: '收斗', icon: '↻', key: 'KeyG', altKey: 'KeyT', mode: 'cycle-hold', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildLoaRig,
    createController: () => instance,
    instance
  };
}

export function registerLoa() {
  return registerMachine(createLoaPlugin());
}
