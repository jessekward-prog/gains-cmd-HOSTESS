import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Window } from './Modal';
import { Reel, buildReel } from './ChestReel';
import QuestVault from './QuestVault';
import { RARITY as R0 } from '../lib/quest';
const RARITY = R0.map(([n, c], i) => [n, ['#999999', '#2563d9', '#8b4fd8', '#d98a06'][i]]);

const MONO = "'DM Mono', var(--font-mono), monospace";
const DISPLAY = "'Manrope', var(--font-display), sans-serif";
const ACC = 'var(--color-accent-ink, var(--color-accent))';
const ON_ACC = 'var(--color-on-accent-ink, var(--color-on-accent))';
const WEEKS = 8, MAX_SPINS = 3; // spins per week, so extra workouts help without being a grind

// Placeholder season. Real data will come from the server.
const SEASON = { name: 'THE PLAGUE', endsAt: Date.UTC(2027, 1, 1) };
const ART = ['wm61', 'wm27', 'wm64', 'wm46', 'wm36', 'wm70', 'wm56', 'wm36'];
const artOf = (w) => `/quest/pass/${ART[w - 1]}.png`;
const NAMES = ['Plague Doctor', 'Dance of Death', 'Triumph of Death', 'Danse Macabre', 'The Physician', 'Petrarch’s Death', 'The Denouncer', 'The Last Dance'];
const VERS = [['C', 'COMMON', '#4a4a4a'], ['R', 'RARE', '#2563d9'], ['E', 'EPIC', '#8b4fd8'], ['L', 'LEGENDARY', '#d98a06']];
const WHEEL = [['R', 70, '#2563d9'], ['E', 25, '#8b4fd8'], ['L', 5, '#d98a06']]; // odds, %
const RAINBOW = (t) => `conic-gradient(from ${t * 9}deg, #ff5ea8, #d98a06, #6dff3a, #2563d9, #8b4fd8, #ff5ea8)`;
const top = (own) => ['L', 'E', 'R', 'C'].find((r) => own[r]) || null;
const colorOf = (r, t) => (r === 'L' ? RAINBOW(t) : (VERS.find((v) => v[0] === r) || [0, 0, '#2a2a2a'])[2]);

// Demo state until the workout hook exists: weeks 1-2 done, week 3 in progress.
const DEMO_CARD = 1; // placeholder until each week's card maps to a vault card
const DEMO_WEEK = 3, DEMO_WORKOUTS = 3;
const START = { 1: { C: 1, R: 1 }, 2: { C: 1 } };

