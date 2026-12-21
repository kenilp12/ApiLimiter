import axios from 'axios';

const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 30000;
const MAX_SAFE_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1000;
const SAFE_METHODS = new Set(['get', 'head', 'options']);
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (error) => {
  const method = (error.config?.method || 'get').toLowerCase();
  // Never automatically duplicate non-idempotent mutations (POST/PUT/PATCH/DELETE)
  if (!SAFE_METHODS.has(method)) {
    return false;
  }

  // Never retry auth or client errors (400/401/403/404/429)
  const status = error.response?.status;
  if (status) {
    return RETRYABLE_STATUSES.has(status);
  }

  // Retry network errors and timeouts
  return error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED';
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: API_TIMEOUT_MS,
});

// Attach JWT access token to requests if authenticated
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('arl_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Retry transient failures on safe requests; only clear session on genuine HTTP 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    if (config && isRetryableError(error)) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      if (config.__retryCount <= MAX_SAFE_RETRIES) {
        const delayMs = RETRY_BASE_DELAY_MS * Math.pow(2, config.__retryCount - 1);
        await sleep(delayMs);
        return api(config);
      }
    }

    if (error.response && error.response.status === 401) {
      // Don't auto-redirect if checking auth or during login/register attempt
      const url = config?.url || '';
      if (!url.includes('/api/auth/login') && !url.includes('/api/auth/register')) {
        localStorage.removeItem('arl_token');
        localStorage.removeItem('arl_user');
        if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
