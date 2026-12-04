// --- CLOSET ROLL sound foundation (task001, 2026-11-28; rework for v91) -
// BGM player (WebAudio, intro -> loop via AudioBufferSourceNode loop /
// loopStart / loopEnd) + SE registry + settings. Pages-only: the widget
// build replaces this whole file with a no-op stub (see build/bundle.py),
// so the widget stays silent and under 1MB. m4a files live outside the
// bundle as external assets under assets/sound/.
//
// Settings live in the shared `state` object (extras.js) and are saved by
// the existing save() (the same storage key as the other settings).
// BGM defaults ON, SE follows the existing 効果音 checkbox (default ON:
// v91 extras.js initialises state with sound:true - unchanged behaviour).
// Playback never starts before the first user gesture (autoplay policy):
// the first pointerdown/keydown creates + resumes the AudioContext and
// syncBgm() starts the track for the current screen.
// A missing audio file is always a silent no-op: load failures are cached
// as "missing" and never throw.
const FADE_MS = 300;
const BGM_TRACKS = {
  title: { file: 'assets/sound/bgm-title-introloop-v3.m4a', duration: 95.11, loopStart: 34.18, loopEnd: 95.11 },
  room: { file: 'assets/sound/bgm-room-introloop.m4a', duration: 79.97, loopStart: 30.16, loopEnd: 79.97 },
  battle: { file: 'assets/sound/bgm-battle-introloop.m4a', duration: 75.58, loopStart: 26.82, loopEnd: 75.58 }
};
// SE registry (11 formal ids, design/sound-prompts-v1.md + the answers
// note). The SE files do not exist yet: playSE(name) is the API +
// socket, and a name with no file plays nothing (no exception).
// open/close both fold into se-tap; judge splits by score at the call
// site (closetJudge: overall>=70 -> se-fanfare-high, else se-sting-low -
// the roomConsultBand 'good' boundary in room.js).
// task030 (v122): the three gacha ceremony SE (sound-prompts C) join
// the registry - se-charge-rise at charge start, se-reveal-flourish
// on the first reveal flip, se-ssr-fanfare on an SSR flip. v127:
// those three are UNWIRED again (user call 2026-12-01: the pull
// sounds only the tear) - the registry entries and files stay, so
// another scene can still use them. Their
// files are named in SE_FILES with full literal paths so the preview
// build's asset manifest picks them up for the Pages upload (seFile
// builds the other names dynamically, which the manifest cannot
// see); the files themselves ship as external Pages assets.
const SE_NAMES = ['se-tap', 'se-pouch', 'se-flip', 'se-sparkle', 'se-fanfare-high', 'se-sting-low', 'se-win', 'se-lose', 'se-heart', 'se-gift', 'se-page', 'se-charge-rise', 'se-reveal-flourish', 'se-ssr-fanfare', 'se-flip-n', 'se-flip-sr', 'se-flip-ssr-hit', 'se-ssr-fanfare-v2', 'se-count-tick', 'se-herald-sr', 'se-herald-ssr', 'se-herald-ur', 'se-peel-creak', 'se-flip-r', 'se-new-pop', 'se-count-land', 'se-complete', 'se-settle-soft'];
const SE_FILES = { 'se-charge-rise': 'assets/sound/se-charge-rise.mp3', 'se-reveal-flourish': 'assets/sound/se-reveal-flourish.mp3', 'se-ssr-fanfare': 'assets/sound/se-ssr-fanfare.mp3', 'se-pouch': 'assets/sound/se-pouch.mp3', 'se-tap': 'assets/sound/se-tap.mp3', 'se-page': 'assets/sound/se-page.mp3', 'se-heart': 'assets/sound/se-heart.mp3', 'se-sparkle': 'assets/sound/se-sparkle.mp3', 'se-flip-n': 'assets/sound/se-flip-n.mp3', 'se-flip-sr': 'assets/sound/se-flip-sr.mp3', 'se-flip-ssr-hit': 'assets/sound/se-flip-ssr-hit.mp3', 'se-ssr-fanfare-v2': 'assets/sound/se-ssr-fanfare-v2.mp3', 'se-count-tick': 'assets/sound/se-count-tick.mp3', 'se-gift': 'assets/sound/se-gift.mp3', 'se-win': 'assets/sound/se-win.mp3', 'se-fanfare-high': 'assets/sound/se-fanfare-high.mp3', 'se-herald-sr': 'assets/sound/se-herald-sr.mp3', 'se-herald-ssr': 'assets/sound/se-herald-ssr.mp3', 'se-herald-ur': 'assets/sound/se-herald-ssr.mp3', 'se-peel-creak': 'assets/sound/se-peel-creak.mp3', 'se-flip-r': 'assets/sound/se-flip-r.mp3', 'se-new-pop': 'assets/sound/se-new-pop.mp3', 'se-count-land': 'assets/sound/se-count-land.mp3', 'se-complete': 'assets/sound/se-complete.mp3', 'se-settle-soft': 'assets/sound/se-settle-soft.mp3' };
// v192: se-herald-ur is registered from day one but points at the
// SSR herald file - the UR herald's own material has not landed
// yet. When it does, this one mapping changes to
// 'assets/sound/se-herald-ur.mp3' and nothing else moves.
// v142 (dopamine design, design/dopamine-presentation-v1.md): the
// generated ceremony voices join the registry - se-flip-n (the N/R
// flip base, replacing the synthesized flip voice), se-flip-sr (SR
// flip: paper + harp + silk), se-flip-ssr-hit (SSR landing hit),
// se-ssr-fanfare-v2 (SSR fanfare, ducks the BGM), se-count-tick
// (total count-up loop, pitch-stepped by playbackRate). The UI kit
// (se-tap / se-page / se-heart / se-sparkle) also gains real files -
// trimmed ElevenLabs takes replacing the old synthesized blips;
// their ids are unchanged, so every existing call site just starts
// sounding. All nine new files are named literally above so the
// preview build's asset manifest ships them as Pages assets.
// v165 (dopamine design, sections 3/5): the second wave of
// generated voices joins the registry - se-herald-sr /
// se-herald-ssr (the charge's tier determination, SR+ only and
// quiet - a sign that sounds every time is worth nothing),
// se-peel-creak (the tear's progress loop, gain/pitch follow the
// front), se-flip-r (R's own flip: paper + one silver bell -
// cue() is now only the no-audio fallback at the call site),
// se-new-pop (the NEW stamp landing), se-count-land (the total's
// landing note), se-complete (the all-revealed glissando) and
// se-settle-soft (the consultation's low-score settle, replacing
// se-sting-low at that one call site). The v2 takes of
// se-ssr-fanfare-v2 / se-count-tick and the first real files for
// se-gift / se-win / se-fanfare-high (registered since task001
// but missing until now - those call sites were silent) ship in
// the same pass; their ids and call sites are unchanged.
// se-seal-break is deliberately NOT registered: its moment (the
// seal cracking) was retired with the crack演出 in this version,
// so the file stays unshipped in design/sound-incoming/.
function seFile(name) { return SE_FILES[name] || 'assets/sound/' + name + '.mp3'; }

