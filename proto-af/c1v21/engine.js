// 描画の土台：WebGL 1枚・1シェーダ。動きがある時だけ描く
const cv=document.getElementById('c'),opt={alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'default',preserveDrawingBuffer:!!self.__keep};
let gl=cv.getContext('webgl2',opt),g2=!!gl;if(!gl)gl=cv.getContext('webgl',opt);
let W=390,H=844,D=1;
const VS=`attribute vec2 p;attribute vec2 t;attribute vec4 c;attribute vec4 f;uniform vec2 r;uniform vec2 o;varying vec2 v;varying vec4 k;varying vec4 x;void main(){v=t;k=c;x=f;gl_Position=vec4((p.x+o.x)/r.x*2.-1.,1.-(p.y+o.y)/r.y*2.,0.,1.);}`;
// f.x=種類 0画像 1糸 2やわらかい光/影 3きらめき 4放射光 / f.y=加算 / f.z=箔 / f.w=傾き
const FS=`precision highp float;varying vec2 v;varying vec4 k;varying vec4 x;uniform sampler2D s;
vec3 hue(float a){return .5+.5*cos(6.2832*(a+vec3(0.,.33,.67)));}
void main(){vec4 o;float m=x.x;
if(m<.5){o=texture2D(s,v,-.7);
 if(x.z>0.){float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y)*1.6);float fr=1.-smoothstep(.035,.075,e);float d=v.x*.8+v.y*.45+x.w*1.5;float band=pow(.5+.5*sin(d*9.),6.);vec3 rb=mix(vec3(1.,.82,.42),vec3(1.,.95,.93)*(.72+.28*hue(d*1.1)),clamp(x.z*2.-1.,0.,1.));float w=abs(x.w);o.rgb+=o.a*rb*band*(fr*.75+.24*smoothstep(0.,.22,w))*min(1.,x.z*1.3);}
 o*=vec4(k.rgb*k.a,k.a);}
else if(m<1.5){float a=abs(v.y);float tw=sin(v.x*1.15+v.y*1.9);float l=.74+.3*tw*(1.-a*.5)+.28*(1.-a*a)-.25*smoothstep(-.1,.9,v.y);float al=1.-smoothstep(.72+.2*tw,1.,a);o=vec4(k.rgb*l*k.a*al,k.a*al);}
else if(m<2.5){float d=clamp(1.-length(v),0.,1.);d=d*d*(3.-2.*d);o=vec4(k.rgb,1.)*k.a*d;}
else if(m<3.5){vec2 q=abs(v);float d=max(0.,1.-length(v));float a=clamp((.05/(q.x+.05)-.06)*(1.-q.y)+(.05/(q.y+.05)-.06)*(1.-q.x),0.,1.)*d;o=vec4(k.rgb,1.)*k.a*min(1.,a+d*d*d);}
else{float a=atan(v.y,v.x),l=length(v);float y=pow(.5+.5*sin(a*9.+x.w),3.)*.6+pow(.5+.5*sin(a*14.-x.w*1.7),5.)*.6;float e=smoothstep(1.,.15,l);o=vec4(k.rgb,1.)*k.a*e*e*(y*.75+.25);}
o.a*=1.-x.y;gl_FragColor=o;}`;
// 絵だけの軽いシェーダ（画面の大半はこちら）
const SS=`precision mediump float;varying vec2 v;varying vec4 k;varying vec4 x;uniform sampler2D s;void main(){vec4 o=texture2D(s,v,-.7);gl_FragColor=vec4(o.rgb*k.rgb*k.a,o.a*k.a*(1.-x.y));}`;
// 背景：明暗・夜・灯りは粗い格子の頂点で計算し、画素では掛けて足すだけ
const BV=`attribute vec2 p;uniform vec4 w;uniform vec4 n;uniform vec3 g;uniform vec3 gc;uniform vec2 o;varying vec2 v;varying vec3 m;varying vec3 h;varying vec3 a;void main(){vec2 v0=p*.5+.5;v0.y=1.-v0.y;v=(v0-.5)*w.xy+w.zw;float d=distance(v0*vec2(n.y,1.),vec2(.5*n.y,.46));float q=1.-smoothstep(.34,.95,d)*.34;float z=1.-smoothstep(.2,.9,d)*.62;m=q*mix(vec3(.985,.95,.9),vec3(.19,.11,.22)*z,n.x);h=q*vec3(.11,.035,.03)*z*n.x;float l=max(0.,1.-distance(v0*vec2(n.y,1.),g.xy*vec2(n.y,1.))/.62);a=gc*l*l*g.z;gl_Position=vec4(p+o,0.,1.);}`;
const BF=`precision mediump float;varying vec2 v;varying vec3 m;varying vec3 h;varying vec3 a;uniform sampler2D s;void main(){vec3 c=texture2D(s,v,-.7).rgb;gl_FragColor=vec4(c*(m+h*c.r)+a,1.);}`;
let P,P0,pc=null,Q,bn=0,UL={},B={},vb,qb,white;const MAX=9000,N=12,va=new Float32Array(MAX*N);let vn=0,cur=null,calls=0;
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}['p','t','c','f'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p));return p}
function glInit(){ani=gl.getExtension('EXT_texture_filter_anisotropic');P=prog(VS,FS);P0=prog(VS,SS);Q=prog(BV,BF);UL.r=gl.getUniformLocation(P,'r');UL.r0=gl.getUniformLocation(P0,'r');UL.o=gl.getUniformLocation(P,'o');UL.o0=gl.getUniformLocation(P0,'o');for(const k of['w','n','g','gc','o'])B[k]=gl.getUniformLocation(Q,k);
 vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,va.byteLength,gl.DYNAMIC_DRAW);qb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.bufferData(gl.ARRAY_BUFFER,(()=>{const q=[],X=10,Y=18,z=(i,j)=>q.push(i/X*2-1,j/Y*2-1);for(let j=0;j<Y;j++)for(let i=0;i<X;i++){z(i,j);z(i+1,j);z(i,j+1);z(i+1,j);z(i+1,j+1);z(i,j+1)}bn=q.length/2;return new Float32Array(q)})(),gl.STATIC_DRAW);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]))}
