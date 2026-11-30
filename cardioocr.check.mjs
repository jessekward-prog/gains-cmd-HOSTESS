// node cardioocr.check.mjs — picking cardio stats out of OCR text from real screen layouts.
import assert from 'node:assert/strict';
import { parseCardioText } from './src__lib__cardioocr.js';

// Treadmill console
let s = parseCardioText(`TREADMILL
TIME 32:15
DISTANCE 4.21 km
CALORIES 412
PACE 7'40"/km
HEART RATE 148 bpm`);
assert.equal(s.activityType, 'Treadmill');
assert.equal(s.duration, '32:15');
assert.equal(s.distance, '4.21 km');
assert.equal(s.totalCalories, '412');
assert.equal(s.avgPace, '7:40 /km');
assert.equal(s.avgHeartRate, '148');

// Apple-Watch-style summary: label and value on separate lines, active + total
s = parseCardioText(`Outdoor Run
Workout Time
0:45:12
Distance
8.02KM
Active Kilocalories
512KCAL
Total Kilocalories
601KCAL
Avg. Heart Rate
156BPM
Avg. Pace
5'38"/KM`);
assert.equal(s.activityType, 'Run');
assert.equal(s.duration, '0:45:12');
assert.equal(s.distance, '8.02 km');
assert.equal(s.activeCalories, '512');
assert.equal(s.totalCalories, '601');
assert.equal(s.avgHeartRate, '156');
assert.equal(s.avgPace, "5:38 /km");

// Bike with OCR noise (O for 0) and max HR, miles
s = parseCardioText(`Spin Bike
Duration 2O:OO
Dist 6.1 mi
Avg HR 132 bpm
Max HR 171 bpm
Calories 2O5 kcal`);
assert.equal(s.activityType, 'Cycling');
assert.equal(s.duration, '20:00');
assert.equal(s.distance, '6.1 mi');
assert.equal(s.avgHeartRate, '132');
assert.equal(s.maxHeartRate, '171');
assert.equal(s.totalCalories, '205');

// Minutes written as words; implausible heart rates are dropped
s = parseCardioText('Rower 25 min 300 cal 999 bpm');
assert.equal(s.duration, '25 min');
assert.equal(s.totalCalories, '300');
assert.equal(s.avgHeartRate, undefined);

// A speed is not a distance; with no time label, the longest non-pace clock is the time
s = parseCardioText('Bike\nSpeed 28.5 km/h\nTime 30:00\nDistance 14.2 km\nCal 310 kcal');
assert.equal(s.distance, '14.2 km');
s = parseCardioText('Treadmill 10.0 mph 1.2 mi');
assert.equal(s.distance, '1.2 mi');
s = parseCardioText('Run\n5.00 km\n5:30 /km\n27:30');
assert.equal(s.duration, '27:30');
assert.equal(s.avgPace, '5:30 /km');

// Nothing usable → null (the app then says so, rather than saving junk)
assert.equal(parseCardioText(''), null);
assert.equal(parseCardioText('Hello world\nNice photo'), null);
console.log('cardioocr.check: ok');