// --- settings (shared `state`, extras.js) ---
function clamp01(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; }
function bgmEnabled() { try { return typeof state === 'undefined' || !state || state.bgm !== false; } catch { return true; } }
function bgmVolume() { try { return (typeof state !== 'undefined' && state && state.bgmVol != null) ? clamp01(state.bgmVol) : 0.15; } catch { return 0.15; } } // v122: the DEFAULT drops 0.4 -> 0.25; v127: -> 0.15 (user: quieter still, 2026-12-01); a saved setting always wins
function seEnabled() { try { return !!(typeof state !== 'undefined' && state && state.sound); } catch { return false; } }
function seVolume() { try { return (typeof state !== 'undefined' && state && state.seVol != null) ? clamp01(state.seVol) : 0.8; } catch { return 0.8; } }

// --- track selection (pure): the BGM follows the TAB (v144) -
// gacha/catalog/mypage -> title, closet (ミレイの部屋) -> room,
// battle -> battle. An active duel is battle on any view. ---
// v91: there is NO `battle` global. An active duel is the battle-ui.js
// round state: btlRound is set by battleStartRound() and cleared by
// battleDiscardRound(); btlMatch (matching) and btlClash (the face-off)
// only exist inside a round. battleMode() is NOT a duel detector - it
// always returns 'ALL', the duel MODE. The battle track is therefore
// picked from the real round state, never from a fabricated global.
function battleActive() {
  try { if (typeof btlRound !== 'undefined' && btlRound) return true; } catch {}
  try { if (typeof btlMatch !== 'undefined' && btlMatch) return true; } catch {}
  try { if (typeof btlClash !== 'undefined' && btlClash) return true; } catch {}
  return false;
}
function trackForView(view, inBattle) {
  if (inBattle) return 'battle';
  if (view === 'closet') return 'room';
  // v144: the battle TAB wears the battle track from the moment it
  // is shown - until now it kept the title track until a duel
  // existed, and nothing re-called syncBgm at round start/end, so
  // the switch the tab model promised never actually happened.
  if (view === 'battle') return 'battle';
  return 'title';
}
function desiredBgmTrack() {
  let view = 'home';
  try { if (typeof navState !== 'undefined' && navState && navState.view) view = navState.view; } catch {}
  return trackForView(view, battleActive());
}

