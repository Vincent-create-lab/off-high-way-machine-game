const S=window.EM.score, A=window.EM.ai, P=window.EM.props;
S.setWork(81);
setTimeout(()=>{
  const st=P.getStats();
  b.probe=JSON.stringify({work:S.score().work, pct:S.score().pct, bldPhase:st.bldPhase, bldVisible:st.bldVisible, hud:document.getElementById('hud-phase').textContent});
}, 800);
