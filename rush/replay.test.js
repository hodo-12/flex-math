import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Run} from './engine.js';
import {Tape} from './replay.js';
import {homeomorphic} from '../special/rules.js';

const state = run => ({
  time: run.time, distance: run.distance, section:run.section, phase: run.phase, won:run.won,
  stars:run.stars, score:run.score, history:run.history, relics:run.relics,
  rival:run.rival, energy:run.energy, hearts:run.hearts, combo:run.combo,
  x:run.x, y:run.y, speed:run.speed, dash:run.dash
});

function record(mode) {
  const r = new Run({mode, seed:'same-seed'});
  const tape = new Tape(r);
  function input(method, arg) {
    if (r[method](arg)) tape.add(method,arg);
  }
  input('setLane',1);
  input('setLane',-1);
  for (let i = 0; i < 6000 && !tape.available; i++) {
    if (r.phase === 'relic') {
      r.advance(4);
      input('choose', r.choices.at(-1).id);
    }
    const gate = r.nextGate;
    if (gate && gate.distance - r.distance < 18) {
      const wrong = r.history.length === 2 || (mode === 'endless' && r.section >= 2);
      const lane = gate.options.findIndex(id => homeomorphic(gate.target, id) !== wrong) - 1;
      input('setLane', lane);
    }
    if (r.waiting) {
      r.advance(300);
      input('confirm');
    }
    if (r.nextHurdle?.distance - r.distance < 4) input('jump');
    input('boost');
    r.advance([.017,.053,.03][i % 3]);
    r.drain();
  }
  assert.ok(tape.available);
  return {r, tape};
}

for (const mode of ['cup','daily','endless','practice']) {
  test(mode + ': playback and seeks preserve the original result across frame rates', () => {
    const {r, tape} = record(mode);
    const expected = structuredClone(state(r));
    const player = tape.player();
    assert.notEqual(player.run, r);
    assert.equal(player.run.lane, -1);
    const events = [];
    for (let i=0; !player.ended && i < 5000; i++) {
      player.advance(2/30);
      events.push(...player.run.drain());
      assert.notEqual(player.run.phase,'relic');
      assert.equal(player.run.waiting,false);
    }
    assert.ok(player.ended);
    assert.deepEqual(state(player.run), expected);
    assert.equal(events.filter(e => ['correct','wrong'].includes(e.type)).length, r.history.length);
    assert.equal(events.filter(e => ['finished','failed'].includes(e.type)).length, 1);
    for (const t of [0,player.duration*.7,player.duration*.25,player.duration*.9]) {
      assert.deepEqual(state(player.seek(t)), state(tape.player().advance(t)));
      assert.equal(player.ended,false);
      assert.deepEqual(player.run.drain(),[]);
    }
    player.seek(-10);
    assert.equal(player.position, 0);
    player.seek(player.duration + 50);
    assert.deepEqual(state(player.run), expected);
    assert.deepEqual(player.run.drain(), []);
    player.advance(1);
    assert.deepEqual(player.run.drain(), []);
    assert.deepEqual(state(r), expected);
  });
}

test('unavailable while running or beyond in-memory limits, no commands from arbitrary method names', () => {
  const r = new Run({mode:'daily',seed:10});
  const tape = new Tape(r);
  assert.equal(tape.player(),null);
  assert.equal(tape.add('advance',100),false);
  for (let i=0; i<=20000; i++) {
    const lane = i%2 ? 1 : -1;
    if (r.setLane(lane)) tape.add('setLane',lane);
  }
  r.advance(100);
  assert.equal(r.phase,'failed');
  assert.equal(tape.available,false);
  assert.equal(tape.player(),null);
});
