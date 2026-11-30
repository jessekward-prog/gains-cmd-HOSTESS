import { useState, useRef, useCallback, useEffect } from 'react';
import { aiOn } from '../lib/ai';
import { motion, AnimatePresence } from 'framer-motion';
import * as api from '../lib/api';
import { useWorkout } from '../context/WorkoutContext';

export default function ExerciseNotes({ exerciseName, exerciseTarget, onClose }) {
  const [notes, setNotes] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recoveryOffer, setRecoveryOffer] = useState(null); // a note that mentions pain or injury, offered as a recovery note
  const { setRecoveryNote } = useWorkout();
  const chatRef = useRef(null);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [notes]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userNote = { role: 'user', content: text };
    const updated = [...notes, userNote];
    setNotes(updated);
    setInput('');
    setLoading(true);

    // Saved as written; no AI reply. The server's keyword rule spots pain or injury.
    // Settings → AI features on: the model replies too, as before.
    try {
      const data = aiOn() ? await api.exerciseNotes(exerciseName, exerciseTarget, text, updated.slice(-10)) : await api.saveExerciseNote(exerciseName, exerciseTarget, text);
      if (data.success && data.response) setNotes((prev) => [...prev, { role: 'app', content: data.response }]);
      if (data.success) {
        if (data.isRecoveryFlagged) {
          // The AI reply (AI features on) already asks this; otherwise the app does.
          if (!data.response) setNotes((prev) => [...prev, { role: 'app', content: 'That sounds like it could affect your next session. Keep it as a recovery note? It shows on this exercise next time.' }]);
          setRecoveryOffer(text);
        } else setRecoveryOffer(null);
      }
    } catch {
      setNotes((prev) => [...prev, { role: 'app', content: "Couldn't save that note. Check your connection and try again." }]);
    }
    setLoading(false);
  }, [input, notes, loading, exerciseName, exerciseTarget]);

  const answerRecovery = useCallback(async (save) => {
    const note = recoveryOffer;
    setRecoveryOffer(null);
    if (!save) return;
    try {
      await api.setRecoveryStatus(exerciseName, 'active', note);
      setRecoveryNote(exerciseName, note);
      setNotes((prev) => [...prev, { role: 'app', content: 'Saved. It will show on this exercise next session.' }]);
    } catch {
      setNotes((prev) => [...prev, { role: 'app', content: "Couldn't save the recovery note. Try again." }]);
    }
  }, [recoveryOffer, exerciseName, setRecoveryNote]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="border-t border-border pt-2 mt-2">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-mono text-text-tertiary uppercase tracking-wider">Notes</span>
          <button onClick={onClose} className="text-[10px] text-text-muted hover:text-text-secondary">✕ Close</button>
        </div>

        {/* Messages */}
        <div ref={chatRef} className="max-h-40 overflow-y-auto mb-2 flex flex-col gap-1.5">
          {notes.length === 0 && (
            <div className="text-[10px] text-text-muted py-2 text-center">Jot how it felt, a cue that helped, a seat setting. Mention pain and you can keep it as a recovery note.</div>
          )}
          {notes.map((note, i) => (
            <div key={i} className={`px-2.5 py-1.5 rounded-lg text-xs leading-relaxed ${
              note.role === 'user'
                ? 'bg-bg-4 text-text-primary self-end ml-6'
                : 'bg-success-muted text-text-primary self-start mr-6'
            }`}>
              {note.role === 'user' && <span className="font-bold text-[9px] mr-1">✓</span>}
              {note.content}
            </div>
          ))}
        </div>

        {recoveryOffer && (
          <div className="flex gap-1.5 mb-2">
            <button onClick={() => answerRecovery(true)} className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-warning-muted border border-warning/40 text-warning">
              Save recovery note
            </button>
            <button onClick={() => answerRecovery(false)} className="px-3 py-1.5 rounded-lg text-xs border border-border text-text-tertiary">
              No thanks
            </button>
          </div>
        )}

        {/* Input */}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add a note…"
            className="flex-1 bg-bg-0 border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-accent/40"
          />
          <button onClick={handleSend} disabled={loading || !input.trim()}
            className="px-3 py-1.5 bg-accent text-white text-xs rounded-lg disabled:opacity-40">
            Save
          </button>
        </div>
      </div>
    </motion.div>
  );
}
