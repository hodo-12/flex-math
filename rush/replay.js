import {Run, TICK_RATE} from './engine.js';

// Keep one run in memory. Only successful commands need recording because all
// course, race and collision decisions use the same fixed simulation ticks.
const LIMIT = 30 * 60 * TICK_RATE;
const MAX_INPUTS = 20_000;
const INTERVAL = 30 * TICK_RATE;
const tickOf = seconds => Math.round(seconds * TICK_RATE);
const INPUTS = new Set(['setLane','move','jump','boost','confirm','choose']);

export class Tape {
  constructor(run) {
    this.run = run;
    this.commands = [];
  }

  // Call immediately *after* the equivalent Run method returns true.
  add(method, arg) {
    if (!this.commands || !INPUTS.has(method)) return false;
    const tick = tickOf(this.run.time);
    if (tick > LIMIT || this.commands.length >= MAX_INPUTS) {
      this.commands = null;
      return false;
    }
    const command = {tick, method, arg};
    // Practice can ease sideways while time is frozen. Capture the actual
    // presentation position at confirmation, skipping only the human wait.
    if (method === 'confirm') command.x = this.run.x;
    this.commands.push(command);
    return true;
  }

  get available() {
    return !!this.commands && tickOf(this.run.time) <= LIMIT &&
      (this.run.phase === 'finished' || this.run.phase === 'failed');
  }

  player() {
    return this.available ? new Playback(this.run, this.commands.slice()) : null;
  }
}

class Playback {
  constructor(source, commands) {
    this.commands = commands;
    this.config = {mode:source.mode, seed:source.seed};
    this.duration = tickOf(source.time) / TICK_RATE;
    this.position = 0;
    this.tick = this.index = 0;
    this.checkpoints = new Map();
    this.run = new Run(this.config);
    this.advance(0); // Include pre-start lane changes on the first frame.
  }

  get ended() { return this.position >= this.duration; }

  // Cache a sparse set of snapshots as we watch. Event queues are transient
  // sound/FX instructions, never part of a restored state.
  checkpoint() {
    if (!this.checkpoints.has(this.tick)) {
      const state = structuredClone({...this.run, events:[]});
      this.checkpoints.set(this.tick, {state, index:this.index});
    }
  }

  advance(dt) {
    if (!Number.isFinite(dt) || dt < 0) return this.run;
    this.position = Math.min(this.position + dt, this.duration);
    const end = tickOf(this.position);
    while (true) {
      while (this.commands[this.index]?.tick === this.tick) {
        const {method, arg, x} = this.commands[this.index++];
        this.run[method](arg);
        if (method === 'confirm') this.run.x = x;
      }
      if (this.tick && this.tick % INTERVAL === 0) this.checkpoint();
      if (this.tick >= end) break;
      const nextCheckpoint = (Math.floor(this.tick / INTERVAL) + 1) * INTERVAL;
      const tick = Math.min(end, nextCheckpoint, this.commands[this.index]?.tick ?? end);
      this.run.advance((tick - this.tick) / TICK_RATE);
      this.tick = tick;
    }
    return this.run;
  }

  seek(seconds) {
    if (!Number.isFinite(seconds)) return this.run;
    const target = Math.min(this.duration, Math.max(0, seconds));
    const tick = Math.floor(tickOf(target) / INTERVAL) * INTERVAL;
    const saved = this.checkpoints.get(tick);
    if (saved || target < this.position) {
      this.run = new Run(this.config);
      this.tick = saved ? tick : 0;
      this.index = saved ? saved.index : 0;
      if (saved) Object.assign(this.run, structuredClone(saved.state));
      this.position = this.tick / TICK_RATE;
    }
    this.advance(Math.max(0, target - this.position));
    this.run.drain();
    return this.run;
  }
}