// --- AudioContext: reuse the shared one from extras.js when it exists
// (created there on first click while SE is on); otherwise create our own
// only after a user gesture (unlockSound). Never create one speculatively:
// a context created before a gesture stays suspended and silent. ---
let soundCtx = null;
let soundUnlocked = false;
function getCtx(create) {
  try {
    if (typeof audioContext !== 'undefined' && audioContext) return audioContext;
  } catch {}
  if (soundCtx) return soundCtx;
  if (!create) return null;
  try {
    if (typeof window === 'undefined' || !window) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    soundCtx = new AC();
  } catch { return null; }
  return soundCtx;
}
function unlockSound() {
  if (!bgmEnabled() && !seEnabled()) return;
  const ctx = getCtx(true);
  if (!ctx) return;
  try {
    // v143: resume WHATEVER the state - iOS parks the context in
    // 'interrupted' (the lock screen, a call, Siri, a tab
    // switch), which the old suspended-only check never revived:
    // once interrupted, every sound stayed dead until a reload
    // (user report 2026-12-01). A resume() on a running context
    // is a harmless no-op, so every gesture simply tries.
    if (typeof ctx.resume === 'function') {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {}
  soundUnlocked = true;
  // v142: warm the ceremony voices at the first gesture, so a flip
  // never waits on the network for its sound (the UI voices load on
  // first use via playSE's pending-play instead).
  if (seEnabled()) for (const n of ['se-flip-n', 'se-flip-r', 'se-flip-sr', 'se-flip-ssr-hit', 'se-ssr-fanfare-v2', 'se-count-tick']) loadSe(n);
  syncBgm();
}
if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
  document.addEventListener('pointerdown', unlockSound, true);
  document.addEventListener('keydown', unlockSound, true);
  // v143: coming back to the tab is itself a revival moment -
  // the interruption usually happened while the game was away,
  // so resume (and re-sync the BGM, inside unlockSound) the
  // moment the page is visible again, no gesture needed.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockSound(); });
}

// --- BGM playback ---
let playing = { track: null, src: null, gain: null, ctx: null, token: 0 };
let pendingTrack = null;
const bgmBuffers = {}; // track -> AudioBuffer | null (null = missing/failed)
const bgmLoading = {}; // track -> Promise
let bgmMasterNode = null, bgmMasterCtx = null;
// task030 (v122): the charge duck - while the pack charges, the BGM
// dips under the ceremony SE (setBgmDuck(true) at openPack, false at
// the reveal handover / finish / abort). One factor on the master
// gain, applied through applyBgmVolume so it never fights the
// settings slider (the target is always bgmVolume() * duck).
let bgmDuckFactor = 1;
function setBgmDuck(on) { bgmDuckFactor = on ? 0.45 : 1; applyBgmVolume(); }
// v142: the SSR fanfare duck is a SEPARATE, gentler factor (design
// section 5: the BGM dips to 60-70% under the fanfare) that multiplies
// with the charge duck instead of replacing it - the two moments never
// overlap, but neither may cancel the other.
let bgmFanfareDuck = 1;
function setFanfareDuck(on) { bgmFanfareDuck = on ? 0.65 : 1; applyBgmVolume(); }
// v153: the hush duck - in the beat before an SSR ceremony the
// room goes quiet, so a third, deeper factor (the BGM all but
// leaves, 0.12) multiplies in with the others. spring-fx owns
// the timing: it raises the hush as the lead-in starts and
// releases it the moment the ceremony itself begins, so the
// fanfare lands in a room that has just been silent.
let bgmHushDuck = 1;
function setHushDuck(on) { bgmHushDuck = on ? 0.12 : 1; applyBgmVolume(); }
function bgmDuckTotal() { return bgmDuckFactor * bgmFanfareDuck * bgmHushDuck; }
function bgmMaster(ctx) {
  if (bgmMasterNode && bgmMasterCtx === ctx) return bgmMasterNode;
  bgmMasterNode = ctx.createGain();
  bgmMasterNode.gain.value = bgmVolume() * bgmDuckTotal();
  bgmMasterNode.connect(ctx.destination);
  bgmMasterCtx = ctx;
  return bgmMasterNode;
}
function applyBgmVolume() {
  if (!bgmMasterNode || !bgmMasterCtx) return;
  try {
    const t = bgmMasterCtx.currentTime;
    bgmMasterNode.gain.setValueAtTime(bgmMasterNode.gain.value, t);
    bgmMasterNode.gain.linearRampToValueAtTime(bgmVolume() * bgmDuckTotal(), t + 0.1);
  } catch {}
}
function loadBgmBuffer(track) {
  if (bgmBuffers[track] !== undefined) return Promise.resolve(bgmBuffers[track]);
  if (bgmLoading[track]) return bgmLoading[track];
  const def = BGM_TRACKS[track];
  const p = (typeof fetch === 'function' ? fetch(def.file) : Promise.reject(new Error('no fetch')))
    .then(r => { if (!r || !r.ok) throw new Error('bgm fetch failed'); return r.arrayBuffer(); })
    .then(ab => { const ctx = getCtx(false); if (!ctx) throw new Error('no audio context'); return ctx.decodeAudioData(ab); })
    .then(buf => { bgmBuffers[track] = buf; delete bgmLoading[track]; return buf; })
    .catch(() => { bgmBuffers[track] = null; delete bgmLoading[track]; return null; });
  bgmLoading[track] = p;
  return p;
}
function fadeOutCurrent() {
  const cur = playing;
  playing = { track: null, src: null, gain: null, ctx: null, token: 0 };
  pendingTrack = null;
  if (!cur || !cur.src) return;
  const src = cur.src, g = cur.gain, ctx = cur.ctx;
  try {
    const t = ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + FADE_MS / 1000);
  } catch {}
  setTimeout(() => { try { src.stop(); } catch {} try { src.disconnect(); } catch {} }, FADE_MS + 80);
}
function startTrack(track) {
  pendingTrack = track;
  loadBgmBuffer(track).then(buf => {
    if (pendingTrack !== track) return; // superseded by a newer switch
    pendingTrack = null;
    if (!buf) return; // missing file: stay silent, never throw
    const ctx = getCtx(false);
    if (!ctx || ctx.state !== 'running') return;
    if (!bgmEnabled() || desiredBgmTrack() !== track) return; // stale
    if (playing.track === track) return;
    const def = BGM_TRACKS[track];
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = def.loopStart;
      src.loopEnd = def.loopEnd;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(bgmMaster(ctx));
      src.start(0);
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + FADE_MS / 1000);
      playing = { track, src, gain: g, ctx, token: (playing.token || 0) + 1 };
    } catch {}
  }).catch(() => {});
}
// Re-evaluate the BGM for the current screen. Called from extras.js
// applyView() (view switches) and game.js finish() (result settles).
// Idempotent: a switch to the same track only refreshes the volume.
function syncBgm() {
  const want = bgmEnabled() ? desiredBgmTrack() : null;
  if (!want) { fadeOutCurrent(); return; }
  if (playing.track === want) { applyBgmVolume(); return; }
  const ctx = getCtx(false);
  if (!ctx || ctx.state !== 'running') return; // waits for first-gesture unlock
  fadeOutCurrent();
  startTrack(want);
}

