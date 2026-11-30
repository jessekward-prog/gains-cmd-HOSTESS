// Non-2xx responses throw with the server's own error message when it sent one
// ("Invalid email or password"), not just the status code.
async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    credentials: 'include',
    ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `${method} ${url} failed: ${res.status}`);
  }
  return res.json();
}

const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};

// Auth
export const checkAuth = () => api.get('/api/auth/check');

// Programs
export const getPrograms = () => api.get('/api/programs');
export const createProgram = (name, workouts) => api.post('/api/programs', { name, workouts });
export const updateProgram = (id, name, workouts) => api.put(`/api/programs/${id}`, { name, workouts });
export const deleteProgram = (id) => api.del(`/api/programs/${id}`);

// Workouts
export const getWorkoutHistory = () => api.get('/api/workout-history');
export const saveWorkout = (data) => api.post('/api/workout', data);
export const deleteWorkoutHistory = (id) => api.del(`/api/workout-history/${id}`);
export const updateWorkoutHistory = (id, data) => api.put(`/api/workout-history/${id}`, data);
export const analyzeWorkout = (data) => api.post('/api/analyze-workout', data);

// Active Workout
export const getActiveWorkout = () => api.get('/api/active-workout');
export const saveActiveWorkout = (data) => api.post('/api/active-workout', data);
export const clearActiveWorkout = () => api.del('/api/active-workout');

// Settings
export const getSettings = () => api.get('/api/settings');
// Beta keeps its own appearance on the account, so it never overwrites the classic app's.
export const saveAppearance = (appearance) => api.post('/api/appearance-beta', { appearance });
export const login = (email, password) => api.post('/auth/login', { email, password });
export const register = (email, password, username) => api.post('/auth/register', { email, password, username });
export const resetPassword = (email, recoveryPhrase, newPassword) =>
  api.post('/auth/reset-password', { email, recoveryPhrase, newPassword });
export const saveExerciseLinks = (links) => api.post('/api/exercise-links', { links });
export const saveExerciseSetup = (setup) => api.post('/api/exercise-setup', { setup });
export const suggestExerciseLinks = (items) => api.post('/api/exercise-links/suggest', { items });
export const saveQuest = (quest) => api.post('/api/quest', { quest });
export const getQuestArt = () => api.get('/api/quest/art');
export const saveQuestArt = (slot, rec) => api.put(`/api/quest/art/${slot}`, rec);
export const deleteQuestArt = (slot) => api.del(`/api/quest/art/${slot}`);
export const questChronicle = (workoutId, facts, ai = false) => api.post('/api/quest/chronicle', { workoutId, facts, ai });
// Only with Settings → AI features on:
export const questScript = (body) => api.post('/api/quest/script', body);
export const sendChat = (messages) => api.post('/api/chat', { messages });
export const updateAggression = (data) => api.post('/api/aggression', data);

// Chat
export const getChatHistory = () => api.get('/api/chat-history');
export const clearChatHistory = () => api.del('/api/chat-history');

// Exercise Notes
export const exerciseNotes = (exerciseName, exerciseTarget, message, history) =>
  api.post('/api/exercise-notes', { exerciseName, exerciseTarget, message, history });
export const saveExerciseNote = (exerciseName, exerciseTarget, message) =>
  api.post('/api/exercise-notes', { exerciseName, exerciseTarget, message, plain: true });
export const getRecoveryNotes = () => api.get('/api/recovery-notes');
export const setRecoveryStatus = (exerciseName, status, note) =>
  api.post('/api/recovery-status', { exerciseName, status, note });

// Recommendations
export const generateRecommendations = (trainingSettings) =>
  api.post('/api/generate-recommendations', { trainingSettings });

// Wizard
export const wizardInit = (programSummary) => api.post('/api/wizard-init', { programSummary });
export const wizardChat = (messages, programSummary) =>
  api.post('/api/wizard-chat', { messages, programSummary });

// Cardio stats
export const extractCardioStats = (imageData, mediaType) =>
  api.post('/api/extract-cardio-stats', { imageData, mediaType });

// Workout Remix
export const remixWorkout = (workout, instruction, mode) =>
  api.post('/api/remix-workout', { workout, instruction, mode });

// Workout Sharing
export const shareWorkout = (workoutData, workoutName) =>
  api.post('/api/workouts/share', { workoutData, workoutName });
export const previewShare = (code) => api.get(`/api/share/${code}`);
export const importShare = (code) => api.post(`/api/share/${code}/import`, {});

// Alpha rep-tracker traces
export const saveRepTrace = (trace) => api.post('/api/rep-traces', trace);
export const getRepTraces = () => api.get('/api/rep-traces');
