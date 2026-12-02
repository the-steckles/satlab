// Pure trace helpers: View mode and SAVE state + traces.
export const setTraceMode = (s, n, mode) => ({
  ...s, traces: s.traces.map((t, i) => (i === n ? { ...t, mode, ...(mode === 'view' ? { show: true } : {}) } : t)),
});

export const saveState = (s, traces) => ({ s, traces: traces.map((t) => Float32Array.from(t)) });

// Shown traces come back frozen, as on a real analyzer.
export const recallState = (saved) => ({
  s: { ...saved.s, traces: saved.s.traces.map((t) => (t.show ? { ...t, mode: 'view' } : t)) },
  traces: saved.traces.map((t) => Float32Array.from(t)),
});
