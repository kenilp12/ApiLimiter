const getBaseUrl = (envValue, devDefault) => {
  const base = envValue || (import.meta.env.DEV ? devDefault : '');
  return base.replace(/\/+$/, '');
};

export const BACKEND_HEALTH_URL = `${getBaseUrl(import.meta.env.VITE_API_URL, 'http://localhost:8080')}/actuator/health`;
export const GATEWAY_HEALTH_URL = `${getBaseUrl(import.meta.env.VITE_GATEWAY_URL, 'http://localhost:8081')}/actuator/health`;

const PER_REQUEST_TIMEOUT_MS = 12000;
const INITIAL_DELAY_MS = 1500;
const MAX_DELAY_MS = 10000;
const BACKOFF_MULTIPLIER = 1.6;
const MAX_TOTAL_WAIT_MS = Number(import.meta.env.VITE_WAKE_MAX_WAIT_MS) || 120000;

let inFlightWakePromise = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const probeHealthEndpoint = async (url, timeoutMs = PER_REQUEST_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, status: response.status, error: `HTTP ${response.status}` };
    }

    const data = await response.json().catch(() => null);
    const isUp = data?.status === 'UP';
    return {
      ok: isUp,
      status: response.status,
      error: isUp ? null : `Service status: ${data?.status || 'STARTING'}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err.name === 'AbortError' ? 'Timed out waiting for response' : (err.message || 'Network error'),
    };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Checks backend and gateway health in parallel using bounded exponential backoff.
 * Deduplicates concurrent callers via a shared in-flight promise.
 */
export const wakeServices = ({ onProgress } = {}) => {
  if (inFlightWakePromise) {
    return inFlightWakePromise;
  }

  inFlightWakePromise = (async () => {
    const startMs = Date.now();
    let delayMs = INITIAL_DELAY_MS;
    let attempt = 0;
    let backendUp = false;
    let gatewayUp = false;
    let lastBackendError = null;
    let lastGatewayError = null;

    const emit = (message, status = 'checking') => {
      if (typeof onProgress === 'function') {
        onProgress({
          status,
          message,
          attempt,
          elapsedSeconds: Math.round((Date.now() - startMs) / 1000),
          backendUp,
          gatewayUp,
          lastBackendError,
          lastGatewayError,
        });
      }
    };

    emit('Connecting to API services...');

    while (Date.now() - startMs < MAX_TOTAL_WAIT_MS) {
      attempt += 1;

      const [beRes, gwRes] = await Promise.all([
        backendUp ? Promise.resolve({ ok: true, error: null }) : probeHealthEndpoint(BACKEND_HEALTH_URL),
        gatewayUp ? Promise.resolve({ ok: true, error: null }) : probeHealthEndpoint(GATEWAY_HEALTH_URL),
      ]);

      backendUp = beRes.ok;
      gatewayUp = gwRes.ok;
      lastBackendError = beRes.error;
      lastGatewayError = gwRes.error;

      if (backendUp && gatewayUp) {
        emit('Services ready.', 'ready');
        return { ready: true, backendUp: true, gatewayUp: true, elapsedSeconds: Math.round((Date.now() - startMs) / 1000) };
      }

      if (!backendUp && !gatewayUp) {
        emit(attempt === 1 ? 'Starting backend service...' : 'Waking cloud backend and API Gateway...');
      } else if (!backendUp) {
        emit('Starting backend service and establishing database connection...');
      } else {
        emit('Connecting to API Gateway...');
      }

      const remainingMs = MAX_TOTAL_WAIT_MS - (Date.now() - startMs);
      if (remainingMs <= 0) break;

      await sleep(Math.min(delayMs, remainingMs));
      delayMs = Math.min(Math.round(delayMs * BACKOFF_MULTIPLIER), MAX_DELAY_MS);
    }

    const summary = !backendUp && !gatewayUp
      ? 'Backend and API Gateway did not respond in time.'
      : !backendUp
      ? 'Backend service did not respond in time.'
      : 'API Gateway did not respond in time.';

    emit(summary, 'timeout');
    return {
      ready: false,
      backendUp,
      gatewayUp,
      lastBackendError,
      lastGatewayError,
      elapsedSeconds: Math.round((Date.now() - startMs) / 1000),
    };
  })().finally(() => {
    inFlightWakePromise = null;
  });

  return inFlightWakePromise;
};
