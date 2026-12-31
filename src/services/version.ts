/** Non-blocking update check against GitHub Releases API (zero server cost). */

/** App release version shown in Profile and compared against GitHub Releases. */
export const APP_VERSION = '1.1.0';

export interface VersionInfo {
  version: string;
  releaseNotes?: string;
  downloadUrl: string;
}

export type UpdateCheckResult =
  | { status: 'update'; info: VersionInfo }
  | { status: 'latest'; version: string }
  | { status: 'no-releases' }
  | { status: 'rate-limited' }
  | { status: 'offline' };

const RELEASE_API_URL = 'https://api.github.com/repos/ayub404/Moggle/releases/latest';
const RELEASES_PAGE = 'https://github.com/ayub404/Moggle/releases/latest';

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

/** Checks the latest GitHub release tag, handling offline / 404 / missing tags gracefully. */
export async function checkUpdateStatus(currentVersion: string): Promise<UpdateCheckResult> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(RELEASE_API_URL, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    });
    clearTimeout(timer);
    if (res.status === 404) return { status: 'no-releases' };
    if (res.status === 403 || res.status === 429) return { status: 'rate-limited' };
    if (!res.ok) return { status: 'offline' };
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
    };
    const tag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    if (!tag) return { status: 'no-releases' };
    const version = tag.replace(/^v/i, '');
    if (compareSemver(version, currentVersion) <= 0) {
      return { status: 'latest', version };
    }
    return {
      status: 'update',
      info: {
        version,
        releaseNotes: data.body ? data.body.slice(0, 280) : undefined,
        downloadUrl: data.html_url || RELEASES_PAGE,
      },
    };
  } catch {
    return { status: 'offline' };
  }
}

/** Returns VersionInfo only when a newer GitHub release exists. */
export async function checkForUpdate(currentVersion: string): Promise<VersionInfo | null> {
  const result = await checkUpdateStatus(currentVersion);
  return result.status === 'update' ? result.info : null;
}
