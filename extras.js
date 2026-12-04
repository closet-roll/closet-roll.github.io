const settingsKey='closet-editorial-v1';
function readState(){try{return JSON.parse(localStorage.getItem(settingsKey))||{}}catch{return {}}}
const state=Object.assign({found:{},seen:{},recent:[],stars:[],titles:[],count:0,gachaMode:'M',ssr:0,ur:0,god:0,supergod:0,brandpack:0,packs:{},closetCount:0,closetLast:null,sound:true,vibrate:true,hintPeel:0,hintFlip:0,points:0,achDone:{},achTitle:'',ptsSrc:{draw:0,consult:0,battle:0},guarantee:null,singleItems:0},readState());
// v106: mens is the first draw now (user, 2026-11-29). v105
// shipped ladies-first only hours earlier, but its saves hold
// an explicit 'L' from the old default - flip everyone to mens
// once, then let later choices persist as usual.
if(!state.m106){ state.gachaMode='M'; state.m106=1; }

if(!state.seen||typeof state.seen!=='object')state.seen={};
// v187 (task016): achievements / points fields, normalized for
// saves that predate them (the defaults above only fill a fresh
// state; a stored save REPLACES each key wholesale, so a missing
// or mistyped field is repaired here, never trusted).
if(typeof state.points!=='number'||!(state.points>=0))state.points=0;
if(!state.achDone||typeof state.achDone!=='object')state.achDone={};
if(typeof state.achTitle!=='string')state.achTitle='';
if(!state.ptsSrc||typeof state.ptsSrc!=='object')state.ptsSrc={draw:0,consult:0,battle:0};
for(const k of ['draw','consult','battle'])if(typeof state.ptsSrc[k]!=='number'||!(state.ptsSrc[k]>=0))state.ptsSrc[k]=0;
if(typeof state.singleItems!=='number'||!(state.singleItems>=0))state.singleItems=0; // v191: lifetime pieces drawn singly - pre-v191 saves have none, so the draw faucet's per-item rate stays exact for them
let resultMode='ALL',pendingRecord='',posterUrl='',audioContext;
let reviewSource='gacha'; // 'closet' only while a My Closet judging renders (v13)
let consultFromGacha=false; // v142: true while a judging entered through the gacha result's consult doorway (consultCurrentLook) - that outfit was DRAWN and handed over, not assembled and brought in, so the consultation's opening lines branch on it (the 見せに来た framing only fits a self-assembled look)
let fxNow=null; // persona emotion FX plan, set by resultExtras, fired by game.js finish() on fresh draws only
// --- View router state (v15): exactly one view is visible at a time.
// navState mirrors the visible view (+ a sub-state for the closet result);
// viewSeen gates lazy per-view rendering (records history, catalog);
// bookActivated flips once when the catalog view is first opened, so tab
// switches never rebuild the catalog DOM. lastPopNavAt lets game.js
// restore() tell a browser back/forward navigation (popstate governs the
// view) apart from a pasted/ clicked share link (hashchange governs).
const VIEW_ELS={gacha:'viewGacha',battle:'viewBattle',catalog:'viewCatalog',closet:'closetView',mypage:'viewMypage'};
const TAB_ELS={gacha:'tabGacha',battle:'tabBattle',catalog:'tabCatalog',closet:'tabCloset'};
let navState={view:'gacha',sub:null};
const viewSeen={};
let bookActivated=false;
let lastPopNavAt=0;
let histOK=false;
function saveRaw(){try{localStorage.setItem(settingsKey,JSON.stringify(state));}catch{byId('message').textContent='このブラウザでは記録を保存できません。'}}
// v187: every main save also runs achievement evaluation; when
// the evaluation credits points or grants an achievement, the
// save is written once more so the credit lands in the same
// action. (Battle saves call achEvaluate directly WITHOUT this
// write - battle code never writes the gacha save key; the
// in-memory credit is persisted by the next main save, or
// re-credited silently at boot from the same counters.)
function save(){saveRaw();try{if(typeof achEvaluate==='function'&&achEvaluate())saveRaw();}catch{}}
// v142 (user call 2026-12-01 21:45): a long press on the pack or
// a card must never raise the iOS image menu (save / copy /
// subject lift) - it fights the peel's press and breaks the
// game's frame. The context menu is suppressed app-wide,
// except where text genuinely belongs to the player (inputs,
// textareas, editable fields keep their menu and selection).
document.addEventListener('contextmenu',e=>{const t=e.target;if(t&&t.closest&&t.closest('input,textarea,[contenteditable]'))return;e.preventDefault();});
// v27: storage probe + private-mode notice. The readState/save pair
// above swallows storage failures, so in a browser that exposes localStorage
// but refuses writes (Safari private mode) or drops it with the tab,
// lost records used to be silent. Probe once at boot (set+remove a
// throwaway key); on failure HOME shows a slim dismissible banner.
// The dismissal flag is session-only state - it is never persisted,
// so the banner returns on the next visit while storage stays broken.
let storageNoticeOff=false;
function storageWritable(){try{localStorage.setItem('__cr_probe__','1');localStorage.removeItem('__cr_probe__');return true;}catch{return false;}}
function initStorageNotice(){
 const bar=byId('storageNotice');if(!bar)return;
 const close=byId('storageNoticeClose');if(close)close.onclick=()=>{storageNoticeOff=true;bar.hidden=true;};
 if(!storageWritable()&&!storageNoticeOff)bar.hidden=false;
}
// v73: MEN/WOMEN unification migration. The collection was always
// stored as one flat found map (the v52 tracks were a derived view
// over item gender, never separate storage), but defensive shapes
// are folded in here: any per-mode found maps merge by MAX count
// per item (a union, never a sum, so re-running can never
// double-count), favorite outfits dedupe to one entry per outfit
// code (the code alone identifies the outfit now that the pool is
// unified), and the legacy mode field is dropped. Idempotent, and
// found counts never decrease.
function migrateStateV73(){
 let dirty=false;
 const mergeFound=src=>{if(!src||typeof src!=='object')return;for(const k of Object.keys(src)){const n=Number(src[k])||0;if(n>(Number(state.found[k])||0)){state.found[k]=n;dirty=true;}}};
 if(state.found&&(state.found.MEN||state.found.WOMEN)){const nested=state.found;state.found={};mergeFound(nested.MEN);mergeFound(nested.WOMEN);dirty=true;}
 for(const key of ['foundMEN','foundWOMEN','foundByMode']){
  if(!state[key])continue;
  if(key==='foundByMode'){mergeFound(state[key].MEN);mergeFound(state[key].WOMEN);}else mergeFound(state[key]);
  delete state[key];dirty=true;
 }
 if(Array.isArray(state.stars)){
  const seenCodes=new Set(),kept=[];
  for(const s of state.stars){if(!s||seenCodes.has(s.code))continue;seenCodes.add(s.code);if(s.mode!=='ALL'){s.mode='ALL';dirty=true;}kept.push(s);}
  if(kept.length!==state.stars.length)dirty=true;
  state.stars=kept;
 }
 if('mode' in state){delete state.mode;dirty=true;}
 if(state.v73migrated!==1){state.v73migrated=1;dirty=true;}
 // No save() here: the migration is idempotent, so it simply
 // re-runs on the next load until any ordinary save persists it.
 // (An eager write at load would also break the invariant that
 // merely opening a screen never writes the save key.)
 void dirty;
}
migrateStateV73();
// v149: catalog cleanup (design/catalog-deletion-candidates.md) -
// eight items with no usable single-product photo (or no sellable
// page at all) were removed from the catalog: slot 0 idx 271, slot 1
// idx 158/162/207/263, slot 4 idx 279/280/281 (indexes in the v148
// catalog). Saved outfit codes are per-slot catalog indexes, so a
// code written before the removal would silently point at different
// items afterwards. This one-time migration rewrites the dotted
// codes in stars/recent through the old->new index map (an outfit
// containing a removed item is dropped - that outfit no longer
// exists), prunes the removed ids out of found/seen, and applies
// the same remap to the battle resume snapshot (dropped when one
// of its picks was removed; battleTryResume would discard it on
// the ownership check anyway). Legacy undotted codes predate the
// dotted format and are left untouched, like the earlier index
// shifts left them. Guarded by state.m149; as with
// migrateStateV73 the in-memory state is only persisted on the
// next save().
const V149_REMOVED_IDS=['pd6ebe72e0a0a74df','p3e74b95df9bf1dd4','p6860c918c790a1b8','p89d3a48bf70a1dc2','pc82a2fcd2969460b','p88f7500614eb6e2c','pb6c4fc2f2714a8e3','p5e68bd080b7df994'];
const V149_REMOVED_IDX={0:[271],1:[158,162,207,263],4:[279,280,281]};
function v149MapIndex(slot,idx){
 const del=V149_REMOVED_IDX[slot];if(!del)return idx;
 if(del.indexOf(idx)>=0)return -1;
 let shift=0;for(const d of del)if(d<idx)shift++;
 return idx-shift;
}
function v149RemapCode(code){
 if(typeof code!=='string')return code;
 const m=code.match(/^([ng])(\d+(?:\.\d+){4})$/);if(!m)return code;
 const parts=m[2].split('.').map(Number);const out=[];
 for(let s=0;s<5;s++){const ni=v149MapIndex(s,parts[s]);if(ni<0)return null;out.push(ni);}
 return m[1]+out.join('.');
}
function migrateStateV149(){
 if(state.m149)return;
 state.m149=1;
 for(const id of V149_REMOVED_IDS){delete state.found[id];delete state.seen[id];}
 const remap=en=>{const c=v149RemapCode(en&&en.code);if(c===null)return false;en.code=c;return true;};
 state.stars=state.stars.filter(remap);
 state.recent=state.recent.filter(remap);
 try{
  const raw=localStorage.getItem('cr_battle_resume_v1');
  if(raw){const snap=JSON.parse(raw);
   if(snap&&Array.isArray(snap.sel)&&!snap.m149){
    let dead=false;
    const sel=snap.sel.map((v,s)=>{if(v===null||v===undefined)return v;const ni=v149MapIndex(s,v);if(ni<0){dead=true;return v;}return ni;});
    if(dead)localStorage.removeItem('cr_battle_resume_v1');
    else{snap.sel=sel;snap.m149=1;localStorage.setItem('cr_battle_resume_v1',JSON.stringify(snap));}
   }
  }
 }catch(e){}
}
migrateStateV149();

// v176: catalog cleanup (phase-3 link adjudication) - 68 basic items
// with no affiliate link and no viable swap were removed from the
// catalog (indexes below are in the v175 catalog). Same one-time
// migration shape as v149: rewrite dotted outfit codes in
// stars/recent through the old->new index map (an outfit containing
// a removed item is dropped), prune the removed ids out of
// found/seen, and remap the battle resume snapshot the same way.
// Guarded by state.m176.
const V176_REMOVED_IDS=['p078921040c3002cd','p98d7db6cc4f77603','p5ea7132c6090819c','pd0ece6b1074f92b2','p953d3f834d3deada','pa1398b18c1f965f1','pa6f6da8c74b1fead','pf3a852ce3b11ebe7','p27a755c262312fb9','p5ab268a640115e40','p735659d37f66fe83','p9469187e1445c1e9','pcc70e6421704e23c','p01e3dc24d449c40e','p09d05b99557e9440','p0d2d94d24edbc692','p125369d3502a67ff','p18f7130f889bc443','p23cc15ecb178f34b','p35e12a11c7773d16','p3694fe8bb975a50a','p38b2c99474ce06be','p3f84b0718d841731','p43744d8e77ef2a59','p47fcf644afa6823b','p4e5c6f0c0ef6a39e','p51b2a957f7e25929','p52541207da8d70b7','p547f12295e6fb095','p60104fadf11ae86e','p67831c5482ec1ac5','p67d3502d53cb82a8','p69063f023d212d8b','p6ba64c8f179ae379','p835f88513b6cc8bc','p8f00533a30701010','p904ba8da4493839f','p90f914c2d8fb9316','p96122650906691b6','p96b2cb5dbdde57a8','pad1ceaaca130bb7f','pae2723b37a7fc4ff','pb5f4c925577c1e72','pc95a2e95964fec0c','pc99821837071ef29','pcd27b308b4bf698d','pcfa3f4c9a2060ac7','pd40d82a4c16bab10','pda513ee47924d1ac','pdb6d932d72731f4c','pe564b25a52cfae5f','pe79478750457aff3','pec792fc6f49a6349','ped9720dad880df8a','pee3f48fdb2359e4a','pefd881a030743e22','pf157ab5b2e5a2b19','pf425d5950d9bf867','pfad2c06d254155f9','pfe44277888f19d3a','p206a318a09872183','p2ee266d821720c3a','p60a7230640a0d2d4','p6b7a9813932b4625','p96fa8bd3d714c2f2','pec1542ee241e3998','pa953efa7904af6c6','pf24ad15d2875da5b'];
const V176_REMOVED_IDX={0:[106,107,115,123,137,139,150,151,170,173,182,191,192,202,204,210,229],1:[4,107,108,111,113,127,128,129,137,143,152,154,155,156,157,167,174,175,177,179,186,187,190,199,201,203,216,217,231],2:[104,113,115,153,232],3:[114,129,140,154,182,192,198,201,205],4:[108,150,153,175,177,179,207,218]};
function v176MapIndex(slot,idx){
 const del=V176_REMOVED_IDX[slot];if(!del)return idx;
 if(del.indexOf(idx)>=0)return -1;
 let shift=0;for(const d of del)if(d<idx)shift++;
 return idx-shift;
}
function v176RemapCode(code){
 if(typeof code!=='string')return code;
 const m=code.match(/^([ng])(\d+(?:\.\d+){4})$/);if(!m)return code;
 const parts=m[2].split('.').map(Number);const out=[];
 for(let s=0;s<5;s++){const ni=v176MapIndex(s,parts[s]);if(ni<0)return null;out.push(ni);}
 return m[1]+out.join('.');
}
function migrateStateV176(){
 if(state.m176)return;
 state.m176=1;
 for(const id of V176_REMOVED_IDS){delete state.found[id];delete state.seen[id];}
 const remap=en=>{const c=v176RemapCode(en&&en.code);if(c===null)return false;en.code=c;return true;};
 state.stars=state.stars.filter(remap);
 state.recent=state.recent.filter(remap);
 try{
  const raw=localStorage.getItem('cr_battle_resume_v1');
  if(raw){const snap=JSON.parse(raw);
   if(snap&&Array.isArray(snap.sel)&&!snap.m176){
    let dead=false;
    const sel=snap.sel.map((v,s)=>{if(v===null||v===undefined)return v;const ni=v176MapIndex(s,v);if(ni<0){dead=true;return v;}return ni;});
    if(dead)localStorage.removeItem('cr_battle_resume_v1');
    else{snap.sel=sel;snap.m176=1;localStorage.setItem('cr_battle_resume_v1',JSON.stringify(snap));}
   }
  }
 }catch(e){}
}
migrateStateV176();
// v190: found-ledger normalization. readState() trusts the saved
// JSON as-is, so a key left with a non-positive or non-numeric
// count by any past write path would persist forever - and the
// owned-kinds counters disagreed about such keys (isNewItem reads
// > 0, the old Object.keys counts read mere key existence, the
// catalog header read truthiness). Fold the ledger back to
// "positive number or nothing": non-positive entries are dropped
// (they never represented an owned piece, so no ownership is
// lost), numeric strings become numbers, and keys for pieces the
// catalog no longer carries are KEPT - deleting them could erase
// a real collection if the catalog ever failed to load, and the
// counters simply do not count them (see foundKinds). Idempotent,
// and like migrateStateV73 it does not save: the next ordinary
// save persists the folded shape.
function normalizeFoundV190(){
 if(!state.found||typeof state.found!=='object'||Array.isArray(state.found)){state.found={};return;}
 for(const k of Object.keys(state.found)){
  const n=Number(state.found[k]);
  if(!(n>0))delete state.found[k];
  else if(n!==state.found[k])state.found[k]=n;
 }
}
normalizeFoundV190();
function gentle(){return state.quiet||(typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
function eventLog(name,detail){window.dispatchEvent(new CustomEvent('closet:event',{detail:{name,...detail}}));}
function productLink(item){const value=item.affiliateEnabled?item.affiliateUrl:item.publicLinkApproved?item.shopUrl||item.officialUrl:null;return /^https:\/\//.test(value||'')?value:null;}
// --- Purchase slot (shops.js data layer): registered vendors first, else search links ---
function detailShopLinks(item){
 let links=(typeof buildVendorLinks==='function')?buildVendorLinks(item):[];
 const legacy=productLink(item);
 if(legacy&&!links.some(l=>l.href===legacy)){
  const head={kind:'shop',vendor:item.affiliateEnabled?'購入先':'商品情報',label:item.affiliateEnabled?'購入先を見る':'商品情報を見る',href:legacy,affiliate:!!item.affiliateEnabled,match:'同一商品',price:null,currency:'JPY',stock:'不明',condition:'新品',lastChecked:null,asp:null,source:null};
  links=[head,...links.filter(l=>l.kind==='shop')];
 }
 return links;
}
function renderShopSlot(item,shop){
 shop.replaceChildren();
 const slotBox=document.createElement('div');slotBox.className='shopSlot';
 const links=detailShopLinks(item);
 // v179 (pro-audit C8): an item with no links renders NOTHING in
 // the slot - an empty dashed frame reads as an unfinished sheet.
 if(!links.length)return;
 const real=links.filter(l=>l.kind==='shop');
 const rows=real.length?real:links;
 // v81 (user decision 2026-11-27): the purchase display is unified
 // for EVERY item - one 'この商品を実際に探してみる' button that
 // expands in place, and only the expanded body's contents differ:
 // registered-vendor items show their vendor links with a price /
 // lastChecked meta line and per-row PR markers; search-only items
 // show the two mall search links with the consolidated PR
 // footnote. The v56-v80 vendor form (a 購入先 head plus big red
 // CTA buttons rendered immediately, class shopCta) is retired.
 // Earlier history: v60 collapsed the search box behind this same
 // button; v63 relabelled it and dropped the search box's heading.
 // (Full reasoning in work/CHANGES-v60.md / CHANGES-v63.md /
 // CHANGES-v81.md.) There is no close / re-collapse, and nothing
 // is remembered per item (renderShopSlot rebuilds the box on
 // every openDetail, so each opening starts collapsed).
 const expand=document.createElement('button');expand.type='button';expand.className='shopExpandBtn';
 const expandLabel=document.createElement('span');expandLabel.className='btnLabel';expandLabel.textContent='この商品を実際に探してみる';expand.append(expandLabel);
 // The delivered plate (Pome, 2026-11-26, relabelled set) is wired
 // in below (ensureBtnArt with the 'sagashitemiru' slug, widget-
 // guarded); the CSS pill remains only as the widget-build
 // fallback.
 if(typeof window==='undefined'||!window.__crTextBtns){ensureBtnArt(expand,'sagashitemiru');watchBtnArt(expand,'sagashitemiru');}
 const body=document.createElement('div');body.className='shopSearchBody';body.hidden=true;
 expand.onclick=()=>{body.hidden=false;expand.hidden=true;};
 slotBox.append(expand);slotBox.append(body);
 const host=body;
 for(const l of rows){
  const row=document.createElement('div');row.className='shopRow';
  const a=document.createElement('a');a.href=l.href;a.target='_blank';a.rel=l.affiliate?'sponsored noopener':'noopener';
  a.textContent=l.label||l.vendor;
  // v81: PR disclosure stays inside the expansion - affiliate
  // vendor rows keep their per-row PR marker, while search rows
  // keep the v58 consolidated footnote under the rows (below).
  if(l.affiliate&&real.length){const m=document.createElement('span');m.className='prMark';m.textContent='PR';a.append(m);}
  if(!real.length){const t=document.createElement('span');t.className='matchTag';t.textContent='検索リンク';a.append(t);}
  a.onclick=()=>eventLog('vendor_click',{type:'vendor_click',itemId:item.id||item.source,vendor:l.vendor,matchType:l.match});
  row.append(a);
  if(real.length){
   const meta=[];
   if(l.price!=null)meta.push('販売価格 '+(l.currency==='JPY'?'¥'+Number(l.price).toLocaleString('ja-JP'):l.price+' '+l.currency));
   if(l.stock)meta.push(l.stock);
   if(l.condition==='中古')meta.push('中古');
   if(l.lastChecked)meta.push(l.lastChecked+'確認');
   if(meta.length){const d=document.createElement('div');d.className='shopMeta';d.textContent=meta.join(' · ');row.append(d);}
  }
  host.append(row);
 }
 const note=document.createElement('div');note.className='shopNote';
 // v58: when the box carries an affiliate link (the tagged Amazon
 // search link, flag ON), one consolidated footnote discloses it for
 // the whole box instead of a chip on that single row. With the flag
 // OFF there is no affiliate link in the box and the plain caveat
 // stays as-is.
 note.textContent=real.length?'価格・在庫は変動します。最新の情報はリンク先でご確認ください。':(rows.some(l=>l.affiliate)?'※Amazonへのリンクはアフィリエイトリンク（PR）です。リンク先は各サイトの検索結果ページです。同じ商品が表示されるとは限りません。':'リンク先は各サイトの検索結果ページです。同じ商品が表示されるとは限りません。');
 // v60: in the search box the footnote lives INSIDE the expand
 // body (host), so the PR disclosure travels with the links it
 // discloses and never renders while the box is collapsed.
 host.append(note);
 shop.append(slotBox);
}
// --- Item detail sheet + image fallback + attribute chips (UI completeness) ---
const PIC_PATHS=['M4 16 L18 9 Q24 18 30 9 L44 16 L38 26 L33 23 L33 42 L15 42 L15 23 L10 26 Z','M11 8 L36 8 L39 43 L27 43 L24 24 L21 43 L9 43 Z','M5 27 L15 15 L21 21 L28 24 L32 29 L42 30 L44 37 L5 37 Z','M8 22 L39 22 L41 41 L6 41 Z M15 22 C15 4 32 4 32 22','M6 30 Q6 12 23 12 Q39 13 38 30 L46 33 Q33 36 23 31 Z'];
function picURI(slot){const svg="<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><rect width='48' height='48' fill='#574374'/><path d='"+(PIC_PATHS[slot]||PIC_PATHS[4])+"' fill='#d9c8f5'/></svg>";return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);}
function crImg(img,slot){img.addEventListener('error',()=>{if(img.dataset.fb)return;img.dataset.fb='1';img.src=picURI(slot);});}
// --- v20: ChatGPT asset set v0.1 (design/assets-v1) presentation hooks.
// Paths are relative to index.html; build/bundle.py inlines them as data
// URIs in the single-file bundles. Full-quality masters: work/assets-src/.
// v22.2: the CR_FRAME PNG overlays are retired - rarity frames are CSS
// gradient borders on .ph now (style.css), keyed on the tier class.
// task024: SVG templating (capacity). The four light SVGs differ
// only in the rarity colour (20 occurrences) and the six rank emblems
// differ only in the gradient colour, the label and the pip count, so
// one template each generates the exact original bytes as a data URI.
// The ten .svg files are gone from work/assets/ and work/assets-widget/;
// bundle.py no longer inlines them (about -11,000 B in the widget).
// The encoder is plain JS on purpose - extras.js also loads in bare
// vm harnesses with no btoa (and no Buffer), so the template URIs
// must not depend on either. The SVG sources are ASCII only.
function crB64(s){const t='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let o='';for(let i=0;i<s.length;i+=3){const a=s.charCodeAt(i),b=i+1<s.length?s.charCodeAt(i+1):0,c=i+2<s.length?s.charCodeAt(i+2):0;o+=t[a>>2]+t[((a&3)<<4)|(b>>4)]+t[((b&15)<<2)|(c>>6)]+t[c&63];}const r=s.length%3;return r===1?o.slice(0,-2)+'==':r===2?o.slice(0,-1)+'=':o;}
function crSvgUri(svg){return 'data:image/svg+xml;base64,'+crB64(svg);}
// task024: the rarity palette in JS (the single source for the SVG
// templates; mirrors the :root --rar-* definition in style.css).
const CR_RAR=['#A8A8B8','#5FB8FF','#D987FF','#FFC94D','#D957E8']; // v192: index 4 mirrors --rar-ur
const CR_LIGHT_TPL='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><radialGradient id="g"><stop stop-color="white"/><stop offset=".2" stop-color="{C}" stop-opacity=".9"/><stop offset="1" stop-color="{C}" stop-opacity="0"/></radialGradient></defs><circle cx="256" cy="256" r="250" fill="url(#g)"/><path d="M256 30 Q270 242 482 256 Q270 270 256 482 Q242 270 30 256 Q242 242 256 30" fill="white" opacity=".85"/><circle cx="321.0" cy="256.0" r="2" fill="{C}"/><circle cx="203.6" cy="304.0" r="3" fill="{C}"/><circle cx="262.7" cy="179.3" r="4" fill="{C}"/><circle cx="306.5" cy="321.9" r="5" fill="{C}"/><circle cx="168.4" cy="240.5" r="2" fill="{C}"/><circle cx="336.2" cy="205.0" r="3" fill="{C}"/><circle cx="229.8" cy="353.5" r="4" fill="{C}"/><circle cx="206.7" cy="161.0" r="5" fill="{C}"/><circle cx="362.1" cy="294.8" r="2" fill="{C}"/><circle cx="146.0" cy="301.4" r="3" fill="{C}"/><circle cx="309.0" cy="142.8" r="4" fill="{C}"/><circle cx="295.2" cy="381.0" r="5" fill="{C}"/><circle cx="137.5" cy="187.3" r="2" fill="{C}"/><circle cx="395.7" cy="225.4" r="3" fill="{C}"/><circle cx="170.2" cy="377.8" r="4" fill="{C}"/><circle cx="236.2" cy="102.3" r="5" fill="{C}"/><circle cx="379.0" cy="359.8" r="2" fill="{C}"/><circle cx="89.1" cy="262.8" r="3" fill="{C}"/></svg>';
function crLightUri(color){return crSvgUri(CR_LIGHT_TPL.split('{C}').join(color));}
const CR_LIGHT=[crLightUri(CR_RAR[0]),crLightUri(CR_RAR[1]),crLightUri(CR_RAR[2]),crLightUri(CR_RAR[3]),crLightUri(CR_RAR[4])];
const CR_RANK_HEAD='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><linearGradient id="m" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset=".35" stop-color="{C}"/><stop offset="1" stop-color="#302745"/></linearGradient></defs><path d="M256 30 L452 98 V280 Q440 395 256 478 Q72 395 60 280 V98Z" fill="url(#m)" stroke="#E9CC88" stroke-width="12"/><path d="M256 53 L430 113 V278 Q416 380 256 452 Q96 380 82 278 V113Z" fill="none" stroke="white" stroke-opacity=".7" stroke-width="4"/><path d="M256 100 L272 145 L320 145 L282 175 L296 222 L256 194 L216 222 L230 175 L192 145 L240 145Z" fill="#FFF4D2"/><text x="256" y="300" text-anchor="middle" font-family="sans-serif" font-size="{S}" font-weight="bold" fill="white" stroke="#302745" stroke-width="1">';
function crRankUri(color,label,size,pips){let dots='';for(let i=0;i<pips;i++)dots+='<circle cx="'+(256+(i-(pips-1)/2)*25).toFixed(1)+'" cy="350" r="7" fill="#FFF4D2"/>';return crSvgUri(CR_RANK_HEAD.split('{C}').join(color).split('{S}').join(size)+label+'</text>'+dots+'</svg>');}
const CR_RANK_ICON={BRONZE:crRankUri('#B77750','BRONZE',44,2),SILVER:crRankUri('#A7B0C2','SILVER',44,3),GOLD:crRankUri('#D5A43B','GOLD',44,4),PLATINUM:crRankUri('#8495C9','PLATINUM',35,5),DIAMOND:crRankUri('#65BFEA','DIAMOND',44,6),MASTER:crRankUri('#9364DA','MASTER',44,7)};
// v22 (rank pins): ONE shared band -> pin mapping for every pin surface
// (matching card, battle result detail, promotion display). Only the
// BRONZE/SILVER pin files have been delivered; the GOLD+ paths are listed
// so a later file drop-in needs no code change - rankPinEl() falls back
// to the SVG emblem (CR_RANK_ICON) whenever the pin image fails to load.
const CR_RANK_PIN={BRONZE:'assets/rank_pin_bronze.webp',SILVER:'assets/rank_pin_silver.webp',GOLD:'assets/rank_pin_gold.webp',PLATINUM:'assets/rank_pin_platinum.webp',DIAMOND:'assets/rank_pin_diamond.webp',MASTER:'assets/rank_pin_master.webp'};
// v44: full emblem art (wife assets) for the larger rank surfaces;
// rankIconEl prefers these and falls back to the v20 SVG icons when
// a build (the chat widget) omits the files.
const CR_EMBLEM={START:'assets/rank_pin_start.webp',BRONZE:'assets/rank_pin_bronze.webp',SILVER:'assets/rank_pin_silver.webp',GOLD:'assets/rank_pin_gold.webp',PLATINUM:'assets/rank_pin_platinum.webp',DIAMOND:'assets/rank_pin_diamond.webp',MASTER:'assets/rank_pin_master.webp'};
// v44 (rev1): celebrate() sparkle singles + the confetti sheet cut
// from fx-confetti-sheet-v2 (4x3 grid, see build/gen-assets-v44.py).
const CR_SPARKLE=['assets/spk_gold.webp','assets/spk_pink.webp','assets/spk_white.webp'];
const CR_CONFETTI='assets/confetti_sheet.webp';
// v44: style-chip icons (wife icon-style-* set). Labels not in this
// map (モード, pattern/material chips) stay text-only.
const CR_STYLE_ICON={'カジュアル':'assets/icon_style_casual.webp','スポーティ':'assets/icon_style_casual.webp','ストリート':'assets/icon_style_street.webp','個性派':'assets/icon_style_pop.webp','エレガント':'assets/icon_style_elegant.webp','フェミニン':'assets/icon_style_feminine.webp','きれいめ':'assets/icon_style_sweet.webp'};
// task030 (v122): the card back became one SVG art (#crBackArt
// in index.html), and the task006 raster sharing was retired.
// v127: the back is Pome's watercolor redraw of that design
// (review-cardback-watercolor-v1: adopted, no conditions) - one
// raster asset again, shared by every face-down surface (the
// opening fan, the reveal backs, the battle facedown cells) via
// this single constant, so the back can never drift apart per
// screen. CR_CARD_BACK returns as the sharing mechanism (the
// --crCardBack CSS variable stays retired). The widget build
// inlines its downscaled derivative from assets-widget/.
// v22 (pack kit): transparent closed packs for HOME / the draw stage.
// v131: the opening's split layers (body + tear strip) are retired -
// the ceremony runs on the sealed pack alone (see game.js: the peel).
const CR_CARD_BACK='assets/card-back.webp';
const CR_PACK={MEN:'assets/pack_men_closed.webp',WOMEN:'assets/pack_women_closed.webp'};
// v44: the HOME pack face is the wife's pouch (a floating APNG in
// the Pages build, a still frame in the widget build). The gacha
// stage keeps the mode packs above: its open/tear layers are built
// around them (see CHANGES-v44).
const CR_PACK_FLOAT='assets/pack_float.webp';
const CR_PACK_POUCH='assets/pack_pouch.webp';
// v121: the pack face is Pome's boutique pack, drawn per mode
// (ladies = ivory/lavender + ribbon + wax seal, mens = navy +
// strap + buckle; keyed from the v2 green-screen art and trimmed
// to the motif). Per-mode art replaces the v61 hue tint for the
// pack image - body.gacha-men no longer filters #packPouchImg
// (the #pouchAnim tint stays: that animation is still the pouch).
const CR_PACK_BOUTIQUE={MEN:'assets/pack_boutique_men.webp',WOMEN:'assets/pack_boutique_women.webp'};
// v155: the opening's frame strips - pre-rendered frames of the
// tear (17 per set: 0..14 scrub with the front, 15 the band
// mid-flight, 16 the band gone), per mode and per tear
// direction. The pack art itself is never mirrored - only
// the tear's progress is. Pages-only: bundle.py stubs this
// table out of the widget build (its ceremony keeps the
// v142 clip peel), and the preview build externalizes the
// files (they are far too heavy to inline).
const CR_PACK_FRAMES={W:{R:['assets/packfr_w_r_00.webp','assets/packfr_w_r_01.webp','assets/packfr_w_r_02.webp','assets/packfr_w_r_03.webp','assets/packfr_w_r_04.webp','assets/packfr_w_r_05.webp','assets/packfr_w_r_06.webp','assets/packfr_w_r_07.webp','assets/packfr_w_r_08.webp','assets/packfr_w_r_09.webp','assets/packfr_w_r_10.webp','assets/packfr_w_r_11.webp','assets/packfr_w_r_12.webp','assets/packfr_w_r_13.webp','assets/packfr_w_r_14.webp','assets/packfr_w_r_15.webp','assets/packfr_w_r_16.webp'],L:['assets/packfr_w_l_00.webp','assets/packfr_w_l_01.webp','assets/packfr_w_l_02.webp','assets/packfr_w_l_03.webp','assets/packfr_w_l_04.webp','assets/packfr_w_l_05.webp','assets/packfr_w_l_06.webp','assets/packfr_w_l_07.webp','assets/packfr_w_l_08.webp','assets/packfr_w_l_09.webp','assets/packfr_w_l_10.webp','assets/packfr_w_l_11.webp','assets/packfr_w_l_12.webp','assets/packfr_w_l_13.webp','assets/packfr_w_l_14.webp','assets/packfr_w_l_15.webp','assets/packfr_w_l_16.webp']},M:{R:['assets/packfr_m_r_00.webp','assets/packfr_m_r_01.webp','assets/packfr_m_r_02.webp','assets/packfr_m_r_03.webp','assets/packfr_m_r_04.webp','assets/packfr_m_r_05.webp','assets/packfr_m_r_06.webp','assets/packfr_m_r_07.webp','assets/packfr_m_r_08.webp','assets/packfr_m_r_09.webp','assets/packfr_m_r_10.webp','assets/packfr_m_r_11.webp','assets/packfr_m_r_12.webp','assets/packfr_m_r_13.webp','assets/packfr_m_r_14.webp','assets/packfr_m_r_15.webp','assets/packfr_m_r_16.webp'],L:['assets/packfr_m_l_00.webp','assets/packfr_m_l_01.webp','assets/packfr_m_l_02.webp','assets/packfr_m_l_03.webp','assets/packfr_m_l_04.webp','assets/packfr_m_l_05.webp','assets/packfr_m_l_06.webp','assets/packfr_m_l_07.webp','assets/packfr_m_l_08.webp','assets/packfr_m_l_09.webp','assets/packfr_m_l_10.webp','assets/packfr_m_l_11.webp','assets/packfr_m_l_12.webp','assets/packfr_m_l_13.webp','assets/packfr_m_l_14.webp','assets/packfr_m_l_15.webp','assets/packfr_m_l_16.webp']}};
// v125-v128 split the boutique pack at its perforation line into a
// body + tear strip (CR_PACK_BODY / CR_PACK_TEAR) for the tear-open
// ceremony; v131 retires the split layers and both tables with them -
// the seal flap is a clipped copy of the sealed art itself.
// v22 (editorial kit): results cover frame, SR+ foil sweep, headline
// band (SVG for the UI, PNG for share-poster compositing), the battle
// topic plaque, and the five closet/battle slot icons.
// v26 (ui-assets-v2): the cover frame, headline band and topic plaque
// are now generated raster art - result-frame.webp re-mounted on the
// Stage A mosaic via this constant (v46 retires that mount: at the
// reveal's full size the frame ribbons ate the card captions, so
// the constant stays defined but unwired); title-ribbon.webp
// serves the band UI (style.css) and the poster.
const CR_COVER_FRAME='assets/result-frame.webp';
const CR_FOIL='assets/foil.svg';
const CR_HEADLINE='assets/headline.svg';
const CR_HEADLINE_PNG='assets/title-ribbon.webp';
const CR_LOGO_STACKED='assets/logo_light_stacked.svg';
// v22 (final assets): empty-state illustrations. They sit ABOVE the
// existing guidance text/buttons, never replacing them. The widget
// build omits the files, so the <img> removes itself on error.
const CR_EMPTY={closet:'assets/empty_closet.webp',search:'assets/empty_search.webp',battle:'assets/empty_battle.webp'};
function emptyArtEl(kind){const f=document.createElement('img');f.className='emptyArt';f.src=CR_EMPTY[kind];f.alt='';f.addEventListener('error',()=>{f.hidden=true;});if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
const CR_TOPIC='assets/battle-plate.webp';
const CR_SLOT_ICON=['assets/slot_icon_tops.webp','assets/slot_icon_bottoms.webp','assets/slot_icon_shoes.webp','assets/slot_icon_bag.webp','assets/slot_icon_accessory.webp'];
// v181 (pro-audit B1): the closet builder's slot pictograms retire
// the coloured clipart plates above for a line-icon set drawn in
// the tab bar's own language (U4, v174): 24x24, stroke 1.8,
// round caps, currentColor. CR_SLOT_ICON itself stays - the
// battle builder and the home gift hints still read it.
const CR_SLOT_SVG=[
 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 7.2 9 4.2Q12 6.6 15 4.2L19.8 7.2 18.3 11 16.2 9.9V19.8H7.8V9.9L5.7 11Z"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 4.2H16.8L18.3 19.8H14.6L12.5 10.2 10.4 19.8H6.7Z"/><path d="M7.5 7.4H17.1"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5V8.2L8.6 11.8Q11.8 14.3 15.8 15.4L19.2 16Q20.4 16.2 20.4 17.2V19H4Z"/><path d="M4 16.5H20.4"/><path d="M7.8 11.4 10.2 13.8"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 9.8H18.8L19.9 19.8H4.1Z"/><path d="M9 9.8V8.2A3 3 0 0 1 15 8.2V9.8"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 4.8Q12 14.4 18.2 4.8"/><circle cx="12" cy="16.6" r="2.3"/></svg>'];
function slotIconEl(s){const w=document.createElement('span');w.className='slotIcon slotIcoSvg';w.innerHTML=CR_SLOT_SVG[s]||'';if(w.setAttribute)w.setAttribute('aria-hidden','true');return w;}
// v185 (pro-audit C3): the filled sibling of the line set above -
// the same five shapes, drawn as solid silhouettes. An unowned
// piece used to show its own photo blacked out (brightness(0) on
// an opaque product photo reads as one flat grey box, whatever
// the piece is), which was the cheapest-looking surface in the
// book. Now the ？？？ card and the ？？？ sheet show the
// silhouette of the piece's CATEGORY instead: the shape is
// public (the slot line already names it), the identity - name,
// brand, the photo itself - stays hidden, and the price and the
// 図鑑 number stay visible, as since v146. The soft ellipse is
// the stage floor the photo used to stand on, carried into the
// silhouette so the shape stands somewhere. The shoe keeps
// the line set's sole line as a cut-out (evenodd), so its
// filled profile still separates upper from sole.
const CR_SLOT_SILHOUETTE=[
 '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse class="silFloor" cx="12" cy="21.1" rx="7.2" ry="1.25"/><path d="M4.2 7.2 9 4.2Q12 6.6 15 4.2L19.8 7.2 18.3 11 16.2 9.9V19.8H7.8V9.9L5.7 11Z"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse class="silFloor" cx="12" cy="21.1" rx="6.6" ry="1.25"/><path d="M7.2 4.2H16.8L18.3 19.8H14.6L12.5 10.2 10.4 19.8H6.7Z"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse class="silFloor" cx="12" cy="20.9" rx="8" ry="1.25"/><path fill-rule="evenodd" d="M4 16.5V8.2L8.6 11.8Q11.8 14.3 15.8 15.4L19.2 16Q20.4 16.2 20.4 17.2V19H4Z M4.05 16.3H20.35V17.1H4.05Z"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse class="silFloor" cx="12" cy="21.1" rx="7.6" ry="1.25"/><path d="M5.2 9.8H18.8L19.9 19.8H4.1Z"/><path class="silLine" d="M9 9.8V8.2A3 3 0 0 1 15 8.2V9.8"/></svg>',
 '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse class="silFloor" cx="12" cy="21.1" rx="5.6" ry="1.25"/><path class="silLine" d="M5.8 4.8Q12 14.4 18.2 4.8"/><circle cx="12" cy="16.6" r="2.3"/></svg>'];
function silhouetteEl(slot,cls){const w=document.createElement('span');w.className=cls||'silShape';w.innerHTML=CR_SLOT_SILHOUETTE[slot]||CR_SLOT_SILHOUETTE[4];if(w.setAttribute)w.setAttribute('aria-hidden','true');return w;}
// v185: the detail sheet's half of C3 - while the sheet hides a
// piece, the category silhouette stands on the photo stage and
// the photo itself steps out of sight; an owned piece hands the
// stage back to its photo untouched.
function setDetailSilhouette(item,slot,on){
 const ds=byId('detailSil');if(!ds)return;
 ds.hidden=!on;
 if(on)ds.innerHTML=CR_SLOT_SILHOUETTE[slot]||CR_SLOT_SILHOUETTE[4];
 const img=byId('detailImg');if(img&&img.style)img.style.visibility=on?'hidden':'';
}
// v22.2: no overlay element anymore - the .ph border IS the rarity
// frame (CSS, keyed on the r0-r3 class its card/miniCard parent or the
// .ph itself carries). Kept as a no-op so the battle-ui call sites
// (ph.append(img, photoFrameEl(tier))) stay valid untouched.
function photoFrameEl(tier){const f=document.createElement('span');f.className='frameGone r'+(tier|0);f.hidden=true;if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
// v28: SR/SSR reveals use the generated light-burst art; the CR_LIGHT
// SVG table above stays for N/R (and as the fallback source).
const CR_LIGHT_BURST='assets/light_burst.webp';
function lightBurstEl(tier){const f=document.createElement('img');f.className='lightBurst';f.src=tier>=2?CR_LIGHT_BURST:(CR_LIGHT[tier]||CR_LIGHT[0]);f.alt='';f.addEventListener('error',()=>{f.hidden=true;});if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
function rankIconEl(band,cls){const f=document.createElement('img');f.className=cls||'rankEmblem';f.alt='';const em=(typeof CR_EMBLEM!=='undefined')?CR_EMBLEM[band]:null;if(em){f.onerror=()=>{f.onerror=null;f.src=CR_RANK_ICON[band]||CR_RANK_ICON.BRONZE;};f.src=em;}else f.src=CR_RANK_ICON[band]||CR_RANK_ICON.BRONZE;if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
// v22: pin-first rank visual for the three pin surfaces (matching card,
// battle result detail, promotion display). The pin carries no rating
// logic - it is selected purely by the existing rank band via
// CR_RANK_PIN. A band whose pin file has not been delivered yet (GOLD+
// for now) fails to load and the error handler swaps in the SVG emblem,
// so dropping the file into assets/ later needs no code change. alt=""
// because the rank name is always adjacent on these surfaces.
function rankPinEl(band,cls){const f=document.createElement('img');f.className=cls||'rankPin';f.alt='';const pin=CR_RANK_PIN[band];if(pin){f.src=pin;f.addEventListener('error',()=>{if(f.dataset.fb)return;f.dataset.fb='1';f.src=CR_RANK_ICON[band]||CR_RANK_ICON.BRONZE;});}else f.src=CR_RANK_ICON[band]||CR_RANK_ICON.BRONZE;if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
// v22 (editorial kit): the foil sweep overlay for SR+ card flips. The
// sweep itself is CSS (a ~0.35s mask move, once); callers add this only
// on animated flips, so reduced-motion and skip paths never create it.
function foilEl(){const f=document.createElement('img');f.className='foilFx';f.src=CR_FOIL;f.alt='';if(f.setAttribute)f.setAttribute('aria-hidden','true');return f;}
const COLOR_FAMS=[,'黒','白','グレー','ブラウン','ベージュ','赤','ピンク','オレンジ','黄','緑','青','紺','紫','メタリック','マルチ','カーキ'];
const PATTERN_NAMES=[,'ストライプ','チェック','ドット','花柄','アニマル・カモ','ボーダー','グラフィック・ロゴ','総柄'];
const MATERIAL_BITS=[[1,'デニム'],[2,'レザー'],[4,'ニット'],[8,'スウェット'],[16,'ナイロン系'],[32,'サテン・シルク系'],[64,'コットン・リネン']];
function attrChips(item){
 if(typeof s2attr!=='function')return [];
 let a;try{a=s2attr(item);}catch{return [];}
 if(!a)return [];
 // v63 (G): tags are one-word categories only. The detail sheet
 // keeps the colour chip + pattern / material chips; the numeric
 // and descriptive chips are gone (silhouette, length, formality
 // number, season, assertiveness, appeal) - the trait tags
 // (itemTraits, rendered in renderDetailStats) are the other
 // one-word tags. Scoring / attrs are untouched (display only).
 // styleChips still reads the 柄/素材 entries from here, so the
 // catalog / picker tag rows are unchanged.
 const chips=[];
 const effFam=(typeof s2fam==='function')?s2fam(item):a[0];
 if(effFam&&COLOR_FAMS[effFam])chips.push('色：'+COLOR_FAMS[effFam]);
 if(a[4]&&PATTERN_NAMES[a[4]])chips.push('柄：'+PATTERN_NAMES[a[4]]);
 const mats=MATERIAL_BITS.filter(([b])=>a[6]&b).map(([,n])=>n);if(mats.length)chips.push('素材：'+mats.join('・'));
 return chips;
}
function itemKey(item){return item.id||item.source;}
// NEW badge logic (2026-11-24): a draw result card is NEW while the item is
// not yet in the collection - result cards are always rendered BEFORE
// resultExtras records the draw into state.found, so at render time this
// reads exactly "not owned before this draw" (restored/shared results are
// rendered after recording, so they never badge). In the catalog, an owned
// item keeps its NEW badge until its detail sheet is opened once
// (state.seen, persisted with the collection); openDetail clears it.
function isNewItem(item){return !!(item&&state.found&&!(state.found[itemKey(item)]>0));}
function hasUnseenNew(item){return !!(item&&state.found&&(state.found[itemKey(item)]>0)&&!state.seen[itemKey(item)]);}
// v190: the owned-kinds count has ONE definition everywhere - a
// catalog piece counts when its found count is > 0, the very test
// isNewItem negates. The raw key count of state.found is never the
// answer: a key can sit in the ledger with a non-positive value
// (see normalizeFoundV190) or name a piece the catalog no longer
// carries, and both used to inflate the home band / My Page /
// achievement counts while the catalog header and the NEW badge
// disagreed - the +4-for-5-NEW discrepancy open since QA17.
function foundKinds(){
 if(typeof catalog!=='undefined'&&catalog){let n=0;catalog.forEach(g=>g.forEach(x=>{if((Number(state.found[itemKey(x)])||0)>0)n++;}));return n;}
 let n=0;for(const k of Object.keys(state.found||{}))if((Number(state.found[k])||0)>0)n++;return n;
}
// v147 (build-queue #6, second half / 要素10): every piece carries
// a one-line flavor, generated at runtime from the attributes the
// data actually records - type, colour family, pattern, material,
// style, season, brand, rarity. A fact the data does not hold
// never appears in the line (no colour when the family is
// unknown, no material when no bit is set). The phrasing pick is
// a hash of the piece's key, so the same piece always reads the
// same line; runtime generation keeps the catalog data untouched
// and costs no per-item bytes. A ？？？ sheet never sees this
// line - it reads itemFlavorMasked instead, which knows only the
// slot category (already public on that sheet).
function flavorHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function itemFlavor(item,slot){
 const type=itemTypeName(item,slot);
 const a=(typeof s2attr==='function')?s2attr(item):null;
 const fam=a?(typeof s2fam==='function'?s2fam(item):a[0]):0;
 const color=fam===15?'マルチカラー':(fam&&COLOR_FAMS[fam]?COLOR_FAMS[fam]:'');
 const pat=a&&a[4]&&PATTERN_NAMES[a[4]]?PATTERN_NAMES[a[4]]:'';
 const mats=a?MATERIAL_BITS.filter(([b])=>a[6]&b).map(([,n])=>n):[];
 const season=a?(typeof s2balSeason==='function'?s2balSeason(item,a):0):0;
 const styleName=(typeof names!=='undefined'&&names[item.style])||'';
 const rk=(typeof rank==='function')?rank(item):0;
 const h=flavorHash(itemKey(item));
 const heads=[];
 if(color)heads.push(color+'の'+type);
 if(pat)heads.push(pat+'の'+type);
 heads.push(item.brand+'の'+type);
 if(styleName)heads.push(styleName+'な'+type);
 const head=heads[h%heads.length];
 const tails=[];
 if(mats.length)tails.push(mats.join('・')+'の質感が、装いに品を添える');
 if(season===2)tails.push('寒い日の装いを静かに支えてくれる');
 if(season===1)tails.push('暑い日の装いを軽やかに彩る');
 if(pat&&head!==pat+'の'+type)tails.push(pat+'が、さりげない個性になる');
 if(color&&head!==color+'の'+type)tails.push(color+'の色合いが、全体を引き締める');
 if(rk>=3)tails.push('ミレイの棚でも、ひときわ目を引く存在感');
 else if(rk===2)tails.push('クローゼットの主役を張れる存在感');
 if(styleName&&head!==styleName+'な'+type)tails.push(styleName+'な空気をまとう');
 tails.push('日々の装いにそっと寄り添う');
 tails.push('手に取るたび、少し気持ちが上がる');
 tails.push('クローゼットの棚でも様になる佇まい');
 return head+'。'+tails[Math.floor(h/7)%tails.length]+'。';
}
const FLAVOR_MASKED=['まだ見ぬ{L}。出会う日が待ち遠しい。','正体は秘密の{L}。ヒントは、価格だけ。','いつか棚に迎えたい、まだ見ぬ{L}。','シルエットの向こうに待つ{L}。ガチャで会える日まで。'];
function itemFlavorMasked(item,slot){
 const L=labels[slot!=null?slot:4]||'アイテム';
 return FLAVOR_MASKED[flavorHash(itemKey(item))%FLAVOR_MASKED.length].split('{L}').join(L);
}
// v191: the single pull's two result lines, composed here (inside
// the v147 strip block, so the widget build - which carries no
// flavor - never sees them): the piece's flavor, plus one
// evaluation-only cheer line for that piece alone.
function singleResultLines(item){
 const cheer=(typeof gachaCheerLines==='function')?gachaCheerLines([item]):null;
 return {flavor:itemFlavor(item),cheer:(cheer&&cheer[0])?cheer[0]:''};
}
// v147: (end of the flavor helpers)
function openDetail(item,slot,count,srcEl){
 const box=byId('detail');if(!box||!item)return;
 endDetailFlip(); // v186 (task032): a re-open lands any flight still in the air
 const flipCap=detailFlipSrc(srcEl); // v186 (task032): measure the tapped card NOW - the seen-marking below re-renders its list and detaches it
 const owned=count??(state.found[item.id||item.source]||0);
 const isMem=typeof isMemorialItem==='function'&&isMemorialItem(item);
 // v146: an unowned piece (memorial aside - its sheet stays locked
 // from the book) opens as a ？？？ sheet: the price shows, the
 // photo / brand / name / attributes / stats stay hidden until
 // the piece is acquired. The shop slot keeps its behaviour.
 const masked=!owned&&!isMem;
 const img=byId('detailImg');img.dataset.fb='';img.src=item.img;img.alt=masked?'？？？':item.brand+' '+item.name;crImg(img,slot);
 if(img.classList)img.classList.toggle('noMultiply',isModelPhoto(item)); // task020: model photos skip the stage multiply
 if(img.classList)img.classList.toggle('silImg',masked); // v146: the ？？？ sheet keeps the photo a silhouette
 setDetailSilhouette(item,slot,!owned&&!isMem); // v185 (pro-audit C3): while the sheet hides the piece, its category silhouette stands on the stage in the photo's place
 const dp=byId('detailPh');if(dp)dp.className='ph detailPh r'+rank(item); // v22.2: CSS rarity frame via the tier class (was the detailFrame PNG overlay)
 const tier=byId('detailTier');tier.textContent=tiers[rank(item)];tier.className='badge rk'+rank(item); // v44: the pill art carries the tier colour (style.css .badge.rkN); the label stays live text
 // v73: no blanket gender label any more - only an unmistakable
 // ladies / mens piece carries its display tag (genderTagOf).
 // v80: the tag leaves the slot line and stands as its own
 // tinted pill at the head of the attribute chip row.
 const gtag=typeof genderTagOf==='function'?genderTagOf(item):null;
 const gender=gtag==='L'?'レディース':gtag==='M'?'メンズ':'';
 byId('detailSlot').textContent=masked?labels[slot]+' · '+bookNoLabel(item):labels[slot]+' · '+names[item.style];
 // v179 (pro-audit C4): the mask shows once, on the name line -
 // the brand line steps aside instead of repeating the mask.
 const dbr=byId('detailBrand');dbr.textContent=masked?'':item.brand;dbr.hidden=masked;
 byId('detailName').textContent=masked?'？？？':displayItemName(item.name);
 const dfn=byId('detailFullName');
 // v63 (E): the sub-line exists to show the FULL name when the title
 // is shortened - when the title already equals the full name it
 // duplicates the line, so hide it (textContent stays, so the
 // test-ui pin on the full name still holds).
 if(dfn){dfn.textContent=masked?'':item.name;dfn.hidden=masked||(displayItemName(item.name)===item.name);}
 // v147: the flavor line under the name (see itemFlavor). The
 // ？？？ sheet reads the category-only masked line; a memorial
 // piece keeps its provenance line instead and shows no flavor.
 const dfv=byId('detailFlavor');
 if(dfv){const flv=masked?itemFlavorMasked(item,slot):(isMem?'':itemFlavor(item,slot));dfv.textContent=flv;dfv.hidden=!flv;}
 byId('detailPrice').textContent=yen(item.price);
 byId('detailOwn').textContent=owned?'所持 ×'+owned:'未獲得';
 // v84: memorial pieces show their own rarity (outside the
 // ladder) and, once owned, their provenance: whose hands the
 // piece came from, when it arrived, and her one line about it
 // (quoted from the CG-005 gift event).
 if(isMem){
  if(dp)dp.className='ph detailPh rMemorial';
  tier.textContent='メモリアル';tier.className='badge rkMemorial';
 }
 // task013: the sheet mirrors the badge tier, so #detailPrice inherits
 // --rc and the price band speaks the item's rarity colour (memorial
 // has no --rc, so its price falls back to the accent).
 box.className=tier.className.slice(6);
 const dm=byId('detailMemorial');
 if(dm){
  const def=isMem&&typeof memorialDef==='function'?memorialDef(item):null;
  const gift=def&&typeof roomGiftInfo==='function'?roomGiftInfo(item.id):null;
  if(def&&owned>0){
   let when='';
   if(gift&&gift.at){const gd=new Date(gift.at);when='（'+gd.getFullYear()+'/'+(gd.getMonth()+1)+'/'+gd.getDate()+'）';}
   dm.textContent='冴島ミレイから受け取った品'+when+' ―「'+def.provenance+'」';
   dm.hidden=false;
  }else dm.hidden=true;
 }
 if(owned>0&&!state.seen[itemKey(item)]){state.seen[itemKey(item)]=1;save();renderBook(false);}
 const attrs=byId('detailAttrs');attrs.replaceChildren();
 if(!masked){ // v146: an unowned piece's attributes would name it - the ？？？ sheet shows none, and no stats either
  if(gtag){const gs=document.createElement('span');gs.className='genderChip '+(gtag==='L'?'gL':'gM');gs.textContent=gender;attrs.append(gs);}
  for(const chip of attrChips(item)){const s=document.createElement('span');s.className='attrChip';s.textContent=chip;attrs.append(s);}
  renderDetailStats(item);
 }else{const ds=byId('detailStats');if(ds)ds.replaceChildren();}
 // v179 (pro-audit C8): a hidden-identity sheet carries no shop
 // slot - the search links would name the piece it hides.
 if(masked)byId('detailShop').replaceChildren();else renderShopSlot(item,byId('detailShop'));
 box.hidden=false;
 if(typeof playSE==='function')playSE('se-tap'); // task001: detail sheet opens
 startDetailFlip(flipCap); // v186 (task032): when a card handed itself over, its photo flies into the sheet
}
// Item stats block (item-stats.js): bars + rank badges + traits.
const ISTAT_RANK_STYLE={S:['linear-gradient(120deg,#D9A62E,#F3CE6B 55%,#D9A62E)','#4A3603'],'S+':['linear-gradient(120deg,#C9930A,#FFE066 42%,#FFF8C8 55%,#E9B949)','#4A3603'],A:['#E92E61','#fff'],B:['#8E86AD','#fff'],C:['#B9B4D4','#fff'],D:['#E4E1F1','#8A84A6']};
function renderDetailStats(item){
 const box=byId('detailStats');if(!box)return;
 box.replaceChildren();
 if(typeof itemStats!=='function')return;
 const st=itemStats(item),rows=document.createElement('div');rows.className='istatRows';
 for(const k of ISTAT_KEYS){
  const row=document.createElement('div');row.className='istatRow';
  const lab=document.createElement('span');lab.textContent=ISTAT_LABELS[k];
  const bar=document.createElement('div');bar.className='paramBar';
  const f=document.createElement('i');f.style.width=st[k]+'%';if(st[k]>=80)f.className='hi';bar.append(f);
  const rk=itemStatRank(st[k]),bd=document.createElement('span');
  bd.className='istatRank';bd.textContent=rk;bd.style.background=ISTAT_RANK_STYLE[rk][0];bd.style.color=ISTAT_RANK_STYLE[rk][1];
  row.append(lab,bar,bd);rows.append(row);
 }
 box.append(rows);
 const tr=itemTraits(item);
 if(tr.length){const chips=document.createElement('div');chips.className='istatChips';
  for(const t of tr){const c=document.createElement('span');c.className='attrChip'+(t==='メモリアル'?' memorialChip':'');c.textContent=t;chips.append(c);}box.append(chips);}
 const dl=document.createElement('p');dl.className='istatDetail';
 dl.textContent='詳細： '+ISTAT_KEYS.map(k=>ISTAT_LABELS[k]+st[k]).join(' / ');
 box.append(dl);
}
function closeDetail(){endDetailFlip();const box=byId('detail');if(box)box.hidden=true;if(typeof playSE==='function')playSE('se-tap');} // task001: detail sheet closes
// v186 (task032): the shared-element flight into the detail
// sheet. The tapped card's photo is captured (rect + src)
// before the open mutates anything, rebuilt as a fixed
// ghost and flown (WAAPI, box + radius) into the sheet's
// photo stage while the real photo waits invisible; the sheet
// itself only fades (.flipOpen) so the landing rect is final
// from the first frame. Every gate fails soft to the plain
// open: no source element, a ？？？ sheet (its stage holds a
// silhouette, read off #detailSil), quiet / reduced motion,
// missing WAAPI, or a degenerate rect. The
// close stays the instant cut it has always been - the
// synchronous hidden flip is a contract other flows (and
// the test-ui pin) stand on, so the exit grammar lives on
// the small dialogs below instead.
let detailFlip=null;
function endDetailFlip(){
 if(!detailFlip)return;
 if(detailFlip.timer)clearTimeout(detailFlip.timer);
 const g=detailFlip.ghost;detailFlip=null;
 if(g&&g.parentElement)g.remove();
 const box=byId('detail');if(box&&box.classList)box.classList.remove('flipOpen');
 const img=byId('detailImg');if(img&&img.style)img.style.visibility='';
}
// The source is measured FIRST, before openDetail mutates
// anything: its seen-marking re-renders the book mid-open,
// which detaches the very card that was tapped (a detached
// photo measures 0x0 and the flight would never fire - the
// first-open case, of all cases). The ghost is therefore a
// fresh img built from the capture, never the source node.
function detailFlipSrc(srcEl){
 if(!srcEl)return null;
 let srcImg=null;
 try{srcImg=srcEl.tagName==='IMG'?srcEl:(srcEl.querySelector?srcEl.querySelector('img'):null);}catch(e){}
 if(!srcImg||typeof srcImg.getBoundingClientRect!=='function')return null;
 const s=srcImg.getBoundingClientRect();
 if(!(s.width>4&&s.height>4))return null;
 const cs=typeof getComputedStyle!=='undefined'?getComputedStyle(srcImg):null;
 let bg='';
 let stage=null;
 try{stage=srcEl.querySelector?srcEl.querySelector('.ph,.thumbStage'):null;}catch(e){}
 if(stage&&typeof getComputedStyle!=='undefined'){const sc=getComputedStyle(stage);if(sc&&sc.backgroundColor)bg=sc.backgroundColor;}
 return {src:srcImg.currentSrc||srcImg.src||'',left:s.left,top:s.top,width:s.width,height:s.height,radius:(cs&&cs.borderRadius)||'12px',fit:(cs&&cs.objectFit)||'contain',bg};
}
function startDetailFlip(cap){
 if(!cap)return;
 const sil=byId('detailSil');if(sil&&!sil.hidden)return; // a ？？？ sheet is up: its stage holds a silhouette, not the photo
 if(typeof gentle==='function'&&gentle())return;
 const box=byId('detail'),ph=byId('detailPh'),img=byId('detailImg');
 if(!box||!ph||!img||!box.classList||!document.body)return;
 const t=ph.getBoundingClientRect?ph.getBoundingClientRect():null;
 if(!t||!(t.width>4&&t.height>4))return;
 const ghost=document.createElement('img');
 if(typeof ghost.animate!=='function')return;
 ghost.className='flipGhost';ghost.alt='';ghost.src=cap.src;
 ghost.style.left=cap.left+'px';ghost.style.top=cap.top+'px';
 ghost.style.width=cap.width+'px';ghost.style.height=cap.height+'px';
 ghost.style.borderRadius=cap.radius;
 ghost.style.objectFit=cap.fit;
 if(cap.bg)ghost.style.background=cap.bg;
 document.body.append(ghost);
 box.classList.add('flipOpen');
 img.style.visibility='hidden';
 const pc=typeof getComputedStyle!=='undefined'?getComputedStyle(ph):null;
 let anim=null;
 try{anim=ghost.animate([
  {left:cap.left+'px',top:cap.top+'px',width:cap.width+'px',height:cap.height+'px',borderRadius:cap.radius},
  {left:t.left+'px',top:t.top+'px',width:t.width+'px',height:t.height+'px',borderRadius:(pc&&pc.borderRadius)||'12px'}
 ],{duration:300,easing:'cubic-bezier(.2,.8,.25,1)',fill:'forwards'});}catch(e){}
 detailFlip={ghost,timer:setTimeout(endDetailFlip,400)};
 if(anim){anim.onfinish=endDetailFlip;anim.oncancel=endDetailFlip;}
}
// v186 (task032): the small dialogs' shared exit - a short
// fade/shrink (the .dlgOut rules in style.css), then the
// hidden flip and any follow-up. Under quiet / reduced
// motion, or without a class list to carry it, the dismiss
// is the instant cut it used to be.
function crDismissDialog(d,after){
 if(!d){if(after)after();return;}
 if(d.hidden||(typeof gentle==='function'&&gentle())||!d.classList){d.hidden=true;if(after)after();return;}
 d.classList.add('dlgOut');
 setTimeout(()=>{d.hidden=true;d.classList.remove('dlgOut');if(after)after();},170);
}
function dayKey(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10);}
function sumPrice(items){return items.reduce((n,x)=>n+x.price,0);}
function specials(items,score){
  const total=sumPrice(items),list=[];
  if(items.length===5 && items.every(x=>x.brand===items[0].brand))list.push('COMPLETE BRAND');
  const tones=items.map(x=>{const suffix=x.name.split(' / ').at(-1).trim().toUpperCase();return ({BLK:'黒',BLACK:'黒',WHT:'白',WHITE:'白',NVY:'紺',NAVY:'紺'})[suffix];});
  if(items.length===5 && tones[0]&&tones.every(t=>t===tones[0]))list.push('MONOCHROME');
  if(total>=1000000)list.push('MILLION STYLE');
  if(total<=10000&&score.overall>=80)list.push('BUDGET MASTER');
  // Harsh labels need evidence, not just a low score / high price: they fire
  // only for a broken classification (dasai / wild_fail) or a genuine
  // junk/atrocity offense. A coherent plain outfit with a low score is not
  // a disaster - the old score-only trigger was simply a wrong verdict.
  const harshOK=!score.v2||score.cls==='dasai'||score.cls==='wild_fail'||(score.reasons&&personaOffense(items,score));
  if(score.overall<=10&&harshOK)list.push('FASHION DISASTER');
  if(total>=500000&&score.overall<=30&&harshOK)list.push('MONEY IS NOT STYLE');
  if(score.overall===100)list.push('PERFECT STYLE');
  return list;
}
function coverLine(items,score){
 const [top,bottom,shoes,bag]=items, total=sumPrice(items);
 if(items.every(x=>x.brand===top.brand))return top.brand+'の世界観、そのまま全身コーデ。';
 if(bottom.street.role==='underlayer')return '玄関で気づいた。パンツをもう一枚。';
 if(shoes.price>total*.7)return '足元から先にVIP席へ。';
 if(bag.price>total*.7)return 'バッグだけ招待状を持っている。';
 if(score.balance<30)return '集合場所は同じ。ドレスコードは全員別。';
 if(total<18000&&score.balance>75)return '古着屋の前でスナップを頼まれる休日。';
 return ({e:'ギャラリーの白壁が似合う午後。',s:'レコードショップの開店待ち。',p:'待ち合わせで一番見つけやすい人。',c:'予定を決めずに街を歩く日。'})[top.style];
}
function titleFor(items,s){
 if(s&&s.v2&&s.title){
  // v83 rant linkage: when an item-level offense makes Mirei rage
  // at this outfit, the gold title must not praise it on the same
  // screen (user report 2026-11-27: a 58pt outfit carried a
  // triumphant title over her scolding). The demoted form names
  // exactly what her rant names - the one bad point.
  if(typeof personaOffense==='function'&&personaOffense(items,s))return '一点が台無し';
  return s.title;
 }
 if(s.overall>=95)return '雑誌が欲しがる完成度';
 if(s.overall<=10)return '全身の意思疎通に失敗';
 if(sumPrice(items)>=500000 && s.balance<45)return '金で解決できなかった編集部';
 if(items.every(x=>x.brand===items[0].brand))return 'ひとりブランド特集';
 // v83: the fallback path takes the same score floors as s2text
 // (v24 cheap floor 45 / v83 stylish floor 70), so a legacy score
 // can no longer earn a triumphant title the v2 path would deny.
 if(sumPrice(items)<=20000 && s.balance>=75 && s.overall>=45)return 'プチプラ界の革命児';
 if(Math.max(...items.map(x=>x.price))>sumPrice(items)*.65)return '一点豪華主義';
 return (s.balance>=78&&s.overall>=70)?'街角スナップ常連':s.balance<35?'方向性を募集中':'街角の自由人';
}
// Strip size/spec noise from a product name for player-facing text:
// parenthetical size ranges (25-27cm), (R)/（R）/Ⓡ marks, size letters (M),
// cm/サイズ spec notes. Keeps brand-facing core descriptor text.
function cleanItemName(name){
 let n=String(name||'');
 n=n.replace(/[（(][^（）()]*[）)]/g,m=>{const inner=m.slice(1,-1).trim();return /cm|センチ|サイズ|^[RＲ]$|^[SML]$|^\d+(?:\.\d+)?$/.test(inner)?'':m;});
 n=n.replace(/Ⓡ/g,'');
 n=n.replace(/\s*\d+(?:\.\d+)?\s*[-〜~]\s*\d+(?:\.\d+)?\s*cm/g,'');
 return n.replace(/\s+/g,' ').trim();
}
function reviewShortName(name){
 let n=cleanItemName(String(name||'').split(' / ')[0].trim());
 if(n.length>24){
  let out='';
  for(const w of n.split(/\s+/)){ if((out+' '+w).trim().length>20)break; out=(out+' '+w).trim(); }
  n=out||n.slice(0,20);
 }
 return n;
}
// task027 (spec 4.5): in Mirei's SPOKEN lines an item is never its
// full product name - it is brand + type ('マルジェラのバッグ').
// The type comes from the product name's own type word when one is
// present (a necklace in the accessory slot reads ネックレス, not
// 小物), else the slot label (小物 reads アクセサリー). Cards, the
// catalog and the detail sheet keep full names; this helper feeds
// dialogue text only. ASCII type words match on word boundaries so
// 'CAP' cannot fire inside 'ESCAPE'.
const ITEM_TYPE_WORDS=[
 ['ネックレス','ネックレス'],['NECKLACE','ネックレス'],['ピアス','ピアス'],['イヤリング','イヤリング'],['PIERCE','ピアス'],['EARRING','イヤリング'],
 ['リング','リング'],['RING','リング'],['ブレスレット','ブレスレット'],['BRACELET','ブレスレット'],['バングル','バングル'],
 ['腕時計','時計'],['時計','時計'],['WATCH','時計'],['サングラス','サングラス'],['SUNGLASSES','サングラス'],['眼鏡','眼鏡'],['メガネ','眼鏡'],['アイウェア','アイウェア'],
 ['ニット帽','ニット帽'],['ビーニー','ニット帽'],['BEANIE','ニット帽'],['ベレー','ベレー帽'],['ハット','ハット'],['HAT','ハット'],['キャップ','キャップ'],['CAP','キャップ'],
 ['マフラー','マフラー'],['MUFFLER','マフラー'],['ストール','ストール'],['スカーフ','スカーフ'],['SCARF','スカーフ'],
 ['手袋','手袋'],['グローブ','手袋'],['GLOVES','手袋'],['ベルト','ベルト'],['BELT','ベルト'],['チョーカー','チョーカー'],['CHOKER','チョーカー'],
 ['蝶ネクタイ','蝶ネクタイ'],['ネクタイ','ネクタイ'],
 ['エコバッグ','エコバッグ'],['収納バッグ','収納バッグ'],['紙袋','紙袋'],['トート','トートバッグ'],['リュック','リュック'],['バックパック','リュック'],['BACKPACK','リュック'],['ショルダー','ショルダーバッグ'],
 ['クラッチ','クラッチバッグ'],['ポーチ','ポーチ'],['財布','財布'],['ウォレット','財布'],['WALLET','財布'],['バッグ','バッグ'],['BAG','バッグ'],
 ['ワンピース','ワンピース'],['ドレス','ドレス'],['DRESS','ワンピース'],['スカート','スカート'],['SKIRT','スカート'],
 ['デニム','デニム'],['ジーンズ','ジーンズ'],['JEANS','ジーンズ'],['ショートパンツ','ショートパンツ'],['ハーフパンツ','ハーフパンツ'],['SHORTS','ショートパンツ'],
 ['スラックス','スラックス'],['パンツ','パンツ'],['PANTS','パンツ'],['トラウザー','パンツ'],
 ['ジャケット','ジャケット'],['JACKET','ジャケット'],['コート','コート'],['COAT','コート'],['ブルゾン','ブルゾン'],
 ['カーディガン','カーディガン'],['CARDIGAN','カーディガン'],['パーカー','パーカー'],['HOODIE','パーカー'],['スウェット','スウェット'],['SWEAT','スウェット'],
 ['ニット','ニット'],['KNIT','ニット'],['セーター','セーター'],['SWEATER','セーター'],
 ['Tシャツ','Tシャツ'],['TEE','Tシャツ'],['シャツ','シャツ'],['SHIRT','シャツ'],['ブラウス','ブラウス'],['カットソー','カットソー'],['タンクトップ','タンクトップ'],['インナー','インナー'],['INNER','インナー'],
 ['上履き','上履き'],['スニーカー','スニーカー'],['SNEAK','スニーカー'],['ブーツ','ブーツ'],['BOOTS','ブーツ'],['サンダル','サンダル'],['SANDAL','サンダル'],
 ['パンプス','パンプス'],['PUMPS','パンプス'],['ローファー','ローファー'],['LOAFER','ローファー'],['革靴','革靴'],['シューズ','シューズ'],['SHOES','シューズ'],
 ['ソックス','ソックス'],['靴下','ソックス'],['SOCKS','ソックス'],['タイツ','タイツ'],
];
function itemTypeName(item,slot){
 const nm=String((item&&item.name)||''),up=nm.toUpperCase();
 for(const [w,t] of ITEM_TYPE_WORDS){
  if(/^[A-Z ]+$/.test(w)){ if(new RegExp('\\b'+w+'\\b').test(up))return t; }
  else if(nm.includes(w))return t;
 }
 const fb=['トップス','ボトムス','シューズ','バッグ','アクセサリー'];
 return fb[slot!=null?slot:4]||'アイテム';
}
function itemShortRef(item,slot){ return (item?item.brand:'')+'の'+itemTypeName(item,slot); }
// Display name for item CARDS / catalog list / detail title (2026-11-24):
// review text already used cleaned names, but cards and the 図鑑 showed the
// raw keyword-stuffed product names (e.g. coca's 「ハット メンズ バケット
// ハット ポケッタブル 折りたたみ 撥水加工 無地 サイズ調節可 薄手」). Same
// cleaning family as the text path: strip size/spec parentheticals and the
// ' / ' variant tail (cleanItemName), drop keyword-stuffing tokens (gender
// labels, feature words, spec words), strip the ポケッタブル prefix crammed
// into compound words and a trailing /MODEL-NO tail, then cap at a sane
// length on a word boundary. The item DATA is untouched: the detail sheet
// keeps the full original name on a small sub-line, and search/filter still
// match the full name.
const NAME_STOP_TOKENS=new Set(['メンズ','レディース','ユニセックス','ポケッタブル','折りたたみ','折り畳み','撥水加工','撥水','サイズ調節可','サイズ調整可','サイズ調節','サイズ調整','薄手','軽量','無地','大きめ','小さめ','ゆったり']);
function displayItemName(name){
 let n=cleanItemName(String(name||'').split(' / ')[0].trim());
 n=n.replace(/\/[A-Za-z0-9-]{2,}$/,'').replace(/ポケッタブル/g,'');
 n=n.split(/\s+/).filter(t=>t&&!NAME_STOP_TOKENS.has(t)).join(' ');
 if(n.length>34){
  let out='';
  for(const w of n.split(/\s+/)){ if((out+' '+w).trim().length>30)break; out=(out+' '+w).trim(); }
  n=out||n.slice(0,30);
 }
 return n||cleanItemName(String(name||''));
}
function reviewKindOf(notes){
 const j=(notes||[]).join(' ');
 if(/異なる柄|柄のある品/.test(j))return 'pattern';
 if(/季節感が離れ|防寒トップスとサンダル/.test(j))return 'season';
 if(/ボリュームがあり/.test(j))return 'volume';
 if(/肌着|インナーが外側/.test(j))return 'inner';
 if(/室内履き|室内用/.test(j))return 'indoor';
 if(/袋がバッグ/.test(j))return 'bag';
 if(/主役を主張|主張の強い品/.test(j))return 'statement';
 if(/ドレス靴|パンプス/.test(j))return 'dressmix';
 if(/実用品が複数/.test(j))return 'practical';
 return null;
}
function reviewPlusKindOf(notes){
 const j=(notes||[]).join(' ');
 if(/同じ柄を繰り返/.test(j))return 'pattern';
 if(/靴とバッグの色/.test(j))return 'colorlink';
 if(/ボリュームに強弱/.test(j))return 'volume';
 if(/細身で/.test(j))return 'slim';
 if(/生地やワークテイスト|デニム/.test(j))return 'material';
 if(/ドレス感が揃/.test(j))return 'dress';
 if(/街着の流れ/.test(j))return 'street';
 if(/ニットが呼応/.test(j))return 'knit';
 if(/季節感が揃/.test(j))return 'season';
 return null;
}
const REVIEW_MINUS={
 pattern:'柄と柄が正面衝突。どっちの柄も悪くないのに、同時に喋るからうるさい',
 season:'季節感が真逆。上の防寒着と下の夏服がちぐはぐ',
 volume:'上下とも膨らんで、ボリュームの置き場に困っている',
 inner:'肌着が外出着として出てきてしまっている。まず本来の主役を呼んであげたい',
 indoor:'室内履きが紛れている。玄関で一度、深呼吸したい一式',
 bag:'バッグが買い物袋。そこだけ生活感が全力で出てしまった',
 statement:'主役が多すぎて全員が同時に喋っている。誰か一人は脇役に回ってほしい',
 dressmix:'きれいな靴と部屋着パンツの鉢合わせ。どっちも悪くないのが惜しい',
 practical:'実用品が集まりすぎて、外出着としての芯がぼやけている',
};
const REVIEW_PLUS={
 pattern:'上下で柄を繰り返す小技が効いている', colorlink:'靴とバッグの色がさりげなくつながっている',
 volume:'上下のボリューム配分が上手い', slim:'細身のラインがすっきり通っている',
 material:'上下の素材感に共通点があって、ちぐはぐさがない', dress:'シャツから革靴まで格が揃っている',
 street:'街着の流れが一本通っている', knit:'ニット同士が呼応している', season:'季節感まで揃えた手堅さがある',
};
// --- コーデ総評: persona review by a veteran coordinator (spoken feedback) ---
// The 総評 is spoken feedback from one consistent character: 冴島ミレイ, a
// veteran fashion coordinator and former senior model. She reviews the outfit
// like a senior backstage: SMITTEN gushing at the very top (score >=95 and
// stylish/wild_good - she has fallen for it, no tsukkomi), strong praise when
// it's great, dry boredom when it's plain, cold scolding for clashes,
// exasperation for wild failures, and comedic RAGE at item-level offenses.
// Rage escalates in levels:
//   Lv1 キレ      - a single mild offense (eco-bag, indoor shoes, a TRUE
//                   quality gap: a junk-grade item far below the median price)
//   Lv2 ブチギレ  - a severe offense (paper/poly bag, underwear as outerwear),
//                   or two offenses at once
//   Lv3 伝説級    - 3+ offenses at once
// Verdict-evidence match is the standing rule: rage fires ONLY with a clear,
// statable reason - (1) item atrocities (bag-bags, underwear as outerwear,
// indoor shoes), (2) multiple severe clashes, (3) a true quality gap. A mere
// price ratio is NOT a reason: ordinary petit-prix garments (WEGO / UNIQLO /
// GU everyday clothes) never count as an offense at any ratio, and the gap
// is measured against the outfit's MEDIAN price, never a single hero item
// or the total. Every rage review states its ground in the first content
// line: the offending item's name plus the concrete problem (for a gap,
// both prices). Rage targets items and combinations only - never the
// player's body, looks, or gender. Plain outfits without a trigger item
// stay in the bored tier.
// Structure: 3 short spoken lines normally (opening reaction -> specific point
// naming items/pairs/colors -> closing verdict); rage reviews grow to 4 lines
// (Lv2) and 5 lines (Lv3) as she heats up. Line pools are large and keyed to
// the concrete facts (plus/minus kinds, hero item, colors, price tier, the
// specific trigger item), and selection is deterministic per outfit.
// Same hard rules as the narrator comment: NO internal axis names, NO axis
// numbers (prices are OK), every claim grounded in score2's reasons structure,
// and plain outfits never receive dasai-type wording (rage aims at items).
const PERSONA={name:'ミレイ',full:'冴島ミレイ',label:'先輩コーディネーター・ミレイの総評'};
function personaKindsOf(notes){
 const j=(notes||[]).join(' '),out=[];
 if(/異なる柄|柄のある品/.test(j))out.push('pattern');
 if(/季節感が離れ|防寒トップスとサンダル/.test(j))out.push('season');
 if(/ボリュームがあり/.test(j))out.push('volume');
 if(/肌着|インナーが外側/.test(j))out.push('inner');
 if(/室内履き|室内用/.test(j))out.push('indoor');
 if(/袋がバッグ/.test(j))out.push('bag');
 if(/主役を主張|主張の強い品/.test(j))out.push('statement');
 if(/ドレス靴|パンプス/.test(j))out.push('dressmix');
 if(/実用品が複数/.test(j))out.push('practical');
 return out;
}
// Spoken minus-point phrases per clash kind (several variants each).
const PERSONA_MINUS_V={
 pattern:['柄と柄が正面からぶつかってるのよ。同時に喋るから、どっちの声も聞こえないじゃない','柄同士が喧嘩腰なのよ。仲裁に入るの大変だったわよ','どの柄も主張が強すぎるのよ。うるさいのよ、はっきり言うと','柄が多すぎて見せ場が定まらないのよ。全員、自分の場所を主張してるじゃない','柄同士がまだ他人行儀なのよ。馴染んでないじゃない'],
 season:['季節が真逆なのよ。上が真冬で、下が真夏じゃない','季節感が真っ二つなのよ。どっちの季節に住んでるの、あんた','上の防寒と下の涼しさ、足並みが揃ってないのよ','季節のカレンダーが二枚必要なのよ、これ','上と下で季節の言い分が違うのよ。足並み、揃ってないじゃない'],
 volume:['上下とも膨らみすぎなのよ。ボリュームの置き場、ちゃんと考えた？','膨らみ同士が場所を取り合ってるのよ。譲り合いなさい','シルエットが渋滞してるのよ。膨らみ同士、出口を取り合ってるじゃない','膨らみの置き場が足りないのよ。どこも満員で、息が詰まるわよ','上下ともボリュームがありすぎるのよ。空気の入る隙間がないじゃない'],
 statement:['全員が主役を張ってるのよ。誰か一人、脇役に回りなさいって言ってるでしょ','主役が多すぎて、舞台が狭いのよ。一人降りなさい','全員センターに立ちたがるから、誰も目立たないのよ。本末転倒じゃない','主役の椅子が足りないのよ。椅子取りゲームは終わりにしなさい','全員が一番前に出たがるから、列が崩れてるのよ'],
 dressmix:['きれいな靴と部屋着パンツが鉢合わせよ。どっちも悪くないのに、もったいないじゃない','格の違う品が無理に並んでるのよ。靴が困ってる顔してるわよ','ドレスな足元と部屋着の温度差、どうにかならなかったの？','きれいな靴が浮いてるのよ。周りの温度と合ってないじゃない','格違いの同席は、格の高い方が気を遣うのよ。かわいそうじゃない'],
 practical:['実用品が集まりすぎて、外出着の顔をしてないのよ。生活感が出すぎじゃない','便利さで固めたら、格好よさが置いてけぼりなのよ','実用品の会議みたいになってるのよ。外出着らしい品も選びなさい','便利グッズの展示会みたいなのよ。装いの主役になる品を選びなさい','実用一点張りで、色気の居場所がないのよ'],
};
const PERSONA_MINUS={}; for(const k in PERSONA_MINUS_V)PERSONA_MINUS[k]=PERSONA_MINUS_V[k][0];
// Spoken plus-point phrases per harmony kind (several variants each).
const PERSONA_PLUS_V={
 pattern:['上下で柄を繰り返す小技、ちゃんと効いてる','柄の置き方が上手いじゃない。計算できてるのよ'],
 colorlink:['靴とバッグの色がさりげなくつながっている','色のつなぎ方が上品なのよ。分かってるじゃない'],
 volume:['上下のボリューム配分が上手い','膨らませるところと引くところ、心得てるわね'],
 slim:['細身のラインがすっきり通っている','ラインの潔さが気持ちいいのよ'],
 material:['上下の素材感に共通点があって、ちぐはぐさがない','素材の会話が成立してるのよ。地味に難しいのよ、これ'],
 dress:['シャツから革靴まで格が揃っている','格の揃い方がプロっぽいのよ'],
 street:['街着の流れが一本通っている','街に放り出しても様になる流れなのよ'],
 knit:['ニット同士が呼応している','ニットの呼応、さりげなくて好きよ'],
 season:['季節感まで揃えた手堅さがある','季節まで味方につけてるのよ。抜かりないわね'],
};
const PERSONA_SEVERE=['pattern','season','inner','indoor','statement','dressmix'];
// CG-007 トラック3：相談の総評バリエーション（T3-V01〜V20）
// 合う側10件（plus）／苦手側10件（minus）。各件は条件ラベル（cond）＋
// 2〜3行の文面セット。
// v150：Q2 対応付けを確定し、outfitReview へ配線した。発火は相談
// （closet）の総評のみ。personaT3VSignals がコーデからシグナルを
// 決定的に判定し、personaT3VFor が帯ゲート（plus＝絶賛帯 85点以上／
// minus＝band1〜3・scold・exasperated）の中でのみ最も具体的な
// シグナルを1つ選ぶ。rage・relief・smitten・flutter は従来どおり
// 優先され、T3-V がそれらを押しのけることはない。シグナルが無い
// コーデは従来プールにフォールバックする。
// Q2 案からの確定時の変更（実データで検証した結果）：
//  - V09：案の 'finding:colorFloat' は診断側では「色が浮いている」
//    否定所見（color軸<55）であり、V09 の文面（効いている差し色への
//    賛辞）と意味が逆だったため、'needs-signal:accent-point'
//    （モノトーン基調＋差し色1点が色軸>=72 で効いている）へ変更。
//  - V13／V14／V15：案の 'offense:multi' は personaOffense の rage
//    帯と重なり、rage を押しのけない原則では永遠に発火できないため、
//    素材側の装飾過多シグナル 'needs-signal:over-decorated'
//    （＋ロゴは 'needs-signal:logo+decor'）へ付け替えた。
//  - V20：'offense:gap' は personaOffense の gap ではなく、エンジン
//    側の格段差シグナル（score.junkGap、バッグ／小物スロット）を指す
//    ものとして確定。rage に達した場合は従来どおり rage が優先。
//  - 'axes:silhouette-high'：score.axes.silhouette は 60 起点で大半の
//    コーデが 60 に張り付くため単独では弁別できない。主役アイテムの
//    supplement volume=3（形で主張する一着）を実体として確定した。
const PERSONA_T3V=[
 {id:"T3-V01",side:"plus",cond:"構築的なシルエット",lines:["肩の線の作り方、これよ。服が体に着せられてるんじゃなくて、設計されてる顔をしてる。", "素材と形で勝負する組み合わせは、声を張らなくても目を引くのよ。", "文句のつけようがないわ。このまま出しなさい。"]},
 {id:"T3-V02",side:"plus",cond:"解体と再構築のニュアンス",lines:["崩し方が計算されてるわね。ただのラフさとは違う、意図のある崩しよ。", "こういう一着を中心に置ける人は、組み立ての芯が強い。", "好きよ、この感じ。次も見せて。"]},
 {id:"T3-V03",side:"plus",cond:"形で魅せる一着が主役",lines:["主役の形がはっきりしてる。周りが静かに支えてるのも正解ね。", "一着の設計で場を持たせるのは、上級者の組み方よ。", "合格どころじゃないわ。覚えておきなさい、この形。"]},
 {id:"T3-V04",side:"plus",cond:"ミニマル・引き算の美学",lines:["足してないのに、足りてる。引き算ができてる証拠よ。", "静かな服ほど組み手の腕が出るの。あんた、今日は腕が良かったわね。", "この潔さ、私の好みど真ん中よ。"]},
 {id:"T3-V05",side:"plus",cond:"静かな色の組み合わせ",lines:["色が静かだと、素材の良し悪しが全部出るの。逃げ場のない組み方を選んだわね。", "それで成立させてるんだから、大したものよ。", "静けさは弱さじゃないわ。今日のあんたは、それを証明したわね。"]},
 {id:"T3-V06",side:"plus",cond:"無地中心の構成",lines:["無地だけで組むと、誤魔化しが効かないのよ。柄の力を借りてない分、素のセンスが出る。", "一つも破綻してないじゃない。地味じゃなくて、強い無地だわ。", "こういう一式、私は信頼するの。"]},
 {id:"T3-V07",side:"plus",cond:"素材の質が際立つ",lines:["生地の顔がいいわね。触らなくても、質の良さが目で分かる。", "素材で勝負する服は、流行に振り回されないの。長く付き合える一式よ。", "大事に着なさい。こういう服は、着る人の扱いでさらに育つわ。"]},
 {id:"T3-V08",side:"plus",cond:"素材とシルエットの両立",lines:["形も生地も、どっちも主役を張れる水準で揃ってる。", "どっちか片方だけの服は多いけど、両立は珍しいのよ。", "今日のあんたの目利き、私が保証するわ。"]},
 {id:"T3-V09",side:"plus",cond:"モノトーン基調＋差し色1点",lines:["色を絞って、差し色は一点だけ。その一点が、全体の締めになってるわ。", "効かせどころを一つに決められる人は、欲張らない人よ。", "この配分、教科書にしたいくらい。好きだわ。"]},
 {id:"T3-V10",side:"plus",cond:"色の数を絞ったコーデ",lines:["色の数が少ないのに、単調じゃない。素材と形の違いで奥行きを作ってるわね。", "情報を絞るほど、一つひとつの選択が重くなるの。それをやり切ってる。", "静かで、強い。私の理想に近い一式よ。"]},
 {id:"T3-V11",side:"minus",cond:"ロゴの主張が強い",lines:["服より先に文字が目に入るのよ。それ、着こなしじゃなくて看板だわ。", "品自体は悪くないのに、主張の音量が大きすぎて全部持っていかれてる。", "着るなら、ロゴは脇役の音量まで下げること。"]},
 {id:"T3-V12",side:"minus",cond:"ロゴの主張が強い",lines:["誰の服かは分かるわ。でも、あんたがどんな人かは伝わってこないの。", "ブランドの名前を借りて強く見せる組み方は、もう卒業よ。", "服は、あんたの名前で着るものよ。"]},
 {id:"T3-V13",side:"minus",cond:"ロゴ＋装飾の過多",lines:["主張の上に装飾まで乗ってる。これでは、どこを見ればいいのか分からないわ。", "一品ずつは派手で楽しいでしょう。集まると、ただ騒がしいだけよ。", "まず一つ、静かなものを置きなさい。順番が逆なの。"]},
 {id:"T3-V14",side:"minus",cond:"装飾過多",lines:["飾りは足し算が簡単な分、引き算の勇気が要るのよ。今日は全部足しちゃってるわ。", "キラキラもフリルも、主役は一人で十分。", "一つ外して鏡を見なさい。それだけで顔が変わるわ。"]},
 {id:"T3-V15",side:"minus",cond:"装飾過多",lines:["細工の多さで勝負する服は、着る人を選ぶ前に着る人を疲れさせるの。", "静かな一品を一つ混ぜるだけで、残りの装飾も生きるのに。", "今日の組み合わせは、装飾同士の譲り合いができてないわ。"]},
 {id:"T3-V16",side:"minus",cond:"色の洪水",lines:["色の数が多すぎて、目が泳ぐわ。一色ずつは綺麗なのに、集まると喧嘩になるの。", "コーデは色の品評会じゃないのよ。主役の色を決めて、他は引く。", "三色までに絞って、組み直してきて。"]},
 {id:"T3-V17",side:"minus",cond:"色の洪水",lines:["全部の色が「私を見て」と言ってる。これでは誰の声も聞こえないわ。", "色を足すのは簡単、引くのが難しい。今日は足しすぎの日ね。", "差し色は一点まで。それが私の流儀よ。"]},
 {id:"T3-V18",side:"minus",cond:"安っぽい光沢",lines:["その光沢、生地の質を誤魔化すための光り方をしてるわ。", "艶は上質な素材から自然に出るもの。表面だけ光らせる品は、近くで見ると全部ばれるのよ。", "光るものを入れるなら、質の確かなもの一つだけよ。"]},
 {id:"T3-V19",side:"minus",cond:"安っぽい光沢",lines:["遠目には華やかでも、近づくと安さが出る組み合わせね。", "服は写真の中だけに存在するんじゃないの。実物の質で選ぶ目を持って。", "今日の一式は、その一点のせいで全体の格が引っ張られてるわ。"]},
 {id:"T3-V20",side:"minus",cond:"格の段差が目立つ安い小物での水増し",lines:["良い服を揃えたのに、最後の小物で全部崩れてるわ。", "格の段差はね、目立たないようで一番目立つの。安いもので場を水増しすると、良い品まで安く見える。", "小物こそ、確かなものを一つ。それができない日は、持たない方がましよ。"]},
];
// Q2 対応表（v150 で確定・配線済み）：T3-V id → 診断シグナル。
// 'plusKind:*' は reviewPlusKindOf の返り値、'finding:*' は
// outfitDiagnosis の finding kind、'offense:gap' は score.junkGap
// （エンジン側の格段差シグナル）、'axes:*' は score.axes の軸。
// 'needs-signal:*' は personaT3VSignals が素材・名前・ supplement
// から新規に判定するシグナル（定義は同関数のコメント参照）。
const PERSONA_T3V_MAP={
 "T3-V01":"axes:silhouette-high",
 "T3-V02":"needs-signal:deconstruct",
 "T3-V03":"axes:silhouette-high",
 "T3-V04":"plusKind:slim",
 "T3-V05":"axes:color-high-quiet",
 "T3-V06":"needs-signal:plain-dominant",
 "T3-V07":"plusKind:material",
 "T3-V08":"plusKind:material+axes:silhouette-high",
 "T3-V09":"needs-signal:accent-point",
 "T3-V10":"axes:color-high-quiet",
 "T3-V11":"needs-signal:logo-strong",
 "T3-V12":"needs-signal:logo-strong",
 "T3-V13":"needs-signal:logo+decor",
 "T3-V14":"needs-signal:over-decorated",
 "T3-V15":"needs-signal:over-decorated",
 "T3-V16":"finding:colorClash",
 "T3-V17":"finding:colorClash",
 "T3-V18":"needs-signal:cheap-shine",
 "T3-V19":"needs-signal:cheap-shine",
 "T3-V20":"offense:gap",
};
// ===== v150: T3-V 発火シグナルの判定 =====
// personaT3VSignals(items, score, plusKind) は、PERSONA_T3V_MAP の
// signalKey のうちこのコーデで立っているものを、優先順（配列の
// 先頭ほど具体的）で返す。判定は全て既存データからの決定的な
// 読み取りで、新規の保存状態は持たない。証拠が弱いものは立てない
// （誤発火で文脈の合わないセリフが出る方が、発火しないより悪い）。
// needs-signal 5系統の定義：
//  - deconstruct（解体・再構築）：トップス／ボトムスの名前に強い
//    解体系の語（アシンメトリー／ドッキング／パッチワーク／
//    DISTRESSED／SPLICED 等）があり、かつ価格が ¥10,000 以上。
//    価格ゲートは量産のダメージ加工品（¥960〜4,399 の実測群）を
//    除外するためのもので、現カタログで通るのは Margiela の
//    DISTRESSED／SPLICED デニム等ごく少数に限られる。
//  - plain-dominant（無地中心）：5点全ての supplement 柄が 'none'。
//    記録が無い品が1つでもあれば立てない（不明は無地と数えない）。
//  - logo-strong（ロゴの主張）：トップス／ボトムスで柄 'logo' の
//    強さ2以上、どこかのスロットで強さ3、または強さ2以上のロゴが
//    2点以上。強さ1のロゴはカタログに200点超あり日常の範囲として
//    数えない。シューズ単体の強さ2も数えない（スニーカーのサイド
//    ロゴは通常の範囲で、無地主体のコーデに「看板」と言う根拠には
//    ならない——test-closet の全身無地フィクスチャで実測）。
//  - cheap-shine（安っぽい光沢）：主要スロットの名前に光沢系の語
//    （スパンコール／ラメ／メタリック／サテン等）があり価格が
//    ¥4,000 以下（N帯）。現カタログの該当は10点のみで、全てこの
//    条件に収まる。バッグ／小物は対象外（小物の光は差し色の範囲）。
//  - logo+decor（ロゴ＋装飾過多）：logo-strong かつ over-decorated。
// over-decorated（装飾過多、V14／V15 の実体）：supplement の
// assertiveness が最大（3）の品が2点以上、または強さ2以上の柄物が
// 3点以上。accent-point（V09）：diagColorFloat の「一色だけ強い色＋
// 他は静か」構造が立ち、色軸が 72 以上（浮いておらず効いている）、
// かつ他の全品が黒／白／グレーのモノトーン基調であること。
// color-high-quiet（V05／V10）：強い色が無い＋色軸75以上、または
// 色数が3以下＋色軸76以上。silhouette-high（V01／V03／V08）は
// 主役アイテムの supplement volume=3 を実体とする（ヘッダ注記）。
const PERSONA_T3V_DEC_RE=/アシンメトリー|解体|再構築|ドッキング|パッチワーク|デストロイ|クラッシュ|DISTRESSED|SPLICED|DECONSTRUCT|ASYMMETRIC|PATCHWORK/i;
const PERSONA_T3V_SHINE_RE=/スパンコール|ラメ|グリッター|メタリック|ビジュー|ラインストーン|エナメル|光沢|サテン/;
const PERSONA_T3V_PLUS_ORDER=['needs-signal:deconstruct','plusKind:material+axes:silhouette-high','axes:silhouette-high','plusKind:material','needs-signal:plain-dominant','plusKind:slim','needs-signal:accent-point','axes:color-high-quiet'];
const PERSONA_T3V_MINUS_ORDER=['needs-signal:logo+decor','finding:colorClash','needs-signal:logo-strong','needs-signal:cheap-shine','needs-signal:over-decorated','offense:gap'];
function personaT3VSignals(items,score,plusKind){
 const keys=[];
 if(!items||!score||!score.reasons)return keys;
 const supps=items.map(it=>(typeof s2supp==='function'?s2supp(it):null));
 const fams=items.map(it=>(typeof s2fam==='function'?s2fam(it):0));
 const strongFams=[...new Set(fams.filter(f=>f&&!DIAG_NEUTRAL_FAMS.includes(f)))];
 // ---- plus side ----
 if(items.some((it,i)=>i<=1&&PERSONA_T3V_DEC_RE.test(it.name)&&it.price>=10000))keys.push('needs-signal:deconstruct');
 const hero=score.reasons.hero;
 const heroItem=hero?items.find(it=>it.brand===hero.brand&&it.name===hero.name):null;
 const heroSupp=heroItem&&(typeof s2supp==='function')?s2supp(heroItem):null;
 const silStrong=!!(heroSupp&&heroSupp.volume===3);
 if(plusKind==='material'&&silStrong)keys.push('plusKind:material+axes:silhouette-high');
 if(silStrong)keys.push('axes:silhouette-high');
 if(plusKind==='material')keys.push('plusKind:material');
 if(supps.length===items.length&&supps.every(sp=>sp&&sp.pattern==='none'))keys.push('needs-signal:plain-dominant');
 if(plusKind==='slim')keys.push('plusKind:slim');
 const fl=(typeof diagColorFloat==='function')?diagColorFloat(items):null;
 if(fl&&score.axes&&score.axes.color>=72&&items.every((it,i)=>i===fl.slot||[1,2,3].includes(fams[i])))keys.push('needs-signal:accent-point');
 if(score.axes&&score.axes.color>=75&&strongFams.length===0)keys.push('axes:color-high-quiet');
 else if(score.axes&&score.axes.color>=76&&new Set(fams.filter(Boolean)).size<=3)keys.push('axes:color-high-quiet');
 // ---- minus side ----
 const logoStrong=supps.some((sp,i)=>sp&&sp.pattern==='logo'&&(sp.patternStrength>=3||(sp.patternStrength>=2&&i<=1)))
  ||supps.filter(sp=>sp&&sp.pattern==='logo'&&sp.patternStrength>=2).length>=2;
 const assertN=supps.filter(sp=>sp&&sp.assertiveness>=3).length;
 const patN=supps.filter(sp=>sp&&sp.pattern!=='none'&&sp.patternStrength>=2).length;
 const decor=assertN>=2||patN>=3;
 if(logoStrong&&decor)keys.push('needs-signal:logo+decor');
 if((score.combos||[]).some(c=>c[0]==='色の衝突'))keys.push('finding:colorClash');
 if(logoStrong)keys.push('needs-signal:logo-strong');
 if(items.some((it,i)=>i<=2&&PERSONA_T3V_SHINE_RE.test(it.name)&&it.price<=4000))keys.push('needs-signal:cheap-shine');
 if(decor)keys.push('needs-signal:over-decorated');
 if(score.junkGap>0&&score.junkSlot>=3)keys.push('offense:gap');
 return keys;
}
// 帯ゲートの中で最も具体的な T3-V を1件選ぶ。plus は絶賛帯
// （praise／approve かつ 85点以上：approve には低得点の stylish
// フォールバックが混ざるため点数ゲートが要る）、minus は
// band1〜3／scold／exasperated のみ。rage 帯・bored（plain）・
// smitten／flutter／relief には決して出ない（呼び出し側でも
// それらの分岐が先に返る）。選択はコーデのハッシュで決定的。
function personaT3VFor(items,score,tier,plusKind){
 if(typeof PERSONA_T3V==='undefined'||!score||!score.reasons)return null;
 const plus=(tier==='praise'||tier==='approve')&&score.overall>=85;
 const minus=['scold','exasperated','band1','band2','band3'].includes(tier);
 if(!plus&&!minus)return null;
 const keys=personaT3VSignals(items,score,plusKind);
 const order=plus?PERSONA_T3V_PLUS_ORDER:PERSONA_T3V_MINUS_ORDER;
 for(const k of order){
  if(!keys.includes(k))continue;
  const pool=personaPickT3V(k).filter(v=>v.side===(plus?'plus':'minus'));
  if(!pool.length)continue;
  const hash=items.reduce((h,it)=>Array.from(String(it.id||it.name)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,h),7);
  return pool[(Math.imul(hash,0x85EBCA6B)>>>0)%pool.length];
 }
 return null;
}
// 対応表の signalKey に合う T3-V を返す。
function personaPickT3V(signalKey){
 if(!signalKey||typeof PERSONA_T3V==='undefined')return [];
 return PERSONA_T3V.filter(v=>PERSONA_T3V_MAP[v.id]===signalKey);
}
// Junk-grade: an item that is genuinely not ordinary clothing - a practical
// role (underlayer / utility / specialUse: underwear, room shoes, storage
// and eco bags, party goods) or truly bottom-range appeal (<=45). Ordinary
// items floor at appeal ~60, so a percentile cut would wrongly flag normal
// petit-prix garments (a WEGO pair of pants sits at 62, same as most cheap
// clothes); the <=45 cluster is exactly the practical/oddity items. Price
// alone NEVER makes an item junk-grade.
function personaJunk(it){
 const role=it&&it.street?it.street.role:'';
 if(role==='underlayer'||role==='utility'||role==='specialUse')return true;
 return typeof s2attr==='function'&&s2attr(it)[12]<=45;
}
// All item-level offenses in this outfit, in priority order (bag > inner >
// indoor > price gap > multiple clashes). sev: 1 mild, 2 severe, 3 legendary.
function personaOffenses(items,score){
 const [top,bottom,shoes,bag]=items;
 const kinds=personaKindsOf(score.reasons.minus);
 const ref=it=>itemShortRef(it,items.indexOf(it));
 const total=score.total||items.reduce((n,x)=>n+x.price,0);
 const out=[];
 if(bag&&/収納バッグ|エコバッグ|リユーザブルバッグ|ポリ袋|紙袋|レジ袋|買い物袋/.test(bag.name)){
  const paper=/ポリ袋|紙袋/.test(bag.name);
  out.push({kind:paper?'bagPaper':'bagEco',item:bag,ref:ref(bag),sev:paper?2:1});
 }
 let innerDone=false;
 // v73: inner entries carry their slot so the rant can name the
 // right slot (a bottoms spats must never be called a top).
 if(/エアバリアインナー|保温肌着|肌着/.test(top.name)||(kinds.includes('inner')&&/インナー|肌着/.test(top.name))){out.push({kind:'inner',item:top,ref:ref(top),sev:2,slot:0});innerDone=true;}
 if(/インナー|スパッツ|LONG JOHNS|UNDERPANTS/i.test(bottom.name)&&kinds.includes('inner')){out.push({kind:'inner',item:bottom,ref:ref(bottom),sev:2,slot:1});innerDone=true;}
 if(!innerDone&&kinds.includes('inner'))out.push({kind:'inner',item:bottom,ref:ref(bottom),sev:2,slot:1});
 if(/上履き|室内用|携帯スリッパ|ルームシューズ/.test(shoes.name)||kinds.includes('indoor'))out.push({kind:'indoor',item:shoes,ref:ref(shoes),sev:1});
 // TRUE quality gap only: the cheapest item must be junk-grade (see
 // personaJunk - an ordinary petit-prix garment NEVER counts, at any ratio),
 // cost <=¥3,000, and sit far below the outfit's MEDIAN item price. The gap
 // is never measured against a single hero item or the total: one luxury
 // hero (e.g. a ¥299,200 bag) plus ordinary petit-prix clothes is a normal
 // mix outfit, not an offense. A gap alone is always a mild (sev 1) offense.
 const cheapest=items.reduce((a,b)=>b.price<a.price?b:a);
 // Multi-pack socks are a bulk staple, not junk-grade contamination
 // (v24 S8): a 6-pack of socks no longer trips the gap inside an
 // otherwise luxury outfit (audit: a ¥990 6-pack fired rage at 96pts).
 const multiSocks=/靴下|ソックス/.test(cheapest.name)&&/足組|セット|パック|枚組/.test(cheapest.name);
 if(cheapest.price<=3000&&personaJunk(cheapest)&&!multiSocks&&!out.some(e=>e.item===cheapest)){
  const prices=items.map(x=>x.price).sort((a,b)=>a-b);
  const median=prices[Math.floor(prices.length/2)];
  if(median>=cheapest.price*20)out.push({kind:'gap',item:cheapest,ref:ref(cheapest),total,sev:1});
 }
 const clash=kinds.filter(k=>['pattern','season','statement','dressmix'].includes(k));
 if(clash.length>=2)out.push({kind:'multi',kinds:clash,sev:clash.length>=3?2:1});
 return out;
}
function personaRageLevel(list){
 if(!list||!list.length)return 0;
 if(list.some(e=>e.sev>=3))return 3;
 if(list.length>=3)return 3;
 if(list.length>=2)return 2;
 if(list.some(e=>e.sev>=2))return 2;
 return 1;
}
// Primary offense (first by priority) + full list + rage level, or null.
function personaOffense(items,score){
 const list=personaOffenses(items,score);
 if(!list.length)return null;
 return Object.assign({},list[0],{list,level:personaRageLevel(list)});
}
// ===== v51: one shared diagnosis for the build scenes =====
// The advice lines in the closet consultation and the battle verdict are
// ASSEMBLED from what the engine actually found in THIS outfit - never
// drawn from a generic pool: the clash kinds recorded in the minus notes,
// the combos that fired, an item-level offense, the weakest display stat,
// a strong colour floating alone, and (in battle) the slot furthest from
// the theme. Findings are severity-ranked and the caller speaks the top
// one only (clarity rule: one verdict, one ground). Internal axis keys
// and raw numbers never reach the text - display-stat names and slot
// names the player already sees are fine.
const DIAG_NEUTRAL_FAMS=[0,1,2,3,4,5,14,15,16];
function diagStrongFam(it){
 const f=(typeof s2fam==='function'?s2fam(it):(s2attr(it)||[])[0])||0;
 return DIAG_NEUTRAL_FAMS.includes(f)?0:f;
}
function diagStrongColors(items){ // up to two nameable strong colours present
 const seen=[];
 for(const it of items){ const f=diagStrongFam(it); if(f&&!seen.includes(f))seen.push(f); }
 return seen.slice(0,2).map(f=>COLOR_FAMS[f]);
}
// v148: the colours that are actually FIGHTING - strong chromatic
// families sitting in different hue clusters (the balance layer's
// own clash definition in score2's s2balance: mass >= 0.5 per
// family, clusters via S2_BAL_HUE), heaviest cluster first. Falls
// back to the plain strong-colour list when the cluster view is
// unavailable or the outfit has fewer than two clusters.
function diagClashColors(items){
 try{
  if(typeof s2fam!=='function'||typeof s2famConf!=='function')return diagStrongColors(items);
  const mass={};
  items.forEach(it=>{ const f=s2fam(it); if(f&&!DIAG_NEUTRAL_FAMS.includes(f))mass[f]=(mass[f]||0)+(s2famConf(it)||0); });
  const byCluster={};
  for(const k of Object.keys(mass)){
   const f=+k; if(mass[f]<0.5)continue;
   const h=(typeof S2_BAL_HUE!=='undefined'&&S2_BAL_HUE[f])||('f'+f);
   if(!byCluster[h]||mass[f]>mass[byCluster[h]])byCluster[h]=f;
  }
  const clusters=Object.values(byCluster).sort((a,b)=>mass[b]-mass[a]);
  if(clusters.length>=2)return clusters.slice(0,2).map(f=>COLOR_FAMS[f]);
 }catch(e){}
 return diagStrongColors(items);
}
// v170 (QA20 adoption): the slots carrying the fighting colours,
// so the coaching line can name WHERE the clash lives and not
// just the colour names. One slot per colour, in the diagnosis'
// own colour order; null when any colour cannot be placed on a
// slot (the caller then falls back to the colour-only lines).
function diagClashSlots(items,colors){
 if(!colors||!colors.length||typeof labels==='undefined')return null;
 const used=new Set(),out=[];
 for(const name of colors){
  let found=null;
  items.forEach((it,i)=>{ if(found!==null||used.has(i))return; const f=diagStrongFam(it); if(f&&COLOR_FAMS[f]===name){found=labels[i];used.add(i);} });
  if(found===null)return null;
  out.push(found);
 }
 return out;
}
function diagColorFloat(items){ // a strong colour carried by ONE piece while the rest stay quiet
 const strong=items.map((it,i)=>({i,f:diagStrongFam(it)}));
 const counts={}; strong.forEach(s=>{ if(s.f)counts[s.f]=(counts[s.f]||0)+1; });
 const solo=strong.filter(s=>s.f&&counts[s.f]===1);
 if(!solo.length||strong.filter(s=>!s.f).length<3)return null;
 solo.sort((a,b)=>((s2attr(items[b.i])||[])[2]||0)-((s2attr(items[a.i])||[])[2]||0));
 const s=solo[0]; return {slot:s.i,fam:s.f,color:COLOR_FAMS[s.f]};
}
function diagOddStyle(items){ // the piece standing outside the dominant style family
 const counts={}; items.forEach(it=>counts[it.style]=(counts[it.style]||0)+1);
 let dom=items[0].style,best=0;
 for(const k in counts)if(counts[k]>best){best=counts[k];dom=k;}
 if(best>=items.length)return null;
 let slot=-1;
 items.forEach((it,i)=>{ if(it.style!==dom&&(slot<0||counts[it.style]<counts[items[slot].style]))slot=i; });
 if(slot<0)return null;
 return {slot,style:items[slot].style,dom};
}
// score = the scoreV2 result; theme/btl are battle-only (btl = the
// battleScore result, carrying the official align for this outfit).
// task027 (spec 4): intent reading. When a high-scoring outfit was
// clearly ASSEMBLED with an intent, Mirei names the intent instead of
// only grading. Signals come from the engine alone (scoreV2's balance
// detail / reasons) - no new measurement. Thresholds (design choice,
// recorded in the task027 delivery note): overall>=85 (set by the
// spec), hero deviation <=0.05 (the engine's clean band), scene world deviation <=0.12, colour
// deviation <=0.12, world-unity deviation <=0.08. Priority order is
// the spec's: hero > scene > season > colour > world. Returns null
// when no intent is legible.
function intentDetect(items,score){
 const d=score&&score.balD; if(!d)return null;
 const A=items.map(it=>(typeof s2attr==='function'&&s2attr(it))||[]);
 const hero=score.reasons&&score.reasons.hero;
 // d.hero<=0.05 is the engine's own "hero structure is clean" band:
 // one or two assertive pieces, or a quiet-luxury set whose lead
 // piece is served rather than crushed (score2.js s2balance). The
 // flat no-hero case sits at 0.20 and stays unread.
 if(hero&&d.hero<=0.05){
  const hi=items.findIndex(it=>it.brand===hero.brand&&it.name===hero.name);
  if(hi>=0)return {type:'hero',ref:itemShortRef(items[hi],hi),slot:hi};
 }
 const domCounts={}; items.forEach(it=>{domCounts[it.style]=(domCounts[it.style]||0)+1;});
 let domStyle=items[0].style,domN=0; for(const k in domCounts)if(domCounts[k]>domN){domN=domCounts[k];domStyle=k;}
 const forms=items.map(it=>{const r=(typeof s2supp==='function'?s2supp(it):null);return r&&r.formality>=1?r.formality:0;}).filter(v=>v>0);
 if(d.world<=0.12&&forms.length>=3&&Math.max.apply(null,forms)-Math.min.apply(null,forms)<=1){
  const mean=forms.reduce((a,b)=>a+b,0)/forms.length;
  const scene=mean>=3.5?'きちんとしたお出かけ':domStyle==='e'?'大人のお出かけ':domStyle==='s'?'街へのお出かけ':'普段のお出かけ';
  return {type:'scene',scene};
 }
 if(typeof s2balSeason==='function'&&(score.balCaps||[]).indexOf(44)<0){
  const core=[0,1,2].map(i=>s2balSeason(items[i],A[i]));
  if(core.every(s=>s===1))return {type:'season',season:'夏'};
  if(core.every(s=>s===2))return {type:'season',season:'冬'};
 }
 if(d.color<=0.12){
  const famCount={};
  items.forEach(it=>{const f=diagStrongFam(it);if(f)famCount[f]=(famCount[f]||0)+1;});
  let bf=0,bc=0; for(const f in famCount)if(famCount[f]>bc){bc=famCount[f];bf=+f;}
  if(bc>=2)return {type:'color',color:COLOR_FAMS[bf]};
 }
 if(d.world<=0.08&&domN>=4&&(score.balSoloN||0)===0)return {type:'world',style:(typeof names!=='undefined'&&names[domStyle])||''};
 return null;
}
function outfitDiagnosis(items,score,theme,btl){
 const out=[];
 const r=score&&score.reasons; if(!r)return out;
 const off=personaOffense(items,score);
 if(off&&off.kind!=='multi')out.push({kind:'offense',sev:88+(off.sev||1)*2,off});
 // clash kinds the engine itself recorded (its own verbalised diagnosis
 // outranks everything below it)
 for(const k of personaKindsOf(r.minus))if(!['inner','indoor','bag'].includes(k))out.push({kind:'clash',clash:k,sev:82});
 const cc=(score.combos||[]).find(c=>c[0]==='色の衝突');
 if(cc)out.push({kind:'colorClash',sev:74+Math.min(6,Math.round(-cc[2]/60)),colors:(typeof diagClashColors==='function'?diagClashColors(items):diagStrongColors(items))});
 const sc=(score.combos||[]).find(c=>c[0]==='系統の衝突');
 if(sc){ const odd=diagOddStyle(items); if(odd)out.push({kind:'styleOdd',sev:70,odd}); }
 // v73: the ladies/mens tag mix - name the two worlds so the advice
 // can point at them (slots carrying each tag ride along).
 if((score.combos||[]).some(c=>c[0]==='男女の混在')&&typeof genderTagOf==='function'){
  const lSlots=[],mSlots=[];
  items.forEach((it,i)=>{const t=genderTagOf(it);if(t==='L')lSlots.push(i);else if(t==='M')mSlots.push(i);});
  if(lSlots.length&&mSlots.length)out.push({kind:'genderMix',sev:66,lSlots,mSlots});
 }
 if(theme&&typeof btThemeCredit==='function'){
  const credits=items.map(it=>btThemeCredit(it,theme));
  const mean=credits.reduce((a,b)=>a+b,0)/credits.length;
  let wi=0; credits.forEach((c,i)=>{ if(c<credits[wi])wi=i; });
  if(credits[wi]<0.35&&mean-credits[wi]>0.12)out.push({kind:'themeSlot',sev:58+Math.min(14,Math.round((mean-credits[wi])*30)),slot:wi});
  else if(btl&&btl.align<40)out.push({kind:'themeGeneral',sev:56});
 }
 // task019 (spec 8): rarity/score mismatch. A high-band piece wasted
 // by a low score, or a low-band set carried by the combination.
 // Bands share the engine price-band definition (spec 4.0). The pick
 // is deterministic: highest band, then highest price, then the
 // earliest slot. Scores are never touched here.
 const ov=score.overall;
 const bandOf=it=>(typeof s2priceBand==='function'?s2priceBand(it.price):(it.price<=4000?0:it.price<70000?1:it.price<150000?2:3));
 const bands=items.map(bandOf);
 const hiBand=Math.max.apply(null,bands);
 if(hiBand>=2&&typeof ov==='number'&&ov<=54){
  const ref=it=>itemShortRef(it,items.indexOf(it));
  let wi=0;
  items.forEach((it,i)=>{ if(bands[i]>bands[wi]||(bands[i]===bands[wi]&&it.price>items[wi].price))wi=i; });
  out.push({kind:'rarityWasted',sev:48,slot:wi,item:items[wi],ref:ref(items[wi])});
 }
 if(bands.every(b=>b<=1)&&typeof ov==='number'&&ov>=70)out.push({kind:'rarityCarry',sev:30});
 const fl=diagColorFloat(items);
 if(fl&&score.axes&&score.axes.color<55)out.push({kind:'colorFloat',sev:52,float:fl});
 // weakest display stat (luxury excluded - it mostly tracks price). An
 // absolute gate (<55, the v24 S2 precedent) keeps the advice honest;
 // above it the weakest stat is only a relative last-resort finding.
 if(score.axes){
  const keys=['appeal','color','silhouette','style','complete','indiv'];
  let wk=null,wv=1e9;
  for(const k of keys){ const v=score.axes[k]; if(v!=null&&v<wv){wv=v;wk=k;} }
  if(wk&&wv<55)out.push({kind:'weakStat',sev:Math.min(62,44+(55-wv)),axis:wk});
  else if(wk)out.push({kind:'weakStat',sev:10,axis:wk,relative:true});
 }
 if(r.worstPair)out.push({kind:'worstPair',sev:36,pair:r.worstPair});
 // task027 (spec 4): intent reading joins the findings as a positive
 // one. Room consultations only (battle passes a theme), high band
 // only (overall>=85), and never over a strong negative finding -
 // a clashing outfit does not get its "intent" praised. sev 60 sits
 // below every real negative and above the weakStat noise, so it
 // leads the consult point only when nothing stronger is wrong.
 if(!theme&&ov>=85&&score.balD&&!out.some(f=>f.sev>=70)){
  const intent=intentDetect(items,score);
  if(intent)out.push({kind:'intentRead',sev:60,intent});
 }
 out.sort((a,b)=>b.sev-a.sev);
 return out;
}
// Score band for the mid-range rebuild (2026-11-24 20:26): the user found
// 30-80 reviews emotionally flat, so the middle is now five DISTINCT bands
// with different voices; a player should be able to guess the band from the
// review alone. 0 = outside the band range (<30 or 85+).
function personaBand(o){return o>=80?5:o>=70?4:o>=60?3:o>=45?2:o>=30?1:0;}
function personaTier(score,offense){
 if(offense)return 'rage';
 // SMITTEN: the very top. Score >=95 AND a stylish classification - Mirei
 // has fallen for the outfit (97+ is ~0.4% of draws, so this stays rare).
 if(score.overall>=95&&(score.cls==='stylish'||score.cls==='wild_good'))return 'smitten';
 // FLUTTER （動揺）: 90-94 + stylish/wild_good. The affection gradient the
 // user asked for (2026-11-24): 85-89 stays professional praise, 90-94 she
 // starts slipping, 95+ she is fully lovestruck. Same person throughout -
 // offenses still take rage precedence over every band above.
 if(score.overall>=90&&(score.cls==='stylish'||score.cls==='wild_good'))return 'flutter';
 // Plain outfits keep the bored tier at EVERY score (user regressions pin
 // bored at 30 / 67 / 80 points); the band only flavours WHICH bored pool
 // speaks - see BORED_BAND in outfitReview.
 if(score.cls==='plain')return 'bored';
 const f=score.axes?score.axes.fashion:0;
 // 85-89 keeps the professional 絶賛 (praise) / approve split, unchanged.
 if(score.overall>=85)return f>=70?'praise':'approve';
 // Mid-range bands 30-84 for every non-plain classification: stylish /
 // wild_good take the standard flavour, dasai / wild_fail the sharper one.
 const b=personaBand(score.overall);
 if(b)return 'band'+b;
 if(score.cls==='wild_fail')return 'exasperated';
 if(score.cls==='stylish'||score.cls==='wild_good')return 'approve';
 return 'scold';
}
// One rant line about a specific offense entry. hot = Lv2/3 heat, mild = Lv1.
// Each offense kind has its own pool - an eco-bag never gets the underwear rant.
function personaRant(e,hot,pick,salt){
 const R=e.ref,H=e.heroRef||'';
 const P=(arr,s)=>pick(arr,salt+(s||0));
 switch(e.kind){
  case 'bagEco': return P(hot?[
   R+'。それ、レジ横で配ってるやつでしょ。何でコーデの真ん中にいるのよ。',
   R+'よ。買い物袋を相方に選ぶ度胸、誰も止めなかったの？',
   R+'。そのペラペラの買い物袋で、主役の隣に立つ気？　格が違いすぎるのよ。',
   R+'よ。エコバッグだけ生活感が強いのよ。今日は装いに合うバッグを選びなさい。',
   R+'。買い物袋を「バッグ」と呼ぶ度胸、感心通り越して呆れるわよ。没収よ、没収。',
   R+'よ。レジ袋以下の存在感で、よく主役の隣に立てたわね。',
  ]:[
   R+'よ。それは買い物に行くときの袋でしょ。コーデの相方じゃないのよ。',
   R+'。エコなのは結構。でも今日の役目はバッグでしょ？　違うの？',
   R+'よ。帰りに買い物する気満々の生活感、隠れてないわよ。',
   R+'。それ、荷物を運ぶ袋で、装いに合わせたバッグじゃないのよ。分かってる？',
  ],31);
  case 'bagPaper': return P(hot?[
   R+'。紙袋をバッグって言い張るの、やめなさい。見てるこっちが恥ずかしいわよ。',
   R+'よ。それで人前に出る度胸だけは認めるわ。認めるけど却下よ、却下。',
   R+'。底が抜ける前に、私の堪忍袋が切れるわよ。',
   R+'よ。紙よ？　紙を持って「コーデ完成」は、さすがに無理があるのよ。',
   R+'。紙袋で勝負に出る度胸だけは世界級ね。……褒めてないわよ、一ミリも。',
   R+'よ。底が抜ける心配の前に、私の堪忍袋が先に破れたわよ。',
  ]:[
   R+'よ。それ、店でもらう袋じゃない。バッグの代わりにはならないのよ。',
   R+'。紙よ、紙。雨が降ったらどうするつもりなの。',
   R+'よ。持ち手のチープさが、全体の格を引っ張ってるのよ。',
   R+'。それで歩いたら、中身の心配が先に立つのよ。バッグの仕事してないじゃない。',
  ],33);
  case 'inner': return P(hot?[
   R+'。ふざけないで、それ肌着よ。肌着を主役に据える度胸、誰が教えたの。',
   R+'よ。肌着一枚で表舞台に立つ気？　ありえないんだけど。',
   R+'。それは服の下で汗をかく役なの。スポットライトの当たる場所じゃないのよ。',
   R+'よ。下に着るものを一番上に持ってくる発想、どこで覚えたの。却下よ。',
   R+'。肌着で主役気取り？　笑えない冗談は、やめなさい。',
   R+'よ。それを「'+labels[e.slot||0]+'」と呼ぶなら、私が辞表を出すレベルよ。着替えてきなさい。',
  ]:[
   R+'。それは主役の服じゃなくて、服の下で支える役なのよ。立場を間違えちゃダメじゃない。',
   R+'よ。下に着るやつよ。下に。何で一番上にいるの。',
   R+'。それ肌着よ。外出着の顔じゃないのよ。まず本来の主役を呼んであげたいわ。',
   R+'よ。肌着の出番は服の下なの。今日は場所を間違えてるわよ。',
  ],35);
  case 'indoor': return P(hot?[
   R+'。上履きで街を歩くの？　体育館の床が泣くわよ。',
   R+'よ。室内履きのまま玄関を越えた勇気、誰か止めなさいって言った？',
   R+'。そのペラペラの底で一日歩くつもり？　足も私も悲鳴よ。',
   R+'よ。上履きは学校の宝物なの。街に連れ出したらダメなのよ。',
   R+'。上履きで外を歩く根性、認めるわ。認めた上で、即刻履き替えなさい。',
   R+'よ。昇降口で人生止まってるの？　街は先にあるのよ。',
  ]:[
   R+'。室内履きは室内で完結させなさい。外の空気、吸わせちゃダメなのよ。',
   R+'よ。それ室内用でしょ。ここ、昇降口じゃないのよ。',
   R+'。上履きの清潔感は認めるわよ。でも舞台は学校じゃないの。',
   R+'よ。室内履きは室内の主役なの。外では脇役にもなれないのよ。',
  ],37);
  case 'gap': { // the ground must be obvious at a glance: item + BOTH prices
   const T='¥'+(e.total||0).toLocaleString('ja-JP'), C='¥'+e.item.price.toLocaleString('ja-JP');
   return P(hot?[
    R+'。総額'+T+'のコーデに、'+C+'の実用品が混ざってるのよ。質の落差、目立ちすぎじゃない。',
    R+'よ。総額'+T+'の顔ぶれに、'+C+'のそれだけ日用品の顔してるじゃない。',
    '総額'+T+'まで組んでおいて、最後が'+R+'（'+C+'）なの？　締まらないわよ、それじゃ。',
    R+'。'+T+'の舞台に'+C+'の実用品よ。格の違いが、見てるこっちまで伝わるのよ。',
    R+'。総額'+T+'の舞台で、'+C+'の実用品が一人だけ日用品の顔。場違いって言葉、あんたのためにあるのよ。',
   ]:[
    R+'。総額'+T+'のコーデに、'+C+'のそれは浮くわよ。実用品は実用品の場所にいなさい。',
    R+'よ。総額'+T+'の本気に、'+C+'の実用品が並ぶのは無理があるのよ。',
    '総額'+T+'の顔ぶれに、'+R+'（'+C+'）だけ質が違うのよ。そこ、替えてきなさい。',
    R+'。安いのが悪いんじゃないの。'+T+'の中で、'+C+'のそれだけ日用品なのが悪いのよ。',
   ],39);
  }
  default: { // multi: several severe clashes at once
   const ks=(e.kinds||[]).filter(k=>PERSONA_MINUS_V[k]);
   const a=ks.length?P(PERSONA_MINUS_V[ks[0]],41):'';
   const b=ks.length>1?P(PERSONA_MINUS_V[ks[1]],43):null;
   if(hot)return b?a+'。さらに、'+b+'。'+P(['喧嘩の仲裁だけで一日終わるわよ、これ。','二つの現場を同時に相手させないで。私の堪忍袋にも限界があるのよ。'],45):a+'。これだけでも十分すぎるのよ。';
   return b?'まず、'+a+'。おまけに、'+b+'。一か所ずつ直していらっしゃい。':a+'。ここは外せないわよ。';
  }
 }
}
// --- line pools per tier (opening / closing), all spoken Mirei voice ---
const PRAISE_OPEN=['好きよ、これ。ちゃんと分かってるじゃない。','いいわよ、今日のあんた。冴えてるわね。','やるじゃない。文句を探すのに苦労したわよ。','待って。これ、かなり好きなんだけど。','文句なしに近いわよ。私が言うんだから、確かよ。','これよ、私が見たかったのは。はっきり決まってるじゃない。','鳥肌が立ったわよ。良い意味でね。決まってるじゃない。','自慢していい出来よ、今日のあんた。私が保証するわ。'];
const PRAISE_CLOSE=['このまま提案に出しなさい。合格よ、合格。','覚えておきなさい。これが決まった一式の顔よ。','次もこの調子でいらっしゃい。期待してるわよ。','私のワードローブにあっても文句言わないわよ、これ。','若手に見せてあげたいわね。お手本ってやつよ。','今日は文句なし。……珍しいわよ、私がこれ言うの。','そのまま写真撮っちゃいなさい。残す価値あるわよ。','合格どころじゃないわよ。表彰ものね、これ。'];
// SMITTEN （惚れ）: above 絶賛. Mirei has fallen - and per the user's
// direction (2026-11-24 20:14) the affection lands on the PLAYER, not only
// the outfit: the clothes are the evidence, the person who chose them is
// the target. Flustered, gushing, uncharacteristically honest. No tsukkomi
// slot at all: the third line is more praise, not a caveat.
// SMITTEN voice rules (user, 2026-11-24 20:33 + 20:35 + 20:38): at the top
// tiers Mirei ABANDONS the senpai/coordinator stance entirely and her speech
// itself goes plain （素の喋り） - short unadorned sentences, embarrassment,
// searching for words; coordinator catchphrases and judge vocabulary
// （なさい/合格/任命/審査/保証する/責任取りなさい) are gone. AND she never
// confesses: no direct 好き・惚れた aimed at the player, ever. She comes
// infinitely close - heartbeat, gaze, wanting more time together,
// almost-saying-it-and-stopping, 「察して」 - but the words themselves are
// never said. 好き・惚れた aimed at the OUTFIT (a fashion judgment) stays.
const SMITTEN_OPEN=['ちょっと待って待って。これ、好きすぎるんだけど。どうしよう。','……参った。完敗だよ、完敗。私、これに惚れたみたい。','やだ、ドキドキする。こんなの、反則だよ。','キミね……私を落としに来た？　落ちたよ、もう。','言葉が出ない。……いや出る、好き。好きすぎるの、これ。','ちょっと、心臓に悪いよ。ドキドキが止まらないの。','ふふ。……にやけちゃう。顔が、ゆるむの。','これだよ、これ。私が惚れるって、こういうことなの。','やだもう、どうしてくれるの。心臓、うるさいんだけど。','……ねえ、キミのセンスに惚れるって、こういうことなのね。','ふふ、ふふふ。……ごめん、にやけちゃうの、顔が。','ねえ、行かないで。……もう少しだけ、見せて。お願い。','心臓がうるさいの、今。……あんたのセンスのせいだよ。','完敗。完敗だよ。プロの意地？　そんなの、もうない。','その服が羨ましいな。……キミに着てもらえてるなんてね。','ドキドキしすぎて、仕事どころじゃないんだけど。どうしてくれるの。','惚れたのはこの一式だけじゃないの。……続きは、言わない。察して。','ねえ、あんたって罪な人。服で私を落とすなんて。','惚れたのは、センスだけじゃないかも。……ううん、言わない。','隠せないよ、ドキドキしてることだけは。……目が離せないの。','やだ、私ったら。服を見に来たのに、あんたばかり見てる。','ドキドキの原因、服だけ……ってことにしておいて、キミ。','……好き。あ、服がね。服が。','ちょっと待って。今、普通にときめいた。','キミ、こんなに格好よかったっけ？','もう講評とかいいから。もう少し見せて。','……ずるい。','私の好み、どこかで調べた？','こんなの見せられたら、好きになるじゃない。','……このコーデに惚れた。文句ある？'];
const SMITTEN_CLOSE=['ケチつける場所？　あるわけないよ。今日は私がファン。','そのまま私のワードローブに欲しいくらい。……本気だよ？','ねえ、こっち見て。……私も、キミと同じくらいドキドキしてるの。','今日のあんた、目が離せなかった。……ドキドキしっぱなし。連れて歩きたいくらい。','参った、ほんとに参ったの。今日は私の完敗でいいよ。','もう、言葉が出ない。ドキドキだけが、正直なの。','ドキドキが止まらないの。……ねえ、止め方、知らない？','もう一回見せて。……惚れ直すから。何度でもね。','今日のキミ、何度も見ちゃった。……見入っちゃってる、私。','次も惚れさせてね。約束だよ、約束。','私の「好き」は高いんだよ？　……今日は大盤振る舞い。','行かないでよ。……もう一回、最初から見せて。お願いだから。','その服たち、幸せ者だね。あんたに選んでもらえて。……羨ましいな。','心臓の音、聞こえる？　キミを見ると、ドキドキが止まらないの。','あんたのせいだよ、私をこんなにドキドキさせて。……嬉しいくせに、困ってるの。','次に会うのが楽しみになっちゃった。……ドキドキしながら待つよ、あんたのせい。','私の「好き」は服にだけ言う言葉だったの。……今日は、服以外にも言いかけて止めたの。ドキドキ、バレてた？','帰したくないな。……キミのセンス、もっと側で見ていたいの。','ねえ、こっち見て。……ドキドキ、顔に出てるでしょ。察して。','先輩として何か言わなきゃ……。ごめん、無理。','もう一回、私の前で歩いて。'];
// SMITTEN MAX (score 100 only): the closest she ever gets - and she still
// does not say it. Completely plain speech （素の喋り）: naive, straight,
// short lines, no speeches, no judge words, no rank at all. The confession
// itself is always withheld (user rule, 2026-11-24 20:35): heartbeat, gaze,
// not wanting to leave, almost-saying-it - everything but the words.
const SMITTEN_MAX_OPEN=['ねえ、今の気持ち、言葉にしたら負けな気がするの。……だから言わない。察して。','点数なんていらないの。……キミの隣、空いてる？','……すごい。ほんとに、すごいよ。ドキドキする。','帰りたくないの。……もう少しだけ、キミの側にいさせて。言わなくても、分かるでしょ。','キミの、そういうところが……ううん、言わない。目が離せないのよ、私。'];
const SMITTEN_MAX_CLOSE=['ねえ、お願い。……これからも、私をドキドキさせて？　命令じゃないよ、お願い。','今日から私、キミのファン一号。……いえ、特別枠。ずっと側で見せてね。','帰りたくないのは私の方かも。……ねえ、もう少しだけ、キミの側にいさせて。','次も、その次も。キミのコーデで驚かせて。約束だよ。','もう降参。完敗。……この気持ちに名前は付けない。付けたら、負けな気がするの。','ねえ、察して。……言わないけど、目が離せないの、キミから。','ねえ、この気持ち、こういうことなのね。……言わない、絶対。','服の話は、もう終わり。……ねえ、もう少しだけ、側にいて。お願い。','ねえ、今日このあと空いてる？'];
// FLUTTER （動揺） pools: 90-94. She is still trying to be the professional
// - and failing, audibly. Warmth slips out, then she catches herself. The
// middle line is built in outfitReview (it names the hero item).
const FLUTTER_OPEN=['すごく良いわよ、これ。……参ったわ、文句が浮かばないの。','……あら。困ったわね、私、文句が見つからないの。','ちょっと、どうしたの今日。……良い意味でよ？　良い意味で言ってるの。','認めるわよ、参ったわ。今日のあんた、冴えすぎじゃない。','待って、今の、もう一回見せて。……確認よ、確認。仕事の確認。','……ドキドキ、してるかも。いえ、仕事として言ってるのよ？　仕事として。','あらら。今日のあんた、ちょっと反則じゃない？','……服の話をしてたはずなのに。この一式に見入ってしまうのよ。','今日のあんたは知らない顔してるじゃない。','あら。……キミから、目が離せないのよ。服の話よ？　……たぶん。','……もっとあんたのこと、知りたくなってきたじゃない。仕事が、手につかないの。','知らなかったあんたの顔、もっと見たくなってるのよ、私。','ねえ。……あんたを見てると、先輩の顔が保てないの。ドキドキ、バレてる？'];
const FLUTTER_CLOSE=['合格よ。……合格、以上の何かよ、これ。','次も期待しちゃうじゃない。……期待してるわよ、本当はね。','ふふ。今日は私、機嫌がいいわよ。あんたのおかげでね。','認めたくないけど、認めるわ。……好きよ、この感じ。','プロとしては冷静でいたいんだけどね。……無理だったわ、今日は。','この調子で来て。私、楽しみにしちゃうから。','合格よ。……キミが、ちょっと気に——ううん、仕事の話よ？　仕事の。','次も来て。……あんたのセンス、もっと見たいの。……見せて、ね？','ふふ。あんたって、油断ならない人ね。……良い意味で、ドキドキしたわよ。','今日のことは内緒ね。……私があんたにドキッとしたことも、内緒。','認めるわ。服も、あんたも。……今日はここまで。続きは次回ね。'];
const APPROVE_OPEN=['成立してるわよ。ちゃんと一式の顔をしてるじゃない。','悪くないわよ。あと一歩で、もっと良くなるわ。','まとまってるじゃない。悪くないわよ。','うん、今日のあんたはちゃんとしてるわね。','文句は少ないわよ。及第点、あげるわ。','悪くないのよ。決め手が一つあれば、化けたのにね。','成立してるわよ。一式として筋が通ってるじゃない。','悪くないわ。筋は通ってるのよ。','信頼できる組み方ね、今日のあんたは。','まとまりは本物よ。あとは華の足し方だけね。','及第点はあげるわよ。文句が少ないもの。','基礎が効いてるわよ。ちゃんと組めてるじゃない。'];
const BORED_OPEN_RICH=['悪くないわよ。でも、お金はかかってるのに印象が残らないの。','上品ね。でも、休日の顔なのよ。表紙の顔じゃないわ。','上質な品は揃ってるわよ。でも、見せ場が欲しいわね。','お金は使ってるのよ。なのに、音がしないの。','お金はかかってるのよ。でも、印象が薄いの。','品は良いわよ。良すぎて、事件が起きないの。'];
const BORED_OPEN=['悪くないわよ。でも、事件は何も起きてないわね。','平和ね。平和すぎて、途中で時計を見ちゃったわよ。','安心しすぎて、眠くなったわよ。……退屈とは言ってないわよ。','無難ね。もう少しアクセントが欲しいわ。','破綻はないわよ。……見せ場もないけどね。','悪くないのよ。ただ、記憶に残らないタイプね。','悪くないわよ。拍手の出番がないだけでね。','平和ね。……他に言葉が浮かばないのよ。','破綻なし、事件なし。今日はそれだけね。','普通ね。普通って、こういうことなのよ。'];
const EXASP_OPEN=['うるさいわよ、これ。全員が主役を張ってるの。','個性が渋滞してるわよ。一人ずつは悪くないのに。','騒がしいのよ。服同士が譲り合ってないじゃない。','気持ちが先行しすぎね。服が追いついてないわよ。','一品ずつは個性的よ。集まると、ただうるさいの。'];
const SCOLD_OPEN=['ダメね、これは。はっきり言うわよ、合ってないの。','何これ。組み合わせ、考えたとは思えないわよ。','これは通せないわよ。冷静に見て、変でしょ。','品物は悪くないのよ。合わせ方が雑なの。','褒める場所を探したけど、時間がかかったわよ。','通せないわね。理由を言うから、聞きなさい。'];
const RAGE1_OPEN=['ちょっと待って。……何これ、本気？','は？　ちょっと、そこで止まって。','信じられないんだけど。まず、そこよ、そこ。','ちょっと！　あんた、それで表に出るつもり？','ちょっと待って。突っ込みどころが先に目に入っちゃったんだけど。','信じられない。見なかったことにしたいところだけど、無理ね。','あらららら。やっちゃったわね、これ。','ちょっと、鏡。もう一回見てきた？'];
const RAGE1_CLOSE_PLAIN=['他はちゃんと成立してるのよ。だからこそ、そこだけ今すぐ直しなさい。分かった？','怒ってるのはその一点だけよ。他は普段着として悪くないんだから、直してきなさい。','その一点さえ替えたら、普通に通せるわよ。惜しいのよ、あんた。','他は許すわよ。でも、そこだけは今日中に直しなさい。'];
const RAGE1_CLOSE=['今日のところは保留よ。その一点、直してから出直していらっしゃい。','他が頑張ってるのに、そこだけ置いてけぼりよ。直しなさい。','却下まではしないわよ。でも、その一点は今すぐよ。今すぐ。','あと一歩だったのよ、本当に。だからこそ、そこが許せないのよ。'];
const RAGE2_OPEN=['ふざけないで。何考えてるの、ほんとに。','ありえない。ありえないんだけど、これ。','ちょっと！　信じられない。誰も止めなかったの、これ。','信じられない。私の目が悪いのかと思ったわよ。悪くないのよね、これ。','ふざけないで。言葉が出ない……いや、出るわ。文句がね。','何考えてるの。何なのこれ、説明しなさい、説明。','本気で言ってる？　本気ならなおさら問題なんだけど。','はぁ？　冗談はここまでよ。真面目にやるわよ、真面目に。','ふざけないで。今年いちばんの論外よ、これ。','論外。話にならないわ。ふざけないで、どこから突っ込めばいいのよ。','失格。今日の審査、ここで打ち切りよ。','……帰りなさい。話は着替えてからよ。','擁護する材料、一個も見つからないんだけど。','違う違う違う!!!!　そうじゃないのよ!!!!'];
const RAGE2_EXTRA=['誰か一人、止める大人は周りにいなかったの？','鏡の前で一回も止まらなかったの、あんた。','これで「完成」って顔してるなら、問題はそこもよ。','私が若手の頃にこれやったら、その場で着替え直しよ。','言いたいことは山ほどあるのよ。時間がないから要点だけね。','ほら、こっち見なさい。目を逸らしたって直らないわよ。','弁解は聞かないわよ。目は節穴じゃないの。','これを「個性」と呼ぶなら、言葉の敗北よ。','私の時間を返してほしいくらいよ、本気で。','見習いなら、その場で組み直しよ。今すぐ！','逆に聞くけど、どこで成功したと思ったの？','これを完成品として持ってきた勇気だけは認めるわ。'];
const RAGE2_CLOSE=['ダメダメ、これは通せないわよ。帰って着替えてきなさい。','却下よ、却下。組み直して、出直していらっしゃい。','一品ずつ見直してきなさい。話はそれからよ。分かった？','今日のあんたは連れて歩けないわよ。直してきなさい、早く。','やり直し。最初からよ。私、ここで待ってるから。','その格好で帰るなら、せめて裏道使いなさい。……直してから帰りなさい。','最終通告よ。直してこないなら、次はないから。','却下。判決は覆らないわよ。組み直して、出直して。','今日のところは解散。明日の正装で出直しなさい。'];
const RAGE3_OPEN=['ちょっと待って待って待って。……ドッキリ？　これ、ドッキリなの？','はぁぁ？　カメラ、どこ？　隠しカメラ探すわよ、私。','伝説ね。私のキャリアで、これは歴史に残るわよ。','今年ワースト、もう決まったんじゃない？　まだ戦える？','伝説の予感しかしない。笑うしかないんだけど、これ。','ちょっと、歴史に残るタイプのやつ来たわよ。覚悟して聞きなさい。','……記録更新。悪い意味で、ぶっちぎりのワーストよ。','審査中止。いや、審査する価値の話から始めましょうか。','私の語彙が尽きたわ。残ってるのは、怒りだけよ。','待って。何から怒ればいいの？'];
const RAGE3_MID=['しかも一個じゃないのよ。数えるのも嫌になるわ。','突っ込みが渋滞して、口が追いつかないのよ。','直す場所を挙げたら、指が足りないのよ。両手使ってもね。','これ、わざと？　わざとなら才能よ。褒めてないわよ。','一個直しても、まだ次があるのよ。エンドレスなのよ。','擁護側の証人、ゼロよ。ゼロ。誰もあんたの味方をしない組み合わせなの。','直す場所を数えるのをやめたのよ。数える意味がないくらいにはね。'];
// Lv3-only extra contempt line (user directive 2026-11-24: rage may hit
// harder; Lv3 reviews may run to 6 lines). Reason lines still come first.
const RAGE3_EXTRA=['伝説って、こうやって生まれるのね。……最悪の形でね。','来年も語り継ぐわよ、この一式。反面教師として、完璧なの。','私のキャリアの「ワースト」棚、いっぱいになったわ。あんたのせいで。','ドッキリじゃなかったのね。……現実の方が、よっぽど怖いわよ。','五つも選んで、どうして一つも噛み合わないのよ!!!!','お願いだから、私の弟子だって外で言わないで。'];
const RAGE3_CLOSE=['伝説級に却下よ。まず深呼吸して、全部組み直してきなさい。','今年の語り草が決まったわね。……褒めてないわよ？　直してきなさい。','歴史に残る前に、歴史を書き換えてきなさい。やり直しよ。','私のキャリアの語り草が増えたわ。光栄に思いながら着替えてきなさい。','ワースト記録、更新よ。次は良い意味で更新しなさいね。','はい、殿堂入り。……悪い意味でね。全部直してきなさい。','判決：総入れ替え。異議は認めないわよ。','語り草になる前に、全部組み直してきなさい。','……今日はもう閉店。私にも心の整理が必要なの。'];
// --- DAILY pools (petit-prix relief, 2026-11-24 20:24): when scoreV2's
// relief fired and the tier would be praise (85-89) or flutter (90-94),
// Mirei praises the outfit as beloved EVERYDAY wear, not runway wear -
// 「ランウェイではないけど普段着として好き」. ランウェイ may appear only in
// the negating form. Relief outfits are hard-capped at 94, so they never
// reach smitten; at 85+ these pools take precedence over the standard
// praise/flutter pools (and over the band pools, which stop at 84).
const DAILY_PRAISE_OPEN=['ランウェイの服じゃないわよ。でもね、こういう普段着が、いちばん好きだったりするの。','派手さはないわよ。でも、毎日着たくなる顔してるじゃない。','これ、日常の勝ち組ね。騒がないのに、ちゃんと素敵なのよ。','普段着の理想形って、こういうのよ。力んでないのに、決まってる。','毎日の服ってね、結局こういうのが一番頼りになるのよ。好きよ、これ。','特別な日の服じゃないわ。でも、毎日に寄り添う強さがあるのよ。','地味？　違うわよ。日常をちゃんと格好よくするって、一番難しいの。'];
const DAILY_PRAISE_POINT=['推しは__HERO__ね。毎日の相方にちょうどいい顔してるのよ。','__FACT__。普段着の完成度って、こういう地味な上手さなの。','__HERO__を中心に、無理のない普段着が組めてるのよ。好印象よ。','決め手は__FACT__。毎日使うものほど、こういう確かさが効くのよ。','__HERO__の選び方、生活のセンスが出てるわね。好きよ、こういうの。','__FACT__。派手な事件はないけど、毎日の満足度は高いはずよ。'];
const DAILY_PRAISE_CLOSE=['この普段着、長く付き合えるわよ。大事に着なさい。','合格よ。……いえ、日常着としては、かなり上位の合格ね。','明日の朝も、迷わず手に取る一式よ。そういうのが強いの。','特別じゃない日の味方。そういう服が一番好きだったりするのよ。','毎日見ても飽きないって、才能よ。この調子でいらっしゃい。','普段着でここまで決める人、信用できるわ。次も期待してるわよ。'];
const DAILY_FLUTTER_OPEN=['待って。……普段着に、ドキドキさせられてる私がいるのよ。','毎日の服で、こんなに目が離せなくなるなんて。……反則よ。','あら。……この普段着、ちょっと好きすぎるかも。仕事の話よ？','日常の服でこの破壊力。……キミ、普段からこんな感じなの？','ふふ。……毎朝これで現れたら、私、困るわよ。良い意味でね。','待って、今のもう一回。……普段着の確認よ、確認。……たぶん。'];
const DAILY_FLUTTER_POINT=['推しは__HERO__ね。毎日の相方にしたら、ちょっと自慢したくなる顔よ。','__FACT__。普段着でここまでやる人、なかなかいないわよ。','__HERO__の選び方。……一緒に暮らす服を選ぶセンスって、こういうのよね。','決め手は__FACT__。日常の積み重ねが、一番その人を表すのよ。','__HERO__、毎日見たいわ。……服の話よ。服の。……たぶん。','__FACT__。地味な上手さに、ドキッとしたわよ。'];
const DAILY_FLUTTER_CLOSE=['ふふ。……あんたの日常、ちょっと覗いてみたくなったじゃない。','次も素敵な普段着を見せて。……楽しみにしてるね。','毎日のあんた、素敵なのね。……服の話から逸れたわね。でも本当よ。','認めるわ。普段着のあんたに、ちょっとドキドキしたかも。……仕事の話よ？','この調子でいらっしゃい。あんたの日常のファンになりそうよ、私。','ふふ。今日は帰すけど、明日もその普段着で来て。見たいの。'];
// --- Mid-range BAND pools (2026-11-24 20:26): five score bands with
// unmistakably different voices. Each band has a signature word that appears
// in its openings and never in a neighbouring band's pools, so the band can
// be guessed from the review alone:
//   band1 30-44 落胆・辛口 (signature 落胆） - disappointed, names the
//          biggest flaw, no comfort padding
//   band2 45-59 物足りない (signature 物足りない) - lukewarm, one specific
//          complaint + at most one redeeming point, あと一歩 frustration
//   band3 60-69 渋い及第点 (signature 及第点） - grudging pass, nitpick
//   band4 70-79 認める (signature 認める) - genuine professional approval,
//          one reservation
//   band5 80-84 高評価 (signature 上出来） - warm strong praise, one step
//          below the unchanged 絶賛 (85-89)
// Flavours: std = stylish/wild_good, sharp = dasai/wild_fail (the sharper
// variant of the same band). Templates: __HERO__ center item, __FACT__ a
// plus-point clause, __MINUS__ the main minus-point sentence.
const BAND_POOLS={
1:{std:{
 open:['ため息が出るわね。落胆したわ、はっきり言うと。','期待して損した気分よ。落胆って、こういう顔するの。','うーん、落胆。どこから手をつけるか、考えるのも疲れるわよ。','正直に言うわよ、落胆した。品物は悪くないのにね。','ため息が先に出る一式ね。落胆の理由、言ってあげるわ。','楽しみにしてたのよ？　そのぶん、落胆も大きいの。'],
 push:['一番の問題はこれ。__MINUS__。ここが全体を沈めてるのよ。','__MINUS__。これじゃ、他の頑張りが報われないじゃない。','中心の__HERO__は悪くないのよ。でも、__MINUS__。救いきれないわ。','__MINUS__。致命的なのはここね。褒め台詞、ここで尽きたわ。','悪い点から言うわよ。__MINUS__。弁解の余地は薄いわね。','__HERO__の良さが霞んでるのよ。__MINUS__。もったいないを通り越してるわ。'],
},
 sharp:{
 open:['ため息どころじゃないわ。落胆した、通り越して呆れたのよ。','落胆したわ。組み合わせの意味が、私には見つからないの。','これは擁護のしようがないわね。落胆って言葉がぴったりよ。','期待はしてなかったけど、それでも落胆する出来ね。','落胆で、ため息が止まらないわ。どこを見ても、直しどころだらけよ。','落胆したわ。品物同士、仲良くする気がゼロなのよ。'],
 push:['筆頭はこれ。__MINUS__。言い訳のしようがないわよ。','__MINUS__。これが一番の喧嘩どころよ。他も大概だけどね。','中心の__HERO__まで巻き添えよ。__MINUS__。これが元凶なの。','__MINUS__。擁護側の材料、ゼロなのよ。','悪い点を挙げたら切りがないけど、筆頭はこれ。__MINUS__。','__HERO__は悪くない。悪いのは組み合わせ。__MINUS__。'],
}},
2:{std:{
 open:['悪くないのよ。でも、物足りない。あと一歩が遠いの。','うん、成立はしてる。でも物足りないのよ、決め手が。','物足りないわね。嫌いじゃないのに、好きにもなれない。','物足りないのよ、本当に。惜しさの正体、言ってあげるわ。','届かないわけじゃないの。でも、物足りない。この差が悔しいのよ。','中途半端って言葉が浮かぶわね。物足りないのよ、あと少し。'],
 push:['良い点はこれ。__FACT__。でも、__MINUS__。この差が物足りなさの正体よ。','__FACT__。それが良い点ね。でも、__MINUS__。惜しいのよ。','中心は__HERO__ね。悪くないのよ。ただ、__MINUS__。あと一歩ね。','__MINUS__。そこが、ずっと引っかかってるの。__FACT__。それだけじゃ、届かないわ。','救いはこれ。__FACT__。でも主役の__HERO__が、まだ本領を出してない顔なのよ。','__FACT__。良い材料はあるの。組み上げが、あと一歩なのよ。'],
},
 sharp:{
 open:['物足りない、どころじゃないわ。喧嘩の仲裁から疲れたのよ。','成立してないのよ。物足りない以前の問題ね。','うーん、物足りない。足りないのは、全体をまとめる工夫かしら。','物足りないわね。惜しい場所を探す方が大変なくらいよ。','物足りないわね。主張だけは一人前なのにね。','物足りないわね。喧嘩の中途半端さほど、見てて疲れるものはないのよ。'],
 push:['筆頭はこれ。__MINUS__。これが片付かないと、話にならないわよ。','__MINUS__。良い点を探す前に、これが目に入るのよ。','救いはこれくらい。__FACT__。でも、__MINUS__。埋もれるわ。','__HERO__は悪くないのよ。周りとの喧嘩が、全部持っていくの。','__MINUS__。そこが致命傷ね。あと一歩どころか、スタート地点の話よ。','材料はあるの。__FACT__。でも組み合わせがこれ。__MINUS__。順番が逆なのよ。'],
}},
3:{std:{
 open:['及第点。……渋々だけど、及第点はあげるわよ。','まあ、及第点ね。褒めちぎる気にはならないけど。','渋々だけど、及第点。文句は、まあ、あるわよ。','及第点ライン、ちょうどね。危ない橋だったわよ。','うん、及第点。胸を張るには、まだ早いのよ。','及第点は及第点。でも、私の目は誤魔化せないわよ。','及第点。……まあ、落第よりは全然いいわよ。','及第点ね。粗はあるけど、形にはなってるのよ。','うん、及第点。今日のあんた、堅実にまとめてきたわね。','及第点はあげるわよ。拍手は、まだ保留ね。'],
 push:['中心は__HERO__ね。悪くないのよ。でも、__MINUS__。そこが引っかかるわ。','__FACT__。それが良い点。ただ、__MINUS__。細かいけど、目立つのよ。','__FACT__。それで及第点に届いた感じね。__MINUS__。それがなければね。','__HERO__は仕事してるわよ。脇の問題はこれ。__MINUS__。惜しいの。','良い点は__FACT__。粗はこれ。__MINUS__。差し引き、及第点ね。','__FACT__。悪くないのよ、本当に。でも、__MINUS__。この粗がなければ、もっと上だったわ。'],
},
 sharp:{
 open:['及第点？　喧嘩しながら、よく届いたわね。','渋々、及第点。衝突の割には、形になってるのよ。','及第点はあげるわ。でも、この喧嘩は見逃さないわよ。','まあ、及第点。騒がしい及第点ね。','及第点ラインにしがみついた感じね。危なかったわよ。','渋い顔で及第点。内容は、まあ、言わなくても分かるでしょ。','及第点ね。騒がしいわりに、形にはなってるのよ。','及第点。ぶつかりながらも、落ちなかったのは認めるわよ。','渋々、及第点。喧嘩の火種は残ってるけどね。','及第点は及第点。衝突込みの合格ってやつよ。'],
 push:['筆頭の粗はこれ。__MINUS__。これで及第点なのが不思議なくらいね。','__MINUS__。これがなければ、もっと楽に通せたのよ。','救いは__FACT__。喧嘩の割に、材料は悪くないの。','__HERO__が踏ん張ってるのよ。周りの問題はこれ。__MINUS__。足を引っ張るわ。','__MINUS__。この衝突、及第点の代償としては高いわよ。','良い点は__FACT__。でも、__MINUS__。差し引きが、ちょうど及第点なの。'],
}},
4:{std:{
 open:['認めるわ、これは。ちゃんと組めてるじゃない。','うん、認める。今日のあんた、仕事が丁寧よ。','認めるわ。文句は一つだけ、あとは合格ね。','これは認めるわよ。センスの置きどころが分かってるじゃない。','認める。地味に難しいことを、やってのけてるわね。','私が認めるのは簡単じゃないのよ？　これは合格ね。'],
 push:['中心は__HERO__ね。__FACT__。留保は一つ。__MINUS__。','__FACT__。良い仕事よ。ただ、__MINUS__。惜しいわね。','__HERO__の選び方、認めるわ。粗はこれくらい。__MINUS__。','決め手は__FACT__。残る粗はこれ。__MINUS__。そこだけが惜しいのよ。','__FACT__。完成度、認めるわ。細部でこれが残念ね。__MINUS__。','__HERO__が全体を引っ張ってる。__MINUS__。これは目を瞑る範囲よ。'],
},
 sharp:{
 open:['認めるわ、ぶつかりながらも形にはなってるのよ。','認めるわ。衝突はあるけど、力で押し切ったわね。','これは認める。荒いけど、成立はしてるのよ。','認めるわよ。喧嘩の割に、格好はついてるじゃない。','うん、認める。騒がしいけど、悪くない出来よ。','認める。ぶつかりながらも、形にする力はあるわね。'],
 push:['筆頭の粗はこれ。__MINUS__。でも、__FACT__。その力で押し切ってるわ。','__FACT__。この力が、喧嘩を上回ったのよ。','__HERO__の存在感は認めるわ。残る課題はこれ。__MINUS__。','__MINUS__。粗は粗。でも全体の力は本物よ。','決め手は__FACT__。衝突込みで、この出来は認めるわよ。','__HERO__が中心で踏ん張ってる。粗はこれ。__MINUS__。踏ん張りは本物よ。'],
}},
5:{std:{
 open:['上出来よ、これ。絶賛まで、あと少しのところよ。','上出来。文句の置き場に困るくらいよ。','これは上出来ね。センスが冴えてるじゃない。','上出来よ。今日のあんた、かなり良い線を超えてるわ。','褒めるわよ、上出来。プロの目で見ても、隙が少ないの。','上出来。あとは好みの問題ってくらい、決まってるのよ。'],
 push:['中心は__HERO__ね。__FACT__。決まってるわ。','__FACT__。この完成度、上出来の証拠よ。','__HERO__の選び方、冴えてるわね。__FACT__。隙がないのよ。','決め手は__FACT__。細部まで気が利いてるのよ。','__FACT__。粗探しが趣味の私が、手こずるくらい。','__HERO__を主役に、脇まで仕事してる。上出来な一式よ。'],
},
 sharp:{
 open:['上出来よ、喧嘩込みでね。力技だけど、決まってるわ。','上出来。衝突をねじ伏せる力、あるじゃない。','これは上出来ね。荒さごと、格好になってるのよ。','上出来よ。騒がしいのに、目が離せない出来ね。','褒めるわ、上出来。衝突の処理まで含めてね。','上出来。荒いけど強い。そういう一式よ。'],
 push:['__FACT__。この力が衝突を上回ったのよ。','粗はこれ。__MINUS__。でも、__FACT__。その力で帳消しに近いわ。','__HERO__の存在感が全体を支配してる。上出来の決め手よ。','決め手は__FACT__。荒さは、個性に変わってるわね。','粗はこれ。__MINUS__。でも、__FACT__。差し引いても、上出来よ。','__HERO__中心に、喧嘩ごと成立させたわね。力量よ。'],
}}
};
// Bored-flavoured band variants for PLAIN outfits (tier stays 'bored' at
// every score - the pinned regressions - but the open/close pools follow
// the band, so a plain 80 reads warm-dry and a plain 30 reads dry-tired).
// All lines stay BADWORD-free and rage-free, like the legacy bored pools.
const BORED_BAND={
1:{open:['ため息は出るわね。落胆まではいかないけど、見せ場がないのよ。','落胆ってほどじゃないの。ただ、平和すぎて眠くなるのよ。','落胆とまでは言わないけど、ため息交じりの平和ね。破綻はないけど、事件もないのよ。','落胆の理由は地味さね。悪くないのに、残らないのよ。','悪くはないのよ。落胆するほどじゃないけど、残るものが何もないの。','落胆ってほどじゃないの。破綻なし、事件なし。……それだけなのよ。','落胆まではいかないの。でも、第一声が「ふーん」なのよ。','無難な仕上がりね。もう少し見せ場が欲しいわ。'],
},
2:{open:['物足りないわね。平和なのは良いけど、決め手がないのよ。','悪くないのよ。でも物足りない。事件が足りないの。','物足りないのよ、正体は無難さね。安全運転すぎるのよ。','うん、平和。でも物足りないのよ。この差、悔しくない？','物足りないのよ。あと一歩が遠い。決め手の不在が、正体ね。','悪くないのに物足りないのよ。何か一つ、足りないの。','物足りないのよ、全体が控えめすぎるのね。','うん、成立はしてるのよ。でも、物足りないの。'],
},
3:{open:['及第点。平和な及第点ね。事件は、まあ、ないわよ。','渋々、及第点。無難の王道って顔してるわね。','及第点はあるのよ。でも、記憶に残るかは別ね。','及第点。破綻なし、事件なし。優等生の退屈さね。','及第点ね。今日のあんた、無難にまとめてきたわ。','及第点。文句は並べられるけど、落第でもないのよ。','うん、及第点。平和な顔をして、ライン上に立ってるわね。','及第点よ。拍手は保留、落第はなし。中間ってやつね。'],
},
4:{open:['認めるわ、普段着としては上位よ。事件はないけどね。','認めるわ。無難なのに、ちゃんと決まってるじゃない。','認める。平和なのに、品があるのよ、これ。','認めるわよ。退屈なはずなのに、悪くないのが不思議ね。','認めるわ。普段着の上位って、こういう静かさよ。','認める。決まってるのに、騒がないのよ、これ。','認めるわよ。無難の皮をかぶった実力派ね。','認める。平和なのに、品の良さが滲むのよ。'],
},
5:{open:['上出来な普段着よ、これ。事件はないけど、完成度は本物ね。','上出来。無難の到達点って、こういう顔なのよ。','上出来よ。平和なのに、この品の良さは事件ものよ。','上出来な一式ね。普段着の格が違うわ。','上出来よ。静かなのに、完成度が追いついてるわ。','上出来な普段着ね。騒がない強さってやつよ。','上出来。これ、普段着の優等生って顔ね。','上出来よ。平和と品が両立してるの、珍しいわ。'],
}
};
// Quiet-victory variant (v24 S3): PLAIN outfits at 95+ keep the bored
// tier (pinned), but weakness snark is false evidence at that height -
// no "the rest can't keep up", no "aim for the cover next time". These
// pools praise the quiet completeness itself. Outfit-directed praise
// only: no confession, no register drop (that is the smitten privilege).
const BORED_QUIET95_OPEN=['……静かな勝利って、こういうことなのよ。派手さはない。でも、隙もないの。','文句の置き場がないのよ、これ。普段着の完成形って顔をしてるわ。','騒がないのに、この完成度。……認めるしかないじゃない。','平和な顔をして、隙がひとつもないのよ。こういうのが一番手強いわ。'];
const BORED_QUIET95_CLOSE=['普段着としては文句なし。そのまま着ていらっしゃい。','この安定感と品、長く付き合えるわよ。','静かな完成形ね。この顔、覚えておきなさい。','今日はこれで帰っていいわよ。……今のは、心からの褒め言葉よ。'];
// --- My Closet review flavour （相談室， 2026-11-24 v13): the closet is
// Mirei's consultation room, the gacha is the real stage. Scores, tiers,
// bands, banners and FX are IDENTICAL in closet mode - only the review
// TEXT gets a closet layer, applied by the `done` wrapper in outfitReview:
//   1. the opening is replaced by a consultation framing (he brought
//      an outfit to show her - v137: no line may presume he assembled
//      it himself; a gacha draw carried in reads exactly the same),
//   2. a coaching note the gacha review never has is inserted before the
//      closing line, derived from the score internals (see closetCoachLine),
//   3. rage keeps its structure and its reason-first rant; only the
//      opening changes - she scolds a choice he DELIBERATELY made.
// Relief keeps its DAILY everyday-love framing: the closet layer wins the
// opening, DAILY wins the affection framing. All standing persona rules
// carry over unchanged (no confession, near-miss only, no superior markers
// at smitten/MAX, plain-register gradient, no stranger framing), including
// the pronoun gradient: あんた is the professional default, キミ leaks
// only at 90+ (flutter: an occasional slip, smitten: about half the
// address lines, MAX: predominant, daily praise: never).
const CLOSET_OPEN_LOW=['相談ね。……ふーん、じゃあ正直に言うわよ。隠し事なしでね。','相談ね。……いいわ、見せて。コーデって、その人が出るのよ。','わざわざ持ってきたのね。……うん、正直に診るわよ。覚悟して聞きなさい。','相談ね。……ふーん、じゃあ正直に言うわよ。','相談に来たからには、本音で言うわよ。……まず見せて。'];
const CLOSET_OPEN_MID=['相談ね。……うん、一緒に見ていきましょう。見せて。','相談ね。……あら、見る目が育ってきたじゃない。','持ってきたのね。……いいわ、プロの目で診てあげる。','一式、持ってきたのね。……ふふ、相談相手に私を選ぶセンスは認めるわ。'];
const CLOSET_OPEN_HIGH=['どこで見つけたの、こんな一式。……教えた覚え、ないんだけど。','持ってきたの？　……ふーん、見ない間に上手くなったじゃない。','相談のつもりで来たの？　……この出来なら、太鼓判を押しに来たようなものね。','見せに来たのね。……うん、あんたの成長、ちゃんと出てるわよ。'];
const CLOSET_OPEN_BORED=['平和な相談ね。まず見せて。','相談ね。……うん、破綻のない一式を持ってきたわね。','普段着、見せに来たのね。……ふーん、正直に言うわよ。'];
const CLOSET_OPEN_FLUTTER=['相談のつもりで来たの？　……ごめん、今、仕事の顔が保ててないかも。','……わざわざ、見せに来たの？　……うん、見てる。ドキドキしながら、見てる。','持ってきたのね。……待って、心臓の準備がまだなの。','見せに来たの？　……キミのセンス、今日は一段違うみたい。','相談ね。……ふふ、プロの顔で聞くつもりだったのに。無理そう。'];
const CLOSET_OPEN_SMITTEN=['……わざわざ、見せに来たの？　……うん、見てる。ちゃんと見てるよ。','キミが持ってきたの、これ。……すごい。ほんとにすごい。','相談、のつもりだった？　……ごめん、もう仕事の顔できないや。','……見せに来たの？　……うん。キミのセンス、今日は目が離せない。','わざわざ、私に見せに来たの？　……ドキドキする。どうしてくれるの。'];
const CLOSET_OPEN_MAX=['……見せに来たの？　……うん。見てる。ずっと見てる。','キミが持ってきたの。……すごい。言葉、出ないや。','相談、もういいの。……キミの隣、空いてる？','……わざわざ、私のために持ってきたの？　……うん、察して。言わない。'];
const CLOSET_OPEN_DAILY_PRAISE=['普段着、見せに来たのね。……うん、こういうの、好きだよ。','相談ね。……普段着でこの完成度、出せる人なかなかいないわよ。','見せに来たのね。……ランウェイじゃないけど、毎日の顔してる。良い顔。'];
const CLOSET_OPEN_DAILY_FLUTTER=['普段着を、わざわざ見せに来たの？　……ドキドキしてる、私。','相談のつもりが、困ったな。……キミの普段着、目が離せないの。','相談のつもりで来たのに、普段着でこんなにドキドキさせるなんて。……反則だよ。'];
const CLOSET_RAGE_OPEN_MILD=['見せに来たのは、これ？　……まず、そこよ、そこ。理由、言うわよ。','わざわざ持ってきたのね。……その一点だけは、見逃せないわ。','相談に来たからには正直に言うわよ。……そこ、ダメ。理由はこれ。'];
const CLOSET_RAGE_OPEN_HOT=['わざわざ持ってきてこれ？　……ふざけないで。理由から言うわよ。','自信満々で持ってきたの？　……信じられない。まず理由、聞きなさい。','相談？　……これは説教の案件ね。理由、一個ずつ言うわよ。'];
// v142: the gacha-doorway openings. The same consultation entered
// from the gacha result cannot wear the 見せに来た / 持ってきた
// framing - the player did not assemble or carry anything in; they
// drew the look and handed it straight over. These pools mirror the
// CLOSET_OPEN_* keys (same band selection in outfitReview's done()),
// keep the scene reads (普段着、) and the verdict tails, and change
// only the doorway framing to 引いたばかり.
const GACHA_OPEN_LOW=['引いたばかりのコーデね。……ふーん、じゃあ正直に言うわよ。隠し事なしでね。','引いたばかりの一式ね。……いいわ、診てあげる。コーデって、その人が出るのよ。','引いたばかりのコーデね。……ふーん、正直に診るわよ。覚悟して聞きなさい。'];
const GACHA_OPEN_MID=['引いたばかりのコーデね。……うん、一緒に見ていきましょう。','引いたばかりの一式ね。……あら、なかなかの手応えじゃない。','引いたばかりのコーデね。……ふふ、診せてもらうわよ。'];
const GACHA_OPEN_HIGH=['引いたばかりのコーデね。……どこで見つけたの、こんな一式。……教えた覚え、ないんだけど。','引いたばかりで、これ？　……ふーん、今日のあんた、持ってるじゃない。','引いたばかりのコーデね。……この出来なら、太鼓判を押しに来たようなものね。'];
const GACHA_OPEN_BORED=['引いたばかりのコーデね。……うん、破綻のない一式だわ。','普段着、引いたばかりのコーデね。……ふーん、正直に言うわよ。','引いたばかりの一式ね。……平和な引きだったわね。'];
const GACHA_OPEN_FLUTTER=['引いたばかりのコーデね。……ごめん、今、仕事の顔が保ててないかも。','……引いたばかり、よね？　……うん、見てる。ドキドキしながら、見てる。','引いたばかりのコーデね。……ふふ、プロの顔で聞くつもりだったのに。無理そう。'];
const GACHA_OPEN_SMITTEN=['……引いたばかり、よね。……うん、見てる。ちゃんと見てるよ。','キミが引いたの、これ。……すごい。ほんとにすごい。','引いたばかりのコーデね。……ごめん、もう仕事の顔できないや。'];
const GACHA_OPEN_MAX=['……引いたばかり、よね？　……うん。見てる。ずっと見てる。','キミが引いたの。……すごい。言葉、出ないや。','引いたばかりを、そのまま私に渡すなんて。……うん、察して。言わない。'];
const GACHA_OPEN_DAILY_PRAISE=['普段着、引いたばかりのコーデね。……うん、こういうの、好きだよ。','引いたばかりのコーデね。……普段着でこの完成度、なかなか引けないわよ。','引いたばかりの一式ね。……ランウェイじゃないけど、毎日の顔してる。良い顔。'];
const GACHA_OPEN_DAILY_FLUTTER=['普段着、引いたばかりのコーデね。……ドキドキしてる、私。','引いたばかりのはずなのに、困ったな。……キミの普段着、目が離せないの。'];
const GACHA_RAGE_OPEN_MILD=['引いたのは、これ？　……まず、そこよ、そこ。理由、言うわよ。','引いたばかりの一式ね。……その一点だけは、見逃せないわ。','診てほしいって言うからには正直に言うわよ。……そこ、ダメ。理由はこれ。'];
const GACHA_RAGE_OPEN_HOT=['引いて、これ？　……ふざけないで。理由から言うわよ。','引いたばかりの一式で、これ？　……信じられない。まず理由、聞きなさい。','これは説教の案件ね。理由、一個ずつ言うわよ。'];
const GACHA_COACH_NONE=['直すところ、ない。……そのまま、世に出して。','アドバイス？　……ないよ。引いた瞬間から完成してた。'];
const GACHA_COACH_NONE_MAX=['直すところ、ない。……お願い、そのままでいて。','アドバイスは、ない。……キミの引き、完成してる。'];
// Stage-nod closings (v13 value differentiation): in closet flutter /
// smitten only, the closing line OCCASIONALLY gestures at the real stage -
// a chance high score in the gacha is the rarer, more valuable event.
// Sparing by construction (one slot in five in outfitReview's done()).
const CLOSET_STAGE_CLOSE=['これを本番で引いたら、どうなるか……分かってる？','今日は相談。本番でこれが出たら……その時は、もっとすごいことになるよ。','偶然の一式でこれが出たら、伝説。……本番でも待ってるから。'];
// Coaching notes by clash kind (plain words only - no axis names, no
// numbers; each names the actual problem the engine found and the kind of
// piece that would lift it). v148: every note is a complete sentence that
// says what is off, what to swap, and what gets better - no fragments.
const CLOSET_COACH_KIND={
 pattern:['あとは柄の置き場。柄と柄が正面からぶつかって、どっちの柄も埋もれてるの。主張の強い柄は一品だけに絞って、残りは無地の子に替えてみて。残った柄が、ちゃんと主役として立つわ。','直すなら柄同士の距離。柄と柄が同時に喧嘩して、目が休まらないのよ。一品だけ残して、他は静かな子に替えてみて。静かになった分、残した柄が映えるわ。'],
 season:['あとは季節の足並み。上の防寒着と下の夏服、季節が真逆なのよ。どっちか一品、もう片方の季節に合わせて替えてみて。季節が揃うだけで、全体が一つの日に収まるわ。','直すなら季節感。寒い側と涼しい側が同居して、ちぐはぐなのよ。一品だけ季節を寄せてみて。それだけで、足並みが揃うわ。'],
 volume:['あとはボリュームの置き場。上下とも膨らんでて、全体の線が重いのよ。膨らむ側を一品、細身の子に替えてみて。上下の強弱がつくと、全体がすっと息をするわ。','直すなら上下の膨らみ配分。両方膨らむと、置き場を取り合うの。片方をすっきりさせてみて。残った膨らみが、個性として立つわ。'],
 statement:['あとは主役の数。主役を張る子が多すぎて、誰も目立ってないのよ。一人だけ残して、他は脇役の子に替えてみて。主役が一人に決まると、全体が急に締まるわ。','直すなら主張の配分。一番見せたい一品を決めて、周りは静かな子にしてみて。視線の行き先が決まると、格好がつくのよ。'],
 dressmix:['あとは格の足並み。きれいな品と部屋着寄りの品が鉢合わせして、格がちぐはぐなの。どっちか一品、もう片方の格に寄せて替えてみて。格が合うと、格上の品も浮かなくなるわ。','直すなら温度差。きれいな側と部屋着側で温度が違うのよ。一品だけ格を合わせてみて。全体の温度が合うと、格下の品も見違えるわ。'],
 practical:['あとは外出着の芯。実用品が集まりすぎて、外出着の芯がぼやけてるの。実用品を一品、外出着らしい品に替えてみて。残りの実用品も、装いの一部に見えてくるわ。','直すなら生活感の濃さ。便利な子ばかりで、着る楽しさが薄いのよ。一品、着るための品に替えてみて。全体がお出かけの顔になるわ。'],
};
// Nothing-to-fix notes for 95+ closet outfits: the coaching slot turns
// into "wear it on the real stage" (plain register; MAX = キミ-led).
const CLOSET_COACH_NONE=['直すところ、ない。……本番で着て。そのまま、世に出して。','アドバイス？　……ないよ。キミのセンス、完成してる。','直す場所、探したの。……なかった。本番で着て。'];
const CLOSET_COACH_NONE_MAX=['直すところ、ない。……本番で着て。お願い。','アドバイスは、ない。……キミ、そのままでいて。','何も直さなくていい。……うん、本番で着て。'];
// The coaching note (v51: diagnosis-driven). The top finding of
// outfitDiagnosis becomes the note, naming the actual slot / colour /
// display stat involved - no generic advice the diagnosis does not
// support. 95+ outfits get the nothing-to-fix note instead. Every line
// keeps the coaching head （あとは / 直すなら） the closet format uses.
// task027 (spec 4.3): the intent-reading line pools. Written in-house
// (the spec's template handover from Inori never arrived). Hard rules
// from the spec: no axis names, no numbers, no score, no レアリティ /
// drop-rate wording, and the addressee stays あんた. One intent only.
const INTENT_LINES={
 hero:['{ref}が全体を引き立てるわね。主役の置き方が分かってるじゃない。','{ref}を軸に組んだのね。読み通り、全体が引き立ってるわ。','意図がはっきりしてるわね。主役の置き方に迷いがないの。'],
 scene:['{scene}にぴったりなコーデね。場面が浮かぶわ。','これは{scene}のための一式ね。意図がはっきりしてるわよ。'],
 season:['{season}の日にぴったりなコーデね。季節の読みが合ってるわ。','季節まで読んで組んだのね。{season}の一日、これで決まりよ。'],
 color:['色の置き方が上手いわね。{color}の使い方が全体を締めてるの。','{color}の置き方に意図があるわね。色で組める人は強いわよ。'],
 world:['世界がひとつに揃ってるわね。{style}の空気、最初から最後まで一貫してるの。','系統の統一感が見事ね。意図を持って組んだ一式の顔よ。'],
};
function intentLineText(diag,pick){
 const it=diag&&diag.intent; if(!it)return null;
 const pool=INTENT_LINES[it.type]; if(!pool)return null;
 let line=pick(pool,131);
 line=line.split('{ref}').join(it.ref||'').split('{scene}').join(it.scene||'').split('{season}').join(it.season||'').split('{color}').join(it.color||'').split('{style}').join(it.style||'');
 return line;
}
// task027 (follow-up 4): a room diagnosis is conversation, not an
// essay - long review lines are split at sentence ends so the room
// shows one short sentence per bubble line. Applied at RENDER time
// (game.js finish, closet path only): outfitReview's line array is
// a data contract other readers rely on, so it stays unsplit.
function splitDiagLines(ls){
 const out=[];
 for(const line of ls){
  if(typeof line!=='string'){out.push(line);continue;}
  const parts=line.split(/(?<=。)/).map(s=>s.trim()).filter(Boolean);
  if(parts.length)out.push.apply(out,parts); else out.push(line);
 }
 return out;
}
// task027 (spec 1): the gacha result's only words from Mirei - a
// celebratory note about what was DRAWN, never a judgement of the
// outfit (no diagnosis, no score talk, no axis names). One drawn
// piece earns a positive mention by short ref (spec 4.5): a NEW
// piece at the top tier present, else the highest-tier / priciest
// piece. Deterministic per draw, like every other line pool.
const GACHA_CHEER_OPEN=[
 '{ref}、いい子が来たわね。',
 '{ref}が来たわよ。今日の目玉ね。',
 'あら、{ref}。良い引きじゃない。',
 '{ref}、ようこそ。クローゼットの新しい顔ね。',
];
const GACHA_CHEER_CLOSE=[
 'クローゼットに迎えてあげて。',
 '大事に着てあげなさい。',
 '今日の引き、悪くないわよ。',
 '眺めてるだけでも楽しいでしょ。',
];
function gachaCheerLines(items){
 const hash=items.reduce((h,it)=>Array.from(String(it.id||it.name)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,h),7);
 const pickA=(arr,salt)=>arr[(Math.imul(hash^Math.imul((salt||0)+1,0x9E3779B1),0x85EBCA6B)>>>0)%arr.length];
 let hi=0;
 items.forEach((it,i)=>{ if(rank(it)>rank(items[hi])||(rank(it)===rank(items[hi])&&it.price>items[hi].price))hi=i; });
 items.forEach((it,i)=>{ if(typeof isNewItem==='function'&&isNewItem(it)&&rank(it)>=rank(items[hi]))hi=i; });
 const ref=itemShortRef(items[hi],hi);
 return [pickA(GACHA_CHEER_OPEN,141).split('{ref}').join(ref),pickA(GACHA_CHEER_CLOSE,143)];
}
function closetCoachLine(items,score,pick){
 if(score.overall>=100)return pick(consultFromGacha?GACHA_COACH_NONE_MAX:CLOSET_COACH_NONE_MAX,71);
 if(score.overall>=95)return pick(consultFromGacha?GACHA_COACH_NONE:CLOSET_COACH_NONE,71);
 const diag=outfitDiagnosis(items,score)[0];
 if(diag){
  if(diag.kind==='clash'&&CLOSET_COACH_KIND[diag.clash])return pick(CLOSET_COACH_KIND[diag.clash],73);
  if(diag.kind==='offense')return pick([
   '最後に残るのは'+diag.off.ref+'ね。そこだけ場違いで、全体の足を引っ張ってるの。全体に合う子に替えてみて。それだけで、ほかの子の良さまで戻ってくるわ。',
   '直すなら'+diag.off.ref+'ね。浮いてるのはそこだけよ。ほかの子と格の合う一品に替えてみて。全体が一段、まともに見えるはずよ。',
  ],73);
  if(diag.kind==='colorClash'){
   const cs=diag.colors.length>=2?diag.colors.join('と'):null;
   // v170 (QA20 adoption): name the slots carrying the two
   // colours - "which piece do I change" is the first step the
   // player asked for. Falls back to the colour-only lines when
   // a colour cannot be placed on a slot.
   const slots=cs?diagClashSlots(items,diag.colors):null;
   if(slots&&slots.length>=2)return pick([
    '色同士が近すぎるのよ。'+slots[0]+'の'+diag.colors[0]+'と'+slots[1]+'の'+diag.colors[1]+'が正面からぶつかって、どっちの色も勝ててないの。どっちか一品、静かな色の子に替えてみて。残った色が主役として立って、全体が落ち着くわ。',
    '直すなら色の喧嘩ね。'+slots[0]+'の'+diag.colors[0]+'と'+slots[1]+'の'+diag.colors[1]+'、両方主役を張ってるのよ。片方を、静かな色に替えてみて。色の数が絞れると、残りの色が効いてくるわ。',
   ],73);
   return pick(cs?[
    '色同士が近すぎるのよ。'+cs+'が正面からぶつかって、どっちの色も勝ててないの。どっちか一品、静かな色の子に替えてみて。残った色が主役として立って、全体が落ち着くわ。',
    '直すなら色の喧嘩ね。'+cs+'、両方主役を張ってるのよ。一品だけ、静かな色に替えてみて。色の数が絞れると、残りの色が効いてくるわ。',
   ]:[
    '色同士が近すぎるのよ。強い色同士が正面からぶつかって、目が休まらないの。一品だけ、静かな色の子に替えてみて。残った色が主役として立って、全体が落ち着くわ。',
    '直すなら色の喧嘩ね。一品だけ静かな色に替えると、残りの色が効いてきて、全体が落ち着くわ。',
   ],73);
  }
  if(diag.kind==='styleOdd')return pick([
   '系統の足並みが揃ってないわ。'+labels[diag.odd.slot]+'だけ'+names[diag.odd.style]+'の顔で、中心の'+names[diag.odd.dom]+'から浮いてるの。'+names[diag.odd.dom]+'に寄せた子に替えてみて。系統が合うと、全体が一つの話になるわ。',
   '直すなら'+labels[diag.odd.slot]+'ね。そこだけ系統が違うの。中心の'+names[diag.odd.dom]+'寄りの子に替えてみて。浮いた一点が消えると、ほかの子まで揃って見えるわ。',
  ],73);
  if(diag.kind==='genderMix')return pick([
   '世界の足並みが揃ってないわ。レディースの子とメンズの子が同居して、どっちの世界か決まってないの。どっちで組むか決めて、逆側の子を替えてみて。世界が一つに決まると、全体に迷いがなくなるわ。',
   '直すなら男女の混在ね。レディース物とメンズ物が混ざると、どっちつかずになるの。一方の世界に寄せた子に替えてみて。寄せた分だけ、印象がはっきりするわ。',
  ],73);
  if(diag.kind==='rarityWasted')return pick([
   ''+diag.ref+'が活かしきれてないわ。良い物を入れてるのに、組み合わせがそれを殺してるの。主役を一人に絞って、脇を寄せてみて。その一品の格が、全体を引っ張り上げるわ。',
   '直すなら'+diag.ref+'ね。良い物を入れてるのに、全体が活かしきれてないの。一品替えて、主役の居場所を作ってみて。主役が立つと、点数もついてくるわ。',
  ],73);
  if(diag.kind==='rarityCarry')return pick([
   'この調子でいいわ。品物の格に頼らず、組み合わせで点数を取ってるの。良い流れよ、このまま磨きなさい。',
   '直すところは少ないわよ。品物の格じゃなく、組み合わせで取った点数なんだから。このまま磨きなさい。',
  ],73);
  if(diag.kind==='colorFloat')return pick([
   ''+labels[diag.float.slot]+'の'+diag.float.color+'だけ、全体から浮いてるわ。そこに目が吸われてるの。ほかの色に寄せた子に替えてみて。色が馴染むと、全体が一枚の絵になるわ。',
   '直すなら'+labels[diag.float.slot]+'ね。'+diag.float.color+'だけが一人歩きしてるの。全体の色に近い子に替えてみて。浮いた色が収まると、ほかの色も落ち着くわ。',
  ],73);
  if(diag.kind==='weakStat'){
   if(diag.axis==='indiv')return pick([
    '個性が足りてないわ。全体が静かすぎて、決め手がないの。どこか一品、柄物か強い色の子に替えてみて。一つ芯が入ると、静かな子たちも個性として見えてくるわ。',
    '直すなら決め手ね。一品だけ、柄か強い色の子を差し込んでみて。差した一品が、全体の顔になるわ。',
   ],77);
   if(diag.axis==='appeal'){
    let wi=0;items.forEach((it,i)=>{if(s2attr(it)[12]<s2attr(items[wi])[12])wi=i;});
    return pick([
     ''+labels[wi]+'が脇役すぎるわ。全体がぼんやりしてるの。少しだけ主張する子に替えてみて。芯が一本入ると、周りの子まで締まって見えるわ。',
     '直すなら'+labels[wi]+'ね。地味な一点を、少しだけ主張する子に替えてみて。全体の印象が一段、はっきりするわ。',
    ],77);
   }
   if(diag.axis==='color')return pick([
    '色が散らかってるわ。全体がまとまってないの。どこか一品、全体の色に寄せた子に替えてみて。色が寄ると、喧嘩が減って全体が落ち着くわ。',
    '直すなら色の足並みね。一品だけ、中心の色に近い子に替えてみて。色同士が会話を始めると、全体が落ち着くわ。',
   ],77);
   if(diag.axis==='silhouette'){
    let wi=0;items.forEach((it,i)=>{if((s2attr(it)[7]||0)>(s2attr(items[wi])[7]||0))wi=i;});
    return pick([
     ''+labels[wi]+'の膨らみが目立ってるわ。全体の線が重くなってるの。細身の子に替えてみて。線が軽くなると、残りの形もきれいに見えるわ。',
     '直すなら上下のボリューム配分ね。膨らむ側を一品、細身の子に替えてみて。強弱がつくと、全体が息をするわ。',
    ],77);
   }
   if(diag.axis==='style')return pick([
    'テイストの足並みが揃ってないわ。テイストがばらけて、方向が定まってないの。一品、中心の系統に寄せた子に替えてみて。方向が合うと、全体が一つの世界になるわ。',
    '直すなら方向性ね。ばらけた一品を、中心の系統の子に替えてみて。系統が合うと、全体が一つの話になるわ。',
   ],77);
   return pick(['主役が決まってないわ。一番見せたい一品を決めて、他を脇に回してみて。主役が一人に決まると、全体が急に締まるわ。','直すなら主役の決め方ね。一番見せたい一品以外を、静かな子に替えてみて。主役が立つと、全体が急に締まるわ。'],77);
  }
  if(diag.kind==='worstPair')return pick([
   ''+diag.pair+'の呼吸が合ってないわ。そこだけ他人行儀なの。片方を、もう片方に寄せた色・形の子に替えてみて。二品が会話を始めると、全体の流れも良くなるわ。',
   '直すなら'+diag.pair+'ね。ここが一番他人行儀なの。片方を寄せてみて。つながりができると、残りの品も収まりが良くなるわ。',
  ],75);
  if(diag.kind==='intentRead')return pick([
   'この調子でいいわ。意図を持って組めるようになったのね、その読み、大事にしなさい。',
   '直すところは少ないわよ。意図が伝わる一式は強いわ。この調子で磨きなさい。',
  ],73);
 }
 return pick(['主役が決まってないわ。一番見せたい一品を決めて、他を脇に回してみて。主役が一人に決まると、全体が急に締まるわ。','直すなら主役の決め方ね。一番見せたい一品以外を、静かな子に替えてみて。主役が立つと、全体が急に締まるわ。'],77);
}
// ===== v14: review length variance (WS2) + Mirei's memory (WS3) =====
// Every line below obeys the standing text rules: no internal axis names or
// numerals in her speech, no direct confession (near-miss only), no band
// signature words, no superior-register words, no stranger framing,
// あんた default pronoun.
const SHORT_ONE_BORED=[ // very-low plain outfit, SHORT mode: one dry verdict
 '……帰って。事件、なかったわね。',
 '平和ね。……何も起きてないわよ。',
 '悪くないわよ。ただ、今日はそれだけ。',
 '破綻はないわよ。……事件もないけどね。'];
const SHORT_ONE_SMITTEN=[ // smitten, SHORT mode: one plain unguarded line
 '……すごい。ドキドキが止まらないよ。',
 'ねえ、見て。……私、ドキドキしてる。',
 '言葉が出ないの。……すごい、しか言えないよ。',
 '……参った。完敗だよ、もう。'];
// (The v14 LONG extra observation pools were retired in v40 with the
// length mode itself - see the review-shape note in outfitReview.)
// --- Mirei's memory (WS3): direction only, never numerals. v40:
// only the consultation-room lines remain - the gacha comparison /
// streak / milestone / first-SSR pools were removed with the routing
// gate in outfitReview (memory fires in closet consultations only).
const MEM_REPEAT=[
 'また__SLOT__？　……お気に入りなのね、あんたの。',
 '__SLOT__、また連れてきたわね。……まあ、似合うから許すけど。'];
const MEM_CLOSET_UP=[
 '前回の相談より上がってるじゃない。……ちゃんと直してきたのね。',
 'この前の相談のときより、良くなってるわよ。聞く耳、あるじゃない。'];
const MEM_CLOSET_DOWN=[
 '前回の相談のほうが良かったわよ。……何を変えたの？',
 'この前のほうが冴えてたわね。今日は少し、欲張りすぎかも。'];
const MEM_CLOSET_TIE=[
 '前回の相談と互角ね。安定感はあるわよ、あんた。',
 'この前と並ぶくらいね。地力はついてるわよ。'];
const MEM_GATE=[1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0]; // 9/20 = 45%

function outfitReview(items,score,mode){
 if(!score||!score.v2||!score.reasons){
  return ['あら、今日は採点表が届いてないのよ。組み合わせだけ見せてちょうだい。'];
 }
 // Closet mode (v13): explicit 'closet' argument wins; the closet judge
 // path instead sets reviewSource='closet' around its finish() call.
 // Default is the gacha voice, byte-identical to v12.
 const closet=mode?mode==='closet':(typeof reviewSource!=='undefined'&&reviewSource==='closet');
 const r=score.reasons;
 const hash=items.reduce((h,it)=>Array.from(String(it.id||it.name)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,h),7);
 // salt-decorrelated deterministic pick (a plain hash+salt stride makes the
 // opening/point/closing choices move in lockstep and collapses variety)
 const pick=(arr,salt)=>arr[(Math.imul(hash^Math.imul((salt||0)+1,0x9E3779B1),0x85EBCA6B)>>>0)%arr.length];
 const heroItem=r.hero?items.find(it=>it.brand===r.hero.brand&&it.name===r.hero.name):null;
 // task027 (spec 4.5): spoken refs are brand + type, never the full
 // product name (itemShortRef) - the full name stays on cards only.
 const heroRef=heroItem?itemShortRef(heroItem,items.indexOf(heroItem)):(r.hero?r.hero.brand+'のアイテム':null);
 // Hero framing rule: a small accessory (accessory slot / socks) is never the
 // outfit's "center" - it gets a supporting mention, and the priciest main
 // garment (tops/bottoms/shoes) takes the center framing instead.
 const heroMinor=!!heroItem&&(items.indexOf(heroItem)===4||/靴下|ソックス/.test(heroItem.name));
 const mainItem=items.slice(0,3).reduce((a,b)=>b.price>a.price?b:a);
 const centerRef=heroMinor?itemShortRef(mainItem,items.indexOf(mainItem)):heroRef;
 let colorDesc=null;
 if(typeof s2attr==='function'){
  const strong=[],seen=new Set();
  for(const it of items){ const f=(typeof s2fam==='function')?s2fam(it):(s2attr(it)||[])[0]; if(f&&COLOR_FAMS[f]&&![1,2,3,4,5,14,16].includes(f)&&!seen.has(f)){seen.add(f);strong.push(COLOR_FAMS[f]);} }
  if(strong.length)colorDesc=strong.slice(0,2).join('と')+'の色使い';
 }
 const kinds=personaKindsOf(r.minus);
 const minusKind=kinds[0]||null;
 const plusKind=reviewPlusKindOf(r.plus);
 const bonusBrand=(score.marks||[]).find(m=>m.field==='brand');
 const bonusStyle=(score.marks||[]).find(m=>m.field==='style');
 const offense=personaOffense(items,score);
 const tier=personaTier(score,offense);
 // Uniformly strong set (WS4 guard): 4+ pieces of one brand, every piece
 // SR or above. For such a set, "the rest can't keep up" is false
 // evidence - the bored point pool and the bored LONG extra exclude
 // weak-link claims when this holds.
 const uniformStrong=(()=>{ try{
   if(typeof s2tier!=='function')return false;
   const bc={}; for(const it of items) bc[it.brand]=(bc[it.brand]||0)+1;
   return Math.max(...Object.values(bc))>=4&&items.every(it=>s2tier(it)>=2);
 }catch{ return false; } })();
 // Weakness-callout exclusion (v24 S3): "the rest can't keep up" /
 // "too quiet" snark is false evidence not only for uniform-strong sets
 // but for ANY outfit at 95+ or with zero penalty reasons - a 100-point
 // plain outfit must never hear that its pieces failed to keep up
 // (audit: 10/93 100pt outfits were plain with bored weakness lines).
 const noWeak=uniformStrong||score.overall>=95||r.minus.length===0;
 // Closet flavour layer: insert the coaching note before the
 // closing line. (v161: the consultation opening swap is
 // retired - the review opens on the verdict; see done().)
 // --- v40 review shape (user directive 2026-11-25): verdict first,
 // ONE concrete ground, and a closing only where the closing carries
 // the tier flavour (praise / flutter / smitten / MAX / daily /
 // quiet95). The professional tiers (bands, approve, bored, scold,
 // exasperated) therefore build exactly [verdict, ground] in their
 // branches below - their old closing pools are gone. The v14 LONG
 // extra observation line is retired with them: fewer stacked
 // segments. SHORT keeps its seeded rate and its two one-liner forms
 // (smitten <100, bored <30); on a 3-line flavour review it keeps
 // the verdict + closing pair, on a 2-line review it is a no-op.
 // Rage keeps its mandated structure at every level.
 const lenMode=pick(['S','S','S','S','S','S','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','','',''],91);
 const applyLength=ls=>{
  if(tier==='rage')return ls;
  if(lenMode==='S'){
   // 100 points keeps a two-line minimum (MAX opening + MAX closing):
   // the one-liner form is reserved for 95-99 smitten and bored.
   if(tier==='smitten'&&score.overall<100)return [pick(SHORT_ONE_SMITTEN,97)];
   if(tier==='bored'&&score.overall<30)return [pick(SHORT_ONE_BORED,97)];
   if(ls.length>2)return [ls[0],ls[ls.length-1]];
  }
  return ls;
 };
 // --- memory (v14 WS3, routed by v40): at most one line, only when
 // its factual precondition holds in the live game state, seeded at
 // ~45% of eligible reviews. Direction only - never numerals.
 // v40 ROUTING (user directive 2026-11-25): memory and continuity
 // lines - comparisons with earlier outfits, "watching you"
 // familiarity beats - belong to the CONSULTATION ROOM only. A
 // gacha result never looks back, so the gate sits at the top of
 // this single candidate builder and no gacha path can reach a
 // memory line. What remains for the closet: the comparison with
 // the previous consultation and the repeat-item callout (an item
 // she has seen him bring, or one he owns several of). The old
 // gacha-draw candidates (score comparisons, streaks, collection
 // milestones, first-SSR) left with the gate; their pools are gone.
 const memoryLine=()=>{
  if(!closet)return null;
  const st=(typeof state!=='undefined'&&state)?state:null;
  if(!st)return null;
  const cands=[];
  const cur=(typeof current!=='undefined')?current:null;
  if((st.closetCount||0)>=1&&typeof st.closetLast==='number'){
   const d=score.overall-st.closetLast;
   cands.push(d>0?pick(MEM_CLOSET_UP,101):d<0?pick(MEM_CLOSET_DOWN,101):pick(MEM_CLOSET_TIE,101));
  }
  // repeat item: seen in a recent outfit (by slot index) or owned 3+ times
  const recentKeys=new Set();
  if(Array.isArray(st.recent))for(const rec of st.recent.slice(0,3)){
   if(cur&&rec&&rec.code===cur)continue;
   const m=/^[gn]((?:\d{1,3}\.){4}\d{1,3})$/.exec(String(rec&&rec.code||''));
   if(m)m[1].split('.').forEach((v,s)=>recentKeys.add(s+':'+Number(v)));
  }
  let repSlot=-1;
  for(let s=0;s<items.length;s++){
   const idx=(typeof catalog!=='undefined'&&Array.isArray(catalog[s]))?catalog[s].indexOf(items[s]):-1;
   if(idx>=0&&recentKeys.has(s+':'+idx)){repSlot=s;break;}
   if(((st.found&&st.found[itemKey(items[s])])||0)>=3){repSlot=s;break;}
  }
  if(repSlot>=0)cands.push(pick(MEM_REPEAT,105).replace('__SLOT__',labels[repSlot]));
  if(!cands.length)return null;
  if(!pick(MEM_GATE,111))return null;
  return pick(cands,113);
 };
 const applyMemory=ls=>{
  if(tier==='rage'||score.overall>=100||ls.length<2)return ls;
  const line=memoryLine();
  if(!line)return ls;
  ls.splice(ls.length-1,0,line);
  return ls;
 };
 // task027 (spec 4): the intent reading for THIS consultation, when
 // one fires (room only - the gacha voice never diagnoses at all now,
 // and this branch only runs under closet framing anyway).
 const intentDiag=closet?outfitDiagnosis(items,score).find(d=>d.kind==='intentRead')||null:null;
 const intentLine=intentDiag?intentLineText(intentDiag,pick):null;
 const done=ls=>{
  ls=applyLength(ls);
  if(closet){
   // v161 (user call 2026-12-02): the consultation review opens
   // on the VERDICT - the CLOSET_OPEN_* / GACHA_OPEN_* framing
   // line that used to replace or precede the first line is
   // retired, rage included (its own RAGE*_OPEN verdict stands
   // again). The OPEN pools stay in the source as retained
   // data. The intent reading and the coaching note keep
   // their places after the verdict.
   if(tier==='rage'){
    // v170 (QA20 adoption, review-qa20 item 2): the consultation
    // owes the player one concrete step even at rage - the
    // coaching note follows the verdict line instead of being
    // dropped with the rest of the closet framing. Her temper
    // stays in the verdict and the rants; the note is the one
    // level-headed line in the review, and the lowest-scoring
    // outfits are exactly where a first step matters most.
    const withCoach=ls.slice();
    withCoach.splice(1,0,closetCoachLine(items,score,pick));
    return applyMemory(withCoach);
   }
   let key;
   if(score.relief&&tier==='praise')key='dailyPraise';
   else if(score.relief&&tier==='flutter')key='dailyFlutter';
   else if(tier==='smitten')key=score.overall>=100?'max':'smitten';
   else if(tier==='flutter')key='flutter';
   else if(tier==='bored')key='bored';
   else if(score.overall>=80)key='high';
   else if(score.overall>=60)key='mid';
   else key='low';
   if(ls.length===1){
    // SHORT one-liner base: the one-liner IS the verdict - it
    // leads, and the coaching note follows it.
    ls=[ls[0],closetCoachLine(items,score,pick)];
    // task027: the intent reading sits right under the verdict,
    // before the coaching note - it is the headline of the consult.
    if(intentLine)ls.splice(1,0,intentLine);
   }else{
    if(intentLine)ls.splice(1,0,intentLine);
    ls.splice(ls.length-1,0,closetCoachLine(items,score,pick));
    if(!consultFromGacha&&(key==='flutter'||key==='smitten')&&pick([0,1,2,3,4],37)===0)ls[ls.length-1]=pick(CLOSET_STAGE_CLOSE,39); // v142: the "what if you DREW this" closer only fits a self-assembled look - a gacha look already came from the stage
   }
  }
  return applyMemory(ls);
 };
 const plainBase=score.cls==='plain';
 const lines=[];
 // specific praise material, spoken: fact candidates keyed to this outfit
 const factCandidates=()=>{
  const cands=[];
  if(plusKind&&PERSONA_PLUS_V[plusKind])for(const p of PERSONA_PLUS_V[plusKind])cands.push(p);
  if(r.bestPair)cands.push(r.bestPair+'の合わせ方が上手い');
  if(colorDesc)cands.push(colorDesc+'が全体を締めてる');
  if(bonusBrand)cands.push(bonusBrand.value+'で揃えた安心感がある');
  if(bonusStyle)cands.push('テイストの揃い方が気持ちいい');
  return cands;
 };
 const priceAngle=score.tier==='cheap'?'この値段でこの仕上がり、計算が上手すぎる':score.tier==='mid'?'値段と見た目がちゃんと釣り合ってる':'高いだけのことはある。値段に負けてない';
 const minusPhrase=minusKind&&PERSONA_MINUS_V[minusKind]?pick(PERSONA_MINUS_V[minusKind],2):null;
 const worstLine=()=>r.worstPair?pick(['特に'+r.worstPair+'。ここ、完全に他人行儀なのよ。','特に'+r.worstPair+'、まだ初対面同士の顔してるわよ。','特に'+r.worstPair+'。ここが一番の喧嘩どころよ。','特に'+r.worstPair+'。ここだけ別の現場なのよ。','特に'+r.worstPair+'。足並みが一番揃ってないのは、ここよ。'],2):null;
 // template fillers for the DAILY / BAND point lines
 const factStr=(()=>{const c=factCandidates();return c.length?pick(c,2):'全体のバランスは取れてる';})();
 // Weakest-axis wording gate (v24 S2): 「全体の方向がそろってない」 is an
 // ABSOLUTE failure claim, but it was selected by a RELATIVE test (the
 // unity axis merely being the weakest), so it fired next to praise on
 // outfits whose unity axis was 70+ (audit: 67/600 reviews). The
 // absolute phrase now fires only when unity is genuinely weak (<60);
 // at >=60 a relative growth framing is used, which cannot read as a
 // failure verdict. The closet review shares this construction, so the
 // consultation room is covered by the same single fix.
 const unityWeak=score.axes&&score.axes.style<60;
 const minusStr=minusPhrase||(r.worstPair?'特に'+r.worstPair+'の呼吸が合ってない':(unityWeak?'全体の方向がそろってない':pick(['一番の伸びしろは方向の揃い方','強いて言えば、方向の揃い方が次の一歩','粗らしい粗はないの。伸びしろは方向の揃い方'],2)));
 const fillT=tpl=>tpl.replace(/__HERO__/g,centerRef||'').replace(/__FACT__/g,factStr).replace(/__MINUS__/g,minusStr);
 if(tier==='rage'){
  const lv=offense.level,list=offense.list;
  if(lv===1){
   lines.push(pick(RAGE1_OPEN,1));
   lines.push(personaRant(list[0],false,pick,20));
   lines.push(pick(plainBase?RAGE1_CLOSE_PLAIN:RAGE1_CLOSE,3));
  }else if(lv===2){
   lines.push(pick(RAGE2_OPEN,1));
   lines.push(personaRant(list[0],true,pick,20));
   lines.push(list[1]?personaRant(list[1],false,pick,22):pick(RAGE2_EXTRA,22));
   lines.push(pick(RAGE2_CLOSE,3));
  }else{
   lines.push(pick(RAGE3_OPEN,1));
   lines.push(personaRant(list[0],true,pick,20));
   lines.push(list[1]?personaRant(list[1],true,pick,22):pick(RAGE3_MID,22));
   lines.push(list[2]?personaRant(list[2],false,pick,24):pick(RAGE3_MID,24));
   lines.push(pick(RAGE3_EXTRA,26));
   lines.push(pick(RAGE3_CLOSE,3));
  }
  return done(lines);
 }
 // DAILY relief pools take precedence at 85+ (the score bands stop at 84,
 // and a relieved outfit's praise is everyday love, not runway love). This
 // check must run BEFORE the standard flutter branch below.
 if(score.relief&&tier==='praise'){
  lines.push(pick(DAILY_PRAISE_OPEN,1));
  lines.push(fillT(pick(DAILY_PRAISE_POINT,2))+(heroMinor?(' '+heroRef+'も、脇でちゃんと効いてるのよ。'):''));
  lines.push(pick(DAILY_PRAISE_CLOSE,3));
  return done(lines);
 }
 if(score.relief&&tier==='flutter'){
  lines.push(pick(DAILY_FLUTTER_OPEN,1));
  lines.push(fillT(pick(DAILY_FLUTTER_POINT,2))+(heroMinor?(' '+heroRef+'も、脇でちゃんと効いてるのよ。'):''));
  lines.push(pick(DAILY_FLUTTER_CLOSE,3));
  return done(lines);
 }
 if(tier==='smitten'){
  // score 100 = MAX: she stops reviewing and speaks plainly, as an equal -
  // and still never confesses (see the SMITTEN voice rules above).
  const maxed=score.overall>=100;
  lines.push(pick(maxed?SMITTEN_MAX_OPEN:SMITTEN_OPEN,1));
  const fact=pick([...factCandidates(),priceAngle],2);
  const gush=[
   centerRef?('推しは'+centerRef+'ね。私も同じの欲しい……本気で言ってるよ。'):null,
   centerRef?('その'+centerRef+'、私にちょうだい。……冗談じゃなくて。'):null,
   fact+'。もう、褒める言葉が足りないよ。',
   '色も形も全部ツボなの。私の好み、盗み見た？',
   priceAngle+'。今日のあんた見て、ドキッとした。',
   'ねえ、この組み合わせ、簡単には思いつかないよ。あんた、すごいね。',
   centerRef?('その'+centerRef+'、選んだあんたの目がすごいの。……服の話だよ、服の。'):null,
   'ねえ、その一式、私にも選んで？　……お願い、真剣に。',
   'あんたのセンスに嫉妬してるの、私。プロなのにね。',
   centerRef?('その'+centerRef+'、近くで見せて。……もっと近く。'):null,
   centerRef?('推しは'+centerRef+'。……本当の推しは、言わない。察して。'):null,
   'ねえ、キミのセンスに惚れたの。……いえ、訂正は、しない。察して。',
   centerRef?('その'+centerRef+'、あんたが選ぶとこんなに輝くんだね。持ち主の目って、大事だね。'):null,
   'キミって人、もっと知りたいな。……服の話から、逸れすぎかな。ふふ。',
  ].filter(Boolean);
  const maxGush=[
   centerRef?('推しは'+centerRef+'……いえ、訂正。推しは、言わないの。察して。'):null,
   'すごいの、ほんとに。どこを見ても、すごいしか出てこない。',
   'ねえ、あんたのセンス、独占したい。……他の誰にも、見せたくないくらい。',
   centerRef?('その'+centerRef+'が主役？　違うの。今日の主役は、選んだキミだと思う。'):null,
  ].filter(Boolean);
  lines.push(pick(maxed?maxGush:gush,2)+(heroMinor?(' '+heroRef+'まで脇で効いてるなんて、抜かりないね。'):''));
  lines.push(pick(maxed?SMITTEN_MAX_CLOSE:SMITTEN_CLOSE,3));
  return done(lines);
 }
 if(tier==='flutter'){
  lines.push(pick(FLUTTER_OPEN,1));
  const fact=pick([...factCandidates(),priceAngle],2);
  const warm=[
   centerRef?('推しは'+centerRef+'ね。……私も欲しいくらいよ。内緒ね。'):null,
   centerRef?('その'+centerRef+'の選び方、センスが光ってるのよ。……ちょっと、ドキッとしたわ。'):null,
   fact+'。……ねえ、褒めすぎ？　自覚はあるわよ。',
   priceAngle+'。……キミ、今日は一段違うわね。',
   centerRef?('推しは'+centerRef+'。……と、それを選んだあんた。順番は内緒ね。'):null,
   'ねえ、その選び方。……あんたのそういうところ、もっと知りたくなるわね。仕事抜きで。',
   '褒めてるのは服だけじゃないのよ。……今のは、忘れて。',
  ].filter(Boolean);
  lines.push(pick(warm,2)+(heroMinor?(' '+heroRef+'まで脇で効いてるなんて、抜かりないわね。'):''));
  lines.push(pick(FLUTTER_CLOSE,3));
  return done(lines);
 }
 // v150 (CG-007 track 3, Q2 finalized): Mirei's preference verdicts.
 // Consultation voice only; personaT3VFor gates the zones (strong
 // praise at 85+, specific complaints in the scold bands) and picks
 // at most one entry whose signal this outfit actually carries.
 // Rage, relief, smitten and flutter all returned above, so a T3-V
 // never displaces them; with no signal the standard pools below
 // speak exactly as before. The entry's lines take the normal
 // consultation framing in done().
 if(closet&&typeof personaT3VFor==='function'){
  const t3v=personaT3VFor(items,score,tier,plusKind);
  if(t3v){ for(const l of t3v.lines)lines.push(l); return done(lines); }
 }
 // Mid-range bands (30-84, non-plain): a distinct voice per band.
 if(tier.startsWith('band')){
  const bp=BAND_POOLS[Number(tier.slice(4))][(score.cls==='dasai'||score.cls==='wild_fail')?'sharp':'std'];
  lines.push(pick(bp.open,1));
  lines.push(fillT(pick(bp.push,2)));
  return done(lines);
 }
 if(tier==='praise'){
  lines.push(pick(PRAISE_OPEN,1));
  const fact=pick([...factCandidates(),priceAngle],2);
  lines.push(centerRef?('推しは'+centerRef+'ね。'+fact+'。'+(heroMinor?heroRef+'も、脇でちゃんと効いてるのよ。':'')):(fact+'。'));
  lines.push(pick(PRAISE_CLOSE,3));
  return done(lines);
 }
 if(tier==='approve'){
  lines.push(pick(APPROVE_OPEN,1));
  const fact=pick([...factCandidates(),priceAngle],2);
  lines.push(centerRef?('中心は'+centerRef+'ね。'+fact+'。'+(heroMinor?heroRef+'も、脇でちゃんと効いてるのよ。':'')):(fact+'。'));
  return done(lines);
 }
 if(tier==='bored'){
  const bn=personaBand(score.overall);
  const quiet95=score.overall>=95;
  lines.push(pick(quiet95?BORED_QUIET95_OPEN:(bn?BORED_BAND[bn].open:((score.tier==='high'||score.tier==='lux')?BORED_OPEN_RICH:BORED_OPEN)),1));
  if(heroMinor){
   lines.push(pick([
    '効いてるのは'+heroRef+'ね。脇役の仕事はちゃんとしてるわよ。',
    heroRef+'が頑張ってるのは伝わるわよ。良い脇役ぶりじゃない。',
    '脇の'+heroRef+'は効いてるわよ。あとは服の見せ場待ちね。',
   ],2));
  }else if(heroRef){
   const boredPts=[
    '普段着としては、'+heroRef+'を中心にちゃんと回ってるわよ。清潔感も足りてるじゃない。',
    heroRef+'が真面目に働いてるのは分かるのよ。他がついてきてないだけで。',
    '中心の'+heroRef+'は悪くないのよ。周りが静かすぎるだけで。',
   ].filter(l=>!(noWeak&&/ついてきてない|静かすぎる/.test(l)));
   lines.push(pick(boredPts,2));
  }else{
   const cands=factCandidates();
   lines.push(cands.length?(pick(cands,2)+'のよ。普段着の出来としては申し分ないのよ。'):'破綻はどこにもないのよ。着る人を選ばない、優しい一式じゃない。');
  }
  // v40: the quiet95 closing stays (it carries the tier flavour -
  // hushed awe at a plain outfit this complete); every other bored
  // review ends on its ground line.
  if(quiet95)lines.push(pick(BORED_QUIET95_CLOSE,3));
  return done(lines);
 }
 if(tier==='exasperated'){
  lines.push(pick(EXASP_OPEN,1));
  lines.push(minusPhrase?minusPhrase+'。':(worstLine()||'一品ずつ見れば悪くないの。置き場所が喧嘩してるだけよ。'));
  return done(lines);
 }
 // scold (dasai): colder and more cutting than before, still below rage Lv1
 lines.push(pick(SCOLD_OPEN,1));
 lines.push(minusPhrase?minusPhrase+'。':(worstLine()||'色も形も、みんな別々の方向を向いてるのよ。まとめ役がいないじゃない。'));
 return done(lines);
}

// --- Stage B score stats (v38 zero-based model) ---
// PARAM_DEFS stays the INTERNAL axis list (battle detail reads
// score.axes); the result screen itself shows the model: the
// outfit's five FINAL stats (SUM displayed, rank from the mean)
// and nothing else - no breakdown rows (user decision: the total
// is computed from the stats, so the stats ARE the breakdown).
// Each row carries the combo delta marker (+N / −N) for that
// stat, so the player can verify base + combos = final per stat.
// Final means have NO ceiling here - a mean above 100 shows the
// actual uncapped sum, a full glowing bar and the S+ rank
// (outfitStatRank, a tier that exists only on this screen; raw
// item stats keep itemStatRank). A heavy clash can push a final
// sum below zero; the bar then renders empty and the sum shows
// as-is, so the arithmetic (Σ final / 25 = total) still reads
// off the screen exactly.
const PARAM_DEFS=[['luxury','高級感'],['appeal','単体の魅力'],['color','色・柄の相性'],['silhouette','シルエット'],['style','統一感'],['complete','完成度'],['indiv','個性']];
function renderParams(score){
 const box=byId('params');if(!box)return;box.replaceChildren();
 if(!score||!score.v2||!score.statFinal||typeof itemStats!=='function')return;
 // v148: label the block so the derivation reads top-down -
 // these rows are the five items' stat totals.
 const ph=document.createElement('div');ph.className='bonusHead paramHead';ph.textContent='ステータス（5アイテムの合計）';box.append(ph);
 for(const k of ISTAT_KEYS){
  const sum=score.statFinal[k];
  const mean=sum/5;
  const row=document.createElement('div');row.className='paramRow statRow';
  const s=document.createElement('span');s.textContent=ISTAT_LABELS[k];
  const bar=document.createElement('div');bar.className='paramBar';
  const i=document.createElement('i');i.style.width=Math.max(0,Math.min(100,mean))+'%';i.className=mean>100?'hi over':(mean>=80?'hi':'');bar.append(i);
  const b=document.createElement('b');b.textContent=sum;
  const rk=outfitStatRank(mean),bd=document.createElement('span');
  bd.className='istatRank'+(rk==='S+'?' sp':'');bd.textContent=rk;bd.style.background=ISTAT_RANK_STYLE[rk][0];bd.style.color=ISTAT_RANK_STYLE[rk][1];
  row.append(s,bar,b,bd);
  // v35.1: the delta marker slot is ALWAYS rendered (empty when
  // no combo touched the stat) with a fixed-width grid column,
  // so the label/bar/sum/rank columns stay aligned across rows.
  const mk=document.createElement('span');mk.className='istatBoost';
  const d=score.statDelta?score.statDelta[k]:0;
  if(d>0)mk.textContent='+'+d;
  else if(d<0){mk.textContent='−'+(-d);mk.className='istatBoost neg';}
  row.append(mk);
  box.append(row);
 }
}
// --- outfit radar (v42) ---
// The five FINAL stats as a pentagon radar, filled into BOTH
// result stages from finish(): Stage A carries it so the stats
// read in the result flow without opening the detail sheet (user
// directive 2026-11-25), and Stage B carries it above the stat
// rows - which is also the seat the closet consultation result
// renders through, so the consultation shows the same radar.
// The bold reference ring is the 500 line (the S boundary of a
// stat SUM): a combo-boosted stat past 500 pokes OUTSIDE the
// ring, which is what S+ looks like; S+ vertices and values take
// the accent colour. The plot scale adapts to the outfit
// (display max = max(600, largest final)) so the shape never
// crushes flat; the ring stays at its true 500 position on that
// scale. A value plots clamped at 0 (a heavy clash can take a
// sum below zero) while the printed sum stays as-is, exactly
// like the Stage B rows, so the arithmetic still reads off the
// screen. Display only - no scoring value is touched here.
function radarSVG(score){
 const keys=ISTAT_KEYS;
 const W=364,H=152,cx=182,cy=78,R=48;
 const maxV=Math.max(600,...keys.map(k=>score.statFinal[k]));
 const pt=(i,v)=>{const a=Math.PI*2*i/5-Math.PI/2;const r=R*Math.max(0,v)/maxV;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];};
 const poly=v=>keys.map((_,i)=>pt(i,v).map(n=>n.toFixed(1)).join(',')).join(' ');
 let s='<svg class="radarSvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="コーデのステータス">';
 s+='<polygon class="radarRingIn" points="'+poly(250)+'"/>';
 for(let i=0;i<5;i++){const p=pt(i,maxV);s+='<line class="radarSpoke" x1="'+cx+'" y1="'+cy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'"/>';}
 s+='<polygon class="radarRingS" points="'+poly(500)+'"/>';
 s+='<polygon class="radarPoly" points="'+keys.map((k,i)=>pt(i,score.statFinal[k]).map(n=>n.toFixed(1)).join(',')).join(' ')+'"/>';
 for(let i=0;i<5;i++){
  const p=pt(i,score.statFinal[keys[i]]),over=score.statFinal[keys[i]]>500;
  s+='<circle class="radarDot'+(over?' sp':'')+'" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(over?3.6:2.6)+'"/>';
 }
 for(let i=0;i<5;i++){
  const k=keys[i],a=Math.PI*2*i/5-Math.PI/2,dx=Math.cos(a),dy=Math.sin(a);
  const lx=cx+dx*(R+16),ly=cy+dy*(R+16);
  const anchor=dx>0.3?'start':dx<-0.3?'end':'middle';
  const nameY=ly+(dy<-0.8?-3:dy>0.5?5:-1);
  const sum=score.statFinal[k],d=score.statDelta?score.statDelta[k]:0,over=sum>500;
  let val='<tspan class="radarVal'+(over?' sp':'')+'">'+sum+'</tspan>';
  if(d>0)val+='<tspan class="radarDelta"> +'+d+'</tspan>';
  else if(d<0)val+='<tspan class="radarDelta neg"> −'+(-d)+'</tspan>';
  s+='<text class="radarName" x="'+lx.toFixed(1)+'" y="'+nameY.toFixed(1)+'" text-anchor="'+anchor+'">'+ISTAT_LABELS[k]+'</text>';
  s+='<text class="radarValT" x="'+lx.toFixed(1)+'" y="'+(nameY+12).toFixed(1)+'" text-anchor="'+anchor+'">'+val+'</text>';
 }
 return s+'</svg>';
}
function renderRadar(score){
 // v43: Stage A gave up its radar mount in the one-screen
 // curation (the cover photos keep the hero seat there); the
 // radar lives on Stage B only, which doubles as the closet
 // consultation seat, so consultations keep it too.
 // v46.1: RETIRED from the result flow - finish() no longer
 // calls this and the #stageBRadar mount is gone. The stat bars
 // (#params) carry the same five stats with numbers, ranks and
 // deltas, so the radar was a second read of the same data.
 // renderRadar/radarSVG stay here as retained code only.
 const html=(score&&score.v2&&score.statFinal&&typeof ISTAT_KEYS!=='undefined'&&typeof ISTAT_LABELS!=='undefined')?radarSVG(score):'';
 for(const id of ['stageBRadar']){const el=byId(id);if(el)el.innerHTML=html;}
}
function renderBonusChips(score,items){
 // v38: the chips list every fired combo as the stat effect it
 // granted. v148: identical labels are ONE diagnosis - the engine
 // stacks バランスの崩壊 up to three times for severity, so the
 // display merges them into a single chip with the combined
 // magnitude. An all-stat entry is a diagnosis magnitude, not
 // stat arithmetic (the v2 engine's combos never move the stats),
 // so it no longer claims a 全ステータス application; the colour
 // clash names the colours that are fighting (diagClashColors).
 const box=byId('bonusChips');if(!box)return;box.replaceChildren();
 const raw=(score&&score.combos)||[];
 if(!raw.length)return;
 const list=[];
 for(const c of raw){ const prev=list.find(x=>x[0]===c[0]&&x[1]===c[1]); if(prev)prev[2]+=c[2]; else list.push([c[0],c[1],c[2]]); }
 const head=document.createElement('div');head.className='bonusHead';head.textContent='組み合わせの診断';box.append(head);
 list.forEach(([label,stat,points],idx)=>{
  const c=document.createElement('span');c.className='bonusChip'+(points<0?' neg':'');c.style.animationDelay=(idx*90)+'ms';
  const signed=points>0?'+'+points:'−'+(-points);
  if(stat==='all'){
   let name=label;
   if(label==='色の衝突'&&items){ const cs=(typeof diagClashColors==='function'?diagClashColors(items):[]); if(cs.length>=2)name=label+'（'+cs.join('と')+'）'; }
   c.textContent=name+' '+signed;
  }else{
   const sl=(typeof ISTAT_LABELS!=='undefined'?ISTAT_LABELS[stat]:null);
   c.textContent=sl?label+'：'+sl+' '+signed:label+' '+signed;
  }
  box.append(c);
 });
}
// v148: the derivation note under the diagnosis chips - how the
// overall was reached, in plain words, naming the finding that
// weighed most (the colour clash names its colours). No new
// numbers and no internal terms: the overall comes from the five
// items' stats, weighed down by the diagnosis findings, and the
// balance layer can hold the total back entirely (balCaps).
function renderScoreFlow(score,items){
 const el=byId('scoreFlow');if(!el)return;
 if(!score||!score.v2){el.hidden=true;el.textContent='';return;}
 const negs=(score.combos||[]).filter(c=>c[2]<0).slice().sort((a,b)=>a[2]-b[2]);
 let top=null;
 if(negs.length){ top=negs[0][0]; if(top==='色の衝突'&&items){ const cs=diagClashColors(items); if(cs.length>=2)top='色の衝突（'+cs.join('と')+'）'; } }
 const capped=!!(score.balCaps&&score.balCaps.length);
 // v170 (debug No.006, partial adoption): the generic derivation
 // sentence is retired - the line keeps only the part that names
 // THIS outfit's heaviest finding, so the note reads as diagnosis,
 // not as a manual.
 if(top&&capped)el.textContent='今回は「'+top+'」が大きく響いて、点数の伸びが止まっています。';
 else if(top)el.textContent='今回は「'+top+'」が一番大きく響いています。';
 else el.textContent='大きな衝突はなく、実力どおりの点数です。';
 el.hidden=false;
}
function rarityText(s,sp){
 const data=typeof estimates==='undefined'?null:estimates[resultMode];if(!data)return '';
 const high=s.overall>=75,tail=data.hist.reduce((n,v,i)=>n+((high?i>=s.overall:i<=s.overall)?v:0),0);
 const events=[[s.overall+'点'+(high?'以上':'以下'),tail],...sp.map(k=>[k,data.special[k]||0])].sort((a,b)=>a[1]-b[1]);
 const [name,n]=events[0];return name+' '+(n>=10?'約'+(100*n/data.n).toLocaleString('ja-JP',{maximumFractionDigits:2})+'%':data.n.toLocaleString()+'回中'+n+'回');
}
// v29 sound kit: everything is synthesized through the one WebAudio
// context - no audio files. cue() stays the flip voice (pitch ladder
// by tier; SR+ add a harmonic, SSR adds a chime); tear / click / win
// are separate small voices. Sound obeys the sound toggle, haptics
// the vibrate toggle, and gentle() (quiet setting / reduced motion)
// silences the whole kit. Both toggles now default ON (state
// defaults above) - a player who never opens Mypage still gets the
// ceremony; a saved explicit OFF is respected via readState().
function acx(){if(!state.sound)return null;try{if(!audioContext)audioContext=new (window.AudioContext||window.webkitAudioContext)();if(audioContext.resume)audioContext.resume();return audioContext;}catch{return null;}}
function tone(freq,t0,dur,type,vol){const ctx=acx();if(!ctx)return;try{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'triangle';o.frequency.setValueAtTime(freq,ctx.currentTime+t0);g.gain.setValueAtTime(vol,ctx.currentTime+t0);g.gain.exponentialRampToValueAtTime(.0008,ctx.currentTime+t0+dur);o.connect(g);g.connect(ctx.destination);o.start(ctx.currentTime+t0);o.stop(ctx.currentTime+t0+dur+.02);}catch{}}
let lastCueAt=0;
function cue(tier){if(gentle())return;const nowCue=Date.now();if(nowCue-lastCueAt<70)return;lastCueAt=nowCue; // v47: rapid tap-flips never stack voices
 if(state.vibrate && tier>=2)navigator.vibrate?.(tier>=3?[35,40,80]:35);
 if(!state.sound)return;tone([260,392,523,784,1046][tier],0,.22,'triangle',.055);if(tier>=2)tone([523,784,1046,1568,2093][tier],0,.3,'sine',.028);if(tier>=3)sfxChime();} // v192: the ladder gains its fifth rung for UR
function sfxChime(){tone(1318.5,.02,.7,'sine',.05);tone(1975.5,.11,.8,'sine',.045);tone(2637,.2,.6,'sine',.02);}
// v142: cue()'s haptic half, split out - the SR/SSR flips now speak
// with the generated files (sound.js playFlipSE) instead of the
// synthesized ladder, but the hand still gets cue()'s buzz pattern.
function cueHaptic(tier){if(gentle())return;if(state.vibrate&&tier>=2)navigator.vibrate?.(tier>=3?[35,40,80]:35);} // v192: UR buzzes with the top pattern
function sfxTear(){if(gentle())return;if(state.vibrate)navigator.vibrate?.([16,30,22]);const ctx=acx();if(!ctx)return;try{const len=Math.floor(ctx.sampleRate*.38),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const src=ctx.createBufferSource();src.buffer=buf;const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=1.1;f.frequency.setValueAtTime(2600,ctx.currentTime);f.frequency.exponentialRampToValueAtTime(420,ctx.currentTime+.34);const g=ctx.createGain();g.gain.setValueAtTime(.14,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.38);src.connect(f);f.connect(g);g.connect(ctx.destination);src.start();}catch{}}
let lastClickAt=0;
function sfxClick(){if(gentle()||!state.sound)return;const nowClick=Date.now();if(nowClick-lastClickAt<45)return;lastClickAt=nowClick;if(typeof playSE==='function'&&playSE('se-tap'))return;tone(720,0,.05,'triangle',.03);} // v142: the generated tap (trimmed ElevenLabs take) replaces the synthesized blip - the synth stays only as the no-file fallback (widget / missing asset)
function sfxWin(){if(gentle()||!state.sound)return;[523.25,783.99,1046.5].forEach((f,i)=>tone(f,i*.11,.5,'triangle',.05));}
// v47 voices (roadmap P1): the kit covers the whole event map
// thinly - score settle, matching start / found, battle defeat
// (short and low, per the benchmark: defeat stays fast and
// faint) and draw. All synthesized through tone(), all at or
// below the kit's existing gain levels.
function sfxSettle(){if(gentle()||!state.sound)return;tone(659.26,0,.16,'sine',.038);tone(523.25,.08,.26,'sine',.032);}
function sfxMatch(){if(gentle()||!state.sound)return;tone(392,0,.14,'sine',.032);tone(523.25,.1,.16,'sine',.028);}
function sfxFound(){if(gentle()||!state.sound)return;tone(783.99,0,.14,'triangle',.042);tone(1046.5,.08,.22,'sine',.032);}
function sfxLose(){if(gentle()||!state.sound)return;tone(392,0,.2,'triangle',.036);tone(311.13,.11,.3,'triangle',.03);}
function sfxDraw(){if(gentle()||!state.sound)return;tone(523.25,0,.18,'sine',.03);}
// v22 mode-leak fix (item F): a saved outfit's identity is its code AND
// its mode. Before v22 the star lookup matched the code alone, so the
// identical code drawn in the other mode showed as already-saved and
// un-starring it deleted the other mode's entry. Save/share/poster all
// key off resultMode (the mode captured when the shown outfit was
// drawn), never the live toggle, so switching modes between the draw
// and the action cannot leak one mode's outfit into the other.
// v73: star identity is the outfit code alone - the unified pool
// makes the same code the same outfit everywhere (the v22 mode key
// only separated the two retired tracks). Legacy entries keep
// their stored mode field, which the v73 migration normalizes.
function starIndex(code,mode){return state.stars.findIndex(x=>x.code===code);}
function starHas(code,mode){return starIndex(code,mode)>=0;}
// v58: the favorite button wears baked-label art (お気に入り), so the
// saved state needs its own visible signal - a .favSaved ring on the
// art (style.css). The DOM text still toggles ★/☆ for the widget
// build (CSS buttons) and the accessible name.
function syncFavArt(){const f=byId('favorite');if(!f||!f.classList)return;if(starHas(current,resultMode))f.classList.add('favSaved');else f.classList.remove('favSaved');}
function toggleFavorite(){const i=starIndex(current,resultMode);if(i>=0)state.stars.splice(i,1);else{const items=selected(),sc=scoreLook(items);state.stars.unshift({code:current,mode:resultMode,score:sc.overall,title:titleFor(items,sc)});}state.stars=state.stars.slice(0,30);save();setBtnText(byId('favorite'),i>=0?'☆ お気に入り':'★ 保存済み');syncFavArt();refreshRecords();if(typeof playSE==='function')playSE('se-heart');} // task001: favorite
function resultExtras(items,s){
 // rage visual accent: heat the review block (and the persona badge) when
 // Mirei is angry - Lv1 warm edge, Lv2 hot, Lv3 red-hot frame.
 const rf=byId('reviewFull');
 if(rf){
  const off=(s&&s.v2&&s.reasons)?personaOffense(items,s):null;
  const lv=off?off.level:0;
  const loveTier=!lv&&(s&&s.v2&&s.reasons)?personaTier(s,null):'';
  rf.className=lv?('rageLv'+lv):(loveTier==='smitten'?'smittenLove':loveTier==='flutter'?'flutterLove':'');
  const det=rf.parentElement;
  if(det&&det.classList){det.classList.remove('rage1','rage2','rage3');if(lv)det.classList.add('rage'+lv);}
  // Emotion FX plan (2026-11-24): smitten -> gentle pink hearts, flutter ->
  // a few small hearts, rage Lv2 -> short screen shake, Lv3 -> shake + red
  // vignette pulse. No FX for praise/bored/scold/band tiers. game.js
  // finish() fires this only for a fresh draw (showEffects), never when a
  // shared/restored result is merely displayed.
  fxNow=lv>=3?{shake:3}:lv===2?{shake:2}:loveTier==='smitten'?{hearts:'hearts'}:loveTier==='flutter'?{hearts:'heartsSoft'}:null;
 }
 // v60: her face (the review badge icon + the portrait beside the
 // review) follows the same classification this block just made.
 setMireiResultFace(items,s);
 const total=sumPrice(items),sp=specials(items,s),title=titleFor(items,s);
 // Closet result differentiation (v13): a consultation must not look like
 // a draw result - it gets the 相談室 header mark, the fromCloset accent
 // and a consultation title.
 // v40 slimming (user directive 2026-11-25): the result carries ONE
 // title - the gold 称号 on Stage A (game.js gachaStageApply) - so the
 // Stage B honors line no longer repeats it: gacha shows the special
 // honours only, the closet keeps its 相談室 label plus the title.
 // The chance-percentile line is gone from result screens entirely
 // (rarityText survives only inside the share poster).
 const isCloset=reviewSource==='closet';
 const cm=byId('closetMark');if(cm)cm.hidden=!isCloset;
 const rt=byId('resultTitle');if(rt)rt.textContent=isCloset?'相談室のコーデ':'今回のコーデ';
 const resEl=byId('result');if(resEl){if(resEl.classList)resEl.classList.toggle('fromCloset',isCloset);else resEl.className=isCloset?'fromCloset':'';}
 byId('honors').textContent=(isCloset?['ミレイの相談室',title,...sp]:sp).join(' · ');
 byId('posterArea').replaceChildren();if(posterUrl){URL.revokeObjectURL(posterUrl);posterUrl='';}
 byId('moreResult').hidden=false;
 // task027: the お気に入り button is retired (the 40-entry history is
 // the way back; state.stars data is untouched). In its place the
 // gacha result carries the doorway into the room consultation -
 // shown on gacha results only, never on a closet judging itself.
 {const cb=byId('consultBtn');if(cb)cb.hidden=isCloset;}
 const drawn=!!pendingRecord;let record='';
 if(drawn && pendingRecord==='draw'){
  if(state.count&&s.overall>state.high)record='自己最高得点！';
  else if(state.count&&s.overall<state.low)record='自己最低得点！';
  state.high=Math.max(state.high??0,s.overall);state.low=Math.min(state.low??100,s.overall);
  state.max=Math.max(state.max??0,total);state.min=Math.min(state.min??Infinity,total);
  eventLog('completed',{mode:resultMode,ids:items.map(x=>x.id),brands:items.map(x=>x.brand),score:s.overall});const pack=verdict(items)[0];state.packs[pack]=(state.packs[pack]||0)+1;for(const x of items)if(productLink(x))eventLog('product_impression',{id:x.id});state.count++;state.ssr+=items.filter(x=>rank(x)===3).length;state.ur=(state.ur||0)+items.filter(x=>rank(x)===4).length;if(pack==='supergod')state.supergod=(state.supergod||0)+1;else if(pack==='god')state.god++;else if(pack==='brand')state.brandpack=(state.brandpack||0)+1;
  for(const x of items){const id=x.id||x.source;state.found[id]=(state.found[id]||0)+1;}
  if(!state.titles.includes(title))state.titles.push(title);
  state.recent.unshift({code:current,mode:resultMode,title,score:s.overall});state.recent.length=Math.min(state.recent.length,40);spendGuarantee();save();
 }
 // v58: the link-duel (対決) readout is gone with the feature - the
 // record line keeps only the personal-best / personal-lowest notes.
 byId('challengeStatus').textContent=record;pendingRecord='';refreshRecords();
}
// Fire the emotion FX planned by resultExtras (see fxNow). Hearts reuse
// game.js's existing particle field via celebrate(); the shake / red
// vignette are cheap CSS classes on <main> / a fixed overlay - no layout
// changes, no new assets. Called by game.js finish() for fresh draws only.
function firePersonaFx(){
 const fx=fxNow;fxNow=null;if(!fx)return;
 if(fx.hearts&&typeof celebrate==='function')celebrate(fx.hearts);
 if(fx.shake){
  const m=document.querySelector('main');
  if(m&&m.classList){m.classList.remove('fxShake2','fxShake3');void m.offsetWidth;m.classList.add(fx.shake>=3?'fxShake3':'fxShake2');setTimeout(()=>m.classList.remove('fxShake2','fxShake3'),750);}
  if(fx.shake>=3){const v=document.createElement('div');v.className='fxRagePulse';v.setAttribute('aria-hidden','true');document.body.append(v);setTimeout(()=>v.remove(),950);}
 }
}
// --- Catalog (図鑑): lazy render, acquired-first, search + incremental paging ---
let bookShown=50;
// v179 (pro-audit C6): the catalog filter is two independent chip
// axes - ownership (all / acquired / missing) and the ladies /
// mens display tag (all / tagL / tagM) - replacing the single
// native select that mixed the two axes in one control. The axes
// compose (acquired ladies pieces is a view now), and both open
// on すべて (the v170 / debug No.008 default stands).
const bookAxes={own:'all',tag:'all'};
function bookAxesNow(){
 // Test harnesses still drive the retired select's stub; the
 // live page has no such element and reads the chip state.
 const sel=byId('bookFilter');
 if(sel&&typeof sel.value==='string'&&sel.value){
  if(sel.value==='tagL'||sel.value==='tagM')return{own:'all',tag:sel.value};
  if(sel.value==='acquired'||sel.value==='missing')return{own:sel.value,tag:'all'};
  return{own:'all',tag:'all'};
 }
 return bookAxes;
}
function paintBookSegs(){
 const own=byId('bookOwnSeg'),tag=byId('bookTagSeg');
 if(own)for(const b of own.children)b.setAttribute('aria-pressed',String(!!(b.dataset&&b.dataset.own===bookAxes.own)));
 if(tag)for(const b of tag.children)b.setAttribute('aria-pressed',String(!!(b.dataset&&b.dataset.tag===bookAxes.tag)));
}
function resetBookAxes(){
 bookAxes.own='all';bookAxes.tag='all';paintBookSegs();
 const sel=byId('bookFilter');if(sel)sel.value='all';
}
function wireBookSegs(){
 const own=byId('bookOwnSeg'),tag=byId('bookTagSeg');
 if(own)for(const b of own.children)b.onclick=()=>{bookAxes.own=(b.dataset&&b.dataset.own)||'all';paintBookSegs();renderBook(true);};
 if(tag)for(const b of tag.children)b.onclick=()=>{bookAxes.tag=(b.dataset&&b.dataset.tag)||'all';paintBookSegs();renderBook(true);};
 paintBookSegs();
}
function bookData(){
 const axes=bookAxesNow();
 const q=(byId('bookSearch').value||'').trim().toLowerCase();
 const list=[];
 catalog.forEach((group,s)=>group.forEach(item=>{
  const n=state.found[item.id||item.source]||0;
  if(axes.own==='acquired'&&!n)return;
  if(axes.own==='missing'&&n)return;
  // v73: tag filters list every piece carrying the display tag,
  // owned or not (the row still shows the owned state).
  if(axes.tag==='tagL'&&(typeof genderTagOf!=='function'||genderTagOf(item)!=='L'))return;
  if(axes.tag==='tagM'&&(typeof genderTagOf!=='function'||genderTagOf(item)!=='M'))return;
  if(q&&!(item.brand+' '+item.name).toLowerCase().includes(q))return;
  list.push({item,slot:s,n});
 }));
 return list;
}
// v73: the catalog is one unified collection (the v52 MEN/WOMEN
// tracks are retired), so progress is a single overall count plus
// the per-rarity breakdown.
function bookCountsText(){
 let c=0;catalog.forEach(g=>g.forEach(()=>{c++;}));
 const per=tiers.map((t,ti)=>{let oo=0,cc=0;catalog.forEach(g=>g.forEach(x=>{if(rank(x)===ti){cc++;if((Number(state.found[x.id||x.source])||0)>0)oo++;}}));return t+' '+oo+'/'+cc;});
 return '収集中 · 全体 '+foundKinds()+'／'+c+' · '+per.join(' · ');
}
// v146 (build-queue #6, first half): every catalog piece carries a
// 図鑑 number - its 1-based position in the book's own order (the
// catalog array order the すべて view renders in). The number is
// the piece's public identity even while unowned: an unowned piece
// shows as a ？？？ card (silhouette photo, brand / name hidden)
// with only its price and number visible, and opens a ？？？
// detail sheet on the same terms (see openDetail).
let bookNoMap=null;
function bookNoOf(item){
 if(!bookNoMap){bookNoMap=new Map();let n=0;catalog.forEach(g=>g.forEach(x=>{bookNoMap.set(x.id||x.source,++n);}));}
 return bookNoMap.get(item.id||item.source)||0;
}
function bookNoLabel(item){return 'No.'+String(bookNoOf(item)).padStart(4,'0');}
function bookNoEl(item){const s=document.createElement('span');s.className='bookNo';s.textContent=bookNoLabel(item);return s;}
function renderBook(reset){
 if(!bookActivated)return; // never build DOM before the catalog view is first opened (v15)
 if(reset)bookShown=50;
 byId('bookCounts').textContent=bookCountsText();
 const list=bookData(),book=byId('book');book.replaceChildren();
 if(!list.length){
  // v175 (pro-audit C5): the empty catalog is a designed state -
  // illustration, one line, and the next action (reset the
  // conditions, or go draw when nothing is owned yet), centred
  // across the grid instead of two bare lines in the corner.
  const noAcquired=bookAxesNow().own==='acquired'&&!foundKinds();
  const wrap=document.createElement('div');wrap.className='emptyState';
  wrap.append(emptyArtEl(noAcquired?'closet':'search'));
  const p=document.createElement('p');p.className='emptyMsg';p.textContent=noAcquired?'まだ獲得した商品がありません。':'条件に合う商品がありません。';wrap.append(p);
  const act=document.createElement('button');act.type='button';act.className='emptyAct';
  if(noAcquired){act.textContent='ガチャを引く';act.onclick=()=>{if(typeof showView==='function')showView('gacha');};}
  else{act.textContent='条件をリセット';act.onclick=()=>{const s=byId('bookSearch');if(s)s.value='';resetBookAxes();renderBook(true);};}
  wrap.append(act);book.append(wrap);
 }
 for(const e of list.slice(0,bookShown)){
  // v84: an unowned memorial piece is a silhouette teaser only -
  // no name, no price, and the detail sheet stays locked (the
  // photo and the shop link stay hidden until Mirei hands the
  // piece over). Owned memorial pieces render as normal rows.
  if(typeof isMemorialItem==='function'&&isMemorialItem(e.item)&&!e.n){
   const d=document.createElement('button');d.className='bookItem memorial locked';d.type='button';
   const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='';img.src=e.item.img;img.className='silImg';crImg(img,e.slot);
   const thumb=document.createElement('span');thumb.className='thumbStage';thumb.append(img); // task020: stage mini-card thumb
   const tx=document.createElement('span');tx.className='bookTx';
   const b=document.createElement('b');b.textContent='？？？';
   const nm=document.createElement('span');nm.textContent='？？？';
   const meta=document.createElement('small');meta.textContent=labels[e.slot]+' · 未獲得';
   tx.append(rarEl(e.item),b,nm,bookNoEl(e.item),meta);
   d.append(thumb,tx);
   book.append(d);
   continue;
  }
  // v146: an unowned piece is a ？？？ card - silhouette photo,
  // brand and name hidden, price and 図鑑 number visible. The
  // detail sheet opens on the same terms (see openDetail).
  if(!e.n){
   const d=document.createElement('button');d.className='bookItem unknown rk'+rank(e.item);d.type='button';
   // v185 (pro-audit C3): the thumb carries the category
   // silhouette (silhouetteEl), not the blacked-out photo.
   const thumb=document.createElement('span');thumb.className='thumbStage';thumb.append(silhouetteEl(e.slot,'silShape bookSil'));
   const tx=document.createElement('span');tx.className='bookTx';
   const b=document.createElement('b');b.textContent='？？？';
   const nm=document.createElement('span');nm.className='bookName';nm.textContent='？？？';
   const meta=document.createElement('small');meta.textContent=yen(e.item.price);
   tx.append(rarEl(e.item),b,nm,bookNoEl(e.item),meta);
   d.append(thumb,tx);
   d.onclick=()=>openDetail(e.item,e.slot,e.n,d); // v186 (task032): the card hands itself over for the shared-element flight
   book.append(d);
   continue;
  }
  // v146: (end of the unowned card)
  const d=document.createElement('button');d.className='bookItem rk'+rank(e.item)+((typeof isMemorialItem==='function'&&isMemorialItem(e.item))?' memorial':'');d.type='button';
  const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='';img.src=e.item.img;crImg(img,e.slot);
  if(isModelPhoto(e.item)&&img.classList)img.classList.add('noMultiply');
  const thumb=document.createElement('span');thumb.className='thumbStage';thumb.append(img); // task020: stage mini-card thumb
  const tx=document.createElement('span');tx.className='bookTx';
  const b=document.createElement('b');b.textContent=e.item.brand;
  const nm=document.createElement('span');nm.className='bookName';nm.textContent=displayItemName(e.item.name);
  const meta=document.createElement('small');meta.textContent=yen(e.item.price); // v124 (task028): the catalog card face is name / price / rarity only - slot, owned count and tag chips live in the detail sheet
  tx.append(rarEl(e.item),b,nm,bookNoEl(e.item),meta);
  const tr=tagRowEl(e.item);if(tr)tx.append(tr);
  if(hasUnseenNew(e.item)){const nb=document.createElement('span');nb.className='newBadge';nb.textContent='NEW';tx.append(nb);}
  d.append(thumb,tx);
  d.onclick=()=>openDetail(e.item,e.slot,e.n,d); // v186 (task032): the card hands itself over for the shared-element flight
  book.append(d);
 }
 const more=byId('bookMore');
 more.hidden=list.length<=bookShown;
 more.textContent='もっと見る（残り '+(list.length-bookShown)+' 件）';
}
// Style/system tag chips for selection-time display (closet picker, slot
// rows, catalog list): the item's primary 系統 (names[style]) plus its
// pattern / material tags from the same attrChips vocabulary the detail
// sheet uses - no new taxonomy, capped at 3, data order preserved.
// v76: the v73 gender display tag (レディース / メンズ) rides at the
// SAME priority as the style chip on card surfaces too (user call,
// 2026-11-27: it matters as much as the style) - it takes the slot
// right after the style name, inside the same cap of 3. Untagged
// items (the large majority) are unchanged.
function styleChips(item){
 const chips=[];
 if(typeof names!=='undefined'&&names&&names[item.style])chips.push(names[item.style]);
 if(typeof genderTagOf==='function'){
  const gt=genderTagOf(item);
  if(gt==='L')chips.push('レディース');
  else if(gt==='M')chips.push('メンズ');
 }
 if(typeof attrChips==='function'){
  for(const c of attrChips(item)){
   if(/^(柄|素材)：/.test(c))chips.push(c.replace(/^(柄|素材)：/,''));
   if(chips.length>=3)break;
  }
 }
 return chips.slice(0,3);
}
function tagRowEl(item){
 const chips=styleChips(item);
 if(!chips.length)return null;
 const row=document.createElement('span');row.className='tagRow';
 // v80: the gender chip is its own pill with its own tint
 // (gL pale pink / gM pale blue) so it reads apart from the
 // style chip at a glance - never merged into another label.
 // v181 (pro-audit B1): the chips are text-only now - the clipart
 // icon that used to ride inside them (CR_STYLE_ICON) spoke a
 // different visual language from every other chip in the game
 // (the detail sheet's attr chips are text-only too).
 for(const c of chips){const t=document.createElement('span');t.className='tagChip'+(c==='レディース'?' gL':c==='メンズ'?' gM':'');t.textContent=c;row.append(t);}
 return row;
}
// Rarity label element in the gacha cards' colour language (C, v13):
// N #A8A8B8 / R #5FB8FF / SR #D987FF / SSR #FFC94D (see .rar in style.css;
// task013: --rar-* is the single source, N unified to #A8A8B8).
// task020: multiply fallback. The stage photo blends with
// mix-blend-mode:multiply, which only works for white-background
// product shots. Model-worn photos sink under multiply, so those
// items render with .noMultiply (plain blend).
// v177 (pro-audit R3): the seed list is replaced by the completed
// photo-type audit (rounds 1+2, all 1,415 items classified by
// ぽぽ, 2026-12-01/02 - design/checker-incoming/photo-type-audit-*):
// every catalog item the audit calls "model" is in the set below
// (436 of the current 1,339), so model shots keep their own tone
// on every surface instead of sinking under the multiply, and
// the grid's photo tone stops depending on a 3-item seed.
const MODEL_PHOTO_IDS=new Set(['p00876506fb32b2f1','p0107aee59e0ffd13','p0218dae121ab2b1f','p0289bae4215d9e01','p02cc926570267510','p03621a590f76f5f0','p03ba770d691641b4','p05d537fabb6e5046','p05fdcbfd8a5ab94f','p0611d0b700562cd8','p065c9940c83fad05','p06b1cc3a109aecc0','p07b79463a4375978','p07c0182937f8249e','p07f37ea2dd18104d','p0858ef49cc00726e','p08b0973993e83efd','p0a7a8b4cf9852944','p0a941533f130cab3','p0b0bf5926d6ee045','p0b27d24d01df0463','p0c11bc41740eb93d','p0e21fc4ce1a88121','p0e452d0e4060ed80','p0e9376c507e6547d','p0f1c093c749b5f9e','p0f423742d4bb139e','p0f5d68cc1a2e5517','p0f6c376339c56672','p10dc79584c8435f9','p10f825231adb03bf','p110d0aa9631e2903','p1160b94d8c3a14ec','p116daf0c0b6b9308','p12d5dde0f72a5ff7','p1507307db812be05','p1536b1e93e30fbc7','p15779498038d1cdb','p163d51036a055dcb','p16471122772c84c2','p183daa9bd72a357a','p19b6f9eb3887381e','p19c3fc8e1f7f386c','p1a52b7c27d34926e','p1c1b6646c8c69206','p1d3a0df1ac6a0c10','p1d7be5d0f80ae9e0','p1df5833ec7539da8','p1e5e43b879cbe265','p1f0213b833494410','p1f166e32a1079e91','p1f71608caeb4066d','p1f91fa26ecd7e462','p1fdd0461b5cbcdd8','p20803fd0ce262fc7','p208a5aaab43950d6','p20c7794e486e0e1b','p211b2c3512f4b1eb','p21a515f2bca1d74b','p2294a7032b3b33b9','p22f8dcc6b3a58fab','p231fc434bc002cc8','p24ff0f6568284d2f','p2505dc581a80a9c1','p25903f40c40e28df','p264ba8d696012b0c','p2713e95079d6a9c3','p2805d5aa915363c3','p28ca00debb12d873','p2a913f0305c63ec0','p2b97e9759ebb578b','p2cbfe1c7507a984d','p2d5e3ca9a855a724','p2dc9c0dc66d5293b','p2eebbfa1d314ad46','p2fa7b952e1df90fb','p30394d4c1f1b6e81','p307273f64f4f9da6','p309a6b8e92c139e6','p344bdc0c3393a8a7','p34dcba3269d6d8a5','p35b0e71e82c884cf','p36c52e07f3eee71e','p3a7142b5f3135a32','p3b26f5164c09f71a','p3b854b8fabdba24b','p3bad3ed7944a36fc','p3cf53f725cec985f','p3d994286a2c39ce0','p3f3e90da56750953','p3f42a1e7e86e7f72','p3fb789036a45ae6b','p3fbd2e752a543a54','p3ff8e7a5d3c46147','p40766913747a591e','p424002e93809ef5d','p42818669655d7be6','p430d0c3a8c94e5fa','p43404e21ddd2dbb7','p435f1a8433a687ea','p4390a0729b90a7fe','p441aead2c0901550','p4531ae72b32fe1ac','p464636b521270bc5','p46d3d2c89977c565','p484d70b62ff78dca','p499edc34d5153110','p49f98d8e7b2b8f8c','p4a4c357161684193','p4a535277bbe82463','p4ae76aa4845ccb9a','p4b08b73e07025172','p4b8f44ba7c6c3631','p4c472ce701959855','p4cb1659b87f82c7a','p4d8d34dd6e475fb4','p4ea74bd71a0227ea','p4f09abda00580e30','p4f292e122410f1f4','p4f2a564dff213465','p506e92fe2085d1c1','p50fed478690f06db','p5111a836c0675869','p51dcce5226343cd3','p52122a70c61e0a2d','p52253b651341b5e5','p522de0ff956bddec','p53541b8427c58296','p5427b2a56d0a891e','p5467b8b4a4914d47','p54cb3b9b26728ae6','p54d42735155b01e9','p561857457f8c4c54','p567bbb3af3b0b067','p577e7669b60d8897','p57dd158eafd0bb6b','p58aafac742bfcfc7','p5912a370489d3f56','p598041d213707270','p59fcca89200a53d1','p5a08188a36eb3295','p5a844b1a44d633ba','p5b42a495a4f14c5b','p5c64ab63d1002bf0','p5c95af8bd3c7bb55','p5cb6a5d0374a45e9','p5d60d880167110d7','p5da09eb137d523d6','p5da49a1becaef014','p5de128931defd60e','p5dff8e78105b5365','p5e37e5645311b9f9','p5e4f11a713a2a067','p5e8cc6445d6fca74','p5eee2955bf6a6f9e','p5f0a9722d03ebf3f','p5f511588ae688039','p5fb382cd04ace854','p6079b6e57da188f1','p61a72c32fff58153','p61aac7c50f93fc35','p625d6e71e7750ea9','p62c2362b4ad019cf','p62e05c25b5b72172','p62e3a11beeb0065b','p6311a103cf62a5ac','p63c6656a44ca1fc4','p6439edec3925b755','p64594bfa6d70d41a','p65b8338b2946e0d5','p660984cfb1fa9c04','p6693d36138e36150','p66af52d5c900add5','p66b5952837d24501','p66be4b6d76266366','p66da5dc47199cfce','p66e0a157c8653169','p67f0714ac7988a50','p682d8b7e1f1fa46c','p6847b9b24d19a217','p6848e3c79617241c','p68c1fc64a93b4b89','p690f7aa66fd7ffb7','p6931caeed79c5754','p6971249b5980b8c6','p69fa596c35a8d587','p6a3f5226f893d37b','p6a5e0c8cfbd0047c','p6b5ee5430bd7afa5','p6beaf3b9d60a73bc','p6cc52865c0359fa1','p6e364dab652b33f8','p6e399ff5eae17c9e','p6f8c33a2d24372b0','p706ac54630731cc0','p7095f0607c0c434e','p721dee651d4a2cb7','p73231ea60d28903b','p73925d7f188c4066','p7482859c22221997','p74b8d62a29d530b9','p75ffe3230ee67d37','p78a8386c27aac3dd','p79a9af8b9fe88a53','p79c0e17bd325bcf2','p7a04182203478f53','p7a353ef3e1249732','p7a42c7cf7cd3a73f','p7abeca5a8339d014','p7b6f45b515249e22','p7b89831abb68ec45','p7c72fc3b48d3d272','p7c75e715f555346d','p7d58cfd6a703e7a1','p7e29b2c459ec32ae','p7e4a6a17c83f2e79','p7f7273cdcd87615c','p809960237932fb85','p80a51b6bc71bb0ef','p80c57080fc6074c4','p82e7523aed7e9290','p8593707b5da41eba','p85d58e7414951f24','p863fa763eb50d3fe','p86acd886c25aa487','p872cdbb52e9d6a70','p876fe310fca8d253','p87c22c074b50d0f9','p88197f2d0470c5a7','p88a12d507bdbb452','p895177a5afa9b4c3','p89d08dbfee61742e','p8a08db570c3baaa0','p8a963df9dac20377','p8b09bbee78ea01fc','p8b3091c660ac3f4a','p8cbaa83418081c62','p8d353af7c9a0f0ef','p8d4e53d0761d4329','p9043c513e87adadc','p90ee12e1285feb5f','p91ad4fddde7df0eb','p924c22bb282de514','p926f030572a58961','p932e7e668a231af0','p93fb39965e804254','p9447ffb4db0c5c94','p94db6a03cd3876f2','p951609fbf3db0727','p953a103cd8785a16','p95654b552a3fd6a3','p97b05b1ebd151090','p97bdf56fc97f3523','p9846e771b41ed03c','p985c929c752010a0','p99b541af6d5b4eb3','p9a0ff0828ae7cf17','p9a3ff7e0658b7f83','p9a423a6f3e049791','p9a9cd276aafff9e4','p9b452dc61223cd7b','p9b8932cdb338f5fd','p9b97589abba1c440','p9bbae4b9a52ee20f','p9bf1a0bd4c3d55fe','p9c1d62c9a1a9c164','p9cda1081bf0fbb07','p9d2a5cf15effb2d1','p9d4ba9282fe0f54d','p9d6afc30a89dc45b','p9d8dafd86718fe51','p9e892e4cad457d6c','p9f056d53e164e585','p9f2b11bcfdee7897','p9f312bcb34bd1cc0','p9f89295d347bbc75','p9f91bf019206689b','p9f9c752ee4306ccd','p9fcea116339b2f21','pa0753107708fcd14','pa0acfcbd17154383','pa10025199313f820','pa166e046ba0543a1','pa19cf39962622e78','pa1f026c390e46a3f','pa5da799f564efd73','pa6424948dd1282ab','pa64608049e94e19a','pa6c332456ebc6084','pa71c1af6d326a011','pa773f2665b5fafaf','pa789e7df379db60c','pa88993f3584a4c85','pa89ad632cca8e48d','pa8b174377f0fe9eb','pa95d089f05c468dd','pa974f233a825c73b','paa1c790f20f0387e','pad05194311c117ea','padc9f7d763d09844','paf77a0a16a465b0b','paffd23b9725abdee','pb14021984f47e761','pb15534d95902b4e9','pb1a2b91ce3db06e6','pb1b2f92a2afa021c','pb1d378eb00608c81','pb1dd0678723bda24','pb2da26c9475f5875','pb2f7c0a8fdd0061d','pb4a30d8faff8847e','pb4ae7fe39526e258','pb5357282f5f81a0a','pb5560a1560a3fcb8','pb5660da5164ab296','pb5cbfacc1051d865','pb5f699b23bb82a27','pb645c037076b1327','pb64f7f6ba8903153','pb77f7b2e12572416','pb8d1ddcf9478f297','pb9a2cd02168fce00','pbb1e479902f24815','pbd468f1ac03a1e3b','pbe12701cb2ededd5','pbe994ca6cc56d753','pbeaa3290d0ea1b1f','pbefdecdff1ceb05e','pbf383b313aa670d7','pbfd4baed0f646e9a','pc111746c83e53bf2','pc1137849ae17312d','pc11a7bbb14f826a9','pc12944e69f32a895','pc1680ad366540141','pc1ca9b108bae86f5','pc24637845dea4912','pc2732fdcd907479b','pc2a0d8c52c0bd141','pc3a809b63e4714d7','pc3bcd5e1e8ed0714','pc3e9036ccb32f2d5','pc469bf40dbe814d0','pc497787251deacb8','pc574f6d9e2dd93f8','pc59ada10cfd760c5','pc5aec8155b4a5102','pc5f0b2574f5946e8','pc6072e1bb9fd8e3b','pc623cf2d9f077f72','pc7aae20f2d202171','pc8bb6be4a91a1867','pc969fcf8d87785c9','pca2760b6b5485e16','pca4c3b7f18052b64','pcaeffa2503aa3556','pcb45adde735a37ce','pcb77d78680a8f505','pcbf96f293cd446d9','pcc49ef9df6028cea','pcc7f92713ae080e2','pccecab2e881319a7','pcdd3d19353988bd9','pcdeca0c2f05e3dfc','pce6a677c80e87de8','pcfc81636f65eec50','pd059493b2b613b55','pd0640b484a8c5b48','pd114a0ef4e6b4e73','pd1b3d45ac8962223','pd1b5c9df5785001f','pd1c20e746795d1d9','pd204577415f66e3e','pd442311549b9de15','pd4d4e24a3fc21894','pd51da9825312542d','pd58db8e51d686bce','pd5c77a64d52bb80a','pd610f5b3ed91c7b3','pd7388720cde486f4','pd7eef0743b178b41','pda9f3cea6ebf40ed','pdc141929a7993121','pdd154746d72c2057','pddb88420b38c83a0','pde2788930797af35','pde8a22ea7b9b3d48','pdfb7d96d31e6ce5c','pdfbabe0fc3242cc9','pdfcac9ad04cb21d0','pe01155c06e3b6a57','pe129e20f9e29fa4a','pe1702a211ac6a93d','pe192ccdf8787a9f2','pe241dee9a32de085','pe2881546718dcf02','pe2d0a9588158dcad','pe2f63c1d05146b9a','pe34af962aa6d6587','pe391790a24eb3586','pe4964bb9db8d827e','pe51a5e69ef523f72','pe5da3d1cefb44338','pe670ec61bad0f01a','pe69f9899377bd294','pe6d2387981efdeef','pe6d4f9afaa014f6f','pe86974f9a8ed5e03','pe8ad4d1ab56a686d','pea0549f9cdc51f47','pea159a982c5bd619','pea78a17d1ddc88c7','peaa721188142a74e','peb570a3aac328cbb','peb70ee46c8044653','pebde7eecf419d00d','pebea3ad06193edd6','pee1068e5afa69d81','pef5936ff25335647','pf107d8a584c2d607','pf1d58e66279ac99f','pf28479e5355eadbd','pf39f2b9db71eb7fe','pf3e240466a9e7857','pf4376b9bd4a45e03','pf44f37ef5bc20311','pf8e1d117f3033aac','pf8f5d78c22a9c949','pf9208eb3b4b601d8','pf9993dad074323a0','pfa1ab3bc19511e75','pfaf8588de97ab336','pfc5c7581fd6bedc9','pfdacdaf6918c5ac9','pfe9cf0653c4d2b15','pff02f47497409326']);
function isModelPhoto(item){return !!item&&MODEL_PHOTO_IDS.has(item.id);}
function rarEl(item){
 const r=document.createElement('span');
 // v84: memorial pieces carry their own rarity, outside the
 // N / R / SR / SSR ladder.
 if(typeof isMemorialItem==='function'&&isMemorialItem(item)){r.className='rar rarMemorial';r.textContent='メモリアル';return r;}
 r.className='rar rar'+rank(item);r.textContent=tiers[rank(item)];
 return r;
}
// v63 (J+K): HOME is gone - the gacha stage carries the compact
// records strip (packs / catalog / SSR / best score), the same
// state the Mypage grid renders in full. Refreshed wherever
// refreshRecords() runs (boot + every recorded draw), so the stage
// never shows stale numbers.
function renderHomeStats(){
 const box=byId('homeStats');if(!box)return;
 // v85: the band carries the home's four numbers - packs, pieces
 // owned (the found ledger summed), catalog progress and the
 // personal best. The SSR count moves off the band (it stays on
 // the Mypage grid); affection rides its own gauge below (no
 // number, per the room's symbolic-feedback rule).
 const owned=Object.values(state.found).reduce((a,n)=>a+(n||0),0);
 // task027: the home band drops 最高得点 with the rest of the gacha
 // score display (spec 1) - the records grid on My Page keeps it.
 // v157: one HUD bar, one number format - bare counts and a
 // half-width slash for the catalog progress (the mixed 0 / 0点 /
 // 0／1407 forms are gone).
 const stats=[['パック',state.count],['所持',owned],['図鑑',foundKinds()+'/'+catalog.flat().length]];
 box.replaceChildren(...stats.map(([k,v])=>{const d=document.createElement('div');d.className='hstat';const s=document.createElement('small');s.textContent=k;const b=document.createElement('b');b.textContent=v;d.append(s,b);return d;}));
}
// --- task010: the home carries no Mirei (user decision 2026-11-29) ---
// The v85 home greeting (her badge + a time-banded one-liner from
// the ROOM pool) is gone: the home is the gacha's stage now, the
// pouch is its lead, and she is met only in her room. The greeting
// machinery (HOME_LINE_FALLBACK / homeBandKey / homeGreetingLine)
// went with it. What stays is the record strip below - the stats
// band, the affection gauge (no number, per the room's
// symbolic-feedback rule) and the gift frame - plus the pouch,
// the title + tagline and the draw button.
function homeRoomSave(){
 try{const raw=localStorage.getItem('cr_room_v1');if(raw){const s=JSON.parse(raw);if(s&&s.v===1)return s;}}catch{}
 return null;
}
function homeAffProgress(a){
 // The room gauge's within-tier progress, re-derived here (the
 // room engine is stripped from the widget build): tiers span
 // 0-20 / 20-50 / 50-90 / 90-100, the fill is the climb inside
 // the current span. No number is ever rendered from this.
 a=Math.max(0,Math.min(100,a||0));
 const st=[0,20,50,90],t=a>=90?3:a>=50?2:a>=20?1:0;
 if(t>=3)return (a-90)/10;
 return (a-st[t])/(st[t+1]-st[t]);
}
function renderHomeAff(){
 const fill=byId('homeAffFill');if(!fill)return;
 const rs=homeRoomSave();
 fill.style.width=(homeAffProgress(rs?rs.affinity:0)*100)+'%';
}
// task010: unowned-gift hints, one per memorial piece (the
// brief's wording; the piece itself stays hidden).
const HOME_GIFT_HINTS={'memorial-scarf':'首元の贈り物','memorial-gloves':'手元の贈り物','memorial-brooch':'胸元の贈り物'};
function renderHomeGifts(){
 // task008: the grey-square silhouette is gone. An unowned gift
 // hints at its existence instead of hiding behind '？？？': its
 // slot icon (CR_SLOT_ICON, the closet empty-state art already
 // shipped in both builds) + a hint naming the gift. task010:
 // the hint varies by piece - all three memorials sit in the
 // 小物 slot, so the slot name read as a copy-paste ("小物の贈り物"
 // x3). The piece itself stays hidden until Mirei hands it over -
 // the same hide-the-piece approach as the catalog's v84
 // silhouette rule (the catalog itself is untouched). A tap
 // still goes to the catalog; owned pieces show normally and
 // open their detail.
 const box=byId('homeGifts');if(!box)return;
 if(typeof MEMORIAL_DEFS==='undefined'||typeof catalog==='undefined'){box.replaceChildren();return;}
 const cells=[];
 for(const id in MEMORIAL_DEFS){
  let item=null,slot=-1;
  catalog.forEach((g,s)=>{g.forEach(it=>{if(it.id===id){item=it;slot=s;}});});
  if(!item)continue;
  const owned=!!(state.found&&state.found[id]);
  const d=document.createElement('button');d.type='button';
  d.className='homeGift'+(owned?' owned':' locked');
  const img=document.createElement('img');img.alt='';
  if(owned){img.src=item.img;if(typeof crImg==='function')crImg(img,slot);}
  else{img.className='homeGiftIcon';img.src=(typeof CR_SLOT_ICON!=='undefined'&&CR_SLOT_ICON[slot])||'';}
  const tx=document.createElement('span');tx.className='homeGiftTx';
  const tag=document.createElement('span');tag.className='rar rarMemorial';tag.textContent='メモリアル';
  const nm=document.createElement('span');nm.className='homeGiftName';
  nm.textContent=owned?(typeof displayItemName==='function'?displayItemName(item.name):item.name):(HOME_GIFT_HINTS[id]||((typeof labels!=='undefined'&&labels[slot]?labels[slot]:'')+'の贈り物'));
  tx.append(tag,nm);
  d.append(img,tx);
  d.onclick=()=>{if(owned&&typeof openDetail==='function')openDetail(item,slot,state.found[id],d);else if(typeof showView==='function')showView('catalog');}; // v186 (task032): the slot hands itself over for the shared-element flight
  cells.push(d);
 }
 box.replaceChildren(...cells);
}
// v86: the gift presentation. A level-up gift used to land in
// silence - the event talked, and the piece was simply in the
// closet afterwards (user report 2026-11-27). Now the grant
// moment itself is staged like the gacha's peak card: the piece
// flips in inside the memorial frame, carrying her provenance
// line from the gift event. NO auto-dismiss (the standing
// rule): a tap closes it, and only then does the room flow
// resume - room.js defers roomFinishEvent behind this overlay.
// This lives in extras.js so both builds carry it; the widget
// keeps the static card (bundle.py strips the flip keyframes
// from its copy) - the presentation itself is never omitted.
let giftPresentCb=null;
function showGiftPresentation(itemId,onClose){
 const ov=byId('giftOverlay');
 let item=null;
 if(typeof catalog!=='undefined')catalog.forEach(g=>{g.forEach(it=>{if(it.id===itemId)item=it;});});
 if(!ov||!item){if(onClose)onClose();return;}
 const def=typeof memorialDef==='function'?memorialDef(item):null;
 const img=byId('giftImg');if(img){img.src=item.img;img.alt=item.brand+' '+item.name;}
 const gb=byId('giftBrand');if(gb)gb.textContent=item.brand;
 const gn=byId('giftName');if(gn)gn.textContent=typeof displayItemName==='function'?displayItemName(item.name):item.name;
 const gl=byId('giftLine');if(gl)gl.textContent=def?('「'+def.provenance+'」'):'';
 giftPresentCb=onClose||null;
 ov.hidden=false;
 if(typeof playSE==='function')playSE('se-gift'); // task001: gift opens
 if(typeof sfxWin==='function')sfxWin();
}
function closeGiftPresentation(){
 const ov=byId('giftOverlay');if(ov)ov.hidden=true;
 const cb=giftPresentCb;giftPresentCb=null;
 if(cb)cb();
}
// task012: the gacha mode is the DRAW pool only ('L' ladies /
// 'M' mens). It is kept apart from resultMode ('ALL'), which
// the share links, favorites, history and stats estimates all
// assume. The mode persists in state (the readState/save path,
// so the widget build keeps it in memory like every other
// field); a missing or unknown value reads as the ladies
// default, so old saves keep working.
function gachaMode(){ return state.gachaMode==='L' ? 'L' : 'M'; }
function setGachaMode(m,dirHint){
  const prev=gachaMode();
  state.gachaMode = m==='M' ? 'M' : 'L';
  save();
  if(prev===gachaMode()){ renderGachaMode(); return; }
  // v160: a caller that knows the gesture (the home swipe) may
  // name the travel direction, so the pack follows the hand
  // even when the loop flips against the layout order; every
  // other caller keeps the target-derived direction.
  animatePackSwap(typeof dirHint==='number'?dirHint:(gachaMode()==='L'?1:-1));
}
// v141 (user call 2026-12-01 19:44): a mode flip is a small
// carousel, not a cut - the old pack slides out along the
// switch direction and the new pack enters from the other
// side. Ladies sits right of mens (the segment / dots /
// arrows all read that way), so a ladies flip travels left
// (dir=1: out to -X, in from +X) and a mens flip mirrors it;
// the swipe agrees (a left swipe flips to ladies and the
// pack follows the hand). renderGachaMode fires at the
// midpoint, so the face, chip, dots, segment and arrows all
// flip together with the entering pack. Every switch path
// (segment / arrows / swipe) funnels through setGachaMode,
// so the ceremony is identical everywhere. A flip that
// cannot run (pack staged mid-ceremony, no WAAPI, reduced
// motion) lands instantly, exactly as before; a second flip
// mid-flight cancels the first and lands instantly too.
let packSwapBusy=false;
function animatePackSwap(dir){
  const pack=byId('pack');
  if(packSwapBusy){
    if(pack&&typeof pack.getAnimations==='function')pack.getAnimations().forEach(a=>a.cancel());
    packSwapBusy=false; renderGachaMode(); return;
  }
  if(!pack||!pack.parentElement||pack.parentElement.id!=='packRow'||typeof pack.animate!=='function'||
     (typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
    renderGachaMode(); return;
  }
  packSwapBusy=true;
  const w=(pack.offsetWidth||172)+24;
  const out=pack.animate(
    [{transform:'translateX(0px)',opacity:'1'},{transform:'translateX('+(-dir*w)+'px)',opacity:'.15'}],
    {duration:140,easing:'ease-in',fill:'forwards'});
  out.onfinish=()=>{
    renderGachaMode();
    if(!pack.parentElement||pack.parentElement.id!=='packRow'){ packSwapBusy=false; return; }
    const inn=pack.animate(
      [{transform:'translateX('+(dir*w)+'px)',opacity:'.15'},{transform:'translateX(0px)',opacity:'1'}],
      {duration:170,easing:'ease-out',fill:'forwards'});
    inn.onfinish=()=>{ inn.cancel(); packSwapBusy=false; };
  };
}
function renderGachaMode(){
  const mode=gachaMode();
  // v157: the chip + dots row under the pack is gone - the mode
  // reads off the segmented switch alone (one indicator, H3).
  // v133: the segmented switch above the pouch mirrors the
  // mode - aria-pressed carries the state (the #modes pill
  // pattern), so the current mode reads off the switch itself.
  const segM=byId('gachaModeSegM'),segL=byId('gachaModeSegL');
  if(segM)segM.setAttribute('aria-pressed',mode==='M'?'true':'false');
  if(segL)segL.setAttribute('aria-pressed',mode==='L'?'true':'false');
  // v140: the arrows flanking the home pack mirror the same
  // state (left = mens, right = ladies, the segment's order).
  const arM=byId('modeArrowM'),arL=byId('modeArrowL');
  if(arM)arM.setAttribute('aria-pressed',mode==='M'?'true':'false');
  if(arL)arL.setAttribute('aria-pressed',mode==='L'?'true':'false');
  // the pouch tint keys off body.gacha-men (the v61 hue idea
  // under a new class - body.mode-men stays retired, see
  // verify-v61, so the old class is never set here).
  if(typeof document!=='undefined'&&document.body&&document.body.classList)
    document.body.classList.toggle('gacha-men', mode==='M');
  // v121: the pack face follows the mode - the single pack image
  // serves home and stage, so restaging it here swaps the home
  // face on every mode flip (stagePackFor lives in game.js and
  // re-runs at openPack anyway; the guard covers early calls).
  if(typeof stagePackFor==='function')stagePackFor();
}
function renderGachaHome(){
 // task010: no greeting line, no badge face on the home any
 // more - the gauge + the gift frame are the only refreshes.
 renderGachaMode();
 renderHomeAff();
 renderHomeGifts();
 renderPtsUi(); // v188: the points balance + reservation chip ride the same refresh
}
// v85: the result actions (poster / favorite / share) belong to
// the result screen ONLY. They already unhide inside
// resultExtras, but nothing re-hid them when the result itself
// went away - leaving the closet by tab left the stage hidden
// (finish had settled it) with the poster / favorite buttons
// floating over an empty gacha screen. Whenever the gacha view
// is applied with no result and no reveal on screen, the home
// state is restored whole: stage back, result actions away,
// the pull button back to its home label.
function syncGachaHome(){
 const stage=byId('stage');if(!stage)return;
 const res=byId('result');if(res&&!res.hidden)return;
 const rv=byId('reveal');if(rv&&!rv.hidden)return;
 // v89: a ceremony in flight owns the screen - the restore
 // below is for the home state only (the machine's own layer
 // matrix decides what stands; see setGachaState).
 if(gachaState!=='home')return;
 setGachaState('home');
}
// v87: the gacha tab is an explicit state machine - home /
// opening / reveal / result. v85 put the home furniture INSIDE
// the draw stage, so it only ever showed composited over the
// opening animation (the user's screenshot): there was no home
// screen to stay on, and no way back to one. The states own the
// furniture now. home shows it - the stats band, the
// affection gauge, the gift hints, the pouch and the pull
// button, all in normal stage flow - and every
// other state hides it, so the ceremony stage is bare. The
// result state adds the ホームに戻る button, and goGachaHome()
// is the single landing: the result button and every arrival
// at the gacha view from another view end there, with any
// ceremony / reveal torn down first. syncGachaHome above keeps
// its v85 contract (applyView still calls it); the machine is
// the explicit layer on top of it.
// v89: the furniture's PLACEMENT changed (see the v89 block at
// setGachaState below) - it lives in its own #gachaHome layer
// in front of the hidden stage, not in the stage's flow; the
// state machine and the landing contract are unchanged.
// v89: the home is its OWN layer now (user, real device: the
// v87 home composited its furniture over the ceremony stage,
// so the opening decorations - the dashed orbit ring, the
// fanned wardrobe cards - showed through behind the home
// furniture, the stats / gauge / gifts were pushed below the
// fold, and
// there was no draw button on the home at all). #gachaHome is
// a standalone flex column in front of the (hidden) stage:
// the stats band, the affection gauge, the gift hints, the
// pouch (task010: the lead now, larger, under a soft stage
// light), the title + tagline and an
// explicit ガチャを引く button. The states own the layers:
// home shows #gachaHome and puts the stage + controls away;
// every other state puts the home layer away. The pouch is a
// single element that PARKS in the home layer's slot while
// home stands and returns to the stage for the ceremony, so
// the thing the player taps is still the thing that opens
// (the v46 rule). v133 retires the pouch half of that rule:
// draws start from the buttons ONLY (the home's ガチャを引く
// and the controls' コーデを引く) - the pouch carries no
// click handler, and the home-wide swipe in game.js switches
// the mode and never draws.
let gachaState='home';
function gachaHomeFurniture(show){
 const home=byId('gachaHome');if(home)home.hidden=!show;
}
function parkPackHome(){
 // v140: the pack's home berth is #packRow - the centred row
 // inside #homePackSlot that flanks it with the mode arrows.
 // Insert before the right arrow so the row's order (and the
 // pack's exact centre) survives every parking.
 const pk=byId('pack'),slot=byId('packRow')||byId('homePackSlot');
 if(pk&&slot&&pk.parentElement!==slot){const anchor=byId('modeArrowL');if(anchor&&anchor.parentElement===slot)slot.insertBefore(pk,anchor);else slot.appendChild(pk);}
}
function parkPackStage(){
 const pk=byId('pack'),stage=byId('stage');
 if(pk&&stage&&pk.parentElement!==stage)stage.prepend(pk);
 // v142: a mode-switch carousel interrupted by the draw (tap the
 // arrow, then pull within a beat) leaves its WAAPI exit animation
 // filling forwards on the pack - translateX(-196px) at opacity
 // .15, held forever because the swap's onfinish bails once the
 // pack has left #packRow. The ceremony must start from a clean
 // pack: cancel any swap animation still riding it.
 if(pk&&typeof pk.getAnimations==='function')pk.getAnimations().forEach(a=>{try{a.cancel();}catch{}});
 if(typeof packSwapBusy!=='undefined')packSwapBusy=false;
}
function setGachaState(s){
 gachaState=s;
 const hb=byId('homeBtn'),sh=byId('stageHint'),ctl=byId('gachaControls');
 // v131 (user call 2026-12-01): the rarity-odds link lives ONLY on
 // the gacha home - during the ceremony and on the reveal / result
 // it leaves the flow alone. The odds text itself stays in the
 // mypage how-to, one doorway (this link) from the home.
 const ol=byId('oddsLink');if(ol)ol.hidden=(s!=='home');
 if(s==='home'){
  if(typeof setBgmDuck==='function')setBgmDuck(false); // task030: a home landing lifts the charge duck, whatever state the ceremony was in
  const stage=byId('stage');
  if(stage){stage.hidden=true;stage.classList.remove('charging','opening','pouchAnimOn','upgrade','peeling','tearing','bloom');}
  if(sh){sh.hidden=true;sh.textContent='';}
  const rv=byId('reveal');if(rv)rv.hidden=true;
  const res=byId('result');if(res)res.hidden=true;
  const mr=byId('moreResult');if(mr)mr.hidden=true;
  gachaHomeFurniture(true);
  parkPackHome();
  if(ctl)ctl.hidden=true;
  const pull=byId('pull');if(pull){pull.hidden=false;setBtnText(pull,'✦　もう一度引く');} // v149 (QA19): the v145 rename was static-only - this home landing runs on every boot too, so the old label kept coming back
  const sk=byId('skip');if(sk)sk.hidden=true;
  const share=byId('share');if(share)share.hidden=true;
  if(hb)hb.hidden=true;
  renderHomeStats();
  renderGachaHome();
 }else if(s==='opening'){
  gachaHomeFurniture(false);
  parkPackStage();
  const stage=byId('stage');if(stage)stage.hidden=false;
  if(ctl)ctl.hidden=false;
  if(sh)sh.hidden=false;
  if(hb)hb.hidden=true;
 }else if(s==='reveal'){
  gachaHomeFurniture(false);
  if(ctl)ctl.hidden=false;
  if(sh)sh.hidden=true;
  if(hb)hb.hidden=true;
 }else if(s==='result'){
  gachaHomeFurniture(false);
  if(ctl)ctl.hidden=false;
  if(sh)sh.hidden=true;
  if(hb)hb.hidden=false;
 }
}
function scrollAppTop(){if(typeof window!=='undefined'&&window.scrollTo)window.scrollTo(0,0);const m=byId('appMain');if(m)m.scrollTop=0;} // v135: the shell is fixed and #appMain owns the scroll - view changes reset the inner scroller, not the window
function goGachaHome(){
 if(typeof cancel==='function')cancel();
 if(typeof stopReveal==='function')stopReveal();
 if(typeof resetPackStage==='function')resetPackStage();
 if(typeof gachaCeremonyAbort==='function')gachaCeremonyAbort();
 setGachaState('home');
 scrollAppTop();
}
function refreshRecords(){
 renderHomeStats();
 renderGachaHome(); // v85: the home face / line / gauge / gifts follow the same refresh rhythm
 if(typeof renderProfilePlate==='function')renderProfilePlate(); // v44: mypage profile plate follows the same refresh rhythm
 const rec=byId('records');rec.replaceChildren();
 if(!state.count){
  // v175 (pro-audit M5): no draw records yet is a designed empty
  // state (illustration + the way in), not a bare line over an
  // empty gradient. The battle cells still follow when present.
  const wrap=document.createElement('div');wrap.className='emptyState';
  wrap.append(emptyArtEl('closet'));
  const p=document.createElement('p');p.className='emptyMsg';p.textContent='まだ記録がありません。';wrap.append(p);
  const act=document.createElement('button');act.type='button';act.className='emptyAct';act.textContent='ガチャを引く';act.onclick=()=>{if(typeof showView==='function')showView('gacha');};wrap.append(act);
  rec.append(wrap);
  if(typeof battleRecordCells==='function'){const bc=battleRecordCells();if(bc)for(const [k,v] of bc){const d=document.createElement('div');d.className='stat';const s=document.createElement('small');s.textContent=k;const b=document.createElement('b');b.textContent=v;d.append(s,b);rec.append(d);}}}
 else{
  const stats=[['パック数',state.count],['最高得点',state.high+'点'],['最低得点',state.low+'点'],['コーデ総額',yen(state.min)+' 〜 '+yen(state.max)],['SSR',state.ssr+'枚'],['UR',(state.ur||0)+'枚'],['GOD',state.god+'回'],['SUPER GOD',(state.supergod||0)+'回'],['BRAND',(state.brandpack||0)+'回'],['全身高額',(state.packs.jackpot||0)+'回'],['全身節約',(state.packs.bust||0)+'回'],['一点豪華',(state.packs.wild||0)+'回'],['図鑑',foundKinds()+'／'+catalog.flat().length],['ポイント',(state.points||0)+' pt']];
  if(typeof battleRecordCells==='function'){const bc=battleRecordCells();if(bc)stats.push(...bc);}
  for(const [k,v] of stats){const d=document.createElement('div');d.className='stat';const s=document.createElement('small');s.textContent=k;const b=document.createElement('b');b.textContent=v;d.append(s,b);rec.append(d);}
  if(state.titles.length){const d=document.createElement('div');d.className='stat wide';const s=document.createElement('small');s.textContent='称号';const b=document.createElement('b');b.textContent=state.titles.join('、');d.append(s,b);rec.append(d);}
 }
 if(!viewSeen.mypage)return;
 const recent=byId('recent');recent.replaceChildren();
 for(const [prefix,rows] of [['★',state.stars],['履歴',state.recent]])for(const r of rows){
 const a=document.createElement('a');a.textContent=(r.single||/^s\d+\.\d+$/.test(r.code||''))?(prefix+' · 単発 · '+r.title):(prefix+' · '+r.score+'点 '+r.title);a.href=r.code.includes('.')?'#v6-'+r.mode+'-'+r.code:(r.code.length===5?'#v4-':'#v3-')+r.code;recent.append(a);}
 if(typeof renderAchievements==='function')renderAchievements();
 renderBook(false);
}
// --- Achievements + points (v187, task016 / build-queue #7) ---
// 30 achievements over the play that already exists (draws,
// catalog, consultations, battles, totals, rare pulls, the room).
// Every condition reads counters that were already persisted, so
// a long-running save is judged retroactively on first sight.
// Visible achievements show their condition and progress; hidden
// ones are not listed at all until achieved - and nothing here
// ever alludes to any pack beyond the verdicts the records screen
// already names. Points come from two faucets: achievements pay
// once, and ordinary play pays per action - credited from the
// lifetime counters through the ptsSrc snapshot, so the credit
// lands exactly once per action however often evaluation runs
// (evaluation runs on every save(), on battle saves via the same
// counters, and once silently at boot for the retroactive pass).
// Spending is task017 (#8), not this version: the balance only
// needs to be visible, in the records grid and below.
const ACH_PLAY_POINTS={draw:10,consult:15,battleMatch:10,battleWin:10};
const ACH_DEFS=[
 {id:'first-draw',name:'はじめの一着',desc:'ガチャを1回引く',pts:10,title:'駆け出しコーディネーター',prog:m=>[m.draws,1]},
 {id:'draws-10',name:'ガチャ10回',desc:'ガチャを10回引く',pts:30,title:'常連見習い',prog:m=>[m.draws,10]},
 {id:'draws-50',name:'ガチャ50回',desc:'ガチャを50回引く',pts:80,title:'常連コーディネーター',prog:m=>[m.draws,50]},
 {id:'draws-100',name:'ガチャ100回',desc:'ガチャを100回引く',pts:150,title:'ガチャの主',prog:m=>[m.draws,100]},
 {id:'book-10',name:'図鑑10種',desc:'アイテムを10種集める',pts:20,title:'コレクターの卵',prog:m=>[m.found,10]},
 {id:'book-50',name:'図鑑50種',desc:'アイテムを50種集める',pts:50,title:'駆け出しコレクター',prog:m=>[m.found,50]},
 {id:'book-100',name:'図鑑100種',desc:'アイテムを100種集める',pts:100,title:'コレクター',prog:m=>[m.found,100]},
 {id:'book-300',name:'図鑑300種',desc:'アイテムを300種集める',pts:200,title:'大コレクター',prog:m=>[m.found,300]},
 {id:'book-half',name:'図鑑の半分',desc:'図鑑の半分を埋める',pts:300,title:'図鑑の守り人',prog:m=>[m.found,m.foundHalf]},
 {id:'ssr-1',name:'はじめてのSSR',desc:'SSRを1枚引く',pts:50,title:'星を掴んだ人',prog:m=>[m.ssr,1]},
 {id:'ssr-10',name:'SSR10枚',desc:'SSRを10枚引く',pts:150,title:'星集めの達人',prog:m=>[m.ssr,10]},
 {id:'consult-1',name:'はじめての相談',desc:'ミレイにコーデを診てもらう',pts:20,title:'相談室の新顔',prog:m=>[m.consults,1]},
 {id:'consult-10',name:'相談10回',desc:'相談を10回受ける',pts:60,title:'相談室の常連',prog:m=>[m.consults,10]},
 {id:'consult-50',name:'相談50回',desc:'相談を50回受ける',pts:150,title:'ミレイの右腕',prog:m=>[m.consults,50]},
 {id:'score-85',name:'85点のコーデ',desc:'コーデで85点以上を記録する',pts:80,title:'腕利きコーディネーター',prog:m=>[m.high,85]},
 {id:'score-95',name:'95点のコーデ',desc:'コーデで95点以上を記録する',pts:200,title:'一流コーディネーター',prog:m=>[m.high,95]},
 {id:'battle-1',name:'はじめてのバトル',desc:'バトルに1回出る',pts:20,title:'挑戦者',prog:m=>[m.matches,1]},
 {id:'battle-win-1',name:'バトル初勝利',desc:'バトルで1勝する',pts:30,title:'勝ち星ひとつ',prog:m=>[m.wins,1]},
 {id:'battle-win-10',name:'バトル10勝',desc:'バトルで10勝する',pts:120,title:'バトルの勝ち組',prog:m=>[m.wins,10]},
 {id:'streak-3',name:'バトル3連勝',desc:'バトルで3連勝する',pts:100,title:'波に乗る人',prog:m=>[m.bestStreak,3]},
 {id:'total-100k',name:'総額10万円コーデ',desc:'総額10万円以上のコーデを引く',pts:60,title:'羽振りのいい客',prog:m=>[m.maxTotal,100000]},
 {id:'total-300k',name:'総額30万円コーデ',desc:'総額30万円以上のコーデを引く',pts:150,title:'大口の客',prog:m=>[m.maxTotal,300000]},
 {id:'room-2',name:'少し打ち解けて',desc:'ミレイとの距離が少し縮まる',pts:60,title:'顔なじみ',prog:m=>[m.roomTier,1]},
 {id:'room-4',name:'一番の理解者',desc:'ミレイとの距離が最も近くなる',pts:200,title:'ミレイの一番弟子',prog:m=>[m.roomTier,3]},
 {id:'h-god',name:'神引き',desc:'GODパックを引く',pts:300,title:'神の手',hidden:true,prog:m=>[m.god,1]},
 {id:'h-supergod',name:'伝説の引き',desc:'SUPER GODパックを引く',pts:500,title:'伝説',hidden:true,prog:m=>[m.supergod,1]},
 {id:'h-jackpot',name:'全身高額の証',desc:'全身高額のコーデを引く',pts:100,title:'札束の風',hidden:true,prog:m=>[m.jackpot,1]},
 {id:'h-bust',name:'全身節約の証',desc:'全身節約のコーデを引く',pts:50,title:'倹約家',hidden:true,prog:m=>[m.bust,1]},
 {id:'h-dupe5',name:'お気に入りの証',desc:'同じアイテムを5つ集める',pts:60,title:'一途な人',hidden:true,prog:m=>[m.maxDupe,5]},
 {id:'h-100',name:'満点のコーデ',desc:'コーデで100点を記録する',pts:500,title:'完璧主義者',hidden:true,prog:m=>[m.high,100]},
];
function achMetrics(){
 const total=(typeof catalog!=='undefined'&&catalog)?catalog.flat().length:0;
 let maxDupe=0;for(const k of Object.keys(state.found||{})){const n=Number(state.found[k])||0;if(n>maxDupe)maxDupe=n;}
 let matches=0,wins=0,bestStreak=0;
 try{if(typeof btlState!=='undefined'&&btlState){matches=btlState.matches||0;wins=btlState.wins||0;bestStreak=btlState.bestStreak||0;}}catch{}
 let tier=0;try{if(typeof roomState!=='undefined'&&roomState&&typeof roomTier==='function')tier=roomTier(roomState.affinity||0);}catch{}
 return {draws:state.count||0,singleItems:state.singleItems||0,found:foundKinds(),foundHalf:Math.ceil(total/2),
  ssr:state.ssr||0,god:state.god||0,supergod:state.supergod||0,jackpot:(state.packs&&state.packs.jackpot)||0,bust:(state.packs&&state.packs.bust)||0,
  high:state.high||0,maxTotal:(typeof state.max==='number'&&isFinite(state.max))?state.max:0,
  consults:state.closetCount||0,matches,wins,bestStreak,roomTier:tier,maxDupe};
}
let achBusy=false;const achToastQueue=[];let achToastTimer=0;
function achEvaluate(opts){
 if(achBusy)return false;achBusy=true;
 try{
  const silent=!!(opts&&opts.silent);let changed=false;
  // Play points: credit the delta between the lifetime counters
  // and the credited snapshot, per source. The snapshot only ever
  // moves forward, so a re-run can never pay twice.
  const m=achMetrics();
  // v191: the draw faucet is ONE rate - 2pt per piece drawn.
  // A set is five pieces (5 x 2 = the standing 10 per pull, ten
  // sets = 100), a single is one piece (+2). state.count counts
  // pulls of both shapes, so the set count is draws minus the
  // lifetime singles; pre-v191 saves have singleItems 0 and the
  // formula reduces to the exact v187 one.
  const expect={draw:(m.draws-m.singleItems)*ACH_PLAY_POINTS.draw+m.singleItems*2,consult:m.consults*ACH_PLAY_POINTS.consult,battle:m.matches*ACH_PLAY_POINTS.battleMatch+m.wins*ACH_PLAY_POINTS.battleWin};
  for(const k of ['draw','consult','battle']){const d=expect[k]-(state.ptsSrc[k]||0);if(d>0){state.points+=d;state.ptsSrc[k]=expect[k];changed=true;}}
  const fresh=[];
  for(const def of ACH_DEFS){
   if(state.achDone[def.id])continue;
   let hit=false;try{const p=def.prog(m);hit=p[0]>=p[1];}catch{}
   if(!hit)continue;
   state.achDone[def.id]=Date.now();state.points+=def.pts;fresh.push(def);changed=true;
  }
  // Persistence belongs to the caller (see save()): evaluation
  // itself never writes storage, so battle code can run it
  // without ever touching the gacha save key.
  if(fresh.length&&!silent)for(const def of fresh)achToastQueue.push(def);
  if(fresh.length&&typeof renderAchievements==='function')renderAchievements();
  if(changed&&typeof renderPtsUi==='function')renderPtsUi(); // v188: the home points pill follows every credit, the boot pass included
  if(achToastQueue.length)achToastDrain();
  achBusy=false;return changed;
 }catch{}
 achBusy=false;return false;
}
function achToastDrain(){
 if(achToastTimer)return;
 const def=achToastQueue.shift();if(!def)return;
 try{
  let box=byId('achToast');
  if(!box){box=document.createElement('div');box.id='achToast';box.className='achToast';box.setAttribute('role','status');document.body.append(box);}
  box.textContent='実績達成：'+def.name+'　+'+def.pts+' pt';
  box.classList.remove('show');void box.offsetWidth;box.classList.add('show');
  achToastTimer=setTimeout(()=>{achToastTimer=0;try{box.classList.remove('show');}catch{}setTimeout(achToastDrain,250);},2600);
 }catch{achToastTimer=0;}
}
function achSetTitle(id){
 const def=ACH_DEFS.find(d=>d.id===id);
 if(!def||!state.achDone[id])return;
 state.achTitle=state.achTitle===id?'':id;save();renderAchievements();
}
function renderAchievements(){
 const body=byId('achBody');if(!body)return;
 try{
  body.replaceChildren();
  const m=achMetrics();
  const head=document.createElement('div');head.className='achHead';
  const pts=document.createElement('p');pts.className='achPoints';pts.textContent='所持ポイント：'+(state.points||0)+' pt';
  const cnt=document.createElement('p');cnt.className='achCount';cnt.textContent='達成：'+Object.keys(state.achDone).length+'／'+ACH_DEFS.length;
  head.append(pts,cnt);body.append(head);
  const cur=ACH_DEFS.find(d=>d.id===state.achTitle);
  const tp=document.createElement('p');tp.className='achTitleNow';
  tp.textContent=cur?('称号：'+cur.title):'称号：なし（達成した実績から選べます）';
  body.append(tp);
  const list=document.createElement('div');list.className='achList';
  for(const def of ACH_DEFS){
   const done=!!state.achDone[def.id];
   if(def.hidden&&!done)continue; // hidden: no row, no count hint, nothing
   const row=document.createElement('div');row.className='achRow'+(done?' done':'');
   const main=document.createElement('div');main.className='achMain';
   const nm=document.createElement('b');nm.textContent=def.name+(def.hidden?'（隠し実績）':'');
   const ds=document.createElement('small');ds.textContent=def.desc;
   main.append(nm,ds);row.append(main);
   const side=document.createElement('div');side.className='achSide';
   if(done){
    const got=document.createElement('span');got.className='achPts';got.textContent='+'+def.pts+' pt';
    const btn=document.createElement('button');btn.type='button';btn.className='achTitleBtn'+(state.achTitle===def.id?' on':'');
    btn.textContent=state.achTitle===def.id?'称号に設定中':'称号にする';
    btn.onclick=()=>achSetTitle(def.id);
    side.append(got,btn);
   }else{
    let cur2=0,tgt=0;try{const p=def.prog(m);cur2=p[0];tgt=p[1];}catch{}
    const pr=document.createElement('span');pr.className='achProg';
    pr.textContent=(def.id.indexOf('total-')===0)?(yen(Math.min(cur2,tgt))+'／'+yen(tgt)):(Math.min(cur2,tgt)+'／'+tgt);
    const pt=document.createElement('span');pt.className='achPts dim';pt.textContent=def.pts+' pt';
    side.append(pr,pt);
   }
   row.append(side);list.append(row);
  }
  body.append(list);
 }catch{}
}
// Retroactive pass at boot: past play is judged and paid, but
// silently - the list on the mypage is where it surfaces. The
// pass persists through save() like any other main-flow credit.
try{window.addEventListener('load',()=>{if(achEvaluate({silent:true}))save();});}catch{}

// --- v188 (build-queue #8): spending points - guaranteed draws.
// The earning side is v187 (achEvaluate above); this is the shop.
// A purchase pays at once and reserves the guarantee for the NEXT
// pull only (state.guarantee: 'sr' | 'ssr' | null). One
// reservation at a time. openPack hands it to drawLook, and the
// draw's own record (resultExtras) spends it via spendGuarantee()
// in the same save that commits the draw - so closing the app
// mid-ceremony can neither lose the reservation nor spend it
// twice, and an aborted ceremony simply leaves it for the next
// pull. Ordinary pulls stay free and unlimited either way:
// nothing here ever gates a draw.
const GUARANTEE_MENU=[
 {id:'sr',name:'SR以上確定',cost:200,desc:'次のガチャで、SR以上のアイテムが1枚必ず出ます'},
 {id:'ssr',name:'SSR確定',cost:1000,desc:'次のガチャで、SSRのアイテムが1枚必ず出ます'},
];
function guaranteeDef(){return GUARANTEE_MENU.find(d=>d.id===state.guarantee)||null;}
function ptsBuy(id){
 const def=GUARANTEE_MENU.find(d=>d.id===id);if(!def)return false;
 if(state.guarantee)return false; // one reservation at a time
 if((state.points||0)<def.cost)return false;
 state.points-=def.cost;state.guarantee=def.id;save();
 renderPtsUi();renderPtsDialog();
 return true;
}
function spendGuarantee(){if(state.guarantee)state.guarantee=null;}
function renderPtsUi(){
 const bal=byId('ptsBal');if(bal)bal.textContent=(state.points||0).toLocaleString('ja-JP')+' pt';

 const chip=byId('guaranteeChip');if(!chip)return;
 const def=guaranteeDef();
 chip.hidden=!def;
 if(def)chip.textContent='✦ 次回：'+def.name;
}
function renderPtsDialog(){
 const bal=byId('ptsDlgBal');if(bal)bal.textContent=(state.points||0).toLocaleString('ja-JP')+' pt';
 const menu=byId('ptsMenu');if(!menu)return;
 menu.replaceChildren();
 const def=guaranteeDef();
 if(def){
  const note=document.createElement('p');note.className='ptsReserved';
  note.textContent='予約中：'+def.name+' ― 次のガチャで使われます';
  menu.append(note);
 }
 for(const d of GUARANTEE_MENU){
  const row=document.createElement('div');row.className='ptsRow';
  const main=document.createElement('div');main.className='ptsMain';
  const nm=document.createElement('b');nm.textContent=d.name;
  const ds=document.createElement('small');ds.textContent=d.desc;
  main.append(nm,ds);row.append(main);
  const btn=document.createElement('button');btn.type='button';btn.className='ptsBuyBtn';
  btn.textContent=d.cost.toLocaleString('ja-JP')+' pt';
  btn.disabled=!!def||(state.points||0)<d.cost;
  btn.onclick=()=>{ptsBuy(d.id);};
  row.append(btn);menu.append(row);
 }
}
// --- v191 (build-queue #10): the single pull （単発） - the draw
// kind selector on the home, and the single's record.
// The home gains a quiet two-way selector （単発 / 5連, default
// 5連 - the standing pull, now named for what it is: five pieces).
// The home draw button draws the selected kind (game.js hands it
// to drawByKind); the pack stays the hero and the selector sits in
// the same quiet pill grammar as the mode segment. (The v189
// 10-pull was abolished in this same version - see CHANGES-v191.)
// The single itself is drawn and ceremonied entirely by game.js
// (drawSingle / openSinglePack / finishSingle); what lives here
// is its record, called by finishSingle in the settle that shows
// the card - mirroring the item-counting half of resultExtras'
// record block for ONE piece: the pull counter, the SSR counter,
// the found ledger, the history (its 's<slot>.<id>' code restores
// through game.js restore), the lifetime single count the draw
// faucet reads, and a reserved guarantee spent inside this same
// save - so closing mid-ceremony can neither lose the
// reservation nor spend it twice, and an aborted ceremony leaves
// it for the next pull, of either shape. No outfit records move:
// a single piece has no outfit score, total or title to record.
let drawKind='5';
function setDrawKind(k){
 if(k!=='1'&&k!=='5')return;
 drawKind=k;
 for(const [id,kk] of [['drawKind1','1'],['drawKind5','5']]){
  const b=byId(id);if(b)b.setAttribute('aria-pressed',kk===k?'true':'false');
 }
}
function drawByKind(){
 if(drawKind==='1'){if(typeof openSinglePack==='function')openSinglePack();return;}
 if(typeof openPack==='function')openPack();
}
function recordSingleDraw(){
 const sc=(typeof singleCodeOf==='function')?singleCodeOf(current):null;
 if(!sc)return false;
 const item=catalog[sc.s]&&catalog[sc.s][sc.id];
 if(!item)return false;
 eventLog('completed',{mode:resultMode,ids:[itemKey(item)],brands:[item.brand],score:0,single:true});
 if(productLink(item))eventLog('product_impression',{id:itemKey(item)});
 state.count++;
 state.ssr+=rank(item)===3?1:0;state.ur=(state.ur||0)+(rank(item)===4?1:0); // v192
 // The price stands as the draw's total for the min / max total
 // records (a set record does the same with its five-piece sum).
 // The score records stay outfit-only - a single has no score -
 // but their sentinels are initialised so the records grid never
 // reads an unset field when a single is a player's first draw.
 state.max=Math.max(state.max??0,item.price);
 state.min=Math.min(state.min??Infinity,item.price);
 if(typeof state.high!=='number')state.high=0;
 if(typeof state.low!=='number')state.low=100;
 state.found[itemKey(item)]=(state.found[itemKey(item)]||0)+1;
 state.singleItems=(state.singleItems||0)+1;
 state.recent.unshift({code:current,mode:resultMode,title:item.brand+' '+(typeof displayItemName==='function'?displayItemName(item.name):item.name),score:0,single:true});
 state.recent.length=Math.min(state.recent.length,40);
 spendGuarantee(); // v188's rule, the single included: the reservation is spent by the draw's own record, in the same save
 save();
 if(typeof refreshRecords==='function')refreshRecords();
 return true;
}

// --- My Closet builder （マイクローゼット, 2026-11-24): assemble an outfit
// freely from OWNED items only, then have Mirei judge it with the SAME
// engine (scoreV2, relief + cap included) and the SAME result rendering
// (game.js finish: score, parameter bars, review open by default, emotion
// FX, banner). Free-build rules: no draw, no rarity rolls, no pack logic,
// nothing is recorded - closetJudgeItems leaves pendingRecord '' so
// resultExtras treats the result as a restore, and the collection and the
// draw counters are never touched. Deterministic: the outfit is encoded in
// `current` exactly like a drawn look, so the same 5 items always produce
// the same score and review. v73: the catalog is unified, so there
// is no mode lock - any owned item can join any outfit (a ladies /
// mens tag mix is a scoring matter, the 男女の混在 combo, never a
// build restriction).
let closetSel=[null,null,null,null,null];
let closetPickSlot=-1;
function closetSet(slot,idx){
 const item=catalog[slot]&&catalog[slot][idx];
 if(!item)return false;
 if(!(state.found[itemKey(item)]>0))return false; // owned items only
 closetSel[slot]=idx;return true;
}
function closetClear(slot){closetSel[slot]=null;}
function closetResetAll(){closetSel=[null,null,null,null,null];closetPickSlot=-1;}
function closetItems(){return closetSel.every(i=>i!=null)?closetSel.map((idx,s)=>catalog[s][idx]):null;}
function closetOwnedList(slot){
 return catalog[slot].map((item,i)=>({item,i})).filter(e=>(state.found[itemKey(e.item)]||0)>0);
}
// --- Consultation diff (v23): a re-judged outfit is compared with the
// immediately previous consultation - changed slots,
// overall before -> after, and an optional reason taken ONLY from the
// two scoreV2 outputs (a penalty note that appeared or disappeared,
// or the outfit stat that moved most). v38: the compared stats are
// the FINAL stat sums (statFinal) - the two-layer 基礎点/ステータス
// 上昇分 deltas are gone with the two-layer model itself. The memory
// is session-only page state: never saved, never recorded. Full
// rationale in CHANGES-v23.md. A score drop is shown as a drop.
let closetPrev=null,closetLastDiff=null;
function closetSnapOf(sel,score){return {sel:sel.slice(),overall:score.overall,stats:Object.assign({},score.statFinal||{}),minus:((score.reasons&&score.reasons.minus)||[]).slice()};}
function closetDiffFmt(d){return d>0?'+'+d:d<0?'−'+(-d):'±0';}
const CLOSET_DIFF_AXES=[['class','品格'],['quality','質'],['design','デザイン'],['versatility','着回し'],['indiv','個性']];
function closetDiffReason(prev,cur,dOverall){
 const removed=prev.minus.filter(n=>!cur.minus.includes(n)),added=cur.minus.filter(n=>!prev.minus.includes(n));
 if(dOverall>0&&removed.length)return '前回あった引っかかり「'+removed[0]+'」は解消した';
 if(dOverall<0&&added.length)return '新しい引っかかり「'+added[0]+'」が出た';
 let best=null;
 for(const [k,lab] of CLOSET_DIFF_AXES){const d=(cur.stats[k]||0)-(prev.stats[k]||0);
  if(!d||(dOverall>0&&d<0)||(dOverall<0&&d>0))continue;
  if(!best||Math.abs(d)>Math.abs(best.d))best={d,lab};}
 if(best&&Math.abs(best.d)>=40)return '一番動いたのは'+best.lab+'（'+closetDiffFmt(best.d)+'）';
 if(removed.length&&!added.length)return '前回あった引っかかり「'+removed[0]+'」は解消した';
 if(added.length&&!removed.length)return '新しい引っかかり「'+added[0]+'」が出た';
 return '';
}
function closetDiffData(prev,cur){
 if(!prev)return null;
 const changed=[];for(let s=0;s<5;s++)if(prev.sel[s]!==cur.sel[s])changed.push(s);
 if(!changed.length)return null; // identical outfit: no diff block
 const dOverall=cur.overall-prev.overall;
 return {changed,prevOverall:prev.overall,curOverall:cur.overall,dOverall,reason:closetDiffReason(prev,cur,dOverall)};
}
function closetDiffTexts(diff){
 const ch=diff.changed,lines=[ch.length>=3?ch.length+'部位を変更':ch.map(s=>labels[s]).join('と')+'を変更','総合 '+diff.prevOverall+'点 → '+diff.curOverall+'点（'+closetDiffFmt(diff.dOverall)+'）'];
 if(diff.reason)lines.push(diff.reason);
 return lines;
}
function renderClosetDiff(){
 // v137: the diff BLOCK is retired (user call 2026-12-01) - the
 // comparison lives in Mirei's lines now. The computation above
 // (closetDiffData / updateClosetDiff / closetPrev baseline) is
 // untouched; this renderer only ever keeps the box hidden+empty.
 const box=byId('closetDiff');if(!box)return;
 box.hidden=true;if(box.replaceChildren)box.replaceChildren();
}
// Judge-handler hook: compare against the stored snapshot of the
// previous consultation, render, then become the next baseline.
function updateClosetDiff(items){
 let diff=null;
 try{const cur=closetSnapOf(closetSel,scoreV2(items));diff=closetDiffData(closetPrev,cur);closetPrev=cur;}catch{diff=null;}
 closetLastDiff=diff;renderClosetDiff();return diff;
}
// v181 (pro-audit B4): the task009 reason line + counter text is
// retired - the remaining-slots state is drawn, not written. The
// hint element now carries five dots that fill as slots are
// picked; the count survives only as the element's aria-label.
// The enable rule itself is untouched (all 5 slots).
function renderClosetJudgeHint(){
 const hint=byId('closetJudgeHint');if(!hint)return;
 const filled=closetSel.filter(i=>i!=null).length,left=5-filled;
 hint.replaceChildren();
 for(let i=0;i<5;i++){const d=document.createElement('i');d.className='jdot'+(i<filled?' on':'');hint.append(d);}
 if(hint.classList)hint.classList.toggle('ready',left===0);
 if(hint.setAttribute)hint.setAttribute('aria-label',left>0?'あと'+left+'部位':'5部位そろいました');
}
function renderCloset(){
 // v58: the dress-form mannequin is retired - it never reflected the
 // picks, and it pushed the slot list down the builder. The slots
 // now start right under the intro line.
 const wrap=byId('closetSlots');if(!wrap)return;
 wrap.replaceChildren();
 closetSel.forEach((idx,s)=>{
  const row=document.createElement('div');row.className='closetRow';
  const lab=document.createElement('span');lab.className='closetLab';lab.textContent=labels[s];row.append(lab);
  if(idx==null){
   const t=document.createElement('span');t.className='closetEmpty';const tx=document.createElement('span');tx.textContent='未選択';t.append(slotIconEl(s),tx);row.append(t);
  }else{
   const item=catalog[s][idx];
   if(row.classList)row.classList.add('rk'+rank(item));else row.className='closetRow rk'+rank(item);
   const img=document.createElement('img');img.src=item.img;img.alt='';crImg(img,s);
   if(isModelPhoto(item)&&img.classList)img.classList.add('noMultiply');
   const thumb=document.createElement('span');thumb.className='thumbStage';thumb.append(img); // task020: stage mini-card thumb
   row.append(thumb);
   const tx=document.createElement('span');tx.className='closetTx';
   const b=document.createElement('b');b.textContent=item.brand;
   const nm=document.createElement('span');nm.className='closetName';nm.textContent=displayItemName(item.name);
   const meta=document.createElement('small');meta.textContent=yen(item.price)+' · ×'+(state.found[itemKey(item)]||0);
   tx.append(rarEl(item),b,nm,meta);
   const tr=tagRowEl(item);if(tr)tx.append(tr);
   row.append(tx);
  }
  const btns=document.createElement('span');btns.className='closetBtns';
  const pick=document.createElement('button');pick.type='button';pick.textContent=idx==null?'選ぶ':'変更';pick.onclick=()=>openClosetPicker(s);btns.append(pick);
  const clr=document.createElement('button');clr.type='button';clr.textContent='クリア';clr.disabled=idx==null;clr.onclick=()=>{closetClear(s);renderCloset();};btns.append(clr);
  row.append(btns);
  wrap.append(row);
 });
 const modeEl=byId('closetMode');
 if(modeEl)modeEl.textContent='';
 const judge=byId('closetJudge');if(judge)judge.disabled=!closetItems();
 // v181 (pro-audit B3): reset has nothing to clear while every
 // slot is empty - it carries the disabled state (and face) too.
 const reset=byId('closetReset');if(reset)reset.disabled=closetSel.every(i=>i==null);
 renderClosetJudgeHint();
 renderClosetPicker();
}
function renderClosetPicker(){
 const box=byId('closetPicker');if(!box)return;
 if(closetPickSlot<0){box.hidden=true;box.replaceChildren();return;}
 const s=closetPickSlot,list=closetOwnedList(s);
 box.hidden=false;box.replaceChildren();
 const head=document.createElement('p');head.className='closetPickHead';head.textContent=labels[s]+'を選ぶ（所持アイテムのみ）';box.append(head);
 if(!list.length){
  const p=document.createElement('p');
  p.textContent='この枠の所持アイテムはまだありません。ガチャを引いて手に入れましょう。';
  box.append(emptyArtEl('closet'),p);return;
 }
 for(const e of list){
  const d=document.createElement('button');d.className='bookItem rk'+rank(e.item)+(closetSel[s]===e.i?' closetChosen':'');d.type='button';
  const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='';img.src=e.item.img;crImg(img,s);
  if(isModelPhoto(e.item)&&img.classList)img.classList.add('noMultiply');
  const thumb=document.createElement('span');thumb.className='thumbStage';thumb.append(img); // task020: stage mini-card thumb
  const tx=document.createElement('span');tx.className='bookTx';
  const b=document.createElement('b');b.textContent=e.item.brand;
  const nm=document.createElement('span');nm.textContent=displayItemName(e.item.name);
  const meta=document.createElement('small');meta.textContent=yen(e.item.price)+' · ×'+(state.found[itemKey(e.item)]||0);
  tx.append(rarEl(e.item),b,nm,meta);
  const tr=tagRowEl(e.item);if(tr)tx.append(tr);
  d.append(thumb,tx);
  d.onclick=()=>{if(closetSet(s,e.i)){closetPickSlot=-1;renderCloset();}};
  box.append(d);
 }
}
function openClosetPicker(s){closetPickSlot=closetPickSlot===s?-1:s;renderCloset();}
// --- Dedicated closet view (v13, playtest E): the closet is its own
// screen. openClosetView hides the whole main view (CSS: #appMain.closetOpen
// > *:not(#closetView) is display:none) and shows #closetView; the judging
// result is rendered INSIDE the closet view by physically moving the
// shared #result section into #closetResultSlot (byId lookups in game.js /
// extras.js are unaffected by the move), and closeClosetView puts it back
// at its original anchor, hidden. closetSel is module state, so the chosen
// outfit survives every view switch untouched.
let resultHome=null;
function placeResultInCloset(){
 const r=byId('result'),slot=byId('closetResultSlot');
 if(!r||!slot)return;
 if(!resultHome&&r.parentElement)resultHome={parent:r.parentElement,next:r.nextSibling||null};
 if(r.parentElement!==slot)slot.append(r);
}
function placeResultHome(){
 const r=byId('result');if(!r)return;
 if(resultHome&&resultHome.parent){
  if(resultHome.parent.insertBefore)resultHome.parent.insertBefore(r,resultHome.next);
  else if(resultHome.parent.append)resultHome.parent.append(r);
 }
}
function setClosetView(open){
 const m=byId('appMain'),v=byId('closetView');
 if(v)v.hidden=!open;
 if(m){if(m.classList)m.classList.toggle('closetOpen',open);else m.className=open?'closetOpen':'';}
}
// --- View router (v15): real screen separation. Exactly one view section
// is unhidden at a time; switching resets scroll to the top. On the real
// page every switch pushes a history entry ({cr,view,sub}) so the browser
// back button walks views (and the closet result sub-state) in order; the
// outfit hash finish() writes via replaceState is preserved because
// finish() re-stamps the entry with navHistState(). In the widget trial
// build (in-memory storage shim, no usable history) pushState is skipped
// entirely and in-app controls drive the same transitions directly.
function inWidget(){try{return !!window.__crMem;}catch{return false;}}
function navHistState(){return {cr:1,view:navState.view,sub:navState.sub};}
function pushNav(){
 if(inWidget()||typeof history==='undefined')return;
 try{history.pushState(navHistState(),'');histOK=true;}catch{histOK=false;}
}
function outfitHashPresent(){
 try{return typeof location!=='undefined'&&/^#v[1-6]-/.test(location.hash||'');}catch{return false;}
}
function activateBook(){if(bookActivated)return;bookActivated=true;renderBook(true);}
function applyView(){
 for(const name in VIEW_ELS){const el=byId(VIEW_ELS[name]);if(el)el.hidden=name!==navState.view;}
 setClosetView(navState.view==='closet');
 const gear=byId('gearBtn');if(gear)gear.hidden=navState.view==='mypage'; // v180 (pro-audit M2): the gear is the way IN to the mypage - on the mypage itself it only points at itself, so it steps aside
 for(const name in TAB_ELS){
  const el=byId(TAB_ELS[name]);if(!el)continue;
  const on=name===navState.view;
  if(el.classList)el.classList.toggle('on',on);else el.className=on?'on':'';
  if(el.setAttribute)el.setAttribute('aria-current',on?'page':'false');
 }
 // v186 (task032): the tab underline is one sliding ink bar -
 // it travels to the active tab (and steps aside on the
 // mypage, which has no tab of its own).
 const ink=byId('tabInk');
 if(ink&&ink.style){const ix=Object.keys(TAB_ELS).indexOf(navState.view);if(ix>=0){ink.style.opacity='1';ink.style.transform='translateX('+(ix*100)+'%)';}else ink.style.opacity='0';}
 viewSeen[navState.view]=1;
 if(navState.view==='catalog'){
  if(bookActivated){const bc=byId('bookCounts');if(bc)bc.textContent=bookCountsText();}
  else activateBook();
 }
 if(navState.view==='gacha')syncGachaHome(); // v85: landing on the gacha view restores the home state (see syncGachaHome)
 if(navState.view==='mypage'){refreshRecords();updateVersionLabel();} // task029: the settings version display reads the version stamp (v157: the cr-version meta in the head; refreshed on every mypage landing)
 if(navState.view==='battle'&&typeof renderBattleHome==='function')renderBattleHome();
 scrollAppTop();
 if(typeof syncBgm==='function')syncBgm(); // task001: BGM follows the visible screen
}
// v175 (pro-audit U1): transient dialogs belong to the view that
// opened them - a real view change closes every one of them, so
// a modal never lingers over a screen it does not belong to
// (the odds dialog used to survive a tab switch into the catalog).
function closeTransientDialogs(){
 for(const id of ['detail','oddsDialog','forfeitDialog','ptsDialog','peakOverlay','giftOverlay']){const d=byId(id);if(d)d.hidden=true;}
}
function showView(name,opts){
 opts=opts||{};
 if(!VIEW_ELS[name])name='gacha';
 // v40: the Stage B slim-chrome state (masthead/toggle aside) belongs
 // to the gacha result only - any other view restores the chrome.
 if(name!=='gacha'&&typeof document!=='undefined'&&document.body&&document.body.classList){document.body.classList.remove('onStageB');document.body.classList.remove('onResultA');}
 if(name===navState.view&&navState.sub===null){applyView();return;}
 closeTransientDialogs(); // v175 (U1): the view actually changes - its dialogs end here
 if(name==='closet')closetEnter();
 else if(navState.view==='closet')closetLeave();
 // v63 (H 4): leaving the battle view mid-reveal forfeits the match
 // (battleLeaveView no-ops for every other phase).
 if(name!=='battle'&&navState.view==='battle'&&typeof battleLeaveView==='function')battleLeaveView();
 const prevView=navState.view;
 navState={view:name,sub:null};
 applyView();
 // v87: arriving at the gacha view from anywhere else always
 // lands on the home state - never on a leftover ceremony,
 // reveal or result. (Same-view re-applies skip this on
 // purpose: openPack calls showView mid-draw and restore()
 // settles its own result right after.)
 if(name==='gacha'&&prevView!=='gacha')goGachaHome();
 if(!opts.fromPop)pushNav();
}
function closetEnter(){
 // v63: the closet tab is Mirei's room now - entering opens the
 // room home (greeting + chat/consult choices), unless a judging
 // result is the state being restored (sub 'result').
 if(typeof roomEnabled==='function'&&roomEnabled()&&navState.sub!=='result'){roomEnter();return;}
 if(navState.sub==='result'){closetShowResult();return;}
 closetShowBuilder();
}
function closetLeave(){const cvw=byId('closetView');if(cvw&&cvw.classList)cvw.classList.remove('showingResult');placeResultHome();const r=byId('result');if(r)r.hidden=true;}
// The ONE in-app back pattern (v15): a single "← もどる" at the top of a
// sub-flow. In the closet it returns from a judging result to the builder;
// the old second button (closet-head もどる that left the whole view) is
// gone - leaving a view is the tab bar's job now.
function closetShowBuilder(){
 const cvw=byId('closetView');if(cvw&&cvw.classList)cvw.classList.remove('showingResult'); // v137
 const rh=byId('roomHome');if(rh)rh.hidden=true; // v63: leaving the room for the builder
 const rrb=byId('roomReturnBar');if(rrb)rrb.hidden=true; // v66: the consult return bar belongs to the result only
 const ctr=byId('closetToRoom');if(ctr)ctr.hidden=!(typeof roomEnabled==='function'&&roomEnabled());
 const r=byId('result');
 if(r&&byId('closetResultSlot')&&r.parentElement===byId('closetResultSlot'))r.hidden=true;
 const df=byId('closetDiff');if(df)df.hidden=true;
 const bar=byId('closetResultBar');if(bar)bar.hidden=true;
 const b=byId('closetBuilder');if(b)b.hidden=false;
 renderCloset();
}
function closetShowResult(){
 const rh=byId('roomHome');if(rh)rh.hidden=true; // v63: result replaces the room home
 const cvw=byId('closetView');if(cvw&&cvw.classList)cvw.classList.add('showingResult'); // v137: the one-page result cancels the list-scroll clearance while it is up
 const r=byId('result'),slot=byId('closetResultSlot');
 if(!r||!slot||r.parentElement!==slot)return;
 r.hidden=false;
 renderClosetDiff();
 const bar=byId('closetResultBar');if(bar)bar.hidden=false;
 const b=byId('closetBuilder');if(b)b.hidden=true;
 // v66: a restored consultation result also offers the room return
 if(typeof roomConsultShown==='function')roomConsultShown(null);
}
function popNavRecent(){return Date.now()-lastPopNavAt<600;}
function onPopState(e){
 lastPopNavAt=Date.now();
 const prevView=navState.view;
 const st=e&&e.state;
 let target;
 if(st&&st.cr&&VIEW_ELS[st.view])target={view:st.view,sub:st.sub||null};
 else target={view:'gacha',sub:null}; // state replaced by finish() or the initial entry: the gacha view is the default (v63 K: HOME is gone)
 if(target.view==='closet'&&navState.view!=='closet')closetEnter();
 else if(target.view!=='closet'&&navState.view==='closet')closetLeave();
 // v63 (H 4): browser-back out of the battle view forfeits a found
 // match the same way a tab tap does.
 if(target.view!=='battle'&&navState.view==='battle'&&typeof battleLeaveView==='function')battleLeaveView();
 navState={view:target.view,sub:target.sub};
 closeTransientDialogs(); // v175 (U1): browser back is a view change too - no dialog rides along
 applyView();
 if(target.view==='gacha'&&prevView!=='gacha')goGachaHome(); // v87: browser-back into the gacha view lands on the home state too
 if(target.view==='closet')closetEnter(); // v63: closetEnter routes to the room home or the judging result
}
function syncGachaToHash(){
 // Deep back-chains can leave the URL naming a different outfit than the
 // one on screen; re-tapping the gacha tab re-renders the URL's outfit.
 if(typeof restore!=='function')return;
 try{
  const h=(typeof location!=='undefined'&&location.hash)||'';
  const cur=typeof current!=='undefined'?String(current):'';
  if(h&&cur&&!h.includes(cur))restore();
 }catch{}
}
function initRouter(){
 for(const name in TAB_ELS){
  const el=byId(TAB_ELS[name]);if(!el)continue;
  el.onclick=()=>{
   if(typeof playSE==='function')playSE('se-tap'); // task001: tab switch
   if(navState.view===name){if(name==='gacha')syncGachaToHash();scrollAppTop();}
   else showView(name);
  };
 }
 // v63 (J): the gear button (fixed, top-right) is the only entry to
 // the records/settings screen now that the mypage tab is gone.
 // It is a plain button for now (CSS gear glyph); the id is stable
 // so a future finished-art plate can be wired through BTN_ART
 // ('gear' slug) the same way the other image buttons are.
 // v63 (K): the home view is gone with its draw button and links -
 // the gacha screen's own pull button covers the draw, and the
 // tabs + gear cover the navigation.
 // v143: the mypage remembers where it was opened FROM - its
 // own back button (a plain gear re-tap was the only way out,
 // and it read as no exit at all: user report 2026-12-01).
 let mypageFrom='gacha';
 const gear=byId('gearBtn');if(gear)gear.onclick=()=>{if(navState.view!=='mypage')mypageFrom=navState.view;showView('mypage');};
 const mpb=byId('mypageBack');if(mpb)mpb.onclick=()=>showView(mypageFrom);
 if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('popstate',onPopState);
 // A shared / versus outfit in the URL belongs to the gacha view,
 // which is also the default view (v63 K: HOME is gone).
 navState={view:'gacha',sub:null};
 applyView();
 if(!inWidget()&&typeof history!=='undefined'){try{history.replaceState(navHistState(),'');}catch{}}
}
function openClosetView(){showView('closet');}
function closeClosetView(){showView('gacha');}
// v181 (pro-audit B5): the catalog's own doorway into the builder.
// The builder it opens is the very component the room's consult
// menu opens (roomMenuConsult -> closetShowBuilder) - the view
// router runs first, so the room entry bookkeeping in
// closetEnter/roomEnter happens exactly as a tab entry would do
// it, and the conversation flow (intro phase included) is left
// for the room itself, untouched.
function openClosetBuilder(){showView('closet');closetShowBuilder();}
// Prepare a closet judging: encode the outfit like a drawn look and point
// the shared result renderer at it WITHOUT marking it as a draw. Returns
// the items, or null while any slot is empty.
function closetJudgeItems(){
 const items=closetItems();if(!items)return null;
 current='n'+closetSel.join('.');resultMode='ALL';pendingRecord='';
 return items;
}
// The shared judging sequence (builder button and, since task027,
// the gacha result's consult doorway): render the judging in the
// closet slot with the room's voice, then run the room consult
// bookkeeping. `judged` comes from closetJudgeItems().
function runClosetJudge(judged){
 placeResultInCloset();reviewSource='closet';
 const cvw=byId('closetView');if(cvw&&cvw.classList)cvw.classList.add('showingResult'); // v137: see closetShowResult
 try{if(typeof finish==='function')finish(true);}finally{reviewSource='gacha';}
 state.closetCount=(state.closetCount||0)+1;
 if(typeof roomConsultDone==='function')roomConsultDone();
 if(typeof roomConsultShown==='function')roomConsultShown(judged);
 try{state.closetLast=scoreV2(judged).overall;}catch{}
 if(typeof playSE==='function')playSE(state.closetLast>=70?'se-fanfare-high':'se-settle-soft'); /* task001: judge SE by score (roomConsultBand: overall>=70 is 'good'); v165: the low side settles softly (se-settle-soft) instead of the sting - this call site only, se-sting-low stays registered for any other use */
 save();updateClosetDiff(judged);
 const rh=byId('roomHome');if(rh)rh.hidden=true;
 byId('closetBuilder').hidden=true;byId('closetResultBar').hidden=false;
 navState={view:'closet',sub:'result'};pushNav();
 const v=byId('closetView');if(v&&v.scrollIntoView)v.scrollIntoView();
}
// task027: the result screen's doorway into the room. The drawn
// five become the consultation's selection (written into closetSel
// by catalog index, so the builder, the diff and the back route all
// treat them as the player's own picks), the view moves to the
// room, and the judging runs there - the score appears in the room
// and nowhere else.
function consultCurrentLook(){
 const items=(typeof selected==='function')?selected():null;
 if(!items||items.length!==5)return;
 let ok=true;
 items.forEach((it,i)=>{const idx=(typeof catalog!=='undefined'&&catalog[i])?catalog[i].indexOf(it):-1;closetSel[i]=idx;if(idx<0)ok=false;});
 if(!ok)return;
 const judged=closetJudgeItems();if(!judged)return;
 consultFromGacha=true; // v142: this doorway hands over a DRAWN look
 showView('closet');
 runClosetJudge(judged);
}
// Original slot pictograms for sharing without embedding a retailer photograph.
function garment(c,index,x,y,color){
 const paths=['M4 16 L18 9 Q24 18 30 9 L44 16 L38 26 L33 23 L33 42 L15 42 L15 23 L10 26 Z','M11 8 L36 8 L39 43 L27 43 L24 24 L21 43 L9 43 Z','M5 27 L15 15 L21 21 L28 24 L32 29 L42 30 L44 37 L5 37 Z','M8 22 L39 22 L41 41 L6 41 Z M15 22 C15 4 32 4 32 22','M6 30 Q6 12 23 12 Q39 13 38 30 L46 33 Q33 36 23 31 Z'];
 c.save();c.translate(x,y);c.scale(1.35,1.35);c.fillStyle=color;c.strokeStyle=color;c.lineWidth=2.5;const path=new Path2D(paths[index]);c.fill(path);c.stroke(path);c.restore();
}
async function poster(){
 const items=selected(),score=scoreLook(items),canvas=document.createElement('canvas');canvas.width=900;canvas.height=1240;
 const c=canvas.getContext('2d'),bg=c.createLinearGradient(0,0,900,1240);bg.addColorStop(0,'#F6F2FF');bg.addColorStop(1,'#DFF0FF');c.fillStyle=bg;c.fillRect(0,0,900,1240);
 const line=(text,x,y,size,color='#29243C',max=800,align)=>{c.fillStyle=color;c.font='bold '+size+'px sans-serif';if(align)c.textAlign=align;c.fillText(text,x,y,max);if(align)c.textAlign='left';};
 // v22: masthead = the stacked pack-style logo (preview build). In the
 // widget build the stacked logo file is omitted, so the load fails and
 // the poster falls back to the text masthead - same information, no
 // broken image either way.
 let logoDrawn=false;
 try{const li=await new Promise(res=>{const im=new Image();const to=setTimeout(()=>res(null),900);im.onload=()=>{clearTimeout(to);res(im);};im.onerror=()=>{clearTimeout(to);res(null);};im.src=CR_LOGO_STACKED;});if(li&&(li.naturalWidth||li.width)){c.drawImage(li,315,18,270,120);logoDrawn=true;}}catch{}
 if(!logoDrawn)line('CLOSET ROLL',450,105,54,'#29243C',800,'center');
 // v22 (editorial kit): the headline band (v26: title-ribbon.webp)
 // carries the SHORT classification headline in white, exactly like
 // the result screen; the longer title sentence goes below the band.
 // If the ribbon fails to load: draw the plum band directly.
 const vd=(typeof verdict==='function')?verdict(items,score):['mix',''];const head=(typeof stageHeadline==='function')?stageHeadline(items,score,vd[0],vd[1]):titleFor(items,score);
 let bandDrawn=false;
 try{const bi=await new Promise(res=>{const im=new Image();const to=setTimeout(()=>res(null),900);im.onload=()=>{clearTimeout(to);res(im);};im.onerror=()=>{clearTimeout(to);res(null);};im.src=CR_HEADLINE_PNG;});if(bi&&(bi.naturalWidth||bi.width)){c.drawImage(bi,50,158,800,155);bandDrawn=true;}}catch{}
 if(!bandDrawn){c.fillStyle='#533549';c.fillRect(50,158,800,155);}
 line(head,450,262,56,'#FFFFFF',736,'center');
 line(titleFor(items,score),50,392,58);
 line(score.overall+' POINTS',50,486,72,'#E92E61');line(yen(sumPrice(items)),850,481,42,'#29243C',400,'right');
 line(coverLine(items,score),50,542,30,'#686878');
 items.forEach((x,i)=>{const y=572+i*102;c.fillStyle=['#FFFFFF','#F0EBFA'][i%2];c.fillRect(42,y,816,92);
 garment(c,i,58,y+13,['#D8D8E4','#BFE0FF','#F0C8FF','#FFE9A8'][rank(x)]||'#EBD9FF');line(tiers[rank(x)]+'   '+labels[i]+'   /   '+x.brand,144,y+30,23,['#8A8A99','#2B7FD4','#A03BD0','#996600'][rank(x)]||'#7B2BD6',680);line(x.name,144,y+70,33,'#29243C',680);});
 line(specials(items,score).join(' · ')||'CLOSET ROLL EDITION',50,1108,25,'#E92E61');line(rarityText(score,specials(items,score)),50,1146,23,'#686878');
 const review=lookComment(items,score.balance);let row='',y=1184;for(const char of review){if(c.measureText(row+char).width>790){line(row,50,y,21,'#29243C');row='';y+=26;}row+=char;if(y>1218)break;}line(row,50,y,21,'#29243C');
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return;
 if(posterUrl)URL.revokeObjectURL(posterUrl);posterUrl=URL.createObjectURL(blob);
 const area=byId('posterArea'),img=new Image();img.alt='共有用コーデ表紙';img.src=posterUrl;
 const a=document.createElement('a');a.href=posterUrl;a.download='closet-roll.png';a.textContent='PNGを保存';area.replaceChildren(img,a);
 if(typeof File==='function'){const data={files:[new File([blob],'closet-roll.png',{type:'image/png'})]};if(navigator.canShare?.(data)){const b=document.createElement('button');b.textContent='画像を共有';b.onclick=async()=>{try{await navigator.share(data);eventLog('share',{kind:'file'});}catch{}};area.append(b);}}
 eventLog('poster',{mode:resultMode});
}
// --- v58: image buttons (Pome rev2 phase2 finished art) ---
// The fixed-label buttons swap their CSS skin for the delivered
// btn-<slug>-<state> art (label baked into the image). The hook
// tags the elements: it mirrors the label into aria-label, wraps
// the label in a .btnLabel span and appends the .btnArt layer;
// the state art (normal / :active / :disabled) is pure CSS in
// style.css. The widget build sets __crTextBtns (bundle.py
// SHIM): the 57 art files (~995 KB base64) are not bundled
// there, so widget buttons keep the CSS skin - the same split
// as the v57 score glyphs. copy-link is absent on purpose: the
// duel feature is retired.
// --- v59.1 repair (device check, iPhone screenshot 2026-11-26) ---
// v58 broke on device three ways: (1) the label was retired via
// .imgBtn{font-size:0;color:transparent} (specificity 0-1-0),
// which loses to ID rules - #moreResult button{font:inherit}
// (1-0-1), #share{font:inherit;color:#fff} (1-0-0) and
// #revealAll/#revealNext{font-size:...} (1-0-0) - so the raw
// label rendered at full size; (2) buttons are
// display:inline-flex (style.css line 769), so the label text
// node and the in-flow .btnArt sat side by side instead of the
// art covering the button; (3) textContent writers
// (toggleFavorite / resultApply on #favorite, finish() on
// #pull, battle-ui on the two "next" buttons) destroyed the
// appended .btnArt span, and the old init guard
// (classList.contains('imgBtn')) then refused to re-add it, so
// #favorite lost its art on the very first result. Fix: the
// label lives in a .btnLabel span retired with the sr-only clip
// pattern (immune to font/color specificity), the art layer is
// position:absolute over the button (v59.1 CSS block), label
// writers go through setBtnText(), and a MutationObserver
// re-runs ensureBtnArt() if anything still wipes the children.
const BTN_ART={
 // v149 (QA19): pull is NOT art-dressed any more. Its baked art
 // (btn-gacha-pull-*.webp) reads コーデを引く, and the imgBtn skin
 // hides the live text in a clipped .btnLabel span - so the v145
 // rename to もう一度引く never showed on device: the static HTML,
 // setGachaState('home') and the draw landing all wrote a label
 // nobody could see. The button now wears the live-text CSS skin
 // (same as the widget build, where __crTextBtns already neuters
 // the art system), so the label on screen is the label in code.
 // The art files stay in assets/ unused; the .art-gacha-pull CSS
 // rule stays too (v28 wired-skin references).
 // v181 (pro-audit B2): closetJudge is NOT art-dressed any more
 // either. Its baked plate (btn-mirei-consult-*.webp) is a beige
 // pill that never read as the screen's primary action, and the
 // imgBtn skin's disabled face hid the one state change the
 // builder depends on. The button now wears the home pink CTA's
 // CSS skin (see #closetJudge in style.css), so its label and
 // its enabled / disabled states are the ones in code. The art
 // files stay in assets/ unused, like the gacha-pull set.
 battleDraw:'battle-start',battleSubmit:'battle-confirm',
 // v123 hotfix: revealAll / revealNext are NOT art-dressed any
 // more. task030 (item 7) designed the reveal actions as the
 // quiet navy CSS pill, but the glossy plates (lavender
 // open-all / pink see-result) kept covering that skin on
 // device. The pair now wears the flat #revealAll / #revealNext
 // CSS in style.css; battleToDetail keeps the see-result plate.
 battleToDetail:'see-result',
 battleRematch:'rematch',battleToHome:'battle-home',battleGateGo:'battle-gacha',
 battleMatchCancel:'cancel',battleMatchNext:'next',battleClashNext:'next',
 poster:'make-image',favorite:'favorite',share:'share-x',
 closetReset:'reset',bookMore:'more'
};
function cleanBtnLabel(text){
 return String(text||'').replace(/^[✦⚔☆★\s]+/,'').replace(/^𝕏\s*/,'X').trim();
}
function btnParts(b){
 let label=null,art=null;
 for(const n of (b&&b.children)||[]){
  if(!n||!n.classList)continue;
  if(n.classList.contains('btnArt'))art=n;
  else if(n.classList.contains('btnLabel'))label=n;
 }
 return {label,art};
}
function ensureBtnArt(b,slug){
 if(!b||!b.classList)return;
 slug=slug||BTN_ART[b.id];if(!slug)return;
 if(!b.classList.contains('imgBtn')){
  const t=cleanBtnLabel(b.textContent);if(t)b.setAttribute('aria-label',t);
  b.classList.add('imgBtn','art-'+slug);
 }
 const parts=btnParts(b);
 if(parts.label&&parts.art)return;
 const label=parts.label||document.createElement('span');
 if(!parts.label){
  label.className='btnLabel';if(label.classList)label.classList.add('btnLabel');
  label.textContent=b.textContent||'';
 }
 const art=parts.art||document.createElement('span');
 if(!parts.art){
  art.className='btnArt';if(art.classList)art.classList.add('btnArt');
  art.setAttribute('aria-hidden','true');
 }
 b.replaceChildren(label,art);
}
function watchBtnArt(b,slug){
 if(typeof MutationObserver==='undefined'||!b.dataset||b.dataset.btnWatch)return;
 b.dataset.btnWatch='1';
 new MutationObserver(()=>ensureBtnArt(b,slug)).observe(b,{childList:true});
}
// Label writes for tagged buttons must go through here: a raw
// textContent assignment would destroy the .btnArt layer.
function setBtnText(b,text){
 if(!b)return;
 const label=b.classList&&b.classList.contains('imgBtn')?btnParts(b).label:null;
 if(label){
  label.textContent=text;
  const t=cleanBtnLabel(text);if(t)b.setAttribute('aria-label',t);
 }else b.textContent=text;
}
function initImageButtons(){
 if(typeof window!=='undefined'&&window.__crTextBtns)return; // widget build: CSS buttons stay
 for(const id in BTN_ART){
  const b=byId(id);if(!b||!b.classList)continue;
  ensureBtnArt(b,BTN_ART[id]);watchBtnArt(b,BTN_ART[id]);
 }
}
// --- v60: Mirei's delivered art (Pome: chibi face icons + fullbody) ---
// The chibi icons (192px webp, adopted over the standard-proportion
// set) replace the "M" initial wherever she speaks: the result /
// consultation review badge, the battle build screen's live
// reaction, the clash commentary and the battle verdict. The
// fullbody portrait stands on the home hero only (v61: the
// review-block portrait was removed - it duplicated the badge
// icon and overlapped the review copy).
// Expressions key off the EXISTING judgement only - no new emotion
// conditions: the review face is a pure function of personaTier /
// personaOffense (the same values outfitReview speaks with and
// resultExtras classifies by), the live face keys off the v51
// data-stage, the clash face off the slot / bonus point sign the
// commentary lines already use, and the verdict face mirrors the
// smitten / rage gates inside battleMireiLines verbatim. The
// widget build sets __crNoMireiArt (bundle.py SHIM): the art is
// never bundled there, so every hook below is a no-op and the
// initial / text-only presentation stays - the same split as the
// v57 glyphs, v58 buttons and v59 emblem / pouch animation.
const MIREI_FACE_SRC={
 normal:'assets/mirei-icon-normal.webp',smile:'assets/mirei-icon-smile.webp',
 softsmile:'assets/mirei-icon-softsmile.webp',
 akire:'assets/mirei-icon-akire.webp',angry:'assets/mirei-icon-angry.webp',
 shy:'assets/mirei-icon-shy.webp',
 // v68: pre-shy stage paths, reserved for the Pome commission
 // (design/brief-mirei-preshly-variants.md). v78: the chibi
 // pre-shy set was delivered (mirei-chibi-preshly-v1) and these
 // paths now hold real 192px webp art.
 surprise:'assets/mirei-icon-surprise.webp',
 hide:'assets/mirei-icon-hide.webp',
 avert:'assets/mirei-icon-avert.webp',
 // v144: the bust-extra three (Pome, adopted 2026-11-30; design
 // room-variant-mapping section 4), processed through the
 // v103-final pipeline into the same 192px frame as the nine.
 // Registered so the resolver can reach them; their firing
 // slots are the section-4 ones and no new ones are invented
 // here: shy-max is the Lv4 climax rung (tier-story peaks,
 // never plain conversation), sad is the listening / comfort
 // receptacle and confused the question-perplexity one. No
 // event carries those moods yet and no icon-side temperature
 // band speaks them, so - like the pre-shy paths in v68 -
 // they wait registered for the later adoption stage.
 sad:'assets/mirei-icon-sad.webp','shy-max':'assets/mirei-icon-shy-max.webp',
 confused:'assets/mirei-icon-confused.webp'};
 // v61: the fullbody portraits are NOT placed anywhere in the
 // current UI (review + home both removed) - the files stay in
 // work/assets for later use.
function mireiArtOff(){return typeof window!=='undefined'&&!!window.__crNoMireiArt;}
// --- v68/v70: TWO expression policies (user rules, 2026-11-27) ---
// The BUST-UP in the room keeps the strict ladder (room.js has
// its half): affection is carried by pose, and the blush
// (cheek-shy) is spent only at the very top.
// The chibi ICONS on this side (the result / consultation
// badge, the battle badges) follow the comment's temperature
// instead - the strict gating was judged wrong for the deformed
// icons, so v70 restores the pre-v68 mapping here: smitten and
// flutter wear the shy icon as soon as the lines themselves
// turn lovestruck. Rage outranks every band, exactly as in
// personaTier itself; praise is the professional rave (smile),
// as is an 85+ approve; bored / exasperated / scold are the
// exasperated registers (akire); the mid bands stay
// professional (normal).
// The pre-shy machinery below (MIREI_FACE_ART / mireiFaceStage
// and the reserved icon paths in MIREI_FACE_SRC) is dormant
// since v70 - kept for a future call, never resolved to.
// v78: that future call arrived - Pome delivered the chibi
// pre-shy icons (surprise / hide / avert, verified transparent
// and on-style), so the flags flip to true and the icon side
// resolves the rungs again, on the SAME temperature bands the
// lines already speak: flutter (90-94) startles (surprise rung),
// smitten at 95-99 hides her face (hide rung), and the blush
// itself (shy) is spent only at a perfect 100 - the v68 ladder,
// now with art. A battle draw averts her gaze (avert). Rage,
// praise / approve, and the exasperated registers are untouched,
// and the room's bust-up ladder (room.js) does not move at all.
const MIREI_FACE_ART={surprise:true,hide:true,avert:true};
function mireiFaceStage(stage){
 return MIREI_FACE_ART[stage]===false?'smile':stage;
}
function mireiFaceForTier(tier,overall,cls){
 if(tier==='rage')return 'angry';
 if(tier==='smitten')return overall>=100?'shy':mireiFaceStage('hide');
 if(tier==='flutter')return mireiFaceStage('surprise');
 if(tier==='praise')return 'smile';
 if(tier==='approve')return overall>=85?'smile':overall>=70?'softsmile':'normal';
 if(/^band[45]$/.test(tier)&&/^(stylish|wild_good)/.test(cls))return 'softsmile';
 if(tier==='bored'||tier==='exasperated'||tier==='scold')return 'akire';
 return 'normal';
}
function mireiFaceFor(items,score){
 if(!score||!score.v2||!score.reasons)return 'normal';
 return mireiFaceForTier(personaTier(score,personaOffense(items,score)),score.overall,score.cls);
}
// Swap the .personaInitial under root for the face img (the "M"
// text stays in the DOM under the art; an image error restores
// it). Safe no-op on stub DOMs and in the widget build.
function applyMireiFace(root,face){
 if(!root||mireiArtOff())return;
 let span=null;
 if(root.classList&&root.classList.contains('personaInitial'))span=root;
 else if(root.querySelector)span=root.querySelector('.personaInitial');
 if(!span||!span.classList)return;
 const src=MIREI_FACE_SRC[face]||MIREI_FACE_SRC.normal;
 let img=null;
 for(const n of span.children||[])if(n&&n.classList&&n.classList.contains('mireiFaceImg'))img=n;
 if(!img){
  img=document.createElement('img');img.className='mireiFaceImg';img.alt='';
  if(img.setAttribute)img.setAttribute('aria-hidden','true');
  img.onerror=()=>{if(img.remove)img.remove();span.classList.remove('hasFace');};
  span.append(img);
 }
 if(img.getAttribute?img.getAttribute('src')!==src:img.src!==src)img.src=src;
 span.classList.add('hasFace');
 if(span.dataset)span.dataset.face=face;
}
function setMireiResultFace(items,score){
 const face=mireiFaceFor(items,score);
 applyMireiFace(byId('reviewBlock'),face);
}
function initMireiArt(){
 if(mireiArtOff()||!document.querySelector)return;
 // v61: no fullbody portrait is placed anywhere (review + home
 // both removed) - only the face-icon badges are wired here.
 const rb=byId('reviewBlock');
 applyMireiFace(rb,'normal');
}
// task029: manual app update from the mypage settings area.
// The running version is read from the cr-version meta, which
// bundle.py stamps from sw.js SW_VERSION, so the settings display
// and the served page share one source and never drift apart.
// v157: the visible #crVersion pill is retired (audit H6) - the
// meta in the head carries the stamp now, with no on-screen label.
function updateVersionLabel(){
 const meta=(typeof document!=='undefined'&&document.querySelector)?document.querySelector('meta[name="cr-version"]'):null,slot=byId('updateCurrentVersion');
 if(!slot)return;
 const v=meta?String(meta.getAttribute('content')||'').trim():'';
 slot.textContent=/^v\d+$/.test(v)?v:'不明';
}
function updateCheckMsg(t){const m=byId('updateCheckMsg');if(m)m.textContent=t;}
let crUpdateBusy=false;
let crUpdateReloaded=false;
function crUpdateSleep(ms){return new Promise(res=>setTimeout(res,ms));}
// task029: wait until the worker installed by update() is the active one,
// or the registration is settled with nothing in flight (the new
// worker may already be active when the page itself is stale).
async function crWaitNewActive(oldActive){
 const started=Date.now();
 while(Date.now()-started<15000){
  try{
   const r=await navigator.serviceWorker.getRegistration();
   if(r&&r.active){
    if(r.active!==oldActive)return true;
    if(!r.installing&&!r.waiting)return true;
   }
  }catch{}
  await crUpdateSleep(250);
 }
 return false;
}
// task029: ask the controlling worker to refresh its HTML cache through its
// own stale-while-revalidate path, then wait until the cached body
// carries the new version stamp. A plain fetch from the page cannot
// do this: the worker answers it from the old cache entry, so the
// returned body would be stale even though the background refresh
// already stored the fresh one.
async function crRefreshHtmlCache(remoteVer){
 try{await fetch('/',{cache:'reload'});}catch(e){return false;}
 const started=Date.now();
 while(Date.now()-started<15000){
  try{
   const cache=await caches.open('cr-html-'+remoteVer);
   const hit=await cache.match('/');
   if(hit){
    const m=/name="cr-version" content="(v\d+)"/.exec(await hit.text());
    if(m&&m[1]===remoteVer)return true;
   }
  }catch(e){}
  await crUpdateSleep(500);
 }
 return false;
}
// task029: check for a newer release and, when one exists, switch to it with
// exactly one reload. Returns a short status for callers and tests:
// unsupported (no Service Worker here, widget build included),
// uptodate, updated, failed, busy. No controllerchange listener is
// installed, so nothing can reload the page a second time.
async function checkAppUpdate(){
 if(crUpdateBusy)return 'busy';
 const btn=byId('updateCheckBtn');
 const cur=byId('updateCurrentVersion');
 const curVer=cur?String(cur.textContent||'').trim():'';
 if(typeof inWidget==='function'&&inWidget()){
  updateCheckMsg('この環境では更新チェックを利用できません（現在のバージョン：'+curVer+'）');
  return 'unsupported';
 }
 if(typeof navigator==='undefined'||!('serviceWorker' in navigator)){
  updateCheckMsg('この環境では更新チェックを利用できません（現在のバージョン：'+curVer+'）');
  return 'unsupported';
 }
 crUpdateBusy=true;
 if(btn){btn.disabled=true;btn.textContent='更新を確認しています…';}
 try{
  let reg=null;
  try{reg=await navigator.serviceWorker.getRegistration();}catch(e){}
  if(!reg){
   try{reg=await navigator.serviceWorker.register('sw.js');}
   catch(e){
    updateCheckMsg('更新の確認に失敗しました。オフラインの可能性があります。');
    return 'failed';
   }
  }
  if(!reg){
   updateCheckMsg('更新の確認に失敗しました。');
   return 'failed';
  }
  const oldActive=reg.active||null;
  try{await reg.update();}
  catch(e){
   updateCheckMsg('更新の確認に失敗しました。オフラインの可能性があります。');
   return 'failed';
  }
  let remoteVer='';
  try{
   const res=await fetch('sw.js',{cache:'reload'});
   if(!res||!res.ok)throw new Error('sw fetch failed');
   const m=/const SW_VERSION = '([^']+)'/.exec(await res.text());
   remoteVer=m?m[1]:'';
  }catch(e){
   updateCheckMsg('更新の確認に失敗しました。オフラインの可能性があります。');
   return 'failed';
  }
  if(!remoteVer||remoteVer===curVer){
   updateCheckMsg('最新版です（'+curVer+'）');
   return 'uptodate';
  }
  if(!await crWaitNewActive(oldActive)){
   updateCheckMsg('更新の取得に失敗しました。時間をおいてもう一度お試しください。');
   return 'failed';
  }
  if(!navigator.serviceWorker.controller){
   if(!crUpdateReloaded){crUpdateReloaded=true;location.reload();}
   return 'updated';
  }
  if(!await crRefreshHtmlCache(remoteVer)){
   updateCheckMsg('更新の取得に失敗しました。時間をおいてもう一度お試しください。');
   return 'failed';
  }
  if(!crUpdateReloaded){crUpdateReloaded=true;location.reload();}
  return 'updated';
 }catch(e){
  updateCheckMsg('更新の確認に失敗しました。');
  return 'failed';
 }finally{
  crUpdateBusy=false;
  if(btn){btn.disabled=false;btn.textContent='最新版に更新';}
 }
}
function initExtras(){
 const issue=byId('issueLine');if(issue){const d=new Date();issue.textContent=d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日 ・ DAILY EDITION';}
 updateVersionLabel(); // task029: settings version display (reads the cr-version meta)
 const ub=byId('updateCheckBtn');if(ub)ub.onclick=()=>{checkAppUpdate();};
 // task012: the gacha mode is a draw-pool switch, not the v73
 // MEN/WOMEN toggle - its wiring lives in renderGachaMode /
 // setGachaMode (segmented switch + pouch tint), called from
 // renderGachaHome on every home landing. v157: the chip + dots
 // indicator that once mirrored the mode here is retired.
 // v133: the segmented switch above the pouch is the explicit
 // mode control; its pressed state is synced in renderGachaMode.
 const segM=byId('gachaModeSegM');if(segM)segM.onclick=()=>setGachaMode('M');
 const segL=byId('gachaModeSegL');if(segL)segL.onclick=()=>setGachaMode('L');
 // v140: the arrows flanking the home pack are a second,
 // thumb-sized route to the same switch (segment and swipe
 // stay). Left = mens, right = ladies - the segment's order.
 const arM=byId('modeArrowM');if(arM)arM.onclick=()=>setGachaMode('M');
 const arL=byId('modeArrowL');if(arL)arL.onclick=()=>setGachaMode('L');
 for(const id of ['quiet','vibrate','sound']){byId(id).checked=!!state[id];byId(id).onchange=e=>{state[id]=e.target.checked;save();};}
 if(typeof initSound==='function')initSound(); // task001: BGM/SE settings UI + unlock
 document.addEventListener('click',()=>{if(state.sound&&!audioContext){try{audioContext=new (window.AudioContext||window.webkitAudioContext)();}catch{}}},true);
 document.addEventListener('click',e=>{const t=e&&e.target;if(t&&typeof t.closest==='function'&&t.closest('button,#share,.card,.miniCard'))sfxClick();},true);
 const ol=byId('oddsLink');if(ol)ol.onclick=()=>{const d=byId('oddsDialog');if(d)d.hidden=false;}; // v143: the odds are a dialog now, not a one-way trip to the mypage (playtest item 10)
 const oc=byId('oddsClose');if(oc)oc.onclick=()=>{crDismissDialog(byId('oddsDialog'));}; // v186 (task032): the shared dialog exit
 const od=byId('oddsDialog');if(od)od.addEventListener('click',e=>{if(e.target===od)crDismissDialog(od);});
 const pb=byId('ptsBtn');if(pb)pb.onclick=()=>{openPtsDialog();}; // v188: the home's quiet doorway into the points shop
 for(const [id,kk] of [['drawKind1','1'],['drawKind5','5']]){const dk=byId(id);if(dk)dk.onclick=()=>{setDrawKind(kk);if(typeof playSE==='function')playSE('se-tap');};} // v191: the draw-kind selector only selects - the draw itself is the home button's (drawByKind)
 setDrawKind('5');
 const pc=byId('ptsClose');if(pc)pc.onclick=()=>{crDismissDialog(byId('ptsDialog'));};
 const pd=byId('ptsDialog');if(pd)pd.addEventListener('click',e=>{if(e.target===pd)crDismissDialog(pd);});
 wireBookSegs(); // v179 (pro-audit C6): the catalog filter chips (wired only where the segments exist)
 byId('bookSearch').addEventListener('input',()=>renderBook(true));
 byId('bookMore').onclick=()=>{bookShown+=50;renderBook(false);if(typeof playSE==='function')playSE('se-page');}; // task001: catalog page turn
 {const bb=byId('bookBuildBtn');if(bb)bb.onclick=()=>{if(typeof playSE==='function')playSE('se-tap');openClosetBuilder();};} // v181 (pro-audit B5): catalog -> builder doorway
 byId('detailClose').onclick=closeDetail;
 const giftOv=byId('giftOverlay');if(giftOv)giftOv.onclick=()=>closeGiftPresentation(); // v86: tap dismisses the gift presentation (and only the tap)
 byId('detail').addEventListener('click',e=>{if(e.target===e.currentTarget)closeDetail();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDetail();});
 if(byId('closetView')){
  byId('closetReset').onclick=()=>{closetResetAll();renderCloset();};
  byId('closetResultBack').onclick=()=>{
   // QA15 fix (task027): history.back() used to land on the entry
   // BELOW the result one - and the room's consult entry pushed no
   // history entry of its own, so back() fell through to
   // {view:'closet',sub:null} and onPopState reopened the ROOM HOME
   // instead of the builder, stranding the player's five picks one
   // screen away. The selection was never lost (closetSel survives);
   // the route was. Now: normalise the current entry in place and
   // show the builder directly - renderCloset repaints closetSel,
   // so the five picks come back exactly as they were.
   navState={view:'closet',sub:null};
   if(histOK){try{history.replaceState(navHistState(),'');}catch{}}
   closetShowBuilder();
  };
  byId('closetJudge').onclick=()=>{const judged=closetJudgeItems();if(!judged)return;consultFromGacha=false;runClosetJudge(judged);};
 }
 // v136: the poster button is retired from the result screen
 // (the generated image is too plain for the current bar, and
 // its share target X is paused) - poster() itself is retained
 // unreachable, so a future rebuild can re-wire it here.
 {const pb=byId('poster');if(pb)pb.onclick=poster;}
 byId('share').onclick=()=>eventLog('share_intent',{kind:'x'});
 // task027: #favorite is gone from the DOM (button retired); the
 // consult doorway takes its wiring slot. toggleFavorite itself is
 // retained - saved stars stay readable from My Page history.
 {const cb=byId('consultBtn');if(cb)cb.onclick=()=>consultCurrentLook();}
 // v58: the link-duel invite (対決リンクをコピー) is removed with the
 // duel feature - no handler is wired (the button no longer exists).
 initImageButtons();
 initMireiArt(); // v60/v61: Mirei's face icons only (no-op in the widget build)
 if(typeof initRoom==='function')initRoom(); // v63: room (no-op in the widget build)
 if(typeof initBattleUI==='function')initBattleUI();
 initRouter();
 refreshRecords();
}
