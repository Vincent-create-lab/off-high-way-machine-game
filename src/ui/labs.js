import { registerLab } from '../registries/eduRegistry.js';
import { studioDrawer } from '../studio/studioDrawer.js';

const LAB_TO_MACH = {
  excLever: 'exc',
  loaSteer: 'loa',
  drlCollapse: 'drl',
  garCompact: 'gar',
  rolCompact: 'rol',
  crnMoment: 'crn',
  mixDrum: 'mix',
  dmpTip: 'dmp'
};
const labSt = { open: false, labId: 'excLever', lastVal: 2.4 };

function openLab(labId = 'excLever') {
  const mId = LAB_TO_MACH[labId];
  if (!mId) throw new Error('TODO: R-EDU-03');
  labSt.labId = labId;
  window.EM.score?.recordLab?.(labId);
  studioDrawer.open(mId, 'lab');
  return { labId, mId, opened: true };
}

function closeLab() {
  labSt.open = false;
  studioDrawer.close();
}

export function registerDefaultLabs() {
  const defs = [
    { id: 'excLever', machine: 'exc', title: '挖掘机：动臂与斗杆杠杆力' },
    { id: 'loaSteer', machine: 'loa', title: '装载机：铰接转向与重心偏移' },
    { id: 'drlCollapse', machine: 'drl', title: '旋挖钻机：砂层防塌孔临界区' },
    { id: 'garCompact', machine: 'gar', title: '垃圾车：双向压缩与制动距离' },
    { id: 'rolCompact', machine: 'rol', title: '压路机：压实遍数与过压开裂' },
    { id: 'crnMoment', machine: 'crn', title: '起重机：力矩曲线与抗倾覆线' },
    { id: 'mixDrum', machine: 'mix', title: '搅拌车：搅拌防初凝与坍落度' },
    { id: 'dmpTip', machine: 'dmp', title: '运沙车：举斗倾角与防侧翻' }
  ];
  for (const d of defs) registerLab(d);
}

export const labsApi = {
  open: openLab,
  close: closeLab,
  isOpen: () => studioDrawer.isOpen(),
  setParam: (_i, v) => {
    labSt.lastVal = Number(v) || 0;
    return { val: labSt.lastVal };
  },
  getState: () => ({ open: studioDrawer.isOpen(), labId: labSt.labId, external: false }),
  listLabs: () => Object.keys(LAB_TO_MACH)
};
