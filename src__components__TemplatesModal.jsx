import { useState } from 'react';
import { Window } from './Modal';
import * as api from '../lib/api';
import { useWorkout } from '../context/WorkoutContext';
import { useToast } from '../context/ToastContext';
import { TEMPLATES, templateProgram } from '../lib/templates';
import { restLabel } from '../lib/focus';

const MONO = 'var(--font-mono)';

/** Programs → Templates: pick a ready-made program, look inside, add it. */
export default function TemplatesModal({ onClose }) {
  const { settings, reloadPrograms, reloadSettings } = useWorkout();
  const { showToast } = useToast();
  const [open, setOpen] = useState(null);
  const [saving, setSaving] = useState(false);
  const t = TEMPLATES.find((x) => x.id === open);

  const add = async () => {
    setSaving(true);
    try {
      const p = templateProgram(t);
      await api.createProgram(p.name, p.workouts);
      // Link the names to the library (muscle map, animations); yours win where set.
      const mine = settings?.exerciseLinks || {};
      const links = Object.fromEntries(Object.entries(p.links).filter(([k]) => !(k in mine)));
      if (Object.keys(links).length) { await api.saveExerciseLinks({ ...mine, ...links }).catch(() => {}); await reloadSettings?.(); }
      await reloadPrograms();
      showToast(`${t.name} added`, 'success');
      onClose();
    } catch (e) { showToast('Error: ' + e.message, 'error'); }
    setSaving(false);
  };

  return (
    <Window title={t ? t.name.toUpperCase() : 'PROGRAM TEMPLATES'} onClose={onClose} onBack={t ? () => setOpen(null) : onClose} width={460}>
      <div className="px-4 pb-4 flex flex-col gap-2">
        {!t && TEMPLATES.map((x) => (
          <button key={x.id} onClick={() => setOpen(x.id)} className="w-full text-left p-3.5 rounded-2xl bg-bg-2 active:scale-[.99]">
            <div className="flex justify-between gap-2 items-baseline">
              <span className="font-bold text-[15px] truncate">{x.name}</span>
              <span className="text-text-tertiary flex-shrink-0" style={{ font: `500 10px ${MONO}` }}>{x.days} DAYS/WK</span>
            </div>
            <div className="mt-0.5 text-text-tertiary" style={{ font: `400 11px ${MONO}` }}>{x.level} · {x.kit} · {x.workouts.length} workouts</div>
          </button>
        ))}
        {t && (
          <>
            <p className="text-[13px] text-text-secondary" style={{ lineHeight: 1.55 }}>{t.about}</p>
            {t.workouts.map((w) => (
              <div key={w.name} className="rounded-2xl bg-bg-2 p-3">
                <div className="font-semibold text-sm mb-1.5">{w.name}</div>
                {w.exercises.map((e) => (
                  <div key={e.name} className="flex justify-between gap-3 text-xs py-0.5" style={{ fontFamily: MONO }}>
                    <span className="text-text-primary truncate">{e.name}</span>
                    <span className="text-text-tertiary flex-shrink-0">{e.sets} × {e.repRange.replace(/^(\d+)-\1$/, '$1')} · {restLabel(e.restSeconds)}</span>
                  </div>
                ))}
              </div>
            ))}
            <p className="text-text-tertiary" style={{ font: `400 10px/1.5 ${MONO}` }}>Start from the weights you can do with good form. Everything can be edited after it's added.</p>
            <button onClick={add} disabled={saving} className="h-12 rounded-[15px] bg-accent font-extrabold text-sm disabled:opacity-50" style={{ color: 'var(--color-on-accent)' }}>
              {saving ? 'Adding…' : `Add ${t.name}`}
            </button>
          </>
        )}
      </div>
    </Window>
  );
}
