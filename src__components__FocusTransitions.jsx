import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import useBackHandler from '../hooks/useBackHandler';
import { Window } from './Modal';
import { aiOn } from '../lib/ai';
import { useHaptics } from '../hooks/useHaptics';
import * as api from '../lib/api';
import { TAGS, blockName, buildBlocks, fmtW, mmss } from '../lib/focus';
import { moodState } from '../lib/mood';
import { useWorkout } from '../context/WorkoutContext';
import useCatalog from '../hooks/useCatalog';
import { sessionMuscles, REGION_LABEL } from '../lib/catalog';
import BodyMap from './BodyMap';
import QuestHeroCard from './QuestHeroCard';
import QuestVault, { PackPanel } from './QuestVault';
import ChestReel from './ChestReel';
import Ticker from './Ticker';
import useQuest from '../hooks/useQuest';
import { questSession, clearQuest, xpMult, luckOf, addXp, lvTitle, TROPHY, EVENTS, weekKey } from '../lib/quest';

const MONO = 'var(--font-mono)';
const PENDING = /⏳?\s*AI_ANALYSIS_PENDING/;

// Full-screen layers sit above the bottom nav (z-50) so the nav is hidden
// for the countdown, analysis, PR and summary screens. They're portalled to
// <body> because App's content wrapper carries a CSS filter, and a filtered
// ancestor turns position:fixed into "fixed to that ancestor".
const LAYER = 'fixed inset-0 z-[200] bg-bg-0 g-root';
const portal = (node) => createPortal(node, document.body);
// The finish screens are windows over the home screen (App renders them there).
// Tall enough for the centred analysis/PR/loot screens to keep their shape.
const FILL = 'min(560px, calc(100dvh - 110px))';
const WIN = { z: 200, width: 440, panelStyle: { background: 'var(--color-bg-0)' } };

// ── 3 · 2 · 1 · GO ──────────────────────────────────────────────────
export function Countdown({ workout, onDone }) {
  const [n, setN] = useState(3);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const ts = [setTimeout(() => setN(2), 850), setTimeout(() => setN(1), 1700), setTimeout(() => setN(0), 2550), setTimeout(() => done.current(), 3250)];
    return () => ts.forEach(clearTimeout);
  }, []);
  const skip = useCallback(() => done.current(), []);
  useBackHandler(true, skip);
  useEffect(() => { moodState.countdown = true; return () => { moodState.countdown = false; }; }, []);
  const blocks = buildBlocks(workout.exercises);
  return portal(
    <div onClick={skip} className={`${LAYER} flex flex-col cursor-pointer fx-fade`}>
      <div className="px-7 fx-in" style={{ paddingTop: 'calc(70px + env(safe-area-inset-top, 0px))' }}>
        <div className="g-label" style={{ fontSize: 11, letterSpacing: '.16em' }}>{n > 0 ? 'GET UNDER THE BAR' : 'LIFT'}</div>
        <div className="mt-2" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1 }}>{workout.workoutName}</div>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="relative w-[260px] h-[260px] flex items-center justify-center">
          <svg key={`r${n}`} width="260" height="260" viewBox="0 0 260 260" className="absolute inset-0 -rotate-90">
            <circle cx="130" cy="130" r="120" fill="none" stroke="var(--color-bg-3)" strokeWidth="8" />
            <circle cx="130" cy="130" r="120" fill="none" stroke="var(--g-timer)" strokeWidth="8" strokeLinecap="round" strokeDasharray="754"
              style={{ animation: 'fx-ring .85s linear both' }} />
          </svg>
          {/* paddingRight hands back the trailing negative letter-spacing, which
              would otherwise shift the glyphs right of the ring's centre. */}
          <div key={`n${n}`} className="relative"
            style={{ fontWeight: 800, fontSize: n > 0 ? 170 : 110, lineHeight: 1, letterSpacing: '-0.05em', paddingRight: '0.05em', color: n === 0 ? 'var(--color-accent)' : 'var(--color-text-primary)', animation: 'fx-pop .45s cubic-bezier(.2,1.6,.4,1) both' }}>
            {n > 0 ? n : 'GO'}
          </div>
        </div>
      </div>
      <div className="px-7 pb-[18px] flex flex-col">
        {blocks.slice(0, 7).map((b, i) => {
          const e = workout.exercises[b.indices[0]];
          return (
            <div key={i} className="flex items-center gap-2.5 py-[9px] text-sm font-semibold" style={{ borderTop: '1px solid var(--color-bg-3)', animation: `fx-in .35s ${0.15 + i * 0.07}s cubic-bezier(.2,1.3,.4,1) both` }}>
              <span className="w-[22px] text-text-tertiary" style={{ font: `400 11px ${MONO}` }}>{String(i + 1).padStart(2, '0')}</span>
              <span className="flex-1 truncate">{blockName(workout.exercises, b)}</span>
              <span className="text-text-tertiary flex-shrink-0" style={{ font: `400 10px ${MONO}` }}>{TAGS[b.kind]?.[0] || (b.kind === 'cardio' ? 'CARDIO' : `${e.sets.length} × ${e.targetReps}`)}</span>
            </div>
          );
        })}
      </div>
      <div className="px-7 text-center text-text-tertiary" style={{ font: `400 11px ${MONO}`, paddingBottom: 'calc(40px + env(safe-area-inset-bottom, 0px))' }}>Tap to skip</div>
    </div>
  );
}

