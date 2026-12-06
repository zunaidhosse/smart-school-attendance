import { handleLocalApi } from './localFallbackApi';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

function isStaticHost(): boolean {
  if (import.meta.env.VITE_STATIC_MODE === 'true') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    return true;
  }
  return false;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  if (isStaticHost()) {
    return handleLocalApi<T>(url, options);
  }

  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'HajiraAI');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'সার্ভারে সংযোগ করতে সমস্যা হয়েছে।') as Error & {
      status?: number;
      forged?: boolean;
    };
    err.status = res.status;
    err.forged = Boolean(data.forged);
    throw err;
  }

  return data as T;
}