// --- SE ---
const seBuffers = {}; // name -> AudioBuffer | null (null = missing/failed)
const seLoading = {}; // name -> Promise
// v127: per-SE gain trims on top of the SE volume. se-pouch (the
// pack tear - the one sound the pull makes now) sits a little
// lower than the other SE: present over the ducked BGM, never
// forward (user call 2026-12-01: quieter overall).
const SE_GAIN = { 'se-pouch': 0.7, 'se-flip-n': 1.15, 'se-flip-sr': 1.0, 'se-flip-ssr-hit': 1.0, 'se-ssr-fanfare-v2': 1.0, 'se-count-tick': 0.5, 'se-tap': 0.9, 'se-page': 0.9, 'se-heart': 0.9, 'se-sparkle': 1.1, 'se-herald-sr': 0.6, 'se-herald-ssr': 0.7, 'se-herald-ur': 0.7, 'se-peel-creak': 0.8, 'se-flip-r': 1.0, 'se-new-pop': 0.9, 'se-count-land': 0.9, 'se-complete': 0.9, 'se-settle-soft': 0.9 };
// v142 gains (measured against the pouch, the ceremony's reference
// voice at RMS -21dB under seVolume): the generated files arrive at
// RMS -18..-28dB in their active regions. The flip base gets a small
// lift (1.15) so the paper reads under the ducked BGM; the SSR hit
// and fanfare stay at full weight (1.0) - their thickness comes from
// the fanfare duck, not from out-shouting the mix (design section 2:
// win by layers, not by volume). The count tick sits at 0.5: it is a
// texture under the numbers, present but never forward. The trimmed
// UI voices sit at 0.9, a shade under the ceremony voices.
function playSeBuffer(ctx, buf, name) { playSeBufferEx(ctx, buf, name, null); }
function playSeBufferEx(ctx, buf, name, opts) {
  if (!ctx || !buf || ctx.state !== 'running') return null;
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (opts && opts.rate && src.playbackRate) src.playbackRate.value = opts.rate;
    src.loop = !!(opts && opts.loop);
    const g = ctx.createGain();
    g.gain.value = seVolume() * (SE_GAIN[name] || 1);
    src.connect(g);
    g.connect(ctx.destination);
    src.start(0);
    return { src, gain: g };
  } catch { return null; }
}
// One loader for every SE consumer (one-shots, the flip voices, the
// count loop, the unlock preload): fetch+decode once, cache the
// buffer (or null for missing), and fire any play that was requested
// while the file was in flight (the v142 pending-play flag - the
// first flip of a session must not wait a beat for its voice).
const sePendingPlay = {}; // name -> true while a play waits on the load
function loadSe(name) {
  if (seBuffers[name] !== undefined) return;
  if (seLoading[name]) return;
  const ctx = getCtx(false);
  seLoading[name] = (typeof fetch === 'function' ? fetch(seFile(name)) : Promise.reject(new Error('no fetch')))
    .then(r => { if (!r || !r.ok) throw new Error('se fetch failed'); return r.arrayBuffer(); })
    .then(ab => { const c = getCtx(false) || ctx; if (!c) throw new Error('no audio context'); return c.decodeAudioData(ab); })
    .then(buf => {
      seBuffers[name] = buf;
      delete seLoading[name];
      if (sePendingPlay[name]) { delete sePendingPlay[name]; if (seEnabled()) playSeBuffer(getCtx(false), buf, name); }
    })
    .catch(() => { seBuffers[name] = null; delete seLoading[name]; delete sePendingPlay[name]; });
}
// Returns true when the request was accepted (known name, SE on, audio
// live); false when unknown / disabled / no audio context / file missing.
// A missing file is a silent no-op and never throws.
function playSE(name) {
  if (!SE_NAMES.includes(name)) return false;
  if (!seEnabled()) return false;
  const ctx = getCtx(false);
  if (!ctx || ctx.state !== 'running') return false;
  if (seBuffers[name] === null) return false;
  if (seBuffers[name]) { playSeBuffer(ctx, seBuffers[name], name); return true; }
  sePendingPlay[name] = true;
  loadSe(name);
  return true;
}
// v142: the flip voice, layered by tier (design section 3 - the layer
// count IS the rank, so the ear reads the tier before the eye does):
// N = the paper base (se-flip-n), R = its own take with one silver
// bell (se-flip-r, v165 - until it landed, cue() stood in for the
// bell at the call site), SR = the harp file (its own flip + harp +
// silk are one take - the plain paper under it would double the
// attack) plus, v145, one silk sparkle scheduled onto its landing,
// SSR = paper base + the fanfare from the flip's first
// frame, the velvet hit scheduled onto the landing frame (landMs,
// caller-measured: the spring's face-up moment, section 10 - landing
// frames sync absolutely) and the BGM ducked under the fanfare for
// its full 4s swell.
function playFlipSE(tier, landMs) {
  if (!seEnabled()) return false;
  const ctx = getCtx(false);
  if (!ctx || ctx.state !== 'running') return false;
  if (tier >= 3) {
    playSE('se-flip-n');
    playSE('se-ssr-fanfare-v2');
    if (tier >= 4) playSE('se-herald-ur'); // v192: the UR flip adds the herald voice on top of the SSR stack - one more layer, same rule
    setFanfareDuck(true);
    setTimeout(() => setFanfareDuck(false), 4200);
    const delay = Math.max(0, (landMs || 700) - 20);
    setTimeout(() => { playSE('se-flip-ssr-hit'); }, delay);
    return true;
  }
  if (tier === 2) { const ok = playSE('se-flip-sr'); setTimeout(() => { playSE('se-sparkle'); }, Math.max(0, (landMs || 672) - 20)); return ok; } // v145: a silk sparkle lands with the SR face - the layer count is the rank
  if (tier === 1) return playSE('se-flip-r'); // v165: R's own voice (paper + one silver bell in a single take)
  return playSE('se-flip-n');
}
// v142: the count-up tick (design sections 3/9 #7): the champagne
// fizz loops while the total spins, climbing a pentatonic ladder
// (0,+2,+4,+7,+9,+12 semitones) one step per flip - the closer the
// count gets to done, the higher it sings. Stops with a short fade
// the moment the count lands; a 4s watchdog stops it even if a
// landing hook is ever missed.
const TICK_STEPS = [0, 2, 4, 7, 9, 12];
let tickVoice = null, tickStep = 0, tickWatchdog = null;
function countTickStart() {
  if (!seEnabled()) return;
  const ctx = getCtx(false);
  if (!ctx || ctx.state !== 'running') return;
  if (tickVoice) { // already fizzing: this flip just climbs a step
    tickStep = Math.min(TICK_STEPS.length - 1, tickStep + 1);
    try { if (tickVoice.src.playbackRate) tickVoice.src.playbackRate.value = Math.pow(2, TICK_STEPS[tickStep] / 12); } catch {}
    armTickWatchdog();
    return;
  }
  const buf = seBuffers['se-count-tick'];
  if (!buf) { if (seBuffers['se-count-tick'] === undefined) loadSe('se-count-tick'); return; }
  tickStep = 0;
  tickVoice = playSeBufferEx(ctx, buf, 'se-count-tick', { loop: true });
  armTickWatchdog();
}
function armTickWatchdog() {
  if (tickWatchdog) clearTimeout(tickWatchdog);
  tickWatchdog = setTimeout(() => countTickStop(), 4000);
}
function countTickStop() {
  if (tickWatchdog) { clearTimeout(tickWatchdog); tickWatchdog = null; }
  if (!tickVoice) return;
  const v = tickVoice; tickVoice = null; tickStep = 0;
  try {
    const ctx = getCtx(false); const t = ctx ? ctx.currentTime : 0;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + 0.06);
    setTimeout(() => { try { v.src.stop(); } catch {} }, 90);
  } catch { try { v.src.stop(); } catch {} }
}
// v165: the peel creak (design sections 3/7 #2): a looped paper-
// tear texture that rides the tear front - applyPeel reports the
// front's progress f on every move, and the voice follows it
// (gain swells and pitch climbs as the tear advances). It is a
// hand-driven sound, so it must never outlive the hand: a 400ms
// watchdog stops it when the reports stop (the count tick's
// pattern, tightened - a held-still front goes silent), and
// peelCreakStop ends it at completion / reseal.
let creakVoice = null, creakWatchdog = null;
// v173 (design section 9 #2's sound column): the tear's
// upgrade window has a voice of its own - at the instant the
// leaking light climbs a tier, the creak's pitch steps up one
// notch (x1.12) and rides there for a breath (~700ms) before
// the front's own reports settle it back onto the progress
// curve. peelCreakPromote stamps the window; peelCreakSet
// honours it on every report, so the step survives the hand's
// next move instead of being overwritten by it.
let creakLastF = 0, creakStepAt = 0;
function peelCreakSet(f) {
  if (!seEnabled()) return;
  const ctx = getCtx(false);
  if (!ctx || ctx.state !== 'running') return;
  creakLastF = Math.max(0, Math.min(1, f));
  const g = seVolume() * (SE_GAIN['se-peel-creak'] || 1) * (0.15 + 0.85 * creakLastF);
  if (!creakVoice) {
    const buf = seBuffers['se-peel-creak'];
    if (!buf) { if (seBuffers['se-peel-creak'] === undefined) loadSe('se-peel-creak'); return; }
    creakVoice = playSeBufferEx(ctx, buf, 'se-peel-creak', { loop: true });
    if (!creakVoice) return;
  }
  try {
    creakVoice.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.03);
    if (creakVoice.src.playbackRate) creakVoice.src.playbackRate.setTargetAtTime((0.9 + 0.3 * creakLastF) * (Date.now() - creakStepAt < 700 ? 1.12 : 1), ctx.currentTime, 0.03);
  } catch {}
  if (creakWatchdog) clearTimeout(creakWatchdog);
  creakWatchdog = setTimeout(() => peelCreakStop(), 400);
}
function peelCreakPromote() {
  creakStepAt = Date.now(); // the window is stamped even if the voice has not started - the first report inside it rides stepped
  if (!creakVoice || !creakVoice.src || !creakVoice.src.playbackRate) return;
  const ctx = getCtx(false); if (!ctx) return;
  try { creakVoice.src.playbackRate.setTargetAtTime((0.9 + 0.3 * creakLastF) * 1.12, ctx.currentTime, 0.02); } catch {}
}
function peelCreakStop() {
  creakStepAt = 0; // v173: a stopped voice leaves no promotion window behind for the next draw
  if (creakWatchdog) { clearTimeout(creakWatchdog); creakWatchdog = null; }
  if (!creakVoice) return;
  const v = creakVoice; creakVoice = null;
  try {
    const ctx = getCtx(false); const t = ctx ? ctx.currentTime : 0;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + 0.05);
    setTimeout(() => { try { v.src.stop(); } catch {} }, 80);
  } catch { try { v.src.stop(); } catch {} }
}

