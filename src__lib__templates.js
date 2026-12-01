// Ready-made programs, written by hand from well-known training structures.
// Exercise names come from the Wizard's pools (lib/progbuild.js), so each one
// carries its exact library id and gets the muscle map and animation on import.
import { POOL } from './progbuild.js';

const ID = Object.fromEntries(Object.values(POOL).flat().map(([n, , id]) => [n, id]));
const E = (name, sets, repRange, restSeconds) => ({ name, sets, repRange, restSeconds });

export const TEMPLATES = [
  {
    id: 'beginner-full', name: 'Beginner Full Body', days: 3, level: 'Beginner', kit: 'Gym',
    about: 'Two workouts, alternated across three days a week (A, B, A, then B, A, B). Every main lift twice a week, nothing complicated. Add weight when every set hits the top of the range.',
    workouts: [
      { name: 'Full Body A', exercises: [E('Barbell Back Squat', 3, '6-8', 150), E('Barbell Bench Press', 3, '6-8', 150), E('Seated Cable Row', 3, '8-12', 90), E('Dumbbell Lateral Raise', 2, '12-15', 60), E('Cable Crunch', 2, '10-15', 60)] },
      { name: 'Full Body B', exercises: [E('Romanian Deadlift', 3, '6-8', 150), E('Overhead Press', 3, '6-8', 150), E('Lat Pulldown', 3, '8-12', 90), E('Leg Press', 2, '10-12', 90), E('Dumbbell Curl', 2, '10-12', 60)] },
    ],
  },
  {
    id: 'strength-3x5', name: 'Simple Strength 3×5', days: 3, level: 'Beginner', kit: 'Barbell',
    about: 'The classic linear-strength layout: three heavy sets of five on the big barbell lifts, A and B alternating, three days a week. Small jumps every session while they last.',
    workouts: [
      { name: 'Strength A', exercises: [E('Barbell Back Squat', 3, '5-5', 180), E('Barbell Bench Press', 3, '5-5', 180), E('Barbell Row', 3, '5-5', 150)] },
      { name: 'Strength B', exercises: [E('Barbell Back Squat', 3, '5-5', 180), E('Overhead Press', 3, '5-5', 180), E('Deadlift', 1, '5-5', 240)] },
    ],
  },
  {
    id: 'upper-lower', name: 'Upper / Lower', days: 4, level: 'Intermediate', kit: 'Gym',
    about: 'Four days: two upper, two lower. The A days lean heavier, the B days higher reps. Every muscle twice a week with room to recover.',
    workouts: [
      { name: 'Upper A', exercises: [E('Barbell Bench Press', 4, '5-8', 150), E('Barbell Row', 4, '6-10', 120), E('Dumbbell Shoulder Press', 3, '8-12', 90), E('Lat Pulldown', 3, '8-12', 90), E('Skull Crusher', 2, '10-12', 60), E('Dumbbell Curl', 2, '10-12', 60)] },
      { name: 'Lower A', exercises: [E('Barbell Back Squat', 4, '5-8', 180), E('Romanian Deadlift', 3, '6-10', 150), E('Leg Press', 3, '10-12', 90), E('Lying Leg Curl', 3, '10-12', 60), E('Standing Calf Raise', 3, '10-15', 60)] },
      { name: 'Upper B', exercises: [E('Incline Dumbbell Press', 3, '8-12', 90), E('Seated Cable Row', 3, '10-12', 90), E('Pull-up', 3, '6-10', 120), E('Cable Lateral Raise', 3, '12-15', 60), E('Cable Triceps Pushdown', 3, '10-15', 60), E('Hammer Curl', 3, '10-12', 60)] },
      { name: 'Lower B', exercises: [E('Deadlift', 3, '4-6', 210), E('Bulgarian Split Squat', 3, '8-12', 90), E('Leg Extension', 3, '12-15', 60), E('Seated Leg Curl', 3, '12-15', 60), E('Seated Calf Raise', 3, '12-15', 60), E('Hanging Leg Raise', 3, '10-15', 60)] },
    ],
  },
  {
    id: 'ppl', name: 'Push / Pull / Legs', days: 6, level: 'Intermediate', kit: 'Gym',
    about: 'Push, pull, legs, then again: six days, each muscle twice a week. Run it three days a week for once a week if that suits better.',
    workouts: [
      { name: 'Push', exercises: [E('Barbell Bench Press', 4, '6-10', 150), E('Overhead Press', 3, '6-10', 120), E('Incline Dumbbell Press', 3, '8-12', 90), E('Cable Lateral Raise', 3, '12-15', 60), E('Cable Triceps Pushdown', 3, '10-15', 60), E('Overhead Cable Triceps Extension', 2, '10-15', 60)] },
      { name: 'Pull', exercises: [E('Pull-up', 4, '6-10', 120), E('Barbell Row', 3, '6-10', 120), E('Seated Cable Row', 3, '10-12', 90), E('Face Pull', 3, '12-15', 60), E('Barbell Curl', 3, '8-12', 60), E('Hammer Curl', 2, '10-12', 60)] },
      { name: 'Legs', exercises: [E('Barbell Back Squat', 4, '6-10', 180), E('Romanian Deadlift', 3, '8-10', 150), E('Leg Press', 3, '10-15', 90), E('Lying Leg Curl', 3, '10-15', 60), E('Leg Extension', 3, '12-15', 60), E('Standing Calf Raise', 4, '10-15', 60)] },
    ],
  },
  {
    id: 'tiered', name: 'Tiered Strength (T1 / T2 / T3)', days: 4, level: 'Intermediate', kit: 'Barbell + gym',
    about: 'Each day: one heavy main lift (T1, low reps), one lighter main lift (T2, more reps), then accessories (T3, high reps). Four days rotate the four big lifts.',
    workouts: [
      { name: 'Day 1 · Squat', exercises: [E('Barbell Back Squat', 5, '3-3', 210), E('Barbell Bench Press', 3, '10-10', 120), E('Lat Pulldown', 3, '15-20', 60)] },
      { name: 'Day 2 · Overhead', exercises: [E('Overhead Press', 5, '3-3', 210), E('Deadlift', 3, '8-10', 150), E('Dumbbell Row', 3, '15-20', 60)] },
      { name: 'Day 3 · Bench', exercises: [E('Barbell Bench Press', 5, '3-3', 210), E('Barbell Back Squat', 3, '10-10', 150), E('Lat Pulldown', 3, '15-20', 60)] },
      { name: 'Day 4 · Deadlift', exercises: [E('Deadlift', 5, '3-3', 240), E('Overhead Press', 3, '10-10', 120), E('Dumbbell Row', 3, '15-20', 60)] },
    ],
  },
  {
    id: 'home-db', name: 'Home: Dumbbells + Bodyweight', days: 3, level: 'Any', kit: 'Dumbbells',
    about: 'Three full-body days with just dumbbells, a bench or floor, and a bar for pull-ups. Higher reps make up for lighter weights; go close to failure.',
    workouts: [
      { name: 'Home A', exercises: [E('Goblet Squat', 4, '10-15', 90), E('Dumbbell Bench Press', 4, '10-15', 90), E('Dumbbell Row', 4, '10-15', 90), E('Dumbbell Lateral Raise', 3, '12-20', 60), E('Crunch', 3, '15-20', 45)] },
      { name: 'Home B', exercises: [E('Dumbbell Romanian Deadlift', 4, '10-15', 90), E('Push-up', 4, '8-20', 90), E('Pull-up', 4, '5-10', 120), E('Dumbbell Curl', 3, '10-15', 60), E('Dumbbell Overhead Triceps Extension', 3, '10-15', 60)] },
      { name: 'Home C', exercises: [E('Bulgarian Split Squat', 3, '10-12', 90), E('Incline Dumbbell Press', 3, '10-15', 90), E('Inverted Row', 3, '8-15', 90), E('Dumbbell Shoulder Press', 3, '10-15', 90), E('Hanging Leg Raise', 3, '10-15', 60)] },
    ],
  },
];

/** The template as a program plus the exercise links to save with it. */
export function templateProgram(t) {
  const links = {};
  for (const w of t.workouts) for (const e of w.exercises) if (ID[e.name]) links[e.name] = ID[e.name];
  return { name: t.name, workouts: t.workouts, links };
}
