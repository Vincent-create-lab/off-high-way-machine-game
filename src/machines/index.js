import { registerExc } from './exc/index.js';
import { registerLoa } from './loa/index.js';
import { registerDrl } from './drl/index.js';
import { registerGar } from './gar/index.js';
import { registerRol } from './rol/index.js';
import { registerCrn } from './crn/index.js';
import { registerMix } from './mix/index.js';
import { registerDmp } from './dmp/index.js';

export function registerAllDefaultMachines() {
  registerExc();
  registerLoa();
  registerDrl();
  registerGar();
  registerRol();
  registerCrn();
  registerMix();
  registerDmp();
}