// 16-bit bubbling liquid: a tiny canvas scaled up with hard pixels (2 px per dot),
// with a shaded colour ramp, dithered band edges and highlighted bubbles.
const CW = 173, CH = 32, LW = CW * 2, LH = CH * 2; // bubbles and dither are chunky (2 px cells); the water's top edge is drawn at full resolution
const RAMP = ['#000000', '#8dffab', '#39ff6a', '#2ad456', '#1fb84a', '#168a38', '#0f6b2b', '#0b5022', '#083d19'];
const mix = (a, b, m) => { const h = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * m).toString(16).padStart(2, '0')).join(''); };
function Liquid({ cw = CW, ch = CH, h = 64, op = 0.5, base = 8, rmin = 2, rvar = 3 }) {
  const ref = useRef(null);
  const LW = cw * 2, LH = ch * 2, CW = cw, CH = ch;
  useEffect(() => {
    const g = ref.current.getContext('2d');
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let t = 0, bubbles = [], ripples = [], drops = [];
    const surf = (x) => {
      let y = base + Math.sin(x * 0.11 + t) * 1.8 + Math.sin(x * 0.045 - t * 0.7) * 1.5;
      for (const r of ripples) { // a pop leaves a ring spreading out along the surface, fading as it goes
        const dx = Math.abs(x - r.x);
        if (dx < r.age * 3.2 + 4) y += 1.7 * Math.cos(dx * 0.55 - r.age * 2.4) * Math.exp(-r.age * 0.4) * Math.exp(-dx / 12);
      }
      return y;
    };
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    const pxc = (x, y, c) => { g.fillStyle = c; g.fillRect(x * 2, y * 2, 2, 2); };
    const draw = () => {
      g.clearRect(0, 0, LW, LH);
      for (let x = 0; x < LW; x++) {
        const ys = Math.round(surf(x / 2) * 2);
        for (let y = Math.floor(ys); y < LH; y++) {
          const k = (y + 0.5 - ys) / 5.2; // depth in ramp steps, fractional so the top edge is anti-aliased
          if (k < -0.2) continue;
          if (k < 0.7) { px(x, y, RAMP[0]); continue; }
          if (k < 1.3) { px(x, y, mix(RAMP[0], RAMP[1], Math.round((k - 0.7) / 0.6 * 2) / 2)); continue; }
          const i = Math.floor(k), up = k - i > 0.5 && ((x >> 1) + (y >> 1)) % 2 === 0;
          px(x, y, RAMP[Math.min(RAMP.length - 1, i + (up ? 1 : 0))]);
        }
      }
      if (Math.random() < 0.06) bubbles.push({ x: 4 + Math.random() * (CW - 8), y: CH + 2, v: 0.1 + Math.random() * 0.13, r: rmin + Math.floor(Math.random() * rvar), ph: Math.random() * 6 });
      bubbles = bubbles.filter((b) => {
        b.y -= b.v; b.x += Math.sin(b.y * 0.35 + b.ph) * 0.12;
        if (b.y > surf(b.x) + b.r) return true;
        ripples.push({ x: b.x, age: 0 }); // pop: ring on the surface plus a spray of drops
        for (let i = 0; i < 4 + b.r * 2; i++) drops.push({ x: b.x, y: surf(b.x), vx: (Math.random() - 0.5) * 1.2, vy: -(0.5 + Math.random() * 0.9), life: 14 });
        return false;
      });
      ripples = ripples.filter((r) => (r.age += 0.25) < 16);
      drops = drops.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += 0.09; return --d.life > 0 && d.y < surf(d.x) + 1; });
      for (const d of drops) pxc(Math.round(d.x), Math.round(d.y), d.life > 6 ? '#ffffff' : '#bfffd2');
      for (const b of bubbles) {
        const cx = Math.round(b.x), cy = Math.round(b.y);
        for (let dy = -b.r; dy <= b.r; dy++) for (let dx = -b.r; dx <= b.r; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > b.r + 0.3) continue;
          if (d >= b.r - 0.8) pxc(cx + dx, cy + dy, dx + dy < -b.r * 0.6 ? '#2e2e2e' : '#000000');
          else if ((dx + dy) % 2 === 0) pxc(cx + dx, cy + dy, 'rgba(0,0,0,.3)');
        }
      }
      t += 0.07;
    };
    draw();
    if (still) return undefined;
    const id = setInterval(draw, 100);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={LW} height={LH} aria-hidden="true" className="absolute left-0 right-0 bottom-0 w-full pointer-events-none" style={{ height: h, imageRendering: 'pixelated', opacity: op }} />;
}


function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => { const id = setInterval(() => setT((x) => x + 0.1), 100); return () => clearInterval(id); }, []);
  return t;
}

