const M = window.EM.machines, E = M.exc;
const s0 = E.getStats();
const heat0 = s0.heat;
E.setHeat && E.setHeat(99);
const s1 = E.getStats();
E.setHeat && E.setHeat(0);
b.probe = JSON.stringify({ items: Object.keys(s0).slice(0,14), heat0, heat99: s1.heat, overheat: s1.overheat ?? s1.stalled ?? null, api: typeof E.setHeat });
