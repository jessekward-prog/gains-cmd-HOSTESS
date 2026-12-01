import { useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { overlayVariants, modalVariants } from '../lib/variants';
import useBackHandler from '../hooks/useBackHandler';
import { useHaptics } from '../hooks/useHaptics';

const MONO = 'var(--font-mono)';
const NAV_BTN = 'win-btn w-11 h-11 flex-shrink-0 flex items-center justify-center active:scale-90 transition-transform';

/** The ‹ back and ✕ close pair every popup carries. ‹ steps back one level, ✕ leaves entirely. */
export function WindowNav({ title, onBack, onClose, locked = false, color = 'var(--color-text-secondary)' }) {
  const haptics = useHaptics();
  const tap = (fn) => () => { haptics.tap(); fn(); };
  const hide = locked ? { visibility: 'hidden' } : null; // keeps the row's height, so nothing jumps when they appear
  return (
    <div className="flex items-center gap-3 flex-shrink-0" style={{ color }}>
      <button type="button" onClick={tap(onBack || onClose)} aria-label="Back" disabled={locked} className={NAV_BTN} style={{ font: `400 30px ${MONO}`, lineHeight: 1, paddingBottom: 3, ...hide }}>‹</button>
      <span className="flex-1 min-w-0 truncate text-center" style={{ font: `500 10px ${MONO}`, letterSpacing: '.16em' }}>{title}</span>
      <button type="button" onClick={tap(onClose)} aria-label="Close" disabled={locked} className={NAV_BTN} style={{ font: `400 20px ${MONO}`, ...hide }}>✕</button>
    </div>
  );
}

// Open windows, oldest first. Only the newest is shown: opening a window from
// inside another swaps the panel's contents rather than stacking a second
// panel and backdrop on top. The ones underneath stay mounted (state and
// scroll kept) and reappear when it closes.
let stack = [];
const subs = new Set();
const setStack = (next) => { stack = next; subs.forEach((f) => f()); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

/**
 * A popup window over whatever screen is underneath, instead of a page that
 * replaces it. Portalled to <body>: App's shell can carry a CSS filter, which
 * turns position:fixed into "fixed to that ancestor".
 *
 * `onBack` (Android back, the ‹ button, a tap outside) steps back one level
 * and defaults to `onClose`; ✕ closes it. `locked` hides both buttons and
 * ignores back and outside taps, for a window that must not be left yet.
 */
export function Window({ title, onBack, onClose, locked = false, z = 200, width = 380, panelStyle, bodyClass = '', navColor, children }) {
  const back = () => { if (!locked) (onBack || onClose)(); };
  useBackHandler(true, back);
  const id = useId();
  const [swapped] = useState(() => stack.length > 0); // opened from another window: no entrance pop
  useLayoutEffect(() => { setStack([...stack, id]); return () => setStack(stack.filter((x) => x !== id)); }, [id]);
  const top = useSyncExternalStore(subscribe, () => stack.length === 0 || stack[stack.length - 1] === id);
  return createPortal(
    <div className={`fixed inset-0 flex items-center justify-center g-root ${swapped ? '' : 'fx-fade'}`} onClick={back} aria-hidden={!top}
      style={{ zIndex: z, visibility: top ? 'visible' : 'hidden', background: 'rgba(0,0,0,.62)', padding: 'calc(12px + env(safe-area-inset-top, 0px)) 12px calc(12px + env(safe-area-inset-bottom, 0px))' }}>
      <div onClick={(e) => e.stopPropagation()} className={`relative w-full flex flex-col overflow-hidden ${swapped ? 'fx-swap' : 'fx-win'}`}
        style={{ maxWidth: width, maxHeight: '100%', borderRadius: 28, background: 'var(--color-bg-1)', boxShadow: '0 24px 80px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.06)', ...panelStyle }}>
        <div className="px-3 pt-3 pb-1 flex-shrink-0"><WindowNav title={title} onBack={onBack} onClose={onClose} locked={locked} color={navColor} /></div>
        <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain ${bodyClass}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  // Close on Android back gesture / browser back while open.
  useBackHandler(open, onClose);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          variants={overlayVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={onClose}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

          {/* Modal */}
          <motion.div
            variants={modalVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full ${maxWidth} max-h-[90vh] bg-bg-1 border border-border-strong rounded-2xl overflow-hidden flex flex-col`}
          >
            {/* Header */}
            {title && (
              <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  aria-label="Back"
                  className="win-btn w-11 h-11 flex-shrink-0 flex items-center justify-center text-text-secondary hover:text-text-primary text-2xl -ml-1"
                >
                  ‹
                </motion.button>
                <h2 className="flex-1 min-w-0 truncate font-display font-semibold text-lg text-text-primary">{title}</h2>
                <motion.button
                  aria-label="Close"
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  className="win-btn w-11 h-11 flex-shrink-0 flex items-center justify-center text-text-secondary hover:text-text-primary text-xl"
                >
                  ✕
                </motion.button>
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