// --- settings UI wiring (called from extras.js initExtras) ---
function initSound() {
  try {
    const bgmEl = (typeof byId === 'function') ? byId('bgm') : null;
    if (bgmEl) {
      bgmEl.checked = bgmEnabled();
      bgmEl.onchange = e => { try { state.bgm = e.target.checked; if (typeof save === 'function') save(); } catch {} syncBgm(); };
    }
    const bv = (typeof byId === 'function') ? byId('bgmVol') : null;
    if (bv) {
      bv.value = Math.round(bgmVolume() * 100);
      bv.oninput = e => { try { state.bgmVol = clamp01(Number(e.target.value) / 100); if (typeof save === 'function') save(); } catch {} applyBgmVolume(); };
    }
    const sv = (typeof byId === 'function') ? byId('seVol') : null;
    if (sv) {
      sv.value = Math.round(seVolume() * 100);
      sv.oninput = e => { try { state.seVol = clamp01(Number(e.target.value) / 100); if (typeof save === 'function') save(); } catch {} };
    }
  } catch {}
  syncBgm();
}
function soundStatus() {
  let ctx = null;
  try { ctx = getCtx(false); } catch {}
  return { track: playing.track, playing: !!playing.src, bgmOn: bgmEnabled(), bgmVol: bgmVolume(), seOn: seEnabled(), seVol: seVolume(), unlocked: soundUnlocked, ctxState: ctx ? ctx.state : null };
}
