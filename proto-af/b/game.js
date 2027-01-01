(() => {
  'use strict';
  const $ = x => document.getElementById(x);
  const body = document.body, mode = body.dataset.mode, fixtures = window.CR_FIXTURES;
  const query = new URLSearchParams(location.search);
  const safe = query.get('safe') === 'ios';
  if (safe) $('game').classList.add('safe-emulation');
  const tiers = ['N','R','SR','SSR','UR'];
  const tierBadges = tiers.map(t=>'assets/rarity-woven-'+t.toLowerCase()+'.webp');
  const scenes = ['start','peel','reveal','result','receipt'];
  const money = new Intl.NumberFormat('ja-JP',{maximumFractionDigits:0});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const actualPack = 'assets/pack_boutique_women.webp';
  const back = 'assets/worldview/card-back.webp';
  const frame = (dir, i) => 'assets/packfr_w_'+(dir<0?'l':'r')+'_'+String(i).padStart(2,'0')+'.webp';
  const major = ['se-tap','se-peel-creak','se-flip-n','se-flip-r','se-flip-ssr-hit','se-settle-soft'];
  const inputAudio = new Map();
  const audioTrace = [];
  const sounds = new Set();
  let audio = null, epoch = 0, timers = new Set(), animations = new Set(), raf = 0;
  let film = new Map(), filmReady=false;
  const gates = [780,900,1200,1600,2000];
  const steps=[[],[[380,1]],[[400,1],[820,2]],[[500,1],[1080,3]],[[600,1],[1320,4]]];
  let key=fixtures[query.get('case')]?query.get('case'):'low', quiet=query.get('quiet')==='1';
  let phase='start', round=0, picked=[], featured=-1, subtotal=0, lastTap=-1, intent=0, readyAt=0;
  let drag=null, pendingOpen=false, unsealed=false, openRequest=false, openDir=1;
  let seededRand = null, effectsEnabled;
  function isQuiet(){ return quiet || reduced.matches }
  function text(tag, c, content) { const el=document.createElement(tag); if(c)el.className=c; if(content!=null)el.textContent=content; return el; }
  function effect(node, frames, opts={}) {
    if (!node || isQuiet() || typeof node.animate!=='function') return null;
    const a=node.animate(frames,{duration:235,easing:'cubic-bezier(.16,.84,.23,1.08)',fill:'none',...opts});
    animations.add(a); a.finished.then(()=>animations.delete(a),()=>animations.delete(a));
    delay(()=>{if(animations.has(a)){a.cancel();animations.delete(a)}},(opts.duration??235)+(opts.delay??0)+70); return a;
  }
  function delay(fn, ms) {
    const life=epoch, id=setTimeout(()=>{timers.delete(id);if(life===epoch)fn()},ms);
    timers.add(id);return id;
  }
  function clearTimers() { epoch++; for(const i of timers)clearTimeout(i); timers.clear();if(raf)cancelAnimationFrame(raf);raf=0; }
  function stopPresentation() { for(const a of animations)a.cancel(); animations.clear(); for(const s of sounds){try{s.stop()}catch{}}sounds.clear();if(raf)cancelAnimationFrame(raf);raf=0; }
  function forceQuiet() {
    effectsEnabled=!isQuiet();
    body.dataset.quiet=String(!effectsEnabled);
    $('quiet').setAttribute('aria-pressed',String(!effectsEnabled));
    if(effectsEnabled)return;
    stopPresentation();
    if(phase==='peel'){
      body.dataset.omen='0';readyAt=0;
      // Pending touch is still explicit; disabling motion is not itself an open.
      if(pendingOpen){pendingOpen=false;enterReveal()}
      else if(openRequest&&!unsealed)commitOpen();
    }
    if(phase==='reveal'&&mode==='b1'&&featured!==-1)nextB1();
    if(phase==='reveal'&&mode==='b2'&&featured!==-1)nextB2();
    if(phase==='reveal'&&mode==='b3'&&featured!==-1)nextB3();
    if(phase==='result')$('total').textContent='¥'+money.format(subtotal);
    if(phase==='reveal'&&mode==='b3')$('running-total').textContent='¥'+money.format(subtotal);
  }
  $('quiet').addEventListener('click',()=>{quiet=!quiet;forceQuiet()});
  reduced.addEventListener?.('change',forceQuiet); forceQuiet();
  // Idle local decode; first interaction resumes audio. No external calls or music.
  try {audio=new (window.AudioContext||window.webkitAudioContext)(); for(let id of major)fetch('assets/sound/'+id+'.mp3').then(r=>{if(!r.ok)throw Error('status');return r.arrayBuffer()}).then(buf=>audio.decodeAudioData(buf)).then(buf=>inputAudio.set(id,buf)).catch(()=>{}); } catch {}
  function unlock(){ if(!isQuiet()&&audio?.state==='suspended')audio.resume().catch(()=>{}); }
  body.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  function sound(id, gain=.22, pitch=1){
    if(isQuiet()||!audio||audio.state!=='running'||!inputAudio.has(id))return;
    try{
      const s=audio.createBufferSource(),v=audio.createGain();
      s.buffer=inputAudio.get(id);s.playbackRate.value=pitch;v.gain.value=gain;
      s.connect(v);v.connect(audio.destination);sounds.add(s);s.onended=()=>{sounds.delete(s);s.disconnect();v.disconnect()};s.start();
      audioTrace.push([id,+performance.now().toFixed(1)]);if(audioTrace.length>90)audioTrace.shift();
    }catch{}
  }
  function scene(name) {
    if(phase===name&&body.dataset.booted)return;
    for(const s of scenes)$(s).hidden=s!==name;
    body.dataset.phase=phase=name;
    if(name==='reveal'||name==='result'){
      const el=$(name);
      let frames=mode==='b1'?[{transform:'translateY(15px)',opacity:.6},{transform:'translateY(0)',opacity:1}]:
          mode==='b2'?[{clipPath:'inset(0 18% 0 18%)',opacity:.76},{clipPath:'inset(0 0 0 0)',opacity:1}]:
          mode==='b4'?[{transform:'translateY(9px)'},{transform:'translateY(0)'}]:
          [{transform:'translateY(-10px)',opacity:.7},{transform:'translateY(0)',opacity:1}];
      effect(el,frames,{duration:240});
    }
  }
  function framePlay(dir,i) {
    const next=film.get(frame(dir,i)),img=$('pack-art');
    if(next?.complete&&next.naturalWidth){img.src=next.src;img.style.clipPath='';}
    else if(i===0){img.src=actualPack;img.style.clipPath=''}
    else if(i>=15){img.src=actualPack;img.style.clipPath='inset(10% 0 0 0)'}
  }
  function preloadPack(){
    if(filmReady)return;
    filmReady=true;
    const keep=[0,2,4,6,8,10,12,14,15,16];
    for(const d of [-1,1])for(const i of keep){const im=new Image();const src=frame(d,i);im.src=src;film.set(src,im);}
  }
  if('requestIdleCallback' in window)requestIdleCallback(preloadPack,{timeout:300});else delay(preloadPack,80);
  const pack=$('pack');
  function setFrameFor(dir, frac){
    const index=Math.max(0, Math.min(14, Math.round(frac*7)*2));
    framePlay(dir,index); pack.style.setProperty('--peeled',frac.toFixed(3));
  }
  function resetPeel(){ drag=null; pendingOpen=false; openRequest=false; openDir=1; unsealed=false;delete pack.dataset.tracking;delete pack.dataset.opened;pack.style.setProperty('--peeled','0');framePlay(1,0);}
  function getRandom(seed){
    let n=seed>>>0;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296};
  }
  // v653 tier distribution for the *displayed* omen, not a rarity proxy.
  function drawOmen(top, rnd){
    if(top===1)return rnd<.35?0:1;
    if(top===2)return rnd<.25?0:(rnd<.5?1:2);
    if(top===3)return rnd<.2?0:(rnd<.4?1:3);
    if(top===4)return rnd<.15?0:(rnd<.3?1:4);
    return 0;
  }
  function getItems(){return fixtures[key].items}
  function startCeremony(){
    if(phase!=='start')return;
    clearTimers();stopPresentation();preloadPack();resetPeel();
    round++; picked=[];featured=-1;subtotal=0;lastTap=-1;intent=0;
    seededRand=getRandom(fixtures[key].seed+Math.imul(round-1,1013904223));
    const source=query.get('omen'); // Deterministic test visibility only; allowed displayed modes still come from production table.
    const roll=/^0(?:\.\d+)?$/.test(source||'')?Number(source):seededRand();
    const quality=Math.max(...getItems().map(x=>x.rarity));
    intent=drawOmen(quality,roll);
    if(mode==='b4'){$('mirei').src='assets/room2-normal.webp';$('reveal-line').textContent='一枚ずつ、見せて。'}
    body.classList.remove('feature-on');
    body.dataset.omen='0';body.dataset.grade='0';
    if($('working-ledger')){$('running-total').textContent='¥0';$('receipt-feed').replaceChildren();}
    buildReveals();
    fillCollection();
    scene('peel');
    readyAt=performance.now()+(isQuiet()?0:gates[intent]);
    if(!isQuiet())for(const [ms,grade] of steps[intent])delay(()=>{
      if(phase!=='peel'||isQuiet()||unsealed)return;
      body.dataset.omen=String(grade);
      if(mode==='b2')effect(document.querySelector('.foil-light'),[{opacity:.48},{opacity:1}],{duration:265});
    },ms);
    delay(()=>{if(openRequest&&!unsealed&&phase==='peel')commitOpen()},isQuiet()?0:gates[intent]+8);
    effect(pack,[{transform:'translateY(-7px) scale(.98)'},{transform:'translateY(0) scale(1)'}],{duration:240});
  }
  function start(){
    clearTimers();stopPresentation();body.dataset.omen='0';body.dataset.grade='0';body.classList.remove('feature-on');
    scene('start');syncCase();resetPeel();
  }
  function syncCase() {
    for(const b of document.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',String(b.dataset.case===key));
  }
  for(const b of document.querySelectorAll('[data-case]'))b.addEventListener('click',()=>{if(phase!=='start')return;key=b.dataset.case;round=0;syncCase()});
  $('draw').addEventListener('pointerdown',()=>sound('se-tap',.35,.88));
  $('draw').addEventListener('click',startCeremony);
  $('again').addEventListener('click',()=>{clearTimers();stopPresentation();scene('start');startCeremony()});
  $('consult').addEventListener('click',()=>{clearTimers();stopPresentation();scene('receipt')});
  $('restart').addEventListener('click',start);
  $('open-simple').addEventListener('click',()=>{
    // Explicit accessible opening is separate from the draw button.
    if(phase!=='peel')return;openRequest=true;commitOpen();
  });
  function commitOpen(){
    if(phase!=='peel'||unsealed)return;
    if(!isQuiet()&&performance.now()<readyAt){openRequest=true;return;}
    unsealed=true;openRequest=false;
    const dir=drag?.dir||openDir;
    delete pack.dataset.tracking;pack.dataset.opened='';
    sound('se-peel-creak',.34,1.09);
    if(isQuiet()){enterReveal();return}
    framePlay(dir,15);pendingOpen=true;
    effect(pack,[{transform:'translateY(0)'},{transform:'translateY(-12px)',opacity:.2}],{duration:205});
    delay(()=>{if(phase==='peel'){framePlay(dir,16);pendingOpen=false;enterReveal()}},186);
  }
  pack.addEventListener('pointerdown',e=>{
    if(phase!=='peel'||unsealed||drag||e.button>0)return;
    const r=pack.getBoundingClientRect(), y=(e.clientY-r.top)/r.height;
    if(y<-.02||y>.43)return;
    if(openRequest){openRequest=false;delete pack.dataset.tracking;framePlay(1,0)}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:r.width,dir:0,frac:0,armed:false};
    pack.setPointerCapture?.(e.pointerId);
  });
  pack.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||unsealed)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.armed){
      if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.15)return;
      drag.armed=true;drag.dir=Math.sign(dx);pack.dataset.tracking='';
      sound('se-peel-creak',.17,.92);
    }
    drag.frac=Math.max(0,Math.min(1,dx*drag.dir/(drag.w*.67)));
    if(!isQuiet())setFrameFor(drag.dir,drag.frac);
  });
  function endDrag(e, cancel=false){
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;
    if(!cancel&&d.armed&&d.frac>.79){openDir=d.dir;openRequest=true;commitOpen()}
    else{delete pack.dataset.tracking;framePlay(1,0);pack.style.setProperty('--peeled','0');if(d.armed)effect(pack,[{transform:'translateX(2px)'},{transform:'translateX(0)'}],{duration:155})}
    drag=null;
  }
  pack.addEventListener('pointerup',endDrag);
  pack.addEventListener('pointercancel',e=>endDrag(e,true));

  function makeFace(item){
    const f=text('article','face');f.dataset.rarity=item.rarity;f.dataset.id=item.id;f.setAttribute('aria-label',item.slot+' '+item.brand+' '+item.display+' '+tiers[item.rarity]+' ¥'+money.format(item.price));
    const p=text('div','photo'), im=text('img');
    im.src=item.photo;im.alt=item.brand+' '+item.name;im.draggable=false;p.append(im);
    const badge=text('span','rarity',tiers[item.rarity]);p.append(badge);
    if(mode==='b2'||mode==='b1')badge.style.backgroundImage='url('+tierBadges[item.rarity]+')';
    const i=text('div','info');i.append(text('small','',item.slot+' · '+item.brand),text('strong','',item.display),text('span','',item.style+(item.genderTag?' · '+item.genderTag:'')),text('b','','¥'+money.format(item.price)));f.append(p,i);
    return f;
  }
  function coverFor(i, hit){
    const b=text('button','cover');b.type='button';b.dataset.flip=i;
    b.setAttribute('aria-label',String(i+1)+'枚目をめくる');const img=text('img');img.src=back;img.alt='';img.draggable=false;b.append(img,text('b','', 'めくる'));b.addEventListener('pointerdown',()=>sound('se-flip-n',.31,.98));b.addEventListener('click',()=>hit(i));
    return b;
  }
  function marks() {
    const p=$('progress');p.replaceChildren(...Array.from({length:5},(_,i)=>{const mark=text('i');if(picked.includes(i))mark.dataset.done='';return mark}));p.setAttribute('aria-label',picked.length+'枚めくった / 全5枚');
  }
  function buildReveals(){
    $('feature').replaceChildren();featured=-1;
    if($('pickboard')){
      $('pickboard').replaceChildren(...Array.from({length:5},(_,i)=>coverFor(i,(mode==='b2'?selectB2:selectB4))));
      $('feature').hidden=true;
    }else {
      $('feature').hidden=false;$('feature').append(coverFor(0, mode==='b3'?selectB3:selectB1));
    }
    marks();
  }
  function fillCollection(){ $('collection').replaceChildren(...getItems().map(makeFace)); }
  function addFlip(i){
    const item=getItems()[i];
    if(phase!=='reveal'||picked.includes(i)||!item)return null;
    picked.push(i);subtotal+=item.price;lastTap=i;marks();
    body.dataset.grade=String(item.rarity);
    if(item.rarity>=3)sound('se-flip-ssr-hit',.38,item.rarity===4?.88:1);
    else if(item.rarity>0)sound('se-flip-r',.28,item.rarity===2?1.11:1);
    return item;
  }
  function turnIn(el, emphasis=false){effect(el,[{transform:'perspective(850px) rotateY(-69deg) scale(.974)',opacity:.79},{transform:'perspective(850px) rotateY(0) scale(1)',opacity:1}],{duration:emphasis?285:210});}
  function previewFace(item, click){
    const f=makeFace(item);
    if(click){f.tabIndex=0;f.setAttribute('role','button');f.setAttribute('aria-label',f.getAttribute('aria-label')+' ・次へ');f.addEventListener('click',click,{once:true});f.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f.click()}},{once:true});}
    $('feature').hidden=false;$('feature').replaceChildren(f);turnIn(f,item.rarity>=3);
    return f;
  }
  function selectB1(i){
    if(featured!==-1)return;
    const item=addFlip(i);if(!item)return;featured=i;
    previewFace(item,nextB1);
    delay(()=>{if(featured===i)nextB1()},isQuiet()?0:(item.rarity>=3?775:480));
  }
  function nextB1(){
    if(phase!=='reveal'||featured===-1)return;
    featured=-1;
    if(picked.length===5){finish();return}
    body.dataset.grade='0';
    const el=coverFor(picked.length,selectB1);$('feature').replaceChildren(el);
    effect(el,[{transform:'translateY(14px) rotate(-3deg)'},{transform:'translateY(0) rotate(0deg)'}],{duration:240});
  }
  function selectB2(i){
    if(featured!==-1)return;
    const item=addFlip(i);if(!item)return;
    const expected=$('pickboard').children[i];expected.replaceWith(makeFace(item));
    if(item.rarity>=2&&!isQuiet()){
      featured=i;body.classList.add('feature-on');previewFace(item,nextB2);
      delay(()=>{if(featured===i)nextB2()},item.rarity===4?920:item.rarity===3?760:490);
      effect(document.querySelector('.foil-window'),[{opacity:.2},{opacity:1}],{duration:275});
    } else if(picked.length===5)finish();
    else turnIn($('pickboard').children[i]);
  }
  function nextB2(){
    if(phase!=='reveal'||featured===-1)return;featured=-1;
    $('feature').hidden=true;$('feature').replaceChildren();body.classList.remove('feature-on');body.dataset.grade='0';
    if(picked.length===5)finish();
  }
  function amountAnimation(el, old, val, ms=245){
    if (raf)cancelAnimationFrame(raf);
    if(isQuiet()){el.textContent='¥'+money.format(val);return}
    const t=performance.now(),life=epoch;
    const step=now=>{
      if(life!==epoch||isQuiet())return;
      const f=Math.min(1,Math.max(0,(now-t)/ms));
      el.textContent='¥'+money.format(Math.round(old+(val-old)*(1-(1-f)**2)));
      if(f<1)raf=requestAnimationFrame(step);else raf=0;
    };
    raf=requestAnimationFrame(step);
    delay(()=>{if(el.isConnected&&((el.id==='total'&&phase==='result')||(el.id==='running-total'&&subtotal===val)))el.textContent='¥'+money.format(val)},ms+40);
  }
  function selectB3(i){
    if(featured!==-1)return;
    const item=addFlip(i);if(!item)return;featured=i;
    $('receipt-feed').append(text('span','','+¥'+money.format(item.price)));
    amountAnimation($('running-total'),subtotal-item.price,subtotal);
    effect($('working-ledger'),[{transform:'translateY(2px)'},{transform:'translateY(0)'}],{duration:190});
    previewFace(item,nextB3);
    delay(()=>{if(featured===i)nextB3()},isQuiet()?0:(item.rarity>=3?625:315));
  }
  function nextB3(){
    if(phase!=='reveal'||featured===-1)return;
    featured=-1;
    if(picked.length===5){finish();return}
    const active=coverFor(picked.length,selectB3);
    $('feature').replaceChildren(active);
    body.dataset.grade='0';
    effect(active,[{transform:'translateY(14px) scale(.98)'},{transform:'translateY(0) scale(1)'}],{duration:235});
  }
  function selectB4(i){
    const item=addFlip(i);if(!item)return;
    $('pickboard').children[i].replaceWith(makeFace(item));
    if(item.rarity>=3){$('reveal-line').textContent='ちょっと待って。……それ、あとでよく見せて。';$('mirei').src='assets/room2-smile.webp'}
    else if(picked.length===1){$('reveal-line').textContent='まずはこれね。次も見せて。'}
    else if(picked.length===3){$('reveal-line').textContent='三点。あと二つで分かりそう。'}
    else if(picked.length===4){$('reveal-line').textContent='最後の一枚。見せて。'}
    featured=i;previewFace(item);
    if(picked.length===5){finish();return}
    effect(document.querySelector('#reveal .mirei-speech'),[{transform:'translateY(4px)',opacity:.8},{transform:'translateY(0)',opacity:1}],{duration:170});
  }
  function enterReveal(){
    if(phase!=='peel')return;
    body.dataset.omen='0';scene('reveal');
    if(mode==='b4'){
      const f=$('feature');f.hidden=false; f.replaceChildren();
    }
  }
  function finish(){
    if(phase!=='reveal'||picked.length!==5)return;
    const old=$('feature').querySelector('.face');const oldRect=old?.getBoundingClientRect();
    body.classList.remove('feature-on');
    body.dataset.grade=String(Math.max(...getItems().map(x=>x.rarity)));
    const output=$('total');
    output.textContent='¥'+money.format(subtotal);
    scene('result');
    sound('se-settle-soft',.35,.99);
    for(const [i,f] of [...$('collection').children].entries()){
      const r=f.getBoundingClientRect();
      if(oldRect&&lastTap===i&&mode==='b1'){
        const x=oldRect.x+oldRect.width/2-r.x-r.width/2,y=oldRect.y+oldRect.height/2-r.y-r.height/2,s=Math.min(1.65,oldRect.width/r.width);
        effect(f,[{transform:'translate('+x+'px,'+y+'px) scale('+s+')',opacity:.91},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:282});
      }else{
        effect(f,[{transform:'translateY('+[13,9,12,21,18][i]+'px) rotate('+[-2,1,2,-1,1][i]+'deg)',opacity:.72},{transform:'translateY(0) rotate(0deg)',opacity:1}],{duration:228,delay:i*11});
      }
    }
    effect(output,[{transform:'scale(.961)'},{transform:'scale(1.014)',offset:.74},{transform:'scale(1)'}],{duration:260});
  }
  syncCase();body.dataset.booted='true';resetPeel();
  window.CR_AUDIT=()=>({mode,phase,fixture:key,seed:fixtures[key].seed,picked:picked.slice(),subtotal,omen:body.dataset.omen,grade:body.dataset.grade,film:film.size,framesDecoded:[...film.values()].filter(x=>x.complete&&x.naturalWidth).length, quiet:isQuiet(),audioDecoded:inputAudio.size,audioState:audio?.state,audioTrace:audioTrace.slice(),activeSounds:sounds.size,activeAnimations:animations.size,openRequest});
})();
