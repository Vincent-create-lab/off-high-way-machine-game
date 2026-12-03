const projects = new Map();
let activeId = null;

/**
 * 建造项目蓝图插件注册表：将“超市建造”与未来大桥/游乐园等项目解耦
 */
export function registerProject(project) {
  if (!project || typeof project.id !== 'string' || !project.id.trim()) {
    throw new Error('Invalid site project: missing id');
  }
  if (!project.nameZh || !project.siteSize || !project.pitSpec) {
    throw new Error(`Invalid site project "${project.id}": missing site metadata`);
  }
  if (!Array.isArray(project.phases) || !project.phases.length) {
    throw new Error(`Invalid site project "${project.id}": missing phases`);
  }
  if (typeof project.buildStructure !== 'function') {
    throw new Error(`Invalid site project "${project.id}": missing buildStructure`);
  }
  projects.set(project.id, project);
  if (!activeId) activeId = project.id;
  return project;
}

export function unregisterProject(id) {
  const ok = projects.delete(id);
  if (activeId === id) {
    activeId = projects.size ? projects.keys().next().value : null;
  }
  return ok;
}

export function getProject(id) {
  return projects.get(id) || null;
}

export function listProjects() {
  return Array.from(projects.values());
}

export function setActiveProject(id) {
  if (!projects.has(id)) throw new Error(`Unknown site project: ${id}`);
  activeId = id;
  return projects.get(id);
}

export function getActiveProject() {
  return activeId ? projects.get(activeId) || null : null;
}
