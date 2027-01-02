// 引く場面（入口の扉 → 上着 → 開封 → めくり → 結果）と、カーテンの向こうの相談
const TN=['N','R','SR','SSR','UR'],TC=[[.78,.78,.86],[.45,.72,.95],[.72,.45,1],[1,.78,.3],[1,.86,.84]],RED=[.74,.2,.2],ROWS=6;
const sysCalm=matchMedia('(prefers-reduced-motion: reduce)').matches;let calm=sysCalm;
let NEXT=null,RES=null,drawKind='',fresh=[];const fix=()=>({low:0,sr:2,ssr:3,ur:4})[location.hash.slice(1)];
let mode='home',cards=[],U=1,S={},now=0,parts=[],spot=null,zoom=null,rails=[],droop=0,say=null,sayA=new Sp(0,260,22),total=new Sp(0,40,13),tagA=new Sp(0,210,17),btnA=new Sp(0,230,18),titleA=new Sp(1,120,16),stampS=null,scoreV=0,scoreA=0,sealBroke=0,skip=null,gustAt=0,lastTouch=0,run=0;
const cam={z:new Sp(1,70,17),n:new Sp(0,40,13),g:new Sp(0,60,14),sh:0,x:0,y:0,gx:195,gy:400,gc:[1,.72,.42],bg:'bg'};
const J={x:new Sp(195,120,18),y:new Sp(300,120,18),s:new Sp(.58,110,19),a:new Sp(0,42,3.4),sq:new Sp(0,260,11),op:new Sp(0,90,11),gl:new Sp(1,50,14),sl:new Sp(0,46,6.4),sr:new Sp(0,46,6.4),show:1};
// カーテン：左端 l と右端 r。引くほど札が寄せられ、覆いきると向こうの部屋
// ハンガー5本：糸に掛かって待ち、札を1枚ずつ受け止める。m=素材（-1は木、0〜4は等級）
const HG=[0,1,2,3,4].map(i=>({i,x:new Sp(0,120,15),y:new Sp(0,130,16),w:new Sp(44,120,17),f:new Sp(.6,90,13),a:new Sp(0,46,2.6),m:-1,o:i,sp:0,al:1,hold:0,on:0,ld:new Sp(0,730,17)}));
const CPOS=[3,0,1,2,4];// 品 → 相談での位置
const BW=()=>34*U;// 相談で両端に残る束の幅
const MQ=()=>({x:mode=='home'||mode=='pull'?W-4-S.sp*2.5:mode=='result'?S.cl-28*U:mode=='consult'?W-58*U:W-50*U,y:36*U});// 鈴の場所
const HX=[-157,-121,97,127,157],GAP=.27,hmat=h=>h.m<0?'hw':'h'+h.m;
const C={l:new Sp(2000,190,21),r:new Sp(2200,190,24),tick:0,busy:0,g:null};
const L={p:0,v:0,f:0,fx:0,fy:1,grab:null,len:0,kx:new Sp(0,120,9),ky:new Sp(0,150,13),bx:new Sp(0,90,6),by:new Sp(0,120,9),row:0,hint:new Sp(0,120,7)};
const M={x:new Sp(195,90,17),y:new Sp(70,90,17),w:new Sp(330,90,18),b:new Sp(0,210,9),r:new Sp(0,120,9),a:new Sp(1,120,20),face:'normal',old:null,ft:1};
// ───── 音：全部その場で合成する
const snd={on:true,c:null,b:{},start(){if(!this.c){const A=self.AudioContext||self.webkitAudioContext;if(!A)return;this.c=new A();this.o=this.c.createDynamicsCompressor();this.g=this.c.createGain();this.g.gain.value=.5;this.g.connect(this.o);this.o.connect(this.c.destination);const n=this.c.createBuffer(1,11025,22050),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.n=n}if(this.c.state=='suspended')this.c.resume().catch(()=>{})},
 get ok(){return this.on&&this.c&&this.c.state=='running'},
 pluck(f,v=.5,br=.5,at=0){if(!this.ok)return;f=Math.round(f);const k=f+'|'+br;let b=this.b[k];if(!b){const sr=22050,n=Math.round(sr*.85),N=Math.round(sr/f);b=this.c.createBuffer(1,n,sr);const d=b.getChannelData(0);let p=0;for(let i=0;i<N;i++){p=p*(1-br)+(Math.random()*2-1)*br;d[i]=p*1.5}for(let i=N;i<n;i++)d[i]=(d[i-N]+d[i-N+1||0])*.4975;for(let i=0;i<300;i++)d[n-1-i]*=i/300;this.b[k]=b}const s=this.c.createBufferSource(),g=this.c.createGain();s.buffer=b;g.gain.value=v;s.connect(g);g.connect(this.g);s.start(this.c.currentTime+at)},
 noise(f,q,d,v,f2){if(!this.ok)return;const t=this.c.currentTime,s=this.c.createBufferSource(),b=this.c.createBiquadFilter(),g=this.c.createGain();s.buffer=this.n;s.loop=true;b.type='bandpass';b.Q.value=q;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02,d*.2));g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(b);b.connect(g);g.connect(this.g);s.start(t,Math.random()*.3);s.stop(t+d)},
 tone(f,d,v,type='sine',at=0,f2){if(!this.ok)return;const t=this.c.currentTime+at,o=this.c.createOscillator(),g=this.c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(this.g);o.start(t);o.stop(t+d)},
 bell(f,v=.16,d=1.2,at=0){this.tone(f,d,v,'sine',at);this.tone(f*2.76,d*.45,v*.35,'sine',at);this.tone(f*5.4,d*.2,v*.16,'sine',at)},
 cloth(v=.1){this.noise(R(900,1700),.8,.16,v,500)},pop(i){this.tone(190+i*18,.09,.34,'triangle',0,90);this.noise(2600,3,.04,.3);this.pluck(NOTE[i+2],.34,.7)}};
const NOTE=[196,220,262,294,330,392,440,523,587,659,784,880,1047,1175,1319];
let buzzOn=true;const buzz=m=>{try{navigator.vibrate&&buzzOn&&navigator.vibrate(m)}catch(e){}};
// ───── 粒
function part(k,x,y,vx,vy,life,c,s,g=600,dr=1.6){if(calm&&parts.length>24)return;if(parts.length<150)parts.push({k,x,y,vx,vy,l:life,L:life,c,s,g,dr,a:R(6.28),w:R(-9,9)})}
const fibre=(x,y,n,c=RED,sp=180)=>{for(let i=0;i<n;i++){const a=R(6.28),v=R(.3,1)*sp;part(0,x,y,Math.cos(a)*v,Math.sin(a)*v-sp*.4,R(.5,1),c,R(7,15),420,2.2)}};
const spark=(x,y,n,c,sp=220,s=12)=>{for(let i=0;i<n;i++){const a=R(6.28),v=R(.2,1)*sp;part(1,x,y,Math.cos(a)*v,Math.sin(a)*v,R(.35,.9),c,R(.5,1)*s,60,2.8)}};
const ring=(x,y,c,s,l=.5)=>part(2,x,y,0,0,l,c,s,0,0);
// ───── 配置
function layout(){const w=innerWidth,h=innerHeight;W=w;H=h;D=Math.min(3,devicePixelRatio||1);if(w*h*D*D>5.8e6)D=Math.sqrt(5.8e6/(w*h));layoutRes();U=Math.min(W/390,H/790,1.5);const wide=S.wide=W>H*1.3&&H<640;if(wide)U=Math.max(U,Math.min(.74,H/560));S.bu=wide?Math.max(U,.9):U;document.body.classList.toggle('wide',wide);
 const nb=NB*U+SB,js=Math.min(.62*U,(H-nb-176*U)/700);S.J={x:W/2,s:js,y:Math.max(140*U,(H-nb-690*js)*.5)};const sp=Math.max(45,47*U),mw=Math.min(212*U,W-3*sp-12*U);S.sp=sp;S.box={x:W-4-sp*.5,y:36*U};S.odds={x:W-4-sp*1.5,y:36*U};S.me={x:7*U+mw/2,y:36*U,w:mw,h:mw*138/520};S.dep={x:W-42*U,y:H-nb-48*U,w:62*U};

 const cw=Math.min(118*Math.min(W/390,1.35),(H-226)/3.78,160),ch=cw*1.6146,gp=cw*GAP,gx=Math.min(10,cw*.07)+cw,tot=2*(ch+gp)+14*U,top=34*U+Math.max(0,(H-214*U-34*U-tot)*.5);S.cw=cw;S.ch=ch;
 const r1=top+gp+ch+14*U;S.slot=[];for(let i=0;i<5;i++){const r=i>2?1:0;S.slot.push({x:r?W/2+(i-3.5)*gx:W/2+(i-1)*gx,y:(r?r1:top)+gp+ch/2})}
 S.railY=[top,r1];
 S.btnY=wide?H-32*S.bu-SB:H-38*U-10-SB;S.buy={x:0};const ww=W-66*U;S.bx=Math.min(82*S.bu,ww/4);S.b1={x:ww/2-S.bx,y:S.btnY};S.hb=ww/2+S.bx;S.cl=ww;S.hy=S.btnY;
 {const cr=Math.min(cw,(ww-12)/3-3),gr=cr+Math.min(10,cr*.05);S.cwr=cr;S.slotR=S.slot.map((s,i)=>({x:i>2?ww/2+(i-3.5)*gr:ww/2+(i-1)*gr,y:(i>2?r1:top)+cr*(GAP+.8073)}));S.py=(S.slotR[4].y+cr*.8073+S.btnY-28*U)/2}
 // 相談：札は3枚＋2枚で大きく。空いた3マス目に点数。効いた組（下・靴・鞄）が上段で隣り合う
 const ky=H/844,kq=Math.min(W/390,ky*1.06,1.6),c0=(ky<.9?372:393)*ky,bt_=S.btnY-25*U,cg=ky<.9?0:585*ky,kw=Math.min(94*W/390,97*kq,(bt_-c0-31*LU())/2/(1.6146+GAP),cg?(bt_-21*LU()-cg)/(1.6146+GAP):1e3),c1=cg||Math.min(580*ky,bt_-21*LU()-kw*(1.6146+GAP)),kh=kw*1.6146,kx=W/2+4*U,kg=kw+8*U;S.kw=kw;S.kh=kh;S.railC=[c0,c1];S.cs=CPOS.map(k=>({x:kx+((k%3)-1)*kg,y:(k>2?c1:c0)+kw*GAP+kh/2}));S.Mc={x:W/2+28*kq,y:125*ky,w:312*kq};S.stamp={x:kx+kg,y:c1+18*ky+kw*(GAP+.42),r:71*kq};S.sc={x:kx+kg+4*kq,y:c1+18*ky+kw*(GAP+.42)+57*kq,h:38*kq};
 S.say={x:W/2,y:113*ky,w:302*kq};
 if(wide)layWide();
 S.ty=Math.min(64*U,(S.J.y-26*U)*.52);place(true);dom();wake(300)}
// 横向き：5枚を1本の糸に並べ、相談ではミレイを左、札を右に置く
function layWide(){const ww=W-66*U,top=40*U,foot=S.btnY-29*S.bu,w=Math.min((ww-40)/5.5,(foot-top-84*U)/(1.6146+GAP)),g=w*1.07,y=top+w*(GAP+.8073);S.cw=S.cwr=w;S.ch=w*1.6146;S.railY=[top,top];S.slot=[0,1,2,3,4].map(i=>({x:W/2+(i-2)*g,y}));S.slotR=S.slot.map((s,i)=>({x:ww/2+(i-2)*g,y}));S.py=(y+S.ch/2+14*U+foot)/2;
 const x0=W*.36,k=Math.min((W-22*U-x0)/5.4,(foot-top-92*U)/(1.6146+GAP)),kg=k*1.06,cx=(x0+W-22*U)/2;S.kw=k;S.kh=k*1.6146;S.railC=[top,top];S.cs=CPOS.map(q=>({x:cx+(q-2)*kg,y:top+k*(GAP+.8073)}));const by=top+k*(GAP+1.6146),r=Math.min(96*U,foot-by-4*U);S.Mc={x:W*.18,y:86*U,w:Math.min(W*.4,H*.9)};S.ccx=cx;S.stamp={x:cx-34*U,y:by+r*.56+4*U,r};S.sc={x:cx+50*U,y:by+r*.56+4*U,h:44*U};S.say={x:W*.18,y:S.Mc.y+4*U,w:Math.min(330*U,W*.34)}}
function place(hard){const f=(s,v)=>{s.t=v;if(hard){s.x=v;s.v=0}};
 if(mode=='home'||mode=='pull'||mode=='rewind')hangT(hard);if(mode=='home'||mode=='pull'){const k=1+.13*L.p/ROWS;f(J.x,S.J.x);f(J.y,S.J.y-L.p*3*U);f(J.s,S.J.s*k);f(C.l,W+30*U);f(C.r,W+190*U)}
 else if(mode=='burst'||mode=='cards'||mode=='result'){hangT(hard);if(mode=='result'){f(C.l,S.cl);f(C.r,W+150*U)}S.peek=Math.max(S.slot[4].y+S.ch/2+34*U,H-250*U);f(J.y,mode=='result'?H+60:S.peek);f(J.s,S.J.s*.92)}
 else if(mode=='consult'){f(M.x,S.Mc.x);f(M.y,S.Mc.y);f(M.w,S.Mc.w);f(J.y,H+40);if(!C.busy){f(C.l,-150*U);f(C.r,BW())}}
 rails.forEach((r,i)=>r.y=mode=='consult'?S.railC[i]:S.railY[i]);
 cards.forEach((c,i)=>{if(c===spot||c===zoom||c.held)return;const q=slotOf(c);if(mode=='rewind'||c.wait)return;f(c.x,q.x);f(c.y,q.y);f(c.w,mode=='consult'?S.kw:mode=='result'?S.cwr:S.cw)});
 if(zoom)aim(zoom,hard)}
