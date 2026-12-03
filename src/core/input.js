import { listMachineIds } from '../registries/machineRegistry.js';

/**
 * 统一输入管理器（清零 #11：弹窗期阻断事件冒泡 + 切机/失焦强制清空键位）
 */
export function createInputManager({ isBusy, onSelectDigit, onEscape, onHome, onHorn, onAudioKey } = {}) {
  const keys = Object.create(null);
  const physKeys = Object.create(null);
  const virtKeys = Object.create(null);
  let bound = false;

  function syncKey(code) {
    keys[code] = !!(physKeys[code] || virtKeys[code]);
    return keys[code];
  }

  function clearVirtualKeys() {
    for (const k of Object.keys(virtKeys)) {
      virtKeys[k] = false;
      syncKey(k);
    }
  }

  function setVirtualKey(code, pressed) {
    if (!code) return false;
    if (pressed && isBusy?.()) {
      clearVirtualKeys();
      return false;
    }
    virtKeys[code] = !!pressed;
    return syncKey(code);
  }

  function setVirtualKeys(map) {
    if (!map || typeof map !== 'object') return;
    for (const [code, pressed] of Object.entries(map)) {
      setVirtualKey(code, pressed);
    }
  }

  function clearKeys() {
    for (const k of Object.keys(physKeys)) physKeys[k] = false;
    for (const k of Object.keys(virtKeys)) virtKeys[k] = false;
    for (const k of Object.keys(keys)) keys[k] = false;
  }

  function getKeysSnapshot() {
    const out = {};
    for (const k of Object.keys(keys)) {
      if (keys[k]) out[k] = true;
    }
    return out;
  }

  function getKeysFor(machineId, activeCtrlId) {
    if (!machineId || machineId !== activeCtrlId) return {};
    return keys;
  }

  function onKeyDown(e) {
    if (onAudioKey) onAudioKey(e);
    if (e.code === 'Home') {
      e.preventDefault?.();
      onHome?.();
      return;
    }
    if (isBusy?.()) {
      clearKeys();
      if (/^Digit[1-9]$/.test(e.code)) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
      }
      return;
    }
    physKeys[e.code] = true;
    keys[e.code] = true;
    if (/^Digit[1-9]$/.test(e.code)) {
      const idx = Number(e.code.slice(5)) - 1;
      const ids = listMachineIds();
      if (idx >= 0 && idx < ids.length) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        clearKeys();
        onSelectDigit?.(ids[idx], idx);
      }
    } else if (e.code === 'KeyU') {
      e.preventDefault?.();
      onHorn?.();
    } else if (e.code === 'Escape') {
      if (onEscape?.(e)) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        clearKeys();
      }
    }
  }

  function onKeyUp(e) {
    physKeys[e.code] = false;
    syncKey(e.code);
  }

  function onBlur() {
    clearKeys();
  }

  function onVisibilityChange() {
    if (typeof document !== 'undefined' && document.hidden) clearKeys();
  }

  function bind(target = typeof window !== 'undefined' ? window : null) {
    if (bound || !target?.addEventListener) return;
    bound = true;
    target.addEventListener('keydown', onKeyDown, true);
    target.addEventListener('keyup', onKeyUp, true);
    target.addEventListener('blur', onBlur);
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
  }

  function unbind(target = typeof window !== 'undefined' ? window : null) {
    if (!bound || !target?.removeEventListener) return;
    bound = false;
    target.removeEventListener('keydown', onKeyDown, true);
    target.removeEventListener('keyup', onKeyUp, true);
    target.removeEventListener('blur', onBlur);
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    clearKeys();
  }

  return {
    keys,
    clearKeys,
    clearVirtualKeys,
    setVirtualKey,
    setVirtualKeys,
    getKeysSnapshot,
    getKeysFor,
    onKeyDown,
    onKeyUp,
    onBlur,
    bind,
    unbind
  };
}
