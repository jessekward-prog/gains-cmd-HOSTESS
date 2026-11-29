import { useWorkout } from '../context/WorkoutContext';
import { useToast } from '../context/ToastContext';
import { buildExport } from '../lib/export';
import { localDate } from '../lib/history';

const MONO = 'var(--font-mono)';

/**
 * Hand the whole training log to an outside AI (ChatGPT, Claude, Gemini…) to ask
 * questions about. Share sends the file straight to an app on a phone; Copy is
 * for pasting into a chat box.
 */
export default function ExportForAI({ className = '' }) {
  const { workoutHistory, programs } = useWorkout();
  const { showToast } = useToast();
  const text = () => buildExport({ history: workoutHistory || [], programs: programs || [] });
  const name = `gains-log-${localDate()}.md`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); showToast('Copied. Paste it into any AI chat and ask away.', 'success'); }
    catch { showToast('Could not copy. Try Save instead.', 'error'); }
  };
  const save = async () => {
    const file = new File([text()], name, { type: 'text/markdown' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'My Gains training log' }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className={`bg-bg-1 rounded-[22px] p-4 ${className}`}>
      <div className="g-label">ASK AN OUTSIDE AI</div>
      <p className="mt-1.5 text-text-secondary" style={{ font: `400 12px/1.5 ${MONO}` }}>
        Your whole log as one file, with notes so the AI reads it right. Paste or share it into ChatGPT, Claude or Gemini and ask anything.
      </p>
      <div className="mt-3 flex gap-2">
        <button onClick={copy} className="flex-1 h-11 rounded-[14px] bg-bg-2 font-bold text-sm active:scale-[.98]">Copy</button>
        <button onClick={save} className="flex-1 h-11 rounded-[14px] bg-accent font-bold text-sm active:scale-[.98]" style={{ color: 'var(--color-on-accent)' }}>Share / save file</button>
      </div>
    </div>
  );
}