const slotOf=c=>mode=='consult'?S.cs[c.i]:mode=='result'?S.slotR[c.s]:S.slot[c.s];
// 部屋の糸：上着の鉤を通って左右へ
const strY=x=>{const q=jm(250,-22),y=q[1]-9*J.s.x,l=x<q[0],t=clamp(l?(x+10)/(q[0]+10):(x-q[0])/(W+10-q[0]));let d=(l?mix(y-17*U,y,t):mix(y,y-25*U,t))+6*4*t*(1-t);for(const e of loads(-1))d+=e[1]*sinkK(Math.abs(x-e[0])/(80*LU()));return d};
function hangT(hard){const hm=mode=='home'||mode=='pull'||mode=='rewind';for(const h of HG){if(h.hold)continue;const c=cards[h.i],q=hm?null:mode=='result'?S.slotR[c?c.s:h.i]:S.slot[c?c.s:h.i],x=hm?W/2+(h.hx??HX[h.i])*U:q.x;h.x.t=x;h.w.t=hm?88*U:(mode=='result'?S.cwr:S.cw)*.89;h.f.t=hm?.62:1;if(hard){h.x.x=x;h.w.x=h.w.t;h.f.x=h.f.t;h.y.x=hm?strY(x):S.railY[h.i>2?1:0]}}}
// どのハンガーも木の音。SSR以上だけ先端の金具が小さく鳴る
function clack(m=-1,v=1){if(!snd.ok)return;const t=now;if(t-(clack.t||0)<28)return;clack.t=t;snd.tone(R(560,640),.05,.3*v,'triangle',0,300);snd.noise(1900,2.5,.03,.26*v);if(m>2)snd.tone(m==3?1240:1560,.34,.06*v)}
// 素材が変わる：鉤を軸にくるりと回る間に入れ替わる
function remat(h,m){if(h.m==m)return;const k=run;anim(calm?80:m>2?620:380,t=>{h.sp=Math.PI*(m>2?4:2)*t;if(t>.3&&h.m!=m){h.m=m;const q=h.y.x;if(m>1)spark(h.x.x,q+14*U,m>2?14:7,TC[m],190,13);clack(m,1)}},'io').then(()=>{h.sp=0;h.m=m})}
const aim=(c,hard)=>{const w=Math.min(W*.7,(H-250*Math.min(U,1.1))/1.6146,330);for(const[s,v]of[[c.x,W/2],[c.y,Math.max(w*.8073+14*U,(H-208*Math.min(U,1.1))/2)],[c.w,w]]){s.t=v;if(hard)s.x=v}};
const mkRail=y=>({y,d:new Float32Array(25),v:new Float32Array(25),g:0,a:1,hit:0});
// 糸の高さ＝はじいた波＋全体のたるみ＋掛かっているハンガーの重み
const rowOf=h=>{const c=cards[h.i];return S.wide?0: c?(c.rl??(c.s>2?1:0)):h.i>2?1:0};
const loads=i=>{const o=[];for(const h of HG){if(Math.abs(h.ld.x)<.02)continue;if(i>=0&&rowOf(h)!=i)continue;const c=cards[h.i];o.push([i>=0&&c&&!c.gone&&!c.fly&&!c.wait&&c!==spot&&c!==zoom?c.x.x:h.x.x,h.ld.x])}return o};
const ry=(r,x)=>{const t=clamp((x+14)/(W+28))*24,i=Math.min(23,t|0),k=S.wide?0:rails.indexOf(r);return railAt(r.y,(k?10:12)*LU(),loads(k),x)+mix(r.d[i],r.d[i+1],t-i)};
function loadStep(h){const hm=mode=='home'||mode=='pull'||mode=='rewind',u=LU();for(const g of HG){const c=cards[g.i],on=!hm&&c&&!c.gone&&!c.fly&&!c.wait&&!c.held&&c!==spot&&c!==zoom&&c.hang.x>.55,r=!hm&&rails[rowOf(g)];
  if(c&&c.held&&c.shown&&r&&(mode=='result'||mode=='consult')){// 札を下げると、外れるまで鉤が糸を引っ張る
   const y=c.y.x-c.w.x*(.8073+GAP),b=railAt(r.y,(rails.indexOf(r)?10:12)*u,[],c.x.x),d=y-b;if(!c.free&&d>-3&&d<24*u){g.ld.x=g.ld.t=Math.max(0,d);g.ld.v=0;continue}
   if(!c.free){c.free=1;g.ld.k=180;g.ld.c=11;if(d>0){clack(c.tier,1);snd.pluck(330,.4);buzz(8);for(const q of HG)if(q!==g&&rowOf(q)==rowOf(g))q.a.v+=Math.sign(q.x.x-c.x.x||1)*1.5}}g.ld.t=0;g.ld.step(h);g.on=0;continue}
  if(c)c.free=0;g.ld.t=(on?9.5:(hm?g.hold:mode=='consult')?0:2.6)*u;
  if(on&&!g.on){g.ld.k=730;g.ld.c=17;g.ld.v+=95*u;for(const q of HG)if(q!==g&&rowOf(q)==rowOf(g)){const k=Math.exp(-Math.abs(q.x.x-g.x.x)/160);q.a.v+=Math.sign(q.x.x-g.x.x||1)*1.4*k}}if(!on&&g.on){g.ld.k=180;g.ld.c=11;g.a.v+=1.5}g.on=on;g.ld.step(h)}}
function kick(r,x,v){const k=clamp((x+14)/(W+28))*24;for(let i=1;i<24;i++)r.v[i]+=v*Math.exp(-((i-k)**2)/3.5);wake(900)}
// ───── 上着（パック）。糸の進み具合 L.p がそのまま布の形を決める
function jm(x,y,o){const s=J.s.x,k=.55+.45*clamp(y/680),a=J.a.x*k,sx=s*(1+J.sq.x*.05),sy=s*(1-J.sq.x*.05),X=(x-250)*sx,Y=(y+22)*sy,c=Math.cos(a),n=Math.sin(a);return[J.x.x+X*c-Y*n,J.y.x+X*n+Y*c]}
const rowY=r=>320+58*r;
function hole(side,r){const y=rowY(r);return flap(side,side<0?225:275,y)}
function opn(y){const q=Math.max(0,(y-320)/58);return clamp(((L.p-q)*.42)+(y<320?clamp(L.p*.2):0),0,1)}
function flap(side,x,y){const hx=side<0?78:422,d=(x-hx)*-side,o=opn(y),th=Math.min(2.5,E.io(o)*.62*clamp(L.p/ROWS+.25)+J.op.x*(1.95+.25*Math.sin(y/130))),z=d*Math.sin(th),pr=1+z*.00115;let X=hx-side*d*Math.cos(th),Y=y;
 if(L.f>0){const k=L.f*Math.exp(-(((y-rowY(Math.min(5,L.p|0)))/64)**2))*clamp(d/175)**2;X+=(L.fx*9-side*-4)*k;Y+=L.fy*11*k}
 const q=jm(250+(X-250)*pr,360+(Y-360)*pr);return[q[0],q[1],th]}
function jacket(n){if(!J.show||J.y.x>H+20)return;const s=J.s.x,lit=mix(1,.62,n),c=[lit,lit*mix(1,.9,n),lit*mix(1,1.06,n)],g=clamp(L.p/ROWS*.85+J.op.x*.4)*J.gl.x,top=jm(250,-22);
 const jc=jm(250,370);shadow(jc[0]+6*s,jc[1]+26*s,330*s,420*s,.34*(1-n*.4));
 const sl=(sd)=>{const A=(sd<0?J.sl:J.sr).x;mesh('sleeve',1,8,(i,j)=>{const a=A*(.55+.45*Math.min(1,j*1.5)),px=58,py=112,dx=i*90-px,dy=80+j*410-py,X=px+dx*Math.cos(a)-dy*Math.sin(a),Y=py+dx*Math.sin(a)+dy*Math.cos(a),lag=(-J.a.v*9-J.sq.v*.3*sd)*j*j,q=jm(sd<0?X+lag+2:500-X+lag-2,Y);return[q[0],q[1],i,j,1,1]},{c})};sl(-1);sl(1);
 mesh('hanger',1,1,(i,j)=>{const q=jm(100+i*300,-34+j*120);return[q[0],q[1],i,j,1,1]},{c});
 const il=mix(lit*.8,1.05,g);mesh('inside',2,5,(i,j)=>{const q=jm(i*500,j*680);return[q[0],q[1],i,j,1,1]},{c:[il,il*.96,il*.92]});
 if(g>.02){const a=jm(250,300+L.p*18);glow(a[0],a[1],200*s*(.5+g),(150+L.p*50)*s,[1,.62,.3],g*.85);glow(a[0],a[1],110*s*(.4+g),(90+L.p*40)*s,[1,.93,.7],g*.9)}
 const bk=J.op.x*1.95+clamp(L.p/ROWS)*.62>1.6?'i':'';for(const sd of[-1,1])mesh((sd<0?'flapL':'flapR')+(T['flapLi']&&T['flapRi']?bk:''),5,14,(i,j)=>{const a=sd<0?40:239,b=sd<0?261:460,x=a+(b-a)*i,y=20+j*650,q=flap(sd,x,y),d=(sd<0?x-64:436-x)/175,ct=Math.cos(q[2]),l=1-.42*Math.sin(Math.min(1.57,q[2]))*clamp(d)+(ct>0?0:-.1);return[q[0],q[1],x/500,y/680,l,1]},{c});
 if(g>.02&&J.op.x<.6){for(let r=0;r<L.p-.3&&r<6;r++){const q=hole(-1,r),w=hole(1,r);glow((q[0]+w[0])/2,(q[1]+w[1])/2,(w[0]-q[0])*.7+6,60*s,[1,.8,.5],.13*g)}}
 return top}
const mid=()=>{const k=Math.min(5,L.p|0),f=sst(.55,1,L.p-k),y=rowY(Math.min(5,k+f)),q=jm(250,y);return q};
const omK=()=>J.om?clamp((L.p-2.95)*4):0,omC=()=>J.om>3?[.72+.2*Math.cos(now*.004),.62+.2*Math.cos(now*.004+2.1),.7+.2*Math.cos(now*.004+4.2)]:[.9,.68,.28];
function lace(n){const s=J.s.x,ok=omK(),oc=omC(),c=RED.map((v,i)=>mix(v*(i<2?mix(1,.81,n):1),oc[i],ok)),w=5.2*s/.6,done=L.p>=ROWS-.02;
 if(!done){const k=Math.min(5,L.p|0),f=sst(.55,1,L.p-k);
 for(let r=4;r>=k;r--)for(const st of[0,1]){const a=(r+st)%2?1:-1,A=hole(a,r),B=hole(-a,r+1);let x=A[0],y=A[1];if(r==k){x=mix(x,B[0],f);y=mix(y,B[1],f)}const t=clamp(1-(r-k)*.3)*L.f,sl=(5+2*Math.sin(now*.004+r))*(1-t)*s*(r==k?1-f:1),vb=(L.pl&&L.pl.r==r?Math.sin(now*.09)*L.pl.a*7:0);thread(sag(x,y,B[0],B[1],sl+vb,7,vb*.6),w,c,1,2.5*s)}
 {const a=hole(-1,5),b=hole(1,5);thread(sag(a[0],a[1],b[0],b[1],5*s,6),w,c,1,2*s)}
 const ra=hole((k%2)?1:-1,k),rb=hole((k%2)?-1:1,k),na=hole((k%2)?-1:1,Math.min(5,k+1)),nb=hole((k%2)?1:-1,Math.min(5,k+1)),A=[mix(ra[0],na[0],f),mix(ra[1],na[1],f)],B=[mix(rb[0],nb[0],f),mix(rb[1],nb[1],f)],K=knot(),t=L.f;
 thread(sag(A[0],A[1],K[0],K[1],(1-t)*(4+L.p*5)*s,8),w,c,1,2.5*s);thread(sag(B[0],B[1],K[0],K[1],(1-t)*(4+L.p*5)*s,8),w,c,1,2.5*s);
 const e=btn();const q=[],ln=8,bx=(K[0]+e[0])/2+(1-t)*(Math.sin(now*.0016)*3+L.bx.v*.02),by=(K[1]+e[1])/2;for(let i=0;i<=ln;i++){const u=i/ln,v=1-u;q.push(v*v*K[0]+2*u*v*bx+u*u*e[0],v*v*K[1]+2*u*v*by+u*u*e[1])}thread(q,w*1.25,c,1,3*s);
 {spr('seal',K[0],K[1],66*s,66*s,{r:L.kx.v*.0006+J.a.x,c:[mix(1,.9,n),mix(1,.86,n),mix(1,.95,n)]})}
 const bs=(L.grab?50:44)*U;shadow(e[0]+2,e[1]+6,bs*.62,bs*.6,.4);if(!L.grab&&mode=='home')glow(e[0],e[1],bs*(1+.14*L.hint.x),bs*(1+.14*L.hint.x),[1,.5,.4],.28+.3*clamp(L.hint.x));spr('button',e[0],e[1],bs,bs,{r:(e[0]-K[0])*-.006});if(mode=='home'||mode=='pull'){const a=clamp(1-L.p*.6);if(a>0){thread([e[0],e[1]+12*U,e[0],e[1]+30*U],3*U,RED,a,1);const t=T.t_pull;if(t)spr('t_pull',e[0],e[1]+56*U,t.w/3*U*.98,t.h/3*U*.98,{r:(e[0]-K[0])*-.004+L.bx.v*.0006,a,py:.45})}}}
}
const knot=()=>{const m=mid(),b=btn();if(L.f>.01||L.grab){const k=clamp(.46,0,1),q=[mix(m[0],b[0],k),mix(m[1],b[1],k)];return[mix(m[0]+L.kx.x,q[0],clamp(L.f*3)),mix(m[1]+L.ky.x,q[1],clamp(L.f*3))]}return[m[0]+L.kx.x,m[1]+L.ky.x]};
const btn=()=>{if(L.grab)return[L.gx,L.gy];const m=mid();return[m[0]+L.bx.x,m[1]+L.by.x+L.hint.x*9*U]};
function tug(d){// 糸が d だけ引き出される
 if(mode!='home'&&mode!='pull')return;if(mode=='home'){mode='pull';snd.cloth(.14)}
 const b=Math.floor(L.p);L.p=Math.min(ROWS,L.p+d);const a=Math.floor(L.p+.0001);for(let r=b;r<a&&r<ROWS;r++)popRow(r);place();cam.n.t=Math.min(.94,L.p/ROWS*1.25);cam.g.t=L.p/ROWS*.5;cam.z.t=1+L.p/ROWS*.14;wake(500);if(L.p>=ROWS-.01&&mode=='pull')burst()}
