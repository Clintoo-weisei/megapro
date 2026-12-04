import { auth, getCachedGoogleAccessToken } from './firebase.ts';

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit & { includeGoogleAccessToken?: boolean } = {}
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }

  const idToken = await user.getIdToken();
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${idToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (options.includeGoogleAccessToken) {
    const googleToken = getCachedGoogleAccessToken();
    if (googleToken) {
      headers.set('x-google-access-token', googleToken);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(data?.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export async function apiFetchRaw<T = unknown>(
  url: string,
  options: RequestInit & { includeGoogleAccessToken?: boolean } = {}
): Promise<{ httpStatus: number; ok: boolean; data: T }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }

  const idToken = await user.getIdToken();
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${idToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = (
    contentType.includes('application/json')
      ? await response.json()
      : { error: await response.text() }
  ) as T;

  return {
    httpStatus: response.status,
    ok: response.ok,
    data,
  };
}
