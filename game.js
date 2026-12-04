const byId = id => document.getElementById(id);
const labels = ['トップス','ボトムス','シューズ','バッグ','小物'];
const tiers = ['N','R','SR','SSR','UR']; // v192: UR joins the ladder as tier 4
const yen = value => '¥' + value.toLocaleString('ja-JP');
const names = {c:'カジュアル',s:'ストリート',e:'モード',p:'個性派'};
const timers = new Set();
let current = '';
function schedule(fn, ms) {
  const timer = setTimeout(() => { timers.delete(timer); fn(); }, ms);
  timers.add(timer);
}
function cancel() {
  timers.forEach(clearTimeout);
  timers.clear();
  byId('stage').classList.remove('charging','upgrade');
  stopChargeVideo(); // task014: any teardown of the ceremony stops the charge video too
}
function countUp(el,to,done,onFrame){
  if(gentle()){el.textContent=to;if(onFrame)onFrame(to);if(done)done();return;}
  const t0=performance.now(),dur=650;
  function step(t){const p=Math.min(1,(t-t0)/dur);const v=Math.round(to*(1-Math.pow(1-p,3)));el.textContent=v;if(onFrame)onFrame(v);if(p<1)requestAnimationFrame(step);else if(done)done();}
  requestAnimationFrame(step);
}
// v57: the result total is also drawn with Pome's score glyphs
// (rev2 phase 1) - one texture set per grade band, the same ladder
// the grade seal letter uses (outfitStatRank): D/C normal, B
// silver, A gold, S/S+ rainbow. The live text in #overall is ALWAYS
// updated alongside (it is the screen-reader / share / fallback
// representation); the glyph layer only takes over visually. Any
// image error - or the widget build, which sets __crTextScore and
// never bundles the glyphs (40 files, ~261 KB base64, would break
// its 1 MB ceiling) - falls back to the plain text number for the
// rest of the session. The drop shadow is baked into the art, so
// CSS adds none. Only the result total is imaged; every other
// number on the screen stays live text.
const SCORE_GLYPH_SRC={
  normal:['assets/num-normal-0.webp','assets/num-normal-1.webp','assets/num-normal-2.webp','assets/num-normal-3.webp','assets/num-normal-4.webp','assets/num-normal-5.webp','assets/num-normal-6.webp','assets/num-normal-7.webp','assets/num-normal-8.webp','assets/num-normal-9.webp'],
  silver:['assets/num-silver-0.webp','assets/num-silver-1.webp','assets/num-silver-2.webp','assets/num-silver-3.webp','assets/num-silver-4.webp','assets/num-silver-5.webp','assets/num-silver-6.webp','assets/num-silver-7.webp','assets/num-silver-8.webp','assets/num-silver-9.webp'],
  gold:['assets/num-gold-0.webp','assets/num-gold-1.webp','assets/num-gold-2.webp','assets/num-gold-3.webp','assets/num-gold-4.webp','assets/num-gold-5.webp','assets/num-gold-6.webp','assets/num-gold-7.webp','assets/num-gold-8.webp','assets/num-gold-9.webp'],
  rainbow:['assets/num-rainbow-0.webp','assets/num-rainbow-1.webp','assets/num-rainbow-2.webp','assets/num-rainbow-3.webp','assets/num-rainbow-4.webp','assets/num-rainbow-5.webp','assets/num-rainbow-6.webp','assets/num-rainbow-7.webp','assets/num-rainbow-8.webp','assets/num-rainbow-9.webp']
};
let scoreGlyphsBroken=false;
function scoreGlyphSet(v){
  const g=(typeof outfitStatRank==='function')?outfitStatRank(v):'';
  return (g==='S+'||g==='S')?'rainbow':g==='A'?'gold':g==='B'?'silver':'normal';
}
function scoreGlyphsOff(){
  scoreGlyphsBroken=true;
  const wrap=byId('overallGlyphs');if(wrap)wrap.hidden=true;
  const sa=byId('stageAScore');if(sa&&sa.classList)sa.classList.remove('glyphsOn');
}
function renderScoreGlyphs(v){
  try{
    if(scoreGlyphsBroken)return;
    if(typeof window!=='undefined'&&window.__crTextScore)return; // widget build: text only
    const wrap=byId('overallGlyphs');if(!wrap||!wrap.children)return;
    const set=SCORE_GLYPH_SRC[scoreGlyphSet(v)],s=String(v),imgs=wrap.children;
    for(let i=0;i<imgs.length;i++){
      const im=imgs[i];if(!im||!im.dataset)continue;
      if(i<s.length){
        im.hidden=false;
        const src=set[s.charCodeAt(i)-48];
        if(im.dataset.g!==src){im.dataset.g=src;im.onerror=scoreGlyphsOff;im.src=src;}
      }else im.hidden=true;
    }
    if(typeof wrap.setAttribute==='function')wrap.setAttribute('aria-label','総合'+v+'点');
    wrap.hidden=false;
    const sa=byId('stageAScore');if(sa&&sa.classList)sa.classList.add('glyphsOn');
  }catch(e){scoreGlyphsOff();}
}
// v59: the grade seal becomes Pome's finished emblem art (rev2
// feedback round 1) - one baked image per grade, the base itself
// climbing the ladder (D plain gunmetal, C plain silver, B silver
// + studs, A gold, S gold + gems, S+ gold + gems + ribbon), so no
// live letter is drawn over it. The letter still lands in
// #gradeLetter exactly as before: it stays in the DOM as the text
// representation, and it IS the display in the widget build (which
// sets __crTextSeal and never bundles the emblems) and after any
// image error, which latches back to the seal art + letter for
// the rest of the session.
const GRADE_EMBLEM_SRC={'S+':'assets/emblem-grade-sp.webp','S':'assets/emblem-grade-s.webp','A':'assets/emblem-grade-a.webp','B':'assets/emblem-grade-b.webp','C':'assets/emblem-grade-c.webp','D':'assets/emblem-grade-d.webp'};
let gradeEmblemBroken=false;
function renderGradeEmblem(grade){
  try{
    const seal=byId('gradeSeal'),img=byId('gradeSealImg');
    if(!seal||!img||!seal.classList)return;
    const src=GRADE_EMBLEM_SRC[grade];
    if(!src||gradeEmblemBroken||(typeof window!=='undefined'&&window.__crTextSeal)){seal.classList.remove('emblemOn');return;}
    img.onerror=()=>{gradeEmblemBroken=true;img.onerror=null;if(img.dataset)img.dataset.g='';img.src='assets/grade_seal.webp';seal.classList.remove('emblemOn');};
    if(!img.dataset||img.dataset.g!==src){if(img.dataset)img.dataset.g=src;img.src=src;}
    seal.classList.add('emblemOn');
  }catch(e){gradeEmblemBroken=true;const seal=byId('gradeSeal');if(seal&&seal.classList)seal.classList.remove('emblemOn');}
}
const cheap = item => item.price <= 4000;
const rich = item => item.price >= 150000;
function randomEntry(list) { return list[Math.floor(Math.random()*list.length)]; }
function rank(item) {
  // v192: UR (rank 4) is defined by price alone - 500,000 yen and
  // up - so the price check runs BEFORE the legacy filename tier.
  // The 4x4 legacy grid predates the UR line, and two pieces
  // swapped into legacy cells since outgrew the tier their photo
  // name carries (the 866,800-yen Margiela biker at 0-3, the
  // 649,000-yen JULIUS bag at 3-1); every other legacy cell still
  // agrees with its price tier, so no other rank moves.
  if (item.price >= 500000) return 4;
  const legacy = /^photos\/([0-3])-([0-3])\.webp$/.exec(item.img || '');
  if (legacy) return Number(legacy[2]);
  return cheap(item) ? 0 : rich(item) ? 3 : item.price >= 70000 ? 2 : 1;
}
const targetRates=[.515,.35,.12,.01,.005]; // v191 (rate tightening, user call 2026-12-04): N52/R35/SR12/SSR1 - the pull is free and unlimited, so the rates sit tighter than a paid gacha's market standard. Every draw path reads this one table (drawLook's per-slot ordinary rates, drawSingle's pool-wide roll), and the v188 guarantees outrank it unchanged.
// v192: UR joins as the fifth tier - N51.5/R35/SR12/SSR1/UR0.5.
// The half point comes off N. The god/super pools now draw from
// rank>=3 (SSR-or-above), and modePlan's ordinary-rate formula
// subtracts their SSR/UR shares separately (topShare), so the
// effective per-card rates still land on this table.
// Hidden special packs (secret spec): on each draw, one cumulative roll can
// force a special pack before the ordinary paths - checked in the order
// super (all-SSR-or-above + single brand) -> god (all-SSR-or-above) ->
// brand (single brand). v192: "SSR" here reads rank>=3, so a UR piece
// inside a god/super pack still counts - generation and verdict agree.
// If no brand has an SSR-or-above item in every slot of the mode pool, a super hit
// degrades to a god pack. These rates and conditions are NEVER written into
// player-facing strings; the result banners are decided from the drawn
// items themselves (see verdict), so a naturally drawn set with the same
// pattern earns the same celebration.
const SPECIAL_RATES={super:.0001,god:.001,brand:.01};
const modeCache={};
// task012: the draw pool is split by gacha mode - the v73
// unification kept one pool for every draw, but the 2026-11-29
// decision splits the draw only. The LADIES pool ('L', the
// default) drops mens-tagged items, the MENS pool ('M') drops
// ladies-tagged items, untagged items draw from both pools.
// The legacy 'ALL' pool (no gender filter) stays for tooling:
// share-link restores, stats estimates and sliced harnesses
// that pass 'ALL' or nothing. Special packs (brands /
// superBrands / canSSR / the rates) are recomputed per pool,
// so a forced pack can only ever come from its own pool.
function weighted(ids,group){
  const counts=new Map();
  ids.forEach(i=>counts.set(group[i].brand,(counts.get(group[i].brand)||0)+1));
  const weights=ids.map(i=>1/Math.sqrt(counts.get(group[i].brand)));
  let total=0;
  const cumulative=weights.map(w=>total+=w);
  return {ids,weights,pick(rng){
    const value=rng()*total;
    let lo=0,hi=ids.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(value<cumulative[mid])hi=mid;else lo=mid+1;}
    return ids[lo];
  }};
}
// --- Draw freshness (2026-11-24): the same SSR items (e.g. the ¥1,152,800
// PONT DES ARTS BELT, 3 times in one evening) repeated too often. Items
// drawn in the player's last 10 pulls (state.recent, maintained by
// extras.js resultExtras) are down-weighted x0.15 - user-calibrated, NOT a
// hard ban: weights never reach zero, so small SSR pools can never empty.
// Items not yet in the 図鑑 (state.found) get a slight x1.3 boost so
// collecting stays fresh. Both factors apply WITHIN a tier list only, so
// the base rarity rates (N51.5/R35/SR12/SSR1/UR0.5 since v192) and the hidden special-pack
// rates are mathematically untouched; forced special draws (super/god/
// brand) bypass suppression entirely but are still recorded into recent
// by resultExtras like every other draw. With no player state (tests,
// first run) the pick is exactly the old weighted pick.
const FRESH_RECENT_W=0.15, FRESH_NEW_BONUS=1.3;
function freshState(){
  if(typeof state==='undefined'||!state||!Array.isArray(state.recent))return null;
  const recent=new Set();
  for(const r of state.recent.slice(0,10)){
    const code=String(r&&r.code||'');
    const m=/^[gn]((?:\d{1,3}\.){4}\d{1,3})$/.exec(code);
    if(m)m[1].split('.').forEach((v,s)=>recent.add(s+':'+Number(v)));
    // v191: a single pull's code names its one slot directly, so a
    // piece drawn singly still suppresses like any other draw.
    const sm=/^s(\d)\.(\d+)$/.exec(code);
    if(sm)recent.add(Number(sm[1])+':'+Number(sm[2]));
  }
  return {recent,found:state.found||{}};
}
function pickFrom(w,slot,rng,fs){
  if(!fs||!w.ids.length)return w.pick(rng);
  let total=0;
  const cumulative=w.ids.map((id,k)=>{
    let mlt=1;
    if(fs.recent.has(slot+':'+id))mlt*=FRESH_RECENT_W;
    const it=catalog[slot][id];
    if(!(fs.found[it.id||it.source]>0))mlt*=FRESH_NEW_BONUS;
    return total+=w.weights[k]*mlt;
  });
  const value=rng()*total;
  let lo=0,hi=w.ids.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(value<cumulative[mid])hi=mid;else lo=mid+1;}
  return w.ids[lo];
}
function modePlan(mode){
  const m=mode==='M'||mode==='MEN'?'M':mode==='L'||mode==='WOMEN'?'L':'ALL';
  if(modeCache[m])return modeCache[m];
  // v84: memorial items (Mirei's gifts) are never drawable - they
  // are excluded from the index groups every draw path reads.
  const mem = typeof isMemorialItem==='function' ? isMemorialItem : (()=>false);
  // task012: genderTagOf lives in score2.js (loaded before
  // game.js). A sliced harness without it falls back to no
  // filter, which is exactly the legacy ALL pool.
  const tagOf = typeof genderTagOf==='function' ? genderTagOf : (()=>null);
  const excl = m==='L' ? 'M' : m==='M' ? 'L' : null;
  const groups=catalog.map(group=>group.reduce((acc,it,i)=>{ if(!mem(it) && (excl===null || tagOf(it)!==excl)) acc.push(i); return acc; },[]));
  const allBrands=[...new Set(groups.flatMap((ids,s)=>ids.map(i=>catalog[s][i].brand)))];
  // brands: at least one item in every slot.
  // superBrands: an SSR-or-above (rank>=3, v192) item in every slot -
  // currently none, so super hits degrade to god packs (see drawLook).
  const brands=allBrands.filter(b=>groups.every((ids,s)=>ids.some(i=>catalog[s][i].brand===b)));
  const superBrands=allBrands.filter(b=>groups.every((ids,s)=>ids.some(i=>catalog[s][i].brand===b&&rank(catalog[s][i])>=3)));
  const slots=groups.map((ids,s)=>{
    const group=catalog[s];
    if(!ids.length)throw Error(labels[s]+' の候補なし');
    const byTier=tiers.map((_,t)=>weighted(ids.filter(i=>rank(group[i])===t),group));
    const byBrand=brands.map(b=>ids.filter(i=>group[i].brand===b));
    const byBrandSSR=superBrands.map(b=>ids.filter(i=>group[i].brand===b&&rank(group[i])>=3));
    // v192: byTop is the god/super draw pool - rank>=3 (SSR-or-above)
    // in this slot. topShare splits that pool's pick weight between
    // SSR and UR, so the ordinary-rate formula below can subtract
    // the god/super injection from each tier separately.
    const byTop=weighted(ids.filter(i=>rank(group[i])>=3),group);
    let topW3=0,topW4=0;
    byTop.ids.forEach((id,k)=>{const r=rank(group[id]);if(r===3)topW3+=byTop.weights[k];else if(r>=4)topW4+=byTop.weights[k];});
    const topTot=topW3+topW4;
    const topShare={3:topTot?topW3/topTot:1,4:topTot?topW4/topTot:0};
    return {byTier,byBrand,byBrandSSR,byTop,topShare};
  });
  const canSSR=slots.every(s=>s.byTop.ids.length>0);
  const pSuper=canSSR?SPECIAL_RATES.super:0;
  const pGod=canSSR?SPECIAL_RATES.god:0;
  const pBrand=brands.length?SPECIAL_RATES.brand:0;
  const budget=slots.every(s=>s.byTier[0].ids.length)?.12:0;
  // v191: wild was .11 until the rate tightening - at the N52/R35/SR12/SSR1
  // table its star-SSR injection alone put ~2.4% SSR on the table, over
  // the 1% line before the ordinary path rolled at all (measured). At .03
  // the measured per-card rates land on the table (52.3/34.7/12.0/1.0 over
  // 60k simulated looks) while the hidden pack still turns up ~1 look in 33.
  const wild=canSSR&&budget?.03:0;
  slots.forEach(({byTier,byBrand,topShare},s)=>{
    const available=targetRates.reduce((n,w,t)=>n+(byTier[t].ids.length?w:0),0);
    slots[s].ordinary=targetRates.map((w,t)=>{
      const brandPart=pBrand?pBrand*byBrand.reduce((n,list)=>n+list.filter(i=>rank(catalog[s][i])===t).length/list.length,0)/brands.length:0;
      // v192: the god/super injection lands on rank>=3 as a whole;
      // topShare splits it between SSR and UR per slot, so each
      // tier's subtraction stays exact. The wild star stays SSR-only
      // (wild*.2 on tier 3), as in v191.
      return ((byTier[t].ids.length?w/available:0)-brandPart-(t===0?budget+wild*.8:t===3?wild*.2:0)-(t>=3?(pSuper+pGod)*topShare[t]:0))/(1-pSuper-pGod-pBrand-budget-wild);
    });
  });
  return modeCache[m]={slots,brands,superBrands,pSuper,pGod,pBrand,budget,wild};
}
function drawLook(mode,rng=Math.random,guarantee){
  const {slots,brands,superBrands,pSuper,pGod,pBrand,budget,wild}=modePlan(mode);
  const fs=freshState();
  const roll=rng(),star=Math.floor(rng()*5);
  // sequential special rolls on one cumulative roll: super, then god, then brand
  let kind='ordinary';
  if(roll<pSuper)kind=superBrands.length?'super':'god';
  else if(roll<pSuper+pGod)kind='god';
  else if(roll<pSuper+pGod+pBrand)kind='brand';
  else if(roll<pSuper+pGod+pBrand+budget)kind='budget';
  else if(roll<pSuper+pGod+pBrand+budget+wild)kind='wild';
  let ids;
  if(kind==='super'){
    const bi=Math.floor(rng()*superBrands.length);
    ids=slots.map(({byBrandSSR})=>{const list=byBrandSSR[bi];return list[Math.floor(rng()*list.length)];});
  }else if(kind==='god'){
    // v192: the god pool is rank>=3 (byTop), so a god pack may
    // carry UR pieces and still reads as a god pack in verdict.
    ids=slots.map(({byTop})=>byTop.pick(rng));
  }else if(kind==='brand'){
    const bi=Math.floor(rng()*brands.length);
    ids=slots.map(({byBrand})=>{const list=byBrand[bi];return list[Math.floor(rng()*list.length)];});
  }else{
    // ordinary / budget / wild paths: per-tier picks go through the
    // freshness weighting (forced special paths above bypass it on purpose)
    ids=slots.map(({byTier,ordinary},s)=>{
      let t=0;
      if(kind==='budget')t=0;
      else if(kind==='wild')t=s===star?3:0;
      else {let r=rng();while(t<tiers.length-1 && r>=ordinary[t])r-=ordinary[t++];}
      return pickFrom(byTier[t],s,rng,fs);
    });
  }
  // v188 (build-queue #8): a points-bought guarantee rides on top
  // of every path above and outranks them all - if the drawn five
  // do not already satisfy it, the weakest slot is re-picked from
  // the guaranteed tier (the SR guarantee splits SR / SSR at their
  // ordinary relative rates). Exactly one card is ever touched;
  // the re-pick goes through pickFrom, so the freshness weighting
  // still applies inside the tier. The reservation itself lives in
  // state (extras.js ptsBuy) and is spent by the draw's record,
  // never here - an aborted ceremony keeps it for the next pull.
  if(guarantee==='sr'||guarantee==='ssr'){
    const need=guarantee==='ssr'?3:2;
    const ranks=ids.map((id,s)=>rank(catalog[s][id]));
    if(Math.max.apply(null,ranks)<need){
      // v192: the promise is rank-based ("at least"), and the need
      // check above reads rank, so a UR card satisfies either
      // guarantee as drawn. The re-pick keeps SSR first for the
      // SSR promise, then UR (still "SSR or above"), then the SR
      // degradation; the SR promise splits its first try between
      // the SR tier and the tiers above it at their ordinary
      // relative rates, exactly as it split SR / SSR before.
      const tiersTry=guarantee==='ssr'?[3,4,2]:(rng()<(targetRates[3]+targetRates[4])/(targetRates[2]+targetRates[3]+targetRates[4])?[3,4,2]:[2,3,4]);
      const order=ranks.map((r,s)=>s).sort((a,b)=>ranks[a]-ranks[b]);
      let done=false;
      for(const t of tiersTry){
        if(done)break;
        for(const s of order){
          const w=slots[s].byTier[t];
          if(w&&w.ids.length){ids[s]=pickFrom(w,s,rng,fs);done=true;break;}
        }
      }
    }
  }
  return (kind==='super'||kind==='god'||kind==='brand'?'g':'n')+ids.join('.');
}
// v191 (build-queue #10): the single pull （単発）. One piece from
// the WHOLE pool of the current mode - no slot is chosen first.
// The tier roll uses the same targetRates, renormalised over the
// tiers the pool actually holds (drawLook's ordinary path does
// the same per slot), and the pick inside the tier walks the very
// same per-slot weighted lists drawLook reads, concatenated, so
// the brand weighting is identical; the freshness weighting
// (pickFrom's factors, applied here over the joined list) reads
// the same state. The special packs are outfit concepts and do
// not apply to a single piece. A points-bought guarantee rides
// exactly like drawLook's: if the drawn piece is below the
// guaranteed tier, it is re-picked from that tier pool-wide (the
// SR guarantee splits SR / SSR at their ordinary relative
// rates). The reservation is spent by the single's own record
// (extras.js recordSingleDraw), never here. Returns {s, id} -
// the piece's own slot and its index inside that slot's group.
function drawSingle(mode,rng=Math.random,guarantee){
  const {slots}=modePlan(mode);
  const fs=freshState();
  const lists=tiers.map((_,t)=>{
    const cand=[];
    slots.forEach((sl,s)=>{const w=sl.byTier[t];w.ids.forEach((id,k)=>cand.push({s,id,w:w.weights[k]}));});
    return cand;
  });
  const pickFromPool=cand=>{
    let total=0;
    const cumulative=cand.map(c=>{
      let mlt=1;
      if(fs){
        if(fs.recent.has(c.s+':'+c.id))mlt*=FRESH_RECENT_W;
        const it=catalog[c.s][c.id];
        if(!(fs.found[it.id||it.source]>0))mlt*=FRESH_NEW_BONUS;
      }
      return total+=c.w*mlt;
    });
    const value=rng()*total;
    let lo=0,hi=cand.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(value<cumulative[mid])hi=mid;else lo=mid+1;}
    return cand[lo];
  };
  const avail=targetRates.reduce((n,w,t)=>n+(lists[t].length?w:0),0);
  let t=0;{let r=rng();while(t<tiers.length-1&&r>=targetRates[t]/avail)r-=targetRates[t++]/avail;}
  let pick=pickFromPool(lists[t]);
  if(guarantee==='sr'||guarantee==='ssr'){
    const need=guarantee==='ssr'?3:2;
    if(rank(catalog[pick.s][pick.id])<need){
      // v192: same rank-based reading as drawLook's guarantee -
      // SSR first, then UR (still "SSR or above"), then SR.
      const tiersTry=guarantee==='ssr'?[3,4,2]:(rng()<(targetRates[3]+targetRates[4])/(targetRates[2]+targetRates[3]+targetRates[4])?[3,4,2]:[2,3,4]);
      for(const t2 of tiersTry){
        if(lists[t2].length){pick=pickFromPool(lists[t2]);break;}
      }
    }
  }
  return pick;
}
// v191: a single pull's code is 's<slot>.<id>' in `current`, so
// every path that sets `current` (a set draw, a closet judging, a
// restore) ends single mode by itself - there is no flag to leak.
// selected() decodes it to the one piece; selectedSlotOf() gives
// that piece's real slot (its position in the array is 0, which
// is NOT its slot).
function singleCodeOf(code){const sm=/^s(\d)\.(\d+)$/.exec(String(code||''));return sm?{s:Number(sm[1]),id:Number(sm[2])}:null;}
function selected(){
  const sc=singleCodeOf(current);
  if(sc){const it=catalog[sc.s]&&catalog[sc.s][sc.id];if(it)return [it];}
  const ids=current.includes('.')?current.slice(1).split('.').map(Number):Array.from(current,x=>parseInt(x,36));
  return ids.map((id,i)=>catalog[i][id]);
}
function selectedSlotOf(i){const sc=singleCodeOf(current);return sc?sc.s:i;}
function verdict(items,score){
  // BUDGET BREAK JP title lines (user directive, 2026-11-24): spicy, final,
  // witty - but the banned word never appears. EN label stays BUDGET BREAK.
  // (Defined inside verdict so test harnesses that slice this function out
  // of game.js keep working.)
  const SPICY_BREAK=[
    '成立してない。財布だけが無事。',
    '今日は解散。着替えて出直して。',
    '擁護不能。それが結論。',
    '財布は無傷。コーデは全滅。',
    '安くても、これは組めてない。'
  ];
  // Special results are read off the drawn items themselves, never the
  // draw path or the share-code prefix: the same five cards always earn
  // the same celebration, however they were drawn. Specials take
  // precedence over every score/price-based banner below.
  const sameBrand=items.length===5&&items.every(x=>x.brand===items[0].brand);
  // v192: the god judgment reads rank>=3 - a UR piece is SSR-or-
  // above, so a set mixing SSR and UR still descends as a god
  // pack. Generation agrees (god/super draw from the rank>=3
  // pool), and the banner is still read off the items alone.
  const allSSR=items.length===5&&items.every(x=>rank(x)>=3);
  // God-tier copy rule (user, 2026-11-24): celebration and mystique ONLY.
  // The copy must never state or hint at WHY the pack is special - no
  // rarity words, no aggregate claims, no conditions. It should read as a
  // legendary event, not as a mechanism. (Brand copy may name the brand:
  // it is printed on the cards anyway.)
  const GOD_LINES=[
    ['神域の一式が、降りた。','言葉を失う輝き。理由は、問わないで。'],
    ['伝説の扉が、開いた日。','神々が振り向く一式。'],
    ['神話級。ただ、それだけ。','二度と拝めないかもしれない輝き。']
  ];
  const SUPER_GOD_LINES=[
    ['神域の、その先。','伝説が、もう一段階ひらいた。'],
    ['天啓級の一式、降臨。','言葉を失う。ただ、まばゆい。'],
    ['神話が、今日ここに。','もう二度と拝めないかもしれない。']
  ];
  const vh=items.reduce((n,x)=>n+[...(x.brand+x.name)].reduce((a,c)=>a+c.charCodeAt(0),0),0);
  if(allSSR&&sameBrand){ const L=SUPER_GOD_LINES[vh%SUPER_GOD_LINES.length]; return ['supergod','SUPER GOD PACK',L[0],L[1]]; }
  if(allSSR){ const L=GOD_LINES[vh%GOD_LINES.length]; return ['god','GOD PACK',L[0],L[1]]; }
  if(sameBrand) return ['brand','BRAND PACK','全身 '+items[0].brand,items[0].brand+'だけで揃えた、堂々の一式。'];
  const low=items.filter(cheap).length, high=items.filter(rich).length;
  if(high===items.length) return ['jackpot','JACKPOT','全身、金銭感覚バグ。',items.length+'枚すべてが15万円以上。財布は蒸発した。'];
  if(low===items.length){
    // BUDGET BREAK is a verdict about the outfit, so it needs evidence: a
    // broken classification (dasai / wild_fail) or a genuine junk/atrocity
    // offense. An all-petit-prix outfit that is merely plain is an everyday
    // win - cheapness alone is not a failure either, so it gets the DAILY
    // WIN banner instead (same 'bust' pack theme, softer verdict). The JP
    // title lines are spicy but never use the word the user banned on
    // 2026-11-24; the EN label stays BUDGET BREAK.
    const harsh=!score||!score.v2||score.cls==='dasai'||score.cls==='wild_fail'||(typeof personaOffense==='function'&&score.reasons&&personaOffense(items,score));
    if(harsh){ const h2=items.reduce((n,x)=>n+[...(x.brand+x.name)].reduce((a,c)=>a+c.charCodeAt(0),0),0);
      return ['bust','BUDGET BREAK',SPICY_BREAK[h2%SPICY_BREAK.length],'全身'+items.length+'点とも4,000円以下。むしろ買い物上手かも。']; }
    const soft=[
      ['DAILY WIN','日常の勝ち組。映えは次の機会に。'],
      ['DAILY WIN','全員プチプラ、でも全員仕事してる。'],
      ['DAILY WIN','財布は無傷。普段着としては勝ち組よ。'],
      ['DAILY WIN','安くても、まとまりは本物。日常の勝ち組。'],
    ];
    const h=items.reduce((n,x)=>n+[...(x.brand+x.name)].reduce((a,c)=>a+c.charCodeAt(0),0),0);
    const [kick,ttl]=soft[h%soft.length];
    return ['bust',kick,ttl,'全身'+items.length+'点とも4,000円以下。むしろ買い物上手かも。'];
  }
  if(low===items.length-1 && high===1){
    const pos=items.findIndex(rich);
    return ['wild','WILD CARD',labels[pos]+'だけ、世界線が違う。','残り'+(items.length-1)+'点はプチプラ。一点に予算を全振り！'];
  }
  return ['mix','STYLE MIX','本日のミックスコーデ','一番高いのは'+labels[items.indexOf(items.reduce((a,b)=>a.price>b.price?a:b))]+'。'];
}
function outfitFit(items){
  const [top,bottom,shoes,bag,accessory]=items;
  const has=(item,re)=>item && re.test(item.name);
  const adjustments=[];
  function apply(condition,points,note){if(condition)adjustments.push({points,note});}
  const innerBottom=has(bottom,/インナー.*スパッツ|LONG JOHNS|UNDERPANTS/i);
  const tank=has(top,/タンクトップ|TANK TOP/i);
  apply(innerBottom,-24,'ボトムスが肌着一枚で、外出用のパンツがない');
  apply(has(top,/エアバリアインナー|保温肌着/),-13,'インナーが外側のトップスになっている');
  apply(innerBottom && tank,-10,'肩を出すトップスと防寒用のスパッツで季節感が離れている');
  apply(has(shoes,/上履き|室内用|携帯スリッパ/),-12,'屋外用の一式に室内履きが入っている');
  apply(has(bag,/ポリ袋|クラフト紙袋/),-8,'持ち運び用の袋がバッグの代わりになっている');
  apply(has(top,/DOWN JACKET|あったか即戦力フリース/i) && has(shoes,/サンダル|SANDAL/i),-9,'防寒トップスとサンダルで季節感が離れている');
  apply(tank && !innerBottom && has(bottom,/JEANS|デニム|ジーンズ|ハーフパンツ|SHORTS/i),5,'軽いトップスに普段着のボトムスを合わせている');
  apply(has(top,/DENIM|FLANNEL|ネルシャツ/i) && has(bottom,/DENIM|JEANS|ジーンズ/i),5,'上下の生地やワークテイストに共通点がある');
  apply(has(top,/KNIT|SWEATER|ニット/i) && has(accessory,/KNIT CAP|BEANIE|ニット帽/i),4,'トップスと帽子のニットが呼応している');
  apply(has(top,/SHIRT|シャツ/) && has(bottom,/TROUSER|スラックス/) && has(shoes,/LOAFER|DERBY|ローファー/),8,'シャツから革靴までドレス感が揃っている');
  function shade(item){
    const shadeText=(item.name.split(' / ').slice(1).join(' ') || item.name).toUpperCase();
    for(const [name,pattern] of [['明るい白系',/\b(WHT|WHITE|ALABASTER|IVORY)\b|オフホワイト/],['黒系',/\b(BLK|BLACK)\b|ブラック/],['ブラウン系',/\b(BRW|BROWN|COGNAC)\b/]]){
      if(pattern.test(shadeText))return name;
    }
  }
  const shoeColor=shade(shoes);
  apply(shoeColor && shoeColor===shade(bag),4,'靴とバッグの'+shoeColor+'がつながっている');
  // Tops and bottoms establish most of the visible silhouette.
  const weights=[32,32,17,12,7];
  const weightSum=items.reduce((sum,_,i)=>sum+weights[i],0);
  const foundation=Math.round(items.reduce((sum,item,i)=>sum+item.street.points*weights[i],0)/weightSum);
  const role=item=>item?.street.role;
  const practical=items.filter(x=>['underlayer','utility','specialUse'].includes(role(x))).length;
  apply(practical>=2 && ['layering','underlayer'].includes(role(top)),-7,'薄いトップスに実用品が複数重なり、外出着の軸が弱い');
  apply(['layering','underlayer'].includes(role(top)) && role(bottom)==='underlayer' && ['polished','statement'].includes(role(shoes)),-4,'上下のラフさに対して靴だけが装飾寄り');
  apply(role(top)==='polished' && role(bottom)==='polished' && role(shoes)==='polished',5,'上下と足元のドレス感が一貫している');
  apply(items.filter(x=>role(x)==='statement').length>=4,-6,'主張の強い品が重なり、視線を集める場所が分散している');
  apply(top.style===bottom.style && bottom.style===shoes.style && practical===0,4,'上下と靴のテイストがつながっている');
  apply(top.style==='e' && bottom.style==='p' && shoes.style==='s' && role(top)!=='statement',-6,'端正な上半身に個性派のボトムスとストリートの靴が重なる');
  apply(role(top)==='statement' && role(bottom)==='statement' && top.style!==bottom.style,-9,'上下が違うテイストで、ともに主役を主張する');
  const print=/レオパード|迷彩|ヒョウ|花柄|チェック柄|ドット柄|ボーダー柄|ストライプ柄|千鳥柄|LEOPARD|CAMO(?:UFLAGE)?|FLORAL|PAISLEY|PLAID/i;
  const topPrint=top.name.match(print)?.[0],bottomPrint=bottom.name.match(print)?.[0];
  apply(topPrint && bottomPrint && topPrint!==bottomPrint,-10,'上下で異なる柄が主張している');
  const cold=/ダウンジャケット|中綿|ボアジャケット|防寒|ダウンコート|ムートン|DOWN JACKET|PUFFER/i;
  const summer=/サンダル|ビーチサンダル|SANDALS?|SLIDES?/i;
  apply(cold.test(top.name) && summer.test(shoes.name) && !has(top,/DOWN JACKET|あったか即戦力フリース/i),-13,'防寒アウターと開放的な足元で季節感が分かれる');
  apply(/ハーフパンツ|ショートパンツ|SHORTS/i.test(bottom.name)&&cold.test(top.name),-9,'防寒トップスに脚を出すボトムスが重なる');
  const tailored=/スラックス|センタープレス|テーラード|TAILORED|PLEATED TROUSERS/i;
  const sport=/ジャージ|トラックパンツ|トレーニング|TRACK PANTS|TRAINING/i;
  apply(sport.test(bottom.name)&&/パンプス|ドレスシューズ|PUMPS|OXFORD/i.test(shoes.name),-8,'トレーニング寄りのパンツにドレス靴が入る');
  apply(tailored.test(bottom.name)&&/シャツ|ジャケット|BLAZER|SHIRT/i.test(top.name)&&!sport.test(top.name),6,'シャツやジャケットがボトムスの仕立てを引き立てる');
  apply(/スウェット|フーディ|パーカー|HOODIE/i.test(top.name)&&/カーゴ|デニム|ジーンズ|CARGO|JEANS/i.test(bottom.name)&&/スニーカー|SNEAKER|ALL STAR/i.test(shoes.name),7,'フーディやスウェットからパンツ、スニーカーまで街着の流れがある');
  const coldAccessory=accessory && /マフラー|手袋|耳当て|MUFFLER|WINTER GLOVES/i.test(accessory.name);
  apply(tank&&coldAccessory,-8,'肩を出したトップスと防寒小物の季節感が離れる');
  apply(topPrint&&bottomPrint===topPrint&&top.style===bottom.style,5,'上下で同じ柄を繰り返している');
  const balance=Math.max(0,Math.min(100,foundation+adjustments.reduce((n,a)=>n+a.points,0)));
  return {balance,foundation,adjustments};
}