function popRow(r){if(r==2&&J.om){const m=mid(),k=J.om>3?[1,.9,.96]:[1,.84,.45];spark(m[0],m[1],26,k,380,16);ring(m[0],m[1],k,W*.5,.6);cam.sh=6;stopFor(55);cam.g.v+=4;cam.gc=[1,.8,.42];buzz([14,30,40]);[523,784,1047,1319,1568].forEach((f,i)=>snd.bell(f,.13,1.5,i*.05));snd.noise(2600,.6,.5,.2,6500);say_('糸が金に変わった')}for(const sd of[-1,1]){const q=hole(sd,r);spark(q[0],q[1],4,[1,.85,.5],150,11);fibre(q[0],q[1],2,r>1&&J.om?omC():RED,110);ring(q[0],q[1],[1,.8,.5],26*U,.28)}snd.pop(r);snd.cloth(.12);buzz(9);J.sq.v+=3.4;J.a.v+=(r%2?1:-1)*.5;J.sl.v+=2.2+r*.5;J.sr.v+=2.2+r*.5;say_('糸がほどけた '+(r+1)+'段目')}
function release(){if(!L.grab)return;L.bx.x=L.gx-mid()[0];L.by.x=L.gy-mid()[1];L.kx.x=L.bx.x*.46;L.ky.x=L.by.x*.46;L.by.v=L.grab.vy*.2;L.grab=null;L.v=clamp(L.v,0,7)}
async function auto(n){const to=Math.min(ROWS,Math.floor(L.p+.02)+n);let b=L.p;if(L.au)return;L.au=1;const k=run;await anim(150*n,t=>{if(k!=run)return;const q=mix(b,to,t);if(q>L.p)tug(q-L.p);L.f=Math.max(L.f,.7*Math.sin(Math.PI*t))},'lin');L.au=0}
// ───── 開封
async function burst(){if(mode=='burst')return;mode='burst';L.p=ROWS;const k=run,g=mid(),b=btn();release();L.grab=null;buzz([12,30,24]);
 snd.noise(1800,1.5,.12,.5,300);snd.tone(120,.3,.5,'triangle',0,50);fibre(b[0],b[1],16,J.om?omC():RED,330);for(let i=0;i<7;i++)part(3,g[0],g[1],R(-260,260),R(-420,-60),R(.6,1),[1,1,1],R(9,17)*U,1100,.6);cam.sh=7;stopFor(60);J.sq.v+=9;J.sl.v+=7;J.sr.v+=7;
 await anim(calm?60:130,()=>{},'lin');if(k!=run)return;J.op.t=1;J.op.v=6;cam.g.t=1;cam.g.v=5;cam.n.t=1;snd.noise(500,.7,.5,.5,2600);NOTE.slice(3,11).forEach((f,i)=>snd.pluck(f,.3,.6,i*.045));const o=jm(250,300);for(let i=0;i<18;i++)spark(o[0],o[1],1,[1,.86,.55],420,15);fibre(o[0],o[1],14,J.om?omC():RED,380);
 if(!NEXT)prepare();drawKind=NEXT.kind;fresh=gain(NEXT.d);ST.last=NEXT.d.map(i=>IT[i].id);cards=NEXT.d.map((id,i)=>({id,i,s:i,tier:IT[id].tier,nw:fresh[i],x:new Sp(o[0],105,15),y:new Sp(o[1],105,15),w:new Sp(S.cw*.35,120,16),a:new Sp(R(-.3,.3),38,3.2),fl:new Sp(0,150,15),ex:0,hang:new Sp(0,60,12),ht:0,rx:new Sp(0,90,12),ty:new Sp(0,90,12),pop:new Sp(0,240,13),leak:0,open:false,shown:false,wait:true,trail:1}));NEXT=null;cards.forEach(c=>{load('c_'+c.id);if(c.tier>2)zT(c.id)});
 rails=[mkRail(S.railY[0]),mkRail(S.railY[1])];HG.forEach(h=>{h.hold=0;h.hx=undefined;h.a.v+=R(-9,9);h.y.v-=300});hangT();clack(-1,.8);
 await anim(calm?60:170,()=>{},'lin');if(k!=run)return;place();cam.z.t=1.06;J.sl.t=J.sr.t=1.25;const kk=run;anim(1,()=>{},'lin',900).then(()=>{if(kk==run&&mode!='result')J.sl.t=J.sr.t=.35});
 for(let i=0;i<5;i++){const c=cards[i],q=S.slot[i];c.wait=false;c.x.t=q.x;c.y.t=q.y;c.w.t=S.cw;c.y.v=-760*U;c.x.v=(q.x-o[0])*4;c.a.v=R(-5,5);snd.noise(1500+i*260,1.2,.2,.24,700);anim(260,t=>{rails[i>2?1:0].g=Math.max(rails[i>2?1:0].g,t)},'out',i>2?200:40);
  anim(1,()=>{},'lin',calm?120:330).then(()=>{if(k!=run)return;c.hang.t=1;HG[i].a.v+=R(-7,7);clack(-1,.9);kick(rails[i>2?1:0],q.x,240);snd.pluck(NOTE[i*2+1],.4);buzz(5);c.trail=0});await wait(calm?20:85);if(k!=run)return}
 cam.g.t=.16;await wait(420);if(k!=run)return;if(mode=='burst')mode='cards';cam.n.t=.8;dom();say_('5枚そろった。めくれる')}
// ───── めくる
function flip(c,v=0){if(c.open||c.wait||mode!='cards'&&mode!='burst'||spot)return;c.open=true;c.held=null;c.fl.v+=v;if(c.tier>2){c.hang.t=0;spotlight(c);return}c.fl.t=1;c.a.v+=R(-2,2);snd.noise(1900,1,.11,.22,900);wake(900)}
function land(c){const k=TC[c.tier],x=c.x.x,y=c.y.x;c.shown=true;remat(HG[c.i],c.tier);buzz(c.tier>1?[10,20,16]:7);say_(TN[c.tier]+' '+nameOf(c.id));
 if(c.tier==0){snd.pluck(262,.42,.35);fibre(x,y,6,[.8,.78,.82],150)}
 if(c.tier==1){snd.pluck(392,.42);snd.pluck(587,.34,.5,.06);spark(x,y,12,k,260,13);fibre(x,y,6,[.35,.6,.85],200)}
 if(c.tier==2){c.pop.v+=5;cam.sh=4;stopFor(45);J.sl.v+=16;J.sr.v+=16;cam.g.v+=1.6;cam.gx=x;cam.gy=y;cam.gc=[.6,.35,1];[392,523,659,784].forEach((f,i)=>snd.bell(f,.13,1,i*.055));ring(x,y,k,S.cw*1.3,.6);ring(x,y,[1,.9,1],S.cw*.8,.4);spark(x,y,26,k,420,18);fibre(x,y,14,[.62,.36,.9],330);for(const r of rails)kick(r,x,-260)}
 c.pop.v+=2.2+c.tier;if(rails.length)kick(rails[c.s>2?1:0],x,120);if(cards.every(q=>q.shown))settle();dom()}
async function settle(){const k=run;await wait(c_wait());if(k!=run||mode!='cards'||spot||!cards.every(q=>q.shown))return;toResult()}
const c_wait=()=>calm?200:620;
let uS=null;
async function urScene(c,k){const D_=calm?2600:6200;uS={t:0,s:0,c,sp:new Sp(-H*.75,46,7.5),sw:new Sp(0,26,2.2),on:0};let rush=0;skip=()=>{rush=1};buzz([10,90,10,90,16]);snd.noise(500,.6,.6,.4,1500);rings(12,.06);[98,98,110].forEach((f,i)=>snd.tone(f,.28,.3,'sine',.55+i*.42,f*.5));for(let i=0;i<9;i++)snd.pluck(NOTE[i+1],.16,.7,1.1+i*.09);
 let t0=performance.now(),b=0;while(1){await wait(calm?60:16);if(k!=run){uS=null;return}const n=performance.now(),dt=n-t0;t0=n;b+=dt*(rush&&b<1750?3:rush&&b>3300?2.5:1);uS.s=b/1000;
  if(b>1900&&!uS.on){uS.on=1;uS.sp.t=0;uS.sw.v=.9;buzz([40,30,60,30,90]);cam.sh=16;snd.noise(2600,.4,.9,.3,7000);snd.tone(62,.9,.6,'sine',0,36);[262,330,392,523,659,784,1047,1319,1568].forEach((f,i)=>snd.bell(f,.13,2.6,i*.06));for(let i=0;i<(calm?10:54);i++){const a=i*.37;spark(W/2,H*.44,1,[.9+.1*Math.cos(a),.84+.14*Math.cos(a+2.1),.86+.14*Math.cos(a+4.2)],R(260,900),24)}}
  if(b>2050&&!uS.ld&&uS.sp.x>-20){uS.ld=1;stopFor(90);cam.sh=9;clack(4,1);snd.bell(1047,.12,1.6);ring(W/2,H*.44,[1,.95,.9],W*.8,.7)}
  if(uS.on&&!calm&&Math.random()<.3)part(3,R(W),-12,R(-14,14),R(40,90),R(2,3),[1,1,1],R(6,10)*U,26,.4);if(b>D_)break}
 uS.out=1;await anim(calm?80:260,t=>{uS.out=1-t},'lin');uS=null;skip=null}
function urDraw(){const u=uS,s=u.s,al=u.out??1,c=u.c,cx=W/2,cy=H*.44;spr('wall',W/2,H/2,W+4,H+4,{u1:W/380,v1:H/380,c:[.13,.07,.16],a:s>1.6||s>.5?al:0});
 if(s>1.85){const g=clamp((s-1.85)*2.2),h_=i=>[.72+.28*Math.cos(i),.66+.3*Math.cos(i+2.1),.72+.28*Math.cos(i+4.2)];
  glow(cx,cy,W*1.5,H*.95,[.62,.36,.3],.8*g*al);fx(4,cx,cy,H*1.05*g,H*1.05*g,[1,.82,.46],.75*al*g,{p:now*.0005});fx(4,cx,cy,H*.9*g,H*.9*g,h_(now*.0006),.55*al*g,{p:-now*.0007+2});
  for(let i=0;i<5;i++){const x=W*(.1+.2*i)+Math.sin(now*.0005+i*2)*W*.06;glow(x,H*.5,W*.07,H*.8,h_(i*1.25+now*.0004),.26*g*al)}
  if(!T.urL)paintTex('urL',640,420,(g,w,h)=>{const q=g.createLinearGradient(0,0,w,h);['#f6b7c8','#ffe39a','#b7ecc6','#a9c9ff','#dcb4ff','#ffd98a'].forEach((k,i)=>q.addColorStop(i/5,k));g.font='700 400px sm';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.strokeStyle='#8a5a1e';g.lineWidth=20;g.strokeText('UR',w/2,h/2+10);g.strokeStyle='#ffeab4';g.lineWidth=9;g.strokeText('UR',w/2,h/2+10);g.fillStyle=q;g.fillText('UR',w/2,h/2+10)},1.5);
  const z=mix(2.4,1,E.out(clamp((s-1.9)*1.8))),lw=Math.min(W*1.02,H*.7)*z;spr('urL',cx,Math.max(H*.1,lw*.18),lw*.52,lw*.52*420/640,{a:g*al});
  // 札は天井から、木のハンガーに掛かって降りてくる
  const w=Math.min(W*.72,(H*.72)/1.6146,360),h=w*1.6146,y=cy+H*.05+u.sp.x,a=u.sw.x*.22+Math.sin(now*.0012)*.012,C_=Math.cos(a),N=Math.sin(a),py=y-h/2-w*GAP,ph=Math.max(0,1-clamp((s-2)*1.05))**2*Math.PI*4,co=Math.cos(ph),f=co>0?zT(c.id):'back',dz=f[0]=='z';band('braid',[cx,-10,cx,py+6],7*U,al);shadow(cx,y+26,w*.72,h*.6,.6*al);glow(cx,y,w*.95,h*.78,h_(now*.001),.5*al);spr('h4',cx,py,w*.89,w*.356,{py:.1,r:a,a:al});
  (dz?(n,a_,b_,fn,o)=>deep(c.id,a_,b_,fn,(a+Math.sin(ph)*.4+Math.sin(now*.0014)*.1)*w*.07,0,o):mesh)(f,8,6,(i,j)=>{const q=(i-.5)*(co>0?1:-1),X=q*w*co*(co>0?1:-1),Y=(j-.5)*h+h/2+w*GAP,p=1+q*Math.sin(ph)*.3;return[cx+(X*C_-Y*N),py+(X*N+Y*C_)*1,co>0?i:i,j,(1.02+q*Math.sin(ph)*.3)*1,al]},{foil:co>0?1:0,tilt:Math.sin(now*.0016)*.5+a});
  for(let i=0;i<9;i++){const q=(now*.0004+i*.37)%1,a_=i*2.4;fx(3,cx+Math.cos(a_)*w*(.55+.25*(i%3)),y+Math.sin(a_)*h*.52,26*U*Math.sin(Math.PI*q),26*U*Math.sin(Math.PI*q),[1,.96,.86],al*Math.sin(Math.PI*q),{r:.3})}}
 // 真紅の緞帳が画面を閉じきり、光の柱が合わせ目に落ち、左右へ裂ける
 const cl=E.io(clamp(s/.55)),op=E.inn(clamp((s-1.85)/.42)),gap=mix(W/2+40,0,cl)+op*(W/2+60);if(gap<W/2+38)for(const d of[-1,1])mesh('velvet',30,5,(i,j)=>{const t=i*6*6.283,q=Math.sin(t),x=W/2+d*(gap+(1-i)*(W/2+50-gap*.55)),bl=op*Math.sin(j*3.1)*30*U;return[x+q*3*U*(1+j)+d*bl,mix(-6,H+10,j),i,j,(.92+.5*q)*(1-.25*j)*(s<.55?1:mix(1,.62,clamp((s-.55)*2)))+(s>1&&op<1?clamp((s-1)*1.1)*.5*Math.exp(-((Math.abs(x-W/2)/(W*.16))**2)):0),1]});
 if(s>.7&&s<2.5){const g=clamp((s-.7)/1.1),f=s>1.9?1-clamp((s-1.9)/.6):1;glow(W/2,H*mix(-.1,.5,g),(4+22*g*g)*U,H*.62,[1,.9,.62],.95*f);glow(W/2,H*.5,W*(.1+.34*g),H*.6*g,[1,.72,.5],.5*g*f);if(s>1.84)glow(W/2,H/2,W*1.5,H*1.1,[1,.98,.94],clamp(1-(s-1.84)/.5))}}
