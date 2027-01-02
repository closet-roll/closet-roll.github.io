// 品・写真・購入先・抽選・記録。画面（game.js / scenes.js）からはここの関数だけを使う
const NUMW=[39.2, 36.0, 38.9, 38.7, 38.9, 37.6, 38.4, 40.7, 41.3, 38.3, 44.3, 13.4, 60.0];// 数字の絵の字幅
const TIER=['N','R','SR','SSR','UR'],SLOT=['トップス','ボトムス','シューズ','バッグ','小物'];
const DRAW_CFG={rates:[.555,.32,.09,.03,.005],god:.001,brand:.01,fresh:1.3};// 確率の表示もこの表から出す
let CAT=null,IT=[],POOL=[],IDX={};
async function loadCat(){const d=await (await fetch('cat.json')).json();CAT=d;IT=d.i.map((a,i)=>({i,id:a[0],slot:a[1],brand:a[2],name:a[3],price:a[4],tier:a[5],color:a[6],style:a[7],gender:a[8],white:a[9],ln:a[10],q:a[11]||''}));
 for(let s=0;s<5;s++)POOL.push([0,1,2,3,4].map(t=>IT.filter(x=>x.slot==s&&x.tier==t).map(x=>x.i)));IT.forEach(x=>IDX[x.id]=x.i)}
