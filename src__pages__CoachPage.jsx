import { useState, useRef, useCallback, useEffect } from 'react';
import ExerciseInfo from '../components/ExerciseInfo';
import { takeShare } from '../lib/share';
import { motion, AnimatePresence } from 'framer-motion';
import { marked } from 'marked';
import { pageVariants } from '../lib/variants';
import * as api from '../lib/api';
import ConfirmDialog from '../components/ConfirmDialog';
import ExportForAI from '../components/ExportForAI';
import { useWorkout } from '../context/WorkoutContext';
import { useAuth } from '../context/AuthContext';
import useCatalog from '../hooks/useCatalog';
import useQuest from '../hooks/useQuest';
import { aggressionOf } from '../lib/levelup';
import { TOPICS, CARDS, cardById } from '../lib/coachkb';
import { PERSONAL, answerPersonal, topExercises } from '../lib/coachq';
import { aiOn } from '../lib/ai';

marked.use({ gfm: true, breaks: true });
const MONO = 'var(--font-mono)';
// Kept per account: answers quote your own log, so another account on this device mustn't see them.
const logKey = (uid) => `gains-coach-log:${uid || 'anon'}`;
const LOG_MAX = 40;
const readLog = (uid) => { try { localStorage.removeItem('gains-coach-log'); return JSON.parse(localStorage.getItem(logKey(uid)) || '[]'); } catch { return []; } };

function renderText(text) {
  const safe = String(text || '').replace(/</g, '&lt;');
  let html = marked.parse(safe);
  html = html.replace(/<a href="(?:javascript|data|vbscript):[^"]*"/gi, '<a href="#"');
  html = html.replace(/<a href=/g, '<a target="_blank" rel="noopener noreferrer" href=');
  return html;
}

const personalById = Object.fromEntries(PERSONAL.map((p) => [p.id, p]));
const Chip = ({ children, onClick, strong }) => (
  <button type="button" onClick={onClick}
    className="px-3.5 py-2.5 rounded-[14px] text-left text-[13px] font-semibold active:scale-[.97] transition-transform"
    style={{ background: strong ? 'var(--g-acc-soft)' : 'var(--color-bg-2)', color: strong ? 'var(--color-accent)' : 'var(--color-text-primary)' }}>
    {children}
  </button>
);

/**
 * The Coach: fixed questions, fixed or counted answers, no AI. "You" answers
 * from your own log (lib/coachq.js); the other topics are hand-written cards
 * (lib/coachkb.js). The conversation is kept on this device.
 */