async function spotlight(c){J.gl.t=.12;if(c.tier==4){spot=c;const k=run;cam.n.t=1;c.hang.t=0;HG[c.i].a.v+=8;c.x.t=W/2;c.y.t=H*.46;c.fl.t=.1;await anim(calm?60:280,t=>{c.shake=t},'lin');if(k!=run)return;c.shake=0;await urScene(c,k);if(k!=run)return;c.fl.set(1);c.ex=0;c.shown=true;c.w.set(S.cw*1.7);spot=null;c.leak=0;c.hang.t=1;J.gl.t=1;cam.n.t=.8;cam.g.t=.16;cam.gc=[1,.72,.42];place();say_(TN[4]+' '+nameOf(c.id));snd.cloth(.16);anim(1,()=>{},'lin',380).then(()=>{if(k==run&&rails.length){kick(rails[c.s>2?1:0],c.x.t,300);remat(HG[c.i],4);c.a.v+=4;snd.pluck(330,.4)}});if(cards.every(q=>q.shown))settle();dom();return}
 spot=c;const k=run,tc=TC[c.tier],U4=false;cam.n.t=1;c.hang.t=0;HG[c.i].a.v+=8;clack(-1,.7);cam.gx=W/2;cam.gy=H*.46;cam.gc=U4?[1,.8,.72]:[1,.66,.25];let sk=0;skip=()=>{sk=1};buzz([6,40,6,40,6]);const w=Math.min(W*.66,(H-190)/1.6146,300);c.x.t=W/2;c.y.t=H*.46;c.w.t=w*.86;c.fl.t=.16;c.rest=1;
 snd.tone(98,1.1,.22,'sawtooth',0,196);for(let i=0;i<9;i++)snd.pluck(NOTE[i+2],.24,.6,i*.09);
 // 糸が四方から巻きつき、光が縁から漏れる
 await anim(calm?200:880,t=>{c.leak=t;c.wrap=t;c.shake=t*t;if(sk)return},'lin');if(k!=run)return;c.shake=0;
 c.fl.set(c.fl.x);const f0=c.fl.x,turn=calm?0:U4?2:1;snd.noise(700,.8,.5,.35,3800);anim(260,t=>{c.wrap=1-t;if(t<.1)fibre(c.x.x+R(-60,60),c.y.x+R(-90,90),2,[.86,.68,.3],300)},'lin');
 await anim(calm?220:U4?820:620,t=>{c.fl.set(mix(f0,1,t));c.ex=turn*2*Math.PI*t},'io');if(k!=run)return;c.ex=0;c.shown=true;c.w.t=w;c.w.v=900;c.pop.v=9;J.sl.t=J.sr.t=1.25;anim(1,()=>{},'lin',1500).then(()=>{if(k==run&&mode!='result')J.sl.t=J.sr.t=.35});cam.sh=9;stopFor(110);cam.g.x=2.1;cam.g.t=.75;c.rays=new Sp(0,50,11);c.rays.t=1;buzz([20,30,40,30,60]);
 const ch=U4?[262,392,523,659,784,1047,1319]:[294,440,587,740,880,1175];ch.forEach((f,i)=>snd.bell(f,.14,1.9,i*.05));snd.tone(70,.5,.55,'sine',0,40);snd.noise(3000,.5,.7,.25,6000);
 for(let i=0;i<(calm?10:46);i++){const q=U4?[.9+.1*Math.cos(i),.86+.1*Math.cos(i+2.1),.88+.1*Math.cos(i+4.2)]:[1,R(.6,.95),R(.2,.6)];spark(W/2,H*.46,1,q,R(200,720),22);if(i%2)part(0,W/2,H*.46,R(-420,420),R(-640,60),R(1.1,2.2),q,R(10,22),460,1.3)}ring(W/2,H*.46,tc,W*.75,.7);ring(W/2,H*.46,[1,1,.95],W*.5,.45);
 say_(TN[c.tier]+' '+nameOf(c.id));sk=0;let t0=0;await new Promise(r=>{skip=()=>{if(t0>.1)r()};anim(calm?1500:2500,t=>{t0=t},'lin').then(r)});if(k!=run)return;skip=null;spot=null;c.leak=0;c.rays.t=0;c.hang.t=1;J.gl.t=1;cam.n.t=.8;cam.g.t=.16;cam.gc=[1,.72,.42];place();snd.cloth(.16);
 anim(1,()=>{},'lin',380).then(()=>{if(k==run&&rails.length){kick(rails[c.s>2?1:0],c.x.t,300);remat(HG[c.i],c.tier);HG[c.i].a.v+=6;c.a.v+=4;snd.pluck(330,.4)}});if(cards.every(q=>q.shown))settle();dom()}
// ───── 入口：赤い糸で取っ手を結んだクローゼット。引くとほどけて開き、そのまま同じ糸で上着もほどける
const dr={on:true,o:new Sp(0,30,8.6),p:0,x:0,y:0,g:null,h:new Sp(0,120,8),k:0,v:0};
// 扉は390x844の図面を縮尺だけ変えて置く（伸ばさない）。開くと枠ごと近づいて、くぐり抜ける
const dS0=()=>Math.min(W/390,H/844),dZ=()=>{const s=dS0(),k=Math.max(W/(290*s),H/(700*s),1);return s*mix(1,k*1.06,sst(.18,1,dr.o.x))},dX=x=>W/2+(x-195)*dZ(),dY=y=>H/2+(y-422)*dZ();
const dk=()=>dY(430),dq=()=>[W/2,dk()+62*dS0()+dr.h.x*9*U];
function openDoor(p){if(!dr.on||dr.o.t)return;dr.o.t=1;dr.o.v=.5;dr.g=null;dr.f=.001;fibre(W/2,dk(),14,RED,300);spark(W/2,dk(),14,[1,.88,.6],260,14);snd.pluck(196,.5,.7);snd.pluck(294,.4,.7,.05);snd.noise(420,1.4,.7,.3,900);snd.tone(92,.5,.16,'sawtooth',.05,140);clack(-1,1);buzz([10,24,14]);cam.z.x=.9;cam.z.v=0;cam.sh=3;J.a.v+=.8;HG.forEach(h=>h.a.v+=R(-10,10));[440,587,740,880].forEach((f,i)=>snd.bell(f,.07,.9,.16+i*.07));say_('クローゼットが開いた。上着の糸を引くと開く');
 anim(1,()=>{},'lin',calm?60:430).then(()=>{if(p&&ptr.size&&[...ptr.values()].includes(p)&&mode=='home'&&!L.grab)grab(p);else if(!calm){L.hint.v=12}});anim(1,()=>{},'lin',calm?120:1500).then(()=>{dr.on=false;for(const n of['leafL','leafR','frame','wall','plate','ribbon'])if(T[n]&&n!='wall'){gl.deleteTexture(T[n].t);delete T[n]}dom();wake(60)});dom()}
function doors(){if(!dr.on)return;const o=clamp(dr.o.x,0,1.05),z=dZ(),tg=dr.g?clamp(dr.p):0,th=o*1.95,x0=dX(34),x1=dX(356),y0=dY(42),y1=dY(802);
 const wl=(a,b,c,d)=>{if(c-a>.5&&d-b>.5)spr('wall',(a+c)/2,(b+d)/2,c-a,d-b,{u0:a/380,u1:c/380,v0:b/380,v1:d/380,c:[.97,.95,.92]})};wl(0,0,W,y0);wl(0,y1,W,H);wl(0,y0,x0,y1);wl(x1,y0,W,y1);if(y1+40*z<H+60)glow(W/2,dY(834),W*.8,26*z,[.4,.24,.16],.3,{add:0});
 // 合わせ目からの光
 if(o<.9){const k=.16+.1*Math.sin(now*.0016)+tg*.5;if(o<.02)glow(W/2,H/2,(5+10*tg)*z,360*z,[1,.84,.5],k);else glow(W/2,H*.5,W*(.08+o),H*.62,[1,.84,.55],.85*(1-o))}
 if(th<1.85)for(const sd of[-1,1]){const n=sd<0?'leafL':'leafR',w=161*z,hx_=sd<0?x0:x1,e=th+tg*.035,pr=d=>1/(1-Math.min(.72,d*Math.sin(e)/(w*3.7)));
  const px=(d,y,t=0)=>{const zz=d*Math.sin(e)-t*Math.cos(e),p=1/(1-Math.min(.72,zz/(w*3.7))),X=hx_-sd*(d*Math.cos(e)+t*Math.sin(e));return[X,H/2+(y-H/2)*p]};
  if(o>.004)mesh('leafL',1,4,(i,j)=>{const q=px(w,mix(y0,y1,j),i*11*z);return[q[0],q[1],i*.068,j,mix(.72,.5,i),1]});// 扉の厚み
  mesh(n,6,8,(i,j)=>{const d=(sd<0?i:1-i)*w,q=px(d,mix(y0,y1,j));return[q[0],q[1],i,j,1-.36*Math.sin(Math.min(1.57,e))*(.4+.6*d/w),1]})}
 spr('frame',W/2,H/2,390*z,844*z);
 spr('plate',W/2,dY(49),252*z,67*z);
 // ほどけたリボンと札は、ひらりと落ちていく
 if(dr.f>0&&dr.f<1.5){const f=dr.f,Y=dk()-26*z+120*z*f+760*z*f*f;for(const d of[-1,1]){const P=[];for(let i=0;i<=14;i++){const t=i/14;P.push(W/2+d*(8+36*f)*z+d*t*26*z+Math.sin(t*5+f*11+d)*(9+14*t)*z,Y+d*12*z*f+t*96*z*(1-.25*f))}band('ribbon',P,8.4*z,1,{c:d<0?[.88,.86,.86]:WH})}const q=T.t_pull;if(q)spr('t_pull',W/2+Math.sin(f*6)*16*z,Y+112*z+70*z*f,q.w/3*dS0()*1.12,q.h/3*dS0()*1.12,{r:Math.sin(f*7)*.45})}
 if(o<.02&&!dr.f){const y=dk(),f=dr.g?[dr.x,dr.y]:dq(),L_=dX(178)-tg*3*z,R_=dX(212)+tg*3*z,sx=W/2+(f[0]-W/2)*tg*.3,cy=y+tg*14*z,rw=9*z;shadow(W/2,y+8*z,44*z,20*z,.3);
  for(const[q,s]of[[L_,-1],[R_,1]])for(const k of[-7,1,9])band('ribbon',[q-8*z,y+k*z-2*z*s,q,y+k*z+1.5*z,q+8*z,y+k*z+2*z*s],rw*.86);
  band('ribbon',sag(L_,y,sx,cy,(1-tg)*3*z,6),rw);band('ribbon',sag(R_,y,sx,cy,(1-tg)*3*z,6),rw);
  // 蝶結び：引くほど輪が縮み、ほどけた分が下へ伸びる
  const s=(1-tg*.82)*33*z,wv=Math.sin(now*.003)*1.2*z;for(const d of[-1,1]){band('ribbon',sag(sx,cy,sx+d*17*z*(1-tg*.4),cy+46*z*(1+tg*.5),0,8,d*6*z),rw,1,{c:[.86,.84,.84]})}
  for(const d of[-1,1]){const P=[];for(let i=0;i<=16;i++){const t=i/16*Math.PI*2;P.push(sx+d*(s*.62-s*.62*Math.cos(t))*1.15,cy-s*.12+Math.sin(t)*s*.4+(1-Math.cos(t))*s*.12+wv*d)}band('ribbon',P,rw,1,{c:[.97,.95,.95]})}
  band('ribbon',sag(sx,cy,f[0],f[1]-14*U,0,8,(1-tg)*4*z),rw*.8);shadow(sx,cy+3*z,9*z,8*z,.35);band('ribbon',[sx-1*z,cy-8*z,sx+.5*z,cy,sx-1*z,cy+8*z],15*z);
  tag('t_pull',f[0],f[1]+18*U,1.12,1,dr.g,(f[0]-sx)*-.003+dr.h.v*.0008)}}
// ───── 結果：値札が下がり、右からカーテンが来る。上着の袖がそちらを指す
const rings=(n,v=.1)=>{for(let i=0;i<n;i++){snd.tone(R(2100,2900),.05,v,'triangle',i*.045+R(.015))}};
const FACES=['normal','eyes-closed','sharp','smile','laugh','akire'];// 相談で使う表情は、カーテンの手前で先に読む
async function toResult(){if(mode!='cards')return;mode='result';FACES.forEach(f=>load('m_'+f));const k=run;cam.n.t=.16;cam.g.t=0;cam.z.t=1.1;C.l.set(W+30*U);C.r.set(W+190*U);place();tagA.t=1;snd.cloth(.16);
 const s=cards.reduce((a,c)=>a+IT[c.id].price,0);total.set(0);total.goal=s;anim(760,t=>{if(k==run)total.set(s*t)});for(let i=0;i<7;i++)snd.bell(NOTE[i+5],.05,.3,i*.07);rings(6,.07);snd.noise(700,.7,.4,.2,1500);
 await wait(320);if(k!=run)return;btnA.t=1;snd.pluck(440,.3);C.l.v-=240;dom();say_('合計 '+s.toLocaleString()+'円。カーテンの向こうでミレイに見せられる')}