// 購入先：登録済みの店だけを本番どおりに出す。状態は3つ
//  buy=買える店がある / sold=登録はあるが全店が在庫切れ（購入ボタンもPRも出さず検索だけ） / none=登録なし（楽天とAmazonの検索だけ）
const linksOf=it=>it.ln.map(l=>({vendor:CAT.v[l[0]],href:l[1]<0?l[2]:CAT.t[l[1]][0]+l[2]+CAT.t[l[1]][1],pr:!!(l[3]&1),search:!!(l[3]&2),used:!!(l[3]&4),out:!!(l[3]&8),stock:l[3]&16?'在庫わずか':l[3]&32?'予約受付中':'',price:l[4],at:l[5]}));
const shopOf=it=>{const a=linksOf(it),real=a.filter(l=>!l.search),buy=real.filter(l=>!l.out),out=real.filter(l=>l.out);if(buy.length)return{st:'buy',buy,out,find:[]};if(real.length)return{st:'sold',buy:[],out,find:[{vendor:'楽天市場',href:'https://search.rakuten.co.jp/search/mall/'+encodeURIComponent(it.q)+'/',search:true}]};return{st:'none',buy:[],out:[],find:a}};
const yen=n=>'¥'+Number(n).toLocaleString('ja-JP');
if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
// 写真シート（16枚組・100枚組）
const SHEET=new Map();function sheet(u,max){let p=SHEET.get(u);if(p){SHEET.delete(u);SHEET.set(u,p);return p}p=fetch(u).then(r=>r.blob()).then(b=>createImageBitmap(b));SHEET.set(u,p);p.catch(()=>SHEET.delete(u));const k=[...SHEET.keys()];if(k.length>max){const o=k[0],q=SHEET.get(o);SHEET.delete(o);q.then(b=>setTimeout(()=>b.close&&b.close(),4000)).catch(()=>{})}return p}
const photo=async i=>({im:await sheet('p/'+(i>>4)+'.webp',4),x:i%16%4*320,y:(i%16>>2)*440,w:320,h:440});
// ───── 札の層。上から順に重ねる。1行＝1層で、絵も位置も中身もこの表だけを変えれば差し替わる
//  img: 絵の名（関数なら等級で変わる） / box: 置く場所 [x,y,w,h]（札は384x620） / draw: その上に描く中身。m=伏せ札か
const LAYERS=[
 {id:'紙の地',img:()=>'k2_paper',box:[0,0,384,620]},
 {id:'商品写真',box:[38,34,308,336],draw:(g,it,m,ph,[x,y,w,h])=>{g.beginPath();g.roundRect(x,y,w,h,10);g.clip();g.imageSmoothingQuality='high';if(m){g.globalCompositeOperation='multiply';g.drawImage(soft(ph.im,ph.x,ph.y,ph.w,ph.h,11,15),x,y,w,h)}else if(it.white){const q=g.createRadialGradient(x+w/2,y+h/2,w*.3,x+w/2,y+h/2,w*.72);q.addColorStop(0,'rgba(255,253,247,.9)');q.addColorStop(1,'rgba(255,253,247,0)');g.fillStyle=q;g.fillRect(x,y,w,h);g.globalCompositeOperation='multiply';g.drawImage(ph.im,ph.x,ph.y,ph.w,ph.h,x+(w-242)/2,y+4,242,333)}else g.drawImage(ph.im,ph.x,ph.y+5,ph.w,ph.w*h/w,x,y,w,h)}},
 {id:'縁',img:it=>'k2_edge'+it.tier,box:[0,0,384,620]},
 {id:'名前の紙片',img:()=>'k2_name',box:[32,374,320,136],draw:(g,it,m,ph,[x,y,w,h])=>{g.fillStyle='#3a282e';if(m){g.font='700 40px sm';g.textAlign='center';g.fillText('？？？',x+w/2,y+82);return}g.fillStyle='#665a5f';let z=23;do{g.font='700 '+z+'px sm';z--}while(g.measureText(it.brand).width>w-28&&z>12);g.fillText(it.brand,x+14,y+28);g.fillStyle='#2e1f25';g.font='700 28px sm';wrapT(g,it.name,w-34,3).forEach((l,n)=>g.fillText(l,x+14,y+59+n*31.5))}},
 {id:'価格の紙片',img:()=>'k2_price',box:[116,512,236,76],draw:(g,it,m,ph,[x,y,w,h])=>{g.fillStyle='#7a2a2a';g.textAlign='right';let z=42;const p=yen(it.price);do{g.font='700 '+z+'px sm';z--}while(g.measureText(p).width>w-58);g.fillText(p,x+w-20,y+50)}},
 {id:'織りネーム',img:it=>'k2_label'+it.tier,box:[20,16,0,58]},
];
const LY={};const layIm=n=>LY[n]||(LY[n]=fetch('a/'+n+'.webp').then(r=>r.blob()).then(b=>createImageBitmap(b)));
async function bake(i,m,k_=1,part){const it=IT[i],[ph,...im]=await Promise.all([photo(i),...LAYERS.map(l=>l.img&&layIm(l.img(it))),fonts]);const c=document.createElement('canvas');c.width=384*k_;c.height=620*k_;const g=c.getContext('2d');g.scale(k_,k_);g.imageSmoothingQuality='high';LAYERS.forEach((l,k)=>{const b=l.box;if(part!==undefined&&part!=(k>1?2:k))return;if(part==1){g.save();g.beginPath();g.roundRect(b[0],b[1],b[2],b[3],10);g.clip();g.drawImage(im[0],0,0,384,620);g.restore()}g.save();if(im[k])g.drawImage(im[k],b[0],b[1],b[2]||im[k].width/im[k].height*b[3],b[3]);if(l.draw)l.draw(g,it,m,ph,b);g.restore()});return c}
const bakeCard=i=>bake(i,0,1.5);// 持っている札／伏せ札（未所持でも縁・織りネーム・価格の層はそのまま）
function wrapT(g,t,w,mx){const k=t.match(/[A-Za-z0-9'&.()\/,+-]+|\s|./g)||[],L=[''];for(const q of k){if(g.measureText(L[L.length-1]+q).width>w&&L[L.length-1].trim())L.push(q.trimStart());else L[L.length-1]+=q}const o=L.map(s=>s.trim()).filter(Boolean);if(o.length>mx){o.length=mx;let s=o[mx-1];while(s&&g.measureText(s+'…').width>w)s=s.slice(0,-1);o[mx-1]=s+'…'}return o}
const soft=(im,sx,sy,sw,sh,w,h)=>{let c=document.createElement('canvas');c.width=sw;c.height=sh;let g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,sw,sh);g.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);const go=(W_,H_)=>{const d=document.createElement('canvas');d.width=W_;d.height=H_;const q=d.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,0,0,c.width,c.height,0,0,W_,H_);c=d};while(c.width>w*2)go(c.width>>1,c.height>>1);go(w,h);go(w*2,h*2);return c};
const zT=i=>{const k=[0,1,2].map(n=>'z'+n+'_'+i);if(ST.own[IT[i].id]){if(k.every(z=>T[z])){k.forEach(z=>T[z].u=now);return k[0]}k.forEach(load)}return cT(i)};// 手に取った時だけ、表示の2倍以上で細かく焼いた札（紙／写真／縁と紙片の3枚）
function deep(i,nx,ny,fn,dx,dy,o){const sh=(f,a,b)=>(u,v)=>{const p=f(u,v);p[0]+=a;p[1]+=b;return p};mesh('z0_'+i,nx,ny,fn,{});mesh('z1_'+i,nx,ny,sh(fn,dx,dy),{});mesh('z2_'+i,nx,ny,sh(fn,-dx*.35,-dy*.35),o)}
const cT=i=>(ST.own[IT[i].id]?'c_':'x_')+i;// 札の絵の名：持っていない品は伏せ札
// 抽選
const rnd=a=>a[Math.random()*a.length|0];
function pickTier(s,t){for(;t>0&&!POOL[s][t].length;t--);const l=POOL[s][t],w=l.map(i=>ST.own[IT[i].id]?1:DRAW_CFG.fresh);let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let k=0;k<l.length;k++)if((r-=w[k])<=0)return l[k];return l[0]}
function draw5(){const r=Math.random();let d,kind='';if(r<DRAW_CFG.god){kind='god';d=[0,1,2,3,4].map(s=>rnd([...POOL[s][3],...POOL[s][4]]))}
 else if(r<DRAW_CFG.god+DRAW_CFG.brand){const by={};IT.forEach(x=>{(by[x.brand]??=[[],[],[],[],[]])[x.slot].push(x.i)});const bs=Object.values(by).filter(b=>b.every(l=>l.length));if(bs.length){const b=rnd(bs);kind='brand';d=b.map(rnd)}}
 if(!d)d=[0,1,2,3,4].map(s=>{let q=Math.random(),t=0;while(t<4&&q>=DRAW_CFG.rates[t])q-=DRAW_CFG.rates[t++];return pickTier(s,t)});
 return{d,kind}}
