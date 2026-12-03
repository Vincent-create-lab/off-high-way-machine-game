import { registerMachine } from '../../registries/machineRegistry.js';
import { buildCrnModule, buildCrnRig } from './model.js';

export function createCrnPlugin() {
  const instance = buildCrnModule();
  return {
    id: 'crn',
    meta: {
      zh: '起重机',
      short: '吊车',
      kidZh: '起重机',
      en: 'All-Terrain Crane',
      code: 'QAY-80',
      verb: '吊',
      massT: 48,
      powerKw: 260
    },
    bounds: {
      halfW: 2.2,
      halfL: 3.9,
      height: 4.0,
      turnRadius: 7.5
    },
    controlSchema: [
      { id: 'hook', label: '挂/放', icon: '🪝', key: 'Space', mode: 'tap', primary: true, vibrate: 20 },
      { id: 'outrig', label: '支腿', icon: '🦵', key: 'KeyX', mode: 'tap', vibrate: 16 },
      { id: 'hoist', label: '收钩', altLabel: '放钩', icon: '⇅', key: 'KeyE', altKey: 'KeyQ', mode: 'cycle-hold', vibrate: 12 },
      { id: 'tele', label: '伸臂', altLabel: '缩臂', icon: '↔', key: 'KeyR', altKey: 'KeyF', mode: 'cycle-hold', vibrate: 12 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildCrnRig,
    createController: () => instance,
    instance
  };
}

export function registerCrn() {
  return registerMachine(createCrnPlugin());
}