// ───── 相談：カーテンを引くと、札は糸ごと寄せられて向こうの部屋へ
async function toConsult(){if(mode!='result'||C.busy)return;if(zoom)unzoom();C.busy=1;C.g=null;C.l.k=190;const k=run;btnA.t=0;buzz([8,20,8]);snd.noise(500,.6,.5,.35,1700);rings(9);
 {const a=C.l.x,b=C.r.x;await anim(calm?90:clamp(a/W)*260+90,t=>{C.l.set(mix(a,-50*U,t));C.r.set(mix(b,W+70*U,t))},'io')}if(k!=run)return;
 // 覆われている間に部屋を入れ替える
 mode='consult';cam.bg='bg2';cam.n.set(.06);cam.g.set(0);cam.z.set(1.02);cam.z.t=1.1;tagA.set(0);say=null;sayA.set(0);stampS=null;droop=0;scoreV=0;scoreA=0;J.y.set(H+40);rails=S.railC.map(y=>{const r=mkRail(y);r.g=1;return r});{const bx=S.wide?S.ccx:W/2+10*U;S.b1.x=bx-74*S.bu;S.buy.x=bx+80*S.bu}HG.forEach(h=>h.hold=0);M.face='normal';M.old=null;M.ft=1;M.x.set(S.Mc.x);M.y.set(S.Mc.y+16*U);M.y.t=S.Mc.y;M.w.set(S.Mc.w*.97);M.w.t=S.Mc.w;M.b.set(0);
 cards.forEach((c,i)=>{c.held=null;c.rl=CPOS[i]>2?1:0;c.x.set(-S.kw*(.7+(2-CPOS[i]%3)*.3));c.y.set(S.cs[i].y);c.w.set(S.kw);c.hang.set(1)});await Promise.all(['m_normal','bg2'].map(load));await wait(30);if(k!=run)return;
 snd.noise(1600,.6,.5,.3,500);rings(9);anim(calm?120:430,t=>{C.r.set(mix(W+70*U,BW(),t));C.l.set(mix(-50*U,-150*U,t))},'io').then(()=>{C.busy=0;place()});await wait(calm?60:130);if(k!=run)return;btnA.t=1;dom();
 RES=SCORE.run(cards.map(c=>IT[c.id]));const low=low_(),pt=RES.total;ST.cons++;ST.talkAbout=pt;ST.pts+=15;ST.high=Math.max(ST.high,pt);ST.aff+=low?0:1;achCheck();save();bubbleTex('b_0',RES.lines[0]);bubbleTex('b_1',RES.lines[1]);stampTex(RES.grade);await Promise.all(cards.map((c,i)=>wait((4-CPOS[i])*45).then(()=>{if(k!=run)return;c.x.t=S.cs[i].x;c.a.v+=R(1,3);return wait(230).then(()=>{if(k==run){kick(rails[c.rl],S.cs[i].x,150);clack(c.tier,.8);snd.pluck(NOTE[i+3],.3)}})})));
 if(k!=run)return;place();setFace('eyes-closed');M.r.v=.4;
 // 効いている組を糸で結ぶ／弱い靴は糸がゆるむ
 if(low){anim(420,t=>droop=t,'out');snd.tone(330,.5,.14,'triangle',0,150)}else{const id=[...new Set(RES.links.flatMap(l=>[l.a,l.b]))].sort((a,b)=>CPOS[a]-CPOS[b]),mx=id.reduce((s,i)=>s+S.cs[i].x,0)/(id.length||1);setFace('sharp');M.r.v+=clamp((mx-S.Mc.x)/W,-.4,.4)*3;M.x.t=S.Mc.x+clamp((mx-S.Mc.x)*.07,-9,9);id.forEach((i,n)=>{const c=cards[i];wait(160+n*190).then(()=>{if(k!=run)return;c.ok=new Sp(0,210,15);c.ok.t=1;c.hn=new Sp(2.2,420,26);c.hn.t=1;c.a.v+=n%2?2:-2;M.b.v+=.8;snd.tone(150,.12,.4,'triangle',0,70);snd.pluck([392,494,587,784][n%4],.34,.6);buzz(12);HG[c.i].ld.v+=60})});await wait(calm?80:160+id.length*190)}
 let l=-1;scoreA=1;await anim(calm?200:480,t=>{scoreV=Math.round(pt*t);const q=scoreV/6|0;if(q!=l){l=q;snd.tone(420+scoreV*9,.05,.09,'triangle')}},'out');if(k!=run)return;await wait(40);
 stampS=new Sp(1.3,420,26);stampS.t=1;await wait(95);if(k!=run)return;cam.sh=low?5:10;stopFor(low?30:60);buzz([30]);snd.tone(110,.22,.6,'triangle',0,55);snd.noise(900,.8,.12,.5,300);fibre(S.stamp.x,S.stamp.y,low?6:16,low?[.45,.53,.6]:RED,260);if(!low){spark(S.stamp.x,S.stamp.y,16,[1,.85,.5],320,16);snd.bell(784,.14,1.2,.05);snd.bell(1175,.1,1.2,.12)}for(const q of rails)kick(q,S.stamp.x,low?120:-240);
 setFace(low?'akire':'smile');M.b.v+=low?-1.6:2.4;await wait(90);if(k!=run)return;line(0);let go;const nx=new Promise(r=>go=r);skip=go;wait(1300).then(go);await nx;skip=null;if(k!=run)return;line(1);if(RES.mood=='high')setFace('laugh');say_(pt+'点 '+RES.grade+' '+RES.lines.flat().join(''))}
function line(i){say='b_'+i;sayA.x=.4;sayA.v=6;sayA.t=1;M.b.v+=1.2;snd.tone(520+i*40,.07,.1,'triangle');snd.tone(660,.07,.08,'triangle',.07);wake(600)}
// ───── もう一回：札が糸を伝って上着へ帰り、編み直される
const low_=()=>RES&&RES.mood=='low';
async function again(){if(mode!='result'&&mode!='consult'||C.busy)return;const k=++run,far=mode=='consult';if(zoom)unzoom();spot=null;skip=null;C.g=null;btnA.t=0;sayA.t=0;prepare();snd.cloth(.2);
 if(far){C.busy=1;rings(9);snd.noise(500,.6,.4,.32,1700);const a=C.r.x;await anim(calm?90:330,t=>{C.r.set(mix(a,W+70*U,t));C.l.set(mix(-150*U,-50*U,t))},'io');if(k!=run)return;cam.bg='bg';mode='rewind';scoreA=0;stampS=null;droop=0;say=null;tagA.set(0);rails=[];M.x.set(W*3);HG.forEach(h=>{h.x.set(W/2+HX[h.i]*U);h.w.set(88*U);h.f.set(.62);h.al=1;h.hx=undefined});cards.forEach((c,i)=>{c.rl=undefined;c.held=null;c.hang.set(0);c.x.set(S.slot[c.s].x);c.y.set(S.slot[c.s].y);c.w.set(S.cw)});await wait(40);rings(8);snd.noise(1600,.6,.4,.28,500);anim(calm?100:420,t=>{C.l.set(mix(-50*U,W+30*U,t));C.r.set(mix(W+70*U,W+190*U,t))},'io').then(()=>C.busy=0)}
 else{mode='rewind';C.l.t=W+30*U;C.r.t=W+190*U;rings(5,.07);tagA.t=0;anim(260,t=>rails.forEach(r=>r.a=Math.min(r.a,1-t)),'lin',120)}dom();
 L.p=ROWS;J.op.t=1;if(far){J.op.set(1);J.x.set(S.J.x);J.s.set(S.J.s);J.y.set(S.peek)}else J.y.x=Math.min(J.y.x,H+30);S.b1.x=S.cl/2-S.bx;J.s.t=S.J.s;J.y.t=S.J.y;J.a.v=1.2;J.gl.t=1;J.sl.t=J.sr.t=1.2;cam.z.t=1.05;cam.n.t=.1;cam.gc=[1,.72,.42];cam.gx=W/2;cam.gy=H*.5;
 await wait(calm?120:300);if(k!=run)return;cards.forEach((c,i)=>{c.hang.t=0;c.held=null});HG.forEach(h=>{h.hx=undefined;h.a.v+=R(-8,8)});hangT();clack(-1,.8);for(let i=0;i<5;i++){const c=cards[i];c.fl.t=0;const a=[c.x.x,c.y.x,c.w.x];c.fly=1;anim(calm?140:380,t=>{const q=jm(250,300),e=t*t*(3-2*t);c.x.set(mix(a[0],q[0],e));c.y.set(mix(a[1],q[1],e)-Math.sin(Math.PI*t)*70*U);c.w.set(mix(a[2],S.cw*.25,e));c.a.x=Math.sin(t*3)*.5*(i%2?1:-1)},'lin').then(()=>{if(k!=run)return;c.gone=1;remat(HG[i],-1);J.sq.v+=3;snd.pluck(NOTE[7-i],.36);snd.cloth(.1);buzz(6)});await wait(calm?30:75);if(k!=run)return}
 await wait(calm?120:330);if(k!=run)return;cards=[];rails=[];J.op.t=0;J.sl.t=J.sr.t=0;cam.n.t=0;cam.g.t=0;let pr=6;L.kx.set(0);L.ky.set(0);L.bx.set(0);L.by.set(90*U);
 await anim(calm?200:640,t=>{L.p=ROWS*(1-t);const q=Math.ceil(L.p);if(q<pr){pr=q;snd.pluck(NOTE[q+1],.32,.7);const h=hole(q%2?1:-1,q);spark(h[0],h[1],3,[1,.85,.5],110,9);J.sq.v+=1.4}L.f=.5*(1-t)},'io');if(k!=run)return;L.p=0;L.v=0;L.f=0;J.sq.v+=4;snd.tone(150,.14,.35,'triangle',0,90);mode='home';trim('m_',0);trim('hi_',0);meTex();place();dom();gustAt=now+2600;say_('編み直した。糸を引くと開く')}
// ───── 拡大・ミレイ・糸
function doZoom(c){if(zoom||spot||!c.shown)return;zoom=c;c.hang.t=0;aim(c);snd.noise(1500,1,.14,.2,2400);snd.pluck(440,.25);wake(600);dom()}
function unzoom(){const c=zoom;if(!c)return;trim('z0_',2);trim('z1_',2);trim('z2_',2);zoom=null;c.hang.t=1;c.rx.t=c.ty.t=0;place();snd.noise(2200,1,.12,.16,900);const r=rails[c.rl??(c.s>2?1:0)];if(r&&mode!='rewind')anim(1,()=>{},'lin',240).then(()=>{kick(r,c.x.t,150);snd.pluck(330,.25)});dom()}
function setFace(f){if(mode!='consult'||M.face==f)return;load('m_'+f);M.old=M.face;M.face=f;M.ft=0;wake(260)}
let fi=0;function touchM(x){const a=mode=='consult'&&low_()?['avert','akire','shy']:['smile','shy','laugh','surprise'];const f=a[fi++%a.length]=='avert'?'surprise':a[(fi-1)%a.length];setFace(f);M.b.v+=3.2;M.r.v+=(x<M.x.x?1:-1)*.35;snd.pluck(NOTE[6+fi%4],.26,.35);buzz(6);const k=run;clearTimeout(touchM.t);touchM.t=setTimeout(()=>{if(k==run)setFace(mode=='consult'?(low_()?'akire':'smile'):'normal')},1700);wake(900)}
// ───── 描く
function hanger(h,x,y,w,a,n,al=1){const f=h.f.x*Math.cos(h.sp),l=mix(1,.8,clamp(n*1.2))*(.82+.18*Math.abs(f)),s=Math.sign(f)*Math.max(.07,Math.abs(f));if(al<.02)return;shadow(x+3*U,y+w*.24,w*.44*Math.abs(s),w*.17,.26*al);spr(hmat(h),x,y,w*s,w*.4,{py:.1,r:a,a:al,c:[l,l*mix(1,.95,n),l]})}
// 空いているハンガー（札が外れている間は糸の上で揺れて待つ）
function emptyHang(n){if(mode=='consult')return;for(const h of HG){const c=cards[h.i],b=c&&!c.gone&&!c.fly?(c.held?1:clamp(c.hang.x)):0;if(b>.5)continue;hanger(h,h.x.x,h.y.x,h.w.x,h.a.x*.5,n,1)}}
function drawCard(c,n){if(c.gone||c.wait&&!c.trail)return;const w=c.w.x*(1+c.pop.x*.05)*(RES&&RES.weak===c.i&&mode=='consult'?1-droop*.09:1)*(mode=='consult'&&c.ok?1+.06*c.ok.x:1),h=w*1.6146,rl=rails[c.rl??(c.s>2?1:0)],hg=c.hang.x;let x=c.x.x,y=c.y.x+(rl?(ry(rl,x)-rl.y)*hg:0);const ok=mode=='consult'&&c.ok?c.ok.x:0;if(ok>.02)glow(x,y,w*.72,h*.62,[1,.78,.42],.4*ok);if(c.shake)x+=Math.sin(now*.07)*3*c.shake,y+=Math.cos(now*.09)*2*c.shake;
 const dr=RES&&RES.weak===c.i&&mode=='consult'?droop:0,sw=c.a.x*.5*(c===spot||c===zoom?.3:1)+dr*.055;y+=dr*5*U;const phi=Math.PI*c.fl.x+c.ex+c.rx.x,co=Math.cos(phi),si=Math.sin(phi),face=co<0,ca=Math.cos(sw),sa=Math.sin(sw),gv=w*GAP,pv=-h/2-gv,hh_=HG[c.i],ht=c.held?1:clamp(hg);
 if(!c.fly&&!c.wait&&ht>.5&&c!==spot&&c!==zoom)hanger(hh_,x,y+pv,w*.89,sw,n,1);
 if(c.trail&&!c.wait){const q=jm(250,300);if(J.y.x<H)band('braid',sag(q[0],q[1],x,y-h*.45,40,10),5*U,.8)}
 const el=c===spot||c===zoom?1:0;shadow(x+4+el*6,y+h*.06+el*18,w*(.6+.06*el)*Math.max(.25,Math.abs(co)),h*.62,.42);
 if(c.leak>0){const k=TC[c.tier];glow(x,y,w*(.75+.3*c.leak),h*(.66+.2*c.leak),k,c.leak*.95)}
 if(c.rays&&c.rays.x>.01){const k=TC[c.tier];fx(4,x,y,W*1.05*c.rays.x,W*1.05*c.rays.x,k,.8*c.rays.x,{p:now*.0006});glow(x,y,w*1.1,h*.9,k,.6*c.rays.x)}
 const l=mix(1,c===spot||c===zoom?1:.84,clamp(n*1.2))*(spot&&c!==spot?.45:1)*(1-dr*.25),sg=face?-1:1,tv=c.ty.x,dim=.72+.28*Math.abs(co);
 mesh(face?(el?zT(c.id):'c_'+c.id):'back',5,2,(i,j)=>{const q=i-.5,r=j-.5,z=q*si*sg*.5+r*tv*.6,p=1+z*.55,X=q*w*Math.abs(co)*p,Y=r*h*p-pv;return[x+X*ca-Y*sa,y+pv+X*sa+Y*ca,i,j,l*dim*(1+z*.35),1]},{foil:face?[0,.12,.5,.72,1][c.tier]:.2,tilt:clamp(sw*.5+c.rx.x+(1-Math.abs(co))*.5+tv*.4+(el?Math.sin(now*.0011)*.12:0),-.6,.6)});
 if(face&&el&&zT(c.id)[0]=='z'){const v=Math.max(.0001,Math.abs(co)),dx=(si*sg+sw*.3)*w*.07,dy=tv*w*.07;deep(c.id,5,2,(i,j)=>{const q=i-.5,r=j-.5,z=q*si*sg*.5+r*tv*.6,p=1+z*.55,X=q*w*v*p,Y=r*h*p-pv;return[x+X*ca-Y*sa,y+pv+X*sa+Y*ca,i,j,l*dim*(1+z*.35),1]},dx,dy,{foil:[0,.12,.5,.72,1][c.tier],tilt:clamp(sw*.5+c.rx.x+tv*.4+Math.sin(now*.0011)*.12,-.6,.6)})}
 if(c.nw&&c.shown&&face&&mode!='consult'&&c!==spot){const X=w*.43,Y=-pv-h*.47;glow(x+X*ca-Y*sa,y+pv+X*sa+Y*ca,18*U,18*U,[1,.72,.42],.6);spr('button',x+X*ca-Y*sa,y+pv+X*sa+Y*ca,22*U*(w/S.cw),22*U*(w/S.cw),{r:sw})}
 if(c.hn&&mode=='consult'&&c.hn.x>.02){const z=c.hn.x,X=-w*.27,Y=-pv-h*.02,q=w*.4*z;spr('hana',x+X*ca-Y*sa,y+pv+X*sa+Y*ca,q,q,{r:-.18+sw,a:clamp(2.6-z)})}
 if(c.press&&!c.open){glow(x,y,w*.62,h*.6,[1,.75,.5],.22)}
 if(c.wrap>0)for(let i=0;i<6;i++){const t=clamp(c.wrap*1.7-i*.11),yy=y+(i-2.5)*h*.15,a=(i%2?1:-1);if(t>0){const P=sag(x-a*W*.75,yy-50*a,mix(x-a*W*.75,x+a*w*.52,t),mix(yy-50*a,yy+12*a,t),(20+6*(i%3))*U,14),Q=[];for(let k=0;k<P.length;k+=2)Q.push(P[k]+2*U,P[k+1]+5*U);ribbon(Q,7*U,[.16,.04,.08],.35);band('braid',P,6*U)}}}