let ani=null;// 斜めの絵も細部を残す
const T={};// 画像
const SEEN=self.__aud?{}:null;// 検査用：絵ごとの最大の表示寸法
function up(n,im){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);const c=gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,/^(rope|ribbon|braid|rod|sti|wall)$/.test(n)?gl.REPEAT:c);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,c);if(g2){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(ani)gl.texParameterf(gl.TEXTURE_2D,ani.TEXTURE_MAX_ANISOTROPY_EXT,4)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);T[n]={t,w:im.width,h:im.height}}
const loading={};
const urlOf=n=>n.startsWith('m_')?'m/'+n.slice(2)+'.webp':n.startsWith('th_')?'t/'+n.slice(3)+'.webp':'a/'+n+'.webp';
function load(n){if(T[n]){T[n].u=performance.now();return Promise.resolve()}return loading[n]||(loading[n]=(async()=>{for(let k=0;k<3;k++)try{let i;if(n.startsWith('c_'))i=await bakeCard(+n.slice(2));else if(/^z\d_/.test(n))i=await bake(+n.slice(3),0,2,+n[1]);else if(n.startsWith('x_'))i=await bake(+n.slice(2),1,2);else if(n.startsWith('tb_')){const q=await createImageBitmap(await (await fetch('t/'+n.slice(3)+'.webp')).blob());i=soft(q,0,0,q.width,q.height,48,66);q.close&&q.close()}else{const b=await (await fetch(urlOf(n))).blob();i=await createImageBitmap(b,{premultiplyAlpha:'premultiply'})}up(n,i);T[n].u=performance.now();i.close&&i.close();break}catch(e){await new Promise(r=>setTimeout(r,300*(k+1)))}delete loading[n];wake(60)})())}
// 使わなくなった札や大きな絵を手放す
function trim(pre,max){const k=Object.keys(T).filter(n=>n.startsWith(pre)).sort((a,b)=>(T[a].u||0)-(T[b].u||0));while(k.length>max){const n=k.shift();gl.deleteTexture(T[n].t);delete T[n]}}
// その場で文字や札を描いて絵にする
function paintTex(n,w,h,fn,k=1){const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.scale(k,k);fn(g,w,h);if(T[n])gl.deleteTexture(T[n].t);up(n,c);T[n].u=performance.now();return T[n]}
function flush(){if(!vn)return;gl.bindTexture(gl.TEXTURE_2D,cur||white);gl.bufferSubData(gl.ARRAY_BUFFER,0,va.subarray(0,vn*N));gl.drawArrays(gl.TRIANGLES,0,vn);vn=0;calls++}
const pg=p=>{if(pc!==p){flush();gl.useProgram(p);pc=p}};
function use(t){if(t&&cur!==t){flush();cur=t}}
function vt(x,y,u,v,r,g,b,a,m,ad,fo,ti){if(vn>=MAX)return;const o=vn++*N;va[o]=x;va[o+1]=y;va[o+2]=u;va[o+3]=v;va[o+4]=r;va[o+5]=g;va[o+6]=b;va[o+7]=a;va[o+8]=m;va[o+9]=ad;va[o+10]=fo;va[o+11]=ti}
function room(n){if(vn+n>MAX-6)flush()}
const WH=[1,1,1];
// 画像1枚
function spr(n,x,y,w,h,o={}){const t=T[n];if(!t)return;if(SEEN&&(o.a??1)>.3)aud(n,Math.abs(w)/Math.abs((o.u1??1)-(o.u0||0)),Math.abs(h)/Math.abs((o.v1??1)-(o.v0||0)));pg(P0);use(t.t);room(6);const c=Math.cos(o.r||0),s=Math.sin(o.r||0),[R,G,Bb]=o.c||WH,a=o.a??1,ad=o.add||0,u0=o.u0||0,u1=o.u1??1,v0=o.v0||0,v1=o.v1??1,px=o.px??.5,py=o.py??.5;if(a<=.003)return;
 const q=(i,j)=>{const X=(i-px)*w,Y=(j-py)*h;vt(x+X*c-Y*s,y+X*s+Y*c,u0+(u1-u0)*i,v0+(v1-v0)*j,R,G,Bb,a,0,ad,0,0)};q(0,0);q(1,0);q(0,1);q(1,0);q(1,1);q(0,1)}
