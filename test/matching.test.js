import test from 'node:test';
import assert from 'node:assert/strict';
import { find } from '../public/js/matching.js';
import { Q } from '../public/js/data/prompts.js';

const prompt = (text) => Q.find((q) => q.t === text);
const guns = prompt('Name a gun');
const abilities = prompt('Name any agent ability');

test('an exact answer counts, whatever the capitals or spaces', () => {
  assert.equal(find(guns, 'Vandal').hit.n, 'Vandal');
  assert.equal(find(guns, '  vANDAL ').hit.n, 'Vandal');
});

test('nicknames count', () => {
  assert.equal(find(guns, 'op').hit.n, 'Operator');
});

test('a close typo is corrected, and nonsense is not', () => {
  assert.equal(find(guns, 'Vandel').near.n, 'Vandal');
  assert.deepEqual(find(guns, 'zzzzqqq'), {});
  assert.deepEqual(find(guns, ''), {});
});

test('an agent plus what the ability does counts', () => {
  assert.equal(find(abilities, 'jett dash').hit.n, 'Tailwind');
  assert.equal(find(abilities, 'jett smoke').hit.n, 'Cloudburst');
});

test('an agent alone asks which ability was meant', () => {
  assert.equal(find(abilities, 'jett').ask, 'Jett');
});

test('every answer on every list is accepted as written', () => {
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  for (const q of Q) for (const a of q.ans) {
    if (!plain(a.n)) continue; // nothing left to type
    const { hit } = find(q, a.n);
    assert.ok(hit, `${q.t}: "${a.n}" was not accepted`);
  }
});
