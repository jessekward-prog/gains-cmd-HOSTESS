import { useEffect, useState } from 'react';
import { Window } from './Modal';
import * as api from '../lib/api';
import { repAccuracy } from '../lib/repaccuracy';

const MONO = 'var(--font-mono)';
const signed = (v) => (v > 0 ? `+${v}` : String(v));

/** Settings → Rep sensor → Counter accuracy: the check-mode (beta) scoreboard. */
export default function RepAccuracy({ onClose }) {
  const [a, setA] = useState(undefined); // undefined = loading, null = nothing checked yet
  const [err, setErr] = useState('');
  useEffect(() => {
    api.getRepTraces().then((d) => setA(repAccuracy(d.traces || []))).catch((e) => setErr(e.message));
  }, []);
  const tile = (v, l) => (
    <div className="rounded-[16px] bg-bg-2 px-3 py-3 text-center">
      <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>{v}</div>
      <div className="g-label mt-1" style={{ fontSize: 9 }}>{l}</div>
    </div>
  );
  return (
    <Window title="COUNTER ACCURACY" onClose={onClose} width={460}>
      <div className="px-5 pb-5">
        {err && <p className="text-sm text-error">{err}</p>}
        {a === undefined && !err && <p className="text-sm text-text-tertiary py-6 text-center">Loading…</p>}
        {a === null && (
          <p className="text-sm text-text-secondary py-4" style={{ lineHeight: 1.6 }}>
            No checked sets yet. Start a quest with the sensor, turn on <b>Check the count (beta)</b>, and after each set tap how many reps you did. Every answer lands here.
          </p>
        )}
        {a && (
          <>
            <div className="grid grid-cols-4 gap-1.5">
              {tile(`${a.exact}%`, 'EXACT')}
              {tile(`${a.within1}%`, '±1')}
              {tile(a.meanOff, 'AVG OFF')}
              {tile(signed(a.bias), a.bias > 0 ? 'OVER' : a.bias < 0 ? 'UNDER' : 'BIAS')}
            </div>
            <p className="mt-2 text-text-tertiary" style={{ font: `400 10px/1.5 ${MONO}` }}>
              {a.sets} checked set{a.sets === 1 ? '' : 's'}. The counter is trusted to fill in reps on its own at {a.gate.exact}% exact over {a.gate.need} sets
              {a.sets < a.gate.need ? ` (${a.gate.need - a.sets} to go)` : ''}.
            </p>
            <div className="g-label mt-4 mb-1.5">BY EXERCISE</div>
            {a.exercises.map((e) => (
              <div key={e.name} className="flex items-center gap-2 py-2" style={{ borderTop: '1px solid var(--color-bg-3)' }}>
                <span className="flex-1 min-w-0 truncate text-sm font-semibold">{e.name}</span>
                <span className="text-text-secondary flex-shrink-0" style={{ font: `500 11px ${MONO}` }}>{e.sets} · {e.exact}% · avg {e.meanOff} · {signed(e.bias)}</span>
              </div>
            ))}
            {a.misses.length > 0 && (
              <>
                <div className="g-label mt-4 mb-1.5">RECENT MISSES</div>
                {a.misses.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 py-1.5 text-sm" style={{ borderTop: '1px solid var(--color-bg-3)' }}>
                    <span className="flex-1 min-w-0 truncate">{m.exercise}</span>
                    <span className="text-text-secondary flex-shrink-0" style={{ font: `500 11px ${MONO}` }}>you {m.you} · counter {m.counter} · {signed(m.off)}</span>
                  </div>
                ))}
              </>
            )}
            <a href="/api/rep-traces/export" download className="mt-4 block w-full h-12 rounded-[15px] bg-bg-2 text-text-primary font-bold text-sm text-center leading-[48px]">
              Download the sets for tuning
            </a>
          </>
        )}
      </div>
    </Window>
  );
}
