import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Run, STAGE_LENGTH, LANE_WIDTH} from './engine.js';
import {models, homeomorphic} from '../special/rules.js';

const answer = gate => gate.options.findIndex(id => homeomorphic(gate.target, id)) - 1;
const miss = gate => gate.options.findIndex(id => !homeomorphic(gate.target, id)) - 1;

// Drive through the real input API, including jumps and checkpoints, without
// teleporting the player or overriding the rival or the answer key.
function drive(run, {wrong = [], boost = true, jump = true, stop = () => false} = {}) {
  for (let i = 0; i < 4000 && run.phase === 'running' && !stop(run); i++) {
    const gate = run.nextGate;
    if (gate && gate.distance - run.distance < 20) {
      run.setLane(wrong.includes(run.history.length + 1) ? miss(gate) : answer(gate));
    } else if (run.nextHurdle && run.nextHurdle.distance < gate.distance) {
      run.setLane(run.nextHurdle.lane);
      if (jump && run.nextHurdle.distance - run.distance < run.speed * .4) run.jump();
    }
    if (boost) run.boost();
    if (run.waiting) run.confirm();
    run.advance(.05);
  }
  assert.ok(run.phase !== 'running' || stop(run), 'unreachable checkpoint');
}

test('shared daily courses are reproducible and require actual steering', () => {
  const today = new Run({mode:'daily', seed:20261015});
  assert.deepEqual(today.items, new Run({mode:'daily', seed:20261015}).items);
  assert.notDeepEqual(today.items, new Run({mode:'daily', seed:20261016}).items);
  for (let seed = 0; seed < 30; seed++) {
    const r = new Run({mode:'daily', seed});
    const gates = r.items.filter(i => i.type === 'gate');
    assert.equal(gates.length, 5);
    const lanes = gates.map(answer);
    for (const lane of [-1,0,1]) assert.ok([1,2].includes(lanes.filter(v => v === lane).length));
    for (const gate of gates) {
      const {target, options} = gate;
      assert.equal(new Set([target,...options]).size, 4);
      assert.equal(options.filter(v => homeomorphic(target, v)).length, 1);
      assert.equal(options.filter(v => models[target].dimension !== models[v].dimension).length, 1);
    }
    r.advance(60);
    assert.equal(r.phase, 'failed');
    assert.equal(r.won, false);
  }
});

test('practice freezes indefinitely, accepts lane changes, locks one answer, and never removes hearts', () => {
  const run = new Run({mode:'practice', seed:3});
  assert.equal(run.confirm(), false);
  for (let i = 0; i < 5; i++) {
    run.advance(30);
    assert.ok(run.waiting);
    const {distance,time} = run;
    run.setLane(miss(run.nextGate));
    run.advance(120);
    assert.equal(run.x, run.lane * LANE_WIDTH);
    assert.equal(run.time, time);
    assert.equal(run.distance, distance);
    assert.equal(run.confirm(), true);
    assert.equal(run.confirm(), false);
    assert.equal(run.setLane(answer(run.nextGate)), false);
    run.advance(2);
    assert.equal(run.wrong, i + 1);
    assert.equal(run.hearts, 3);
    assert.equal(run.history[i].points, 0);
    assert.notEqual(run.history[i].selected, run.history[i].answer);
  }
  run.advance(10);
  assert.equal(run.phase, 'finished');
  assert.equal(run.won, false);
  assert.equal(run.drain().filter(e => e.type === 'wait').length, 5);
});

test('jump clears the opening hurdle, has one arc, and never bypasses a wrong answer', () => {
  const hit = new Run({mode:'daily', seed:42}), jump = new Run({mode:'daily', seed:42});
  hit.advance(3);
  jump.advance(2);
  assert.equal(jump.jump(), true);
  assert.equal(jump.jump(), false);
  jump.advance(.4);
  assert.ok(jump.y > 1.5);
  jump.advance(.6);
  assert.equal(jump.y, 0);
  assert.ok(jump.distance > hit.distance);
  assert.equal(hit.hearts, 3);
  assert.ok(jump.drain().some(e => e.type === 'clear'));
  assert.ok(hit.drain().some(e => e.type === 'hit'));
  jump.setLane(miss(jump.nextGate));
  jump.advance(2);
  jump.jump();
  const score = jump.score;
  jump.advance(.4);
  assert.equal(jump.wrong, 1);
  assert.equal(jump.hearts, 2);
  assert.equal(jump.score, score);
});

