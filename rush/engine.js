import {models, homeomorphic} from '../special/rules.js';
import {daily} from './profile.js';

// All distances (including x and y) are in metres. Time is in seconds.
// No DOM, sound, animation frames or wall clock reads inside the simulation.
export const STAGE_LENGTH = 360;
export const LANE_WIDTH = 2.7;
export const GATES_PER_STAGE = 5;
const FINISH = STAGE_LENGTH * 3;
export const TICK_RATE = 120;
const STEP = 1 / TICK_RATE;
const JUMP_TIME = .86;
const RELICS = [
  {id:'shield', name:'별빛 방패', description:'다음 오답 한 번은 하트를 잃지 않아요.'},
  {id:'magnet', name:'별 자석', description:'바로 옆 레인의 별까지 모아요.'},
  {id:'battery', name:'번개 배터리', description:'부스트 에너지를 50% 더 충전해요.'}
];

// Independent, repeatable streams for the course and the opponent. Retrying a
// date (or a shared seed) never changes the gate positions or their options.
function randomStream(seed) {
  let n = 0;
  for (const ch of String(seed)) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function shuffle(values, random) {
  const result = values.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function course(mode, seed, section) {
  const random = randomStream(seed + '/' + section);
  const pick = a => a[Math.floor(random() * a.length)];
  const classes = [['sphere','egg'], ['torus','ovalTorus'], ['circle','ellipse'], ['segment','arc']];
  const ids = classes.flat();
  const targets = mode === 'practice' ? ['sphere','torus','circle','segment','ellipse']
    : shuffle([...classes.map(pick), pick(ids)], random);
  const repeated = targets.findIndex((v,i) => i && homeomorphic(v, targets[i-1]));
  if (repeated !== -1) {
    const other = (repeated + 1) % targets.length;
    [targets[repeated], targets[other]] = [targets[other], targets[repeated]];
  }
  // Each lane must be used, and none can solve a majority by itself.
  // In particular, simply idling down the centre can never win a daily.
  const lanes = [-1,0,1];
  const answers = shuffle([...lanes, ...shuffle(lanes, random).slice(0,2)], random);
  const items = [];
  const add = (type, distance, props) => items.push({id:section*100 + items.length, type, distance, ...props});
  let prev = 0;
  for (const [i, target] of targets.entries()) {
    // Exactly one positive match, one same-dimensional counterexample and one
    // cross-dimensional one. Always show a *different* model from the target.
    const answer = ids.find(id => id !== target && homeomorphic(id, target));
    const same = id => models[target].dimension === models[id].dimension;
    const near = pick(ids.filter(id => same(id) && !homeomorphic(target, id)));
    const far = pick(ids.filter(id => !same(id)));
    const options = shuffle([near, far], random);
    options.splice(answers[i] + 1, 0, answer);
    const at = (section - 1) * STAGE_LENGTH + 55 + i * 70;
    const lane = i === 0 && section === 1 ? 0 : pick([-1,0,1].filter(v => v !== prev));
    prev = lane;
    // No obstacle at the answer line. Jump along the star trail or step
    // around it, then use the clear stretch to choose the matching lane.
    for (const offset of [-43,-38,-33]) add('star', at + offset, {lane});
    add('hurdle', at - 30, {lane});
    add('star', at - 27, {lane});
    add('gate', at, {target, options});
  }
  return items;
}

const runner = () => ({
  distance:0, lane:0, x:0, y:0, jumpTime:0, speed:0, slow:0, hit:0, dash:0
});

function steer(p, dt) {
  const delta = p.lane * LANE_WIDTH - p.x;
  p.x += Math.sign(delta) * Math.min(Math.abs(delta), 18 * dt);
}

function tick(p, base, dt) {
  steer(p, dt);
  p.jumpTime = Math.max(0, p.jumpTime - dt);
  const t = p.jumpTime / JUMP_TIME;
  p.y = 4 * 1.55 * t * (1-t);
  p.dash = Math.max(0, p.dash - dt);
  p.slow = Math.max(0, p.slow - dt);
  p.hit = Math.max(0, p.hit - dt);
  const target = base * (p.slow > 0 ? .48 : p.dash > 0 ? 1.42 : 1);
  p.speed += (target - p.speed) * (1 - Math.exp(-dt * 10));
  p.distance += p.speed * dt;
}

function stumble(p, duration) {
  p.dash = 0;
  p.hit = .55;
  p.slow = duration;
}

const speedFor = section => Math.min(15, 10.5 + (section - 1) * 1.25);
const solution = gate => gate.options.findIndex(id => homeomorphic(gate.target, id)) - 1;

// A rival drives the same gates and hurdles on its own clock. It commits
// late so its lane isn't a reliable hint. There is no scripted finish order.
function makeRival(seed) {
  const random = randomStream('rival/' + seed);
  const route = [1,2,3].flatMap(section => course('cup', seed, section)).filter(item => item.type !== 'star');
  for (const item of route) {
    if (item.type === 'hurdle') {
      item.jump = random() < .83;
      item.boost = random() < .21;
    } else {
      const right = solution(item);
      item.lane = random() < .77 ? right : (right + (random() < .5 ? 2 : 3)) % 3 - 1;
    }
  }
  return {...runner(), speed:speedFor(1), route, index:0, correct:0};
}

function driveRival(p, dt) {
  const next = p.route[p.index];
  if (next) {
    const gap = next.distance - p.distance;
    if (gap < (next.type === 'gate' ? 7 : 27)) p.lane = next.lane;
    if (next.jump && gap <= p.speed * .41 && !p.jumpTime) p.jumpTime = JUMP_TIME;
  }
  const section = Math.floor(p.distance / STAGE_LENGTH) + 1;
  tick(p, speedFor(section) * 1.01, dt);
  if (next && p.distance >= next.distance) {
    if (next.type === 'gate') {
      if (p.lane === solution(next)) p.correct++;
      else stumble(p, 1.55);
    } else if (p.y < .5) stumble(p, .8);
    else if (next.boost) p.dash = 2.1;
    p.index++;
  }
}

export class Run {
  constructor({mode='cup', seed} = {}) {
    if (!['cup','daily','endless','practice'].includes(mode)) throw new Error('Unknown rush mode');
    this.mode = mode;
    this.seed = seed ?? (mode === 'daily' ? daily().seed : Math.floor(Math.random() * 1e9));
    Object.assign(this, runner());
    this.phase = 'running';
    this.section = 1;
    this.stageLength = STAGE_LENGTH;
    this.speed = this.baseSpeed;
    this.items = course(mode, this.seed, 1);
    this.rival = mode === 'cup' ? makeRival(this.seed) : null;
    this.hearts = 3;
    this.shield = this.stars = this.energy = this.score = 0;
    this.combo = this.bestCombo = this.correct = this.wrong = 0;
    this.time = this.accumulator = 0;
    this.won = this.waiting = this.committed = false;
    this.events = [];
    this.relics = [];
    this.history = [];
  }

  get stage() { return (this.section - 1) % 3 + 1; }
  get baseSpeed() { return this.mode === 'practice' ? 7.5 : speedFor(this.section); }
  get progress() { return (this.distance - (this.section - 1) * STAGE_LENGTH) / STAGE_LENGTH; }
  // At the finish, preserve the gap at the instant the first runner crossed.
  get lead() { return this.finishGap ?? (this.rival ? this.distance - this.rival.distance : 0); }
  get nextGate() { return this.items.find(i => i.type === 'gate' && !i.passed) ?? null; }
  get nextHurdle() { return this.items.find(i => i.type === 'hurdle' && !i.passed) ?? null; }
  get choices() {
    return this.phase === 'relic' ? RELICS.filter(r => !this.relics.includes(r.id)) : [];
  }
  drain() { return this.events.splice(0); }

  setLane(lane) {
    if (this.phase !== 'running' || this.committed || ![-1,0,1].includes(lane) || lane === this.lane) return false;
    this.lane = lane;
    this.events.push({type:'move', lane});
    return true;
  }
  move(direction) {
    return (direction === -1 || direction === 1) && this.setLane(this.lane + direction);
  }
  jump() {
    if (this.phase !== 'running' || this.waiting || this.committed || this.jumpTime > 0) return false;
    this.jumpTime = JUMP_TIME;
    this.events.push({type:'jump'});
    return true;
  }
  boost() {
    if (this.phase !== 'running' || this.waiting || this.committed || this.energy < 100 || this.dash > 0) return false;
    this.energy = this.slow = this.hit = 0;
    this.dash = 2.1;
    this.events.push({type:'boost'});
    return true;
  }
  confirm() {
    if (!this.waiting) return false;
    this.waiting = false;
    this.committed = true;
    this.speed = this.baseSpeed;
    return true;
  }
  choose(id) {
    if (!this.choices.some(relic => relic.id === id)) return false;
    this.relics.push(id);
    if (id === 'shield') this.shield = 1;
    this.nextSection();
    return true;
  }

  nextSection() {
    this.section++;
    this.phase = 'running';
    this.items = course(this.mode, this.seed, this.section);
  }

  charge(amount) {
    if (this.energy === 100) return;
    this.energy = Math.min(100, this.energy + amount * (this.relics.includes('battery') ? 1.5 : 1));
    if (this.energy === 100) this.events.push({type:'ready'});
  }

  passGate(gate) {
    this.committed = false;
    const selected = gate.options[this.lane + 1];
    const right = homeomorphic(gate.target, selected);
    const event = {
      type:right ? 'correct' : 'wrong', target:gate.target, selected,
      options:gate.options, lane:this.lane, answer:gate.options[solution(gate) + 1],
      distance:gate.distance, time:this.time, index:this.correct + this.wrong + 1, stage:this.stage,
      shielded:false, points:0
    };
    if (right) {
      this.correct++;
      this.combo++;
      this.bestCombo = Math.max(this.combo, this.bestCombo);
      event.points = 150 + 25 * Math.min(10, this.combo - 1);
      this.score += event.points;
    } else {
      this.wrong++;
      this.combo = 0;
      stumble(this, 1.55);
      if (this.shield) {
        this.shield--;
        event.shielded = true;
      } else if (this.mode !== 'practice') this.hearts--;
    }
    this.history.push(event);
    this.events.push(event);
    if (right) this.charge(20);
    if (this.hearts === 0) {
      this.phase = 'failed';
      this.events.push({type:'failed'});
    }
  }

  pass(item) {
    item.passed = true;
    // Use the requested lane on the crossing frame; visual easing never
    // overrules a last-moment key press. Jumping cannot skip a gate.
    if (item.type === 'gate') this.passGate(item);
    else if (item.type === 'star') {
      if (Math.abs(this.lane - item.lane) > (this.relics.includes('magnet') ? 1 : 0)) return;
      this.items.splice(this.items.indexOf(item), 1);
      const points = this.dash > 0 ? 20 : 10;
      this.score += points;
      this.stars++;
      this.events.push({type:'star', lane:item.lane, points});
      this.charge(5);
    } else if (item.lane === this.lane) {
      if (this.y >= .5 || this.dash > 0) this.events.push({type:'clear'});
      else {
        stumble(this, .8);
        this.events.push({type:'hit', shielded:false});
      }
    }
  }

  checkpoint() {
    if (this.mode === 'endless' || (this.mode === 'cup' && this.section < 3)) {
      this.hearts = Math.min(3, this.hearts + 1);
      this.events.push({type:'checkpoint', stage:this.stage});
      if (this.mode === 'endless') this.nextSection();
      else {
        this.phase = 'relic';
        this.events.push({type:'relic'});
      }
    } else {
      this.phase = 'finished';
      this.won = this.correct > this.wrong && (!this.rival || this.lead > 0);
      this.events.push({type:'finished', won:this.won});
    }
  }

  step() {
    this.time += STEP;
    const end = this.section * STAGE_LENGTH;
    tick(this, this.baseSpeed, STEP);
    const opponent = this.rival;
    if (opponent && opponent.distance < FINISH) {
      driveRival(opponent, STEP);
      if (this.distance >= FINISH || opponent.distance >= FINISH) {
        // Interpolate to the earlier crossing when both reach the line
        // within one fixed step. A tie never counts as an outright win.
        const rewind = Math.max((opponent.distance-FINISH)/opponent.speed, (this.distance-FINISH)/this.speed);
        this.finishGap = this.distance - opponent.distance - rewind * (this.speed - opponent.speed);
        opponent.distance = Math.min(FINISH, opponent.distance);
      }
    }
    if (this.mode === 'practice' && !this.committed && this.nextGate && this.nextGate.distance - this.distance <= 10) {
      this.distance = this.nextGate.distance - 10;
      this.waiting = true;
      this.speed = this.jumpTime = this.y = this.dash = 0;
      this.events.push({type:'wait'});
      return;
    }
    const next = this.items.find(item => !item.passed);
    if (next && next.distance <= this.distance) this.pass(next);
    while (this.items[0]?.distance < this.distance - 8) this.items.shift();
    if (this.distance >= end) {
      this.distance = end;
      this.checkpoint();
    }
  }

  advance(dt) {
    if (this.phase !== 'running' || !Number.isFinite(dt) || dt <= 0) return;
    if (this.waiting) {
      steer(this, dt);
      return;
    }
    this.accumulator += Math.min(dt, 120);
    while (this.accumulator + 1e-10 >= STEP) {
      this.accumulator -= STEP;
      this.step();
      if (this.waiting || this.phase !== 'running') {
        this.accumulator = 0;
        break;
      }
    }
  }
}
