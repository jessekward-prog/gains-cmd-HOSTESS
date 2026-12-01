import { useWorkout } from '../context/WorkoutContext';
import { useToast } from '../context/ToastContext';
import { buildExport } from '../lib/export';
import { localDate } from '../lib/history';
import { textPdf, exportBlocks } from '../lib/pdf';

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
  const name = `gains-log-${localDate()}.pdf`;
  // The file is a PDF (opens anywhere, every AI app reads it); Copy stays plain text for pasting.
  const pdf = () => textPdf(exportBlocks(text()), { title: 'Gains training log' });

  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); showToast('Copied. Paste it into any AI chat and ask away.', 'success'); }
    catch { showToast('Could not copy. Try Save instead.', 'error'); }
  };
  const save = async () => {
    const bytes = pdf();
    // Gains Rust: the WebView can't share or download a file; the app does it (ShareBridge.kt).
    if (window.AndroidShare?.fileBase64) {
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      window.AndroidShare.fileBase64(name, btoa(bin), 'application/pdf');
      return;
    }
    const file = new File([bytes], name, { type: 'application/pdf' });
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
        Your whole log as a PDF, with notes so the AI reads it right. Paste or share it into ChatGPT, Claude or Gemini and ask anything.
      </p>
      <div className="mt-3 flex gap-2">
        <button onClick={copy} className="flex-1 h-11 rounded-[14px] bg-bg-2 font-bold text-sm active:scale-[.98]">Copy</button>
        <button onClick={save} className="flex-1 h-11 rounded-[14px] bg-accent font-bold text-sm active:scale-[.98]" style={{ color: 'var(--color-on-accent)' }}>Share / save file</button>
      </div>
    </div>
  );
}
