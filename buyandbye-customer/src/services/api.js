/**
 * Base API Client for BuyAndBye Customer Store.
 * Routes are mounted at /api on the backend. Accept either
 * https://host or https://host/api so a missing suffix still hits the right path.
 */

const DEFAULT_API_BASE = 'https://buynbye-jv8z.onrender.com/api';

export function getApiBaseUrl() {
  const raw = String(import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
  if (!raw) return DEFAULT_API_BASE;
  return /\/api$/i.test(raw) ? raw : `${raw}/api`;
}

export function getBackendOrigin() {
  return getApiBaseUrl().replace(/\/api$/i, '');
}

/** Turn stored /uploads paths and localhost upload URLs into the deployed backend origin. */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return url || '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/uploads/')) {
    return `${getBackendOrigin()}${trimmed}`;
  }
  const localUpload = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.*)$/i);
  if (localUpload) {
    return `${getBackendOrigin()}${localUpload[1]}`;
  }
  return trimmed;
}

const BASE_URL = getApiBaseUrl();

export async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.headers,
    },
    ...options,
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeout || 15000);
  config.signal = controller.signal;

  try {
    const res = await fetch(url, config);
    clearTimeout(timeoutId);

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const errorMsg = data?.message || data?.error || `Request failed with status ${res.status}`;
      return { success: false, error: errorMsg, status: res.status };
    }

    return { success: true, data };
  } catch (err) {
    clearTimeout(timeoutId);
    return {
      success: false,
      error: err.name === 'AbortError' ? 'Request timed out' : err.message,
      isOffline: true,
    };
  }
}

export default {
  get: (endpoint, options) => request(endpoint, { method: 'GET', ...options }),
  post: (endpoint, body, options) =>
    request(endpoint, { method: 'POST', body: JSON.stringify(body), ...options }),
  put: (endpoint, body, options) =>
    request(endpoint, { method: 'PUT', body: JSON.stringify(body), ...options }),
  delete: (endpoint, options) => request(endpoint, { method: 'DELETE', ...options }),
};
