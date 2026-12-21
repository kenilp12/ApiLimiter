import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { wakeServices } from '../services/serviceHealth';

describe('wakeServices cold-start initializer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves immediately when both backend and gateway report UP', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'UP' }),
    });

    const updates = [];
    const result = await wakeServices({ onProgress: (p) => updates.push(p) });

    expect(result.ready).toBe(true);
    expect(result.backendUp).toBe(true);
    expect(result.gatewayUp).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(updates[updates.length - 1].message).toBe('Services ready.');
  });

  it('retries failed cold-start probes until healthy and deduplicates concurrent callers', async () => {
    let calls = 0;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      if (calls <= 2) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({ status: 'UP' }) };
    });

    const p1 = wakeServices();
    const p2 = wakeServices();
    expect(p1).toBe(p2); // Deduplicated in-flight promise

    const result = await p1;
    expect(result.ready).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
