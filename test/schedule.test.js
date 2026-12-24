import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, LV, WINDOW, alike, dayNum, pickDay } from '../public/js/schedule.js';

// days that were picked by hand at launch don't follow the rules, so start after them
const FIRST = Date.parse('2027-01-01T12:00:00Z');
const day = (i) => new Date(FIRST + i * 864e5).toISOString().slice(0, 10);
const DAYS = Array.from({ length: 365 }, (_, i) => day(i));

test('every day has seven different prompts that are still in use', () => {
  for (const d of DAYS) {
    const set = pickDay(d);
    assert.equal(new Set(set).size, 7, d);
    assert.ok(set.every((id) => ALL.includes(id)), d);
  }
});

test('no two prompts on the same day are alike', () => {
  for (const d of DAYS) {
    const set = pickDay(d);
    set.forEach((a, i) => set.slice(i + 1).forEach((b) => assert.ok(!alike(a, b), `${d}: ${a} and ${b}`)));
  }
});

test(`a prompt stays away for ${WINDOW} days after it is used`, () => {
  DAYS.forEach((d, i) => {
    const recent = DAYS.slice(Math.max(0, i - WINDOW), i).flatMap(pickDay);
    for (const id of pickDay(d)) assert.ok(!recent.includes(id), `${d}: prompt ${id} came back too soon`);
  });
});

test('every day mixes easy and hard prompts', () => {
  for (const d of DAYS) {
    const hard = pickDay(d).filter((id) => LV[id] === 3).length;
    const easy = pickDay(d).filter((id) => LV[id] === 1).length;
    assert.ok(hard >= 1 && hard <= 3, `${d}: ${hard} hard`);
    assert.ok(Math.abs(hard - easy) <= 1, `${d}: ${hard} hard, ${easy} easy`);
  }
});

test('launch day is number 0 and days count up by one', () => {
  assert.equal(dayNum('2026-12-21'), 0);
  assert.equal(dayNum('2027-01-01'), 11);
});
