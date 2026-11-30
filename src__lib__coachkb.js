// The Coach's knowledge cards: fixed questions with fixed answers, written by
// hand. No model and no network, so the Coach works offline and in every copy
// of the app. `see` lists personal questions (coachq.js) worth offering next.
// General guidance for healthy adults; anything about pain sends you to a professional.

export const TOPICS = [
  ['you', 'You'],
  ['stronger', 'Get stronger'],
  ['form', 'Form'],
  ['design', 'Workouts'],
  ['recovery', 'Recovery'],
  ['food', 'Food'],
  ['app', 'The app'],
];

const C = (topic, id, q, a, see) => ({ topic, id, q, a: a.trim(), see: see || [] });

export const CARDS = [
  // ── Get stronger ─────────────────────────────────────────────────
  C('stronger', 'overload', 'What is progressive overload?', `
Doing a little more over time: more weight, more reps at the same weight, or more sets. Your body adapts to what you ask of it, so the ask has to slowly grow.

The order that works for most people: add reps until you reach the top of your rep range on every set, then add weight and drop back to the bottom of the range. Gains does this for you on **Progress**.`, ['levelUp', 'close']),
  C('stronger', 'reps', 'What rep range should I use?', `
- **1–5 reps:** best for maximal strength. Heavy, long rests.
- **6–12 reps:** the sweet spot for building muscle, and still builds strength.
- **12–30 reps:** builds muscle too, as long as sets go close to failure. Easier on joints.

Muscle growth happens across a wide range when the set is hard enough. Pick ranges you can do with good form and enjoy.`),
  C('stronger', 'volume', 'How many sets per muscle each week?', `
About **10–20 hard sets per muscle per week** suits most people. Fewer than 10 still works, especially when you're new. More than 20 is hard to recover from.

Spread them over two or more sessions a week rather than all in one.`, ['mostMuscles', 'muscles']),
  C('stronger', 'failure', 'How close to failure should I go?', `
Most sets should end **1–3 reps short of failure**: you could have done a couple more with good form.

Going to true failure now and then is fine, best on the last set of an exercise and on machines or isolation moves, where form breaking down is safer. Failing on heavy squats or bench without a spotter is not.`),
  C('stronger', 'addweight', 'When should I add weight?', `
When you hit the **top of your rep range on every set** with good form, it's time. Add the smallest jump you can (often 2.5 kg, or 1–2 kg on small lifts) and start again at the bottom of the range.

Gains counts these sessions for you; see **What's ready to level up?**`, ['levelUp', 'close']),
  C('stronger', 'plateau', "I've stopped progressing. What now?", `
Check these in order:

1. **Sleep and food.** Short sleep and too little protein stall progress before anything else does.
2. **Effort.** Are sets actually close to failure?
3. **Consistency.** Missing sessions resets the clock.
4. **Rep range.** Move to a different one for 4–6 weeks.
5. **Deload.** A lighter week often unlocks the next jump.
6. **Swap the exercise** for a close variation.`, ['progress', 'streak']),
  C('stronger', 'deload', 'What is a deload?', `
A planned easy week: same exercises, about **half the sets** or **10–20% less weight**, nothing near failure.

Take one every 4–8 weeks, or when joints ache, sleep suffers, or weights feel heavy for a week or more. You come back fresher, not weaker.`),
  C('stronger', 'frequency', 'How often should I train each muscle?', `
**Twice a week** per muscle is a good default. Once a week works if the sessions are hard; three times can help a lagging muscle.

A typical layout: full body three days a week, or upper/lower four days a week.`, ['muscles', 'streak']),
  C('stronger', 'strengthvssize', 'Strength or size: what is the difference?', `
They overlap a lot. Training for **strength** means heavier weights, lower reps (1–6) and longer rests on the big lifts. Training for **size** means more total hard sets in the 6–15 range across more exercises.

Bigger muscles can lift more, and stronger lifters can use heavier weights for their size work, so each helps the other.`),
  C('stronger', 'warmup', 'How should I warm up?', `
5 minutes of easy movement, then **ramp-up sets** of your first exercise: for example an empty bar for 10, then about 50% for 5, 70% for 3, 85% for 1, then your working sets.

Later exercises for the same muscles need one light set at most. Long static stretching before lifting isn't needed.`),
  C('stronger', 'compound', 'Compound or isolation exercises?', `
**Compound** lifts (squat, bench, rows, deadlifts, presses, pull-ups) train several muscles at once and let you move the most weight. Build the workout around them.

**Isolation** lifts (curls, raises, extensions, leg curls) target one muscle and are good for finishing it off or bringing up a weak spot. Do them after the compounds.`),
  C('stronger', 'tempo', 'How fast should I lift?', `
Lift with control, and **lower over 2–3 seconds**. The lowering half builds muscle, so don't just drop the weight.

You don't need to count every rep. Just never let gravity do the work, and don't bounce out of the bottom.`),

  // ── Form ─────────────────────────────────────────────────────────
  C('form', 'bench', 'Bench press form', `
- Eyes under the bar, feet flat and pushing into the floor.
- Squeeze your shoulder blades together and down, small arch in the upper back.
- Grip a little wider than shoulders, wrists stacked over elbows.
- Lower to the lower chest with elbows about 45–70° from your body.
- Press up and slightly back towards your face.
- Use safety arms or a spotter when going heavy.`),
  C('form', 'squat', 'Squat form', `
- Feet about shoulder-width, toes turned out a little.
- Big breath into your belly and brace before each rep.
- Sit down between your hips, knees tracking over your toes.
- Go as deep as you can while your back stays neutral; thighs at least level with the knees is the usual target.
- Drive up through the whole foot, chest and hips rising together.`),
  C('form', 'deadlift', 'Deadlift form', `
- Bar over the middle of your foot, shins close.
- Hinge down, grip just outside your legs.
- Flat back, chest up, take the slack out of the bar before it moves.
- Push the floor away, keeping the bar against your legs.
- Stand tall at the top; don't lean back.
- Lower the same way, hips back first.`),
  C('form', 'ohp', 'Overhead press form', `
- Grip just outside shoulders, bar resting on the front of your shoulders.
- Squeeze glutes and brace so your lower back doesn't arch.
- Press straight up; move your head back out of the way, then through once the bar passes.
- Finish with the bar over the middle of your foot, arms locked.`),
  C('form', 'row', 'Row form (barbell, dumbbell or cable)', `
- Brace your trunk; keep your back flat and still.
- Pull your **elbows** back towards your hips rather than yanking with your hands.
- Squeeze your shoulder blades together at the top, pause briefly.
- Lower under control until your arms are straight and your back stretches.
- If your torso swings to move the weight, it's too heavy.`),
  C('form', 'pullup', 'Pull-up and lat pulldown form', `
- Start from a full hang (or full stretch on the pulldown).
- Pull your shoulders down first, then drive your elbows to your sides.
- Chest towards the bar, no kicking or swinging.
- Lower all the way under control.

On an **assisted** machine, less assistance means harder. Gains counts it that way.`),
  C('form', 'rdl', 'Romanian deadlift form', `
- Start standing, soft bend in the knees that stays the same.
- Push your hips back, sliding the weight down your legs.
- Go down until you feel a strong hamstring stretch, usually mid-shin, back flat.
- Squeeze glutes to stand back up.
- It's a hip hinge, not a squat: the knees barely move.`),
  C('form', 'legpress', 'Leg press form', `
- Feet about shoulder-width in the middle of the platform.
- Lower until your knees are around 90° or as deep as you can without your lower back peeling off the pad.
- Push through your whole foot.
- Don't lock your knees hard at the top.`),
  C('form', 'hipthrust', 'Hip thrust form', `
- Upper back on a bench, bar (padded) over your hips.
- Feet flat so your shins are vertical at the top.
- Tuck your chin and ribs, then drive through your heels.
- Squeeze glutes hard at the top for a second; don't arch your lower back to get higher.`),
  C('form', 'curl', 'Curl form', `
- Elbows pinned at your sides; only your forearms move.
- Curl up without swinging your hips or leaning back.
- Squeeze at the top, lower slowly to a full stretch.
- If you have to swing it, take a lighter weight.`),
  C('form', 'triceps', 'Triceps pushdown and extension form', `
- Upper arms still, elbows close to your body (or pointing up, for overhead extensions).
- Move only at the elbow.
- Finish each rep at full lockout, then control the stretch back.
- Overhead extensions stretch the long head of the triceps; worth including.`),
  C('form', 'lateral', 'Lateral raise form', `
- Slight bend in the elbows, slight lean forward.
- Raise out to the sides, leading with your elbows, to about shoulder height.
- Don't shrug the weight up with your traps.
- These use light weights. Strict reps beat heavy swinging.`),
  C('form', 'brace', 'How do I brace and breathe?', `
Before each heavy rep, take a big breath **into your belly**, then tighten your trunk as if someone is about to poke you in the stomach. Hold it through the hard part of the rep, then breathe out at the top.

On lighter or high-rep sets, breathe out as you push and in as you lower.`),
  C('form', 'rom', 'Does full range of motion matter?', `
Yes. Training through a **full range**, especially the stretched position, builds more muscle and keeps you mobile. Half reps with heavier weight usually build less.

Partial reps have a place at the end of a set when you can no longer do full ones.`),

  // ── Workout design ──────────────────────────────────────────────
  C('design', 'split', 'Which training split should I use?', `
- **2–3 days a week:** full body each session.
- **4 days:** upper / lower, twice each.
- **5–6 days:** push / pull / legs, or upper / lower plus extras.

The best split is the one you can stick to that hits each muscle about twice a week.`, ['streak', 'muscles']),
  C('design', 'length', 'How long should a workout be?', `
**45–75 minutes** is plenty for most people. If sessions drag past 90 minutes, rest times have usually crept up or there are too many exercises.

Supersets are the easiest way to save time.`, ['length']),
  C('design', 'superset', 'What are supersets?', `
Two exercises done back to back, then rest. Pairing **opposite muscles** (bench + row, curls + pushdowns) saves time without hurting either. Pairing the same muscle is harder and best kept for finishers.

In Gains, link exercises as supersets in the program; the card walks you through each round.`),
  C('design', 'dropset', 'What are drop sets?', `
Do a set to near failure, immediately drop the weight by about 20–30%, and keep going. A fast way to add hard work at the end of an exercise.

Use them on machines and isolation moves, once per exercise, not on heavy barbell lifts.`),
  C('design', 'bfr', 'What is BFR training?', `
Blood flow restriction: light cuffs or wraps at the top of the arms or legs while lifting **light weights (20–30% of max) for high reps**, often 30-15-15-15 with short rests. It builds muscle with much less load on the joints.

Cuffs should be snug, not painful or numbing. Avoid it with blood pressure, clotting or circulation problems unless a doctor says otherwise.`),
  C('design', 'cardio', 'Will cardio hurt my gains?', `
Not in sensible amounts. A few cardio sessions a week help your heart, recovery and work capacity.

To keep them from interfering: do cardio after lifting or on separate days, favour cycling or incline walking for leg days, and keep very long sessions away from heavy leg work.`),
  C('design', 'swap', 'How do I choose a swap for an exercise?', `
Pick something that trains the **same main muscle** with **equipment you have**, and keep the movement similar: a dumbbell press for a barbell bench, a cable row for a barbell row, a leg press for a squat.

Use the same exact name each time so Gains can track your progress on it.`),
  C('design', 'order', 'What order should exercises go in?', `
Hardest first: big compound lifts while you're fresh, then smaller compound work, then isolation and core. Put the muscle you most want to improve early in the session.`),

  // ── Recovery ────────────────────────────────────────────────────
  C('recovery', 'rest', 'How long should I rest between sets?', `
- **Heavy compound lifts:** 2–3 minutes (up to 5 for maximal sets).
- **Most other exercises:** 1.5–2 minutes.
- **Small isolation moves:** 60–90 seconds.

Resting too little costs reps on the next set. Rest long enough that the next set starts with good form.`),
  C('recovery', 'restdays', 'How many rest days do I need?', `
At least **one or two full rest days** a week, and about 48 hours before training the same muscle hard again.

Light activity on rest days (walking, cycling, mobility) helps rather than hurts.`, ['streak']),
  C('recovery', 'sleep', 'How much does sleep matter?', `
A lot. **7–9 hours** is where recovery, strength and appetite control work best. A short night now and then won't ruin anything, but chronic short sleep stalls progress faster than almost any training mistake.`),
  C('recovery', 'doms', 'Why am I so sore?', `
That's delayed onset muscle soreness (DOMS). It peaks **24–72 hours** after new or harder training and fades as you get used to it. It's not a sign of a good workout, just an unfamiliar one.

Gentle movement, sleep and food help. You can train sore muscles lightly.`),
  C('recovery', 'pain', 'Soreness or injury: how can I tell?', `
**Soreness** is a dull, spread-out ache in the muscle, on both sides, that eases as you warm up.

Stop and get it checked by a doctor or physio if you have **sharp or sudden pain**, pain in a joint, swelling, bruising, numbness or tingling, pain that gets worse as you train, or pain that's still there after a week. Don't train through it.`),
  C('recovery', 'mobility', 'Should I stretch?', `
Stretching isn't required for building muscle, and lifting through a full range already improves flexibility. Stretch the areas that limit your lifts (often hips, ankles, upper back) for a few minutes after training or on rest days.`),
  C('recovery', 'comeback', 'Coming back after a break', `
Start at about **70–80% of your old weights**, with fewer sets and nothing to failure for the first week or two. Strength comes back much faster than it took to build. Expect to be very sore the first time.`, ['last', 'streak']),
  C('recovery', 'missed', "I've missed workouts. What do I do?", `
Just do the next workout in your program. Don't try to cram the missed ones in. One or two missed sessions changes nothing; consistency over months is what matters.`, ['next', 'streak']),

  // ── Food ─────────────────────────────────────────────────────────
  C('food', 'protein', 'How much protein do I need?', `
About **1.6–2.2 g per kg of bodyweight per day** for building muscle. For an 80 kg person that's roughly 130–175 g, spread over 3–5 meals.

Good sources: meat, fish, eggs, dairy and Greek yoghurt, tofu, tempeh, legumes, and protein powder for convenience.`),
  C('food', 'bulk', 'How should I eat to build muscle?', `
A small surplus: roughly **200–300 calories a day above maintenance**, aiming to gain about 0.25–0.5% of bodyweight a week. Bigger surpluses mostly add fat.

Hit your protein, keep training hard, and judge it by the scale and the mirror over a few weeks, not days.`),
  C('food', 'cut', 'How should I eat to lose fat and keep muscle?', `
A moderate deficit: about **300–500 calories a day below maintenance**, aiming to lose around 0.5–1% of bodyweight a week. Keep protein high (the upper end of 1.6–2.2 g/kg) and keep lifting heavy. That's what tells your body to keep the muscle.`),
  C('food', 'preworkout', 'What should I eat before training?', `
A normal meal with carbs and protein **1–3 hours** before, or a small snack (banana, toast, yoghurt) 30–60 minutes before. Training fasted is fine for some people, but most lift better fed.`),
  C('food', 'postworkout', 'What should I eat after training?', `
A meal with **protein (20–40 g) and carbs** within a few hours. There's no 30-minute window to panic about; what you eat over the whole day matters far more.`),
  C('food', 'creatine', 'Should I take creatine?', `
Creatine monohydrate is the most studied supplement there is and it reliably helps strength and muscle. **3–5 g a day**, any time, every day. No loading phase needed. Expect a kilo or so of water weight in the muscles at first.

Check with a doctor first if you have kidney problems.`),
  C('food', 'caffeine', 'Does caffeine help?', `
Yes, modestly. About **3 mg per kg of bodyweight** 30–60 minutes before training improves strength and endurance for most people. Avoid it late in the day; it costs more in sleep than it gives in the gym.`),
  C('food', 'water', 'How much water should I drink?', `
Enough that your urine is pale. Most people need around 2–3 litres a day, more when it's hot or you sweat a lot. Sip during training.`),

  // ── The app ──────────────────────────────────────────────────────
  C('app', 'levelup', 'How does level up work?', `
Gains watches each exercise at its current weight. Every session where you finish **all sets within the rep range** counts. When enough sessions count (your **progression speed** in Training settings), the exercise appears on **Progress** with the next weight. Accept it and every program using that exercise updates.

Snooze it if you're not ready; it asks again after a few more sessions.`, ['levelUp', 'close']),
  C('app', 'auto', 'What is auto weight?', `
With **Auto weight** on, sets go to failure and the next session's weight is worked out from the reps you got: well over the range adds weight, under it takes some off, in range holds. Turn it on for everything in Training settings, or per exercise from the workout's ⋯ menu or the quest list.`),
  C('app', 'assisted', 'Why do assisted exercises count backwards?', `
On assisted machines the weight **helps** you, so less weight is harder. Gains treats a drop in assistance as progress and as a personal best, and leaves those kilos out of your volume.`),
  C('app', 'sensor', 'How does the rep sensor work?', `
Pair the WitMotion sensor when you start a workout and choose **Auto count**. Tap **Start set**, hold still for 5 seconds while it learns your start position, then lift; it counts each rep and the set ends after 5 seconds still.

**Auto accept** logs the counted set by itself. **Auto progress** beeps three times with 5 seconds of rest left and uses those seconds as the next hold.`),
  C('app', 'quest', 'What is Quest mode?', `
The same workout as a game: each exercise is a monster, each set an attack. Clearing a quest earns XP, levels, a card pack and a chest. Events like shields or weak points change how a set plays, never making it harder.`, ['hero']),
  C('app', 'boss', 'What is the weekly boss?', `
Each week the boss is the muscle group you've trained **least** in the last 14 days. In Quest mode it's offered at the start of a quest: two fights of one set to failure, at least 48 hours apart. Win both for an extra card pack.`, ['muscles']),
  C('app', 'notes', 'Where do the coach notes come from?', `
After each workout the app compares it with your last session of the same workout: volume, new personal bests, unlogged sets, reps dropping across sets, and muscles left too long. Nothing is sent to an AI; it's worked out from your log in a few milliseconds. Notes you wrote mid-set are quoted back.`),
  C('app', 'export', 'Can I ask an AI about my training?', `
Yes, outside the app. Use **Ask an outside AI** at the top of this page or on History: **Copy** or **Share / save file** gives you your whole log with notes on how to read it. Paste it into ChatGPT, Claude or Gemini and ask anything.`),
  C('app', 'supersetapp', 'How do supersets work in the app?', `
Link two exercises as a superset in the program (or the desktop planner). In the workout they share one card: do a set of each, and the rest timer starts after the round, not after each exercise.`),
  C('app', 'desk', 'Is there a desktop version?', `
Open Gains on a screen 980 px wide or more and you get the **desktop planner**: programs, history editing, charts, exercise renames and auto weight rules. Switch layouts in Settings.`),
];

export const cardById = Object.fromEntries(CARDS.map((c) => [c.id, c]));