// 記録
const KEY='cr19';const ST0=()=>({v:1,own:{},seen:{},draws:0,pts:0,ach:{},claim:{},ssr:0,god:0,jack:0,bust:0,high:0,max:0,cons:0,aff:0,done:{},dv:{},flag:{},visits:0,name:'',xp0:0,held:{},tq:[],gifts:0,shop:0,last:null,set:{se:1,vol:80,vib:1,quiet:0}});let ST=ST0();
function readST(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)ST=Object.assign(ST0(),s,{set:Object.assign(ST0().set,s.set)});else carry()}catch(e){}}
// 本番の記録からの引き継ぎ（元の記録は読むだけで書き換えない）：所持・既読・回数・ポイント・実績・最高点・名前・Lv・音の設定・ミレイとの距離と会話の進み
function carry(){const num=v=>Math.max(0,Number(v)||0),get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},o=get('closet-editorial-v1');if(!o||!o.found)return false;
 for(const k in o.found)if(IDX[k]!==undefined&&num(o.found[k])){ST.own[k]=num(o.found[k]);if(o.seen&&o.seen[k])ST.seen[k]=1}['memorial-scarf','memorial-gloves','memorial-brooch'].forEach((k,i)=>{if(num(o.found[k]))ST.gifts=Math.max(ST.gifts,i+1)});
 ST.draws=num(o.count);ST.pts=num(o.points);ST.ssr=num(o.ssr)+num(o.ur);ST.god=num(o.god);ST.high=num(o.high);ST.max=num(o.max);ST.cons=num(o.closetCount);ST.name=String(o.playerName||'').slice(0,12);if(o.packs){ST.jack=num(o.packs.jackpot);ST.bust=num(o.packs.bust)}
 for(const a of ACH)if(o.achDone&&o.achDone[a.id]){ST.ach[a.id]=num(o.achDone[a.id])||1;ST.claim[a.id]=1}
 ST.xp0=num(o.rankPts)-ST.draws*10-Object.keys(ST.ach).length*20;// Lvは本番の経験値そのまま（差はマイナスでも持つ）
 if(o.sound===false)ST.set.se=0;if(o.vibrate===false)ST.set.vib=0;
 const r=get('cr_room_v1');if(r){ST.aff=Math.min(100,num(r.affinity));for(const k in r.done||{})if(r.done[k])ST.done[k]=1;for(const k in r.flags||{})if(r.flags[k])ST.flag[k]=1;ST.visits=Math.max(Array.isArray(r.visitDays)?r.visitDays.length:num(r.visitDays),Object.keys(ST.done).length?1:0);ST.gifts=Math.max(ST.gifts,tierA())}
 for(const a of ACH)if(!ST.ach[a.id]){const p=a.prog();if(p[0]>=p[1])ST.held[a.id]=p[0]}// 本番でまだ付いていない実績は、付いていないまま移す
 ST.from='v1';save();return true}