function WeekCard({ w, own, state, tick, onClaim, onOpen, size = 150 }) {
  const best = top(own), ready = state === 'ready', locked = state === 'locked';
  return (
    <div className="flex-shrink-0 flex flex-col items-center gap-2" data-w={w}>
      <button disabled={!ready && !onOpen} onClick={onOpen || onClaim} className="relative active:scale-95 transition-transform bp-card"
        style={{ width: size, aspectRatio: '5 / 7', padding: 3, borderRadius: 16, background: ready ? ACC : w === WEEKS ? '#39ff6a' : colorOf(best, tick), textAlign: 'left',
          boxShadow: ready ? `0 0 ${10 + Math.sin(tick * 4) * 3}px var(--color-accent-glow, var(--color-accent))` : w === WEEKS ? '0 0 14px rgba(57,255,106,.45)' : best === 'L' ? '0 0 26px rgba(251,191,36,.4)' : 'none' }}>
        <div className="relative w-full h-full overflow-hidden bp-card-in" style={{ borderRadius: 13, background: '#050505' }}>
          <img src={artOf(w)} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover"
            style={{ imageRendering: 'pixelated', filter: best ? 'none' : ready ? 'grayscale(1) brightness(.7)' : 'grayscale(1) brightness(.35)' }} />
          <div className="absolute inset-x-0 top-0 flex justify-between p-2" style={{ background: 'linear-gradient(#000b, transparent)' }}>
            <span style={{ font: `700 12px ${MONO}`, color: '#fff' }}>WEEK {w}{w === WEEKS && <span style={{ font: `700 8px ${MONO}`, letterSpacing: '.1em', color: '#39ff6a', marginLeft: 5 }}>+ BORDER</span>}</span>
            {best && <span style={{ font: `500 8px ${MONO}`, letterSpacing: '.12em', color: '#fff', alignSelf: 'center' }}>{VERS.find((v) => v[0] === best)[1]}</span>}
          </div>
          {w === WEEKS && <Liquid cw={Math.round(size / 4)} ch={Math.round(size * 0.058)} h="16.7%" op={0.9} base={2} rmin={1} rvar={2} />}
          <div className="absolute inset-x-0 bottom-0 p-2 text-center" style={{ background: 'linear-gradient(transparent, #000e)' }}>
            {ready ? <span style={{ font: `800 12px ${MONO}`, letterSpacing: '.08em', background: ACC, color: ON_ACC, padding: '4px 10px', borderRadius: 7 }}>CLAIM</span>
              : locked ? <span style={{ font: `500 15px ${MONO}` }}>🔒</span>
              : <span style={{ fontSize: 12, fontWeight: 800, color: '#fff' }}>{NAMES[w - 1]}</span>}
          </div>
        </div>
      </button>
      <div className="flex gap-1.5">
        {VERS.slice(1).map(([r, n, c]) => (
          <span key={r} title={n} style={{ width: 22, height: 6, borderRadius: 3, background: own[r] ? colorOf(r, tick) : '#2a2a2a' }} />
        ))}
      </div>
    </div>
  );
}

function CardViewer({ w, own, state, tick, onClaim, onClose }) {
  const ready = state === 'ready';
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 fx-fade" style={{ background: 'rgba(0,0,0,.9)', borderRadius: 28 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <WeekCard w={w} own={own} state={state} tick={tick} onClaim={onClaim} size={290} />
      </div>
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        {VERS.map(([r, n, c]) => (
          <span key={r} style={{ padding: '5px 9px', borderRadius: 8, font: `700 9px ${MONO}`, letterSpacing: '.08em', background: own[r] ? colorOf(r, tick) : '#1c1c1c', color: own[r] ? '#000' : '#666' }}>{n.toUpperCase()}</span>
        ))}
      </div>
      <button onClick={(e) => { e.stopPropagation(); onClose(); }} style={{ height: 48, padding: '0 32px', borderRadius: 16, background: 'var(--color-bg-2)', color: 'var(--color-text-primary)', fontWeight: 700, fontSize: 14 }}>{ready ? 'Close' : 'Done'}</button>
    </div>
  );
}

