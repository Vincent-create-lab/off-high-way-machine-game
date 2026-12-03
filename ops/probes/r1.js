const S=window.EM.score, A=window.EM.ai;
const out={};
out.phaseCfgId=S.phaseCfg&&S.phaseCfg().id;
out.aiId=A.getPhase().id;
out.sameId=out.phaseCfgId===out.aiId;
out.p0=S.score();
S.setWork(1e9);
out.afterAdvance={aiIdx:A.getPhase().idx, pct:S.score().pct, work:S.score().work};
let n=0; for(let i=0;i<9;i++){ const before=A.getPhase().idx; S.forceComplete(); if(A.getPhase().idx!==before) n++; }
out.advanced=n;
out.done=typeof S.isDone==='function'?S.isDone():S.score().gameDone;
out.levelFrac=typeof S.levelFrac==='function'?S.levelFrac():null;
out.bldPhase=window.EM.props.getStats().bldPhase;
b.probe=JSON.stringify(out);
