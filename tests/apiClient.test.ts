import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebase.ts', () => ({
  auth: {
    currentUser: {
      getIdToken: vi.fn().mockResolvedValue('test-id-token'),
    },
  },
  getCachedGoogleAccessToken: vi.fn().mockReturnValue(null),
}));

import { apiFetch, apiFetchRaw } from '../src/lib/apiClient.ts';

describe('API client errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not request an API from GitHub Pages without a configured backend', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('window', { location: { hostname: 'clintoo-weisei.github.io' } });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/integrations/status')).rejects.toThrow(
      'The Express API is not configured for this GitHub Pages site.'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('replaces HTML 404 responses with an actionable error instead of exposing the page', async () => {
    vi.stubGlobal('window', { location: { hostname: 'megapro.example.com' } });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<!doctype html><html><title>Site not found</title></html>', {
          status: 404,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        })
      )
    );

    await expect(apiFetch('/api/integrations/status')).rejects.toThrow(
      'The API returned an HTML page instead of JSON (HTTP 404).'
    );
  });

  it('marks HTML responses as failed for callers handling raw API responses', async () => {
    vi.stubGlobal('window', { location: { hostname: 'megapro.example.com' } });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<!doctype html><html><title>Site not found</title></html>', {
          status: 404,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        })
      )
    );

    const result = await apiFetchRaw<{ error: string }>('/api/verifications/providers');
    expect(result.ok).toBe(false);
    expect(result.httpStatus).toBe(404);
    expect(result.data.error).toContain('API returned an HTML page instead of JSON');
    expect(result.data.error).not.toContain('<html>');
  });
});