function Finale({ done, tick, size = 150 }) {
  return (
    <div className="flex-shrink-0 flex flex-col items-center gap-2">
      <div style={{ width: size, aspectRatio: '5 / 7', padding: 3, borderRadius: 16, background: RAINBOW(tick), boxShadow: done ? '0 0 30px rgba(251,191,36,.5)' : 'none', opacity: done ? 1 : .85 }}>
        <div className="w-full h-full flex flex-col items-center justify-center text-center gap-2 px-3" style={{ borderRadius: 13, background: 'radial-gradient(circle at 50% 35%, #2a2208, #050505 70%)' }}>
          <span style={{ fontSize: 34 }}>{done ? '👑' : '🔒'}</span>
          <span style={{ fontFamily: DISPLAY, fontSize: 15, fontWeight: 800, color: '#d98a06', lineHeight: 1.1 }}>PICK ANY<br />LEGENDARY</span>
          <span style={{ font: `500 8px ${MONO}`, letterSpacing: '.12em', color: '#bbb' }}>+ FINALE REWARD</span>
        </div>
      </div>
      <span style={{ font: `500 9px ${MONO}`, letterSpacing: '.14em', color: '#d98a06' }}>COMPLETE ALL {WEEKS}</span>
    </div>
  );
}

// The same slot-machine reel the chests use (ChestReel), over this week's card in each rarity.
const RI = { R: 1, E: 2, L: 3 };
const tileOf = (r) => ({ r, col: RARITY[r][1], name: RARITY[r][0] });
const PX = "'Press Start 2P', 'DM Mono', monospace";
function CardTile({ t, won }) {
  return (
    <div className="relative flex-shrink-0 overflow-hidden" style={{ width: 150, height: 210, borderRadius: 14, background: '#0b0b0b', boxShadow: '0 6px 0 #000a', opacity: won || t.r ? 1 : .8 }}>
      <img src={artOf(DEMO_WEEK)} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ objectFit: 'cover', imageRendering: 'pixelated', filter: t.r ? 'none' : 'grayscale(1) brightness(.6)' }} />
      <div className="absolute inset-0" style={{ borderRadius: 14, boxShadow: `inset 0 0 0 4px ${t.col}` }} />
    </div>
  );
}
const pxBtn = (bg, fg) => ({ height: 56, padding: '0 28px', borderRadius: 16, background: bg, boxShadow: '0 5px 0 #000a', color: fg, font: `400 14px ${PX}` });
function Wheel({ onDone, onClose, onEdit, tick }) {
  const [pick, setPick] = useState(null), [landed, setLanded] = useState(false), [skip, setSkip] = useState(false);
  const seed = useRef(`bp${Date.now()}`).current;
  const tiles = useMemo(() => (pick ? buildReel(seed, tileOf(RI[pick]), tileOf) : null), [pick, seed]);
  const spin = () => {
    let x = Math.random() * 100, p = WHEEL[0][0];
    for (const w of WHEEL) { if (x < w[1]) { p = w[0]; break; } x -= w[1]; }
    setPick(p);
  };
  return (
    <div className="bp-reel absolute inset-0 z-10 flex flex-col items-center justify-center fx-fade" style={{ gap: 34, background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,.94) 0 3px, rgba(0,0,0,.86) 3px 4px)', borderRadius: 28 }} onClick={() => tiles && !landed && setSkip(true)}>
      <style>{"@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');.bp-reel span{position:relative!important;top:-24px!important;font-family:'Press Start 2P','DM Mono',monospace!important;font-size:10px!important;letter-spacing:.04em!important;box-shadow:none!important;color:#fff!important}"}</style>
      <div style={{ font: `400 11px ${PX}`, color: ACC, textShadow: '2px 2px 0 #000' }}>{landed ? '' : 'SPIN FOR A BETTER CARD'}</div>
      {tiles ? <Reel centered w={150} h={210} tiles={tiles} seed={seed} skip={skip} render={(t, w) => <CardTile t={t} won={w} />} onLand={() => { setLanded(true); onDone(pick); }} />
        : <div className="flex flex-col items-center gap-3" style={{ font: `400 9px ${PX}`, color: '#ddd' }}>{WHEEL.map(([r, p, c]) => <div key={r}><span style={{ color: c }}>■</span> {VERS.find((v) => v[0] === r)[1].toUpperCase()} {p}%</div>)}</div>}
      {landed ? (
        <button onClick={onEdit} style={pxBtn(RARITY[RI[pick]][1], RI[pick] === 3 ? '#000' : '#fff')}>EDIT CARD</button>
      ) : !tiles && (
        <button onClick={spin} style={pxBtn(ACC, ON_ACC)}>SPIN</button>
      )}
    </div>
  );
}