function num(s,x,y,h,c,al=0){const t=T.num;if(!t)return 0;const ch='0123456789¥,点',cw=52,k=h/76;let w=0;for(const q of s)w+=NUMW[ch.indexOf(q)]*k+1;let X=x-w*al;for(const q of s){const i=ch.indexOf(q),a=NUMW[i]*k;spr('num',X+a/2,y,cw*k,h,{u0:i*cw/t.w,u1:(i+1)*cw/t.w,c});X+=a+1}return w}
const HD={t_pull:3,t_show:3,t_again:3};// 札の絵は表示の3倍で描いてある
function tag(n,x,y,k,a,pr,sw=0){const t=T[n];if(!t||a<=.01)return;const q=HD[n]||2,w=t.w/q*U*k,h=t.h/q*U*k;spr(n,x,y+(1-a)*90*U,w*(pr?.95:1),h*(pr?.92:1),{r:sw,c:pr?[.86,.84,.84]:WH})}
function mirei(n){if(M.x.x>W+M.w.x*.6)return;const w=M.w.x,h=w*1.434,b=M.b.x,l=mix(1,.5,n),c=[l,l*mix(1,.86,n),l*mix(1,1.12,n)],cx=M.x.x,by=M.y.x+h;const d=(f,a)=>mesh('m_'+f,2,8,(i,j)=>{const u=1-j,lean=M.r.x*u*u*60+b*u*2,X=cx+(i-.5)*w*(1-b*.012*u)+lean,Y=M.y.x+j*h-b*u*5+(j>.99?0:0);return[X,Y,i,j,1,a*(1-sst(.86,1,j))]},{c});
 glow(cx,M.y.x+h*.4,w*.55,h*.5,[1,.9,.75],.25*(1-n),{add:.4});if(M.ft<1&&M.old&&T['m_'+M.old]&&T['m_'+M.face]){d(M.old,1);d(M.face,M.ft)}else d(T['m_'+M.face]?M.face:M.old||'normal',1)}
// カーテン：ひだは幅が狭いほど深く、引く速さで重い裾が遅れる。X は左右の向き、tie は組紐で束ねた量
const hx=()=>C.l.x-(S.cl-S.hb);
function drape(l,q,n,X,tie,pl){const w=Math.max(8,q-l),F=11,dn=clamp(1-w/(W*1.25)),li=mix(1,.7,n),lg=clamp(-C.l.v*.05,-46,46)*U,lr=clamp(-C.r.v*.05,-46,46)*U,y0=15*U,ty=.58;
 if(mode=='result'||l>0)shadow(X(l-4*U),H*.5,30*U,H*.62,.42);if(q<W)shadow(X(q+6*U),H*.5,30*U,H*.62,.42);
 mesh('velvet',55,12,(i,j)=>{const ph=i*F*6.2832,s=Math.sin(ph),e=(1-i)**5*18*U*pl*Math.exp(-(((j*H-S.hy)/(80*U))**2)),pin=tie*(Math.exp(-(((j-ty)/.06)**2))*.5-sst(ty,1,j)*.3);let x=l+w*i+s*(2+6*j)*U*(.4+dn*.5)+mix(lg,lr,i)*j*j-e+Math.sin(now*.0013+i*9)*2*U*j;if(x>0)x*=1-pin;return[X(x),mix(y0+Math.abs(Math.sin(ph/2))*3*U,H+3,j),i,j,li*(1+s*(.22+.22*dn))*(1.06-.2*j),1]});
 for(let i=0;i<=F;i++){const x=l+w*i/F;if(x>-10&&x<W+10){glow(X(x),13*U,6*U,8*U,[.86,.66,.32],1,{add:0});glow(X(x)-1*U,11*U,3*U,3*U,[1,.94,.7],.9)}}
 if(tie>.05){const y=mix(y0,H+3,ty),x=q*.56;band('braid',[X(-6),y-5*U,X(x*.5),y+2*U,X(x+2*U),y-2*U],9*U,tie);band('braid',[X(x*.72),y,X(x*.72),y+24*U],8*U,tie);glow(X(x*.72),y+2*U,6*U,6*U,[.9,.7,.34],tie,{add:0})}}
function curtain(n){const l=C.l.x,q=C.r.x;if(l>W+12*U&&mode!='result'||q<-8)return;const pl=C.g?clamp((C.g.dx||0)/90,-.2,1):0,far=mode=='consult',tie=far?clamp(1-(q-BW())/(70*U)):0;
 band('rod',[-10,11*U,W/2,11*U,W+10,11*U],8*U,Math.min(1,far||C.busy?1:clamp((W+30*U-l)/(40*U))));
 drape(l,q,n,x=>x,tie,pl);if(far)drape(l,q,n,x=>W-x,tie,0);
 if((mode=='result'&&btnA.x>.01||C.g&&mode=='result')&&!(zoom&&zoom.hang.x<.6)){const a=clamp(btnA.x,0,1.15)*(zoom?clamp(zoom.hang.x*2-1):1),x=hx()+(1-a)*120*U,y=S.hy,sw=clamp(C.l.v*.0007,-.25,.25)+J.a.x*.1;band('braid',sag(x+70*U,y-4*U,l+6*U,y-16*U,7*U*(1-pl),6),6*U);tag('t_show',x,y,S.bx/82/U*.99,1,C.g,sw)}}
function drawGacha(){const n=clamp(cam.n.x),sh=cam.sh>.2&&!calm?cam.sh:0,ox=sh*Math.sin(now*.083),oy=sh*Math.cos(now*.107);
 begin({bg:cam.bg,z:cam.z.x+sh*.002,x:(J.a.x*.2)+ox*.01,y:(mode=='consult'?-.25:.1)+oy*.01,n,g:Math.max(0,cam.g.x)*(mode=='home'||mode=='pull'?.5:1),gx:mode=='pull'||mode=='burst'?W/2:cam.gx,gy:mode=='pull'||mode=='burst'?H*.5:cam.gy,gc:cam.gc});
 // 窓の光
 if(n<.9)fx(2,W*.2,H*.3,W*.5,H*.34,[1,.86,.6],.3*(1-n));
 const front=mode=='home'||mode=='pull'||mode=='burst'||mode=='rewind'||mode=='consult'||mode=='result';
 // 部屋に渡した糸（上着を掛ける）
 if(mode!='consult'&&J.y.x<H){railDraw(strY);if(mode=='home'||mode=='pull')emptyHang(n);jacket(n);if(mode!='burst')lace(n)}if(mode=='consult')mirei(n);
 if(mode=='rewind')emptyHang(n);
 rails.forEach((r,i)=>{if(r.g<=0||r.a<=.01||S.wide&&i)return;const L_=loads(i),s=(i?10:12)*LU();railDraw(x=>{const t=clamp((x+14)/(W+28))*24,j=Math.min(23,t|0);return railAt(r.y,s,L_,x)+mix(r.d[j],r.d[j+1],t-j)},r.a*clamp(r.g*1.5))});
 if(mode!='home'&&mode!='pull'&&mode!='rewind')emptyHang(n);
 const od=cards.filter(c=>c!==spot&&c!==zoom);for(const c of od)drawCard(c,n);
 if(tagA.x>.01&&T.price){const x=S.cl/2,y=S.py,w=Math.min(206*U,S.cl*.62),h=w*190/460,a=(1-tagA.x)*.9;spr('price',x,y-(1-tagA.x)*40,w*clamp(tagA.x,0,1.2),h*clamp(tagA.x,0,1.2),{r:a*.5});num('¥'+Math.round(total.x).toLocaleString('en-US'),x+w*.055,y+h*.13,h*.42,[.47,.2,.18],.5);if(tagA.x>.8){const q=S.wide?[x+w*.5+70*S.bu,y]:[x+w*.34,y+h*.66];S.bq={x:q[0],y:q[1]};spr('t_buy',q[0],q[1],132*S.bu,44*S.bu,{r:S.wide?0:-.03})}}
 if(mode=='consult'||scoreA>0){const q=S.stamp;if(scoreA>0){if(!T.sc_p)plateTex('sc_p','',{w:240,h:120,z:10,st:'#b98a52'});spr('sc_p',S.sc.x-S.sc.h*.02,S.sc.y+S.sc.h*.05,S.sc.h*2.5,S.sc.h*1.25);const s=String(scoreV),h=S.sc.h*.92,c=low_()?[.3,.37,.44]:[.62,.2,.19],x=S.sc.x-h*.3;num(s,x+2,S.sc.y+2,h,[.99,.97,.9],.5);const nw=num(s,x,S.sc.y,h,c,.5);num('点',x+nw/2+3.5*U,S.sc.y+h*.13+1.5,h*.54,[.99,.97,.9],0);num('点',x+nw/2+2*U,S.sc.y+h*.12,h*.54,c,0)}if(stampS&&stampS.x>.02){const e=Math.max(0,stampS.x-1),s=q.r*stampS.x,y=q.y-e*(q.r*.5+90*U);shadow(q.x+2,q.y+6,q.r*.52,q.r*.52,.4*clamp(1.4-e*3));spr('g_stamp',q.x,y,s,s,{r:-.13-e*.5,a:clamp(1.7-e*3.5)})}}
 if(say&&sayA.x>.02&&T[say]){const t=T[say],w=S.say.w*sayA.x,h=w*t.h/t.w;spr(say,S.say.x,S.say.y+8,w,h,{py:.9,r:(1-sayA.x)*.1,a:clamp(sayA.x*2)})}
 if(btnA.x>.01&&!(zoom&&zoom.hang.x<.6)){const a=btnA.x*(zoom?clamp(zoom.hang.x*2-1):1);const bx=S.b1.x,q=S.bx/82/U*.99;tag(bFrom&&T.t_redo?'t_redo':'t_again',bx,S.btnY,q*(mode=='consult'?.96:1),a,press=='again');if(mode=='consult')spr('t_buy',S.buy.x,S.btnY+(1-clamp(a))*90*U,144*S.bu,48*S.bu)}
 curtain(n);
 if(dr.on)doors();else if(mode=='home'||mode=='pull')homeExtra()
 // 音の鈴
 if(!dr.on&&!C.busy){const q=MQ();spr('bell',q.x-2*U,q.y+2*U,31*U,39.5*U,{r:snd.on?0:.5,c:snd.on?WH:[.62,.58,.6]})}
 if(uS)urDraw();const top=uS?null:spot||zoom;if(top){glow(W/2,H/2,W*2.2,H*1.5,[.1,.04,.1],(spot?.62:.5)*clamp(1-top.hang.x),{add:0});for(const c of[top])drawCard(c,n)}
 drawParts();
 flush()}
