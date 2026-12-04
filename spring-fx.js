// --- task007: GSAP spring effects (Pages-only) ---
// Spring physics for the gacha ceremony, layered OVER the existing
// CSS ceremony - never instead of it. The pouch opening ceremony
// (CSS packOpenFx / the authored pouch APNG), the flip timing
// (480/580/700ms ladder, tap to advance) and the result layout
// are all unchanged; GSAP only adds tap response and spring
// easing to the motion that is already there.
//
// Fallback: every entry point is guarded by gsapFxOn(). No GSAP
// (the widget build strips both the GSAP script tag and this
// file; a failed load leaves window.gsap undefined), quiet mode
// (state.quiet) or prefers-reduced-motion all fall back to the
// current CSS behaviour. A tween that runs always clears its
// own inline styles on completion (including the individual
// translate/rotate/scale/display properties GSAP 3.12 can write
// while measuring), so the DOM's final state is identical with
// GSAP on and off - that is what test-gsap-fx.js pins in jsdom.
//
// Load order (index.html): gsap.min.js, then this file, then
// game.js. This file uses document.getElementById directly -
// byId lives in game.js, which loads after it.
function gsapFxOn(){
  try{
    if(typeof window==='undefined'||!window.gsap||typeof window.gsap.to!=='function')return false;
    if(typeof gentle==='function'&&gentle())return false;
    if(typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
    return true;
  }catch(e){return false;}
}
// --- 1. pouch tap: immediate squash + elastic return ---
// The press spring lives on the pouch image, not #pack: #pack
// carries a CSS transition + the charging lift animation, while
// the image has no transform animation on the home layer. During
// the opening the CSS packOpenFx (or the pouch APNG) takes over
// the image's transform, so the return spring hands over to the
// ceremony there - the sink itself is always visible, because it
// starts on pointerdown, before openPack runs.
function springPouchPress(){
  try{
    if(typeof document==='undefined'||typeof document.getElementById!=='function')return false;
    var pk=document.getElementById('pack');
    var img=document.getElementById('packPouchImg');
    if(!pk||!img||typeof pk.addEventListener!=='function')return false;
    // v143: the press spring is a HOME gesture only - the same
    // #pack element is the peel's stage once a draw starts, and
    // on the stage every tap sank and bounced the pack under the
    // player's tearing hand (user recording 2026-12-01). Home is
    // where the pack's parent is #packRow; the stage parks it
    // under #stage instead.
    var onHome=function(){return pk.parentElement&&pk.parentElement.id==='packRow';};
    pk.addEventListener('pointerdown',function(){
      if(!onHome()||!gsapFxOn())return;
      window.gsap.to(img,{scaleX:.94,scaleY:.90,duration:.12,ease:'power2.out',overwrite:'auto'});
    });
    var springBack=function(){
      if(!onHome()||!gsapFxOn())return;
      window.gsap.to(img,{scaleX:1,scaleY:1,duration:.5,ease:'elastic.out(1,0.55)',overwrite:'auto',
        onComplete:function(){window.gsap.set(img,{clearProps:'transform'});}});
    };
    pk.addEventListener('pointerup',springBack);
    pk.addEventListener('pointercancel',springBack);
    pk.addEventListener('pointerleave',springBack);
    return true;
  }catch(e){return false;}
}
if(typeof document!=='undefined')springPouchPress();
// --- 2. phase-1 flip: GSAP-driven rotation with a spring settle ---
// The CSS flip (.covered -> rotateY via transition) stays the
// fallback. In the GSAP path the transition is disabled for the
// tween, GSAP drives front 180->0 / back 0->180 with a back.out
// overshoot (the card swings a touch past face-up and settles -
// that is the "わずかな跳ね"), and onComplete clears every inline
// style, so the final DOM is exactly the CSS path's. Returns true
// when GSAP owned the flip (the caller then skips the class
// removal - springFlip removes the class itself).
function springFlip(cell){
  if(!gsapFxOn())return false;
  try{
    if(!cell||typeof cell.querySelector!=='function')return false;
    var front=cell.querySelector('.cellFront'),back=cell.querySelector('.cellBack');
    if(!front||!back)return false;
    var g=window.gsap;
    g.killTweensOf([front,back]);
    front.style.transition='none';back.style.transition='none';
    g.set(front,{rotationY:180,scale:.94});
    g.set(back,{rotationY:0});
    cell.classList.remove('covered');
    var tl=g.timeline({onComplete:function(){g.set([front,back],{clearProps:'transform,transition,translate,rotate,scale,display'});}});
    tl.to(front,{rotationY:0,scale:1,duration:.45,ease:'back.out(1.3)'},0);
    tl.to(back,{rotationY:180,duration:.45,ease:'back.out(1.3)'},0);
    return true;
  }catch(e){return false;}
}
// Settle a cell instantly: kill an in-flight GSAP flip and clear
// its inline styles, so 全部めくる (CSS .snap) is instant even
// for a card mid-flip. Returns false when there is nothing to
// settle (no GSAP) and the caller just uses the CSS snap.
function springSettleCell(cell){
  try{
    if(!cell||typeof cell.querySelector!=='function')return false;
    if(typeof window==='undefined'||!window.gsap||typeof window.gsap.killTweensOf!=='function')return false;
    var front=cell.querySelector('.cellFront'),back=cell.querySelector('.cellBack');
    if(!front||!back)return false;
    window.gsap.killTweensOf([front,back]);
    window.gsap.set([front,back],{clearProps:'transform,transition,translate,rotate,scale,display'});
    return true;
  }catch(e){return false;}
}
// --- task014: phase-1 zoom flip + SSR confetti ---
// The reveal takes turns: each card moves to the centre of the
// grid, grows (higher rarities grow more and stay longer), flips
// there, then settles back into its slot. springRevealFlip owns
// the whole motion and returns the cycle length in ms so game.js
// can pace the next flip; 0 means "not mine" and the caller runs
// the task007 flip exactly as before. A tap-advance can start the
// next zoom while one is still travelling - the timelines are on
// different cells and each clears its own inline styles on
// completion, so the settled DOM is identical to the CSS path's.
function springRevealFlip(cell,tier){
  if(!gsapFxOn())return 0;
  try{
    if(!cell||typeof cell.querySelector!=='function'||!cell.parentElement||typeof cell.getBoundingClientRect!=='function')return 0;
    var front=cell.querySelector('.cellFront'),back=cell.querySelector('.cellBack');
    if(!front||!back)return 0;
    var grid=cell.parentElement;
    var cr=cell.getBoundingClientRect(),gr=grid.getBoundingClientRect();
    if(!cr.width||!gr.width)return 0; // no layout (jsdom): the task007 flip decides
    var g=window.gsap;
    var dx=(gr.left+gr.width/2)-(cr.left+cr.width/2);
    var dy=(gr.top+gr.height/2)-(cr.top+cr.height/2);
    var scale=[1.18,1.45,1.8,2.1,2.4][tier]||1.2; // v192: UR zooms furthest
    var cycle=[520,720,1020,1420,1700][tier]||520; // v192: UR turns slowest
    cell.style.zIndex=6;
    g.killTweensOf([front,back]);
    front.style.transition='none';back.style.transition='none';
    g.set(front,{rotationY:180,scale:.94});
    g.set(back,{rotationY:0});
    cell.classList.remove('covered');
    var tl=g.timeline({onComplete:function(){
      g.set(cell,{clearProps:'transform,translate,scale,x,y'});
      cell.style.zIndex='';
      g.set([front,back],{clearProps:'transform,transition,translate,rotate,scale,display'});
    }});
    tl.to(cell,{x:dx,y:dy,scale:scale,duration:cycle*.32/1000,ease:'power2.out'},0);
    tl.to(front,{rotationY:0,scale:1,duration:.45,ease:'back.out(1.3)'},cycle*.26/1000);
    tl.to(back,{rotationY:180,duration:.45,ease:'back.out(1.3)'},cycle*.26/1000);
    tl.to(cell,{x:0,y:0,scale:1,duration:cycle*.38/1000,ease:'power2.inOut'},cycle*.62/1000);
    return cycle;
  }catch(e){return 0;}
}
// The SSR celebration: a burst of gold paper over the flipped
// card, self-drawn on a throwaway canvas (created for the burst,
// removed when it ends - no library, no resident layer). game.js
// fires it once per pull, only on an SSR flip; SR and below never
// confetti. gsapFxOn() applies the usual suppression (quiet mode /
// reduced motion / no GSAP), and the widget build never ships
// this file, so its flips keep the light burst only.
function fireConfetti(cell,prism){ // v192: prism=true swaps the gold palette for the UR rainbow run
  if(!gsapFxOn())return false;
  try{
    if(typeof document==='undefined'||!document.body||typeof requestAnimationFrame!=='function')return false;
    var cv=document.createElement('canvas');
    cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    cv.width=window.innerWidth;cv.height=window.innerHeight;
    document.body.appendChild(cv);
    var ctx=cv.getContext('2d');
    if(!ctx){cv.remove();return false;}
    var ox=cv.width/2,oy=cv.height*.4;
    if(cell&&typeof cell.getBoundingClientRect==='function'){var r=cell.getBoundingClientRect();if(r.width){ox=r.left+r.width/2;oy=r.top+r.height/2;}}
    // the lead colour is the SSR rarity colour itself, read from
    // the :root variable (task013 owns the value; no hardcode here)
    var ssrGold='#F5C542';
    try{var v=getComputedStyle(document.documentElement).getPropertyValue('--rar-ssr').trim();if(v)ssrGold=v;}catch(e){}
    // v192: the SSR run leads with the --rar-ssr gold above; the
    // UR run is the fixed rainbow ladder instead.
    var colors=prism?['#FF5D8F','#FFB84D','#FFE94D','#6FE87A','#4DC9FF','#B45CFF']:[ssrGold,'#FFE9A8','#D9A400','#F5C542','#FFF3D6'];
    var ps=[];
    for(var i=0;i<(prism?170:140);i++){var a=Math.random()*Math.PI*2,sp=2+Math.random()*7;ps.push({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-4.5,w:4+Math.random()*5,h:7+Math.random()*7,rot:Math.random()*3.2,vr:(Math.random()-.5)*.35,c:colors[i%colors.length]});}
    var t0=performance.now();
    var frame=function(t){
      var el=(t-t0)/1000;
      ctx.clearRect(0,0,cv.width,cv.height);
      if(el>2.8){cv.remove();return;}
      var fade=el<2?1:Math.max(0,1-(el-2)/.8);
      for(var j=0;j<ps.length;j++){var p=ps[j];p.vy+=.16;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=fade;ctx.fillStyle=p.c;
        ctx.fillRect(-p.w/2,-p.h/2,p.w,Math.max(1,p.h*Math.abs(Math.sin(el*4+j))));ctx.restore();}
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return true;
  }catch(e){return false;}
}
// --- 2b. unified result flip (v135): the result card turns -----
// The two-stage flow is retired: the flips run on the result
// screen's own cards. A card is covered by a .cardCover overlay
// (the shared card-back art, game.js buildReveal). The card
// travels to the centre of the viewport, scales up by tier,
// turns edge-on - the cover comes off at the midpoint - and
// settles back into its grid slot face-up. Returns the cycle
// length (ms) so the ladder can pace the next flip, or 0 when
// the flip did not run (the caller then half-turns in place).
// v136: the travel is TRANSFORM ONLY. The v135 version parked
// the card position:fixed mid-flip, which took it out of the
// grid flow - the remaining cards re-flowed into the freed
// slot and already-settled cards changed places between flips
// (user recording, 2026-12-01). The card now stays in its slot
// (position:relative + z-index) and only its transform moves,
// so no slot can ever shift during the ladder.
// v143 (playtest items 1 + 11): the flip's TIME is tiered now -
// an N turns and settles inside a breath (0.9s), an SSR takes
// the full ceremony (1.8s) and HOLDS its face to the room
// (~300ms). game.js holds the same table for the reveal chain.
// v145 (rendered-shape audit): v143 proved "one peak" on GSAP's
// internal scale, but what the eye tracks is the RENDERED width,
// scale x |cos(rotationY)| - and that peaked TWICE: the card
// reached full zoom still covered, vanished edge-on, then
// zoomed again on the face (the user's "return trip" recording).
// The flip is now shaped on the rendered width: the approach
// travels and turns at a near-flat <=1.15x, the cover comes off
// edge-on at the centre, and the ONE mountain is the reveal
// itself - rotation and scale rising together, both monotonic.
// The old landing ease (back.out on rotationY) overshot face-on
// and swung back; it is gone. While the card is edge-on, a
// breath of tier light stands at the screen centre behind it,
// so the thin instant reads as a flash of light instead of a
// vanishing.
const FLIP_CYCLES = [900, 1050, 1350, 1800, 2400]; // v192: UR turns slowest
const FLIP_HOLD_S = [0, 0.06, 0.135, 0.3, 0.45]; // the front-face hold, seconds (SSR ~300ms; v192: UR holds ~450ms)
function springCardFlip(cardEl, tier) {
  if (!gsapFxOn() || !cardEl || !cardEl.querySelector) return 0;
  const cover = cardEl.querySelector('.cardCover');
  if (!cover) return 0;
  const g = window.gsap;
  const idx = Math.max(0, Math.min(4, tier | 0)); // v192: the clamp follows the ladder
  const S = FLIP_CYCLES[idx] / 1000;
  const rect = cardEl.getBoundingClientRect();
  // A zero rect (headless / not-yet-laid-out) still runs the turn
  // in place - the travel just collapses to the card's own spot.
  const hasRect = !!(rect.width && rect.height);
  const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
  const dx = hasRect ? cx - (rect.left + rect.width / 2) : 0;
  const dy = hasRect ? cy - (rect.top + rect.height / 2) : 0;
  const peak = [1.18, 1.45, 1.8, 2.1][idx] || 1.2;
  const fit = hasRect ? Math.min(1, (window.innerWidth * 0.86) / (rect.width * peak), (window.innerHeight * 0.62) / (rect.height * peak)) : 1;
  const s = Math.max(1.05, peak * fit);
  // v145 phases: approach + turn (near-flat) | the reveal (the
  // one mountain) | hold | return. The face lands at 0.64 x cycle
  // - game.js FLIP_LAND_MS holds the same fraction for the SE.
  const approach = Math.min(1.15, s);
  const aS = 0.32 * S;
  const bS = 0.32 * S;
  const retAt = aS + bS + FLIP_HOLD_S[idx];
  const retDur = S - retAt;
  const saved = { position: cardEl.style.position, zIndex: cardEl.style.zIndex, transition: cardEl.style.transition };
  cardEl.style.transition = 'none'; // the .card CSS transition lags GSAP's per-tick writes and smears the shape
  g.set(cardEl, {
    position: 'relative', zIndex: 80,
    x: 0, y: 0, scale: 1, rotationY: 0, transformPerspective: 900,
  });
  // The edge-on light: born at the travel's start, brightest at
  // the edge-on instant, gone as the reveal completes. WAAPI,
  // like the SSR pulse - it never touches the card's transform.
  let glow = null;
  if (!(typeof gentle === 'function' && gentle()) && typeof document !== 'undefined' && document.body) {
    glow = document.createElement('i');
    glow.className = 'flipTurnGlow t' + idx;
    glow.style.left = cx + 'px'; glow.style.top = cy + 'px';
    glow.style.width = (rect.width * s * 1.3) + 'px'; glow.style.height = (rect.height * s * 1.3) + 'px';
    document.body.append(glow);
    const ga = typeof glow.animate === 'function' ? glow.animate([
      { opacity: 0 }, { opacity: 0.85, offset: 0.5 }, { opacity: 0 },
    ], { duration: Math.round((aS + bS) * 1000), easing: 'ease-in-out' }) : null;
    if (ga) ga.onfinish = () => glow.remove(); else setTimeout(() => glow.remove(), Math.round((aS + bS) * 1000));
  }
  const tl = g.timeline({
    onComplete() {
      g.set(cardEl, { clearProps: 'transform' });
      cardEl.style.position = saved.position; cardEl.style.zIndex = saved.zIndex; cardEl.style.transition = saved.transition;
      if (glow) glow.remove();
    },
  });
  tl.to(cardEl, { x: dx, y: dy, scale: approach, duration: aS, ease: 'power2.out' }, 0)
    .to(cardEl, { rotationY: 90, duration: aS, ease: 'power2.inOut' }, 0)
    .add(() => { cover.remove(); if (cardEl.classList) cardEl.classList.remove('cardSealed'); }, aS) // v140: the tier's dress appears exactly when the cover comes off, not a frame earlier
    .set(cardEl, { rotationY: -90 }, aS);
  if (idx === 3) {
    // The SSR reveal finishes slowly: -90 -> -30 runs ahead,
    // then -30 -> 0 takes the larger share of the phase, so the
    // face itself arrives weighted (the benchmark's slow peak).
    tl.to(cardEl, { rotationY: -30, duration: bS * 0.45, ease: 'power2.out' }, aS)
      .to(cardEl, { rotationY: 0, duration: bS * 0.55, ease: 'power1.inOut' }, aS + bS * 0.45)
      .to(cardEl, { scale: s, duration: bS, ease: 'power2.out' }, aS);
    // The SSR return: the first stretch drifts (30% of the way
    // in 55% of the time), then the card settles briskly home.
    tl.to(cardEl, { x: dx * 0.7, y: dy * 0.7, scale: 1 + (s - 1) * 0.7, duration: retDur * 0.55, ease: 'power1.out' }, retAt)
      .to(cardEl, { x: 0, y: 0, scale: 1, duration: retDur * 0.45, ease: 'power3.inOut' }, retAt + retDur * 0.55);
  } else {
    tl.to(cardEl, { rotationY: 0, scale: s, duration: bS, ease: 'power2.out' }, aS)
      .to(cardEl, { x: 0, y: 0, scale: 1, duration: retDur, ease: 'power3.inOut' }, retAt);
  }
  return FLIP_CYCLES[idx];
}

// v142: the SR/SSR flip staging (design section 9 #4/#5) - while
// the card turns, the rest of the room dims one step and a cone of
// light falls on the flipping card from above; as it lands back in
// its slot, one foil sweep crosses the photo (a gold band with a
// prism edge for SSR). One pass each, then everything settles.
let spotToken = 0;
function flipSpotlight(cell, tier, durMs) {
  if (typeof gentle === 'function' && gentle()) return;
  if (!cell || !cell.classList) return;
  const grid = document.getElementById('grid');
  const my = ++spotToken;
  if (grid) { grid.classList.add('dimOthers'); if (tier >= 3) grid.classList.add('dimDeep'); } // v192: UR dims as deep as SSR
  cell.classList.add('spotlit');
  // v145: the ceremony light leaves the card's neighbourhood -
  // a tier-coloured radial wash centred on the card floods the
  // whole screen (light with an origin and falloff, never a flat
  // tint: design section 8 #2), its outer falloff doubles as the
  // deeper darkening, and a cone falls from above, both for the
  // length of the flip and cleaned up inside its own cycle.
  let wash = null, cone = null;
  if (typeof document !== 'undefined' && document.body && cell.getBoundingClientRect) {
    const r = cell.getBoundingClientRect();
    const cxp = ((r.left + r.width / 2) / window.innerWidth) * 100;
    const cyp = ((r.top + r.height / 2) / window.innerHeight) * 100;
    const col = tier === 3 ? '255,205,92' : '178,132,255';
    wash = document.createElement('i');
    wash.className = 'flipWash';
    wash.style.background = tier >= 4 ?
      // v192: the UR wash is the prism itself - a rainbow fan
      // centred on the card over the same deep falloff.
      'radial-gradient(circle at ' + cxp + '% ' + cyp + '%,rgba(255,255,255,.55) 0%,rgba(255,93,143,.30) 22%,rgba(255,184,77,.26) 36%,rgba(111,232,122,.20) 50%,rgba(77,201,255,.20) 62%,rgba(180,92,255,.24) 74%,rgba(180,92,255,0) 82%),' +
      'radial-gradient(circle at ' + cxp + '% ' + cyp + '%,rgba(0,0,0,0) 30%,rgba(8,5,20,.55) 100%)' :
      'radial-gradient(circle at ' + cxp + '% ' + cyp + '%,rgba(' + col + ',' + (tier === 3 ? '.5' : '.38') + ') 0%,rgba(' + col + ',.18) 34%,rgba(' + col + ',0) 68%),' +
      'radial-gradient(circle at ' + cxp + '% ' + cyp + '%,rgba(0,0,0,0) 30%,rgba(8,5,20,' + (tier === 3 ? '.52' : '.34') + ') 100%)';
    document.body.append(wash);
    cone = document.createElement('i');
    cone.className = 'flipCone t' + tier;
    cone.style.left = (r.left + r.width / 2) + 'px';
    document.body.append(cone);
    const fadeIn = Math.min(0.36, 650 / durMs);
    [wash, cone].forEach(el => {
      if (typeof el.animate !== 'function') return;
      el.animate([
        { opacity: 0 }, { opacity: 1, offset: fadeIn }, { opacity: 1, offset: 0.8 }, { opacity: 0 }
      ], { duration: durMs, easing: 'ease-out', fill: 'forwards' });
    });
  }
  // v145: the sweep is timed to FINISH as the card lands back in
  // its slot (it starts one sweep-length before the cycle ends).
  setTimeout(() => { cell.classList.add(tier >= 4 ? 'foilSweepPrism' : tier === 3 ? 'foilSweepGold' : 'foilSweep'); }, Math.max(0, durMs - (tier >= 3 ? 600 : 550))); // v192: the UR sweep is the prism band
  // v143: the cleanup lands INSIDE the flip's own cycle - the
  // v142 tail (durMs + 520) outlived the chain's wait and the
  // next card flipped under this card's leftover light
  // (playtest item 11, measured overlap up to ~1.1s).
  setTimeout(() => {
    cell.classList.remove('spotlit', 'foilSweep', 'foilSweepGold');
    if (wash) wash.remove();
    if (cone) cone.remove();
    if (grid && spotToken === my) grid.classList.remove('dimOthers', 'dimDeep');
  }, durMs);
}

// v142: the SSR landing (design section 9 #5) - the screen pulses
// in BRIGHTNESS only (no layout ever moves), and gold-dust motes
// and silk petals settle and are gone. Nothing rains: the
// particles are born in place, drift a short fall, and fade.
// v145: the motes leave the screen's edges - they are born
// across the whole width now, and the pulse blooms bigger.
function flipSsrPulse(cell) {
  if (typeof gentle === 'function' && gentle()) return;
  const fx = document.getElementById('pulseFx');
  if (fx && typeof fx.animate === 'function')
    fx.animate([{ opacity: 0 }, { opacity: 0.3, offset: 0.35 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
  if (typeof document === 'undefined' || !document.body) return;
  for (let k = 0; k < 15; k++) {
    const s = document.createElement('i');
    s.className = k % 3 === 2 ? 'ssrPetal' : 'ssrDust';
    s.style.left = (3 + Math.random() * 92) + '%';
    s.style.top = (6 + Math.random() * 46) + '%';
    document.body.append(s);
    const drift = (Math.random() * 36 - 18);
    const dur = 850 + Math.random() * 200, delay = Math.random() * 80;
    const a = typeof s.animate === 'function' ? s.animate([
      { transform: 'translate(0,-6px) rotate(0deg)', opacity: 0 },
      { opacity: 0.95, offset: 0.2 },
      { transform: 'translate(' + drift + 'px,' + (60 + Math.random() * 50) + 'px) rotate(' + (Math.random() * 160 - 80) + 'deg)', opacity: 0 }
    ], { duration: dur, delay: delay, easing: 'ease-out' }) : null; // the motes' whole life fits the tail the chain waits out (pulseAt + 1150)
    if (a) a.onfinish = () => s.remove(); else setTimeout(() => s.remove(), 1200);
  }
}

// v153: the hush before an SSR ceremony - one held beat in
// which the room darkens past the ceremony's own dim and the
// BGM all but leaves (sound.js setHushDuck), so the ceremony
// lands against silence and dark: the drop itself is the
// reward (the benchmark's rule - losses quiet and dark, the
// jackpot loud; here the quiet is spent BEFORE the jackpot).
// game.js owns the lead (it claims the timeline gate for it);
// this owns only the painting and the duck, and both are
// released inside the lead, exactly as the flip begins.
let hushToken = 0;
function flipSsrHush(cell, durMs) {
  if (typeof gentle === 'function' && gentle()) return;
  if (!cell || !cell.classList) return;
  const grid = document.getElementById('grid');
  const my = ++hushToken;
  if (grid) grid.classList.add('hushDim');
  let veil = null;
  if (typeof document !== 'undefined' && document.body && cell.getBoundingClientRect) {
    const r = cell.getBoundingClientRect();
    const cxp = ((r.left + r.width / 2) / window.innerWidth) * 100;
    const cyp = ((r.top + r.height / 2) / window.innerHeight) * 100;
    veil = document.createElement('i');
    veil.className = 'hushVeil';
    veil.style.background =
      'radial-gradient(circle at ' + cxp + '% ' + cyp + '%,rgba(10,7,24,0) 16%,rgba(10,7,24,.5) 58%,rgba(6,4,16,.8) 100%)';
    document.body.append(veil);
    if (typeof veil.animate === 'function')
      veil.animate([{ opacity: 0 }, { opacity: 1, offset: 0.42 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
        { duration: durMs, easing: 'ease-in-out', fill: 'forwards' });
  }
  if (typeof setHushDuck === 'function') setHushDuck(true);
  setTimeout(() => {
    if (veil) veil.remove();
    if (hushToken !== my) return; // a newer hush owns the room now
    if (grid) grid.classList.remove('hushDim');
    if (typeof setHushDuck === 'function') setHushDuck(false);
  }, durMs);
}

// v153: the last card's pull - while the final cover still
// waits, its preview glow swells one step stronger than any
// earlier card's (a warm bloom centred on the card, growing
// through the lead game.js holds before the flip). "One more
// card" gets its own small mountain; the flip itself is the
// ordinary one, only the approach is dressed.
function flipLastPull(cell, durMs) {
  if (typeof gentle === 'function' && gentle()) return;
  if (!cell || !cell.getBoundingClientRect) return;
  if (typeof document === 'undefined' || !document.body) return;
  const r = cell.getBoundingClientRect();
  const glow = document.createElement('i');
  glow.className = 'lastPullGlow';
  glow.style.left = (r.left + r.width / 2) + 'px';
  glow.style.top = (r.top + r.height / 2) + 'px';
  glow.style.width = (r.width * 1.55) + 'px';
  glow.style.height = (r.height * 1.55) + 'px';
  document.body.append(glow);
  const a = typeof glow.animate === 'function' ? glow.animate([
    { opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' },
    { opacity: 0.95, offset: 0.55 },
    { opacity: 0, transform: 'translate(-50%,-50%) scale(1.07)' }
  ], { duration: durMs, easing: 'ease-in-out', fill: 'forwards' }) : null;
  if (a) a.onfinish = () => glow.remove(); else setTimeout(() => glow.remove(), durMs + 60);
}

// v153: the finale - the moment the last cover comes off, one
// soft fall of light closes the pull. Not confetti: silk-pale
// petals and motes in the room's own palette (ivory, pale gold,
// lavender for SR), born above the stage and drifting down a
// short fall, their number sized by the pull's best card. An
// N/R-only pull gets none of it - the drop between an ordinary
// finish and a celebrated one is the point. game.js calls this
// from revealFlourish, behind the final flip's full wait.
function finaleBloom(top) {
  if (typeof gentle === 'function' && gentle()) return;
  if (top < 2 || typeof document === 'undefined' || !document.body) return;
  const fx = document.getElementById('pulseFx');
  if (fx && typeof fx.animate === 'function')
    fx.animate([{ opacity: 0 }, { opacity: top >= 4 ? 0.3 : top === 3 ? 0.22 : 0.13, offset: 0.3 }, { opacity: 0 }], { duration: 1500, easing: 'ease-out' });
  const n = top >= 4 ? 32 : top === 3 ? 22 : 10; // v192: a UR finish rains the most
  for (let k = 0; k < n; k++) {
    const s = document.createElement('i');
    const petal = k % 3 !== 1;
    s.className = petal ? 'finalePetal' : 'finaleMote';
    if (petal && top === 2) s.classList.add('lav');
    if (petal && top >= 4) s.classList.add('prism'); // v192: rainbow petals for a UR finish
    s.style.left = (2 + Math.random() * 94) + '%';
    s.style.top = (-4 - Math.random() * 10) + '%';
    document.body.append(s);
    const drift = (Math.random() * 56 - 28), sway = (Math.random() * 24 - 12);
    const fall = Math.round(window.innerHeight * (0.36 + Math.random() * 0.16));
    const dur = 1500 + Math.random() * 800, delay = Math.random() * 260;
    const a = typeof s.animate === 'function' ? s.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 0 },
      { opacity: 0.95, offset: 0.16 },
      { transform: 'translate(' + (drift + sway) + 'px,' + Math.round(fall * 0.66) + 'px) rotate(' + (Math.random() * 140 - 70) + 'deg)', opacity: 0.85, offset: 0.62 },
      { transform: 'translate(' + drift + 'px,' + fall + 'px) rotate(' + (Math.random() * 220 - 110) + 'deg)', opacity: 0 }
    ], { duration: dur, delay: delay, easing: 'ease-out' }) : null;
    if (a) a.onfinish = () => s.remove(); else setTimeout(() => s.remove(), dur + delay + 100);
  }
}

// v142: the rare cards' afterglow (design section 9 #9) - on the
// result screen the SR/SSR foil answers the hand: device tilt
// where the sensor offers it without a permission prompt, pointer
// movement everywhere else, a slow breathing drift while
// untouched, and a settle back to rest after ~6s idle. The sheen
// stays a thin band tracing the photo (section 8 #8); gentle()
// stills it. This file never ships to the widget build.
let foilPos = 50, foilTarget = 50, foilIdleAt = 0, foilRaf = 0, foilTouched = false;
function foilCards() { return document.querySelectorAll('#grid .card.r2 .stageFoil, #grid .card.r3 .stageFoil, #grid .card.r4 .stageFoil'); } // v192: UR cards breathe too
function foilLoop(t) {
  foilRaf = 0;
  const cards = foilCards();
  if (!cards.length) return;
  if (!foilTouched) foilTarget = 50 + Math.sin(t / 2400) * 16; // breathing until the first touch
  else if (t - foilIdleAt > 6000) {
    foilTarget = 50; // settle to rest
    if (Math.abs(foilPos - 50) < 0.4) { foilPos = 50; foilApply(); return; }
  }
  foilPos += (foilTarget - foilPos) * 0.06;
  foilApply();
  foilRaf = requestAnimationFrame(foilLoop);
}
function foilApply() { const v = foilPos.toFixed(1) + '% 0'; foilCards().forEach(f => { f.style.backgroundPosition = v; }); }
function foilWake() { if (!foilRaf && foilCards().length && !(typeof gentle === 'function' && gentle())) foilRaf = requestAnimationFrame(foilLoop); }
function initFoilTilt() {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  window.addEventListener('deviceorientation', e => {
    if (!e || e.gamma == null || !foilCards().length) return;
    foilTouched = true; foilIdleAt = performance.now();
    foilTarget = Math.max(4, Math.min(96, 50 + e.gamma * 1.1));
    foilWake();
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!foilCards().length) return;
    foilTouched = true; foilIdleAt = performance.now();
    foilTarget = Math.max(4, Math.min(96, (e.clientX / window.innerWidth) * 100));
    foilWake();
  }, { passive: true });
  // the breathing drift starts when a result with rare cards lands
  const obs = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => foilWake()) : null;
  if (obs) obs.observe(document.body, { childList: true, subtree: true });
}
if (typeof document !== 'undefined' && document.body) initFoilTilt();

// Instant settle for a result card (全部めくる / teardown): kill
// any running card-flip tween, restore the inline styles the
// zoom set, and take the cover off.
function springSettleCard(cardEl) {
  const g = window.gsap;
  if (!g || !cardEl) return;
  g.killTweensOf(cardEl);
  g.set(cardEl, { clearProps: 'transform' });
  cardEl.style.position = ''; cardEl.style.left = ''; cardEl.style.top = '';
  cardEl.style.width = ''; cardEl.style.height = ''; cardEl.style.zIndex = '';
  cardEl.style.margin = '';
  const cov = cardEl.querySelector ? cardEl.querySelector('.cardCover') : null;
  if (cov) cov.remove();
}

// --- 3. phase-2 result entrance: score / title / seal / stat bars ---
// GSAP only moves the containers (scale / position / opacity).
// The number itself stays owned by countUp (rAF text updates +
// the glyph layer), so the two never compete. The stat bars keep
// their CSS barGrow on the fill; the rows spring in with a
// stagger, which is the bars' appearance. Every tween clears its
// inline styles on completion.
function springResult(){
  if(!gsapFxOn())return false;
  try{
    if(typeof document==='undefined'||typeof document.getElementById!=='function')return false;
    var g=window.gsap;
    var score=document.getElementById('stageAScore');
    var title=document.getElementById('stageATitle');
    var seal=document.getElementById('gradeSeal');
    var rows=document.querySelectorAll('#params .paramRow');
    var targets=[];
    if(score)targets.push(score);
    if(title)targets.push(title);
    if(seal)targets.push(seal);
    for(var i=0;i<rows.length;i++)targets.push(rows[i]);
    if(!targets.length)return false;
    g.killTweensOf(targets);
    g.set(targets,{clearProps:'transform,opacity,translate,rotate,scale,display'});
    var clearOne=function(t){return function(){g.set(t,{clearProps:'transform,opacity,translate,rotate,scale,display'});};};
    if(score)g.from(score,{scale:.92,y:10,opacity:0,duration:.4,ease:'back.out(1.4)',overwrite:'auto',onComplete:clearOne(score)});
    if(title)g.from(title,{y:8,opacity:0,duration:.35,delay:.04,ease:'power2.out',overwrite:'auto',onComplete:clearOne(title)});
    if(seal)g.from(seal,{scale:.8,opacity:0,duration:.4,delay:.08,ease:'back.out(1.6)',overwrite:'auto',onComplete:clearOne(seal)});
    if(rows.length)g.from(rows,{x:-10,opacity:0,duration:.35,delay:.1,stagger:.04,ease:'power2.out',overwrite:'auto',
      onComplete:function(){g.set(rows,{clearProps:'transform,opacity,translate,rotate,scale,display'});}});
    return true;
  }catch(e){return false;}
}
