import { registerMachine } from '../../registries/machineRegistry.js';
import { buildDmpModule, buildDmpRig } from './model.js';

export function createDmpPlugin() {
  const instance = buildDmpModule();
  return {
    id: 'dmp',
    meta: {
      zh: '运沙车',
      short: '运沙',
      kidZh: '大型运沙车',
      en: 'Heavy Dump Truck',
      code: 'HD-320',
      verb: '沙',
      massT: 32,
      powerKw: 310
    },
    bounds: {
      halfW: 1.65,
      halfL: 4.25,
      height: 3.5,
      turnRadius: 6.8
    },
    controlSchema: [
      { id: 'dump', label: '卸沙', icon: '⛰', key: 'Space', mode: 'hold', primary: true, vibrate: 20 },
      { id: 'bed_up', label: '举斗', icon: '⬆', key: 'KeyR', mode: 'hold', vibrate: 14 },
      { id: 'bed_dn', label: '降斗', icon: '⬇', key: 'KeyF', mode: 'hold', vibrate: 12 },
      { id: 'horn', label: '鸣笛', icon: '📢', action: 'horn', mode: 'tap', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildDmpRig,
    createController: () => instance,
    instance
  };
}

export function registerDmp() {
  return registerMachine(createDmpPlugin());
}