const aud=(n,w,h)=>{const s=SEEN[n]||(SEEN[n]=[0,0]);if(w>s[0]&&w<5e3)s[0]=w;if(h>s[1]&&h<5e3)s[1]=h};
// 格子：fn(i,j)->[x,y,u,v,明るさ,不透明度]
const gp=[];
function mesh(n,nx,ny,fn,o={}){const t=T[n];if(!t)return;const fo=o.foil||0;pg(fo?P:P0);use(t.t);room(nx*ny*6);const[R,G,Bb]=o.c||WH,ti=o.tilt||0,ad=o.add||0;let k=0;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)gp[k++]=fn(i/nx,j/ny);if(SEEN){const A=gp[0],B_=gp[nx],C_=gp[ny*(nx+1)],du=Math.abs(B_[2]-A[2])||1,dv=Math.abs(C_[3]-A[3])||1;if(A[5]>.3||gp[1][5]>.3)aud(n,Math.hypot(B_[0]-A[0],B_[1]-A[1])/du,Math.hypot(C_[0]-A[0],C_[1]-A[1])/dv)}
 const e=q=>vt(q[0],q[1],q[2],q[3],R*q[4],G*q[4],Bb*q[4],q[5],0,ad,fo,ti);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=gp[j*(nx+1)+i],b=gp[j*(nx+1)+i+1],c=gp[(j+1)*(nx+1)+i],d=gp[(j+1)*(nx+1)+i+1];e(a);e(b);e(c);e(b);e(d);e(c)}}
