import { registerMachine } from '../../registries/machineRegistry.js';
import { buildExcModule, buildExcRig } from './model.js';

export function createExcPlugin() {
  const instance = buildExcModule();
  return {
    id: 'exc',
    meta: {
      zh: '挖掘机',
      short: '挖机',
      kidZh: '挖掘机',
      en: 'Excavator',
      code: 'CAT-210',
      verb: '挖',
      massT: 21,
      powerKw: 110
    },
    bounds: {
      halfW: 1.9,
      halfL: 2.75,
      height: 3.2,
      turnRadius: 4.5
    },
    controlSchema: [
      { id: 'dig', label: '挖/卸', icon: '⛏', key: 'Space', mode: 'hold', primary: true, vibrate: 20 },
      { id: 'drop', label: '落斗', icon: '⬇', key: 'ArrowLeft', mode: 'hold', vibrate: 12 },
      { id: 'lift', label: '抬斗', icon: '⬆', key: 'ArrowRight', mode: 'hold', vibrate: 12 },
      { id: 'reach', label: '伸臂', altLabel: '收臂', icon: '↔', key: 'ArrowUp', altKey: 'ArrowDown', mode: 'cycle-hold', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildExcRig,
    createController: () => instance,
    instance
  };
}

export function registerExc() {
  return registerMachine(createExcPlugin());
}