let svT=0;const save=()=>{clearTimeout(svT);svT=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}},120)};
const kinds=()=>Object.keys(ST.own).length,tierA=()=>ST.aff>=90?3:ST.aff>=50?2:ST.aff>=20?1:0;
// 実績：[id, 系統, 等級, 名, 条件, pt, 進み]
const ACH=[['first-draw','gacha','bronze','はじめの一着','1回引く',10,()=>[ST.draws,1]],['draws-10','gacha','bronze','ガチャ10回','10回引く',30,()=>[ST.draws,10]],['draws-25','gacha','bronze','ガチャ25回','25回引く',30,()=>[ST.draws,25]],['draws-50','gacha','silver','ガチャ50回','50回引く',80,()=>[ST.draws,50]],['draws-100','gacha','gold','ガチャ100回','100回引く',150,()=>[ST.draws,100]],
['book-10','catalog','bronze','図鑑10種','10種集める',20,()=>[kinds(),10]],['book-30','catalog','bronze','図鑑30種','30種集める',20,()=>[kinds(),30]],['book-50','catalog','bronze','図鑑50種','50種集める',50,()=>[kinds(),50]],['book-100','catalog','silver','図鑑100種','100種集める',80,()=>[kinds(),100]],['book-200','catalog','silver','図鑑200種','200種集める',100,()=>[kinds(),200]],['book-300','catalog','silver','図鑑300種','300種集める',120,()=>[kinds(),300]],['book-half','catalog','gold','図鑑の半分','半分を埋める',300,()=>[kinds(),Math.ceil(IT.length/2)]],
['ssr-1','ssr','bronze','SSR 1枚','SSRを1枚引く',30,()=>[ST.ssr,1]],['ssr-3','ssr','bronze','SSR 3枚','SSRを3枚引く',40,()=>[ST.ssr,3]],['ssr-5','ssr','silver','SSR 5枚','SSRを5枚引く',60,()=>[ST.ssr,5]],['ssr-10','ssr','gold','SSR 10枚','SSRを10枚引く',150,()=>[ST.ssr,10]],
['consult-1','consult','bronze','はじめての相談','1回診てもらう',10,()=>[ST.cons,1]],['consult-5','consult','bronze','相談5回','5回診てもらう',30,()=>[ST.cons,5]],['consult-10','consult','silver','相談10回','10回診てもらう',50,()=>[ST.cons,10]],['consult-25','consult','silver','相談25回','25回診てもらう',80,()=>[ST.cons,25]],['consult-50','consult','gold','相談50回','50回診てもらう',150,()=>[ST.cons,50]],
['score-70','score','bronze','70点','70点以上を取る',20,()=>[ST.high,70]],['score-80','score','bronze','80点','80点以上を取る',30,()=>[ST.high,80]],['score-85','score','bronze','85点','85点以上を取る',40,()=>[ST.high,85]],['score-90','score','silver','90点','90点以上を取る',80,()=>[ST.high,90]],['score-95','score','silver','95点','95点以上を取る',100,()=>[ST.high,95]],['h-100','score','gold','100点','100点を取る',300,()=>[ST.high,100]],
['total-50k','total','bronze','総額5万円','5万円以上を引く',20,()=>[ST.max,5e4]],['total-100k','total','bronze','総額10万円','10万円以上を引く',30,()=>[ST.max,1e5]],['total-200k','total','silver','総額20万円','20万円以上を引く',60,()=>[ST.max,2e5]],['total-300k','total','gold','総額30万円','30万円以上を引く',150,()=>[ST.max,3e5]],
['room-2','room','bronze','少し近づく','ミレイとの距離が縮まる',30,()=>[tierA(),1]],['room-4','room','gold','いちばん近く','距離が最も近くなる',200,()=>[tierA(),3]],
['h-god','hidden','gold','総SSRの5枚','SSR以上だけの5枚を引く',200,()=>[ST.god,1]],['h-jackpot','hidden','silver','全身高額','全品7万円以上を引く',100,()=>[ST.jack,1]],['h-bust','hidden','bronze','全身節約','全品4千円以下を引く',30,()=>[ST.bust,1]],['h-dupe5','hidden','bronze','同じ品を5つ','同じ品を5つ集める',50,()=>[Math.max(0,...Object.values(ST.own)),5]],['h-shop','hidden','bronze','買い物へ','購入先をのぞく',20,()=>[ST.shop,1]]
].map(a=>({id:a[0],ser:a[1],gr:a[2],name:a[3],desc:a[4],pt:a[5],prog:a[6]}));
ACH.push({id:'platinum',ser:'platinum',gr:'platinum',name:'白金の一枚',desc:'すべての金を集める',pt:0,prog:()=>{const g=ACH.filter(a=>a.gr=='gold');return[g.filter(a=>ST.ach[a.id]).length,g.length]}});
// 経験値：1品引くごとに2、実績1つにつき20（本番と同じ曲線）
const LV_MAX=100,lvXp=n=>n<=1?0:Math.round(13*(n-1)+2.2*(n-1)*(n-1)),xpNow=()=>ST.xp0+ST.draws*10+Object.keys(ST.ach).length*20;
function lvNow(){const x=xpNow();let l=1;while(l<LV_MAX&&lvXp(l+1)<=x)l++;const a=lvXp(l),b=l<LV_MAX?lvXp(l+1):0;return{lv:l,into:x-a,need:b?b-a:0,left:b?b-x:0}}
// 引き継ぎの時点で条件を満たしていた実績(held)は、こちらで遊んで数が進んだ時に、1回につき1つずつ届く
function achCheck(){let n=0,h=0;for(const a of ACH){if(ST.ach[a.id])continue;const p=a.prog(),q=ST.held[a.id];if(p[0]<p[1]||q!==undefined&&(h||p[0]<=q))continue;if(q!==undefined){h=1;delete ST.held[a.id]}ST.ach[a.id]=Date.now();n++;ST.tq.push(a.id)}if(n)self.abKick&&abKick();return n}// 受け取り(縫いつけ)は実績の場面で
const unsewn=()=>ACH.filter(a=>ST.ach[a.id]&&!ST.claim[a.id]).length;
function gain(d,kind){ST.draws++;ST.pts+=10;const fresh=d.map(i=>!ST.own[IT[i].id]);d.forEach(i=>{const k=IT[i].id;ST.own[k]=(ST.own[k]||0)+1;if(IT[i].tier>=3)ST.ssr++});const s=d.reduce((a,i)=>a+IT[i].price,0);ST.max=Math.max(ST.max,s);if(d.every(i=>IT[i].tier>=3))ST.god++;if(d.every(i=>IT[i].price>=7e4))ST.jack++;if(d.every(i=>IT[i].price<=4000))ST.bust++;achCheck();save();return fresh}
const fonts=(async()=>{const a=[['sm','f/sm.woff2'],['kd','f/kd.woff2']];await Promise.all(a.map(async([n,u])=>{try{const f=new FontFace(n,await (await fetch(u)).arrayBuffer());await f.load();document.fonts.add(f)}catch(e){}}))})();