// 光・影・きらめき・放射光
function fx(m,x,y,w,h,c,a,o={}){if(a<=.003)return;pg(P);room(6);const ad=o.add??1,r=o.r||0,C=Math.cos(r),S=Math.sin(r),q=(i,j)=>vt(x+i*w*C-j*h*S,y+i*w*S+j*h*C,i,j,c[0],c[1],c[2],a,m,ad,0,o.p||0);q(-1,-1);q(1,-1);q(-1,1);q(1,-1);q(1,1);q(-1,1)}
const glow=(x,y,w,h,c,a,o)=>fx(2,x,y,w,h,c,a,o),shadow=(x,y,w,h,a)=>fx(2,x,y,w,h,[.2,.08,.12],a,{add:0});
// 撚り糸の帯
function thread(p,w,c,a=1,sh=0){const n=p.length/2;if(n<2||a<=.003)return;if(sh){const q=[];for(let i=0;i<p.length;i+=2)q.push(p[i]+1.2,p[i+1]+sh);ribbon(q,w*1.25,[.16,.04,.08],a*.3)}ribbon(p,w,c,a)}
function ribbon(p,w,c,a){const n=p.length/2;pg(P);room((n-1)*6);let u=0,ax,ay,bx,by,pu=0;const hw=w/2+.6,k=3.4/w;for(let i=0;i<n;i++){const x=p[2*i],y=p[2*i+1],x0=p[2*Math.max(0,i-1)],y0=p[2*Math.max(0,i-1)+1],x1=p[2*Math.min(n-1,i+1)],y1=p[2*Math.min(n-1,i+1)+1];let dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;if(i)u+=Math.hypot(x-x0,y-y0)*k;const cx=x-dy*hw,cy=y+dx*hw,ex=x+dy*hw,ey=y-dx*hw;if(i){const z=(X,Y,uu,v)=>vt(X,Y,uu,v,c[0],c[1],c[2],a,1,0,0,0);z(ax,ay,pu,1);z(bx,by,pu,-1);z(cx,cy,u,1);z(bx,by,pu,-1);z(ex,ey,u,-1);z(cx,cy,u,1)}ax=cx;ay=cy;bx=ex;by=ey;pu=u}}
// 素材の帯：rope 横糸 / ribbon サテン / braid 金の組紐 / rod 真鍮の棒 / sti 金茶のステッチ。w は絵の高さぶんの太さ
function band(n,p,w,a=1,o={}){const t=T[n],m=p.length/2;if(!t||m<2||a<=.003)return;pg(P0);use(t.t);room((m-1)*6);const[R_,G_,B_]=o.c||WH,hw=w/2,k=t.h/t.w/w;let u=o.u||0,ax,ay,bx,by,pu=u;for(let i=0;i<m;i++){const x=p[2*i],y=p[2*i+1],i0=Math.max(0,i-1),i1=Math.min(m-1,i+1);let dx=p[2*i1]-p[2*i0],dy=p[2*i1+1]-p[2*i0+1],l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;if(i)u+=Math.hypot(x-p[2*i-2],y-p[2*i-1])*k;const cx=x-dy*hw,cy=y+dx*hw,ex=x+dy*hw,ey=y-dx*hw;if(i){const z=(X,Y,q,v)=>vt(X,Y,q,v,R_,G_,B_,a,0,0,0,0);z(ax,ay,pu,1);z(bx,by,pu,0);z(cx,cy,u,1);z(bx,by,pu,0);z(ex,ey,u,0);z(cx,cy,u,1)}ax=cx;ay=cy;bx=ex;by=ey;pu=u}}
// 荷重を受ける横糸：全体のたるみ＋掛かった物の真下だけ鋭く沈む（左右80pxまで）
const LU=()=>Math.min(U,1.25),sinkK=d=>d>=1?0:(1-d)*(1-d)*(1+.5*d);
const railAt=(y,s,L,x)=>{const t=clamp((x-10)/(W-20));let q=y+s*4*t*(1-t);for(const l of L)q+=l[1]*sinkK(Math.abs(x-l[0])/(80*LU()));return q};
function railDraw(f,a=1){const u=LU(),p=[],n=52;for(let i=0;i<=n;i++){const x=10+(W-20)*i/n;p.push(x,f(x))}band('rope',p,9.6*u,a);for(const x of[10*u,W-10*u])spr('fit',x,f(x)+1,25*u,25*u,{a})}
// たわむ糸：2点と弛み
function sag(x0,y0,x1,y1,s,n=10,sx=0){const o=[];for(let i=0;i<=n;i++){const t=i/n,k=4*t*(1-t);o.push(x0+(x1-x0)*t+sx*k,y0+(y1-y0)*t+s*k)}return o}
let OX=0,OY=0;// 場面ごとの横ずれ
function begin(cam){if(!OX)calls=0;gl.viewport(0,0,cv.width,cv.height);gl.useProgram(Q);gl.bindBuffer(gl.ARRAY_BUFFER,qb);for(let i=1;i<4;i++)gl.disableVertexAttribArray(i);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const bg=T[cam.bg]||T.bg;if(bg){gl.bindTexture(gl.TEXTURE_2D,bg.t);const A=W/H,ba=bg.w/bg.h,z=1/cam.z;let sx=z,sy=z;if(A>ba)sy=z*ba/A;else sx=z*A/ba;gl.uniform4f(B.w,sx,sy,.5+cam.x*(1-sx)*.5,.5+cam.y*(1-sy)*.5);gl.uniform4f(B.n,cam.n,A,0,0);gl.uniform3f(B.g,cam.gx/W,cam.gy/H,cam.g);gl.uniform3f(B.gc,...cam.gc);gl.uniform2f(B.o,OX/W*2,-OY/H*2);gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,bn);gl.enable(gl.BLEND)}else{gl.clearColor(.95,.88,.78,1);gl.clear(gl.COLOR_BUFFER_BIT)}
 gl.useProgram(P);gl.uniform2f(UL.r,W,H);gl.uniform2f(UL.o,OX,OY);gl.useProgram(P0);gl.uniform2f(UL.r0,W,H);gl.uniform2f(UL.o0,OX,OY);pc=P0;gl.bindBuffer(gl.ARRAY_BUFFER,vb);const s=N*4;for(const[l,z,o]of[[0,2,0],[1,2,8],[2,4,16],[3,4,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,z,gl.FLOAT,false,s,o)}cur=null;vn=0}
// ばね・時間
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
class Sp{constructor(x,k=170,c=20){this.x=this.t=x;this.v=0;this.k=k;this.c=c}step(h){const a=(this.t-this.x)*this.k-this.v*this.c;this.v+=a*h;this.x+=this.v*h}set(x){this.x=this.t=x;this.v=0}get live(){return Math.abs(this.t-this.x)>.0008*Math.max(1,Math.abs(this.t))||Math.abs(this.v)>.01*Math.max(1,Math.abs(this.t)*.1)}}
const E={out:t=>1-(1-t)**3,inn:t=>t*t*t,io:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,back:t=>1+2.5*(t-1)**3+1.5*(t-1)**2,lin:t=>t};
let tw=[];const anim=(d,fn,e='out',delay=0)=>new Promise(r=>{tw.push({t:-delay,d,fn,e:E[e],r});wake(delay+d+80)}),wait=ms=>anim(ms,()=>{},'lin');
let raf=0,last=0,busy=0,frames=0;
function wake(ms=300){const n=performance.now();busy=Math.max(busy,n+ms);if(!raf&&!document.hidden){last=n;raf=requestAnimationFrame(loop)}}
