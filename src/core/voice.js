const AU_VOICE_STYLE_KEY = 'em_voice_style_v17';

export const AU_VOICE_STYLES = {
  warm: { id: 'warm', label: '暖声解说', rate: 0.95, pitch: 0.99, gender: 'f', tts: true },
  calm: { id: 'calm', label: '沉稳指挥', rate: 0.92, pitch: 0.94, gender: 'm', tts: true },
  chime: { id: 'chime', label: '柔和提示音', rate: 1.0, pitch: 1.0, gender: 'n', tts: false }
};

const AU_PHASE_ZH = ['零', '一', '二', '三', '四', '五', '六', '七'];
const AU_DIG_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function createVoiceEngine({ auSt, storage, onChime, onInitAudio, onSyncDom, assetBank }) {
  function stopVoicePlayback() {
    if (auSt.voiceSrc) {
      try {
        auSt.voiceSrc.onended = null;
        auSt.voiceSrc.stop();
        auSt.voiceSrc.disconnect();
      } catch (_) {}
      auSt.voiceSrc = null;
    }
    try { window.speechSynthesis?.cancel?.(); } catch (_) {}
  }

  function ensureVoiceGain() {
    if (!auSt.ctx) return null;
    if (!auSt.voiceGain) {
      const g = auSt.ctx.createGain();
      g.gain.value = Math.min(1, auSt.volV);
      g.connect(auSt.master || auSt.ctx.destination);
      auSt.voiceGain = g;
    }
    return auSt.voiceGain;
  }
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
    s = s.replace(/P([0-7])\s*[–\-—~～]\s*P([0-7])/g, (_, a, b) => `第${AU_PHASE_ZH[+a] || a}到第${AU_PHASE_ZH[+b] || b}阶段`);
    s = s.replace(/\bP([0-7])\b/g, (_, d) => `第${AU_PHASE_ZH[+d] || d}阶段`);
    s = s.replace(/\bW\s*[/／、]?\s*S\b/gi, '前进后退键');
    s = s.replace(/\bA\s*[/／、]?\s*D\b/gi, '左右转向键');
    s = s.replace(/\bR\s*[/／、]?\s*F\b/gi, '升降控制键');
    s = s.replace(/\bQ\s*[/／、]?\s*E\b/gi, '卷扬微调键');
    s = s.replace(/\bEsc\b/gi, '返回自动');
    s = s.replace(/→/g, '，接着去');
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
    let score = /zh[-_]?cn|cmn[-_]?hans|zh_cn/i.test(lang) ? 48 : (/zh[-_]?(tw|hk)|cmn/i.test(lang) ? 32 : 18);
    if (/siri|neural|natural|online/i.test(name)) score += 75;
    if (/premium|enhanced/i.test(name)) score += 58;
    if (/google\s*普通话|google.*zh/i.test(name)) score += 48;
    if (/xiaoxiao|yunxi|tingting|meijia|sinji|xiaoyi|xiaochen|xiaohan|shanshan|yunjian|yunyang|kangkang|yaoyao|lili|yu-shu/i.test(name)) score += 42;
    if (v && v.localService === false) score += 16;
    const isFem = /tingting|meijia|sinji|xiaoxiao|xiaoyi|xiaochen|xiaohan|yaoyao|lili|shanshan|huihui|yu-shu|female|女/i.test(name);
    const isMale = /yunxi|yunjian|yunyang|kangkang|danny|zhiwei|male|男/i.test(name);
    if (gender === 'f') score += isFem ? 20 : (isMale ? -6 : 0);
    else if (gender === 'm') score += isMale ? 24 : (isFem ? -6 : 0);
    if (/eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|compact|espeak|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(name)) score -= 160;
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

  function playSpeechSynthesis(spoken, style, seq, playCueChime, finish) {
    const SS = typeof window !== 'undefined' && window.speechSynthesis;
    const U = typeof window !== 'undefined' && window.SpeechSynthesisUtterance;
    if (auSt.voiceOn && style.tts && SS && U && spoken) {
      try {
        const best = auScanVoices();
        const u = new U(spoken.slice(0, 180));
        u.lang = (best?.v?.lang) || 'zh-CN';
        u.rate = style.rate;
        u.pitch = style.pitch;
        u.volume = Math.min(1, auSt.volV);
        if (best?.v) u.voice = best.v;
        if (auSt.ctx) auSt.duck = auSt.ctx.currentTime + Math.min(9, 1.6 + spoken.length * 0.12);
        u.onend = u.onerror = finish;
        auSt.vqTimer = setTimeout(finish, 7600);
        const startSpeak = () => {
          if (seq !== auSt.vqSeq) return;
          SS.speak(u);
          auSt.speakT = Date.now();
        };
        if (playCueChime) auSt.vqDelayTimer = setTimeout(startSpeak, 180);
        else startSpeak();
        return;
      } catch (_) {}
    }
    auSt.vqTimer = setTimeout(finish, 2400);
  }

  function auPumpVoice() {
    if (auSt.vqBusy || !auSt.vq.length) return;
    const cur = auSt.vq[0];
    const seq = ++auSt.vqSeq;
    auSt.vqBusy = true;
    const style = AU_VOICE_STYLES[auSt.voiceStyle] || AU_VOICE_STYLES.warm;
    const SS = typeof window !== 'undefined' && window.speechSynthesis;
    const U = typeof window !== 'undefined' && window.SpeechSynthesisUtterance;
    const spoken = auCleanSpeechText(cur.text);
    const voiceRel = (auSt.voiceOn && style.tts && assetBank?.resolveVoiceUrl)
      ? assetBank.resolveVoiceUrl(cur.key, cur.text, spoken)
      : null;
    const canSpeak = !!(auSt.voiceOn && style.tts && (voiceRel || (SS && U)));
    auSub(cur.text, canSpeak ? Math.min(9000, 2400 + spoken.length * 115) : 2800);
    const playCueChime = auSt.voiceOn && (!style.tts || cur.pri >= 2);
    if (playCueChime) onChime?.(cur.pri);
    const finish = () => {
      if (seq !== auSt.vqSeq) return;
      clearTimeout(auSt.vqTimer);
      clearTimeout(auSt.vqDelayTimer);
      auSt.vqTimer = 0;
      auSt.vqDelayTimer = 0;
      if (auSt.voiceSrc) {
        try {
          auSt.voiceSrc.onended = null;
          auSt.voiceSrc.stop();
          auSt.voiceSrc.disconnect();
        } catch (_) {}
        auSt.voiceSrc = null;
      }
      if (auSt.ctx) auSt.duck = auSt.ctx.currentTime + 0.4;
      if (auSt.vq[0] === cur) auSt.vq.shift();
      auSt.vqBusy = false;
      auPumpVoice();
    };

    if (voiceRel && auSt.ctx && assetBank?.loadBuffer) {
      const startBufferVoice = (buf) => {
        if (seq !== auSt.vqSeq) return;
        if (!buf) {
          playSpeechSynthesis(spoken, style, seq, false, finish);
          return;
        }
        try {
          const vg = ensureVoiceGain();
          if (!vg) {
            playSpeechSynthesis(spoken, style, seq, false, finish);
            return;
          }
          const vol = Math.min(1, auSt.volV);
          if (vg.gain?.setTargetAtTime) vg.gain.setTargetAtTime(vol, auSt.ctx.currentTime, 0.02);
          else if (vg.gain) vg.gain.value = vol;
          const src = auSt.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(vg);
          auSt.voiceSrc = src;
          const durSec = Math.max(0.4, Number(buf.duration) || 2.5);
          const durMs = Math.ceil(durSec * 1000);
          auSub(cur.text, durMs + 500);
          auSt.duck = auSt.ctx.currentTime + durSec + 0.25;
          src.onended = () => {
            if (auSt.voiceSrc === src) auSt.voiceSrc = null;
            finish();
          };
          auSt.vqTimer = setTimeout(() => {
            if (auSt.voiceSrc === src) auSt.voiceSrc = null;
            finish();
          }, durMs + 800);
          src.start(0);
          auSt.speakT = Date.now();
        } catch (_) {
          auSt.voiceSrc = null;
          playSpeechSynthesis(spoken, style, seq, false, finish);
        }
      };

      const cached = assetBank.getBuffer?.(voiceRel);
      if (cached) {
        auSt.duck = auSt.ctx.currentTime + Math.max(0.6, (Number(cached.duration) || 2.5) + 0.25);
        if (playCueChime) auSt.vqDelayTimer = setTimeout(() => startBufferVoice(cached), 180);
        else startBufferVoice(cached);
        return;
      }

      const tStart = Date.now();
      auSt.duck = auSt.ctx.currentTime + Math.min(9, 1.6 + spoken.length * 0.12);
      Promise.resolve(assetBank.loadBuffer(auSt.ctx, voiceRel)).then((buf) => {
        if (seq !== auSt.vqSeq) return;
        const waitMs = playCueChime ? Math.max(0, 180 - (Date.now() - tStart)) : 0;
        if (waitMs > 0) auSt.vqDelayTimer = setTimeout(() => startBufferVoice(buf), waitMs);
        else startBufferVoice(buf);
      }).catch(() => {
        if (seq !== auSt.vqSeq) return;
        playSpeechSynthesis(spoken, style, seq, false, finish);
      });
      return;
    }

    playSpeechSynthesis(spoken, style, seq, playCueChime, finish);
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
      clearTimeout(auSt.vqDelayTimer);
      auSt.vqTimer = 0;
      auSt.vqDelayTimer = 0;
      auSt.vqBusy = false;
      stopVoicePlayback();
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
    clearTimeout(auSt.vqDelayTimer);
    auSt.vqTimer = 0;
    auSt.vqDelayTimer = 0;
    auSt.vqBusy = false;
    auSt.vq.length = 0;
    stopVoicePlayback();
    if (auSt.sub) auSt.sub.style.opacity = '0';
  }

  function auGetVoiceInfo() {
    if (!auSt.zhVoices.length) auScanVoices();
    const st = AU_VOICE_STYLES[auSt.voiceStyle] || AU_VOICE_STYLES.warm;
    const bankStats = assetBank?.getStats?.();
    const hasAiVoice = !!(st.tts && bankStats?.voiceMapLoaded && bankStats?.voiceMapCount > 0);
    return {
      style: st.id,
      styleLabel: st.label,
      voiceName: !st.tts ? '柔和提示音(仅字幕)' : (hasAiVoice ? (assetBank?.getVoiceLabel?.() || 'AI 暖声女声') : (auSt.voiceName || 'system-zh')),
      voiceCount: auSt.zhVoices.length,
      naturalRank: !st.tts ? 100 : (hasAiVoice ? 100 : auSt.voiceRank),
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