// ── Finish → analysis → PR → summary ────────────────────────────────
// `result` is null until finishWorkout() resolves; the analysis screen paces
// itself to it. Coach notes are written server-side after the save, so they
// are polled from history until they land (or we give up and say so).
export function FinishFlow({ summary, result, failed, onDone, onProgress, quest = false, questKey = null }) {
  const haptics = useHaptics();
  const [step, setStep] = useState(0);
  // A quest opens on its loot first; saving + analysis carry on behind it.
  const [phase, setPhase] = useState(quest ? 'loot' : 'analysis');
  const [notes, setNotes] = useState(null);
  const [notesGaveUp, setNotesGaveUp] = useState(false);
  const [prVal, setPrVal] = useState(summary.prs[0]?.best ?? 0);

  // Step 1 waits for the save; 2 and 3 are paced; 4 waits for notes (max ~15s).
  useEffect(() => {
    if (phase !== 'analysis') return;
    if (step === 0 && result) { const t = setTimeout(() => setStep(1), 600); return () => clearTimeout(t); }
    if (step === 1 || step === 2) { const t = setTimeout(() => setStep(step + 1), 850); return () => clearTimeout(t); }
    if (step === 3 && (notes !== null || notesGaveUp)) { const t = setTimeout(() => setStep(4), 300); return () => clearTimeout(t); }
    if (step === 3) { const t = setTimeout(() => setNotesGaveUp(true), 15000); return () => clearTimeout(t); }
    if (step === 4) {
      const t = setTimeout(() => setPhase(summary.prs.length ? 'pr' : 'summary'), 400);
      return () => clearTimeout(t);
    }
  }, [phase, step, result, notes, notesGaveUp, summary.prs.length]);

  // Poll for the coach's notes for up to a minute — they keep arriving on the
  // summary screen if the analysis outlasts the checklist.
  useEffect(() => {
    const id = result?.workoutId;
    if (!id) return;
    // The server writes coach notes with the save now (coach.js), so they come back with it.
    if (typeof result.notes === 'string') { setNotes(result.notes.split('📱 Cardio Data')[0].trim()); return; }
    let stop = false;
    const started = Date.now();
    const poll = async () => {
      try {
        const h = await api.getWorkoutHistory();
        const w = (h.workouts || []).find((x) => x.id === id);
        if (w && w.notes != null && !PENDING.test(w.notes)) {
          const text = w.notes.split('📱 Cardio Data')[0].trim();
          setNotes(text || '');
          return;
        }
      } catch { /* offline — try again */ }
      if (!stop && Date.now() - started < 60000) setTimeout(poll, 2000);
    };
    const t = setTimeout(poll, 1500);
    return () => { stop = true; clearTimeout(t); };
  }, [result?.workoutId]);

  // PR count-up from the old best to the new weight.
  useEffect(() => {
    if (phase !== 'pr') return;
    haptics.success();
    const p = summary.prs[0];
    let raf;
    const t0 = performance.now() + 300;
    const tick = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      const e = 1 - Math.pow(1 - k, 3);
      setPrVal(Math.round((p.best + (p.w - p.best) * e) * 2) / 2);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const auto = setTimeout(() => setPhase('summary'), 3200);
    return () => { cancelAnimationFrame(raf); clearTimeout(auto); };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    moodState.finish = failed ? null : phase === 'pr' ? 'pr' : 'done';
  }, [phase, failed]);
  useEffect(() => () => { moodState.finish = null; }, []);

  const finish = useCallback(() => onDone(), [onDone]);
  // Nothing closes the recap while the save is still in flight, so a failure
  // can't land unseen; after 20 s it can be closed anyway (bad gym wifi), and a
  // failure after that arrives as a toast.
  const [waited, setWaited] = useState(false);
  useEffect(() => { if (result || failed) return undefined; const t = setTimeout(() => setWaited(true), 20000); return () => clearTimeout(t); }, [result, failed]);
  const saved = !!result || !!failed || waited;
  const toSummary = () => setPhase('summary');

  if (phase === 'loot' && !failed) {
    // The loot IS a quest's reward moment: straight on to the summary after it
    // (coach notes keep arriving there; PRs are on the summary too).
    return <QuestLoot exercises={summary.exercises} questKey={questKey} saved={saved} onDone={toSummary} onClose={finish} />;
  }

  if (failed) {
    return (
      <Window title="COULDN'T SAVE" onClose={finish} {...WIN}>
      <div className="flex flex-col justify-center px-7 pb-7" style={{ minHeight: 320 }}>
        <div className="text-error" style={{ font: `500 11px ${MONO}`, letterSpacing: '.16em' }}>COULDN'T SAVE</div>
        <div className="mt-2" style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>Your workout is still open</div>
        <p className="mt-3 text-sm text-text-secondary">{failed}</p>
        <button onClick={finish} className="mt-8 h-14 rounded-[18px] bg-accent font-extrabold" style={{ color: 'var(--color-on-accent)' }}>Back to workout</button>
      </div>
      </Window>
    );
  }

  if (phase === 'analysis') {
    const lines = ['Saving session', `Comparing with your past ${summary.name} sessions`, 'Checking progression on every lift', 'Coach is writing notes'];
    return (
      <Window title="FINISHING" locked={!saved} onBack={toSummary} onClose={finish} {...WIN}>
      <div className="flex flex-col justify-center px-7 pb-7" style={{ minHeight: FILL }}>
        <div className="text-accent fx-in" style={{ font: `500 11px ${MONO}`, letterSpacing: '.16em' }}>FINISHING</div>
        <div className="mt-2" style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1, animation: 'fx-in .3s .05s both' }}>{summary.name}</div>
        <div className="flex flex-col gap-3.5 mt-9">
          {lines.map((t, i) => {
            const done = step > i, active = step === i;
            return (
              <div key={i} className="flex items-center gap-3 text-base font-semibold"
                style={{ color: done || active ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)', opacity: step >= i ? 1 : 0.45, transition: 'opacity .3s, color .3s', animation: `fx-in .3s ${0.1 + i * 0.06}s both` }}>
                <span className="w-6 h-6 rounded-full flex-none flex items-center justify-center text-white text-xs font-bold"
                  style={{ background: done ? 'var(--color-success)' : 'var(--color-bg-2)', transition: 'background .25s', animation: done ? 'fx-pop .35s cubic-bezier(.2,1.6,.4,1)' : 'none' }}>
                  {done ? '✓' : ''}
                </span>
                <span className="flex-1">{t}</span>
                {active && (
                  <span className="flex gap-[3px] fx-dots">
                    <span className="w-[5px] h-[5px] rounded-[3px] bg-accent" /><span className="w-[5px] h-[5px] rounded-[3px] bg-accent" /><span className="w-[5px] h-[5px] rounded-[3px] bg-accent" />
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-10 h-[3px] rounded-[2px] bg-bg-3 overflow-hidden">
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, step * 25)}%`, transition: 'width .6s cubic-bezier(.2,1,.3,1)' }} />
        </div>
      </div>
      </Window>
    );
  }

  if (phase === 'pr') {
    const p = summary.prs[0];
    const delta = Math.round(Math.abs(p.w - p.best) * 10) / 10;
    return (
      <Window title="PERSONAL RECORD" onBack={toSummary} onClose={finish} {...WIN}>
      <div onClick={toSummary} className="relative flex flex-col items-center justify-center text-center cursor-pointer overflow-hidden" style={{ minHeight: FILL }}>
        <div className="absolute w-80 h-80 rounded-full" style={{ border: '2px solid var(--color-pr)', animation: 'fx-burst 1.4s .2s cubic-bezier(.2,.8,.3,1) both' }} />
        <div className="absolute w-80 h-80 rounded-full" style={{ border: '2px solid var(--color-pr)', animation: 'fx-burst 1.4s .45s cubic-bezier(.2,.8,.3,1) both' }} />
        <div className="relative" style={{ font: `700 12px ${MONO}`, letterSpacing: '.24em', color: 'var(--g-pr-ink)', animation: 'fx-in .3s .1s both' }}>NEW PERSONAL RECORD</div>
        <div className="relative mt-3.5 px-6" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', animation: 'fx-in .3s .2s both' }}>{p.name}</div>
        <div className="relative mt-1.5 g-tab" style={{ fontSize: 120, fontWeight: 800, letterSpacing: '-0.06em', lineHeight: 1, color: 'var(--color-pr)', animation: 'fx-pop .5s .3s cubic-bezier(.2,1.4,.4,1) both' }}>{prVal}</div>
        <div className="relative text-text-secondary" style={{ font: `500 14px ${MONO}`, animation: 'fx-in .3s .6s both' }}>
          kg × {p.r} · {p.assisted ? `−${delta} kg assistance` : p.w === p.best ? 'more reps at your best weight' : `+${delta} kg on your best`}
        </div>
        <div className="absolute text-text-tertiary" style={{ bottom: 28, font: `400 11px ${MONO}` }}>Tap to continue</div>
      </div>
      </Window>
    );
  }

  const dur = result?.duration ?? 0;
  const vol = summary.vol >= 10000 ? `${(summary.vol / 1000).toFixed(1)}t` : summary.vol.toLocaleString();
  const date = new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
  const cell = (i) => ({ animation: `fx-in .4s ${0.3 + i * 0.08}s cubic-bezier(.2,1.3,.4,1) both` });
  const tiles = [[`${dur}m`, 'DURATION'], [vol, 'KG MOVED'], [String(summary.sets), 'SETS']];
  if (summary.cal) tiles.push([summary.cal.toLocaleString(), 'CALORIES']);
  return (
    <Window title="RECAP" locked={!saved} onClose={finish} {...WIN} width={576}>
      <div className="px-5 pb-6 pt-1">
        <div className="text-success" style={{ font: `500 11px ${MONO}`, letterSpacing: '.16em', animation: 'fx-in .4s .05s both' }}>✓ WORKOUT COMPLETE</div>
        <div className="mt-2.5 origin-left" style={{ fontSize: 46, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.15, animation: 'fx-pop .5s .1s cubic-bezier(.2,1.3,.4,1) both' }}><Ticker>{summary.name}</Ticker></div>
        <div className="mt-2 text-text-tertiary" style={{ font: `400 12px ${MONO}`, animation: 'fx-in .4s .2s both' }}>{summary.prog} · {date}</div>

        <div className={`grid ${tiles.length > 3 ? 'grid-cols-2' : 'grid-cols-3'} gap-2 mt-[22px]`}>
          {tiles.map(([v, l], i) => (
            <div key={l} className="px-3.5 py-4 rounded-[22px] bg-bg-1" style={cell(i)}>
              <div className="g-tab" style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>{v}</div>
              <div className="mt-1.5 g-label" style={{ letterSpacing: '.12em' }}>{l}</div>
            </div>
          ))}
        </div>

        {summary.prs.length > 0 && (
          <div className="mt-2 p-4 rounded-[22px]" style={{ background: 'var(--color-pr-soft)', animation: 'fx-in .4s .5s both' }}>
            <div style={{ font: `600 10px ${MONO}`, letterSpacing: '.16em', color: 'var(--g-pr-ink)' }}>PERSONAL RECORDS</div>
            {summary.prs.map((p) => (
              <div key={p.name} className="flex justify-between mt-2 gap-3">
                <Ticker style={{ fontSize: 16, fontWeight: 800 }}>{p.name}</Ticker>
                <span className="flex-shrink-0" style={{ font: `500 14px ${MONO}` }}>{fmtW(p.w)} kg × {p.r}</span>
              </div>
            ))}
          </div>
        )}

        <CardioSession rows={summary.cardio} />

        {quest && <QuestChest exercises={summary.exercises} questKey={questKey} workoutId={result?.workoutId} />}
        <SessionMuscles exercises={summary.exercises} />
        <Strength rows={summary.strength} />

        <div className="mt-2 p-4 rounded-[22px] bg-bg-1" style={{ animation: 'fx-in .4s .65s both' }}>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full flex items-center justify-center text-accent" style={{ background: 'var(--g-acc-soft)', font: `700 9px ${MONO}` }}>AI</span>
            <span className="g-label" style={{ fontWeight: 600 }}>COACH NOTES</span>
            {notes === null && !notesGaveUp && <span className="ml-auto flex gap-[3px] fx-dots"><span className="w-1 h-1 rounded-full bg-accent" /><span className="w-1 h-1 rounded-full bg-accent" /><span className="w-1 h-1 rounded-full bg-accent" /></span>}
          </div>
          <p className="mt-2.5 text-sm text-text-secondary whitespace-pre-line" style={{ lineHeight: 1.55, textWrap: 'pretty' }}>
            {notes || (notes === '' ? 'No coach notes this time — the analysis didn’t run.' : notesGaveUp ? 'The coach is still writing — the analysis will appear in History.' : 'Coach is writing notes…')}
          </p>
          <button onClick={onProgress} className="mt-3 w-full h-[46px] rounded-[15px] bg-bg-2 text-text-primary font-bold text-[13px] flex justify-between items-center px-4">
            <span>Check what's ready to level up</span><span className="text-success" style={{ fontFamily: MONO }}>→</span>
          </button>
        </div>

        <div className="mt-6 mb-1.5 g-label">EXERCISES</div>
        {summary.ex.map((x, i) => (
          <div key={x.name + i} className="flex items-center gap-3 py-3" style={{ borderTop: '1px solid var(--color-bg-3)', animation: `fx-in .35s ${0.75 + i * 0.05}s both` }}>
            <div className="flex-1 min-w-0">
              <Ticker style={{ fontSize: 15, fontWeight: 700 }}>{x.name}</Ticker>
              <div className="mt-0.5 text-text-tertiary" style={{ font: `400 11px ${MONO}` }}>{x.sets}</div>
            </div>
            <span className="text-text-secondary" style={{ font: `500 13px ${MONO}` }}>{x.best}</span>
          </div>
        ))}
        <button onClick={finish} disabled={!saved} className="mt-6 w-full h-[58px] rounded-[20px] bg-accent font-extrabold text-[17px] disabled:opacity-60" style={{ color: 'var(--color-on-accent)', animation: 'fx-in .4s 1s both' }}>{result || failed ? 'Done' : saved ? 'Close · still saving' : 'Saving…'}</button>
      </div>
    </Window>
  );
}

// Every cardio block's own numbers — the timer, plus whatever the photo of the
// machine or watch gave back. Without this the summary has nothing to say about
// a 25-minute row but "cardio".
const CARDIO_FIELDS = [
  ['activeCalories', 'Active cal'],
  ['totalCalories', 'Total cal'],
  ['avgHeartRate', 'Avg HR', ' bpm'],
  ['maxHeartRate', 'Max HR', ' bpm'],
  ['distance', 'Distance'],
  ['avgPace', 'Avg pace'],
];

function CardioSession({ rows }) {
  if (!rows?.length) return null;
  return (
    <div className="mt-2 p-4 rounded-[22px] bg-bg-1" style={{ animation: 'fx-in .4s .52s both' }}>
      <div className="g-label">CARDIO</div>
      {rows.map((c, i) => {
        const fields = CARDIO_FIELDS.map(([k, l, sfx]) => [l, c.stats?.[k], sfx]).filter(([, v]) => v != null && v !== '');
        const time = c.secs ? mmss(c.secs) : c.stats?.duration || '';
        return (
          <div key={c.name + i} className={i ? 'mt-3.5 pt-3.5' : 'mt-3'} style={i ? { borderTop: '1px solid var(--color-bg-3)' } : undefined}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-bold min-w-0 truncate">{c.name}</span>
              {time && <span className="flex-shrink-0 text-text-tertiary" style={{ font: `500 13px ${MONO}` }}>{time}</span>}
            </div>
            {fields.length > 0 ? (
              <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
                {fields.map(([l, v, sfx]) => (
                  <div key={l} className="min-w-0">
                    <div className="g-label" style={{ fontSize: 9 }}>{l}</div>
                    <div className="mt-0.5 text-[15px] font-bold truncate">{v}{sfx || ''}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-text-tertiary" style={{ font: `400 11px ${MONO}`, lineHeight: 1.5 }}>Timer only — no photo of the display was read.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// What this session hit, on the body map (library-matched exercises only).
// 6 sets in one session reads as full colour.
function SessionMuscles({ exercises }) {
  const { settings } = useWorkout();
  const cat = useCatalog();
  if (!cat || !exercises) return null;
  const { sets, unmatched } = sessionMuscles(exercises, settings?.exerciseLinks, cat);
  const top = Object.entries(sets).sort((a, b) => b[1] - a[1]);
  if (!top.length && !unmatched.length) return null;
  return (
    <div className="mt-2 p-4 rounded-[22px] bg-bg-1" style={{ animation: 'fx-in .4s .55s both' }}>
      <div className="g-label">MUSCLES WORKED</div>
      {top.length > 0 && (
        <>
          <div className="mt-3"><BodyMap heat={sets} full={6} height={220} /></div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {top.map(([r, v]) => (
              <span key={r} className="px-2.5 h-7 inline-flex items-center gap-1.5 rounded-[10px] bg-bg-2 text-[12px] font-semibold">
                {REGION_LABEL[r]}<span className="text-text-tertiary" style={{ font: `400 11px ${MONO}` }}>{+v.toFixed(1)}</span>
              </span>
            ))}
          </div>
        </>
      )}
      {unmatched.length > 0 && (
        <p className="mt-3 text-text-tertiary" style={{ font: `400 11px ${MONO}`, lineHeight: 1.5 }}>
          Not on the map: {unmatched.join(', ')}. Match {unmatched.length > 1 ? 'them' : 'it'} in Settings → Exercise library.
        </p>
      )}
    </div>
  );
}

// Estimated 1RM per lift, against the last session that had one.
function Strength({ rows }) {
  if (!rows?.length) return null;
  return (
    <div className="mt-2 p-4 rounded-[22px] bg-bg-1" style={{ animation: 'fx-in .4s .6s both' }}>
      <div className="g-label">ESTIMATED 1RM</div>
      {rows.map((x) => {
        const d = x.prev === null ? null : Math.round((x.now - x.prev) * 2) / 2;
        return (
          <div key={x.name} className="flex items-baseline justify-between gap-3 mt-2.5">
            <span className="text-[15px] font-bold min-w-0 truncate">{x.name}</span>
            <span className="flex items-baseline gap-2 flex-shrink-0" style={{ font: `500 13px ${MONO}` }}>
              {x.prev !== null && <span className="text-text-tertiary">{fmtW(x.prev)} →</span>}
              <span>{fmtW(x.now)} kg</span>
              <span className="w-[52px] text-right" style={{ color: d > 0 ? 'var(--color-success)' : d < 0 ? 'var(--color-error)' : 'var(--color-text-tertiary)' }}>
                {d === null ? 'new' : d > 0 ? `+${fmtW(d)}` : d < 0 ? `−${fmtW(-d)}` : '='}
              </span>
            </span>
          </div>
        );
      })}
      <p className="mt-3 text-text-tertiary" style={{ font: `400 10px ${MONO}`, lineHeight: 1.5 }}>From your best set of 1–12 reps. Not shown for bodyweight or assisted lifts.</p>
    </div>
  );
}

// Quest Mode's loot, first thing after the last monster falls: bank the XP and
// roll the chest in one keyed step (clearQuest), so it can't award twice, then
// play it out — trophy → reel → reveal — while the save runs behind it.
function QuestLoot({ exercises, questKey, saved, onDone, onClose }) {
  const { prof, updProf } = useQuest();
  const [start] = useState(() => ({ prof, session: questSession(exercises, xpMult(prof, prof.lvl)), at: Date.now() }));
  const [cardOpen, setCardOpen] = useState(false);
  const [skipped, setSkipped] = useState(false); // tap anywhere: straight to the reveal
  const [, tick] = useState(0);
  // Bank the quest's XP + pack and roll the chest (one keyed step).
  useEffect(() => { updProf((p) => clearQuest(p, questKey, start.session)).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The weekly boss pays its own pack when its last fight is won; say so if that fight was this workout.
  const bossWon = prof.bossBeat === weekKey() && prof.boss?.fights?.at(-1)?.key === questKey;
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 100); return () => clearInterval(id); }, []);

  const t = skipped ? 9 : (Date.now() - start.at) / 1000;
  const loot = prof.lastChest === questKey ? prof.lastLoot : null;
  const after = addXp(start.prof.lvl, start.prof.xp, start.session.xp);
  const up = after.lvl > start.prof.lvl;
  const [landed, setLanded] = useState(false);
  const reelT = t - 0.6, shown = landed && loot;
  const k = Math.min(1, t / 1.0);
  const xpNow = Math.round(start.session.xp * (1 - Math.pow(1 - k, 3)));

  return (<>
    <Window title="QUEST CLEAR" locked={!saved} onBack={onDone} onClose={onClose} {...WIN} navColor="#999" panelStyle={{ background: '#050505', boxShadow: '0 24px 80px rgba(0,0,0,.7), inset 0 0 0 1px #222' }}>
    <div onClick={() => setSkipped(true)} className="flex flex-col items-center justify-center text-center px-6 pb-6" style={{ minHeight: FILL }}>
      <div style={{ font: `500 11px ${MONO}`, letterSpacing: '.16em', color: '#ff2222' }}>QUEST CLEAR</div>
      <div className="mt-2" style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>+{xpNow.toLocaleString()} XP</div>
      <div className="mt-2 text-text-secondary" style={{ font: `400 12px ${MONO}` }}>
        {up ? `LV ${start.prof.lvl} → LV ${after.lvl} · ${lvTitle(after.lvl)}` : `LV ${after.lvl} · ${after.xp} / 1000`} · {start.session.crits} crit{start.session.crits === 1 ? '' : 's'} · +{1 + (start.session.packs || 0)} card pack{start.session.packs ? 's' : ''}
      </div>
      {bossWon && (
        <div className="mt-3 px-3 py-1.5 rounded-[10px]" style={{ font: `600 11px ${MONO}`, letterSpacing: '.14em', color: '#050505', background: 'var(--color-success)' }}>
          WEEKLY BOSS DEFEATED · {prof.boss?.name} · CLAIM YOUR LOOT ON THE HOME SCREEN
        </div>
      )}
      <div className="mt-8 flex flex-col items-center gap-3" style={{ minHeight: 230 }}>
        {reelT < 0 && (
          <div style={{ fontSize: 13, lineHeight: 1.15, whiteSpace: 'pre', color: '#fbbf24', fontFamily: MONO, animation: 'fx-pop .5s cubic-bezier(.2,1.4,.4,1) both' }}>{TROPHY}</div>
        )}
        {reelT >= 0 && (
          <div style={{ font: `500 10px ${MONO}`, letterSpacing: '.16em', color: '#999', opacity: landed ? 0 : 1, transition: 'opacity .3s' }}>
            {loot ? 'OPENING CHEST' : 'UNLOCKING CHEST…'} · LUCK +{Math.round(luckOf(start.session.crits) * 100)}%
          </div>
        )}
        {reelT >= 0 && loot && <ChestReel loot={loot} seed={questKey} skip={skipped} onLand={() => setLanded(true)} />}
        {shown && (
          <div className="flex flex-col items-center gap-2" style={{ animation: 'fx-pop .5s .25s cubic-bezier(.2,1.4,.4,1) both' }}>
            <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1, color: loot.color, textWrap: 'balance' }}>{loot.label}</div>
            <div className="text-text-secondary" style={{ font: `400 11px ${MONO}` }}>{loot.sub} · saved to your hero card</div>
          </div>
        )}
      </div>
      <div className="w-full max-w-sm flex gap-2 mt-6" style={{ opacity: shown ? 1 : 0, transition: 'opacity .3s', pointerEvents: shown ? 'auto' : 'none' }}>
        <button onClick={() => setCardOpen(true)} className="flex-1 h-[56px] rounded-[18px] bg-bg-2 font-bold text-sm">Hero card</button>
        <button onClick={onDone} className="flex-[2] h-[56px] rounded-[18px] font-extrabold text-[15px]" style={{ background: '#ff2222', color: '#fff' }}>Continue</button>
      </div>
      <div className="mt-3 text-text-tertiary" style={{ font: `400 10px ${MONO}`, opacity: shown ? 0 : 1 }}>Tap to skip
      </div>
    </div>
    </Window>
    {cardOpen && <QuestHeroCard open onClose={() => setCardOpen(false)} />}
  </>);
}

// The quest's line on the summary: what it banked and what the chest dropped.
function QuestChest({ exercises, questKey, workoutId }) {
  const { prof } = useQuest();
  const [session] = useState(() => questSession(exercises, xpMult(prof, prof.lvl)));
  const [cardOpen, setCardOpen] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const loot = prof.lastChest === questKey ? prof.lastLoot : null;
  // The chronicle: written by the local AI from the saved workout + these facts.
  const [tale, setTale] = useState(null); // null = writing, '' = unavailable
  useEffect(() => {
    if (!workoutId) return;
    const events = exercises.flatMap((e) => (e.sets || []).filter((x) => x.qe?.st === 'accepted' && x.qe.ok).map((x) => `${EVENTS[x.qe.k]?.title.toLowerCase()} on ${e.name}`));
    const facts = { crits: session.crits, xp: session.xp, level: prof.lvl, loot: loot?.label, events: events.join('; ') || null,
      boss: prof.bossBeat === weekKey() ? `defeated the weekly boss ${prof.boss?.name}` : null };
    api.questChronicle(workoutId, facts, aiOn()).then((r) => setTale(r.chronicle || '')).catch(() => setTale(''));
  }, [workoutId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="mt-2 p-4 rounded-[22px] bg-bg-1" style={{ animation: 'fx-in .4s .45s both' }}>
        <div className="flex justify-between items-baseline">
          <span style={{ font: `500 11px ${MONO}`, letterSpacing: '.16em', color: '#ff2222' }}>QUEST CLEAR · LV {prof.lvl}</span>
          <span className="text-text-tertiary" style={{ font: `400 11px ${MONO}` }}>{session.beaten}/{session.total} defeated</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 mt-3">
          {[[`+${session.xp.toLocaleString()}`, 'XP'], [String(session.crits), 'CRITS'], ['+1', 'CARD PACK']].map(([v, l]) => (
            <div key={l} className="rounded-[14px] bg-bg-2 p-3 text-center">
              <div style={{ font: `500 9px ${MONO}`, letterSpacing: '.14em' }} className="text-text-tertiary">{l}</div>
              <div className="mt-1" style={{ font: `500 18px ${MONO}` }}>{v}</div>
            </div>
          ))}
        </div>
        {prof.packs > 0 && <div className="mt-3"><PackPanel packs={prof.packs} onOpen={() => setPackOpen(true)} /></div>}
        {loot && (
          <div className="mt-3 flex items-center gap-3 p-3.5 rounded-[18px] bg-bg-2" style={{ boxShadow: `inset 0 0 0 1.5px ${loot.color}` }}>
            <div className="flex-1 min-w-0">
              <div className="g-label">LOOT</div>
              <div className="mt-1" style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.03em', color: loot.color }}>{loot.label}</div>
              <div className="mt-0.5 text-text-secondary" style={{ font: `400 10px ${MONO}` }}>{loot.tier} · {loot.sub}</div>
            </div>
            <button onClick={() => setCardOpen(true)} className="flex-shrink-0 h-12 px-4 rounded-[14px] bg-bg-3 font-extrabold text-sm">Hero card</button>
          </div>
        )}
        {workoutId && tale !== '' && (
          <div className="mt-3 p-3.5 rounded-[18px] bg-bg-2">
            <div className="g-label">QUEST CHRONICLE</div>
            <p className="mt-2 text-sm text-text-secondary" style={{ lineHeight: 1.6, textWrap: 'pretty', fontStyle: tale ? 'normal' : 'italic' }}>
              {tale || 'The bard is writing…'}
            </p>
          </div>
        )}
      </div>
      {cardOpen && <QuestHeroCard open onClose={() => setCardOpen(false)} />}
      {packOpen && <QuestVault autoOpen onClose={() => setPackOpen(false)} />}
    </>
  );
}
