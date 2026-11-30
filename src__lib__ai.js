// Settings → AI features. Off by default: every feature works by code. On, the
// AI-model versions come back alongside (Coach's Ask AI tab, AI coach notes and
// quest lines, the AI program builder, describe-it Remix, AI note replies, AI
// library matching and an AI fallback for cardio photos). Synced per account
// by AppearanceSync.
const KEY = 'gains-beta-ai';
export const aiOn = () => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } };
export const setAi = (on) => { try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* private mode */ } };
