import { registerMachine } from '../../registries/machineRegistry.js';
import { buildDrlModule, buildDrlRig } from './model.js';

export function createDrlPlugin() {
  const instance = buildDrlModule();
  return {
    id: 'drl',
    meta: {
      zh: '旋挖钻机',
      short: '钻机',
      kidZh: '旋挖钻机',
      en: 'Rotary Drill',
      code: 'SR-280',
      verb: '钻',
      massT: 90,
      powerKw: 240
    },
    bounds: {
      halfW: 1.9,
      halfL: 2.85,
      height: 8.8,
      turnRadius: 4.8
    },
    controlSchema: [
      { id: 'rpm_up', label: '旋钻', icon: '🌀', key: 'KeyE', mode: 'hold', primary: true, vibrate: 18 },
      { id: 'extract', label: '提钻', icon: '⬆', key: 'KeyR', mode: 'hold', vibrate: 14 },
      { id: 'casing', label: '护筒', icon: '🛡', key: 'KeyF', mode: 'tap', vibrate: 15 },
      { id: 'rpm_dn', label: '降速', icon: '🐢', key: 'KeyQ', mode: 'hold', vibrate: 10 }
    ],
    buildModel: (THREE, mats) => instance.create(THREE, mats),
    buildStudioRig: buildDrlRig,
    createController: () => instance,
    instance
  };
}

export function registerDrl() {
  return registerMachine(createDrlPlugin());
}
