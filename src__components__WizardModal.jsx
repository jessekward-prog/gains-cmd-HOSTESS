import { useState, useCallback } from 'react';
import { aiOn } from '../lib/ai';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkout } from '../context/WorkoutContext';
import { useToast } from '../context/ToastContext';
import { pageVariants } from '../lib/variants';
import Button from '../components/Button';
import Modal from '../components/Modal';
import useBackHandler from '../hooks/useBackHandler';
import ThinkingDots from './ThinkingDots';
import * as api from '../lib/api';
import { buildProgram } from '../lib/progbuild';
import { restLabel } from '../lib/focus';

const STEPS = ['Name', 'Schedule', 'Equipment', 'Details', 'Preview'];

export default function WizardModal({ open, onClose }) {
  const { reloadPrograms, reloadSettings, settings } = useWorkout();
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [generating, setGenerating] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [split, setSplit] = useState('push-pull-legs');
  const [days, setDays] = useState('3');
  const [duration, setDuration] = useState('60');
  const [equipment, setEquipment] = useState({ barbell: true, dumbbells: true, machines: true, cables: true, bodyweight: true });
  const [goal, setGoal] = useState('hypertrophy');
  const [repRange, setRepRange] = useState('hypertrophy');
  const [experience, setExperience] = useState('intermediate');
  // New fields from AI Gains legacy
  const [trainingPref, setTrainingPref] = useState('mixed');
  const [intensity, setIntensity] = useState('moderate');
  const [cardio, setCardio] = useState('none');
  const [setsPerExercise, setSetsPerExercise] = useState('4');
  const [restTime, setRestTime] = useState('medium');
  const [avoidExercises, setAvoidExercises] = useState('');
  const [preferredExercises, setPreferredExercises] = useState('');

  // Chat state
  const [seed, setSeed] = useState(0); // Shuffle: other picks from the same pools

  // The program is built by rules from the answers (lib/progbuild.js), no AI.
  const answers = { name, split, days, duration, equipment, repRange, experience, trainingPref, intensity, cardio, setsPerExercise, restTime, avoidExercises, preferredExercises };
  const preview = step === 4 ? buildProgram(answers, seed) : null;

  const handleGenerate = useCallback(async () => {
    if (!name.trim()) return showToast('Enter a program name', 'error');
    setGenerating(true);
    try {
      const program = buildProgram(answers, seed);
      await api.createProgram(program.name, program.workouts);
      // Link the new names to their library entries (muscle map, animations); yours win where set.
      const mine = settings?.exerciseLinks || {};
      const links = Object.fromEntries(Object.entries(program.links).filter(([k]) => !(k in mine)));
      if (Object.keys(links).length) { await api.saveExerciseLinks({ ...mine, ...links }).catch(() => {}); await reloadSettings?.(); }
      await reloadPrograms();
      showToast('Program created!', 'success');
      handleClose();
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    }
    setGenerating(false);
  }, [answers, seed, settings, reloadPrograms, reloadSettings, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Settings → AI features: the old AI builder, from the same answers.
  const handleGenerateAI = useCallback(async () => {
    setGenerating(true);
    try {
      const eq = Object.entries(equipment).filter(([, v]) => v).map(([k]) => k).join(', ');
      const desc = `Program: ${name}\nSplit: ${split}\nFrequency: ${days} days/week\nDuration: ${duration} min/session\nEquipment: ${eq}\nGoal: ${goal}\nRep Range: ${repRange}\nExperience: ${experience}\nTraining Preference: ${trainingPref}\nIntensity: ${intensity}\nCardio: ${cardio}\nSets per Exercise: ${setsPerExercise}\nRest Time: ${restTime}`
        + (avoidExercises.trim() ? `\nExercises to Avoid: ${avoidExercises}` : '') + (preferredExercises.trim() ? `\nPreferred Exercises: ${preferredExercises}` : '');
      const r = await fetch('/api/generate-program', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ name, description: desc }) });
      const data = await r.json();
      if (!data.success || !data.program) throw new Error(data.error || 'The AI did not return a program');
      await api.createProgram(data.program.name, data.program.workouts);
      await reloadPrograms();
      showToast('Program created by AI', 'success');
      handleClose();
    } catch (e) { showToast('AI: ' + e.message, 'error'); }
    setGenerating(false);
  }, [name, split, days, duration, equipment, goal, repRange, experience, trainingPref, intensity, cardio, setsPerExercise, restTime, avoidExercises, preferredExercises, reloadPrograms, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClose = useCallback(() => {
    setStep(0);
    setName('');
    setSeed(0);
    setAvoidExercises('');
    setPreferredExercises('');
    onClose();
  }, [onClose]);

  // Back gesture: if not on step 0, step back through wizard steps.
  // Returning false lets Modal's own back handler close the whole modal
  // (which happens when step === 0).
  useBackHandler(open, useCallback(() => {
    if (step > 0) {
      setStep((s) => s - 1);
      return true;
    }
    return false;
  }, [step]));

  const toggleEquipment = (key) => setEquipment((prev) => ({ ...prev, [key]: !prev[key] }));

  const Select = ({ label, value, onChange, children }) => (
    <div>
      <label className="text-xs font-mono text-text-tertiary mb-1 block">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-bg-0 border border-border rounded-xl px-4 py-3 text-sm text-text-primary outline-none">{children}</select>
    </div>
  );

  return (
    <Modal open={open} onClose={handleClose} title={`Create Program — Step ${step + 1} of ${STEPS.length}`} maxWidth="max-w-xl">
      <div className="p-4">
        <AnimatePresence>
          {generating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-4"
            >
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-accent/10 border border-accent/20">
                <ThinkingDots className="text-accent" />
                <span className="text-xs font-mono text-accent">Saving your program…</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Progress indicator */}
        <div className="flex gap-1 mb-6">
          {STEPS.map((s, i) => (
            <div key={s} className={`flex-1 h-1 rounded-full transition-colors ${i <= step ? 'bg-accent' : 'bg-bg-4'}`} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Name */}
          {step === 0 && (
            <motion.div key="s1" variants={pageVariants} initial="initial" animate="animate" exit="exit">
              <h3 className="font-display font-semibold text-lg text-text-primary mb-4">Program Name</h3>
              <input type="text" placeholder="e.g. Push Pull Legs, Upper Lower..." value={name} onChange={(e) => setName(e.target.value)}
                className="w-full bg-bg-0 border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent/50" autoFocus />
            </motion.div>
          )}

          {/* Step 2: Schedule */}
          {step === 1 && (
            <motion.div key="s2" variants={pageVariants} initial="initial" animate="animate" exit="exit" className="flex flex-col gap-4">
              <Select label="Training Split" value={split} onChange={setSplit}>
                <option value="push-pull-legs">Push / Pull / Legs</option>
                <option value="upper-lower">Upper / Lower</option>
                <option value="full-body">Full Body</option>
                <option value="bro-split">Bro Split (1 muscle/day)</option>
                <option value="custom">Custom</option>
              </Select>
              <Select label="Days Per Week" value={days} onChange={setDays}>
                {[2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d} days</option>)}
              </Select>
              <Select label="Session Duration" value={duration} onChange={setDuration}>
                {[30, 45, 60, 75, 90].map((d) => <option key={d} value={d}>{d} minutes</option>)}
              </Select>
            </motion.div>
          )}

          {/* Step 3: Equipment */}
          {step === 2 && (
            <motion.div key="s3" variants={pageVariants} initial="initial" animate="animate" exit="exit">
              <h3 className="font-display font-semibold text-lg text-text-primary mb-4">Available Equipment</h3>
              <div className="flex flex-col gap-2">
                {[['barbell', 'Barbells'], ['dumbbells', 'Dumbbells'], ['machines', 'Machines'], ['cables', 'Cables'], ['bodyweight', 'Bodyweight']].map(([key, label]) => (
                  <motion.button key={key} whileTap={{ scale: 0.97 }} onClick={() => toggleEquipment(key)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${
                      equipment[key] ? 'border-accent/40 bg-accent-muted text-text-primary' : 'border-border bg-bg-2 text-text-tertiary'
                    }`}>
                    <span className={`w-5 h-5 rounded flex items-center justify-center text-xs ${equipment[key] ? 'bg-accent text-white' : 'bg-bg-4'}`}>
                      {equipment[key] ? '✓' : ''}
                    </span>
                    <span className="text-sm">{label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Step 4: Details (expanded with all legacy fields) */}
          {step === 3 && (
            <motion.div key="s4" variants={pageVariants} initial="initial" animate="animate" exit="exit" className="flex flex-col gap-3 max-h-[55vh] overflow-y-auto pr-1">
              <Select label="Primary Goal" value={goal} onChange={(v) => { setGoal(v); setRepRange({ strength: 'strength', hypertrophy: 'hypertrophy', endurance: 'endurance', athletic: 'mixed' }[v] || repRange); }}>
                <option value="hypertrophy">Muscle Growth (Hypertrophy)</option>
                <option value="strength">Strength</option>
                <option value="endurance">Muscular Endurance</option>
                <option value="athletic">Athletic Performance</option>
              </Select>
              <Select label="Rep Range" value={repRange} onChange={setRepRange}>
                <option value="strength">Low (3-5) — Strength</option>
                <option value="hypertrophy">Medium (8-12) — Hypertrophy</option>
                <option value="endurance">High (15+) — Endurance</option>
                <option value="mixed">Mixed</option>
              </Select>
              <Select label="Experience Level" value={experience} onChange={setExperience}>
                <option value="beginner">Beginner (0-1 year)</option>
                <option value="intermediate">Intermediate (1-3 years)</option>
                <option value="advanced">Advanced (3+ years)</option>
              </Select>
              <Select label="Training Preference" value={trainingPref} onChange={setTrainingPref}>
                <option value="compound">Compound Focused</option>
                <option value="isolation">Isolation Focused</option>
                <option value="mixed">Mixed</option>
              </Select>
              <Select label="Intensity" value={intensity} onChange={setIntensity}>
                <option value="low">Low — Easy sessions</option>
                <option value="moderate">Moderate — Standard</option>
                <option value="high">High — Intense</option>
              </Select>
              <Select label="Cardio" value={cardio} onChange={setCardio}>
                <option value="none">None</option>
                <option value="light">Light (5-10 min warmup)</option>
                <option value="moderate">Moderate (15-20 min)</option>
                <option value="heavy">Heavy (30+ min)</option>
              </Select>
              <Select label="Sets Per Exercise" value={setsPerExercise} onChange={setSetsPerExercise}>
                <option value="3">3 sets</option>
                <option value="4">4 sets</option>
                <option value="5">5 sets</option>
              </Select>
              <Select label="Rest Time Between Sets" value={restTime} onChange={setRestTime}>
                <option value="short">Short (60-90s)</option>
                <option value="medium">Medium (2-3min)</option>
                <option value="long">Long (3-5min)</option>
                <option value="variable">Variable</option>
              </Select>
              <div>
                <label className="text-xs font-mono text-text-tertiary mb-1 block">Exercises to Avoid</label>
                <input type="text" value={avoidExercises} onChange={(e) => setAvoidExercises(e.target.value)} placeholder="e.g. Deadlift, Behind-the-neck press"
                  className="w-full bg-bg-0 border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none" />
              </div>
              <div>
                <label className="text-xs font-mono text-text-tertiary mb-1 block">Preferred Exercises</label>
                <input type="text" value={preferredExercises} onChange={(e) => setPreferredExercises(e.target.value)} placeholder="e.g. Incline bench, RDL"
                  className="w-full bg-bg-0 border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none" />
              </div>

            </motion.div>
          )}

          {/* Step 5: Preview */}
          {step === 4 && preview && (
            <motion.div key="s5" variants={pageVariants} initial="initial" animate="animate" exit="exit" className="flex flex-col gap-3 max-h-[55vh] overflow-y-auto pr-1">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-lg text-text-primary">{preview.name}</h3>
                <button type="button" onClick={() => setSeed((n) => n + 1)} className="px-3 h-9 rounded-xl bg-bg-2 text-sm font-semibold">↻ Shuffle</button>
              </div>
              <p className="text-xs font-mono text-text-tertiary -mt-1">Built from your answers. Shuffle for other picks; you can edit everything after it's created.</p>
              {aiOn() && (
                <button type="button" onClick={handleGenerateAI} disabled={generating} className="h-10 rounded-xl bg-bg-2 text-sm font-semibold disabled:opacity-50">Let AI build it instead</button>
              )}
              {preview.workouts.map((w) => (
                <div key={w.name} className="rounded-xl bg-bg-2 p-3">
                  <div className="font-semibold text-sm mb-1.5">{w.name}</div>
                  {w.exercises.map((e) => (
                    <div key={e.name} className="flex justify-between gap-3 text-xs font-mono py-0.5">
                      <span className="text-text-primary truncate">{e.name}</span>
                      <span className="text-text-tertiary flex-shrink-0">{e.type === 'cardio' ? `${Math.round(e.targetDurationSec / 60)} min` : `${e.sets} × ${e.repRange} · ${restLabel(e.restSeconds)}`}</span>
                    </div>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex gap-2 mt-6">
          {step > 0 && <Button variant="ghost" onClick={() => setStep((s) => s - 1)} className="flex-1">Back</Button>}
          {step < 4 && (
            <Button variant="primary" onClick={() => { if (step === 0 && !name.trim()) return showToast('Enter a name', 'error'); setStep((s) => s + 1); }}
              className={step > 0 ? 'flex-[2]' : 'flex-1'}>Next</Button>
          )}
          {step === 4 && (
            <Button variant="primary" onClick={handleGenerate} disabled={generating} className="flex-[2]">
              {generating ? <span className="flex items-center justify-center gap-2">Saving <ThinkingDots /></span> : 'Create Program'}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
