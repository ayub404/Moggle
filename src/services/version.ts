/** Non-blocking update check against GitHub-hosted static version.json. */

export interface VersionInfo {
  version: string;
  releaseNotes?: string;
  downloadUrl: string;
}

const VERSION_URL = 'https://raw.githubusercontent.com/ayub404/Moggle/main/public/version.json';

/** Compare semver strings: >0 when a newer than b, 0 when equal, <0 otherwise. */
export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/** Fails silently offline; returns VersionInfo only when a newer release exists. */
export async function checkForUpdate(currentVersion: string): Promise<VersionInfo | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(VERSION_URL, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return null;
    const info = (await res.json()) as Partial<VersionInfo>;
    if (!info.version || compareSemver(info.version, currentVersion) <= 0) return null;
    return {
      version: info.version,
      releaseNotes: info.releaseNotes,
      downloadUrl: info.downloadUrl ?? 'https://github.com/ayub404/Moggle/releases/latest',
    };
  } catch {
    return null;
  }
}
