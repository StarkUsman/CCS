import axios from 'axios';

const TOKEN_KEY = 'cs_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Fired when the server refuses a write because the license is inactive. */
export const LICENSE_BLOCKED_EVENT = 'license-blocked';

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;

    // 402 means the license is read-only, NOT that the session died. It must be
    // handled before the 401 branch and must never clear the token — logging the
    // user out here would leave them unable to reach the screen where a new key
    // is entered.
    if (status === 402) {
      window.dispatchEvent(
        new CustomEvent(LICENSE_BLOCKED_EVENT, { detail: error.response?.data }),
      );
      return Promise.reject(error);
    }

    // On 401, drop the token and bounce to login.
    if (status === 401 && getToken()) {
      clearToken();
      if (!location.pathname.startsWith('/login')) location.href = '/login';
    }
    return Promise.reject(error);
  },
);

// Extract a human-readable message from an API error.
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: string; details?: { message: string }[] }
      | undefined;
    if (data?.details?.length) return data.details.map((d) => d.message).join(', ');
    if (data?.error) return data.error;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}