test('terminal states lock scoring, movement and replayed events at all frame rates', () => {
  const play = dt => {
    const run = new Run({mode:'daily', seed:4});
    run.advance(NaN);
    run.advance(-5);
    assert.equal(run.move(0), false);
    assert.equal(run.setLane(-2), false);
    assert.equal(run.move(1), true);
    assert.equal(run.move(1), false);
    for (let i = 0; i < 60/dt; i++) run.advance(dt);
    assert.equal(run.phase, 'failed');
    assert.equal(run.hearts, 0);
    assert.equal(run.drain().filter(e => e.type === 'failed').length, 1);
    assert.equal(run.setLane(0), false);
    assert.equal(run.boost(), false);
    assert.equal(run.jump(), false);
    run.advance(30);
    assert.deepEqual(run.drain(), []);
    return [run.history,run.score,run.distance,run.time,run.stars];
  };
  assert.deepEqual(play(.5), play(1/60));
});

test('boost needs charge, consumes it once and cannot protect a wrong gate', () => {
  const r = new Run({mode:'daily', seed:4});
  assert.equal(r.boost(), false);
  drive(r, {boost:false, stop:s => s.energy === 100 && s.nextGate.distance - s.distance <= 10});
  assert.ok(r.drain().some(e => e.type === 'ready'));
  assert.equal(r.boost(), true);
  assert.equal(r.boost(), false);
  assert.equal(r.energy, 0);
  r.setLane(miss(r.nextGate));
  r.advance(1);
  assert.equal(r.hearts, 2);
  assert.equal(r.dash, 0);
  assert.equal(r.combo, 0);
  assert.equal(r.history.at(-1).points, 0);
});

test('cup checkpoints suspend both racers, heal and allow exactly one distinct relic at a time', () => {
  const r = new Run({seed:42});
  assert.equal(r.choose('shield'), false);
  drive(r, {wrong:[2]});
  assert.equal(r.distance, STAGE_LENGTH);
  assert.equal(r.hearts, 3);
  assert.equal(r.choices.length, 3);
  const rival = r.rival.distance;
  r.advance(60);
  assert.equal(r.rival.distance, rival);
  assert.equal(r.choose('invalid'), false);
  assert.equal(r.choose('shield'), true);
  assert.equal(r.choose('battery'), false);
  drive(r, {wrong:[6,7]});
  assert.ok(r.history[5].shielded);
  assert.equal(r.history[5].points, 0);
  assert.equal(r.history[6].shielded, false);
  assert.equal(r.shield, 0);
  assert.equal(r.choices.length, 2);
  assert.equal(r.choose('shield'), false);
  assert.equal(r.choose('magnet'), true);
  drive(r);
  assert.equal(r.phase, 'finished');
  assert.equal(r.history.length, 15);
  assert.equal(r.won, r.lead > 0);
});

test('relic choices change pickup radius and charge rate in the next section', () => {
  const withRelic = id => {
    const r = new Run({seed:8});
    drive(r);
    r.choose(id);
    const {stars,energy} = r;
    r.setLane(r.nextHurdle.lane === 0 ? 1 : 0);
    while (r.distance < STAGE_LENGTH + 13) r.advance(.05);
    const picked = r.stars - stars;
    r.setLane(r.nextHurdle.lane);
    while (r.distance < STAGE_LENGTH + 18) r.advance(.05);
    return [picked, r.energy - energy];
  };
  assert.deepEqual(withRelic('shield'), [0,5]);
  assert.deepEqual(withRelic('magnet'), [1,10]);
  assert.deepEqual(withRelic('battery'), [0,7.5]);
});

test('same rival, different inputs: racing cleanly wins the cup, stumbles can lose it', () => {
  let rivalWins = 0;
  for (const seed of [7,15,41,58]) {
    for (const clean of [true,false]) {
      const r = new Run({seed});
      do {
        drive(r, {boost:clean, jump:clean});
      } while (r.choose(r.choices[0]?.id));
      assert.equal(r.phase, 'finished');
      assert.equal(r.correct, 15);
      assert.equal(r.bestCombo, 15);
      assert.equal(r.stars, 60);
      assert.equal(r.won, r.lead > 0);
      if (clean) assert.ok(r.won);
      else if (!r.won) rivalWins++;
    }
  }
  assert.ok(rivalWins > 0);
});

test('endless loops themes without resetting distance, streak or item IDs', () => {
  const r = new Run({mode:'endless', seed:'runner'});
  const first = r.items[0].id;
  drive(r, {stop:s => s.section === 4});
  assert.equal(r.stage, 1);
  assert.equal(r.combo, 15);
  assert.ok(r.distance >= STAGE_LENGTH * 3 && r.distance < STAGE_LENGTH * 3 + 2);
  assert.ok(r.progress >= 0 && r.progress < .01);
  assert.ok(r.items[0].id > first);
  assert.equal(r.drain().filter(e => e.type === 'checkpoint').length, 3);
  drive(r, {wrong:[16,17,18]});
  assert.equal(r.phase, 'failed');
  assert.equal(r.won, false);
});