export default function CoachPage() {
  useEffect(() => { takeShare(); }, []); // a shared text used to land in the chat box, which is gone
  const { workoutHistory, programs, settings } = useWorkout();
  const cat = useCatalog();
  const { prof } = useQuest();
  const { user } = useAuth();
  const [log, setLog] = useState(() => readLog(user?.id));
  const [topic, setTopic] = useState('you');
  const [askEx, setAskEx] = useState(null); // a personal question waiting for its exercise
  const [old, setOld] = useState([]); // the earlier AI chat, read-only
  const [oldOpen, setOldOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [info, setInfo] = useState(null); // exercise name whose page is open
  const recs = useRef(undefined); // the progression engine's answer, fetched once per visit
  const ai = aiOn(); // Settings → AI features: adds the Ask AI tab
  const tabs = ai ? [...TOPICS, ['ai', 'Ask AI']] : TOPICS;
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(false);
  const askAi = async () => {
    const q = text.trim();
    if (!q || thinking) return;
    setText(''); setThinking(true);
    const msgs = [...log.filter((m) => m.ai).slice(-6).flatMap((m) => [{ role: 'user', content: m.q }, { role: 'assistant', content: m.a }]), { role: 'user', content: q }];
    try {
      const d = await api.sendChat(msgs);
      setLog((l) => [...l, { q, a: d.success ? d.response : 'The AI did not answer. Check the server\'s AI is set up, or turn AI features off in Settings.', ai: true, at: Date.now() }].slice(-LOG_MAX));
    } catch {
      setLog((l) => [...l, { q, a: 'Could not reach the AI.', ai: true, at: Date.now() }].slice(-LOG_MAX));
    }
    setThinking(false);
  };
  const endRef = useRef(null);

  useEffect(() => { api.getChatHistory().then((d) => d.success && setOld(d.messages || [])).catch(() => {}); }, []);
  useEffect(() => { try { localStorage.setItem(logKey(user?.id), JSON.stringify(log.slice(-LOG_MAX))); } catch { /* private mode */ } }, [log]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [log.length]);

  const push = (q, a, see = []) => setLog((l) => [...l, { q, a, see, at: Date.now() }].slice(-LOG_MAX));

  const askPersonal = useCallback(async (p, exercise = null) => {
    setAskEx(null);
    if (p.id === 'howto') { setInfo(exercise); return; } // opens the exercise page, not an answer
    const q = exercise ? `${p.q.replace(/…$/, '')} ${exercise}?` : p.q;
    if ((p.id === 'levelUp' || p.id === 'close') && recs.current === undefined) {
      try { const r = await api.generateRecommendations(aggressionOf(settings)); recs.current = r.success ? r : null; }
      catch { recs.current = null; }
    }
    push(q, answerPersonal(p.id, {
      history: workoutHistory, programs, cat, links: settings?.exerciseLinks || {}, prof, recs: recs.current, exercise,
    }));
  }, [workoutHistory, programs, cat, settings, prof]);

  const ask = (item) => {
    if (personalById[item.id]) {
      const p = personalById[item.id];
      if (p.ex) { setAskEx(p); return; }
      askPersonal(p);
    } else {
      const c = cardById[item.id];
      push(c.q, c.a, c.see);
    }
  };

  const clear = useCallback(async () => {
    setLog([]);
    if (old.length) { try { await api.clearChatHistory(); setOld([]); } catch { /* keep it */ } }
    setShowClearConfirm(false);
  }, [old.length]);

  // The Form tab opens with your own exercises' pages.
  const items = topic === 'you' ? PERSONAL : topic === 'form' ? [personalById.howto, ...CARDS.filter((c) => c.topic === topic)] : CARDS.filter((c) => c.topic === topic);
  const exercises = askEx ? topExercises(workoutHistory) : [];

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" className="g-root flex flex-col h-full">
      <div className="px-5 pt-2.5 pb-2 flex-shrink-0 flex items-end justify-between">
        <div>
          <h1 className="mt-3 mb-0.5 g-h1">Coach</h1>
          <p className="text-[13px] text-text-secondary">Pick a question. Answers come from your log and the coach's notes.</p>
        </div>
        {(log.length > 0 || old.length > 0) && (
          <button onClick={() => setShowClearConfirm(true)} className="text-text-tertiary hover:text-error p-2 transition-colors" style={{ font: `500 11px ${MONO}` }}>Clear</button>
        )}
      </div>

      {/* Conversation */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-1 pb-3 overscroll-contain">
        <ExportForAI className="mb-3" />

        {old.length > 0 && (
          <div className="mb-3">
            <button onClick={() => setOldOpen((o) => !o)} className="w-full flex items-center gap-2 px-1 py-2 text-left text-text-tertiary" style={{ font: `500 11px ${MONO}`, letterSpacing: '.08em' }}>
              <span className="inline-block transition-transform" style={{ transform: oldOpen ? 'rotate(90deg)' : 'none' }}>›</span>
              AI CHATS SAVED ON YOUR ACCOUNT ({old.length})
            </button>
            {oldOpen && old.map((m, i) => (
              <div key={i} className={`mb-2 flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] px-4 py-3 text-sm coach-prose ${m.role === 'user' ? 'bg-bg-2' : 'bg-bg-1'}`} style={{ lineHeight: 1.5, borderRadius: 18, opacity: 0.75 }}
                  dangerouslySetInnerHTML={{ __html: renderText(m.content) }} />
              </div>
            ))}
          </div>
        )}

        {log.length === 0 && (
          <div className="px-4 py-6 text-center text-text-tertiary" style={{ font: `400 12px/1.6 ${MONO}` }}>
            Tap a question below. <b>You</b> answers from your own workouts; the other tabs cover training, form, recovery, food and how the app works.
          </div>
        )}

        <AnimatePresence initial={false}>
          {log.map((m) => (
            <motion.div key={m.at} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.18 } }}>
              <div className="mb-2 flex justify-end">
                <div className="max-w-[82%] px-4 py-3 text-sm bg-accent" style={{ lineHeight: 1.5, borderRadius: '20px 20px 6px 20px', color: 'var(--color-on-accent)' }}>{m.q}</div>
              </div>
              <div className="mb-2 flex justify-start">
                <div className="max-w-[88%] px-4 py-3 text-sm bg-bg-1 text-text-primary coach-prose" style={{ lineHeight: 1.5, borderRadius: '20px 20px 20px 6px' }}
                  dangerouslySetInnerHTML={{ __html: (m.ai ? '<div style="font:500 9px var(--font-mono);letter-spacing:.14em;opacity:.6;margin-bottom:4px">AI</div>' : '') + renderText(m.a) }} />
              </div>
              {m.see?.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {m.see.map((id) => personalById[id] && (
                    <Chip key={id} strong onClick={() => ask({ id })}>{personalById[id].q}</Chip>
                  ))}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={endRef} />
      </div>

      {/* Questions */}
      <div className="flex-shrink-0 bg-bg-0 border-t border-border pt-2 pb-2.5" style={{ maxHeight: '40%', display: 'flex', flexDirection: 'column' }}>
        {askEx ? (
          <div className="px-3.5 flex items-center gap-2 pb-2">
            <button type="button" onClick={() => setAskEx(null)} aria-label="Back" className="win-btn w-11 h-11 flex-shrink-0 flex items-center justify-center text-text-secondary" style={{ font: `400 30px ${MONO}`, lineHeight: 1, paddingBottom: 3 }}>‹</button>
            <span className="text-text-secondary text-[13px] font-semibold truncate">{askEx.q}</span>
          </div>
        ) : (
          <div className="flex gap-1.5 overflow-x-auto px-3.5 pb-2 flex-shrink-0" style={{ scrollbarWidth: 'none' }}>
            {tabs.map(([k, label]) => (
              <button key={k} type="button" onClick={() => setTopic(k)} className="flex-shrink-0 h-9 px-3.5 rounded-[12px]"
                style={{ background: topic === k ? 'var(--color-accent)' : 'var(--color-bg-1)', color: topic === k ? 'var(--color-on-accent)' : 'var(--color-text-secondary)', font: `600 12px ${MONO}` }}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 overscroll-contain">
          {topic === 'ai' && !askEx ? (
            <div className="flex gap-2 items-end pb-1">
              <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask the AI anything about your training…"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); askAi(); } }}
                className="flex-1 min-w-0 bg-bg-1 rounded-[16px] px-4 py-3 text-sm text-text-primary placeholder:text-text-tertiary outline-none resize-none" />
              <button type="button" onClick={askAi} disabled={thinking || !text.trim()} className="h-[50px] px-4 rounded-[16px] bg-accent font-bold text-sm disabled:opacity-40" style={{ color: 'var(--color-on-accent)' }}>
                {thinking ? '…' : 'Ask'}
              </button>
            </div>
          ) : (
          <div className="flex flex-wrap gap-1.5">
            {askEx
              ? (exercises.length ? exercises.map((n) => <Chip key={n} onClick={() => askPersonal(askEx, n)}>{n}</Chip>)
                : <span className="text-text-tertiary text-sm px-1 py-2">No exercises logged yet.</span>)
              : items.map((it) => <Chip key={it.id} onClick={() => ask(it)}>{it.q}</Chip>)}
          </div>
          )}
        </div>
      </div>

      <ExerciseInfo open={!!info} onClose={() => setInfo(null)} name={info} />
      <ConfirmDialog
        open={showClearConfirm}
        title="Clear the Coach?"
        message={old.length ? 'This clears your questions on this device and deletes the earlier AI chats. It cannot be undone.' : 'This clears your questions on this device.'}
        onConfirm={clear}
        onCancel={() => setShowClearConfirm(false)}
      />
    </motion.div>
  );
}