let press=null;
// ───── 進める
function step(h){const h_=h;dr.o.step(h);dr.h.step(h);if(dr.f)dr.f+=h;titleA.t=mode=='home'&&L.p<.05&&!L.grab?1:0;titleA.step(h);if(dr.o.x>1.05)dr.o.x=1.05;if(uS){uS.sp.step(h);uS.sw.step(h)}for(const s of[J.x,J.y,J.s,J.a,J.sq,J.op,J.gl,J.sl,J.sr,C.l,C.r,L.kx,L.ky,L.bx,L.by,L.hint,M.x,M.y,M.w,M.b,M.r,M.a,cam.z,cam.n,cam.g,sayA,total,tagA,btnA])s.step(h);if(stampS)stampS.step(h);if(J.op.x<0){J.op.x=0;J.op.v*=-.3}
 if(mode=='result'){const e=C.l.x;if(Math.abs(e-C.tick)>30*U){if(C.tick>e||C.g){snd.tone(R(2100,2900),.04,.05,'triangle')}C.tick=e}
  for(const c of cards){if(c===zoom||c===spot||c.held)continue;const q=S.slotR[c.s].x,m=Math.max(S.cw*.32+c.s%3*7*U,e-S.cw*.5-(c.s<3?2-c.s:4-c.s)*13*U);c.x.t=e<S.cl-20*U?Math.min(q,m):q}
  for(const[a,b]of[[0,1],[1,2],[3,4]]){const p=cards.find(c=>c.s==a),q=cards.find(c=>c.s==b);if(!p||!q)continue;const nr=q.x.x-p.x.x<S.cwr*.45;if(nr&&!p.nr)clack(p.tier,.9);p.nr=nr}}
 for(const c of cards){if(c.gone)continue;const vx=c.x.v;if(!c.fly){c.x.step(h);c.y.step(h);c.w.step(h)}c.a.t=0;c.a.c=mode=='consult'?8.5:3.2;c.a.v+=-vx*(mode=='consult'?.02:.05)*h*c.hang.x;const r=rails[c.rl??(c.s>2?1:0)];c.a.step(h);c.fl.step(h);c.hang.step(h);c.rx.step(h);c.ty.step(h);c.pop.step(h);if(c.rays)c.rays.step(h);if(c.ok)c.ok.step(h);if(c.hn)c.hn.step(h);if(c.open&&!c.shown&&c.tier<3&&c.fl.x>.5)land(c)}
 {const hm=mode=='home'||mode=='pull'||mode=='rewind';if(mode!='consult')for(const h of HG){const c=cards[h.i],b=c&&!c.gone&&!c.fly&&!c.wait&&(c.held||c.hang.x>.5);if(b){h.x.x=c.x.x;h.x.v=0;h.y.x=c.y.x-c.w.x*(.8073+GAP);h.w.x=c.w.x*.89;h.f.x=1;h.a.x=c.a.x;h.a.v=c.a.v;h.x.t=h.x.x;h.y.t=h.y.x;continue}const vx=h.x.v;h.x.step(h_);h.y.t=hm?strY(h.x.x):rails.length?ry(rails[(c?c.s:h.i)>2?1:0],h.x.x):h.y.t;h.y.step(h_);h.w.step(h_);h.f.step(h_);h.a.v+=-vx*.05*h_;h.a.step(h_)}
  // 糸の上で隣と押し合う
  if(mode=='home'||mode=='pull')for(const[a,b]of[[0,1],[2,3],[3,4]]){const p=HG[a],q=HG[b],g=21*U,d=q.x.x-p.x.x;if(d<g){const o=(g-d)/2,rv=p.x.v-q.x.v;if(!p.hold)p.x.x-=q.hold?o*2:o;if(!q.hold)q.x.x+=p.hold?o*2:o;if(rv>50||p.hold||q.hold){if(!p.cl||now-p.cl>150){p.cl=now;clack(-1,clamp(Math.abs(rv)/500,.25,1));p.a.v-=2.5;q.a.v+=2.5}}}}}
 loadStep(h);for(const r of rails){const d=r.d,v=r.v;for(let i=1;i<24;i++)v[i]+=((d[i-1]+d[i+1]-2*d[i])*5200-d[i]*260-v[i]*6.5)*h;for(let i=1;i<24;i++)d[i]=clamp(d[i]+v[i]*h,-26,26)}
 // 糸を引く：張力が閾を越えた分だけ穴から抜ける
 if(L.grab){const m=mid(),g=L.grab;L.gx+=(g.x-L.gx)*Math.min(1,h*38);L.gy+=(g.y-L.gy)*Math.min(1,h*38);const dx=L.gx-m[0],dy=L.gy-m[1],d=Math.hypot(dx,dy)||1;L.fx=dx/d;L.fy=dy/d;const ex=d-L.len;L.f+=(clamp(ex/(16*U))-L.f)*Math.min(1,h*26);if(ex<-30)L.len=Math.max(24*U,d+30);const th=(L.p%1<.12?13:5)*U;if(ex>th&&!L.au){const q=(ex-th)*h*13/(34*U);L.len+=q*34*U;L.v=mix(L.v,q/h,.2);tug(Math.min(q,.24))}J.a.v+=L.fx*L.f*h*1.5;J.sq.x+=L.f*L.fy*h*1.6}
 else{L.f=Math.max(0,L.f-h*5);if(L.v>1.2&&mode=='pull'&&!L.au){tug(L.v*h*.5);L.v-=h*9}else L.v=0;L.kx.t=0;L.ky.t=(6+L.p*13)*U;L.bx.t=Math.sin(J.a.x)*-30;L.by.t=(92+L.p*17)*U;if(L.pl){L.pl.a-=h*2.2;if(L.pl.a<=0)L.pl=null}}
 M.ft=Math.min(1,M.ft+h*9);cam.sh*=Math.exp(-h*7.5);
 for(let i=parts.length;i--;){const p=parts[i];p.l-=h;if(p.l<=0){parts.splice(i,1);continue}p.vy+=p.g*h;const k=Math.exp(-p.dr*h);p.vx*=k;p.vy*=k;p.x+=p.vx*h;p.y+=p.vy*h;p.a+=p.w*h}}
const moving=()=>ptr.size||trans||scene!='gacha'&&SC[scene].live()||scene=='gacha'&&gMoving()||navLive();
const gMoving=()=>dr.on&&dr.o.t||Math.abs(titleA.t-titleA.x)>.01||Math.abs(dr.h.v)>.2||tw.length||parts.length||spot||zoom||L.grab||[J.x,J.y,J.s,J.op,J.gl,C.l,C.r,cam.z,cam.n,cam.g,M.x,M.y,M.w,total,sayA,btnA,tagA].some(s=>Math.abs(s.t-s.x)>.006*Math.max(1,Math.abs(s.t))*.5)||Math.abs(J.a.v)+Math.abs(J.a.x)>.012||Math.abs(J.sq.v)>.15||Math.abs(J.sl.v)+Math.abs(J.sr.v)>.12||M.ft<1||cards.some(c=>!c.gone&&(c.hn&&Math.abs(c.hn.v)>.05||Math.abs(c.a.v)+Math.abs(c.a.x)>.03||Math.abs(c.fl.t-c.fl.x)>.004||Math.abs(c.x.t-c.x.x)>.3||Math.abs(c.y.t-c.y.x)>.3))||mode!='consult'&&HG.some(h=>h.sp||Math.abs(h.a.v)+Math.abs(h.a.x)>.06||Math.abs(h.x.t-h.x.x)>.3||Math.abs(h.y.t-h.y.x)>.3)||HG.some(h=>Math.abs(h.ld.v)>1.5||Math.abs(h.ld.t-h.ld.x)>.15)||rails.some(r=>{for(let i=2;i<23;i+=3)if(Math.abs(r.v[i])>5)return 1});
// 解像度。D=端末の倍率（3まで）。止まった画は必ず D で描く。
// 動いている間だけ、実測のコマ間隔が平均24msを超えた状態が48コマ続いたら0.25ずつ落とす。下限は D-0.5（3倍の端末で2.5、2倍の端末は落とさない）。軽くなれば戻す
let fences=[],slow=0,good=0,Dm=1,Dk=1;const DF=()=>Math.max(Math.min(2,D),D-.5)/D;
function room2draw(){if(!g2)return true;while(fences.length){const s=gl.clientWaitSync(fences[0],0,0);if(s==gl.ALREADY_SIGNALED||s==gl.CONDITION_SATISFIED||s==gl.WAIT_FAILED)gl.deleteSync(fences.shift());else break}return fences.length<4}
function pace(ms){if(!self.allReady||self.__fix||ms>250)return;if(ms>24){good=0;if(++slow>48){slow=0;Dm=Math.max(DF(),Dm-.25/D)}}else{slow=Math.max(0,slow-1);if(++good>240&&Dm<1){good=0;Dm=Math.min(1,Dm+.25/D)}}}
// 当たりの止め：大きい出来事の瞬間だけ、動きをほんの少し止めて重さを出す（重なっても長い方で必ず終わる。150msを超えない）
let STOP=0;const stopFor=ms=>{if(!calm)STOP=Math.max(STOP,now+Math.min(150,ms))},SLOW=()=>now<STOP?.04:1;
const setRes=k=>{if(k!=Dk){Dk=k;layoutRes()}};function layoutRes(){cv.width=Math.round(W*D*Dk);cv.height=Math.round(H*D*Dk);cv.style.width=W+'px';cv.style.height=H+'px'}
function loop(t){raf=0;if(gl.isContextLost())return;if(!room2draw()){raf=requestAnimationFrame(loop);return}pace(t-last);let dt=Math.min(.05,Math.max(.001,(t-last)/1000));last=t;now=t;frames++;setRes(Dm);dt*=SLOW();
 for(let i=0;i<tw.length;i++){const a=tw[i];a.t+=dt*1000;if(a.t>=0){const q=clamp(a.t/a.d);a.fn(a.e(q));if(q>=1)a.end=1}}const e=tw.filter(a=>a.end);if(e.length){tw=tw.filter(a=>!a.end);e.forEach(a=>a.r())}
 const n=Math.ceil(dt/.0085);try{for(let i=0;i<n;i++)stepAll(dt/n);draw()}catch(e){if(!loop.e){loop.e=1;console.error(e.stack)}}// 1コマの失敗で画面を止めない
if(g2){const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);f&&fences.push(f);gl.flush()}if(t<busy||moving())raf=requestAnimationFrame(loop);else{if(Dk<1){setRes(1);draw()}gust()}}
// 待っている間は描かない。数秒に一度だけ、まばたきと風
let gt=0,gn=0;function gust(){clearTimeout(gt);if(document.hidden)return;gt=setTimeout(()=>{if(raf||document.hidden)return;const f=M.face;if(mode=='consult'&&['normal','smile'].includes(f)&&T['m_eyes-closed']){M.face='eyes-closed';M.old=null;M.ft=1;setTimeout(()=>{if(M.face=='eyes-closed'){M.face=f;M.ft=1;wake(40)}},120)}if(dr.on&&!calm){dr.h.v+=13}else if(mode=='home'&&!calm){J.a.v+=.1;L.hint.v=11;L.bx.v+=18;(gn++%2?J.sl:J.sr).v+=5.5}if(mode=='result'&&!calm){C.l.v-=330}if(mode=='cards'&&!calm){const c=cards.find(c=>!c.open);if(c){c.a.v+=1.1;c.pop.v+=1.4}}wake(mode=='home'?700:150)},mode=='home'?5200:7000)}
// ───── 指
const ptr=new Map();const hit=(q,w,h,x,y)=>Math.abs(x-q.x)<=Math.max(22,w/2)&&Math.abs(y-q.y)<=Math.max(22,h/2);// 当たりは必ず44px以上
const cardAt=(x,y)=>{for(let i=cards.length;i--;){const c=cards[i];if(!c.gone&&!c.wait&&hit({x:c.x.x,y:c.y.x},c.w.x+6,c.w.x*1.6146+8,x,y))return c}};
const onM=(x,y)=>{const w=M.w.x;return x>M.x.x-w*.44&&x<M.x.x+w*.44&&y>M.y.x+w*.05&&y<M.y.x+w*1.25};
function down(e){e.preventDefault();snd.start();const x=e.clientX,y=e.clientY,p={x,y,x0:x,y0:y,t:now=performance.now(),vx:0,vy:0,r:null,mv:0};ptr.set(e.pointerId,p);try{cv.setPointerCapture(e.pointerId)}catch(_){}lastTouch=p.t;wake(400);
 if(!dr.on&&hit(MQ(),44,44,x,y)){snd.on=!snd.on;ST.set.se=snd.on?1:0;save();if(snd.on)snd.bell(880);p.r='x';dom();return}
 if(spot){skip&&skip();p.r='x';return}if(zoom){p.r='tilt';return}
 if(dr.on&&!dr.o.t){const a=dq();p.r='door';dr.g=p;dr.p=0;dr.x=a[0];dr.y=a[1];dr.k=0;snd.pluck(165,.35,.5);buzz(5);return}
 if(mode=='home'||mode=='pull'){const b=btn();if(Math.abs(x-b[0])<52*U&&y>b[1]-40*U&&y<b[1]+92*U){grab(p);return}{let n=null,d=24*U;for(const h of HG){const e=Math.abs(x-h.x.x);if(e<d&&y>h.y.x-22*U&&y<h.y.x+34*U){d=e;n=h}}if(n){p.r='hg';p.h=n;n.hold=1;p.off=n.x.x-x;n.a.v+=(x<n.x.x?-1:1)*7;clack(-1,.8);buzz(5);return}}const q=jm(250,350);if(Math.abs(x-q[0])<250*J.s.x&&y>jm(250,30)[1]&&y<jm(250,690)[1]){p.r='cloth';J.sq.v+=2.4;snd.cloth(.1);return}p.r='air';return}
 if(btnA.x>.6){if(mode=='result'&&(hit({x:hx(),y:S.hy},158*S.bu,62*S.bu,x,y)||x>C.l.x-14*U)){p.r='curt';C.g=p;p.off=C.l.x-x;p.dx=0;C.l.k=620;C.l.c=40;snd.cloth(.12);snd.pluck(196,.25);buzz(5);return}if(mode=='consult'&&!C.busy&&x<C.r.x+18*U){p.r='curtR';p.off=C.r.x-x;C.r.k=620;C.r.c=40;snd.cloth(.12);return}if(hit(S.b1,154*S.bu,62*S.bu,x,y)){press='again';p.r='b';return}}
 if(mode=='consult'&&skip){const c=cardAt(x,y);if(!c){skip();p.r='x';return}}
 const c=cardAt(x,y);if(c){p.r='card';p.c=c;c.press=1;if(c.shown)zT(c.id);if(!c.open)snd.cloth(.05);return}
 if(mode=='consult'&&onM(x,y)){p.r='m';touchM(x);return}p.r='air';spark(x,y,2,[1,.85,.6],60,8)}
