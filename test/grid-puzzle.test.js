import test from 'node:test';
import assert from 'node:assert/strict';
import { gBest, gRoom, gSolvable, makeGrid } from '../public/js/grid-puzzle.js';
import { rng } from '../public/js/util.js';

const DAYS = Array.from({ length: 200 }, (_, i) => `2027-01-01+${i}`);

test('the solver accepts a board only if every square can have its own agent', () => {
  assert.equal(gSolvable([['Jett'], ['Sage'], ['Jett', 'Sova']]), true);
  // three squares, but only two agents between them
  assert.equal(gSolvable([['Jett', 'Sage'], ['Jett', 'Sage'], ['Jett', 'Sage']]), false);
  // the obvious first pick is wrong here, so the solver has to go back and change it
  assert.equal(gSolvable([['Jett', 'Sage'], ['Jett', 'Sova'], ['Sage', 'Sova'], ['Jett', 'Neon']]), true);
});

test('the solver agrees with the matching check on 2,000 random boards', () => {
  const random = rng('solver test');
  const agents = ['Jett', 'Sage', 'Sova', 'Omen', 'Raze', 'Viper'];
  const seen = { true: 0, false: 0 };
  for (let i = 0; i < 2000; i++) {
    const cells = Array.from({ length: 5 }, () => agents.filter(() => random() < 0.35));
    // two separate algorithms: the solver tries and backtracks, the check builds a bipartite matching
    const canFinish = gRoom(cells.map((v) => ({ v })), Array(5).fill(null)) === 5;
    assert.equal(gSolvable(cells), canFinish, JSON.stringify(cells));
    seen[canFinish]++;
  }
  // the boards have to include plenty of both kinds, or this proves nothing
  assert.ok(seen.true > 200 && seen.false > 200, JSON.stringify(seen));
});

test('every board that is built can be finished', () => {
  for (const day of DAYS) {
    const { rows, cols, cells } = makeGrid(day);
    assert.equal(rows.length, 3);
    assert.equal(cols.length, 3);
    assert.equal(cells.length, 9);
    // the matching check is separate code from the solver, so the two confirm each other
    assert.equal(gRoom(cells, Array(9).fill(null)), 9, `${day} can't be finished`);
  }
});

test('every listed agent fits both the row and the column', () => {
  for (const day of DAYS.slice(0, 50)) {
    const { rows, cols, cells } = makeGrid(day);
    cells.forEach((cell, i) => {
      for (const agent of cell.v) {
        assert.ok(rows[Math.floor(i / 3)].s.has(agent));
        assert.ok(cols[i % 3].s.has(agent));
      }
    });
  }
});

test('the matching check counts the squares that can still be filled', () => {
  const cells = [{ v: ['Jett', 'Sage'] }, { v: ['Jett'] }, { v: ['Sova'] }];
  assert.equal(gRoom(cells, [null, null, null]), 3);
  assert.equal(gRoom(cells, ['Sage', null, null]), 2);
  // Jett was the only agent for the second square, so using Jett first strands it
  assert.equal(gRoom(cells, ['Jett', null, null]), 1);
});

test('everyone gets the same board on the same day', () => {
  assert.deepEqual(makeGrid('2027-01-01'), makeGrid('2027-01-01'));
  assert.notDeepEqual(makeGrid('2027-01-01').cells, makeGrid('2027-01-02').cells);
});

test('the best possible score is a real number above zero', () => {
  for (const day of DAYS.slice(0, 20)) assert.ok(gBest(makeGrid(day)) > 0);
});