function scoreLook(items) {
  if (typeof scoreV2 === 'function') return scoreV2(items);
  return scoreLookV1(items);
}
function scoreLookV1(items) {
  const sum = items.reduce((total,item)=>total+item.price,0);
  const price = Math.max(0,Math.min(100,Math.round(100*Math.log10(Math.max(1,sum/6500))/2.18)));
  const {balance,foundation,adjustments}=outfitFit(items);
  const counts={};
  for(const item of items) counts[item.style]=(counts[item.style]||0)+1;
  const sorted=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
  const reason='アイテムの街着適性 '+foundation+'点。'+(adjustments.length
    ? adjustments.map(a=>a.note+'（'+(a.points>0?'＋':'−')+Math.abs(a.points)+'）').join('。')+'。'
    : '組み合わせによる追加の加減点はありません。');
  const fit=Math.max(0,Math.min(100, Math.round((balance-69)*3.15+65)));
  const base=Math.round(price*.23+fit*.77);
  const bonuses=[];
  const matches=counts[sorted[0]];
  if(matches>=3) bonuses.push([names[sorted[0]]+'統一ボーナス',matches-2,'style',sorted[0]]);
  const brands={};
  for(const item of items) brands[item.brand]=(brands[item.brand]||0)+1;
  const brand=Object.keys(brands).sort((a,b)=>brands[b]-brands[a])[0];
  if(brand && brands[brand]>=2) bonuses.push([brand+' × '+brands[brand]+' 同ブランドボーナス',brands[brand]-1,'brand',brand]);
  const overall=Math.min(100,base+bonuses.reduce((n,b)=>n+b[1],0));
  return {price,balance:fit,overall,reason,bonuses,base};
}
function lookComment(items,balance){
  if (typeof scoreV2 === 'function') return scoreV2(items).reasonComment;
  return lookCommentV1(items,balance);
}
function lookCommentV1(items,balance){
  const [top,bottom,shoes,bag,acc]=items;
  const has=(item,regex)=>item && regex.test(item.name);
  const tank=has(top,/タンクトップ|TANK TOP/), shorts=has(bottom,/短パン|ハーフパンツ|SHORTS?\b/);
  const boots=has(shoes,/BOOTS?\b/),sandals=has(shoes,/サンダル|SLIDER|SANDAL/);
  const total=items.reduce((n,x)=>n+x.price,0);
  const lead=items.reduce((a,b)=>a.price>=b.price?a:b);
  const subject=labels[items.indexOf(lead)];
  const share=Math.floor(100*lead.price/total);
  const seed=items.reduce((hash,item)=>Array.from(item.name).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,hash),7);
  const pick=lines=>lines[seed%lines.length];
  if(items.every(x=>x.brand===top.brand))return 'トップスから最後の小物まで、すべて'+top.brand+'。ブランド名を五度見するパック。';
  if(has(bottom,/インナー.*スパッツ/)) return '防寒用スパッツの上に重ねるパンツが欲しい。'+(tank?'タンクトップとの季節差も大きい。':'小物よりも、まず外側の一枚で印象が変わる。');
  const notes=[];
  const add=(test,...lines)=>{if(test)notes.push(...lines)};
  add(tank && shorts && sandals,'タンクトップ、短パン、サンダル。天気予報だけは確認して出かけたい。');
  add(tank && boots,'肩は夏休み、足元はブーツ。季節の境目がちょうど膝にある。');
  add(tank && balance>=82,'全体はきれいにまとまっているのに、上はタンクトップ一枚。袖を足すか、潔さを取るか。');
  add(tank && has(acc,/PANDA|CHOKER|NECKLACE/),'タンクトップが額縁になって、首元のアクセサリーが主役に。');
  add(has(top,/DENIM/) && has(bottom,/DENIM|JEANS|ジーンズ/),'上下ともデニム。別々に引いた二枚がセットアップ気分を出している。');
  add(has(top,/FLANNEL|FLANNNEL/) && has(bottom,/DENIM|JEANS|ジーンズ/),'ネルシャツとデニム。ガチャに任せた上下が、古着屋の店員並みに気が合った。');
  add(has(top,/DOWN JACKET|FLEECE/) && (shorts||sandals),'上半身は防寒対策ばっちり。下半身にはその連絡が届いていない。');
  add(has(top,/HOODIE|SWEAT/) && has(bottom,/SWEAT/),'上下にスウェットが揃った。着心地部門なら優勝候補。');
  add(shorts && boots,'短パンの裾からブーツまで、脚まわりだけで十分に見せ場がある。');
  add(has(top,/LEATHER|BIKER/) && sandals,'レザーで固めた上半身から、足元だけ先に夏へ。');
  add(has(top,/KNIT|SWEATER/) && has(acc,/BEANIE|KNIT CAP/),'帽子とトップスでニットが呼応。最後に引いた帽子が意外なまとめ役。');
  add(has(acc,/CAT EAR/),'最後に猫耳が登場。ここまで服に集まっていた視線が一気に頭の上へ。');
  add(has(acc,/PANDA/),'最後の一枚で首元にパンダが着席。このコーデでいちばん目が合う相手。');
  add(has(bottom,/BAGGY|WIDE LEG/) && has(top,/JUMBO|オーバーサイズ/),'上下ともゆったり。シルエットの大胆さでは意見が一致した。');
  add(has(bag,/エコバッグ/) && lead.price>=120000,'手には'+yen(bag.price)+'のエコバッグ。'+subject+'に'+yen(lead.price)+'かけても、袋代は節約。');
  add(has(bag,/ポリ袋/),'バッグ枠から半透明のポリ袋が登場。持ち物まで含めてコーディネート。');
  add(has(bag,/クラフト紙袋/),'仕上げはクラフト紙袋。出かける前から買い物帰りに見える。');
  add(has(acc,/蝶ネクタイ/),'蝶ネクタイを一つ足しただけで、集合写真の司会者が決まった。');
  add(has(shoes,/スリッパ/),'足元はスリッパ。玄関に着いた時点でコーデが完成する。');
  const material=notes.length?pick(notes):'';
  let money='';
  if(share>=60 && lead.price>=50000)money=pick([subject+'だけで総額の'+share+'％。残りを全部足しても届かない。',subject+'に'+yen(lead.price)+'。予算の'+share+'％がこの一枚に集まった。',lead.brand+'の'+subject+'が総額の'+share+'％を占有。ほかのアイテムは予算を譲り合った。']);
  if(material || money)return material+money;
  const fitting=outfitFit(items).adjustments.filter(x=>Math.abs(x.points)>=5);
  if(fitting.length){const detail=fitting.reduce((a,b)=>Math.abs(a.points)>=Math.abs(b.points)?a:b);return detail.note+'。'+(detail.points>0?'ここが今回の着こなしの決め手。':'全体の印象はこの組み合わせに引っ張られる。');}
  if(tank)return yen(top.price)+'のタンクトップ一枚で登場。上半身を軽くしたぶん、'+bag.brand+'のバッグがよく見える。';
  const groups=Object.groupBy?Object.groupBy(items,x=>x.brand):items.reduce((a,x)=>((a[x.brand]??=[]).push(x),a),{});
  const repeated=Object.values(groups).find(g=>g.length>=2);
  if(repeated)return repeated[0].brand+'が'+repeated.length+'点。別々に引いたのに、同じ店から帰ってきたような顔ぶれ。';
  if(items.every(cheap))return '全部合わせて'+yen(total)+'。一式揃えたあとのレシートが今日いちばんの見どころ。';
  if(shoes.style===bag.style)return pick(['足元とバッグの方向性が一致。別ブランドでも端と端でまとまった。',shoes.brand+'の靴と'+bag.brand+'のバッグが同じテイスト。小物から逆算したような組み合わせ。']);
  return pick([top.brand+'のトップスに'+shoes.brand+'の靴。総額のうち'+subject+'が'+share+'％を占めるミックス。',bottom.brand+'のボトムスから'+shoes.brand+'の靴へ。最後に'+(acc||bag).brand+'が加わるブランド横断コーデ。']);
}
function celebrate(theme){
  const hearts=theme==='hearts'||theme==='heartsSoft';
  const field=document.createElement('div');field.className='particles '+theme;field.setAttribute('aria-hidden','true');
  let cfi=0;
  for(let k=0;k<(theme==='supergod'?110:theme==='god'?65:theme==='brand'?44:theme==='hearts'?26:theme==='heartsSoft'?12:32);k++){
    const bit=document.createElement('i');bit.style.setProperty('--x',Math.random()*100+'%');bit.style.setProperty('--d',(hearts?Math.random()*1.4:Math.random()*.5)+'s');bit.style.setProperty('--h',hearts?330+Math.floor(Math.random()*30):Math.floor(Math.random()*360));
    // v44 (rev1): the ✦/✧ glyphs retire for the wife's photo-grade
    // sparkle singles; god-tier themes also rain cut confetti
    // pieces. Hearts and the bust arrow stay glyphs (test-pinned).
    if(theme==='bust')bit.textContent='↓';
    else if(hearts)bit.textContent=(k%3?'♥':'✿');
    else if((theme==='god'||theme==='supergod'||theme==='brand')&&k%4===3&&typeof CR_CONFETTI!=='undefined'){bit.className='cf';bit.style.backgroundImage='url('+CR_CONFETTI+')';const ci=cfi++;bit.style.backgroundPosition=(ci%4*33.333)+'% '+(Math.floor(ci/4)%3*50)+'%';}
    else if(typeof CR_SPARKLE!=='undefined'){bit.className='spk';bit.style.backgroundImage='url('+CR_SPARKLE[k%3]+')';}
    else bit.textContent=(theme==='god'||theme==='supergod')?'✧':'✦';
    field.append(bit);
  }
  document.body.append(field);setTimeout(()=>field.remove(),hearts?3600:2200);
}
// v29: the full-screen peak for the pull's best moment - an SSR in
// the set, a 100-point score, or a special pack (god / supergod /
// brand, read off the verdict theme). Armed only by a real opening
// (peakArmed, consumed by finish), so restores, skips and closet
// consultations never fire it; gentle() suppresses it entirely.
// Tap dismisses; otherwise it hands back to Stage A after ~1.5 s.
// The featured item is the highest tier (ties: highest price); the
// caption is live text in the serif face - nothing is baked in.
// v152 (user call 2026-12-02): the 1.5 s hand-back fired while
// the player was still looking - the peak is a moment to SAVOUR,
// and the tap is the way out. The timer is a rescue only now
// (9 s: a stuck overlay can never trap the result screen), and
// peakToken retires a pending rescue the moment its peak is
// dismissed by tap or replaced by a newer peak, so a stale
// timer can never close a peak it does not belong to.
let peakToken=0;
function showPeak(items,score,theme,kicker){
  const maxTier=Math.max(...items.map(rank));
  const special=theme==='god'||theme==='supergod'||theme==='brand';
  if(!(maxTier>=3||score.overall===100||special))return; // v192: UR (4) peaks like SSR
  const po=byId('peakOverlay');if(!po)return;
  const pburst=byId('peakBurst');if(pburst&&!pburst.dataset.w){pburst.dataset.w='1';pburst.addEventListener('error',()=>pburst.remove());} // v44: builds without the burst art drop the node instead of flashing a broken image
  const best=items.reduce((a,b)=>(rank(b)>rank(a)||(rank(b)===rank(a)&&b.price>a.price))?b:a,items[0]);
  const img=byId('peakImg');if(img){img.src=best.img;img.alt=best.brand+' '+best.name;if(typeof crImg==='function')crImg(img,selectedSlotOf(items.indexOf(best)));if(img.classList)img.classList.toggle('noMultiply',typeof isModelPhoto==='function'&&isModelPhoto(best));}
  // v124: the peak card is the determined card at the large size
  // step - same frame / mat / inner / stage / copy structure and
  // badge language as the result cards; only the tier skin, the
  // kicker text and the NEW mark are set per pull.
  const brank=rank(best);const bmem=typeof isMemorialItem==='function'&&isMemorialItem(best);
  const pc=byId('peakCard');if(pc)pc.className='peakCard card r'+brank+(bmem?' memorial':'');
  const pph=byId('peakPh');if(pph)pph.className='ph r'+(bmem?'Memorial':brank)+' stage';
  const pt=byId('peakTier');if(pt){pt.textContent=special?kicker:maxTier===4?'UR':maxTier===3?'SSR':'PERFECT';pt.classList.toggle('badgeMemorial',!!bmem);}
  const pb=byId('peakBrand');if(pb)pb.textContent=best.brand;
  const pst=byId('peakStyle');if(pst)pst.textContent=names[best.style];
  const pn=byId('peakName');if(pn)pn.textContent=typeof displayItemName==='function'?displayItemName(best.name):best.name;
  const pp=byId('peakPriceNum');if(pp)pp.textContent=yen(best.price).replace(/^¥/,'');
  const pnw=byId('peakNew');if(pnw)pnw.hidden=!(typeof isNewItem==='function'&&isNewItem(best));
  const pl=byId('peakLine');if(pl)pl.textContent=score.overall===100?'文句なしの満点コーデ。':special?stageHeadline(items,score,theme,kicker):''; // v120 (task030): the fallback poetic caption was removed by decision (2026-11-30)
  po.hidden=false;
  if(typeof sfxWin==='function')sfxWin();
  const myPeak=++peakToken;
  schedule(()=>{if(peakToken===myPeak)po.hidden=true;},9000); // v152: rescue only - the tap (below) is the intended way out
}
function card(index) {
  const item = selected()[index];
  const slotIndex = selectedSlotOf(index); // v191: a single pull's card wears its piece's real slot (label, image fallback, detail sheet) - identity for every set draw
  const tier = rank(item);
  const mem = typeof isMemorialItem==='function'&&isMemorialItem(item); // v84
  const el = document.createElement('article');
  el.className = 'card r' + tier + (mem?' memorial':'');
  // task020: the determined perfect-card DOM (spec design/perfect-card-spec.md).
  // .ph stays the photo box (the reveal cells + the v20-v22 test-ui pins
  // still use it) and .copy stays the info area (the v15.1 price pin +
  // finish() bonusMark target it). Tier decoration is CSS-gated, so the
  // template stays one shape: corners only for SR/SSR, the line-only
  // corner symbol for SR, 12 motes / 4 sparks (SR shows 6 motes).
  const cn = tier>=3?'#crCorner':tier===2?'#crCornerLine':''; // v192: UR takes the top corner mark too
  const cornerPair=(a,b)=>'<svg class="corner '+a+'" aria-hidden="true"><use href="'+cn+'"/></svg><svg class="corner '+b+'" aria-hidden="true"><use href="'+cn+'"/></svg>';
  const corners = cn?cornerPair('tl','tr'):'';
  const cornersB = cn?cornerPair('bl','br'):'';
  el.innerHTML = '<span class="frameGem"></span><div class="cardMat"><div class="cardInner">'
   + corners
   + '<div class="ph r' + tier + ' stage"><div class="rays"></div><div class="pillar"></div><img class="phImg"><div class="stageFoil"></div><i class="sweepBand" aria-hidden="true"></i><div class="motes">' + '<i></i>'.repeat(12) + '</div>' + '<span class="spark"></span>'.repeat(4) + cornersB + '<span class="badge"></span></div>'
   + '<div class="stageRule"></div>'
   + '<div class="copy"><div class="brandRow"><span class="brand"></span><span class="slot"></span></div><strong class="name"></strong><div class="tags"><span class="styleTag"></span></div><div class="priceRow"><span class="priceLabel">PRICE</span><b class="price"><small>¥</small><span></span></b></div></div>'
   + '</div></div><div class="foil"></div><div class="foilHard"></div>';
  const image = el.querySelector('.phImg');
  // v22.2: NO loading='lazy' / decoding='async' here - iOS Safari
  // never triggers lazy images built off-screen (the v20-v22 blank
  // result cards). The photo is the .ph stage box now (task020);
  // the rarity frame lives on .card itself.
  image.src=item.img;
  image.alt = item.brand + ' ' + item.name;
  if(typeof crImg==='function')crImg(image,slotIndex);
  if(typeof isModelPhoto==='function'&&isModelPhoto(item)&&image.classList)image.classList.add('noMultiply');
  el.querySelector('.badge').textContent = mem?'メモリアル':tiers[tier];
  if(mem){ // v84: the memorial frame + badge override the tier skin
   const phEl=el.querySelector('.ph');if(phEl)phEl.className='ph rMemorial stage';
   const bdEl=el.querySelector('.badge');if(bdEl)bdEl.classList.add('badgeMemorial');
  }
  if(typeof isNewItem==='function'&&isNewItem(item)){const nb=document.createElement('span');nb.className='newBadge';nb.textContent='NEW';const st=el.querySelector('.stage');if(st)st.append(nb);else el.append(nb);}
  el.querySelector('.brand').textContent = item.brand;
  el.querySelector('.slot').textContent = labels[slotIndex];
  el.querySelector('.name').textContent = typeof displayItemName==='function'?displayItemName(item.name):item.name;
  el.querySelector('.styleTag').textContent = names[item.style]; // v80: style only
  // v124 (user call, 2026-11-30): the gender pill leaves the result
  // card face - the tags row is the style chip alone, on one line.
  // The gender tag still renders in the detail sheet (#detailAttrs)
  // and on the reveal cells, so no information is lost.
  el.querySelector('.price span').textContent = yen(item.price).replace(/^¥/,'');
  const href=productLink(item);if(href){const link=document.createElement('a'); link.href=href; link.rel='noopener'+(item.affiliateEnabled?' sponsored':'');link.target='_blank';link.textContent=item.affiliateEnabled?'PR・購入先':'商品情報';link.onclick=()=>eventLog('product_click',{id:item.id});el.querySelector('.copy').append(link);}
  el.title='タップで詳細';
  el.addEventListener('click',e=>{if(e.target.closest('a'))return;if(typeof openDetail==='function')openDetail(item,slotIndex,undefined,el);}); // v186 (task032): the card hands itself over for the shared-element flight
  return el;
}
function finish(showEffects=false) {
  cancel();
  if(typeof setBgmDuck==='function')setBgmDuck(false); // task030: a skip (or any settle) lifts the charge duck
  stopReveal(); // v46: settling tears down the phase-1 reveal, wherever it stood
  const wantPeak=peakArmed;peakArmed=false; // v29: the peak moment is armed only by a real pack opening (see showPeak)
  const items = selected();
  const score=scoreLook(items);
  const [theme,kicker,title]=verdict(items,score);
  const comment=lookComment(items,score.balance);
  // task027 (spec 1): scoring lives in the room consultation only.
  // The gacha result renders NO score, grade, title, stat block or
  // diagnosis - the engine still computes everything (records,
  // determinism, the room), it is simply not shown on this screen.
  const isCloset=(typeof reviewSource!=='undefined'&&reviewSource==='closet');
  if(isCloset){deferResultFx=false;pendingResultFx=null;} // v135: the room consultation never defers its celebration
  // v40 slimming (user directive 2026-11-25): the #outcome banner is
  // gone - it stacked a classification label, a second headline and
  // an auto comment on top of the one gold title and Mirei's review.
  // The verdict values still drive the peak moment and the share
  // text below (v141: no longer the celebrate rain); they are
  // simply not rendered as a card.
  // v141 (user call 2026-12-01): the score-linked particle rain is
  // RETIRED at both ends - no verdict-theme celebrate on the gacha
  // result (it also contradicted task027: no scoring judgement on
  // that screen) and no jackpot / bust rain on the room result.
  // celebrate() itself stays: the room's affection hearts
  // (hearts / heartsSoft, via extras.js) are not score-linked.
  if(!handoverFade)byId('stage').hidden = true; // v140: during the landing crossfade the stage stays standing as the fading overlay (landFromStage settles it)
  byId('scores').classList.toggle('award',showEffects===true && !gentle());
  byId('result').hidden = false;
  byId('result').classList.toggle('noScore',!isCloset); // task027: CSS retires the score furniture on the gacha result
  const grid = byId('grid');
  grid.classList.toggle('compact',!isCloset); // task027 (follow-up 3): the gacha five use the small size class so the whole result fits one screen; the room keeps the full cards
  grid.classList.remove('single'); // v191: a set result never keeps the single pull's one-big-card layout
  const slDone=byId('singleLine');if(slDone)slDone.hidden=true; // v191: the single pull's flavor / cheer lines retire with its result
  if(grid.dataset.complete !== current) grid.replaceChildren(...items.map((_,i) => card(i,false)));
  grid.dataset.complete = current;
  const total = yen(items.reduce((sum,item) => sum + item.price,0));
  byId('total').textContent = total;
  paintTotalClass(byId('stageATotalLine'),items.reduce((sum,item) => sum + (item.price||0),0)); // v171: the settled total speaks its class colour in the room too - the colour language is game-wide (design section 7-8-1). On the gacha path buildReveal clears this in the same breath and the class is re-earned flip by flip.
  byId('scores').hidden=!isCloset; // task027: the whole scoring section (title / chips / honors / params) renders for the room consultation only
  const rmDone=byId('resultMirei');if(rmDone)rmDone.hidden=!isCloset; // v135: Mirei's block lives in the room only - the gacha result carries no comment at all; the room consultation still shows it
  byId('result').classList.toggle('consult',isCloset); // v137: one-page consultation layout (CSS retires the full grid, compacts the furniture)
  // v137: on the consultation result the five items ride as mini
  // icons - a tap opens the same detail sheet the full cards open.
  // The gacha result keeps its cards; the closet grid stays built
  // (marks, share, records read it) but is not displayed.
  const minis=byId('consultMinis');
  if(minis){
    minis.hidden=!isCloset;
    if(isCloset){
      minis.replaceChildren(...items.map((item,i)=>{
        const b=document.createElement('button');
        b.type='button';b.className='consultMini r'+rank(item);
        const img=document.createElement('img');img.src=item.img||'';img.alt='';if(typeof crImg==='function')crImg(img,i);b.append(img);
        const lab=document.createElement('span');lab.className='consultMiniSlot';lab.textContent=labels[i]||'';b.append(lab);
        b.setAttribute('aria-label',(item.brand||'')+' '+(item.name||'')+'の詳細を開く');
        b.addEventListener('click',()=>{if(typeof openDetail==='function')openDetail(item,i,undefined,b);}); // v186 (task032): the mini hands itself over for the shared-element flight
        return b;
      }));
    }else minis.replaceChildren();
  }
  // v38: the Stage B header shows the total only - there is no
  // breakdown to display (the total is computed from the five
  // final stats shown in the params block; user decision).
  if(isCloset){
   countUp(byId('overall'),score.overall,()=>{if(typeof sfxSettle==='function')sfxSettle();},v=>renderScoreGlyphs(v)); // v47: a soft settle lands with the number; v57: the glyph layer mirrors the count
   const gl=byId('gradeLetter');if(gl)gl.textContent=(typeof outfitStatRank==='function')?outfitStatRank(score.overall):''; // v44: live grade letter inside the seal art (Stage B)
   if(gl)renderGradeEmblem(gl.textContent); // v59: the finished emblem art for the same grade (the letter stays as its text form)
  }
  // v40: the auto-generated lead comment (#review, the reasonComment
  // paragraph) no longer renders on the result - ALL feedback lives
  // in Mirei's review below. The comment text itself still feeds the
  // share post at the end of finish().
  const reviewFull=byId('reviewFull');
  // task027: the room gets the full review. v135: the gacha result
  // gets NO Mirei comment at all (user call 2026-12-01 - her voice
  // lives in the room; the result keeps the total, the NEW marks,
  // the five cards and the buttons). gachaCheerLines stays in
  // extras.js as retained code, like renderRadar.
  // task027 (follow-up 4): in the room the review renders as
  // conversation - one short sentence per line (splitDiagLines at
  // render time; outfitReview's own line array stays untouched).
  const reviewLines=isCloset?((typeof splitDiagLines==='function')?splitDiagLines(outfitReview(items,score)):outfitReview(items,score)):[];
  reviewFull.replaceChildren(...reviewLines.map(t=>{const p=document.createElement('p');p.textContent=t;return p;}));
  if(isCloset){renderParams(score);renderBonusChips(score,items);if(typeof renderScoreFlow==='function')renderScoreFlow(score,items);} // v46.1: no renderRadar call - the stat bars are the only stat display (the radar duplicated them); renderRadar/radarSVG stay in extras.js as retained code
  // task007: result entrance springs (Pages + GSAP only; the
  // closet consultation renders through the same finish() but
  // keeps its quiet settle). countUp owns the number itself -
  // GSAP only moves the containers, so the two never compete.
  if(typeof springResult==='function'&&(typeof reviewSource==='undefined'||reviewSource!=='closet'))springResult();
  for(const el of grid.children) el.querySelectorAll('.bonusMark').forEach(mark=>mark.remove());
  if(isCloset)for(const m of (score.marks||[])){ // task027: combo marks are scoring furniture - room only
    items.forEach((item,i)=>{
      if(item[m.field]!==m.value)return;
      const mark=document.createElement('span');
      mark.className='bonusMark '+m.field;
      mark.textContent=m.field==='style'?'系統一致':'ブランド一致';
      grid.children[i].querySelector('.copy').append(mark);
    });
  }
  byId('status').textContent = '開封完了。コーデ総額 ' + total;
  resultExtras(items,score);
  resultApply(items,score,theme,kicker);
  packOpening=false;resetPackStage();
  if(showEffects===true && !gentle() && isCloset && typeof firePersonaFx==='function') firePersonaFx(); // task027: persona FX are diagnosis-driven - room only
  if(showEffects===true && wantPeak && !gentle() && (typeof reviewSource==='undefined'||reviewSource!=='closet')){const pk=()=>{showPeak(items,score,theme,kicker);if((theme==='god'||theme==='supergod')&&typeof playSE==='function')playSE('se-fanfare-high');};if(deferResultFx){const prevPeak=pendingResultFx;pendingResultFx=()=>{if(prevPeak)prevPeak();pk();};}else pk();} // task001: GOD / SUPER GOD pack (v135: deferred behind the flips on the unified result)
  history.replaceState(typeof navHistState==='function'?navHistState():null,'',(current.includes('.')?'#v6-'+resultMode+'-':current.length===5?'#v4-':'#v3-')+current);
  byId('share').href = 'https://twitter.com/intent/tweet?' + new URLSearchParams({
    // task027: the gacha share drops the score line with the rest of
    // the result's scoring display; Mirei's word is the cheer line.
    text:isCloset?(title+' '+total+'\n総合 '+score.overall+'点\n'+comment+'\n#コーデガチャ'):(title+' '+total+'\n'+(reviewLines[0]||'')+'\n#コーデガチャ'),url:location.href
  });
  byId('pull').hidden = byId('share').hidden = false;
  byId('skip').hidden = true;
  setBtnText(byId('pull'),'✦　もう一度引く'); // v149 (QA19): the v145 rename was static-only - the result landing kept writing the old "もう1パック開ける" label
  if(typeof setGachaState==='function')setGachaState('result'); // v87: the settled result owns the ホームに戻る button
  if(typeof syncBgm==='function')syncBgm(); // task001: result settles
  if(typeof onResultSettled==='function')onResultSettled(); // v189: a 10-pull set that just settled marks itself committed and repaints its controls (extras.js)
}
// v191: the single pull's settle. finish() cannot serve it - the
// scoring engine is an outfit engine (scoreV2 reads slot pairs
// and faults on one piece), and a single piece earns no outfit
// verdict, no title and no score records. So the single settles
// through this dedicated path: the same result screen, the same
// perfect card at the large size, the total plaque speaking the
// one price, and the record delegated to extras.js
// recordSingleDraw (which spends a reserved guarantee in the
// same save, like every draw record). The flips then run on the
// card exactly as a set's do (buildReveal reads selected()).
// The two quiet lines under the card are the piece's machine
// flavor and one existing evaluation-only cheer line
// (gachaCheerLines - evaluation only, no advice, no history, the
// standing gacha rule); no new pool is authored for this.
function finishSingle(showEffects=false) {
  cancel();
  if(typeof setBgmDuck==='function')setBgmDuck(false); // task030: a skip (or any settle) lifts the charge duck
  stopReveal();
  const wantPeak=peakArmed;peakArmed=false;
  const items=selected();const item=items[0];if(!item)return;
  const score={overall:0,balance:0,v2:null,reasons:null,marks:[]}; // inert: showPeak reads overall===100 only, resultApply reads the items' ranks only
  if(!handoverFade)byId('stage').hidden=true;
  byId('result').hidden=false;
  byId('result').classList.add('noScore'); // task027's rule holds for the single too: no score furniture on a gacha result
  byId('result').classList.remove('consult');
  const grid=byId('grid');
  grid.classList.remove('compact');grid.classList.add('single'); // the dedicated layout: one card, large (style.css #grid.single)
  if(grid.dataset.complete!==current)grid.replaceChildren(card(0,false));
  grid.dataset.complete=current;
  byId('total').textContent=yen(item.price);
  paintTotalClass(byId('stageATotalLine'),item.price||0);
  byId('scores').hidden=true;
  const rmDone=byId('resultMirei');if(rmDone)rmDone.hidden=true; // Mirei's block stays in the room; the single's two lines live under its card instead
  const minis=byId('consultMinis');if(minis){minis.hidden=true;minis.replaceChildren();}
  const sl=byId('singleLine');
  if(sl){
    sl.replaceChildren();
    const lines=(typeof singleResultLines==='function')?singleResultLines(item):null; // extras.js, inside the v147 flavor block - the widget build strips it there, so this stays a guarded hook here
    if(lines&&lines.flavor){const p=document.createElement('p');p.className='singleFlavor';p.textContent=lines.flavor;sl.append(p);}
    if(lines&&lines.cheer){const p=document.createElement('p');p.className='singleCheer';p.textContent=lines.cheer;sl.append(p);}
    sl.hidden=!sl.children.length;
  }
  byId('moreResult').hidden=false; // the flip doorway (全部めくる) lives here, as on a set result
  const cb=byId('consultBtn');if(cb)cb.hidden=true; // one piece is not an outfit - there is nothing to consult about
  byId('status').textContent='開封完了。'+item.brand+' '+item.name+'（'+yen(item.price)+'）';
  if(pendingRecord==='single'){pendingRecord='';if(typeof recordSingleDraw==='function')recordSingleDraw();} // the record (found / recent / counters / the guarantee spend) lands in its own save, exactly once
  resultApply(items,score,'single','');
  packOpening=false;resetPackStage();
  if(typeof springResult==='function')springResult(); // task007: the same entrance springs as a set result
  history.replaceState(typeof navHistState==='function'?navHistState():null,'','#v6-'+resultMode+'-'+current);
  byId('share').href='https://twitter.com/intent/tweet?'+new URLSearchParams({
    text:item.brand+' '+(typeof displayItemName==='function'?displayItemName(item.name):item.name)+' '+yen(item.price)+'\n#コーデガチャ',url:location.href
  });
  byId('pull').hidden=byId('share').hidden=false;
  byId('skip').hidden=true;
  setBtnText(byId('pull'),'✦　もう一度引く');
  if(typeof setGachaState==='function')setGachaState('result');
  if(typeof syncBgm==='function')syncBgm();
  if(showEffects===true&&wantPeak&&!gentle()){
    const pk=()=>{showPeak(items,score,'single','');}; // showPeak self-gates: an SSR single earns its peak, lesser tiers stay quiet
    if(deferResultFx){const prevPeak=pendingResultFx;pendingResultFx=()=>{if(prevPeak)prevPeak();pk();};}
    else pk();
  }
}
// Draw-stage pack. v22 built a three-layer card-pack kit (closed
// face / body / tear strip); v46 retires it for the pouch the HOME
// hero floats - the pack visibly IS the home pack now (user call:
// the thing you open must be the thing that opens). v121 swaps
// the pouch face for Pome's boutique pack, drawn per gacha mode
// (see stagePackFor). v131 retires the v125-v128 tear ceremony
// (split layers + the card bundle rising + the fan) wholesale:
// the opening is the pack ALONE. v136 retires the v131 fold-back
// in turn: the pack's crimp band TEARS along its perforation,
// following the player's swipe (or running by itself), light
// leaks from the cut, and the contents lift out as light before
// the unified result takes over (see the peel block below). No
// card back exists anywhere in the opening. HARD RULE (kit handoff, unchanged): the draw
// happens ONCE at opening start - packOpening guards re-entry, and
// the identical `current` feeds normal play, skip (finish) and the
// reduced-motion path (finish immediately), so no path can draw
// twice or consume an extra pack.
let packOpening=false;
let singlePresetCode=null; // v191: set by openSinglePack() for one openPack call - the single pull's pre-drawn 's<slot>.<id>' code
let peakArmed=false; // v29: set by openPack, consumed by finish() - restores, skips and closet judging never arm it
let deferResultFx=false;let pendingResultFx=null; // v135: while the unified result's flips run, finish() stashes its celebration here; revealFlourish() releases it
function resetPackStage(){
  // v140: while the landing crossfade runs, the stage is the
  // fading overlay - resealing now would snap the torn pack
  // shut mid-fade. Only the peel state clears; endHandover
  // calls back for the real reseal once the stage is dark.
  if(handoverFade){peel=null;stopPouchAnim();return;}
  // v136: the ceremony leaves no residue - dropping the peel
  // classes and clearing the peel's inline clips reseals the
  // pack (the layers fall back to their CSS rest state), so
  // the home face is the sealed pack again.
  const st=byId('stage');if(st)st.classList.remove('opening','peeling','tearing','bloom','handover','heraldBreath');
  if(st)st.removeAttribute('data-climax'); // v164: the burst flag leaves with the classes (a resealed stage never keeps a climax)
  if(typeof chargeFillToken!=='undefined')chargeFillToken=null; // v162: a resealed stage never keeps filling
  const cmo=st?st.querySelector('.chargeMotes'):null;if(cmo)cmo.style.opacity='';
  const cpi=st?st.querySelector('.chargePillar'):null;if(cpi)cpi.style.opacity='';
  peel=null;
  if(typeof peelCreakStop==='function')peelCreakStop(); // v165: the creak never outlives the ceremony
  exitPackFrames(); // v155: the frame strip stands down with the rest - the sealed pouch shows again
  const els=peelEls(); // the ceremony writes inline styles on these five only - clearing the attribute reseals them all
  for(const el of [els.base,els.flap,els.strip,els.mouth])if(el)el.removeAttribute('style');
  const sh=byId('packFrontShade');if(sh)sh.removeAttribute('style'); // v143: the tear's travelling shadow reseals with the rest
  hidePackScrap(); // v169: the torn piece never outlives the ceremony - every reseal strips it (the residue rule)
  hidePackPromote(); // v173: the promotion ring obeys the same residue rule
  stopPouchAnim(); // v59: the opening animation never outlives the ceremony
}
// v136: the peel (user call 2026-12-01: the v131 fold-back is
// retired - the pack must tear like a foil pack, Pokepoke the
// reference). The tear front is the ONLY moving part: four
// copies of the sealed art (the base envelope, the dark mouth,
// the still-sealed band, the torn band) are clipped from it in
// applyPeel, so the layers can never disagree about where the
// pack is open. The front advances with the player's swipe
// across the pack, anchored at the edge the press started
// from (the gesture wiring sits at the bottom of this file);
// its direction and diagonal slant are hashed from the draw
// code, so the ceremony never perturbs the RNG stream (the
// draw-hash rule). The rip sound fires at the CATCH - the
// moment the band first gives. v139 (user call 2026-12-01):
// the tear is the player's ALONE - the v136 backstop and the
// release run-offs are retired, so an untouched pack waits,
// sealed, forever (the skip button is the only way out), and
// a released front stays exactly where the hand left it.
// Completion runs the strip off in the tear direction and
// blooms the motes before the
// handover - the v136 extraction (five shapes of light rising
// out of the mouth) is retired too: nothing object-like is
// emitted, the light alone joins the tear to the result.
const PEEL_LINE={L:10.3,M:10.0}; // the perforation, % of pack height (v125 measurements; style.css holds the sealed rest clips)
let peel=null;
function peelLinePct(){return document.body&&document.body.classList.contains('gacha-men')?PEEL_LINE.M:PEEL_LINE.L;}
function peelEls(){
  return {base:byId('packPouchImg'),flap:byId('packFlapImg'),strip:byId('packPeelImg'),
    mouth:document.querySelector('#pack .packMouth'),
    blade:byId('packBlade'),frame:byId('packFrameImg')};
}
// v155 (user call 2026-12-02): the opening is a FRAME STRIP on
// Pages. Twice now a clip-path has fallen away on the user's
// iPhone and shown a raw layer rectangle (v154: the mouth's
// inset during the charge; v155's report: a dark band sticking
// out of the pack mid-tear, from a polygon-clipped layer). So
// the tear's face no longer depends on clips at all: 17
// pre-rendered frames per mode and tear direction (CR_PACK_
// FRAMES in extras.js - the pack art itself is never mirrored,
// only the tear's progress is), scrubbed by the same front the
// swipe drives. Frames 0..14 follow the front (f = i/14), 15
// is the torn band mid-flight and 16 the band gone - the
// completion steps through those two instead of flying a DOM
// strip. The light (blade / shade / fibres)
// stays DOM above the frame: radial gradients and knots have
// no rectangle outline to lose. The widget build keeps the
// v142 clip peel (bundle.py stubs the frame table empty there,
// so every helper below no-ops and packFrameMode never arms).
const PACK_FRAME_N=17;
let packFrameMode=false,packFrameUrl='';
function packFrameList(){
  if(typeof CR_PACK_FRAMES==='undefined'||!peel)return null;
  const g=(typeof gachaMode==='function'&&gachaMode()==='M')?CR_PACK_FRAMES.M:CR_PACK_FRAMES.W;
  const s=g&&(peel.dir>0?g.R:g.L);
  return s&&s.length===PACK_FRAME_N?s:null;
}
function setPackFrame(f){
  const list=packFrameList();if(!list)return;
  const url=list[Math.max(0,Math.min(14,Math.round(f*14)))];
  if(url===packFrameUrl)return;packFrameUrl=url; // the URL keys the cache: a direction flip at the grab re-picks the other strip at the same index
  const im=byId('packFrameImg');if(im)im.src=url;
}
function setPackFrameRaw(i){
  const list=packFrameList();if(!list||!list[i])return;
  packFrameUrl=list[i];
  const im=byId('packFrameImg');if(im)im.src=list[i];
}
function enterPackFrames(){
  const pk=byId('pack');if(!pk||!packFrameList())return false;
  packFrameMode=true;packFrameUrl='';
  pk.classList.add('frameMode');
  setPackFrame(0); // frame 0 is the sealed pack - the swap in is seamless
  return true;
}
function exitPackFrames(){
  packFrameMode=false;packFrameUrl='';
  const pk=byId('pack');if(pk)pk.classList.remove('frameMode');
}
function preloadPackFrames(){
  if(typeof CR_PACK_FRAMES==='undefined')return;
  const mode=(typeof gachaMode==='function')?gachaMode():'L';
  const g=mode==='M'?CR_PACK_FRAMES.M:CR_PACK_FRAMES.W;if(!g)return;
  if(preloadPackFrames['_'+mode])return;preloadPackFrames['_'+mode]=1;
  for(const s of [g.R,g.L])if(s)for(const u of s){const im=new Image();im.src=u;}
}
// v182 (pro-audit O1): the pack's image layers are GATED - a
// layer paints only once its image has actually loaded (the
// .on class, style.css), so a slow asset can never show the
// broken-image icon or an empty framed box the audit caught
// on the opening stage: while a layer loads, the pack box
// wears the stage art as its placeholder (the .packBox::before
// rule) and the stage behind it is the stage. The stage art
// itself is warmed at boot (preloadStageArt), so by the time
// a draw starts the ceremony's backdrop is already cached.
// An error before the first successful load keeps the gate
// shut (the pouch's own onerror fallback chain in
// stagePackFor swaps the src, and the new load opens the
// gate); an error after a load leaves the gate as it stands -
// the fallback chain owns recovery, never a broken icon.
function gatePackImg(im){
  if(!im||typeof im.addEventListener!=='function'||!im.classList)return;
  if(im.dataset&&im.dataset.gate)return;if(im.dataset)im.dataset.gate='1';
  const sync=()=>{if(im.complete&&im.naturalWidth>0){im._gateLoaded=1;im.classList.add('on');}};
  im.addEventListener('load',()=>{im._gateLoaded=1;im.classList.add('on');});
  im.addEventListener('error',()=>{if(!im._gateLoaded)im.classList.remove('on');});
  sync();
}
// v182 (pro-audit O1): the ceremony's backdrop pair warms at
// boot, so the opening stage never waits on its own art. The
// widget build sheds this function whole (bundle.py): its
// single file already carries the stage payload once, in a
// CSS variable, and a literal path here would inline a
// second copy against its ceiling (test-gacha-stage B).
function preloadStageArt(){
  if(preloadStageArt.done)return;preloadStageArt.done=1;
  for(const u of ['assets/gacha-stage.webp','assets/bg_stage_opening.webp']){const im=new Image();im.src=u;}
}
// v142 (design section 9 #2): paper fibres lift off the tear front
// as it moves - a few at a time, slow, gone in a second (section 8:
// material particles only, single digits, never a rain).
function spawnPeelFiber(fx){
  const box=document.querySelector('#pack .packFibers');if(!box)return;
  if(box.childElementCount>5)return;
  const s=document.createElement('i');s.className='packFiber';
  const drift=(Math.random()*10+4)*(peel&&peel.dir?peel.dir:1);
  s.style.left=(fx+(Math.random()*4-2))+'%';
  s.style.top=(2+Math.random()*7)+'%';
  box.append(s);
  if(typeof s.animate==='function'){
    const a=s.animate([{transform:'translate(0,0) rotate(0deg)',opacity:.9},{transform:'translate('+drift+'px,'+(-(4+Math.random()*7))+'px) rotate('+(Math.random()*90-45)+'deg)',opacity:0}],{duration:750+Math.random()*450,easing:'ease-out'});
    a.onfinish=()=>s.remove();
  }else setTimeout(()=>s.remove(),900);
}
// v169 (user call 2026-12-03, target fixed by the user's own
// edit): the torn piece IS the band. v168 made the torn side
// vanish from the pack, so mid-tear the band was simply GONE -
// read as "disappeared", not "being torn off". The target state:
// as the hand traces, a notch cuts into the band at the front
// and the cut-free part of the band stays as ONE piece, hinged
// at the front, its free end lifting away from the body with
// the stage showing through the gap beneath; when the cut
// completes, the whole band flies off as one piece. So the
// scrap windows frame 00's own band from the tear's ORIGIN edge
// to the front (the crimp pattern is the pack's own, aligned by
// an inner img sized to the whole pack box), and its posture is
// recomputed from scratch on every applyPeel: hinged at the
// front, lifted and tilted more as the tear frees more of it
// and as the hand pulls faster - always in the posture of
// LEAVING, never pasted flat. The scrap is decoration ONLY: it
// reads the drawn front and writes nothing back, and
// resetPackStage strips it on every reseal, so at rest the
// pack is v168 exactly. Pages frame mode only: the widget
// keeps its own flying strip (bundle.py stubs these three
// functions there and strips the element and CSS).
const BAND_L=10.4,BAND_R=89.4; // the crimp band's span, % of pack width (frame art: x 72..617 of 690)
const SCRAP_H=11; // the piece height, % of pack height (style.css .packScrap) - the band down to just past the perforation
let scrapAnim=null,scrapFlying=false,scrapLift=0,scrapPrev=null;
function movePackScrap(df,fx){
  const el=byId('packScrap');
  if(!el||!peel||scrapFlying||!packFrameMode)return;
  if(typeof gentle==='function'&&gentle()){hidePackScrap();return;}
  const now=(typeof performance!=='undefined'&&performance.now)?performance.now():0;
  let speed=0;
  if(scrapPrev&&now>scrapPrev.t)speed=Math.min(2.5,Math.abs(df-scrapPrev.f)/((now-scrapPrev.t)/1000));
  scrapPrev={f:df,t:now};
  const dir=peel.dir>0?1:-1;
  const front=Math.max(BAND_L,Math.min(BAND_R,fx));
  const start=dir>0?BAND_L:front; // the window runs from the tear's origin edge of the band
  const winW=dir>0?front-BAND_L:BAND_R-front; // ...to the front: the part of the band the cut has freed
  if(df<=0.02||winW<3){el.style.opacity='0';return;}
  // the posture is a HINGE, not a float: the piece pivots on
  // the tear line at the front (transformOrigin at the front's
  // bottom corner), so the front stays seated on the body -
  // still attached - while the free end swings up and the gap
  // opens beneath it, wider the more of the band is free and
  // the harder the hand pulls. A uniform float would read as a
  // scrap in the air; the hinge reads as the band coming off.
  const targetTilt=5+df*12+speed*2.5;
  scrapLift+=(targetTilt-scrapLift)*0.35; // scrapLift carries the smoothed tilt (degrees)
  const list=packFrameList();
  const img=byId('packScrapImg');
  if(img&&list&&img.getAttribute('src')!==list[0])img.src=list[0]; // frame 00: the sealed band is the piece texture
  el.style.left=start+'%';
  el.style.width=winW+'%';
  el.className=dir>0?'packScrap':'packScrap dirL'; // the torn edge and its front notch are CSS (style.css) - game.js writes no clip-path (the v154 pin)
  el.style.opacity=String(Math.min(1,0.25+df*1.6));
  el.style.transformOrigin=dir>0?'100% 78%':'0% 78%'; // the pivot: the tear line at the front
  el.style.transform='translate('+(dir*(1+speed*1.5)).toFixed(2)+'%,-'+(2+df*6).toFixed(1)+'%) rotate('+(dir*scrapLift).toFixed(2)+'deg)';
  if(img){ // the img is the whole pack box, windowed by the piece box, so the crimp aligns with the pack beneath
    img.style.width=(10000/winW)+'%';
    img.style.height=(10000/SCRAP_H)+'%';
    img.style.left=(-(start/winW)*100)+'%';
    img.style.top=(50/SCRAP_H)+'%'; // the piece box top sits at -0.5% of the box (style.css), so the full-box img shifts down 0.5%
  }
}
function flyPackScrap(){
  const el=byId('packScrap');
  if(!el||!peel)return;
  if(typeof gentle==='function'&&gentle()){hidePackScrap();return;}
  if(!el.style.left){hidePackScrap();return;} // the piece never showed (no tear to speak of) - nothing flies
  const dir=peel.dir>0?1:-1;
  if(typeof el.animate!=='function'){hidePackScrap();return;}
  if(scrapAnim)scrapAnim.cancel();
  scrapFlying=true;
  scrapAnim=el.animate([
    {transform:el.style.transform||'none',opacity:el.style.opacity||'1'},
    {transform:'translate('+(dir*30)+'%,-420%) rotate('+(dir*20)+'deg)',opacity:'0'}
  ],{duration:400,easing:'cubic-bezier(.2,.7,.3,1)',fill:'forwards'});
  scrapAnim.onfinish=()=>{hidePackScrap();};
}
function hidePackScrap(){
  if(scrapAnim){scrapAnim.cancel();scrapAnim=null;}
  scrapFlying=false;scrapLift=0;scrapPrev=null;
  const el=byId('packScrap');
  // a finished WAAPI flight keeps its fill until it is cancelled:
  // cancel EVERY animation on the piece, or the fill would sit
  // above the inline styles and the piece could never show again
  if(el){if(el.getAnimations)el.getAnimations().forEach(a=>a.cancel());el.removeAttribute('style');el.className='packScrap';}
  const img=byId('packScrapImg');if(img)img.removeAttribute('style');
}
// v173 (dopamine wave 2, item 8): the promotion MOMENT. The
// pack's tier rises in three places - each charge-fill step,
// the snap that ends a fill the hand outran, and the tear's
// upgrade window - and until now every one of them was a
// silent colour drift (the CSS cross-fades, the cue's rising
// pitch): the light changed, but nothing ever MARKED the
// instant the pack gained a rank. packPromoteFx is that mark:
// one ring breathes out of the wax seal in the NEW tier's
// colour (the .packPromote element, WAAPI-driven like the
// scrap's flight, so a finished pulse leaves no fill behind).
// The seal is where the pack wears its rank (the .packSealSign
// ring already lives there for SR/SSR), so the promotion
// happens on the seal itself and rides the same flow instead
// of competing with it. gentle() stills it entirely; the
// tear's upgrade window adds the sound sync at its own site
// (the creak's pitch step + a small bell, design section 9 #2).
let promoteAnim=null;
function packPromoteFx(idx){
  if(idx<1||idx>3)return;
  if(typeof gentle==='function'&&gentle())return;
  const el=byId('packPromote');if(!el)return;
  el.dataset.tier=tiers[idx];
  if(promoteAnim){promoteAnim.cancel();promoteAnim=null;}
  if(typeof el.animate!=='function')return;
  promoteAnim=el.animate([
    {opacity:0,transform:'translate(-50%,-50%) scale(.82)'},
    {opacity:.95,transform:'translate(-50%,-50%) scale(1.05)',offset:.35},
    {opacity:0,transform:'translate(-50%,-50%) scale(1.42)'}
  ],{duration:640,easing:'cubic-bezier(.2,.7,.3,1)'});
  promoteAnim.onfinish=()=>{promoteAnim=null;};
}
function hidePackPromote(){
  if(promoteAnim){promoteAnim.cancel();promoteAnim=null;}
  const el=byId('packPromote');
  if(el){if(el.getAnimations)el.getAnimations().forEach(a=>a.cancel());el.removeAttribute('style');}
}
function applyPeel(f){
  if(!peel)return;
  const st=byId('stage');if(st)st.classList.toggle('tearing',f>0.004||peel.done);
  if(st&&f>0.004)st.classList.remove('heraldBreath'); // v143: the tear's first movement ends the herald breath
  const B=peelLinePct(),els=peelEls();if(!els.base)return;
  // v143 (playtest item 9): the DRAWN front trails the logical
  // one on a spring lag - the foil resists the hand, then
  // follows it (the gesture math, the catch, the upgrade window
  // and the release insurance all keep the logical f; only the
  // drawing lags). Completion snaps: completePeel's run-off is
  // already eased, a lag there would smear the landing.
  let df=f;
  if(peel.done||peel.busy){peel.shown=f;}
  else{
    const prev=(peel.shown==null?f:peel.shown);
    peel.shown=prev+(f-prev)*0.38;df=peel.shown;
    if(Math.abs(f-df)>0.004&&!peel.lagging){const my=peel;my.lagging=true;requestAnimationFrame(()=>{my.lagging=false;if(peel===my&&!my.done&&!my.busy)applyPeel(my.front);});}
  }
  const fx=peel.dir>0?-3+df*106:103-df*106; // the drawn front, % of pack width - overshoots both edges so f=0 / f=1 are fully sealed / fully open
  // v155: the drawn front picks a FRAME (see the frame helpers
  // above) - the tear's face is a pre-rendered strip now, and
  // no clip-path is written anywhere in this function. The
  // light below still rides fx (the blade, the travelling
  // shade, the fibres' spawn point), but the pack itself is
  // only ever an image swap, so there is no clip left to fall
  // on iOS. (The widget build restores the v142 clip drawing
  // in this region - bundle.py - and never enters frame mode.)
  if(packFrameMode)setPackFrame(df);
  // v142 (design section 9 #2): the peel's own light, all of it
  // sourced at the cut itself - a blade of light riding the tear
  // front, paper fibres lifting off it, and inside the upgrade
  // window the leaking light climbs one tier (the herald was a
  // floor, never the answer - startPeelPhase holds the terms).
  // v165: the wax seal's crack stages that rode along here are
  // retired entirely (user call 2026-12-02: no crack演出).
  if(state.hintPeel&&f>0.01){const ph=byId('peelHint');if(ph)ph.hidden=true;} // v143: acting dismisses the returned guide (the idle re-offer in startPeelPhase)
  if(els.blade){
    els.blade.style.left=fx+'%';
    els.blade.style.transform='translateX(-50%)'; // v143: the rebuilt blade is a soft knot of light (style.css) - it no longer tilts like a sliver
    els.blade.style.opacity=String(df>0.015&&df<0.985?.85:0);
  }
  const sh=byId('packFrontShade');
  if(sh){ // v143: the lifting band throws a soft shadow on the torn side of the front - it travels with the cut, darkest at the front itself
    // v168: a radial blob centred on the front, never the v143 linear-gradient rectangle (its hard top/bottom/front edges rode the tear on device as a translucent box).
    sh.style.left=fx+'%';
    sh.style.transform='translateX('+(peel.dir>0?-100:0)+'%)';
    sh.style.background='radial-gradient(50% 50% at '+(peel.dir>0?'100%':'0%')+' 50%,rgba(24,14,48,.38),rgba(24,14,48,0) 70%)';
    sh.style.opacity=String(df>0.02&&df<0.98?Math.min(.6,df*1.5+.1):0);
  }
  movePackScrap(df,fx); // v169: the torn piece rides the front, lifted and tilted (decoration only - see the scrap block above applyPeel)
  // v155: the torn band's cast shadow is baked into the frames (there is no DOM strip on Pages to filter).
  if(typeof peelCreakSet==='function')peelCreakSet(df); // v165: the tear's texture loop follows the front (sound.js owns the voice and its watchdog)
  if(df>0.04&&df<0.95&&typeof performance!=='undefined'&&performance.now()-(peel.fiberAt||0)>120){
    peel.fiberAt=performance.now();
    spawnPeelFiber(fx);
  }
  if(peel.upgradeAt&&f>=peel.upgradeAt){
    peel.upgradeAt=0;
    // v162: climb one step from wherever the light stands NOW
    // (the charge fill may have outclimbed the phase-start
    // herald peel.upgradeTo was aimed from) - never back down.
    const st3=byId('stage');
    if(st3){const cur3=tiers.indexOf(st3.dataset.tier||'N');const top3=Math.max(...selected().map(rank));if(cur3<top3)st3.dataset.tier=tiers[cur3+1];if(cur3<top3){packPromoteFx(cur3+1);if(typeof peelCreakPromote==='function')peelCreakPromote();if(cur3+1>=2&&typeof playSE==='function')playSE('se-sparkle');}} // v173: the climb is now an EVENT - the seal ring breathes out in the new colour at this exact frame, the creak steps up a pitch notch and (SR and up) a small bell rides it, fully synced with the colour change (design section 9 #2's sound column, section 10 rule 3)
  }
  peel.front=f;
  if(f>=0.06&&!peel.caught){
    peel.caught=true;
    if(typeof playSE==='function')playSE('se-pouch'); // the paper rip, at the catch
    if(typeof sfxTear==='function')sfxTear(); // v29: synthesized tear + a haptic buzz on the rip
  }
}
// v162 (dopamine wave 2, item 1): the charge FILL. The peel
// phase no longer inherits a colour: the stage enters neutral
// (dataset.tier 'N', set in openPack) and the light FILLS over
// a stretch proportional to the pull's true top tier - about
// .4s / .8s / 1.4s / 2.2s for N / R / SR / SSR, jittered +-20%
// by the draw hash so the length itself cannot be read to the
// millisecond. The tier colour climbs one step at a time
// across the fill (cue() re-voices at each step, the pitch
// ladder task014 built), and the FINAL colour stands only at
// the fill's end - never at the first frame. The motes and
// the pillar gather continuously under the steps (their
// inline opacity ramps toward the tier's CSS level). The
// fill never gates the hand: the peel is armed from the
// first frame, a tear can start mid-fill, and the tear's
// completion snaps the fill to the truth and stops it
// (stopChargeFill). The retired chargeGrow ladder (task014)
// and the v143 +1450ms climb are absorbed into this one
// mechanism.
const CHARGE_FILL_MS=[400,800,1400,2200,3000]; // v192: the UR fill runs longest
let chargeFillToken=null;
let heraldSungIdx=-1; // v165: the herald voice (sound.js se-herald-sr/ssr) sings ONCE per draw, at the moment the tier is determined. v192: UR sings se-herald-ur (registered in sound.js, falling back to the SSR herald file until its own material lands)
function singHerald(topIdx){
  if(topIdx<2||heraldSungIdx===topIdx)return; // SR+ only, and never twice - a sign that sounds every time is worth nothing (design section 5)
  heraldSungIdx=topIdx;
  if(typeof playSE==='function')playSE(topIdx>=4?'se-herald-ur':topIdx>=3?'se-herald-ssr':'se-herald-sr');
}
function startChargeFill(stage,topIdx,roll){
  heraldSungIdx=-1;
  const dur=Math.round(CHARGE_FILL_MS[topIdx]*(0.8+((roll>>9)%41)/100));
  const token={};chargeFillToken=token;
  const motes=stage.querySelector('.chargeMotes'),pillar=stage.querySelector('.chargePillar');
  const MO=[.4,.6,.85,1,1],PI=[.3,.5,.75,1,1]; // v192: UR sits at full light
  for(let s=1;s<=topIdx;s++)schedule(()=>{
    if(chargeFillToken!==token)return;
    const cur=tiers.indexOf(stage.dataset.tier||'N');
    if(s>cur){stage.dataset.tier=tiers[s];if(typeof cue==='function')cue(s);if(s===topIdx)singHerald(topIdx);packPromoteFx(s);} // v165: the last step IS the determination - the herald voice lands with it. v173: every step is a promotion - the seal ring marks it
  },Math.round(dur*s/topIdx));
  const t0=performance.now();
  const tick=()=>{
    if(chargeFillToken!==token)return;
    const v=Math.min(1,(performance.now()-t0)/dur);
    const g=.15+.85*v; // the gather: from a whisper to the tier's level
    if(motes)motes.style.opacity=(MO[topIdx]*g).toFixed(3);
    if(pillar)pillar.style.opacity=(PI[topIdx]*g).toFixed(3);
    if(v<1)requestAnimationFrame(tick);
    else{if(motes)motes.style.opacity='';if(pillar)pillar.style.opacity='';if(chargeFillToken===token)chargeFillToken=null;}
  };
  requestAnimationFrame(tick);
}
function stopChargeFill(stage,topIdx){
  chargeFillToken=null;
  singHerald(topIdx); // v165: a hand that outran the fill meets the determination here, at the snap (no-op if the fill already sang)
  if(stage){const roseF=tiers.indexOf(stage.dataset.tier||'N');stage.dataset.tier=tiers[topIdx];if(topIdx>roseF)packPromoteFx(topIdx);} // v173: a snap that jumps ranks in one leap marks the landing tier with the same ring
  const motes=stage?stage.querySelector('.chargeMotes'):null,pillar=stage?stage.querySelector('.chargePillar'):null;
  if(motes)motes.style.opacity='';
  if(pillar)pillar.style.opacity='';
}
function startPeelPhase(){
  const stage=byId('stage');if(!stage||stage.hidden)return;
  if(!state.hintPeel){const ph=byId('peelHint');if(ph)ph.hidden=false;} // v142: first-run only - a quiet gesture trace + label over the band (learned on the first completed tear, then never again)
  else schedule(()=>{if(peel&&!peel.done&&!peel.caught&&peel.front===0&&!peel.track){const ph=byId('peelHint');if(ph)ph.hidden=false;}},2000); // v143: learned is not forever - a pack left untouched re-offers the guide (user call 2026-12-01: idling on THIS screen is the trigger; the catch dismisses it again). v152: the idle stretch is 2s, not 3 (user call 2026-12-02) - both guides share the same 2s clock.
  const roll=[...current].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0); // the draw hash - no RNG spent
  peel={dir:roll%2?1:-1,slant:(roll>>3)%2?1.7:-1.7,front:0,caught:false,done:false,busy:false,track:null,travel:0,
    jag:[(((roll>>11)%5)-2)*0.55,(((roll>>13)%5)-2)*0.55]}; // v143: the tear edge's organic offsets (see applyPeel) - hashed, stable per draw
  // v142: the upgrade window (design section 9 #2, the supplement's
  // centrepiece). The charge herald - stage.dataset.tier as the
  // v162 fill has grown it so far - is a FLOOR, not the answer: when
  // the draw's true top tier beats it, the leaking light climbs
  // ONE step inside the 40-60% stretch of the tear. Not every
  // eligible pull upgrades (the draw's own hash decides, ~3 in 5):
  // the asymmetry is the tension (a herald beaten is a promise,
  // a herald kept is not a lie - the flip still has its say).
  const topIdx=Math.max(...selected().map(rank));
  const heraldIdx=tiers.indexOf(stage.dataset.tier||'N');
  peel.upgradeTo=heraldIdx+1;
  peel.upgradeAt=(topIdx>heraldIdx&&(roll>>7)%5<3)?0.4+((roll>>5)%21)/100:0;
  stage.classList.add('peeling');
  // v143 (playtest item 3): the herald breath. Once presented,
  // the pack breathes for a beat (the .heraldBreath class -
  // style.css gives the gathered light a ~1s swell at every
  // tier; the tear's first movement ends it, so the breath
  // never blocks or fights the hand). v162: the climb the
  // breath used to wait for is the charge fill below - it
  // starts with the breath and owns the tier until the tear
  // completes. The tear's own upgrade window (above) still
  // stands for a hand that outruns the fill.
  stage.classList.add('heraldBreath');
  startChargeFill(stage,topIdx,roll); // v162: the fill owns the climb now (the v143 +1450ms second climb is retired into it)
  enterPackFrames(); // v155: the tear's face becomes the frame strip (a no-op on the widget, where the table is stubbed)
  applyPeel(0);
  armPeelAuto(); // v139: a no-op here - the tear waits for the player's hand, however long that takes. The widget build replaces this stub with its auto tear (its ceremony carries no gesture wiring - the v136 split, kept).
}
function armPeelAuto(){}
function runPeelAuto(){
  // v139: reached ONLY from the widget build's armPeelAuto (the
  // auto tear is that build's whole ceremony). On Pages nothing
  // calls this - the tear is the player's alone.
  const my=peel;if(!my||my.done||my.busy||my.caught)return;
  // resist-then-give: the band strains, breathes back a hair,
  // then the rip runs (the v131 fold's timing track, kept).
  completePeel(p=>p<.3?(p/.3)*.22:p<.45?.22-(p-.3)/.15*.07:.15+(p-.45)/.55*.85,560);
}
// v164 (dopamine wave 2, item 5): the opening CLIMAX. The tear's
// completion is a tiered burst - N is the current bloom alone,
// R adds a whisper of glow, SR adds ring + pop + glow, SSR adds
// a second ring, the biggest glow and a longer hold before the
// handover. The SSR flip ceremony is untouched (this ends at the
// handover). A skip caps the burst at R and adds no hold. Returns
// the extra handover delay in ms. Pages-only: bundle.py strips
// this whole function from the widget build (the hook below
// typeof-guards it), and the CSS lives after the v76 marker.
const CLIMAX_HOLD_MS=[0,0,150,300,550]; // v192: the UR burst holds longest (SSR's 300 is untouched)
function openingClimax(stage,topIdx,skip){
  if(typeof gentle==='function'&&gentle())return 0;
  const eff=skip?Math.min(topIdx,1):topIdx;
  if(!stage||eff<1)return 0;
  stage.dataset.climax=['n','r','sr','ssr','ur'][eff];
  if(eff>=2&&typeof playSE==='function')playSE('se-sparkle');
  return skip?0:CLIMAX_HOLD_MS[eff];
}
function completePeel(curve,dur,opts){
  const my=peel;if(!my||my.done)return;my.done=true;my.busy=true;
  my.skip=!!(opts&&opts.skip); // v164: the skip hands its intent to the climax (a skipped opening caps the burst at R)
  if(!state.hintPeel){state.hintPeel=1;if(typeof save==='function')save();const ph=byId('peelHint');if(ph)ph.hidden=true;} // v142: the first completed tear is the lesson - the hint retires for good
  const st=byId('stage');if(st)st.classList.add('tearing');
  const from=my.front,t0=performance.now(),ease=curve||(p=>1-Math.pow(1-p,3)),ms=dur||280;
  const step=t=>{
    if(peel!==my)return; // a skip / home landing tore the peel down mid-run
    const p=Math.min(1,(t-t0)/ms);
    applyPeel(from+(1-from)*ease(p));
    if(p<1){requestAnimationFrame(step);return;}
    my.busy=false;
    const els=peelEls();
    if(packFrameMode){ // v155: the band's exit is two frames - mid-flight, then gone (there is no DOM strip to fly)
      setPackFrameRaw(15);
      flyPackScrap(); // v169: the piece the tear took flies off as one piece, with the band's exit frames
      schedule(()=>{if(peel===my)setPackFrameRaw(16);},170);
    }else if(els.strip){ // the torn band flies off in the tear direction and is gone (the widget's clip peel keeps this)
      els.strip.style.transition='transform .48s cubic-bezier(.3,.7,.3,1),opacity .48s ease-out';
      els.strip.style.transform=`translateX(${my.dir*125}%) translateY(-26%) rotate(${my.dir*15}deg) rotateX(74deg)`;
      els.strip.style.opacity='0';
    }
    if(st){st.classList.remove('peeling','tearing');st.classList.add('bloom');}
    if(typeof peelCreakStop==='function')peelCreakStop(); // v165: the tear is done - the creak stops with it, not on the watchdog
    const topIdx=Math.max(...selected().map(rank));
    if(typeof stopChargeFill==='function')stopChargeFill(st,topIdx); // v162: the tear's completion is a confirmation point - the fill snaps to the truth and stops
    const climaxMs=(typeof openingClimax==='function')?openingClimax(st,topIdx,my.skip):0; // v164: the tiered burst - the tear's completion is a climax, not a flat handover (the typeof guard keeps the widget safe; the hold stretches the 950ms wait below)
    // v139: no extraction - the bloom alone (leak -> spread ->
    // fade, .95s) joins the tear to the result, and the
    // handover waits it out so the light is never cut mid-fade.
    // Through schedule() so a skip (cancel) drops it with the rest.
    // v140: the landing itself crossfades (landFromStage) - the
    // spent stage dissolves over the result as it fades in.
    schedule(()=>{if(typeof setBgmDuck==='function')setBgmDuck(false);const stage=byId('stage');if(!stage)return;stage.classList.remove('upgrade');stopPouchAnim();stopChargeVideo();landFromStage(stage);},950+climaxMs);
  };
  requestAnimationFrame(step);
}
// v140 (user call 2026-12-01): the landing crossfade. In v139
// the spent stage vanished the instant the result appeared -
// dark purple stage, bright result, one hard cut. Now the
// stage is pinned where it stands (its exact rect, so nothing
// jumps) and dissolves over ~760ms while the result fades in
// beneath it, the five cards arriving staggered - the bloom's
// afterglow carried across the seam. finish() would hide the
// stage and reseal the pack in the same breath, so while the
// fade runs handoverFade holds both off (see finish and
// resetPackStage); endHandover settles the stage for real
// once it is fully transparent. gentle() keeps the v139
// instant swap - no fade is better than a forced one there.
let handoverFade=false;
function landFromStage(stage){
  if(typeof gentle==='function'&&gentle()){stage.hidden=true;startUnifiedResult();return;}
  if(handoverFade)endHandover();
  handoverFade=true;
  startUnifiedResult();
  const r=stage.getBoundingClientRect?stage.getBoundingClientRect():{left:0,top:0,width:0,height:0};
  stage.style.left=r.left+'px';stage.style.top=r.top+'px';stage.style.width=r.width+'px';stage.style.height=r.height+'px';
  stage.hidden=false; // finish() leaves it standing while handoverFade holds (this is belt-and-braces)
  stage.classList.add('charging','handover'); // cancel() inside finish() drops 'charging' - the overlay keeps its dark stage art for the whole fade
  const view=byId('viewGacha');if(view)view.classList.add('resultIn');
  schedule(()=>{endHandover();},760);
}
function endHandover(){
  if(!handoverFade)return;handoverFade=false;
  const stage=byId('stage');
  if(stage){stage.hidden=true;stage.classList.remove('handover');stage.style.left=stage.style.top=stage.style.width=stage.style.height='';}
  const view=byId('viewGacha');if(view)view.classList.remove('resultIn');
  resetPackStage(); // the deferred reseal, now that the stage is dark
}
// v87: extras.js goGachaHome() calls this to abandon a ceremony
// cleanly on a home landing - the draw flags clear and an
// unsettled draw record is dropped, so a landing mid-opening
// can neither settle the pack later nor double-draw.
// task030: the abort also lifts the charge duck - it never outlives the ceremony.
function gachaCeremonyAbort(){packOpening=false;peakArmed=false;if(pendingRecord==='draw'||pendingRecord==='single')pendingRecord='';if(typeof setBgmDuck==='function')setBgmDuck(false);} // v191: an aborted single drops its unsettled record (and keeps any reserved guarantee for the next pull, the standing rule)
function stagePackFor(){
  // v121: the pack face is the boutique pack for the CURRENT
  // gacha mode - Pome's per-mode art (ladies / mens), so the
  // object on the home is the object that opens, and the mode
  // reads off the pack itself. This replaces the v46 pouch face
  // and the task012/v61 arrangement (one mode-independent art +
  // a body.gacha-men hue tint): the art file itself now changes
  // with the mode, and the tint no longer touches the pack
  // image. The boutique art is static, so the old float/still
  // split is gone - the home keeps a gentle CSS bob instead
  // (style.css, #gachaHome #pack .packPouch). The single
  // #packPouchImg serves home and stage; renderGachaMode calls
  // this on every mode flip so the home face follows the mode.
  // Fallback chain: boutique -> the OTHER mode's boutique art.
  // task030 (v122): the retired pouch art never appears in the
  // ceremony any more, not even as an error fallback.
  const im=byId('packPouchImg');if(!im)return;
  gatePackImg(im);gatePackImg(byId('packFrameImg')); // v182: the pack layers paint only once loaded (O1)
  preloadStageArt(); // v182: the ceremony's backdrop warms with the face (O1)
  const mode=(typeof gachaMode==='function')?gachaMode():'L';
  const art=mode==='M'?CR_PACK_BOUTIQUE.MEN:CR_PACK_BOUTIQUE.WOMEN;
  const other=mode==='M'?CR_PACK_BOUTIQUE.WOMEN:CR_PACK_BOUTIQUE.MEN;
  // v141: warm the OTHER mode's face once - the mode carousel
  // (extras.js animatePackSwap) swaps the face mid-slide, and
  // an unloaded entering pack would flash blank.
  if(!stagePackFor._pre){stagePackFor._pre=1;const _pre=new Image();_pre.src=other;}
  im.onerror=()=>{im.onerror=null;im.src=other;};
  im.src=art;
  // v131: the seal flap is a second copy of the SAME sealed art,
  // clipped to the strip above the perforation (style.css). It
  // follows the mode with the face, with the same fallback, so
  // the two copies can never disagree about which pack this is.
  const fl=byId('packFlapImg');
  if(fl){gatePackImg(fl);fl.onerror=()=>{fl.onerror=null;fl.src=other;};fl.src=art;}
  // v136: the torn band is a THIRD copy of the same art, on the
  // same fallback - the peel's layers all show the one pack.
  const pl=byId('packPeelImg');
  if(pl){gatePackImg(pl);pl.onerror=()=>{pl.onerror=null;pl.src=other;};pl.src=art;}
  preloadPackFrames(); // v155: warm this mode's frame strips (both tear directions) so the first tear never waits on a download
  const st=byId('stage');if(st)st.classList.remove('peeling','tearing','bloom');
}
// v22 (editorial kit): the SHORT headline carried by the result band
// (and the share poster). It must always agree with the game's own
// verdict: special pack themes first, then the v2 classification -
// shortened from the same labels the banner shows. Longer sentences
// never go inside the band; they render below it as before.
function stageHeadline(items,score,theme,kicker){
  switch(theme){
    case 'supergod': return '神話級の一式';
    case 'god': return '伝説の一式';
    case 'brand': return '奇跡の統一感';
    case 'jackpot': return '全身高級コーデ';
    case 'wild': return '一点豪華';
    case 'bust': return kicker==='DAILY WIN'?'日常の勝ち組':'問題作';
  }
  if(score&&score.v2) return {plain:'無難',stylish:'オシャレ',dasai:'ダサい',wild_good:'個性的でオシャレ',wild_fail:'個性が不成立'}[score.cls]||score.clsLabel||'本日のコーデ';
  return '本日のミックスコーデ';
}
// v46 (user decision 2026-11-26): the two-stage result (Stage A
// one-screen summary + Stage B detail sheet) is retired for a
// two-PHASE flow. Phase 1 is presentation only: the pouch opens
// on the draw stage, then five BIG cards fill the screen and flip
// one by one - no score anywhere. Phase 2 is the reading page
// (the single #result section): score, title, then everything
// the old Stage B carried (combo chips, the stat bars, the item
// cards) folded into one scroll, the full Mirei review below
// the stat bars (v46.1 order), and the actions (もう1パック /
// Xでシェア) at the very bottom of the scroll by explicit user
// decision - the review and the stats
// are read before the next pull. The closet consultation has no
// draw, so it renders phase 2 only, through the same finish().
// resultApply: the settled-result dressing that survives the
// restructure - the quiet rarity tint behind the page (v44/v45)
// and the one gold title. The closet keeps its title inside the
// honors line instead, so its gold title stays empty (the CSS
// hides an empty title).
function resultApply(items,score,theme,kicker){
  const staged=(typeof reviewSource==='undefined'||reviewSource!=='closet');
  const rb=byId('revealBg');
  if(rb)rb.className=staged?('on r'+Math.max(...items.map(rank))):'';
  const tt=byId('stageATitle');
  // task027: the gold title is a 称号 - it left the gacha result with
  // the rest of the scoring display. The room's title lives in the
  // honors line, so the stage title now stays empty on both paths.
  if(tt)tt.textContent='';
}
// --- phase 1: the reveal state machine ---
// Cards sit face-down in slot order under their covers; the
// rarity-ascending queue (v29 A1) still records the order the
// covers were laid, but v139 (user call 2026-12-01) retires
// the timed ladder: NOTHING flips on a timer. A card opens
// only when the player taps THAT card (flipCardAt), in
// whatever order they choose, and 全部めくる remains as the
// one explicit open-everything action. v135: the result is
// already settled underneath (startUnifiedResult ran
// finish() first) - the flips only open the covers, and the
// flourish (last cover off) releases the stashed celebration.
let revealState=null;
let flipOrderLog=[]; // v142: the order the covers actually came off (the flourish scan walks it)
function revealCellEl(item,i){
  const tier=rank(item);
  const cell=document.createElement('button');cell.type='button';
  cell.className='revealCell r'+tier;cell.classList.add('covered');
  const front=document.createElement('span');front.className='cellFront';
  // task030: the front is the determined card in small form - the
  // tier metal frame on .cellFront, one ivory mat (.cellMat) for
  // every tier, then the inner frame (.cellInner) holding the
  // stage over the info area. The flip faces are unchanged.
  const mat=document.createElement('span');mat.className='cellMat';
  const inner=document.createElement('span');inner.className='cellInner';
  const ph=document.createElement('span');ph.className='ph r'+tier;
  if(tier>=3){const rays=document.createElement('span');rays.className='cellRays';const pillar=document.createElement('span');pillar.className='cellPillar';ph.append(rays,pillar);} // task030 (item 6): the SSR stage light - it reads when the flip zoom enlarges the cell. v192: UR (tier 4) takes the same stage light
  const img=document.createElement('img');img.className='phImg';
  img.src=item.img;img.alt=item.brand+' '+item.name; // eager, like card() (v22.2 lazy rule)
  if(typeof crImg==='function')crImg(img,i);
  if(typeof isModelPhoto==='function'&&isModelPhoto(item)&&img.classList)img.classList.add('noMultiply'); // task024: model photos skip the stage multiply, like card()
  ph.append(img);
  if(tier>=2){const rule=document.createElement('span');rule.className='cellStageRule';ph.append(rule);} // task030: the gold rule under the stage (SR/SSR; the diamond is SSR-only in CSS)
  inner.append(ph);
  const tb=document.createElement('span');tb.className='coverTier';tb.classList.add('badge','rk'+tier);tb.textContent=tiers[tier];inner.append(tb); // task024: the tier pill is the spec section 6 CSS pill (.badge rk<tier>), not the old dark chip
  if(typeof isNewItem==='function'&&isNewItem(item)){const nb=document.createElement('span');nb.className='thumbNew';nb.textContent='NEW';inner.append(nb);}
  const cap=document.createElement('span');cap.className='cellInfo'; // task024: the dark scrim caption is retired - the info area is the cream .copy language now
  const sm=document.createElement('small');sm.textContent=labels[i]+' · '+item.brand;
  const st=document.createElement('strong');st.textContent=typeof displayItemName==='function'?displayItemName(item.name):item.name;
  const meta=document.createElement('span');meta.className='cellMeta';
  const tag=document.createElement('span');tag.className='styleTag';tag.textContent=names[item.style]; // v80: style only
  const pr=document.createElement('b');pr.textContent=yen(item.price);
  const glabel=(typeof genderTagLabel==='function')?genderTagLabel(item):'';
  if(glabel){const gc=document.createElement('span');gc.className='genderChip '+(((typeof genderTagOf==='function')&&genderTagOf(item)==='L')?'gL':'gM');gc.textContent=glabel;meta.append(tag,gc,pr);} // v80: the gender tag stands as its own pill between style and price
  else meta.append(tag,pr);
  cap.append(sm,st,meta);inner.append(cap);
  mat.append(inner);front.append(mat);
  cell.append(front);
  const back=document.createElement('span');back.className='cellBack';
  // task030 (item 10): one back art for every tier, so the
  // face-down grid leaks nothing. v127: the art is the
  // watercolor raster (CR_CARD_BACK, extras.js) - the single
  // shared asset the fan and the battle facedown cells use too.
  // The gold frame + dark mat live on .cellBack / .cellBackMat in CSS.
  const bmat=document.createElement('span');bmat.className='cellBackMat';
  const bimg=document.createElement('img');bimg.className='coverBackImg';bimg.src=CR_CARD_BACK;bimg.alt='';bimg.setAttribute('aria-hidden','true');
  bmat.append(bimg);back.append(bmat);cell.append(back);
  if(tier===3){
    // the SSR shimmer follows the pointer (v29 E8, carried over)
    cell.addEventListener('pointermove',e=>{if(typeof cell.getBoundingClientRect!=='function')return;const r=cell.getBoundingClientRect();if(r.width)front.style.setProperty('--shx',(190-((e.clientX-r.left)/r.width)*280)+'%');});
  }
  cell.title=labels[i];
  return cell;
}
function startUnifiedResult(){
  // v191: a single pull settles through its own path (finishSingle)
  // and covers its one card the same way - every handover (the
  // peel's tail, the gentle path, the skip) funnels through here,
  // so this one branch serves them all.
  if(singleCodeOf(current)){
    pendingResultFx=null;deferResultFx=true;
    finishSingle(true);
    buildReveal(selected());
    return;
  }
  // v135: the one-screen result - settle first (finish renders the
  // total, the five cards and the buttons, and stashes its
  // celebration behind deferResultFx), then cover the cards.
  // v139: the covers then WAIT - the first flip is the player's
  // tap, never a timer.
  pendingResultFx=null;deferResultFx=true;
  finish(true);
  buildReveal(selected());
}
// v140: the total counts up per flip (user call 2026-12-01
// 18:54) - the landing must not give the sum away before the
// cards are seen. buildReveal zeroes the plaque; every flip
// spins its own price into the total (a short roulette settle,
// ~500ms, ease-out); 全部めくる chains the remaining prices in
// flip order; the flourish snaps the plaque to the exact sum,
// so the settled display is the true total to the yen.
let totalShown=0,totalDisplayed=0,totalTarget=0,totalAnim=null;
function setResultTotal(v){const t=byId('total');if(t)t.textContent=yen(Math.round(v));}
// v171 (dopamine round 2, item 6): the total's own class ladder.
// Until now every settled total landed in the same deep gold, so
// the number's own grade was unreadable - v170's flash signs the
// pull's top TIER, not the total. The ladder grades the total by
// its amount: the thresholds are round numbers set on the
// measured pull distribution (catalog Monte Carlo at the
// published rates, 200k pulls: median ~156k, p80 ~294k, p97
// ~854k), so the four classes land near 30 / 50 / 17 / 3 percent
// of pulls - the colour IS the probability class (the baseball
// slot lesson, design/benchmark-yakyu-slot-2026-12-02.md). The
// settled colour rides on --tc: .landed reads it and the tier
// flash resolves into it, so the flash and the class never
// fight (one light, not two).
const TOTAL_CLASS_MIN=[100000,300000,800000];
const TOTAL_CLASS_COL=['#241B3A','#6E7B8A','#8A6414','#B07E10'];
function totalClassOf(v){let c=0;while(c<3&&v>=TOTAL_CLASS_MIN[c])c++;return c;}
function paintTotalClass(el,v){if(!el||!el.classList)return;const c=totalClassOf(v);el.classList.remove('tc0','tc1','tc2','tc3');el.classList.add('tc'+c);el.style.setProperty('--tc',TOTAL_CLASS_COL[c]);}
function pulseTotalPlaque(){const el=byId('stageATotalLine');if(!el||!el.classList)return;el.classList.remove('digitPulse');void el.offsetWidth;el.classList.add('digitPulse');}
function landTotalPlaque(){const el=byId('stageATotalLine');if(!el||!el.classList)return;el.classList.remove('landed','spinning','tierFlash');void el.offsetWidth;el.classList.add('landed');paintTotalClass(el,totalDisplayed);} // v171: the landing also paints the total's own class (dopamine round 2 item 6; see paintTotalClass). v170: a landing also retires the spin shimmer and any stale tier flash (section 9 #7)
function bumpResultTotal(add,dur){
  totalShown+=add;
  const target=totalShown;
  if(totalAnim!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(totalAnim);
  totalAnim=null;
  if((typeof gentle==='function'&&gentle())||typeof requestAnimationFrame!=='function'){totalDisplayed=target;setResultTotal(target);return;}
  const from=totalDisplayed,nowMs=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now(),t0=nowMs();
  // v142 (design section 9 #7): the spin lasts in proportion to the
  // amount - a small price lands fast, a heavy one takes its time
  // (capped ~900ms). The tick fizz (sound.js countTickStart) rides
  // the spin and climbs one pitch step per flip; each 万円 digit-up
  // pulses the plaque once; the landing settles its gold (landed).
  const span=dur||Math.min(900,Math.max(300,300+add/150));
  const plq=byId('stageATotalLine');if(plq&&plq.classList)plq.classList.add('spinning'); // v170 (section 9 #7): while the roulette turns, the gold breathes brighter and wavers - the landing's deep-gold settle reads against the shimmer. landTotalPlaque retires the class at the landing.
  if(typeof countTickStart==='function')countTickStart();
  let lastMan=Math.floor(from/10000);
  const tick=()=>{
    const p=Math.min(1,(nowMs()-t0)/span),e=1-Math.pow(1-p,4);
    totalDisplayed=from+(target-from)*e;
    setResultTotal(totalDisplayed);
    const man=Math.floor(totalDisplayed/10000);
    if(man!==lastMan){lastMan=man;pulseTotalPlaque();}
    if(p<1)totalAnim=requestAnimationFrame(tick);
    else{totalAnim=null;totalDisplayed=target;setResultTotal(target);if(typeof countTickStop==='function')countTickStop();landTotalPlaque();} // v165: the landing note lands with the number (design section 9 #7). v167: the note itself (se-count-land, a metallic bell strike) is REMOVED from this per-flip landing - it rang on every flip's count landing and doubled the flip voice (user report 2026-12-02 22:20: the paper flip stays, the high clang goes). bumpResultTotal is called only from the reveal flip, so the removal is scoped to the gacha reveal; snapResultTotal keeps its single settle note for the reveal's final snap, which is not a per-flip firing.
  };
  totalAnim=requestAnimationFrame(tick);
}
function snapResultTotal(fromFlourish){
  const wasAnim=totalAnim!==null; // v165: a snap that interrupts a spin is a landing too; a snap after the landing must not sing twice
  if(totalAnim!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(totalAnim);
  totalAnim=null;totalShown=totalTarget;totalDisplayed=totalTarget;setResultTotal(totalTarget);
  if(typeof countTickStop==='function')countTickStop();
  if(wasAnim&&typeof playSE==='function')playSE('se-count-land');
  landTotalPlaque();
  // v170 (section 9 #7 - the landing's last unbuilt piece): at the
  // flourish's snap ONLY, the settled total flashes once in the
  // pull's own top-tier colour before the deep gold of .landed
  // keeps it - the tier's light signs the number. Visual only:
  // the settle note above is untouched, per-flip landings never
  // flash, and a skip-settle (stopReveal) passes no flag. R and
  // above only: an all-N pull stays quiet (stillness is the
  // baseline the celebrations are added onto, section 8 rule 7).
  if(fromFlourish&&!(typeof gentle==='function'&&gentle())){
    try{
      const top=Math.max(...selected().map(rank));
      const cols=['','#2B7FD4','#8A3BB8','#B0821A','#BE4FE0']; // v192: index 4 is the UR prism flash
      if(top>=1){const el=byId('stageATotalLine');if(el&&el.classList){el.style.setProperty('--tf',cols[top]);el.classList.add('tierFlash');schedule(()=>{if(el.classList)el.classList.remove('tierFlash');},1000);}}
    }catch(e){}
  }
}
function buildReveal(items){
  // v135: the flips run on the result screen's own cards - finish()
  // has already rendered them; each card is covered with the shared
  // card-back art and opens in place. (The phase-1 reveal grid is
  // retired as a screen; revealCellEl stays as retained code.)
  const grid=byId('grid');if(!grid)return;
  // v123 hotfix rule, carried over: the backdrop lights up from the
  // FIRST flip, not only at the flourish - 'base' is the stage art
  // under a neutral wash (no tier colour, so nothing about the draw
  // leaks); the flourish still upgrades it to 'on r<top>'. The
  // resultApply tint (#revealBg) stays dark until the flourish for
  // the same reason.
  const fx=byId('revealFx');if(fx)fx.className='on base';
  const rb=byId('revealBg');if(rb)rb.className='';
  for(const cardEl of grid.children){
    if(cardEl.querySelector('.cardCover'))continue;
    const cov=document.createElement('div');cov.className='cardCover';cov.setAttribute('aria-hidden','true');
    const img=document.createElement('img');img.className='cardCoverImg';img.alt='';if(typeof CR_CARD_BACK!=='undefined')img.src=CR_CARD_BACK; // the path literal must not be spelled out here: the widget inliner would base64 a second copy of the art
    cov.append(img);cardEl.append(cov);
    // v140: while the cover stands, the card wears NO tier
    // dress at all - .cardSealed (style.css) neutralises the
    // frame, border and glow and hides the SSR gem, so a
    // covered card cannot be told from any other. Every path
    // that takes a cover off takes the class off with it.
    cardEl.classList.add('cardSealed');
  }
  const flipOrder=selected().map((item,i)=>i).sort((a,b)=>rank(selected()[a])-rank(selected()[b])||a-b);
  const queue=[];
  for(const i of flipOrder){ queue.push(i); }
  revealState={queue,done:false,settled:false}; // the queue is now just the set of still-covered slots (v139: no timer rides it). v170 (debug No.004): settled is the TAP gate, split from done (the chain's own bookkeeping) - the field stays inert until every cover is off AND the finale has finished; revealFlourish sets it.
  flipOrderLog=[];
  // v140: the reveal gate (user call 2026-12-01) - while any
  // cover stands, the result screen offers nothing but the
  // cards and 全部めくる: the consult / draw / share / home
  // controls and the tab bar are hidden (body.revealGate in
  // style.css) until the flourish releases them.
  if(typeof document!=='undefined'&&document.body)document.body.classList.add('revealGate');
  // v140: the total is earned flip by flip (finish() has just
  // rendered the true sum; the covers go on in the same breath,
  // so it is never seen). v177 (pro-audit R5): the standing
  // plaque wears the placeholder, never ¥0 - a static ¥0 reads
  // as a zero-yen outfit until the first flip. The counters
  // still start at 0; the first flip's spin overwrites the
  // text, and stopReveal's snap restores the true sum, so the
  // placeholder can never strand.
  totalTarget=items.reduce((s,x)=>s+(x.price||0),0);totalShown=0;totalDisplayed=0;
  if(totalAnim!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(totalAnim);
  totalAnim=null;setResultTotal(0);const tPh=byId('total');if(tPh)tPh.textContent='？？？';
  const plq0=byId('stageATotalLine');if(plq0&&plq0.classList){plq0.classList.remove('tc0','tc1','tc2','tc3');if(plq0.style)plq0.style.removeProperty('--tc');} // v171: the new pull starts unclassed - the class is earned flip by flip again
  const all=byId('flipAll');if(all)all.hidden=false;
  if(!state.hintFlip){const fh=byId('flipHint');if(fh)fh.hidden=false;const fc=grid.children[queue[0]];if(fc)fc.classList.add('hintPulse');} // v142: first-run only - one covered card breathes, a small label names the gesture (learned on the first flip, then never again)
  else{revealState.idleToken=(revealState.idleToken||0)+1;const tk=revealState.idleToken;schedule(()=>reofferFlipGuide(grid,tk),2000);} // v143: learned is not forever - a reveal left untouched re-offers the guide (user call 2026-12-01: the trigger is idling on THIS screen, not days away; acting dismisses it again). v152: 2s, matching the peel guide (user call 2026-12-02).
}
// v143: the flip guide's return (see buildReveal / flipRevealCell).
// The token makes only the LATEST idle stretch count: any flip
// bumps it, so a stale timer can never resurrect the guide over
// a screen the player is actively working.
function reofferFlipGuide(grid,token){
  if(!revealState||revealState.idleToken!==token)return;
  if(!grid.querySelector('.cardCover'))return; // nothing left to flip
  const fh=byId('flipHint');if(fh)fh.hidden=false;
  const first=grid.children[revealState.queue[0]];if(first)first.classList.add('hintPulse');
}
// v143 (playtest items 1-2): per-tier flip cycles - spring-fx.js
// runs the same table; the reveal chain waits out the full
// cycle, and for SSR the pulse's tail as well, so no afterglow
// ever reaches the next flip. FLIP_LAND_MS is where the face
// lands - v145: 64% of the cycle (the approach takes 32%, the
// reveal the next 32%) - and the flip voice's hit lives there.
const FLIP_CYCLE_MS=[900,1050,1350,1800,2400],FLIP_LAND_MS=[576,672,864,1152,1536]; // v192: the UR flip turns slowest (land stays at 64% of cycle)
let flipLockUntil=0; // v145: while an SSR ceremony runs, flip input waits - the peak is never rushed
// v151: ONE timeline gate for the whole reveal stage. Every
// flip - any tier - owns the stage until its full performance
// ends (the wait flipRevealCell computes, SSR pulse tail
// included), recorded in flipBusyUntil. Before v151 only the
// SSR ceremony locked anything, so a tap during an ordinary
// flip started the next performance on top of it - an SSR zoom
// could begin while the previous card was still mid-flight,
// which is exactly what the player saw ("the SSR celebration
// starts before everything else has finished"). Input during
// an ordinary busy window is not dropped: it queues in
// flipDeferred and plays, in order, the moment the stage
// frees. Input during an SSR ceremony keeps the v145 rule
// (refused outright - the ceremony is never queued behind).
let flipBusyUntil=0,flipDeferred=[],flipPumpTimer=0;
function scheduleDeferredFlipPump(st){
  if(flipPumpTimer)return;
  const deadline=Math.max(flipLockUntil,flipBusyUntil);
  flipPumpTimer=setTimeout(()=>{flipPumpTimer=0;pumpDeferredFlips(st,deadline);},Math.max(0,deadline-performance.now())+40);
}
function pumpDeferredFlips(st,deadline){
  if(revealState!==st){flipDeferred=[];return;}
  if(performance.now()<flipLockUntil&&flipLockUntil>(deadline||0)+5){scheduleDeferredFlipPump(st);return;} // a NEWER ceremony claimed the stage after this pump was scheduled - keep waiting
  if(performance.now()<flipBusyUntil&&flipBusyUntil>(deadline||0)+5){scheduleDeferredFlipPump(st);return;} // v152: a NEWER flip also invalidates the pump's word - a tap that landed in the gap between the busy window's end and this timer started its own flip and extended the window; playing the queued flip now would stack two performances into one visual moment (two SR zooms travelling to the centre together read as a single one - the queued SR's own spotlight moment never existed on its own)
  const i=flipDeferred.shift();
  if(i===undefined)return;
  flipCardNow(i); // the pump's timer WAS the wait: the busy window it counted down has passed, so the busy check is not re-run (only the ceremony lock above still guards)
  if(flipDeferred.length)scheduleDeferredFlipPump(st);
}
function flipRevealCell(i){
  const grid=byId('grid');if(!grid)return 0;
  const cell=grid.children[i];if(!cell)return 0;
  const cov=cell.querySelector('.cardCover');if(!cov)return 0; // already open
  const tier=rank(selected()[i]);
  // v135: the flip rides the result card itself. On Pages the
  // spring zoom (spring-fx turns the card in its slot - the
  // cover comes off at the edge-on midpoint - and settles it
  // back; v136: transform only, the slot never moves).
  // Everywhere else a half-turn fallback does the same turn in
  // place via a CSS transition.
  const sprung=(typeof springCardFlip==='function')?springCardFlip(cell,tier):0;
  const cyc=sprung?FLIP_CYCLE_MS[tier]:390; // v143: this flip's full cycle (the chain waits it out below)
  if(!sprung){
    cell.classList.add('flipHalf');
    cell.style.transform='perspective(900px) rotateY(90deg)';
    setTimeout(()=>{cov.remove();cell.classList.remove('cardSealed');cell.style.transform='perspective(900px) rotateY(0deg)';setTimeout(()=>{cell.classList.remove('flipHalf');cell.style.transform='';},200);},190); // v140: cardSealed leaves with the cover, at the same midpoint
  }
  bumpResultTotal(selected()[i].price||0); // v140: this card's price spins into the total as it opens
  if(tier>=2&&typeof lightBurstEl==='function')cell.append(lightBurstEl(tier));
  if(tier>=3&&revealState&&!revealState.cheered){revealState.cheered=true;if(typeof fireConfetti==='function')fireConfetti(cell,tier>=4);} // task014: gold confetti, once per pull, on the SSR flip itself. v192: a UR flip cheers too, in the prism palette
  // v142 (design sections 9 #4/#5): an SR+ flip dims the room and
  // takes the spotlight for its turn; the SSR adds the brightness
  // pulse and the edge particles at its landing (spring-fx owns
  // those visuals; gentle() turns them off inside).
  if(tier>=2&&typeof flipSpotlight==='function')flipSpotlight(cell,tier,cyc);
  const pulseAt=sprung?FLIP_LAND_MS[tier]:390; // v145: the SSR pulse fires as the face lands (64% of the cycle)
  if(tier>=3&&typeof flipSsrPulse==='function')schedule(()=>flipSsrPulse(cell),pulseAt); // v192: UR lands the same pulse
  // v142: the flip voice is the generated files now (sound.js
  // playFlipSE, layered by tier - the layer count is the rank).
  // v165: se-flip-r landed, so playFlipSE owns R too; cue()
  // survives only as the bell for builds where playFlipSE does
  // not exist (the widget's sound stub), and cueHaptic keeps the
  // SR/SSR buzz pattern.
  if(tier===1&&typeof playFlipSE!=='function')cue(1);else if(tier>=2&&typeof cueHaptic==='function')cueHaptic(tier);
  if(typeof playFlipSE==='function')playFlipSE(tier,sprung?FLIP_LAND_MS[tier]:390);
  else if(typeof playSE==='function')playSE('se-flip');
  if(typeof isNewItem==='function'&&isNewItem(selected()[i])&&typeof playSE==='function')schedule(()=>playSE('se-new-pop'),pulseAt); // v165: the NEW stamp's pop lands with the face (design section 9 #6)
  flipOrderLog.push(i);
  if(!state.hintFlip){state.hintFlip=1;if(typeof save==='function')save();const fh=byId('flipHint');if(fh)fh.hidden=true;grid.querySelectorAll('.hintPulse').forEach(c=>c.classList.remove('hintPulse'));} // v142: the first flip teaches the gesture - the hint never returns
  if(state.hintFlip){const fh=byId('flipHint');if(fh)fh.hidden=true;grid.querySelectorAll('.hintPulse').forEach(c=>c.classList.remove('hintPulse'));} // v143: acting also dismisses the guide when it has returned (the idle re-offer in buildReveal)
  if(revealState){revealState.idleToken=(revealState.idleToken||0)+1;const tk=revealState.idleToken;schedule(()=>reofferFlipGuide(grid,tk),2000);} // v143: ...and the idle clock restarts from THIS flip (v152: 2s)
  // v143: the chain waits out the full per-tier cycle - and for
  // SSR, the pulse's tail too (it fires as the face lands and
  // its last mote dies ~1.15s later), so the next flip never
  // starts under this one's afterglow (playtest item 2).
  const wait=tier>=3&&typeof flipSsrPulse==='function'?Math.max(cyc,pulseAt+1150):cyc; // v192: UR waits out its pulse tail like SSR
  flipBusyUntil=Math.max(flipBusyUntil,performance.now()+wait); // v151: this flip owns the stage for its whole performance, whatever its tier
  if(tier>=3)flipLockUntil=performance.now()+wait; // v145: an SSR ceremony owns the stage until it fully settles. v192: UR owns it the same way
  if(revealState&&!revealState.queue.length){const st=revealState;schedule(()=>{if(revealState===st)revealFlourish();},wait);} // v145: the flourish waits out the final flip instead of trampling its peak
  return wait;
}
// v153: the lead-in - the beat BEFORE a flip starts, where the
// dopamine is earned by contrast rather than by more glitter.
// An SSR first takes a hush: the room darkens past the
// ceremony's own dim and the BGM all but leaves for ~0.6s
// (flipSsrHush), so the fanfare lands against silence. The
// LAST covered card - any tier - takes a shorter pull: its
// preview glow swells one step stronger while the flip waits
// (flipLastPull). Both leads ride the same single timeline:
// the wrapper claims the gate for lead + the flip's own wait
// up front (flipRevealCell re-claims it seamlessly when it
// runs at the lead's end), input during an SSR's hush keeps
// the v145 rule (the ceremony lock refuses it outright), and
// the chain's step reads the same lead-inclusive cycle it
// always did. gentle() (and the widget, which strips this
// wrapper to a passthrough) never waits: no lead at all.
const SSR_HUSH_MS=600,LAST_PULL_MS=350;
function flipRevealCellLead(i){
  const grid=byId('grid');if(!grid)return 0;
  const cell=grid.children[i];if(!cell)return 0;
  if(!cell.querySelector('.cardCover'))return 0; // already open
  const tier=rank(selected()[i]);
  const fxLive=typeof springCardFlip==='function'&&(typeof gsapFxOn!=='function'||gsapFxOn());
  const hush=fxLive&&tier>=3&&typeof flipSsrHush==='function'; // v192: UR takes the hush too, a beat longer (850ms against SSR's 600)
  const hushMs=tier>=4?850:SSR_HUSH_MS;
  const last=fxLive&&!!revealState&&!revealState.queue.length&&typeof flipLastPull==='function';
  const lead=(hush?hushMs:0)+(last?LAST_PULL_MS:0);
  if(!lead)return flipRevealCell(i);
  if(hush)flipSsrHush(cell,lead);
  if(last)flipLastPull(cell,lead);
  const sprung=fxLive;
  const cycEst=sprung?FLIP_CYCLE_MS[tier]:390;
  const waitEst=tier>=3&&typeof flipSsrPulse==='function'?Math.max(cycEst,(sprung?FLIP_LAND_MS[tier]:390)+1150):cycEst;
  flipBusyUntil=Math.max(flipBusyUntil,performance.now()+lead+waitEst);
  if(tier>=3)flipLockUntil=performance.now()+lead+waitEst;
  const st=revealState;
  schedule(()=>{if(revealState===st&&cell.querySelector('.cardCover'))flipRevealCell(i);},lead);
  return lead+waitEst;
}
function revealFlourish(){
  // The last flip is by construction the best card: the rarity
  // backdrop blooms behind the result at full strength (the moment
  // the v45 rule reserves art for), the settled-result tint joins
  // it, the 全部めくる gate retires - and the celebration finish()
  // stashed (v135 deferral) finally fires. Nothing auto-advances
  // from here: the screen is already the final result.
  const top=Math.max(...selected().map(rank));
  if(typeof playSE==='function')playSE('se-complete'); // v165: the completion glissando opens the flourish (design section 9 #8)
  const fx=byId('revealFx');if(fx)fx.className='on r'+top;
  const rb=byId('revealBg');if(rb)rb.className='on r'+top;
  if(typeof finaleBloom==='function')finaleBloom(top); // v153: the finale - one soft fall of light petals, sized by the pull's best card (SR/SSR only; spring-fx owns it, gentle() stills it)
  const all=byId('flipAll');if(all)all.hidden=true;
  if(typeof document!=='undefined'&&document.body)document.body.classList.remove('revealGate'); // v140: the last card is open - the full result screen (controls + tab bar) is released
  // v142 (design section 9 #8): the light walks the five frames in
  // flip order - one pass, every sweep at the same angle (a single
  // light source) - and the pull's best card keeps its afterglow
  // after the others have faded. WAAPI, not classes: the settled
  // DOM carries no residue of the celebration (nothing loops).
  const grid=byId('grid');
  if(grid){
    const order=(flipOrderLog.length?flipOrderLog:selected().map((_,ci)=>ci));
    order.forEach((ci,k)=>{const c=grid.children[ci];const band=c&&c.querySelector?c.querySelector('.sweepBand'):null;
      if(band&&typeof band.animate==='function')band.animate([{transform:'translateX(-130%) skewX(-14deg)',opacity:0},{opacity:1,offset:.25},{transform:'translateX(130%) skewX(-14deg)',opacity:0}],{duration:900,delay:k*110,easing:'ease-in-out'});});
    const topI=selected().reduce((bi,x,ci)=>rank(x)>rank(selected()[bi])?ci:bi,0);
    const topCell=grid.children[topI];
    if(topCell&&typeof topCell.animate==='function')topCell.animate([{boxShadow:'0 0 0 rgba(255,220,130,0)'},{boxShadow:'0 0 22px rgba(255,220,130,.55)',offset:.18},{boxShadow:'0 0 0 rgba(255,220,130,0)'}],{duration:1400,easing:'ease-out'});
  }
  schedule(()=>{if(totalShown>=totalTarget)snapResultTotal(true);},1400); // v140: once the last count-up settles, the plaque is the exact total (a no-op when the animations already landed it). v170: the flourish flag lets the snap sign the total in the top tier's colour (section 9 #7)
  const rst=revealState; // v170 (debug No.004): the finale owns the field until its tail is done - the sweeps (900ms + stagger) and the snap (1400ms) have all landed by 1500ms, and only then do card taps open details again
  schedule(()=>{if(revealState===rst&&rst)rst.settled=true;},1500);
  if(pendingResultFx){const f=pendingResultFx;pendingResultFx=null;deferResultFx=false;f();}
}
function flipCardAt(i){
  // v139: the ONLY way a cover comes off (besides the explicit
  // 全部めくる) - the player tapped card i itself. Any order:
  // the queue is just the set of slots still covered.
  if(!revealState||revealState.done)return;
  if(performance.now()<flipLockUntil)return; // v145: an SSR ceremony in progress is never rushed
  if(performance.now()<flipBusyUntil){ // v151: another flip still owns the stage - queue the tap, it plays the moment the stage frees
    if(!flipDeferred.includes(i))flipDeferred.push(i);
    scheduleDeferredFlipPump(revealState);
    return;
  }
  flipCardNow(i);
}
function flipCardNow(i){
  // the ungated flip itself (v151 split): flipCardAt's gates -
  // and the deferred pump, whose timer already waited the busy
  // window out - both land here.
  if(!revealState)return;
  const at=revealState.queue.indexOf(i);
  if(at<0)return; // already open (or never covered)
  revealState.queue.splice(at,1);
  flipRevealCellLead(i); // v153: through the lead-in (the hush / the last card's pull), which defers to flipRevealCell
  if(!revealState.queue.length)revealState.done=true;
}
function revealAllNow(waitedFor){
  if(!revealState||revealState.done)return;
  const gate=Math.max(flipLockUntil,flipBusyUntil);
  if(performance.now()<gate&&!(waitedFor&&gate<=waitedFor+5)){ // v151: a flip (or an SSR ceremony) still owns the stage - the chain starts the moment it frees, instead of the press dying on the lock or the performances stacking. A re-entry whose waited-for gate has not been extended by a newer flip proceeds on its timer's word.
    const st=revealState;
    if(!st.chainDeferred){st.chainDeferred=1;schedule(()=>{if(revealState===st){st.chainDeferred=0;revealAllNow(gate);}},gate-performance.now()+40);}
    return;
  }
  const batch=revealState;
  if(!batch.queue.length)return;
  batch.done=true; // the batch is committed: card taps and a second press are inert while it runs
  // v141 (user call 2026-12-01 19:47): 全部めくる flips the
  // cards IN PLACE, one after another, on this very screen -
  // the v140 form stripped every cover in one synchronous
  // pass, which read as a screen cut, not as cards turning.
  // Simultaneous flips are not on the table: the spring flip
  // carries each card to the screen centre, so five at once
  // would collide there.
  // v142 (user call 2026-12-01 21:43): the batch is a CHAIN,
  // not a fixed-interval ladder - the next cover waits until
  // the previous card's whole performance (zoom out, turn,
  // land, settle back) has completely finished, so an SSR's
  // zoom never overlaps the next flip's start. The v141 tempo
  // survives as the floor (400ms): a quick flip still breathes
  // at the old pace, a long one is given its full cycle
  // (flipRevealCell reports it). The batch rides the very
  // flip a tap uses (weakest first - the queue's standing
  // order), so each price still spins into the total as its
  // own card opens (the v140 count-up) and the flourish -
  // the gate release included - fires off the last flip,
  // exactly as a manual run ends. A chain whose reveal was
  // settled or replaced mid-batch (stopReveal / a new draw)
  // stands down: those covers are not ours.
  const step=()=>{
    if(revealState!==batch)return;
    const slot=batch.queue[0];if(slot===undefined)return;
    batch.queue.splice(0,1);
    const cycle=flipRevealCellLead(slot)||0; // v153: the lead-in's cycle (hush / pull included) - the chain waits it out like any other
    if(rank(selected()[slot])>=3){batch.done=false;return;} // v145: the ladder stops at an SSR - its ceremony owns the stage, the rest waits for a fresh press. v192: UR stops it the same way
    if(batch.queue.length)schedule(step,Math.max(400,cycle));
  };
  step();
}
function stopReveal(){
  revealState=null;
  flipDeferred=[];flipBusyUntil=0;flipLockUntil=0;if(flipPumpTimer){clearTimeout(flipPumpTimer);flipPumpTimer=0;} // v151: the timeline gate dies with the reveal it belonged to - a fresh draw never inherits a stale busy window
  if(typeof document!=='undefined'&&document.body)document.body.classList.remove('revealGate'); // v140: settling a reveal never strands the gate on other screens
  if(totalTarget>0)snapResultTotal(); // v140: a settled reveal never strands a half-counted total either
  // v135: settling tears the flip state down wherever it stood -
  // covers come off the result cards and any mid-flip transform is
  // cleared, so no path can strand a covered card.
  const grid=byId('grid');
  if(grid)for(const cell of grid.children){if(typeof springSettleCard==='function')springSettleCard(cell);const cov=cell.querySelector('.cardCover');if(cov)cov.remove();cell.classList.remove('flipHalf','cardSealed');cell.style.transform='';}
  const all=byId('flipAll');if(all)all.hidden=true;
}
// v59: Pome's pouch opening animation (rev2 phase 2; the APNG is
// repacked as an animated WebP whose loop count is 1) plays once
// between the pull and the phase-1 flips, replacing the CSS
// .opening motion. The card that rises out of the pouch is the
// card BACK, so nothing about the draw leaks. The handover timer
// in openPack drives the flip side; afterwards the <img> is
// rewound to the still frame, so the next pull re-assigns the
// animated src and it restarts from frame 0. gentle() never
// reaches here (openPack settles immediately), and the widget
// build sets __crNoPouchAnim and never bundles the file (552 KB),
// keeping its CSS opening. An image error latches back to the
// CSS opening for the rest of the session.
const POUCH_ANIM_SRC='assets/pouch-open.webp';
const POUCH_STILL_SRC='assets/pouch-open-still.webp';
const POUCH_ANIM_MS=1800; // as authored: a 540ms hold + 14 frames of 90ms
let pouchAnimBroken=false;
function pouchAnimWanted(){
  // task030 (v122): RETIRED. The authored animation is the old
  // pouch art; since v121 the pack is the boutique pack, so the
  // ceremony now always opens with the CSS .opening over the
  // boutique pack (mode-linked face, new SVG card backs in the
  // fan). The machinery stays - startPouchAnim / stopPouchAnim
  // are still called as no-ops by the ceremony teardown - but
  // the animation itself never plays again.
  return false;
}
function startPouchAnim(){
  const pa=byId('pouchAnim');if(!pa)return;
  pa.onerror=()=>{pa.onerror=null;pouchAnimBroken=true;pa.hidden=true;const st=byId('stage');if(st){st.classList.remove('pouchAnimOn');st.classList.add('opening');}};
  pa.src=POUCH_ANIM_SRC;
  pa.hidden=false;
}
function stopPouchAnim(){
  const st=byId('stage');if(st&&st.classList)st.classList.remove('pouchAnimOn');
  if(!pouchAnimWanted())return;
  const pa=byId('pouchAnim');if(!pa)return;
  pa.hidden=true;
  pa.onerror=null;
  if(pa.src!==POUCH_STILL_SRC)pa.src=POUCH_STILL_SRC; // rewind to the still, so the next start plays from frame 0
}
// --- task014's charge ladder lived here until v162; the
// charge fill in startPeelPhase absorbed it (see there). ---
// CR_CHARGE_VIDEO flips the charge layer between the boutique
// video (a Pages-only external asset; the widget build drops
// the element and always uses the CSS charge) and the CSS
// charge. v123 hotfix: PROVISIONALLY OFF. The current video's
// artwork still stars the retired pouch, so over the v122
// full-bleed layer it doubled the hero next to the boutique
// pack (device check 2026-11-30). The charge runs on the CSS
// layers (stage art + glow + pillar + motes + sparks) until a
// new video starring the boutique pack is chosen.
const CR_CHARGE_VIDEO=false;
function startChargeVideo(){
  if(!CR_CHARGE_VIDEO)return;
  const v=byId('chargeVideo');if(!v)return;
  v.hidden=false;
  try{v.currentTime=0;const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}
}
function stopChargeVideo(){
  const v=byId('chargeVideo');if(!v||v.hidden)return;
  try{v.pause();}catch(e){}
  v.hidden=true;
}
function openPack() {
  if(packOpening)return; // v22: one draw per opening - double taps never re-draw
  // v87: land on the gacha view FIRST when the draw is triggered
  // from another view - the landing runs the home state machine's
  // teardown (goGachaHome), which clears the ceremony flags, so
  // it must run before they are set here.
  if(typeof showView==='function')showView('gacha');
  if(packOpening)return;
  packOpening=true;peakArmed=true;
  deferResultFx=false;pendingResultFx=null; // v135: a fresh pull never inherits a stashed celebration
  cancel();
  resultMode='ALL';
  // task012: the draw takes the CURRENT gacha mode (the pool),
  // never resultMode - resultMode stays ALL for the share link,
  // the favorites / history records and the estimates, which
  // all assume it.
  current=drawLook(typeof gachaMode==='function'?gachaMode():'L',Math.random,typeof state!=='undefined'?state.guarantee:null);
  if(singlePresetCode){current=singlePresetCode;singlePresetCode=null;pendingRecord='single';} // v191: a single pull arrives pre-drawn the same way (openSinglePack) - its record is the single's own, spent by finishSingle
  else pendingRecord='draw';
  eventLog('draw',{mode:resultMode});
  selected().forEach(it=>{const pre=new Image();pre.src=it.img;}); // preload the 5 photos during the opening animation
  byId('moreResult').hidden=true;
  stopReveal(); // v46: a fresh opening never inherits a half-watched reveal
  const poHide=byId('peakOverlay');if(poHide)poHide.hidden=true; // v29: a stale peak never survives into the next opening
  byId('scores').hidden=true;
  const rmLead=byId('resultMirei');if(rmLead)rmLead.hidden=true; // v46: the review waits inside phase 2 - hidden until finish() fills it
  document.querySelectorAll('.particles').forEach(el=>el.remove());
  if(gentle()) { finish(); return; }
  const stage = byId('stage'), grid = byId('grid');
  stage.hidden = false;
  if(typeof setGachaState==='function')setGachaState('opening'); // v87: the home furniture leaves the ceremony stage
  stage.dataset.theme=verdict(selected())[0];
  stage.classList.add('charging'); stage.dataset.tier='N'; // v162: neutral at entry - the charge fill (startPeelPhase) climbs to the truth over its tier-proportional stretch; the colour is never confirmed at the first frame
  // v46: the pack performs on the draw stage; the motion is CSS
  // (.opening / the peel) and the peel's tail only hands over to
  // the phase-1 reveal. Skip (finish -> cancel + stopReveal)
  // drops the whole sequence with the same drawn result.
  stagePackFor();
  // v131: nothing is staged inside the pack any more - the
  // ceremony is the sealed pack, its flap and the light only.
  // v59: the authored pouch animation takes over the opening when
  // it is available (never in the widget build); the CSS .opening
  // stays as the fallback and the error path.
  const usePouchAnim=pouchAnimWanted()&&!!byId('pouchAnim');
  if(usePouchAnim){startPouchAnim();stage.classList.add('pouchAnimOn');}
  else stage.classList.add('opening');
  // v136: the pack starts SEALED and alone, and the peel phase
  // arms (startPeelPhase): the player's swipe tears the band.
  // v139: nothing else does - there is no backstop; the pack
  // waits for the hand. The rip sound fires at the catch
  // inside applyPeel. Skip cancels this with the rest (the
  // handover is scheduled from the peel's tail).
  startPeelPhase();
  // v120 (task030): the poetic ceremony captions on #stageHint were removed by decision (2026-11-30) - the slot stays empty; #hint is the home tagline and the home is hidden here
  byId('status').textContent = 'パック開封中';
  byId('total').textContent = '？？？';
  byId('pull').hidden = byId('share').hidden = byId('result').hidden = true;
  byId('skip').hidden = false;
  grid.dataset.complete = '';
  // v162: the charge fill grows the light from neutral through
  // the tier colours on its own clock (see startChargeFill);
  // the boutique video runs under it when the flag is on; the
  // 620ms spoiler hint that used to announce the result here
  // is retired - light, vibration and pitch only.
  // task030: the BGM ducks under the charge (the duck lifts at
  // the handover below, and finish() / gachaCeremonyAbort()
  // cover the skip / leave paths). v127: the charge-rise SE is
  // unwired - the pull sounds only the tear now (user call).
  if(typeof setBgmDuck==='function')setBgmDuck(true);
  startChargeVideo();
  // v46 landing: hand over to phase 1 - five big face-down cards.
  // v135 (user call 2026-12-01): the two-stage flow is retired -
  // there is no separate reveal screen and no phase-2 gate.
  // startUnifiedResult() settles the ONE result screen first
  // (finish(true), its celebration stashed) and the flips then
  // run on that screen's own cards; the flourish releases the
  // stashed celebration. v139: the flips are the player's taps
  // (see the reveal block) - nothing advances on a timer.
  // v136: the handover itself is the peel's tail now - the tear
  // completes, the strip flies off and the motes bloom, and
  // only then does the tail (scheduled from completePeel) land
  // here. v139: an untouched pack never lands - it waits for
  // the player's tear; skip settles instantly as ever.
}
// v191: the single pull's doorway. The piece is drawn HERE
// (drawSingle, the current mode's pool, a reserved guarantee
// riding) and handed to the untouched ceremony through the
// preset-code channel - openPack stays the one draw site, the
// peel / charge / climax run exactly as a set's, and the
// handover lands on finishSingle via startUnifiedResult's
// branch. The ceremony is NOT shortened for the single: the
// pack is torn, charged and climaxed in full; only the reveal
// is one card.
function openSinglePack() {
  if(packOpening)return; // one draw per opening, as ever
  const pick=drawSingle(typeof gachaMode==='function'?gachaMode():'L',Math.random,typeof state!=='undefined'?state.guarantee:null);
  singlePresetCode='s'+pick.s+'.'+pick.id;
  openPack();
  singlePresetCode=null; // consumed synchronously by openPack; cleared either way so a refused opening never strands it
}
function restore(viaHash) {
  if(/^#v1-[0-3]{4}$/.test(location.hash)) { location.replace('legacy.html'+location.hash); return; }
  if(typeof popNavRecent==='function'&&popNavRecent())return;
  pendingRecord='';
  // v191: a single pull's share / history link restores its one
  // card through the single settle (a plain re-display - the
  // record landed with the draw, never twice).
  const singleHash=location.hash.match(/^#v6-(?:ALL|MEN|WOMEN|MIX)-(s\d+\.\d+)$/);
  if(singleHash){const sc=singleCodeOf(singleHash[1]);if(sc&&catalog[sc.s]&&catalog[sc.s][sc.id]){current=singleHash[1];resultMode='ALL';pendingRecord='';if(typeof showView==='function')showView('gacha',viaHash?{}:{fromPop:true});finishSingle(false);return;}}
  const modern=location.hash.match(/^#(?:v5-|v6-(ALL|MEN|WOMEN|MIX)-)([gn](?:\d{1,3}\.){4}\d{1,3})(?:~(high|low|value))?$/);
  if(modern && modern[2].slice(1).split('.').every((v,i)=>catalog[i][+v])){
    current=modern[2];resultMode='ALL';pendingRecord='';
    // v58: the link-duel is retired. A legacy duel link's ~high /
    // ~low / ~value suffix is still accepted by the pattern above so
    // old links keep opening, but it is ignored - the outfit simply
    // restores as a plain result, never as a duel.
    if(typeof showView==='function')showView('gacha',viaHash?{}:{fromPop:true});
    finish();return;
  }
  const match = location.hash.match(/^#v4-([0-9ab]{5})$/) || location.hash.match(/^#v3-([0-9ab]{4})$/) || location.hash.match(/^#v2-([0-3]{4})$/);
  if(match) {current=match[1]; if(typeof showView==='function')showView('gacha',viaHash?{}:{fromPop:true}); finish();}
}
initExtras();
if(typeof initStorageNotice==='function')initStorageNotice();
byId('pull').onclick=()=>{if(singleCodeOf(current)){openSinglePack();}else openPack();}; // v191: もう一度引く repeats the shape on screen - a single result re-draws a single, a set result a set
// v133 (user, real device 2026-12-01): the mode switch gets
// hands. The pouch tap NO LONGER draws (the v85 wiring is
// retired): a tap aimed at a swipe, or a stray touch on the
// pouch, used to spend a draw. Draws now start from the
// explicit buttons ONLY - the home's ガチャを引く below and
// the controls' コーデを引く above - and the pouch carries
// no click handler at all. Mode switching is the segmented
// control above the pouch (extras.js) plus this swipe.
// task012: the home also switches the gacha mode on a
// horizontal swipe (v106: mens is the first page). v160: the
// swipe loops - either direction flips to the other mode -
// and the pack's travel follows the hand. v133: the swipe's field is the
// WHOLE home layer (#gachaHome), not the pouch's face alone -
// a drag that starts anywhere on the home stage (the stats,
// the title, the glow around the pouch) commits the switch.
// A swipe must never open a pack: the pointerup that commits
// a switch arms a one-shot suppress flag, and the
// capture-phase click listener below swallows the click the
// browser fires after the drag wherever it lands - the draw
// button included - so a swipe can never spend a draw.
// This handler only arms while the pouch is parked in its
// home slot - on the stage the pouch belongs to the rip
// gesture (game.js, #stage) and this handler stays out of
// the way. The drag carries no lean: the switch is a state
// change, not a tear.
let homeSwipeX=null,homeSwiped=false;
const PACK_SWIPE_MIN=48;
const packTapEl=byId('pack');
const gachaHomeEl=byId('gachaHome');
if(gachaHomeEl&&gachaHomeEl.addEventListener){
  gachaHomeEl.addEventListener('pointerdown',e=>{
    homeSwiped=false;
    if(!packTapEl||!packTapEl.parentElement||packTapEl.parentElement.id!=='packRow')return; // v140: the home pack parks inside #packRow (the arrow-flanked row in #homePackSlot)
    if(typeof e.clientX!=='number')return;
    homeSwipeX=e.clientX;
  });
  gachaHomeEl.addEventListener('pointerup',e=>{
    if(homeSwipeX===null)return;
    const dx=(typeof e.clientX==='number'?e.clientX:homeSwipeX)-homeSwipeX;
    homeSwipeX=null;
    if(Math.abs(dx)>=PACK_SWIPE_MIN){
      homeSwiped=true;
      // v160 (user call 2026-12-02): the swipe LOOPS - with two
      // modes, either direction flips to the other one (a right
      // swipe from mens used to name mens and die). The travel
      // direction follows the hand: left swipe dir=1 (out to
      // the left), right swipe dir=-1 (mirrored).
      if(typeof setGachaMode==='function')setGachaMode(typeof gachaMode==='function'&&gachaMode()==='M'?'L':'M',dx<0?1:-1);
    }
  });
  gachaHomeEl.addEventListener('pointercancel',()=>{ homeSwipeX=null; });
  gachaHomeEl.addEventListener('click',e=>{
    if(homeSwiped){homeSwiped=false;e.stopPropagation();e.preventDefault();}
  },true);
}
// v89: the home layer's explicit draw button. v133: it is
// the home's ONLY draw trigger (the pouch tap retired - see
// the v133 block above). The home carries no other draw
// path: the home-wide swipe switches the mode and never
// draws, and the badge / line / stats / gauge / gifts carry
// no draw handler at all.
const homeDrawBtnEl=byId('homeDrawBtn');if(homeDrawBtnEl)homeDrawBtnEl.onclick=()=>{if(typeof drawByKind==='function')drawByKind();else openPack();}; // v191: the home button draws the SELECTED kind (extras.js draw-kind selector: 単発 / 5連 / 10連, default 5連)
byId('skip').onclick=()=>{ // v141 (user call 2026-12-01 19:48): the skip skips the CEREMONY only - it lands on the same covered result as the full run (covers on, total at ¥0, the reveal gate up), never on the settled screen. v155 (user call 2026-12-02): while the pack still stands unopened on the stage, the skip does not cut the screen away - the pack OPENS ITSELF first (the frame strip auto-plays to the end, ~0.5-0.8s all-in with the band's exit frames), and the normal completion flow hands over from there. Outside the peel (charging, the peak, the flips) the skip still lands at once, exactly as v141 built it.
  const st=byId('stage');
  if(peel&&!peel.done&&st&&!st.hidden){
    completePeel(p=>1-Math.pow(1-p,2),Math.round(200+(1-Math.max(0,peel.front))*300),{skip:true}); // v164: the skip caps the climax burst at R (openingClimax reads it off the peel)
    return;
  }
  startUnifiedResult();
};
// v87: the result screen's way back - settles nothing, records
// nothing; it lands on the gacha home state (extras.js).
const homeBtnEl=byId('homeBtn');if(homeBtnEl)homeBtnEl.onclick=()=>{if(typeof goGachaHome==='function')goGachaHome();};
// v29: swipe-to-rip - a horizontal drag across the draw stage tears
// the pack open (the 引く button stays as the tap fallback). The
// pack leans with the finger; crossing ~44px ticks a haptic nudge,
// releasing past ~80px commits the rip. Vertical page scroll is
// untouched (touch-action:pan-y on #stage in style.css).
const stageEl=byId('stage');
if(stageEl&&stageEl.addEventListener){
  let dragX=null,dragTick=false;
  // v89: the rip gesture belongs to the pouch alone - a drag
  // that starts anywhere else on the stage (its background,
  // the decorations, the narration) never arms a draw. (On the
  // home the pouch sits in the home layer, where this stage
  // handler cannot be reached at all.)
  stageEl.addEventListener('pointerdown',e=>{if(packOpening||stageEl.hidden)return;const pk=byId('pack');if(!pk||!e.target||(e.target!==pk&&!(typeof pk.contains==='function'&&pk.contains(e.target))))return;dragX=e.clientX;dragTick=false;});
  stageEl.addEventListener('pointermove',e=>{if(dragX===null||packOpening)return;const dx=e.clientX-dragX;const pk=byId('pack');if(pk){pk.style.transition='none';pk.style.transform='translateX('+(dx*.22)+'px)';}if(!dragTick&&Math.abs(dx)>44){dragTick=true;if(typeof state!=='undefined'&&state.vibrate&&!gentle())navigator.vibrate?.(12);}});
  const dragEnd=e=>{if(dragX===null)return;const dx=(typeof e.clientX==='number'?e.clientX:dragX)-dragX;dragX=null;const pk=byId('pack');if(pk){pk.style.transition='';pk.style.transform='';}if(!packOpening&&Math.abs(dx)>=80){openPack();}};
  stageEl.addEventListener('pointerup',dragEnd);
  stageEl.addEventListener('pointercancel',dragEnd);
}
// v136: the peel gesture - the v29 handler above starts draws;
// THIS one performs the tear once the ceremony is running. A
// horizontal drag across the pack tears the crimp band: the
// tear anchors at the edge nearest the press and the front
// advances with the hand's travel in that direction; the
// front reaching the end of its traverse (a ~72% drag across
// the pack) completes the tear. v139 (user call 2026-12-01):
// the hand is the ONLY engine - releasing the drag leaves the
// front exactly where it stands (no run-off past halfway, no
// delayed finish, no spring-back), and the next drag picks
// the tear up from there. v140 (user call 2026-12-01): ONE
// release run-off returns, as insurance only - letting go at
// a front of 70% or beyond finishes the tear (see peelEnd);
// below that the v139 stillness is untouched. The drag never
// steers the pack itself (no lean - the tear IS the motion),
// and vertical page scroll is untouched (touch-action:none
// while the peel is armed, style.css).
function initPeelGesture(){
  if(!stageEl||!stageEl.addEventListener)return;
  stageEl.addEventListener('pointerdown',e=>{
    if(!peel||peel.done||peel.busy||peel.track)return;
    const pk=byId('pack');if(!pk||!e.target||(e.target!==pk&&!(typeof pk.contains==='function'&&pk.contains(e.target))))return;
    const r=pk.getBoundingClientRect();if(!r.width)return;
    if(!peel.caught)peel.dir=(e.clientX-r.left)<r.width/2?1:-1; // the tear runs away from the edge the hand took hold of - and keeps that direction once the band has caught, so a resumed drag never mirrors the tear
    peel.track={id:e.pointerId,x:e.clientX,w:r.width};
    peel.travel=peel.front*peel.track.w*0.72; // v139: a fresh drag resumes the tear where the last hand left it
  });
  stageEl.addEventListener('pointermove',e=>{
    if(!peel||peel.done||peel.busy||!peel.track||e.pointerId!==peel.track.id)return;
    const dx=(e.clientX-peel.track.x)*peel.dir;
    if(dx>0){peel.travel+=dx;peel.track.x=e.clientX;}
    const f=Math.min(1,peel.travel/(peel.track.w*0.72));
    if(f>peel.front)applyPeel(f);
    if(f>=1)completePeel(); // the front reached the far edge: the tear completes
  });
  const peelEnd=e=>{
    if(!peel||!peel.track||(typeof e.pointerId==='number'&&e.pointerId!==peel.track.id))return;
    peel.track=null;
    // v140 (user call 2026-12-01): the insurance tear - a hand
    // that lets go with the front at 70% or beyond has done the
    // work, so the rest gives on its own (completePeel's short
    // run). Below 70% the v139 rule stands untouched: the front
    // stays exactly where the hand left it - nothing runs,
    // nothing springs back, and an untouched pack still waits.
    if(!peel.done&&peel.front>=0.7)completePeel();
  };
  stageEl.addEventListener('pointerup',peelEnd);
  stageEl.addEventListener('pointercancel',peelEnd);
}
initPeelGesture();
const peakEl=byId('peakOverlay');if(peakEl&&peakEl.addEventListener)peakEl.addEventListener('click',()=>{peakToken++;peakEl.hidden=true;}); // v152: the tap also retires the pending 9 s rescue, so it can never fire into a later peak
// v46: the phase gates. v135: the phase-2 gate is retired with the
// two-stage flow - the result settles at the handover and the
// flips run on it. v139: the flips are per-card taps - tapping a
// covered card flips THAT card (flipCardAt), tapping anywhere
// else on the field does nothing, and 全部めくる (#flipAll)
// stays as the explicit open-everything action. The capture
// phase keeps a tap from opening a card's detail sheet while
// the reveal runs; v170 (debug No.004): the gate is the
// reveal's settled flag, NOT done - done rises the moment the
// last cover comes off (and at the 全部めくる chain's start),
// which used to let a tap on an already-open card reach its
// detail listener mid-chain / mid-finale. settled rises only
// when every cover is off AND the finale has finished; then
// the field is the plain result again and taps reach the
// cards as usual.
const flipAllBtn=byId('flipAll');if(flipAllBtn)flipAllBtn.onclick=()=>revealAllNow();
const gridTapEl=byId('grid');if(gridTapEl&&gridTapEl.addEventListener)gridTapEl.addEventListener('click',e=>{
  if(!revealState||revealState.settled)return;
  e.preventDefault();e.stopPropagation();
  let cell=e.target;
  while(cell&&cell.parentElement!==gridTapEl)cell=cell.parentElement;
  if(cell)flipCardAt([...gridTapEl.children].indexOf(cell));
},true);
window.addEventListener('hashchange',()=>restore(true));
restore();
stagePackFor();
// Cover-frame overlay history: v22.2 removed the old pearl frame
// (it hazed the mosaic photos); v26 re-mounted the generated
// result-frame.webp over the Stage A mosaic; v46 retires the mount
// entirely - at the phase-1 reveal's full size the frame ribbons
// covered the card captions and prices (design/v46-audit shots
// 01-02), and the big cards carry the screen better unframed.
// CR_COVER_FRAME stays defined in extras.js, unwired. The HOME
// pack img src is still set by modes() in extras.js.
