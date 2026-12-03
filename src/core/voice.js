const AU_VOICE_STYLE_KEY = 'em_voice_style_v17';

export const AU_VOICE_STYLES = {
  warm: { id: 'warm', label: '暖声解说', rate: 1.04, pitch: 1.02, gender: 'f', tts: true },
  calm: { id: 'calm', label: '沉稳指挥', rate: 1.0, pitch: 0.94, gender: 'm', tts: true },
  chime: { id: 'chime', label: '柔和提示音', rate: 1.0, pitch: 1.0, gender: 'n', tts: false }
};

const AU_PHASE_ZH = ['零', '一', '二', '三', '四', '五', '六', '七'];
const AU_DIG_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function createVoiceEngine({ auSt, storage, onChime, onInitAudio, onSyncDom }) {
  function auSubEl() {
    if (auSt.sub) return auSt.sub;
    const el = document.createElement('div');
    el.id = 'hud-voice';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);max-width:min(780px,78vw);padding:10px 16px;border-left:4px solid var(--yellow);background:var(--ui-ink-65);color:var(--ui-text);font:500 15px/1.5 system-ui;letter-spacing:.02em;opacity:0;transition:opacity .25s;pointer-events:none;z-index:55;text-align:center;';
    document.body.appendChild(el);
    auSt.sub = el;
    return el;
  }

  function auSub(text, ms) {
    try {
      const el = auSubEl();
      el.style.bottom = window.EM?.inspect?.isCab?.() ? '198px' : '92px';
      el.textContent = text;
      el.style.opacity = '1';
      clearTimeout(auSt.subT);
      auSt.subT = setTimeout(() => { if (el) el.style.opacity = '0'; }, ms || 4000);
    } catch (_) {}
  }

  function auCleanSpeechText(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    s = s.replace(/P([0-7])\s*[–\-—~～]\s*P([0-7])/g, (_, a, b) => `${AU_PHASE_ZH[+a] || a}号到${AU_PHASE_ZH[+b] || b}号阶段`);
    s = s.replace(/\bP([0-7])\b/g, (_, d) => `${AU_PHASE_ZH[+d] || d}号阶段`);
    s = s.replace(/(\d+)\.(\d+)\s*[×xX]/g, (_, a, b) => `${a.split('').map((c) => AU_DIG_ZH[+c] || c).join('')}点${b.split('').map((c) => AU_DIG_ZH[+c] || c).join('')}倍`);
    s = s.replace(/(\d+)\s*[×xX]/g, '$1倍');
    s = s.replace(/m³|m\^3/gi, '立方米').replace(/m²|m\^2/gi, '平方米').replace(/kPa/gi, '千帕').replace(/MPa/gi, '兆帕').replace(/kW/gi, '千瓦').replace(/kN/gi, '千牛').replace(/Hz/gi, '赫兹');
    s = s.replace(/(\d+(?:\.\d+)?)%/g, '百分之$1');
    s = s.replace(/[★☆🎉🏆↗\[\]【】()（）]/g, '');
    s = s.replace(/[·—–/|•]+/g, '，').replace(/\s+/g, ' ').replace(/，{2,}/g, '，').replace(/^，+|，+$/g, '');
    return s.trim();
  }

  function auRankVoice(v, gender) {
    const name = String(v?.name || '');
    const lang = String(v?.lang || '');
    let score = /zh[-_]?cn|cmn[-_]?hans|zh_cn/i.test(lang) ? 45 : (/zh[-_]?(tw|hk)|cmn/i.test(lang) ? 30 : 18);
    if (/natural|neural|online/i.test(name)) score += 60;
    if (/premium|enhanced/i.test(name)) score += 45;
    if (/google\s*普通话|google.*zh/i.test(name)) score += 42;
    if (/tingting|meijia|sinji|xiaoxiao|xiaoyi|xiaochen|xiaohan|shanshan|yunjian|yunxi|yunyang|kangkang|yaoyao|lili|yu-shu/i.test(name)) score += 36;
    if (v && v.localService === false) score += 12;
    const isFem = /tingting|meijia|sinji|xiaoxiao|xiaoyi|xiaochen|xiaohan|yaoyao|lili|shanshan|huihui|yu-shu|female|女/i.test(name);
    const isMale = /yunxi|yunjian|yunyang|kangkang|danny|zhiwei|male|男/i.test(name);
    if (gender === 'f') score += isFem ? 18 : (isMale ? -6 : 0);
    else if (gender === 'm') score += isMale ? 22 : (isFem ? -6 : 0);
    if (/eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|compact|espeak|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(name)) score -= 140;
    return score;
  }

  function auScanVoices() {
    const SS = typeof window !== 'undefined' && window.speechSynthesis;
    if (!SS || !SS.getVoices) return null;
    if (!auSt.voicesBound) {
      auSt.voicesBound = true;
      try { SS.onvoiceschanged = () => auScanVoices(); } catch (_) {}
    }
    const all = SS.getVoices() || [];
    const style = AU_VOICE_STYLES[auSt.voiceStyle] || AU_VOICE_STYLES.warm;
    const zh = all.filter((v) => /zh|cmn|chinese|中文|普通话/i.test(`${v.lang || ''} ${v.name || ''}`));
    const ranked = zh.map((v) => ({ v, rank: auRankVoice(v, style.gender) })).sort((a, b) => b.rank - a.rank);
    auSt.zhVoices = ranked;
    const best = ranked[0] || null;
    auSt.voiceObj = best ? best.v : null;
    auSt.voiceName = best ? (best.v.name || '') : '';
    auSt.voiceRank = best ? best.rank : 0;
    return best;
  }

  function auVoiceQueue() {
    return { busy: auSt.vqBusy, len: auSt.vq.length, items: auSt.vq.map(({ key, pri, text }) => ({ key, pri, text })) };
  }

  function auPumpVoice() {
    if (auSt.vqBusy || !auSt.vq.length) return;
    const cur = auSt.vq[0];
    const seq = ++auSt.vqSeq;
    auSt.vqBusy = true;
    const style = AU_VOICE_STYLES[auSt.voiceStyle] || AU_VOICE_STYLES.warm;
    const SS = typeof window !== 'undefined' && window.speechSynthesis;
    const U = typeof window !== 'undefined' && window.SpeechSynthesisUtterance;
    const canSpeak = !!(auSt.voiceOn && style.tts && SS && U);
    const spoken = auCleanSpeechText(cur.text);
    auSub(cur.text, canSpeak ? Math.min(9000, 2400 + spoken.length * 115) : 2800);
    if (auSt.voiceOn && (!style.tts || cur.pri >= 2)) onChime?.(cur.pri);
    const finish = () => {
      if (seq !== auSt.vqSeq) return;
      clearTimeout(auSt.vqTimer);
      auSt.vqTimer = 0;
      if (auSt.ctx) auSt.duck = auSt.ctx.currentTime + 0.4;
      if (auSt.vq[0] === cur) auSt.vq.shift();
      auSt.vqBusy = false;
      auPumpVoice();
    };
    if (canSpeak && spoken) {
      try {
        const best = auScanVoices();
        const u = new U(spoken.slice(0, 180));
        u.lang = (best?.v?.lang) || 'zh-CN';
        u.rate = style.rate;
        u.pitch = style.pitch;
        u.volume = Math.min(1, auSt.volV);
        if (best?.v) u.voice = best.v;
        if (auSt.ctx) auSt.duck = auSt.ctx.currentTime + Math.min(9, 1.6 + spoken.length * 0.11);
        u.onend = u.onerror = finish;
        auSt.vqTimer = setTimeout(finish, 6800);
        SS.speak(u);
        auSt.speakT = Date.now();
        return;
      } catch (_) {}
    }
    auSt.vqTimer = setTimeout(finish, 2400);
  }

  function auSpeak(text, opt) {
    const s = String(text || '').trim();
    if (!s) return false;
    if (!auSt.ready) onInitAudio?.();
    if (!auSt.voiceOn && !(opt && opt.sub)) return false;
    const pri = Number(opt?.pri ?? opt?.priority ?? 1);
    const key = String(opt?.key ?? s);
    const now = Date.now();
    if (auSt.vqLast[key] && now - auSt.vqLast[key] < 8000) return false;
    auSt.vqLast[key] = now;
    if (pri >= 3 && auSt.vq.length && auSt.vq[0].pri < 3) {
      auSt.vqSeq++;
      clearTimeout(auSt.vqTimer);
      auSt.vqTimer = 0;
      auSt.vqBusy = false;
      try { window.speechSynthesis?.cancel?.(); } catch (_) {}
      auSt.vq = auSt.vq.filter((it) => it.pri >= 3);
    }
    let pos = auSt.vq.length;
    for (let i = auSt.vqBusy ? 1 : 0; i < auSt.vq.length; i++) {
      if (pri > auSt.vq[i].pri) { pos = i; break; }
    }
    auSt.vq.splice(pos, 0, { key, pri, text: s });
    while (auSt.vq.length > auSt.vqMax) auSt.vq.pop();
    if (!auSt.vqBusy) auPumpVoice();
    return true;
  }

  function auCancelVoice() {
    auSt.vqSeq++;
    clearTimeout(auSt.vqTimer);
    auSt.vqTimer = 0;
    auSt.vqBusy = false;
    auSt.vq.length = 0;
    try { window.speechSynthesis?.cancel?.(); } catch (_) {}
    if (auSt.sub) auSt.sub.style.opacity = '0';
  }

  function auGetVoiceInfo() {
    if (!auSt.zhVoices.length) auScanVoices();
    const st = AU_VOICE_STYLES[auSt.voiceStyle] || AU_VOICE_STYLES.warm;
    return {
      style: st.id,
      styleLabel: st.label,
      voiceName: st.tts ? (auSt.voiceName || 'system-zh') : '柔和提示音(仅字幕)',
      voiceCount: auSt.zhVoices.length,
      naturalRank: st.tts ? auSt.voiceRank : 100,
      ttsEnabled: st.tts
    };
  }

  function auSetVoiceStyle(style) {
    const order = ['warm', 'calm', 'chime'];
    const next = style && AU_VOICE_STYLES[style] ? style : order[(order.indexOf(auSt.voiceStyle) + 1) % order.length];
    auSt.voiceStyle = next;
    auScanVoices();
    try { storage?.()?.setItem?.(AU_VOICE_STYLE_KEY, auSt.voiceStyle); } catch (_) {}
    if (!auSt.ready) onInitAudio?.();
    onChime?.(2);
    onSyncDom?.();
    return auGetVoiceInfo();
  }

  return {
    AU_VOICE_STYLE_KEY,
    auCleanSpeechText,
    auScanVoices,
    auVoiceQueue,
    auSpeak,
    auCancelVoice,
    auGetVoiceInfo,
    auSetVoiceStyle
  };
}