function grab(p){if(L.grab&&L.grab!==p)return;const b=btn();p.r='lace';L.grab=p;L.gx=b[0];L.gy=b[1];const m=mid();L.len=Math.max(20*U,Math.hypot(p.x-m[0],p.y-m[1])-2);snd.pluck(165,.3,.4);buzz(5);setFace(L.p>2?M.face:'smile');if(mode=='home'&&0)mode='pull'}
function move(e){const p=ptr.get(e.pointerId);if(!p)return;const x=e.clientX,y=e.clientY,t=performance.now(),d=Math.max(4,t-(p.lt||p.t));p.lt=t;const ox=p.x,oy=p.y;p.vx=mix(p.vx,(x-p.x)/d*1000,.45);p.vy=mix(p.vy,(y-p.y)/d*1000,.45);p.x=x;p.y=y;p.mv=Math.max(p.mv,Math.hypot(x-p.x0,y-p.y0));wake(300);
 if(p.r=='door'){if(dr.g!==p)return;const a=dq(),dx=x-p.x0,dy=y-p.y0,m=Math.hypot(dx,dy);dr.x=a[0]+dx;dr.y=a[1]+dy;dr.p=clamp(m/(78*U));const q=dr.p*5|0;if(q>dr.k){dr.k=q;snd.pluck(NOTE[q+1],.25,.6);buzz(4);cam.sh=1.5}if(m>78*U)openDoor(p);return}
 if(p.r=='hg'){const h=p.h,l=h.i<2;if(mode=='home'||mode=='pull'){h.x.v=(x-ox)/d*300;h.x.x=h.x.t=clamp(x+p.off,l?8*U:W/2+70*U,l?W/2-70*U:W-8*U);h.a.v+=clamp((x-ox)*-.12,-3,3)}return}
 if(p.r=='curt'){p.dx=p.x0-x;C.l.t=clamp(x+p.off,-40*U,S.cl+8*U);J.sr.v+=(x-ox)*-.01;return}if(p.r=='curtR'){C.r.t=clamp(x+p.off,20*U,W+40*U);return}
 // 糸に触れながら横切ると鳴る
 if(p.r!='lace'&&p.r!='tilt'&&p.r!='b')rails.forEach((r,i)=>{if(r.a<.5||r.g<.9)return;const a=oy-ry(r,ox),b=y-ry(r,x);if(a*b<0&&t-r.hit>70){r.hit=t;kick(r,x,clamp(p.vy*.5,-420,420)||200);snd.pluck(NOTE[clamp(Math.round(x/W*11),0,12)],.42,.6);cards.forEach(c=>{if((c.rl??(c.s>2?1:0))==i&&!c.gone)c.a.v+=clamp((x-c.x.x)/W,-1,1)*2*Math.exp(-Math.abs(x-c.x.x)/90)})}});
 if(p.r=='cloth'){if(p.mv>9){if(Math.abs(y-p.y0)>Math.abs(x-p.x0)*.5){const b=btn();L.bx.x=b[0]-mid()[0];grab(p)}else{J.a.v+=(x-ox)*.004}}return}
 if(p.r=='air'&&(mode=='home'||mode=='pull')){J.a.v+=(x-ox)*.0012}
 if(p.r=='tilt'&&zoom){zoom.rx.t=clamp((x-p.x0)/W*1.3,-.6,.6);zoom.ty.t=clamp((y-p.y0)/H*1.2,-.5,.5);return}
 if(p.r=='card'||p.r=='air'){let c=p.c;const q=cardAt(x,y);if((mode=='cards'||mode=='burst')&&p.mv>8&&q&&q!==c){if(c&&!c.open&&c.held==p){c.fl.t>.12?flip(c):(c.fl.t=0);c.held=null}if(c)c.press=0;if(!q.open){flip(q,2);p.r='air';p.c=null;return}c=null}
  if(!c)return;const dx=x-p.x0,dy=y-p.y0;if(!c.open&&p.mv>7){c.held=p;c.fl.t=clamp(Math.abs(dx)/(c.w.x*1.05)+Math.max(0,-dy)/(c.w.x*3),0,.47);c.a.v+=(x-ox)*.03;if(!c.half&&c.fl.t>.3){c.half=1;snd.tone(600,.03,.1,'triangle');buzz(4)}}
  else if(c.shown&&p.mv>9){if(mode=='result'||mode=='consult'){c.held=p;c.x.t=c.x.x=x;c.y.t=c.y.x=y;c.hang.t=.0;c.rx.t=clamp(p.vx*.0006,-.5,.5);if(mode=='result'){const nr=x>C.l.x-44*U;if(nr!=!!p.near){p.near=nr;C.l.v-=nr?420:0;if(nr)snd.pluck(523,.25)}}}else c.a.v+=(x-ox)*.06}}}
function end(e){const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);const c=p.c,tap=p.mv<9&&performance.now()-p.t<450;wake(700);if(c)c.press=0;
 if(p.r=='door'&&dr.g===p){dr.g=null;if(tap||dr.p>.55)openDoor();else{dr.h.x=dr.p*4;dr.p=0;snd.cloth(.08)}}
 if(p.r=='hg'){const h=p.h;h.hold=0;h.a.v+=clamp(-p.vx*.01,-8,8);if(mode=='home'||mode=='pull')h.hx=(h.x.x-W/2)/U;hangT()}
 if(p.r=='lace'){const t=tap;release();if(t)auto(1)}
 if(p.r=='cloth'&&tap&&Math.abs(p.x-jm(250,0)[0])<60*U&&p.y>jm(250,300)[1])auto(1);else if(p.r=='cloth'&&tap){J.a.v+=(p.x-J.x.x)*.004;L.by.v+=160;L.hint.v=9;fibre(p.x,p.y,3,[.95,.9,.8],90)}
 if(p.r=='tilt'&&zoom){if(p.mv<12)unzoom();else{zoom.rx.t=zoom.ty.t=0}}
 if(p.r=='b'){const k=press;press=null;const ok=e.type=='pointerup'&&p.mv<60;if(ok&&k=='again')again()}
 if(p.r=='curt'||p.r=='curtR'){C.g=null;const s=p.r=='curt'?C.l:C.r,R_=p.r=='curtR';s.k=190;s.c=21;const go=tap||(R_?s.x>W*.4||p.vx>500||p.mv>46&&(p.x-p.x0)/Math.max(30,performance.now()-p.t)>.3:s.x<W*.7||S.cl-C.l.t>96||p.vx<-500||p.mv>46&&(p.x-p.x0)/Math.max(30,performance.now()-p.t)<-.3);if(go&&e.type!='pointercancel')R_?again():toConsult();else{place();snd.cloth(.1)}}
 if(p.r=='card'&&c){if(!c.open&&(mode=='cards'||mode=='burst')){c.held=null;c.half=0;if(tap||c.fl.t>.24)flip(c,2);else{c.fl.t=0;snd.cloth(.06)}}
  else if(c.held==p){c.held=null;c.hang.t=1;c.rx.t=0;const g=mode=='result'&&p.near;if(mode=='result'&&!g){let b=c.s,bd=1e9;S.slotR.forEach((q,i)=>{const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;b=i}});if(b!=c.s){const o=cards.find(q=>q.s==b);o.s=c.s;c.s=b;o.a.v+=R(-6,6);kick(rails[o.s>2?1:0],S.slotR[o.s].x,180)}anim(1,()=>{},'lin',190).then(()=>clack(c.tier,1))}place();c.a.v+=clamp(p.vx*.01,-6,6);if(g)toConsult();else{snd.cloth(.08);const r=rails[c.rl??(c.s>2?1:0)];r&&anim(1,()=>{},'lin',200).then(()=>kick(r,c.x.t,140))}}
  else if(tap&&c.shown)doZoom(c)}}
// 次の5枚は待っている間に決めて、写真と札を先に用意しておく
const nameOf=i=>SLOT[IT[i].slot]+' '+IT[i].brand+' '+IT[i].name;
function prepare(t){const f=t??fix();NEXT=draw5();if(f!==undefined)NEXT.d[2]=rnd(POOL[2][f]);J.om=(m=>m>2&&Math.random()<.6?m:0)(Math.max(...NEXT.d.map(i=>IT[i].tier)));NEXT.d.forEach(i=>load('c_'+i));trim('c_',10)}
addEventListener('keydown',e=>{const i='1234'.indexOf(e.key);if(i>=0&&mode=='home'&&!/INPUT|TEXTAREA/.test(e.target.tagName))prepare([0,2,3,4][i])});
// 吹き出しと評点は、採点の返り値から描く
function bubbleTex(n,ls){if(ls.length==1&&ls[0].length>15){const m=ls[0].match(/^(.{4,15}?[。、])(.+)$/);if(m)ls=[m[1],m[2]]}const H_=186;paintTex(n,720,H_,(g,w,h)=>{g.shadowColor='rgba(80,40,40,.3)';g.shadowBlur=10;g.shadowOffsetY=5;const P=new Path2D('M44 18 Q'+w/2+' 10 '+(w-44)+' 18 Q'+(w-18)+' 20 '+(w-20)+' 50 L'+(w-21)+' '+(h-66)+' Q'+(w-22)+' '+(h-36)+' '+(w-50)+' '+(h-35)+' L430 '+(h-33)+' L394 '+(h-6)+' L376 '+(h-33)+' L46 '+(h-35)+' Q20 '+(h-36)+' 20 '+(h-64)+' L20 48 Q20 20 44 18Z');g.fillStyle='#fffaee';g.fill(P);g.shadowColor='transparent';g.strokeStyle='rgba(126,60,58,.8)';g.lineWidth=2.6;g.stroke(P);g.fillStyle='#4a2a2e';g.textAlign='center';g.textBaseline='middle';ls.forEach((l,k)=>{let z=40;do{g.font='700 '+z+'px kd';z--}while(g.measureText(l).width>656&&z>18);g.fillText(l,w/2,(ls.length>1?51:76)+k*51)})})}
const GC={S:['#c98f2c','#a86f1e'],A:['#b84442','#8f2f30'],B:['#b07a4c','#8a5a34'],C:['#6e8696','#516674'],D:['#8a8288','#68616a']};
function stampTex(q){paintTex('g_stamp',260,260,(g)=>{const c=GC[q]||GC.B;g.translate(130,130);g.fillStyle=c[0];g.beginPath();for(let i=0;i<=180;i++){const a=i/180*Math.PI*2,r=114+4*Math.cos(a*18);g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.fill();g.globalAlpha=.25;for(let i=0;i<260;i++){g.fillStyle=i%2?'#fff':'#000';g.globalAlpha=.035;g.beginPath();g.arc(R(-100,100),R(-100,100),R(3,16),0,7);g.fill()}g.globalAlpha=1;g.strokeStyle='#fff3dc';g.lineWidth=4;g.setLineDash([13,8]);g.beginPath();g.arc(0,0,98,0,7);g.stroke();g.setLineDash([]);g.font='700 150px sm';g.textAlign='center';g.textBaseline='middle';g.fillStyle=c[1];g.fillText(q,0,12);g.fillStyle='#fff6e2';g.fillText(q,0,6)},2)}
cv.addEventListener('contextmenu',e=>e.preventDefault());
// ───── 読み上げ・キーボード用の透明なボタン
const live=document.getElementById('live'),kb=document.getElementById('kb');const say_=t=>{live.textContent=t};
function dom(){if(scene!='gacha'){SC[scene].dom();return}const a=[];const B=(t,x,y,w,h,f,pr)=>a.push({t,x,y,w,h,f,pr});if(dr.on&&!dr.o.t)B('糸を引いてクローゼットを開ける',W/2,dk()+60*U,130*U,120*U,()=>openDoor());else if(mode=='home'||mode=='pull')B('上着の糸を引く',S.J.x,S.J.y+(rowY(Math.min(5,L.p|0))+22)*S.J.s+118*U,104*U,128*U,()=>auto(ROWS));
 cards.forEach((c,i)=>{if(mode=='rewind'||c.gone)return;const q=slotOf(c),w=mode=='consult'?S.kw:S.cw;B(c.shown?TN[c.tier]+' '+nameOf(c.id)+' を'+(zoom===c?'戻す':'拡大・購入先'):(i+1)+'枚目をめくる',q.x,q.y,w,w*1.61,()=>c.shown?(zoom?unzoom():doZoom(c)):flip(c))});
 if(mode=='result'||mode=='consult'&&btnA.t)B('この5品を買いに行く',mode=='consult'?S.buy.x:S.cl/2,mode=='consult'?S.btnY:S.py+(S.wide?0:12*U),(mode=='consult'?144*S.bu:210*U),Math.max(mode=='consult'?46:84*U,46),()=>receipt(cards.map(c=>c.id)));if(mode=='result')B('カーテンを引いてミレイに見せる',hx(),S.hy,160*S.bu,Math.max(48*S.bu,46),toConsult);if(mode=='result'||mode=='consult'&&btnA.t)B('もう一回',S.b1.x,S.btnY,154*S.bu,Math.max(50*S.bu,46),again);if(mode=='home'&&scene=='gacha'&&!dr.on){B('確率',S.odds.x,S.odds.y,44,44,oddsOpen);B('道具箱',S.box.x,S.box.y,44,44,boxOpen);B('マイページ '+(ST.name||'名前なし')+' Lv '+lvNow().lv,S.me.x,S.me.y,S.me.w,S.me.h,myOpen);B('ワールドツアーの支度へ',S.dep.x,S.dep.y,S.dep.w,S.dep.w*1.2,()=>go('tour'))}if(!dr.on)B('音',MQ().x,MQ().y,44,44,()=>{snd.on=!snd.on;ST.set.se=snd.on?1:0;save();dom();wake(60)},snd.on);navDom(B);putKB(a)}
function putKB(a){for(const b of a){b.w=Math.max(44,b.w);b.h=Math.max(44,b.h)}
 const f=document.activeElement&&kb.contains(document.activeElement)?document.activeElement.textContent:null;while(kb.children.length>a.length)kb.lastChild.remove();a.forEach((b,i)=>{let n=kb.children[i];if(!n){n=document.createElement('button');kb.append(n)}n.textContent=b.t;n.onclick=()=>{snd.start();b.f();wake(500)};n.style.cssText=`left:${b.x-b.w/2}px;top:${b.y-b.h/2}px;width:${b.w}px;height:${b.h}px`;if(b.pr!==undefined)n.setAttribute('aria-pressed',!!b.pr);else n.removeAttribute('aria-pressed');if(f&&f==b.t)n.focus()})}
