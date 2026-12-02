// Pure trace helpers: View mode and SAVE state + traces.
// Choosing any mode turns the trace on, as on a Keysight-style analyzer, so Max Hold on a hidden trace shows it.
export const setTraceMode = (s, n, mode) => ({
  ...s, traces: s.traces.map((t, i) => (i === n ? { ...t, mode, show: true } : t)),
});

// A step or tab that starts afresh never inherits another's frozen data.
export const unfreeze = (s) => (s.traces.some((t) => t.mode === 'view') ? { ...s, traces: s.traces.map((t) => (t.mode === 'view' ? { ...t, mode: 'write' } : t)) } : s);

export const saveState = (s, traces) => ({ s, traces: traces.map((t) => Float32Array.from(t)) });

// Shown traces come back frozen, as on a real analyzer.
export const recallState = (saved) => ({
  s: { ...saved.s, traces: saved.s.traces.map((t) => (t.show ? { ...t, mode: 'view' } : t)) },
  traces: saved.traces.map((t) => Float32Array.from(t)),
});
