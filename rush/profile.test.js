import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Profile, BADGES, DAILY_BONUS, daily} from './profile.js';

function memory(value = null){
  return {getItem(){ return value; }, setItem(_,json){ value = json; }};
}
const clear = (mode, extra = {}) => ({
  mode, phase:'finished', won:true, correct:5, wrong:0, score:1100, bestCombo:5, stars:10, ...extra
});

test('KST midnight changes the course, daily record and first-clear reward together', () => {
  let now = Date.parse('2028-02-28T14:59:59.999Z');
  const yesterday = daily(now);
  assert.deepEqual(yesterday, daily(new Date('2028-02-28T00:00:00+09:00')));
  const profile = new Profile(memory(), () => now);
  assert.equal(profile.record(clear('daily')).dailyBonus, DAILY_BONUS);
  assert.equal(profile.dailyDone, true);
  now++;
  assert.equal(daily(now).date, '2028-02-29');
  assert.notEqual(daily(now).seed, yesterday.seed);
  assert.equal(profile.dailyDone, false);
  assert.equal(profile.best.daily, 0);
  assert.equal(profile.record(clear('daily', {score:900})).dailyBonus, DAILY_BONUS);
  const late = profile.record(clear('daily', {score:1200}), yesterday.date);
  assert.equal(late.best, 1200);
  assert.equal(late.dailyBonus, 0);
  assert.equal(profile.best.daily, 900);
  assert.equal(profile.dailyDone, true);
});

test('a loss can set a high score but only a first win awards daily XP, even across tabs', () => {
  const storage = memory();
  const a = new Profile(storage), b = new Profile(storage);
  const loss = a.record(clear('daily', {won:false,correct:2,wrong:3,bestCombo:1,score:400}));
  assert.equal(loss.dailyBonus, 0);
  assert.equal(a.dailyDone, false);
  assert.equal(a.badges.includes('perfect'), false);
  const win = b.record(clear('daily'));
  assert.equal(win.newBest, true);
  assert.equal(win.dailyBonus, DAILY_BONUS);
  assert.ok(win.unlocked.some(b => b.id === 'perfect'));
  const retry = a.record(clear('daily'));
  assert.equal(retry.newBest, false);
  assert.equal(retry.dailyBonus, 0);
  assert.deepEqual(retry.unlocked, []);
  assert.equal(a.runs, 3);
  assert.equal(a.xp, loss.xp + win.xp + retry.xp);
});

test('retrying an end callback does not duplicate XP, results or unlocks', () => {
  const storage = memory(), p = new Profile(storage);
  const run = clear('cup', {correct:15, bestCombo:15, score:4000, privateData:'exclude'});
  assert.equal(p.equip('crown'), false);
  const prize = p.record(run);
  assert.equal(p.record(run), prize);
  assert.equal(p.xp, 410);
  assert.equal(p.level, 3);
  assert.equal(p.next, 190);
  assert.equal(p.progress, .05);
  assert.equal(prize.levelUp, true);
  assert.equal(p.equip('crown'), true);
  assert.equal(p.equip('unknown'), false);
  assert.ok(!storage.getItem().includes('exclude'));
  const reloaded = new Profile(storage);
  assert.equal(reloaded.equipped.id, 'crown');
  assert.equal(reloaded.runs, 1);
  assert.equal(reloaded.recent.length, 1);
  assert.deepEqual(reloaded.best, {cup:4000, daily:0, practice:0, endless:0});
});

test('failed endless runs keep earned milestones, with recent history bounded across modes', () => {
  const p = new Profile(memory());
  for(let i=1;i<=6;i++) p.record(clear('practice', {score:i * 100}));
  p.record(clear('endless', {phase:'failed',won:false,correct:11,bestCombo:6,score:2900}));
  assert.equal(p.runs, 7);
  assert.equal(p.badges.includes('voyager'), true);
  assert.deepEqual(p.recent.map(r => r.score), [2900,600,500,400,300]);
  assert.deepEqual(p.best, {cup:0, daily:0, practice:600, endless:2900});
  for(const phase of ['running','relic']) assert.throws(() => p.record(clear('cup',{phase})));
  assert.throws(() => p.record(clear('__proto__')));
  assert.equal(p.runs, 7);
});

test('corrupt storage, denied access and quota errors keep the game playable', () => {
  const deny = () => {throw new Error('storage access denied');};
  for(const store of [null, {getItem:deny}, {getItem:() => null, setItem:deny}]){
    const p = new Profile(store);
    p.record(clear('daily'));
    assert.equal(p.persisted, false);
    assert.equal(p.equip('perfect'), true);
    assert.equal(p.record(clear('daily')).dailyBonus, 0);
    assert.equal(p.runs, 2);
  }
  for(const value of ['[bad', '{"xp":-1,"runs":"NaN","badges":["foo"],"equipped":"foo","recent":[null]}']){
    const store = memory(value), profile = new Profile(store);
    assert.equal(profile.equipped, BADGES[0]);
    assert.equal(profile.xp, 0);
    profile.record(clear('cup', {phase:'failed',won:false}));
    assert.equal(new Profile(store).runs, 1);
    assert.equal(profile.equip('crown'), false);
  }
});
