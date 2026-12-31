import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkUpdateStatus, compareSemver } from '../version';

afterEach(() => {
  vi.restoreAllMocks();
});

function mockFetch(status: number, body: unknown = {}) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }));
}

describe('GitHub Releases update check', () => {
  it('detects a newer release', async () => {
    mockFetch(200, { tag_name: 'v1.2.0', html_url: 'https://example.test/release', body: 'Notes' });
    const result = await checkUpdateStatus('1.1.0');
    expect(result.status).toBe('update');
    if (result.status === 'update') expect(result.info.version).toBe('1.2.0');
  });

  it('reports latest when no newer tag exists', async () => {
    mockFetch(200, { tag_name: 'v1.1.0', html_url: 'https://example.test/release' });
    expect(await checkUpdateStatus('1.1.0')).toEqual({ status: 'latest', version: '1.1.0' });
  });

  it('handles 404, rate limits, and offline without throwing', async () => {
    mockFetch(404);
    expect(await checkUpdateStatus('1.1.0')).toEqual({ status: 'no-releases' });
    mockFetch(403);
    expect(await checkUpdateStatus('1.1.0')).toEqual({ status: 'rate-limited' });
    mockFetch(429);
    expect(await checkUpdateStatus('1.1.0')).toEqual({ status: 'rate-limited' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await checkUpdateStatus('1.1.0')).toEqual({ status: 'offline' });
  });

  it('compares semver cleanly', () => {
    expect(compareSemver('1.2.0', '1.1.9')).toBeGreaterThan(0);
    expect(compareSemver('1.1.0', '1.1.0')).toBe(0);
    expect(compareSemver('1.0.9', '1.1.0')).toBeLessThan(0);
  });
});