function Arrow({ state }) {
  const on = state !== 'locked', go = state === 'ready';
  return (
    <div aria-hidden="true" className="relative flex-shrink-0 self-start" style={{ width: 46, height: 0, top: 105 }}>
      <svg width="20" height="35" viewBox="0 0 6 10.5" shapeRendering="crispEdges" style={{ position: 'absolute', left: 13, top: -17.5, overflow: 'visible', animation: go ? 'bpBeckon 1s steps(1) infinite' : 'none', filter: go ? `drop-shadow(0 0 5px ${ACC}) drop-shadow(0 2px 0 #000)` : 'drop-shadow(0 2px 0 #000)' }}>
        <path d="M0 0h2v1h-2zM1 1h2v1h-2zM2 2h2v1h-2zM3 3h2v1h-2zM4 4h2v1h-2zM3 5h2v1h-2zM2 6h2v1h-2zM1 7h2v1h-2zM0 8h2v1h-2z" fill={on ? ACC : '#444'} />
      </svg>
    </div>
  );
}

export default function QuestBattlePass({ onClose }) {
  const tick = useClock();
  const [premium, setPremium] = useState(false);
  const [own, setOwn] = useState(() => START);
  const [used, setUsed] = useState(0);
  const [wheel, setWheel] = useState(false);
  const [edit, setEdit] = useState(false);
  const [view, setView] = useState(0);
  const trackRef = useRef(null);
  const daysLeft = Math.max(0, Math.ceil((SEASON.endsAt - Date.now()) / 864e5));

  const weekState = (w) => (own[w]?.C ? 'claimed' : w === DEMO_WEEK ? 'ready' : w > DEMO_WEEK ? 'locked' : 'missed');
  const claimed = Object.keys(own).filter((w) => own[w].C).length;
  const cur = own[DEMO_WEEK];
  const spinsLeft = cur?.C ? Math.max(0, Math.min(MAX_SPINS, DEMO_WORKOUTS - 1) - used) : 0;

  const award = (r) => setOwn((o) => ({ ...o, [DEMO_WEEK]: { ...o[DEMO_WEEK], [r]: 1 } }));
  const claim = (w) => setOwn((o) => ({ ...o, [w]: { ...o[w], C: 1 } }));

  useEffect(() => {
    const el = trackRef.current?.querySelector(`[data-w="${DEMO_WEEK}"]`);
    if (el) trackRef.current.scrollLeft = el.offsetLeft - 60;
  }, []);

  return (
    <Window title="BATTLE PASS (BETA)" onClose={onClose} width={440} bodyClass="pb-4" panelStyle={{ position: 'relative' }}>
      <div className="relative overflow-hidden" style={{ height: 230, margin: '4px 10px 0', borderRadius: 20, background: '#020a04' }}>
        <div className="absolute inset-0" style={{ background: '#39ff6a' }}>
          <img src="/quest/pass/wm61-wide.png" alt="" className="w-full h-full" style={{ objectFit: 'cover', objectPosition: '50% 16%', imageRendering: 'pixelated', mixBlendMode: 'multiply' }} />
        </div>
        <style>{'@keyframes bpBeckon{0%{transform:translateX(0)}50%{transform:translateX(4px)}}@keyframes gqRoll{from{transform:translateY(-30px)}to{transform:translateY(260px)}}'}</style>
  <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
    <div className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(to bottom, rgba(0,0,0,.38) 0 3px, transparent 3px 5px)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 44, background: 'rgba(141,255,171,.12)', animation: 'gqRoll 7s steps(36) infinite' }} />
  </div>
    <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #020a04 6%, #020a0499 40%, transparent 70%)' }} />
    <Liquid />
        <div className="absolute left-4 right-4" style={{ bottom: 58 }}>
          <div className="relative" style={{ width: 'fit-content' }}>
          <div className="relative" style={{ font: `700 10px ${MONO}`, letterSpacing: '.22em', color: '#8dffab', textShadow: '0 0 2px #000, 0 0 2px #000, 0 0 2px #000, 0 0 3px #000, 0 0 3px #000, 0 0 3px #000, 0 0 4px #000, 0 0 4px #000, 0 0 4px #000, 0 0 6px #000, 0 0 6px #000, 0 0 6px #000, 0 0 8px #000, 0 0 8px #000, 0 0 8px #000, 0 0 11px #000, 0 0 11px #000, 0 0 11px #000, 0 0 15px #000, 0 0 15px #000, 0 0 15px #000, 0 0 20px #000, 0 0 20px #000, 0 0 20px #000, 0 0 26px #000, 0 0 26px #000, 0 0 26px #000, 0 0 34px #000, 0 0 34px #000, 0 0 34px #000, 0 1px 1px #000, 0 -1px 1px #000, 1px 0 1px #000, -1px 0 1px #000' }}>SEASON 1 · {daysLeft} DAYS LEFT</div>
          <div className="relative" style={{ fontFamily: DISPLAY, fontSize: 32, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: .95, color: '#fff', marginTop: 4, textShadow: '0 0 2px #000, 0 0 4px #000, 0 0 7px #000, 0 0 11px #000, 0 0 16px #000, 0 0 22px #000, 0 0 30px #000' }}>THE<br />PLAGUE</div>
          <div className="relative" style={{ marginTop: 6, lineHeight: 1 }}><span style={{ fontFamily: DISPLAY, fontSize: 30, fontWeight: 800, color: '#39ff6a', textShadow: '0 0 2px #000, 0 0 4px #000, 0 0 7px #000, 0 0 11px #000, 0 0 16px #000, 0 0 22px #000, 0 0 30px #000' }}>{claimed}</span><span style={{ font: `500 10px ${MONO}`, color: '#ccc', marginLeft: 3, textShadow: '0 0 2px #000, 0 0 4px #000, 0 0 7px #000, 0 0 11px #000, 0 0 16px #000, 0 0 22px #000, 0 0 30px #000' }}>/{WEEKS} CARDS</span></div>
          </div>
          <div className="relative flex gap-1" style={{ marginTop: 8 }}>
            {Array.from({ length: WEEKS }, (_, i) => <div key={i} className="flex-1 relative" style={{ height: 4, borderRadius: 2, boxShadow: '0 0 4px 1px #000a', background: own[i + 1]?.C ? '#39ff6a' : i + 1 === DEMO_WEEK ? '#4a6a52' : '#1c2a20' }} />)}
          </div>
        </div>
      </div>

      {/* this week */}
      <div className="mx-3.5 bp-panel" style={{ marginTop: 12, padding: 12, borderRadius: 18, background: 'var(--color-bg-2)' }}>
        <div className="flex items-center justify-between">
          <span className="bp-label" style={{ font: `700 10px ${MONO}`, letterSpacing: '.16em', color: ACC }}>THIS WEEK · {DEMO_WORKOUTS} WORKOUTS</span>
          <span style={{ font: `500 10px ${MONO}`, color: 'var(--color-text-secondary)' }}>{spinsLeft} spin{spinsLeft === 1 ? '' : 's'}</span>
        </div>
        <div className="flex items-center gap-1.5" style={{ marginTop: 8 }}>
          {Array.from({ length: 1 + MAX_SPINS }, (_, i) => (
            <span key={i} className="flex-1 flex items-center justify-center bp-slot" style={{ height: 30, borderRadius: 9, font: `700 11px ${MONO}`,
              background: i < DEMO_WORKOUTS ? (i === 0 ? ACC : 'var(--color-bg-0)') : 'transparent',
              color: i === 0 && i < DEMO_WORKOUTS ? ON_ACC : 'var(--color-text-secondary)',
              boxShadow: i < DEMO_WORKOUTS ? (i === 0 ? 'none' : `inset 0 0 0 1.5px ${ACC}`) : 'inset 0 0 0 1px var(--color-border)' }}>
              {i === 0 ? 'CARD' : i < DEMO_WORKOUTS ? 'SPIN' : '·'}
            </span>
          ))}
        </div>
        <div className="bp-note" style={{ marginTop: 6, font: `400 9px ${MONO}`, color: 'var(--color-text-tertiary)' }}>1st workout = the week's card. Each extra = a spin (max {MAX_SPINS}) for a rare, epic or legendary version.</div>
      </div>

      <div ref={trackRef} className="flex items-start overflow-x-auto" style={{ marginTop: 2, padding: '14px 16px 16px', scrollbarWidth: 'none' }}>
        {Array.from({ length: WEEKS }, (_, i) => i + 1).map((w) => (
          <Fragment key={w}>
            <WeekCard w={w} own={own[w] || {}} state={weekState(w)} tick={tick} onOpen={() => setView(w)} />
            <Arrow state={w + 1 === DEMO_WEEK && !own[DEMO_WEEK]?.C ? 'ready' : w + 1 > DEMO_WEEK ? 'locked' : 'done'} />
          </Fragment>
        ))}
        <Finale done={claimed === WEEKS} tick={tick} />
      </div>

      <div className="flex flex-col gap-2 px-3.5" style={{ marginTop: 14 }}>
        <button disabled={!spinsLeft} onClick={() => setWheel(true)} className="active:scale-[.98] transition-transform bp-cta"
          style={{ height: 58, borderRadius: 18, fontWeight: 800, fontSize: 16, background: spinsLeft ? ACC : 'var(--color-bg-2)', color: spinsLeft ? ON_ACC : 'var(--color-text-tertiary)' }}>
          {!cur?.C ? 'Claim this week’s card first' : spinsLeft ? `Spin the wheel (${spinsLeft})` : 'No spins left. Work out to earn more'}
        </button>
        <button disabled={premium} onClick={() => setPremium(true)} className={`active:scale-[.98] transition-transform ${premium ? '' : 'bp-crt'}`}
          style={premium
            ? { height: 52, borderRadius: 16, fontWeight: 800, fontSize: 15, background: '#2f8f46', color: '#fff' }
            : { height: 52, borderRadius: 16, fontWeight: 800, fontSize: 15, background: '#1a0c00', border: '2px solid #ff8a1f', color: '#ffa02e', textShadow: '0 0 8px rgba(255,138,31,.7)', letterSpacing: '.04em' }}>
          <style>{".bp-crt{position:relative;overflow:hidden}.bp-crt:before{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.35) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.3) 0 1px,transparent 1px 3px)}.bp-crt:after{content:'';position:absolute;top:0;bottom:0;width:110px;left:-120px;pointer-events:none;background:linear-gradient(90deg,transparent 0,rgba(255,160,46,.2) 20%,rgba(255,160,46,.4) 40%,rgba(255,180,70,.6) 50%,rgba(255,160,46,.4) 60%,rgba(255,160,46,.2) 80%,transparent 100%);animation:bpCrt 7s linear infinite}@keyframes bpCrt{to{left:100%}}"}</style>
          <span style={{ position: 'relative', zIndex: 1 }}>{premium ? '✓ Battle pass active' : 'Buy battle pass'}</span>
        </button>
      </div>
      <div className="text-center" style={{ marginTop: 10, font: `400 10px ${MONO}`, color: 'var(--color-text-tertiary)' }}>Preview: demo progress, nothing is saved yet.</div>

      {view > 0 && <CardViewer w={view} own={own[view] || {}} state={weekState(view)} tick={tick} onClaim={() => claim(view)} onClose={() => setView(0)} />}
      {wheel && <Wheel tick={tick} onDone={(r) => { award(r); setUsed((u) => u + 1); }} onClose={() => setWheel(false)} onEdit={() => { setWheel(false); setEdit(true); }} />}
      {edit && <QuestVault forgeId={DEMO_CARD} onClose={() => setEdit(false)} />}
    </Window>
  );
}
