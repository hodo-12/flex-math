// A profile lives on this device. Save scores and cosmetic IDs only, never
// the Run itself (it holds the whole course, answer log and animation state).
const KEY = 'flex-math.rush.v1';
const MODES = ['cup', 'daily', 'endless', 'practice'];
const XP_PER_LEVEL = 200;
export const DAILY_BONUS = 100;
export const BADGES = [
  {id:'rookie', name:'별빛 루키', color:'#58eaff', description:'처음부터 사용 가능'},
  {id:'finder', name:'모양 탐정', color:'#a4fc77', description:'첫 정답 게이트 통과'},
  {id:'combo', name:'콤보 요정', color:'#ff82c6', description:'5연속 정답 달성'},
  {id:'crown', name:'컵 챔피언', color:'#ffcf52', description:'컵 대회에서 우승'},
  {id:'perfect', name:'오늘의 에이스', color:'#fff5e3', description:'오늘의 도전에서 5문제 모두 정답'},
  {id:'voyager', name:'은하 여행자', color:'#bd92ff', description:'무한 모드 한 판에서 10문제 이상 정답'}
];

// KST has a fixed UTC+9 offset. Use the same day in every browser timezone.
export function daily(now = Date.now()){
  const date = new Date(+now + 9 * 3600000).toISOString().slice(0,10);
  return {date, seed:Number(date.replaceAll('-', ''))};
}

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
function normalize(raw){
  const scores = {cup:0, endless:0, practice:0};
  for(const mode of Object.keys(scores)) scores[mode] = count(raw?.scores?.[mode]);
  // Keep separate entries so a run that starts before midnight can finish
  // after today's first run in another tab without replacing today's record.
  const days = {};
  for(const date of Object.keys(raw?.days ?? {}).filter(isDate).sort().slice(-7)){
    const entry = raw.days[date];
    days[date] = {score:count(entry?.score), done:entry?.done === true};
  }
  const recent = Array.isArray(raw?.recent) ? raw.recent
    .filter(r => MODES.includes(r?.mode) && isDate(r.date)).slice(0,5)
    .map(r => ({mode:r.mode, score:count(r.score), won:r.won === true, date:r.date})) : [];
  const ids = Array.isArray(raw?.badges) ? raw.badges : [];
  const badges = BADGES.filter(b => b.id === 'rookie' || ids.includes(b.id)).map(b => b.id);
  const equipped = badges.includes(raw?.equipped) ? raw.equipped : 'rookie';
  return {scores, days, recent, badges, equipped, xp:count(raw?.xp), runs:count(raw?.runs)};
}

export class Profile {
  constructor(storage, clock = Date.now){
    this.clock = clock;
    this.results = new WeakMap();
    this.data = normalize(null);
    try { this.storage = storage === undefined ? globalThis.localStorage : storage; }
    catch { this.storage = null; }
    this.persisted = !!this.storage;
    this.refresh();
  }
  refresh(){
    if(!this.persisted) return;
    let raw;
    try { raw = this.storage.getItem(KEY); }
    catch { this.persisted = false; return; }
    try { this.data = normalize(JSON.parse(raw)); }
    catch { /* An unreadable save can be replaced at the next result. */ }
  }
  save(){
    if(!this.persisted) return;
    try { this.storage.setItem(KEY, JSON.stringify(this.data)); }
    catch { this.persisted = false; } // Keep this session's progress in memory.
  }
  get today(){ return daily(this.clock()).date; }
  get dailyDone(){ return this.data.days[this.today]?.done ?? false; }
  get best(){ return {...this.data.scores, daily:this.data.days[this.today]?.score ?? 0}; }
  get runs(){ return this.data.runs; }
  get xp(){ return this.data.xp; }
  get level(){ return 1 + Math.floor(this.xp / XP_PER_LEVEL); }
  get progress(){ return (this.xp % XP_PER_LEVEL) / XP_PER_LEVEL; }
  get next(){ return XP_PER_LEVEL - (this.xp % XP_PER_LEVEL); }
  get recent(){ return this.data.recent; }
  get badges(){ return this.data.badges; }
  get equipped(){ return BADGES.find(b => b.id === this.data.equipped); }
  equip(id){
    this.refresh();
    if(!this.badges.includes(id)) return false;
    this.data.equipped = id;
    this.save();
    return true;
  }
  record(run, date = this.today){
    if(this.results.has(run)) return this.results.get(run);
    if(!MODES.includes(run?.mode) || !['finished','failed'].includes(run.phase) || !isDate(date)){
      throw new Error('Expected a completed run and its starting date');
    }
    this.refresh(); // Pick up another tab's completed daily before awarding XP.
    const {mode} = run;
    const score = count(run.score), correct = count(run.correct);
    const won = run.phase === 'finished' && run.won === true;
    const day = this.data.days[date] ?? {score:0,done:false};
    const prior = mode === 'daily' ? day.score : this.data.scores[mode];
    const best = Math.max(prior, score);
    const dailyBonus = mode === 'daily' && won && !day.done ? DAILY_BONUS : 0;
    if(mode === 'daily'){
      this.data.days[date] = {score:best, done:day.done || won};
      if(Object.keys(this.data.days).length > 7) delete this.data.days[Object.keys(this.data.days).sort()[0]];
    } else this.data.scores[mode] = best;

    const crown = mode === 'cup' && won;
    const earned = {
      finder:correct > 0, combo:count(run.bestCombo) >= 5, crown,
      perfect:mode === 'daily' && won && correct === 5 && run.wrong === 0,
      voyager:mode === 'endless' && correct >= 10
    };
    const unlocked = BADGES.filter(b => earned[b.id] && !this.badges.includes(b.id));
    this.badges.push(...unlocked.map(b => b.id));
    const oldLevel = this.level;
    const xp = correct * 20 + count(run.stars) + (crown ? 100 : 0) + dailyBonus;
    this.data.xp += xp;
    this.data.runs++;
    this.recent.unshift({mode, score, won, date});
    this.recent.length = Math.min(5, this.recent.length);
    const result = {xp, dailyBonus, levelUp:this.level > oldLevel, unlocked, newBest:best > prior, best};
    this.results.set(run, result);
    this.save();
    return result;
  }
}
