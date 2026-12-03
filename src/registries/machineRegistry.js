const registry = new Map();
const listeners = new Set();

/**
 * 工程机械插件注册表：新增任何新机械只需在 src/machines/<id>/index.js 注册
 */
export function registerMachine(plugin) {
  if (!plugin || typeof plugin.id !== 'string' || !plugin.id.trim()) {
    throw new Error('Invalid machine plugin: missing id');
  }
  if (!plugin.meta || !plugin.meta.zh) {
    throw new Error(`Invalid machine plugin "${plugin.id}": missing meta.zh`);
  }
  if (!plugin.bounds || !(plugin.bounds.halfW > 0) || !(plugin.bounds.halfL > 0)) {
    throw new Error(`Invalid machine plugin "${plugin.id}": missing bounds`);
  }
  if (typeof plugin.buildModel !== 'function') {
    throw new Error(`Invalid machine plugin "${plugin.id}": missing buildModel`);
  }
  if (typeof plugin.createController !== 'function') {
    throw new Error(`Invalid machine plugin "${plugin.id}": missing createController`);
  }
  registry.set(plugin.id, plugin);
  for (const fn of listeners) {
    try { fn(plugin); } catch (e) { console.error(e); }
  }
  return plugin;
}

export function unregisterMachine(id) {
  return registry.delete(id);
}

export function getMachine(id) {
  return registry.get(id) || null;
}

export function listMachines() {
  return Array.from(registry.values());
}

export function listMachineIds() {
  return Array.from(registry.keys());
}

export function getMachineMeta(id) {
  return registry.get(id)?.meta || null;
}

export function onMachineRegistered(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
