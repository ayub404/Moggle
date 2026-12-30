const KEY = 'facemetric.preferences';

export function loadPreferences(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function savePreferences(prefs: Record<string, unknown>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

/** Hidden scoring-accuracy pass (mirror TTA). Enabled by default; no camera mirroring. */
export function getMirrorTta(): boolean {
  const prefs = loadPreferences();
  return prefs.mirrorTta !== false;
}

export function setMirrorTta(enabled: boolean): void {
  savePreferences({ ...loadPreferences(), mirrorTta: enabled });
}

export function clearPreferences(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
