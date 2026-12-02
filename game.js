/* Molly Whack a Mole — original carnival whack-a-mole. Plain Canvas, no network. */
'use strict';
(function(){
const cv=document.getElementById('game');
const ctx=cv.getContext('2d');
const Q=new URLSearchParams(location.search);
const TAU=Math.PI*2;
const FONT='"Arial Rounded MT Bold","SF Pro Rounded",ui-rounded,"Nunito","Varela Round","Trebuchet MS",system-ui,sans-serif';
const C={coral:'#ee6b5c',coralD:'#c44c41',cream:'#fbefd9',creamD:'#e6cfa9',teal:'#3fa7a3',tealD:'#2a7d79',tealL:'#73c7c0',
 sun:'#ffd04a',sunD:'#e3a522',grass:'#80c55c',grassD:'#5fa743',grassL:'#a3d97a',dirt:'#b98d62',dirtD:'#8a6343',
 ink:'#3a2a26',pink:'#f59ab0',green:'#62c46e',greenD:'#3f9a4d',purple:'#8b5cc7',lav:'#c9b3f2',sky1:'#bfc8ee',sky2:'#f8d6c6'};

/* ---------- helpers ---------- */
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const easeOutBack=t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2);};
const easeOut=t=>1-Math.pow(1-t,3);
function hex2rgb(h){h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function shade(h,amt){const c=hex2rgb(h);const t=amt<0?0:255,p=Math.abs(amt);return'rgb('+c.map(v=>Math.round(v+(t-v)*p)).join(',')+')';}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const store={get(k,d){try{const v=localStorage.getItem('mwam.'+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},
 set(k,v){if(DEBUG&&k!=='muted')return;try{localStorage.setItem('mwam.'+k,JSON.stringify(v));}catch(e){}}};

/* ---------- sound (synthesised, soft) ---------- */
const Snd={ctx:null,out:null,muted:!!store.get('muted',false),last:{},
 unlock(){
  if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   try{this.ctx=new AC();this.out=this.ctx.createGain();this.out.gain.value=this.muted?0:0.45;
    const comp=this.ctx.createDynamicsCompressor();comp.threshold.value=-18;this.out.connect(comp);comp.connect(this.ctx.destination);
    const b=this.ctx.createBuffer(1,1,22050),s=this.ctx.createBufferSource();s.buffer=b;s.connect(this.ctx.destination);s.start(0);
   }catch(e){this.ctx=null;return;}}
  if(this.ctx.state==='suspended')this.ctx.resume();
 },
 setMuted(m){this.muted=m;store.set('muted',m);if(this.out)this.out.gain.setTargetAtTime(m?0:0.45,this.ctx.currentTime,0.02);},
 ok(name,gap){const c=this.ctx;if(!c||this.muted)return false;const n=performance.now();if(this.last[name]&&n-this.last[name]<gap)return false;this.last[name]=n;return true;},
 tone(f0,f1,dur,type,vol,delay,filter){const c=this.ctx;if(!c||this.muted||!this.out)return;const t=c.currentTime+(delay||0);const o=c.createOscillator(),g=c.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t+dur*0.85);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.2,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  let n=o;if(filter){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=filter;o.connect(f);n=f;}
  n.connect(g);g.connect(this.out);o.start(t);o.stop(t+dur+0.05);},
 noise(dur,vol,freq,delay){const c=this.ctx;if(!c||this.muted||!this.out)return;const t=c.currentTime+(delay||0);const len=Math.max(1,Math.floor(c.sampleRate*dur));
  const b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;const g=c.createGain();g.gain.value=vol;
  s.connect(f);f.connect(g);g.connect(this.out);s.start(t);},
 bonk(level){if(!this.ok('bonk',35))return;const k=1+Math.min(level||0,6)*0.06;
  this.tone(240,90,0.15,'triangle',0.42);this.noise(0.05,0.22,800);
  this.tone(420*k,880*k,0.08,'sine',0.14,0.04);this.tone(880*k,380*k,0.2,'sine',0.11,0.11);},
 sparkle(){if(!this.ok('sparkle',80))return;[1320,1760,2093,2637,3136].forEach((f,i)=>this.tone(f,f*1.01,0.22,'sine',0.09,i*0.055));},
 wah(){if(!this.ok('wah',150))return;this.tone(392,370,0.26,'sawtooth',0.09,0,900);this.tone(330,247,0.42,'sawtooth',0.09,0.24,800);},
 pop(){if(!this.ok('pop',60))return;this.tone(380,720,0.07,'sine',0.05);},
 whiff(){if(!this.ok('whiff',60))return;this.noise(0.08,0.12,500);},
 combo(n){if(!this.ok('combo',100))return;const f=523*Math.pow(1.122,Math.min(n,8));this.tone(f,f,0.14,'triangle',0.1);this.tone(f*1.5,f*1.5,0.18,'triangle',0.08,0.07);},
 fanfare(){if(!this.ok('fan',300))return;[523,659,784,1047].forEach((f,i)=>this.tone(f,f,0.3,'triangle',0.13,i*0.11));},
 star(i){this.tone(880*Math.pow(1.26,i),880*Math.pow(1.26,i),0.3,'sine',0.12);this.tone(1760*Math.pow(1.26,i),1760*Math.pow(1.26,i),0.25,'sine',0.05,0.03);},
 click(){if(!this.ok('click',60))return;this.tone(660,990,0.08,'sine',0.12);},
 cheer(){if(!this.ok('cheer',400))return;[523,659,784,1047,1319].forEach((f,i)=>this.tone(f,f,0.28,'triangle',0.12,i*0.075));
  this.tone(520,900,0.35,'sine',0.07,0.05);this.tone(650,1100,0.35,'sine',0.06,0.12);this.noise(0.25,0.08,2600,0.02);},
 fever(){if(!this.ok('fever',500))return;this.tone(180,720,0.45,'sawtooth',0.07,0,900);[392,523,659,784].forEach((f,i)=>this.tone(f,f,0.4,'triangle',0.1,0.1+i*0.07));this.sparkle();},
 feverEnd(){if(!this.ok('feverEnd',500))return;this.tone(700,380,0.4,'sine',0.09);},
 clear(){if(!this.ok('clear',400))return;[784,988,1175].forEach((f,i)=>this.tone(f,f,0.22,'sine',0.1,i*0.07));},
 boop(){if(!this.ok('boop',70))return;this.tone(360,220,0.12,'sine',0.13);this.tone(280,190,0.1,'triangle',0.07,0.02);}
};

/* ---------- state ---------- */
const S={state:'title',t:0,wave:1,score:0,waveScore:0,hits:0,good:0,combo:0,mult:1,lastHit:-9,comboShow:0,
 cfg:null,holes:[],critters:[],lastHole:-1,parts:[],floaters:[],mallets:[],spawnT:0,waveT:0,intro:0,goldDone:false,
 rng:Math.random,endInfo:null,hold:null,shake:0,high:store.get('high',0),bestWave:store.get('bestWave',1),newHigh:false,
 titleCritters:[],buttons:[],props:[],critterSeq:0,
 waveBest:store.get('waveBest',{}),top5:store.get('top5',[]),runId:0,bestAtStart:0,beat:false,hiCelebrated:false,clearAt:-1,
 fever:0,feverStart:0,feverReady:true,missT:-9,banner:null,tg:{silver:0,gold:0},tierT:-9};
const TIERS=[[3,2],[5,3],[8,4],[12,5],[16,6],[20,7],[25,8]];
const FEVER_AT=18,FEVER_DUR=6,COMBO_WIN=1.6;
const tierOf=c=>{let m=1;for(const t of TIERS)if(c>=t[0])m=t[1];return m;};
const isFever=()=>S.fever>S.t;
const DEBUG=Q.has('wave');
// per-wave targets: silver (2 stars) and gold (3 stars); gentler on early waves. 1 star is always given.
function waveTargets(n){const cfg=waveConfig(n);const pops=Math.max(6,(cfg.dur-2.2)/cfg.gap);const f=Math.min(1,0.55+0.05*n);const base=pops*10*f;
 return{silver:Math.round(base*0.8/10)*10,gold:Math.round(base*1.5/10)*10};}
function rate(score,n){const t=waveTargets(n);return score>=t.gold?3:score>=t.silver?2:1;}
const PROP_KINDS=['balloon','bucket','pie','lantern'];
const PROP_PENALTY=2, PROP_COOL=0.6, GHOST_TIME=3;  // props -2s, ghost -3s (once per mole) plus its point penalty
function waveQuota(n){
 // Kid-friendly bands: waves 1-3 are easy, later waves get steadily tougher.
 const cfg=waveConfig(n);
 let q=n<=3?5:n<=6?8:n<=9?10:n<=14?12:n<=19?14:n<=24?16:n<=34?20:n<=44?24:n<=59?28:32;
 if(cfg.dur<12)q=Math.min(q,2);
 return q;
}
function timeLeft(){return S.cfg?Math.max(0,S.cfg.dur-S.waveT):0;}
function timeNum(){return Math.max(0,Math.ceil(timeLeft()-1e-6));}
function subtractTime(sec){
 S.waveT=Math.min((S.cfg?S.cfg.dur:20)+0.05,S.waveT+sec);
 const b=L.ring||L.timer;floatText(b.x,b.y-(b.r||b.h||16)*1.35,'-'+sec,C.coral);
}
function propCount(n){n=Math.max(1,Math.floor(n));return n<4?0:n<10?1:n<25?2:n<45?3:4;}
function propStrip(){if(S.state!=='play'||!S.cfg||propCount(S.cfg.n)<=0)return 0;return L.compact?clamp(L.m*0.08,24,36):clamp(L.m*0.12,48,88);}

const DUR_OVERRIDE=Q.has('dur')?Math.max(2,parseFloat(Q.get('dur'))||20):0;

/* ---------- original wave generator ---------- */
function waveConfig(n){
 n=Math.max(1,Math.floor(n));
 const p=Math.min(1,(n-1)/49), e=Math.max(0,n-50);
 const holes=n<3?3:n<6?4:n<9?5:n<13?6:n<17?7:n<22?8:n<35?9:n<45?10:12;
 const party=n%10===0;               // every 10th wave: golden party wave
 const types=['mole'];if(n>=2)types.push('bunny');if(n>=3)types.push('duck');if(n>=5)types.push('monkey');
 return{n,holes,party,types,
  up:Math.max(0.45,lerp(1.1,0.62,Math.pow(p,0.85))-Math.min(0.1,e*0.004)),
  gap:Math.max(0.2,lerp(0.58,0.23,Math.pow(p,0.7))-Math.min(0.03,e*0.003)),
  maxUp:Math.min(holes-1,6,Math.round(lerp(2,5,Math.pow(p,0.75)))+(e>=20?1:0)),
  trick:n<4?0:Math.min(0.3,lerp(0.07,0.22,p)+Math.min(0.06,e*0.003)),
  gold:party?0.2:0.06,
  dur:DUR_OVERRIDE||(n>50?30:20+Math.min(10,Math.floor((n-1)/5)))};
}

/* ---------- layout ---------- */
let W=0,H=0,DPR=1,SA={t:0,r:0,b:0,l:0},L={};
const bg=document.createElement('canvas'),bgx=bg.getContext('2d');
function readSafe(){const cs=getComputedStyle(document.documentElement);const g=k=>parseFloat(cs.getPropertyValue(k))||0;SA={t:g('--sat'),r:g('--sar'),b:g('--sab'),l:g('--sal')};}
function layout(){
 W=Math.max(200,window.innerWidth);H=Math.max(200,window.innerHeight);DPR=Math.min(window.devicePixelRatio||1,2.5);
 readSafe();
 cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px';
 const m=Math.min(W,H);
 const compact=W>H&&m<460;
 const aw=clamp(m*(compact?0.125:0.15),compact?46:52,128)+SA.t;            // awning bottom
 const sc=clamp(m*0.035,10,26);                 // scallop depth
 const pad=clamp(m*0.03,8,24);
 const fx=SA.l+pad, fr=W-SA.r-pad;
 const fy=aw+sc+clamp(m*(compact?0.03:0.05),12,46);            // board top (below back wall)
 const fb=H-SA.b-pad;
 const ft=clamp(m*0.03,compact?8:9,22);                   // frame thickness
 const statusH=compact?clamp(m*0.12,44,50):clamp(m*0.13,58,84);
 L={m,aw,sc,pad,frame:{x:fx,y:fy,w:fr-fx,h:fb-fy},ft,statusH,compact,
    grass:{x:fx+ft,y:fy+ft,w:fr-fx-2*ft,h:fb-fy-2*ft-statusH-ft*0.5},
    hud:{y:SA.t+(aw-SA.t)*0.5,h:clamp((aw-SA.t)*0.62,34,70)}};
 const sy=L.grass.y+L.grass.h+ft*0.3,rrng=statusH*0.46,qh=statusH*0.84,qw=Math.min(L.grass.w*0.34,statusH*2.55);
 L.ring={x:L.grass.x+rrng+4,y:sy+statusH*0.5,r:rrng};
 L.quotaBox={x:L.grass.x+L.grass.w-qw*0.5-2,y:sy+statusH*0.5,w:qw,h:qh};
 L.bar={x:L.ring.x+rrng+10,y:sy+statusH*0.28,w:Math.max(40,L.quotaBox.x-qw*0.5-12-(L.ring.x+rrng+10)),h:statusH*0.46};
 L.timer=L.ring;

 layoutHoles(S.state==='title'?4:(S.cfg?S.cfg.holes:5));
 bg.width=cv.width;bg.height=cv.height;drawBackground();
}
function titleLand(){return W>=H*1.25;}
function boardH(){return clamp(L.m*0.15,50,90);}
function titleReserve(){const br=clamp(L.m*0.12,44,96);return br*2.15+(S.top5.length&&!titleLand()?boardH()*1.2:0);}
function layoutHoles(n){
 let g=L.grass;const title=S.state==='title';if(title){const br=clamp(L.m*0.12,44,96);const top=clamp(L.m*0.17,56,130)*0.3;g={x:g.x,y:g.y+top,w:g.w,h:Math.max(g.h*0.4,g.h-titleReserve()-top)};}
 else if(propStrip()>0){const st=propStrip();g={x:g.x,y:g.y,w:g.w,h:Math.max(g.h*0.62,g.h-st)};}
 let best=null;
 for(let c=(title&&n>=4?2:1);c<=n;c++){const r=Math.ceil(n/c);if(r*c-n>=c)continue;
  const cw=g.w/c,ch=g.h/r;const rad=title?Math.min(cw*0.34,ch*0.4,Math.min(W,H)*0.13):Math.min(cw*0.4,ch*0.33,Math.min(g.w,g.h)*0.2);
  if(!best||rad>best.rad+0.5)best={c,r,cw,ch,rad};}
 const holes=[];
 for(let i=0;i<n;i++){const row=Math.floor(i/best.c),col=i%best.c;const cnt=Math.min(best.c,n-row*best.c);
  const off=(best.c-cnt)*best.cw/2;
  holes.push({x:g.x+off+best.cw*(col+0.5),y:g.y+best.ch*row+best.ch*(title?0.8:0.7),r:best.rad,row,busy:null});}
 // keep occupancy if same count
 if(S.holes.length===n)holes.forEach((h,i)=>h.busy=S.holes[i].busy);
 S.holes=holes;
 if(!title)layoutProps();
}

/* ---------- avoid-props (carnival stall decorations; never in holes) ---------- */
function moleBox(h){const r=h.r,hx=Math.max(1.05*r,26)+4;return{l:h.x-hx,rgt:h.x+hx,t:h.y-2.05*r-Math.max(0.3*r,10)-4,b:h.y+0.6*r+4};}
function circleHitsBox(x,y,pr,b){const cx=clamp(x,b.l,b.rgt),cy=clamp(y,b.t,b.b);return Math.hypot(x-cx,y-cy)<pr+2;}
function layoutProps(){
 if(S.state!=='play'||!S.cfg){S.props=[];return;}
 const want=propCount(S.cfg.n),g=L.grass;if(want<=0){S.props=[];return;}
 const boxes=S.holes.map(moleBox),holes=S.holes;
 let chosen=[],prUsed=18;
 const hr=holes[0]?holes[0].r:L.m*0.08;
 const sizes=L.compact
  ?[clamp(hr*0.55,16,24),14,12]
  :[clamp(hr*0.8,26,64),clamp(hr*0.6,22,48),clamp(hr*0.45,18,32),16];
 for(const pr of sizes){prUsed=pr;
  const cands=[],inset=pr+2,okBound=p=>p.x-pr>=g.x+1&&p.x+pr<=g.x+g.w-1&&p.y-pr>=g.y+1&&p.y+pr<=g.y+g.h-1;
  // midpoints between neighbouring holes (the corridors a grid can miss)
  for(let i=0;i<holes.length;i++)for(let j=i+1;j<holes.length;j++){
   const a=holes[i],b=holes[j],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
   if(dx<1||dx>Math.max(a.r,b.r)*4.2)continue;
   if(dy<1||dy>Math.max(a.r,b.r)*3.2){ // same row (or nearly): mid + a high/low offset
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    cands.push({x:mx,y:my},{x:mx,y:my-a.r*0.9},{x:mx,y:my+a.r*0.85});
   }else if(dx>a.r*0.4){ // diagonal / between rows in a column-gap
    cands.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
   }
  }
  const yBot=g.y+g.h-inset;
  for(let i=0;i<18;i++)cands.push({x:g.x+inset+(g.w-2*inset)*(i+0.5)/18,y:yBot});
  for(let i=0;i<12;i++)cands.push({x:g.x+inset+(g.w-2*inset)*(i+0.5)/12,y:yBot-pr*1.1});
  for(let i=1;i<=7;i++){const y=g.y+(g.h*i)/8;cands.push({x:g.x+inset,y},{x:g.x+g.w-inset,y});}
  for(let r=0;r<10;r++)for(let c=0;c<20;c++)cands.push({x:g.x+inset+(g.w-2*inset)*(c+0.5)/20,y:g.y+inset+(g.h-2*inset)*(r+0.5)/10});
  const ok=cands.filter(p=>okBound(p)&&!boxes.some(b=>circleHitsBox(p.x,p.y,pr,b)));
  chosen=[];
  for(let n=0;n<want;n++){let best=null,bd=-1;
   for(const p of ok){if(chosen.some(u=>Math.hypot(u.x-p.x,u.y-p.y)<pr*2.3))continue;
    const dH=Math.min(...holes.map(h=>Math.hypot(h.x-p.x,h.y-p.y)-h.r));
    const dP=chosen.length?Math.min(...chosen.map(u=>Math.hypot(u.x-p.x,u.y-p.y))):1e9;
    const d=Math.min(dH,dP);if(d>bd){bd=d;best=p;}}
   if(!best)break;chosen.push(best);}
  if(chosen.length>=want)break;}
 S.props=chosen.map((p,i)=>({id:i,kind:PROP_KINDS[i%PROP_KINDS.length],x:p.x,y:p.y,r:prUsed,phase:i*1.7,cool:-9,wob:-9}));
}
function drawProp(c,pr,t){
 const u=pr.r,wob=pr.wob>=0?Math.exp(-(t-pr.wob)*5)*Math.sin((t-pr.wob)*22)*0.28:0;
 const bob=Math.sin(t*2.1+pr.phase)*u*(pr.kind==='balloon'||pr.kind==='lantern'?0.12:0.05);
 const sway=Math.sin(t*1.6+pr.phase)*0.08+(pr.kind==='balloon'||pr.kind==='lantern'?wob:wob*0.5);
 c.save();c.translate(pr.x,pr.y+bob);c.rotate(sway);
 if(pr.kind==='balloon'){
  c.strokeStyle=C.tealD;c.lineWidth=Math.max(1.2,u*0.07);c.beginPath();c.moveTo(0,u*0.85);c.quadraticCurveTo(-u*0.2,u*1.2,u*0.05,u*1.45);c.stroke();
  c.beginPath();c.ellipse(0,-u*0.05,u*0.88,u*0.95,0,0,TAU);clayFill(c,C.coral,0,-u*0.2,u);
  c.beginPath();c.moveTo(-u*0.14,u*0.85);c.lineTo(0,u*0.62);c.lineTo(u*0.14,u*0.85);c.closePath();c.fillStyle=C.coralD;c.fill();
  c.beginPath();c.ellipse(-u*0.28,-u*0.3,u*0.2,u*0.32,-0.4,0,TAU);c.fillStyle='rgba(255,255,255,0.4)';c.fill();
 }else if(pr.kind==='bucket'){
  c.beginPath();c.moveTo(-u*0.62,u*0.72);c.lineTo(-u*0.48,-u*0.15);c.lineTo(u*0.48,-u*0.15);c.lineTo(u*0.62,u*0.72);c.closePath();clayFill(c,C.sun,0,u*0.2,u);
  c.beginPath();c.ellipse(0,-u*0.15,u*0.48,u*0.16,0,0,TAU);clayFill(c,C.sunD,0,-u*0.15,u*0.5);
  c.beginPath();c.ellipse(0,-u*0.18,u*0.36,u*0.11,0,0,TAU);c.fillStyle='#7ec8e8';c.fill();
  c.strokeStyle=C.teal;c.lineWidth=Math.max(1.5,u*0.1);c.beginPath();c.arc(0,-u*0.55,u*0.42,Math.PI*1.05,Math.PI*1.95);c.stroke();
 }else if(pr.kind==='pie'){
  c.beginPath();c.ellipse(0,u*0.18,u*0.85,u*0.42,0,0,TAU);clayFill(c,'#e7c088',0,u*0.18,u*0.85);
  c.beginPath();c.ellipse(0,u*0.08,u*0.7,u*0.32,0,0,TAU);clayFill(c,C.coral,0,u*0.02,u*0.7);
  c.beginPath();c.ellipse(0,u*0.0,u*0.22,u*0.14,0,0,TAU);clayFill(c,C.cream,0,0,u*0.22);
  for(let k=0;k<6;k++){const a=k*TAU/6;c.beginPath();c.arc(Math.cos(a)*u*0.45,u*0.08+Math.sin(a)*u*0.2,u*0.07,0,TAU);c.fillStyle=['#fff6c2',C.sun,'#f59ab0'][k%3];c.fill();}
 }else{ // lantern, no face
  const g=c.createRadialGradient(0,0,u*0.1,0,0,u*1.4);g.addColorStop(0,'rgba(255,220,120,0.35)');g.addColorStop(1,'rgba(255,220,120,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,u*1.4,0,TAU);c.fill();
  c.beginPath();c.ellipse(0,0,u*0.62,u*0.8,0,0,TAU);clayFill(c,'#ffb24a',0,-u*0.15,u);
  c.fillStyle=C.sunD;rr(c,-u*0.28,-u*0.88,u*0.56,u*0.2,u*0.08);c.fill();rr(c,-u*0.22,u*0.7,u*0.44,u*0.16,u*0.06);c.fill();
  c.strokeStyle='rgba(180,80,20,0.35)';c.lineWidth=u*0.06;for(const yy of[-0.25,0.15]){c.beginPath();c.ellipse(0,yy*u,u*0.58,u*0.14,0,0,TAU);c.stroke();}
  c.strokeStyle=C.sunD;c.lineWidth=Math.max(1.2,u*0.07);c.beginPath();c.moveTo(0,-u*0.88);c.quadraticCurveTo(u*0.2,-u*1.2,0,-u*1.35);c.stroke();
 }
 c.restore();
}
function hitProp(x,y){let best=null,bd=1e9;for(const pr of S.props){const d=Math.hypot(x-pr.x,y-pr.y);if(d<=pr.r*1.15&&d<bd){bd=d;best=pr;}}return best;}
function bumpProp(pr){
 if(S.t-pr.cool<PROP_COOL)return false;           // mash guard: no extra penalty, no miss, no sound
 pr.cool=S.t;pr.wob=S.t;
 subtractTime(PROP_PENALTY);
 Snd.boop();
 return true;
}

/* ---------- drawing primitives ---------- */
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function clayFill(c,base,cx,cy,rad){const g=c.createRadialGradient(cx-rad*0.35,cy-rad*0.45,rad*0.05,cx,cy,rad*1.25);
 g.addColorStop(0,shade(base,0.32));g.addColorStop(0.55,base);g.addColorStop(1,shade(base,-0.22));c.fillStyle=g;c.fill();}
function vFill(c,base,y0,y1){const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,shade(base,0.18));g.addColorStop(0.6,base);g.addColorStop(1,shade(base,-0.18));c.fillStyle=g;c.fill();}
function starPath(c,x,y,R,r,pts){c.beginPath();for(let i=0;i<pts*2;i++){const a=-Math.PI/2+i*Math.PI/pts,rad=i%2?r:R;c.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);}c.closePath();}
function softStar(c,x,y,R,fill){c.save();c.lineJoin='round';starPath(c,x,y,R,R*0.5,5);c.lineWidth=R*0.28;c.strokeStyle=fill;c.stroke();clayFill(c,fill,x,y,R);c.restore();}
function clayText(c,str,x,y,size,fill,outline){
 c.save();c.font='900 '+size+'px '+FONT;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 if(outline){c.lineWidth=size*0.22;c.strokeStyle=outline;c.strokeText(str,x,y+size*0.05);}
 c.fillStyle=shade(fill,-0.3);c.fillText(str,x,y+size*0.06);
 const g=c.createLinearGradient(0,y-size*0.5,0,y+size*0.5);g.addColorStop(0,shade(fill,0.25));g.addColorStop(0.5,fill);g.addColorStop(1,shade(fill,-0.1));
 c.fillStyle=g;c.fillText(str,x,y);c.restore();}

/* ---------- static background ---------- */
function noisePattern(c){const n=document.createElement('canvas');n.width=n.height=96;const x=n.getContext('2d');const r=mulberry32(7);
 for(let i=0;i<900;i++){x.fillStyle=r()<0.5?'rgba(255,255,255,0.10)':'rgba(0,0,0,0.07)';x.fillRect(r()*96,r()*96,1.3,1.3);}return c.createPattern(n,'repeat');}
function drawBackground(){
 const c=bgx;c.setTransform(DPR,0,0,DPR,0,0);c.clearRect(0,0,W,H);const r=mulberry32(42);const m=L.m;
 // sky
 let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,C.sky1);g.addColorStop(0.55,C.sky2);g.addColorStop(1,'#f4e3c8');c.fillStyle=g;c.fillRect(0,0,W,H);
 // clay clouds
 for(let i=0;i<6;i++){const cx=r()*W,cy=L.aw+r()*(H*0.35),s=m*(0.05+r()*0.05);
  for(let k=0;k<4;k++){c.beginPath();c.arc(cx+(k-1.5)*s*0.9,cy-(k%2)*s*0.4,s*(0.7+(k%2)*0.3),0,TAU);clayFill(c,'#fff6ec',cx,cy,s*2);}}
 // lawn behind stall
 c.beginPath();c.rect(0,L.frame.y+L.frame.h*0.2,W,H);vFill(c,C.grassD,L.frame.y,H);
 // posts
 const f=L.frame,pw=clamp(m*0.035,10,28);
 for(const px of[f.x+pw*0.2,f.x+f.w-pw*1.2]){rr(c,px,L.aw-4,pw,f.y-L.aw+10,pw*0.3);
  const pg=c.createLinearGradient(px,0,px+pw,0);pg.addColorStop(0,shade(C.teal,0.2));pg.addColorStop(1,C.tealD);c.fillStyle=pg;c.fill();}
 // back wall (teal planks + sunshine rail)
 const wy=L.aw+L.sc*0.6,wh=f.y-wy+L.ft;
 rr(c,f.x+pw*0.9,wy,f.w-pw*1.8,wh,6);vFill(c,C.teal,wy,wy+wh);
 c.strokeStyle='rgba(0,0,0,0.12)';c.lineWidth=2;const pl=clamp(m*0.07,26,60);
 for(let x=f.x+pw*0.9+pl;x<f.x+f.w-pw;x+=pl){c.beginPath();c.moveTo(x,wy+3);c.lineTo(x,wy+wh-3);c.stroke();}
 const ry=wy+wh*0.55,rh=Math.max(8,wh*0.26);rr(c,f.x+pw*0.5,ry,f.w-pw,rh,rh/2);vFill(c,C.sun,ry,ry+rh);
 // board frame
 rr(c,f.x,f.y,f.w,f.h,L.ft*1.4);vFill(c,C.teal,f.y,f.y+f.h);
 rr(c,f.x+L.ft*0.35,f.y+L.ft*0.35,f.w-L.ft*0.7,f.h-L.ft*0.7,L.ft*1.2);c.strokeStyle=C.sun;c.lineWidth=Math.max(3,L.ft*0.28);c.stroke();
 // grass
 const gr=L.grass;rr(c,gr.x,gr.y,gr.w,gr.h,L.ft);
 g=c.createLinearGradient(0,gr.y,0,gr.y+gr.h);g.addColorStop(0,C.grassL);g.addColorStop(1,C.grass);c.fillStyle=g;c.fill();
 c.save();rr(c,gr.x,gr.y,gr.w,gr.h,L.ft);c.clip();
 for(let i=0;i<gr.w*gr.h/90;i++){c.fillStyle=r()<0.5?'rgba(255,255,255,0.13)':'rgba(40,90,20,0.13)';c.beginPath();c.arc(gr.x+r()*gr.w,gr.y+r()*gr.h,0.8+r()*1.6,0,TAU);c.fill();}
 // tufts & flowers
 for(let i=0;i<Math.floor(gr.w*gr.h/9000)+6;i++){const x=gr.x+r()*gr.w,y=gr.y+r()*gr.h,s=m*0.012;
  if(r()<0.55){c.fillStyle=C.grassD;for(let k=-1;k<=1;k++){c.beginPath();c.ellipse(x+k*s*0.7,y,s*0.35,s*1.2,k*0.4,0,TAU);c.fill();}}
  else{const col=['#ffffff','#fff3a6','#ffc4d2'][Math.floor(r()*3)];for(let k=0;k<5;k++){c.beginPath();c.arc(x+Math.cos(k*TAU/5)*s*0.7,y+Math.sin(k*TAU/5)*s*0.7,s*0.55,0,TAU);c.fillStyle=col;c.fill();}
   c.beginPath();c.arc(x,y,s*0.45,0,TAU);c.fillStyle=C.sun;c.fill();}}
 c.restore();
 // holes
 for(const h of S.holes)drawHoleBack(c,h);
 // timer track
 const sy=L.grass.y+L.grass.h+L.ft*0.15;
 if(L.statusH){rr(c,L.grass.x,sy,L.grass.w,L.statusH+L.ft*0.2,L.statusH*0.22);c.fillStyle=C.tealD;c.fill();}
 if(L.bar){rr(c,L.bar.x,L.bar.y,L.bar.w,L.bar.h,L.bar.h/2);c.fillStyle=shade(C.teal,-0.18);c.fill();}

 // awning
 drawAwning(c);
 // clay texture
 c.save();c.globalAlpha=1;c.fillStyle=noisePattern(c);c.fillRect(0,0,W,H);c.restore();
}
function drawHoleBack(c,h){const rx=h.r,ry=h.r*0.42;
 c.beginPath();c.ellipse(h.x,h.y+ry*0.25,rx*1.18,ry*1.35,0,0,TAU);c.fillStyle='rgba(60,90,30,0.25)';c.fill();
 c.beginPath();c.ellipse(h.x,h.y,rx*1.12,ry*1.3,0,0,TAU);clayFill(c,C.dirt,h.x,h.y,rx);
 c.beginPath();c.ellipse(h.x,h.y+ry*0.08,rx*0.92,ry*0.95,0,0,TAU);
 const g=c.createRadialGradient(h.x,h.y+ry*0.5,1,h.x,h.y,rx);g.addColorStop(0,'#1f140f');g.addColorStop(1,'#4a3326');c.fillStyle=g;c.fill();}
function drawHoleLip(c,h){const rx=h.r,ry=h.r*0.42;
 c.save();c.beginPath();c.ellipse(h.x,h.y,rx*1.12,ry*1.3,0,0,Math.PI);c.ellipse(h.x,h.y+ry*0.08,rx*0.92,ry*0.95,0,Math.PI,0,true);c.closePath();
 clayFill(c,C.dirt,h.x,h.y+ry,rx);c.restore();}
function drawAwning(c){
 const aw=L.aw,sc=L.sc;const n=Math.max(8,Math.round(W/clamp(L.m*0.11,40,90)/2)*2);const sw=W/n;
 for(let i=0;i<n;i++){const x=i*sw;c.beginPath();c.moveTo(x,0);c.lineTo(x+sw,0);c.lineTo(x+sw,aw);c.arc(x+sw/2,aw,sw/2,0,Math.PI);c.closePath();
  const base=i%2?C.cream:C.coral;const g=c.createLinearGradient(x,0,x+sw,0);g.addColorStop(0,shade(base,0.15));g.addColorStop(0.5,base);g.addColorStop(1,shade(base,-0.12));c.fillStyle=g;c.fill();}
 const sh=c.createLinearGradient(0,aw-sc,0,aw+sw/2);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(90,30,20,0.18)');c.fillStyle=sh;c.fillRect(0,aw-sc,W,sc+sw/2);
 c.fillStyle=C.coralD;c.fillRect(0,0,W,Math.max(3,SA.t*0.15));
}
function drawBulbs(t){const aw=L.aw;const n=Math.max(8,Math.round(W/clamp(L.m*0.11,40,90)/2)*2);const sw=W/n,br=clamp(sw*0.13,4,9);
 for(let i=0;i<n;i++){const x=i*sw+sw/2,y=aw+sw/2-br*0.2;const on=(Math.floor(t*2.5)+i)%3!==0;
  if(on){const g=ctx.createRadialGradient(x,y,0,x,y,br*3);g.addColorStop(0,'rgba(255,240,170,0.55)');g.addColorStop(1,'rgba(255,240,170,0)');ctx.fillStyle=g;ctx.fillRect(x-br*3,y-br*3,br*6,br*6);}
  ctx.beginPath();ctx.arc(x,y,br,0,TAU);clayFill(ctx,on?'#fff2a8':'#e8cf86',x,y,br);}}

/* ---------- critters ---------- */
function eyes(c,ex,ey,s,happy){c.save();
 if(happy){c.strokeStyle=C.ink;c.lineWidth=s*0.55;c.lineCap='round';for(const sx of[-1,1]){c.beginPath();c.arc(sx*ex,ey+s*0.5,s*1.05,Math.PI*1.15,Math.PI*1.85);c.stroke();}}
 else for(const sx of[-1,1]){c.beginPath();c.arc(sx*ex,ey,s,0,TAU);c.fillStyle=C.ink;c.fill();c.beginPath();c.arc(sx*ex-s*0.32,ey-s*0.35,s*0.38,0,TAU);c.fillStyle='#fff';c.fill();}
 c.restore();}
function cheeks(c,x,y,s){c.fillStyle='rgba(245,120,140,0.55)';for(const sx of[-1,1]){c.beginPath();c.ellipse(sx*x,y,s,s*0.7,0,0,TAU);c.fill();}}
function smile(c,y,w,h,tongue){c.save();c.beginPath();c.moveTo(-w,y);c.quadraticCurveTo(0,y+h*2,w,y);c.quadraticCurveTo(0,y+h*0.5,-w,y);c.closePath();
 c.fillStyle='#7a2e2a';c.fill();c.clip();c.beginPath();c.ellipse(0,y+h*1.05,w*0.55,h*0.5,0,0,TAU);c.fillStyle='#f27c8c';c.fill();c.restore();
 if(tongue){c.beginPath();c.ellipse(0,y+h*1.1,w*0.42,h*0.85,0,0,Math.PI);c.fillStyle='#f27c8c';c.fill();}}
function oMouth(c,y,s){c.beginPath();c.ellipse(0,y,s*0.7,s,0,0,TAU);c.fillStyle='#7a2e2a';c.fill();}
function bean(c,w,top,bot){const hh=bot-top;c.beginPath();c.moveTo(-w*1.04,bot);c.bezierCurveTo(-w*1.1,top+hh*0.38,-w*0.98,top,0,top);c.bezierCurveTo(w*0.98,top,w*1.1,top+hh*0.38,w*1.04,bot);c.closePath();}
const BODY={mole:'#8a5a3c',gold:'#f2b92e',bunny:'#f7efe4',duck:'#ffd23f',monkey:'#8b5a34',ghost:'#f4effd'};
function drawCritter(c,type,u,happy,t){
 // origin = hole centre; body rises upward (negative y)
 const col=BODY[type];
 if(type==='ghost'){
  const g=c.createRadialGradient(0,-1.1*u,u*0.3,0,-1.1*u,u*1.5);g.addColorStop(0,'rgba(190,150,255,0.45)');g.addColorStop(1,'rgba(190,150,255,0)');c.fillStyle=g;c.beginPath();c.arc(0,-1.1*u,u*1.5,0,TAU);c.fill();
  c.beginPath();c.moveTo(-0.76*u,0.5*u);c.lineTo(-0.76*u,-1.15*u);c.ellipse(0,-1.15*u,0.76*u,0.78*u,0,Math.PI,0);c.lineTo(0.76*u,0.5*u);c.closePath();
  clayFill(c,col,0,-1.2*u,u);c.strokeStyle='rgba(150,110,220,0.35)';c.lineWidth=u*0.04;c.stroke();
  eyes(c,0.25*u,-1.22*u,0.09*u,false);cheeks(c,0.43*u,-1.0*u,0.11*u);smile(c,-0.98*u,0.2*u,0.1*u,true);
  c.strokeStyle=C.purple;c.lineWidth=u*0.045;c.lineCap='round';
  for(const sx of[-1,1])for(const k of[0,1]){c.beginPath();c.moveTo(sx*0.5*u,(-1.08+k*0.1)*u);c.lineTo(sx*0.72*u,(-1.13+k*0.16)*u);c.stroke();}
  // purple swirl mark
  c.beginPath();for(let a=0;a<TAU*1.6;a+=0.2){const rr2=u*0.02+a*u*0.022;c.lineTo(Math.cos(a)*rr2,-1.62*u+Math.sin(a)*rr2);}c.lineWidth=u*0.06;c.stroke();
  return;}
 if(type==='bunny'){for(const sx of[-1,1]){c.save();c.translate(sx*0.3*u,-1.62*u);c.rotate(sx*(0.18+Math.sin(t*5)*0.04));
  c.beginPath();c.ellipse(0,-0.5*u,0.2*u,0.6*u,0,0,TAU);clayFill(c,col,0,-0.5*u,0.6*u);c.beginPath();c.ellipse(0,-0.45*u,0.1*u,0.42*u,0,0,TAU);c.fillStyle='#f7b6c4';c.fill();c.restore();}}
 if(type==='monkey'){for(const sx of[-1,1]){c.beginPath();c.arc(sx*0.72*u,-1.2*u,0.24*u,0,TAU);clayFill(c,col,sx*0.72*u,-1.2*u,0.24*u);c.beginPath();c.arc(sx*0.72*u,-1.2*u,0.13*u,0,TAU);c.fillStyle='#f0c9a0';c.fill();}}
 const w=0.8*u,top=type==='bunny'?-1.72*u:type==='duck'?-1.7*u:-1.86*u;
 bean(c,w,top,0.6*u);clayFill(c,col,0,-1.25*u,u);
 if(type==='gold'){c.save();bean(c,w,top,0.6*u);c.clip();c.globalAlpha=0.5;const sx=((t*0.8)%2-0.5)*2*u;const g=c.createLinearGradient(sx-0.3*u,0,sx+0.3*u,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(0.5,'rgba(255,255,240,0.9)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(-u,-2*u,2*u,2.6*u);c.restore();}
 if(type==='mole'||type==='gold'){
  c.beginPath();c.ellipse(0,-0.97*u,0.32*u,0.24*u,0,0,TAU);clayFill(c,type==='gold'?'#ffe08a':'#c79570',0,-0.97*u,0.3*u);
  c.beginPath();c.ellipse(0,-1.1*u,0.13*u,0.1*u,0,0,TAU);clayFill(c,'#f0788a',0,-1.1*u,0.13*u);
  eyes(c,0.25*u,-1.35*u,0.085*u,happy);cheeks(c,0.46*u,-1.08*u,0.1*u);
  happy?oMouth(c,-0.84*u,0.08*u):smile(c,-0.9*u,0.15*u,0.08*u);
  if(type==='mole'){c.beginPath();c.ellipse(0,-1.7*u,0.56*u,0.38*u,0,Math.PI,0);clayFill(c,C.sun,0,-1.85*u,0.5*u);
   c.beginPath();c.ellipse(0.04*u,-1.69*u,0.72*u,0.11*u,0,0,TAU);clayFill(c,C.sunD,0,-1.69*u,0.7*u);
   c.beginPath();c.ellipse(0,-1.82*u,0.08*u,0.24*u,0,0,TAU);c.fillStyle='rgba(255,255,255,0.35)';c.fill();}
  else{ // crown
   c.beginPath();const cy=-1.78*u;c.moveTo(-0.42*u,cy+0.12*u);c.lineTo(-0.48*u,cy-0.3*u);c.lineTo(-0.22*u,cy-0.1*u);c.lineTo(0,cy-0.4*u);c.lineTo(0.22*u,cy-0.1*u);c.lineTo(0.48*u,cy-0.3*u);c.lineTo(0.42*u,cy+0.12*u);c.closePath();
   c.lineJoin='round';c.lineWidth=u*0.06;c.strokeStyle='#ffe58a';c.stroke();clayFill(c,'#ffcf3a',0,cy,0.5*u);
   c.beginPath();c.arc(0,cy-0.02*u,0.07*u,0,TAU);c.fillStyle=C.coral;c.fill();}
 }else if(type==='bunny'){
  eyes(c,0.24*u,-1.2*u,0.085*u,happy);cheeks(c,0.43*u,-0.98*u,0.1*u);
  c.beginPath();c.moveTo(-0.07*u,-1.04*u);c.lineTo(0.07*u,-1.04*u);c.lineTo(0,-0.96*u);c.closePath();c.fillStyle='#f0788a';c.fill();
  if(happy)oMouth(c,-0.8*u,0.07*u);else{smile(c,-0.92*u,0.13*u,0.07*u);c.fillStyle='#fff';c.fillRect(-0.07*u,-0.9*u,0.065*u,0.09*u);c.fillRect(0.005*u,-0.9*u,0.065*u,0.09*u);}
 }else if(type==='duck'){
  for(const k of[-1,0,1]){c.beginPath();c.ellipse(k*0.1*u,(top/u-0.08)*u,0.07*u,0.16*u,k*0.5,0,TAU);c.fillStyle=C.sunD;c.fill();}
  eyes(c,0.26*u,-1.27*u,0.085*u,happy);cheeks(c,0.46*u,-1.02*u,0.1*u);
  const open=happy?0.06*u:0.02*u;
  c.beginPath();c.ellipse(0,-0.86*u+open,0.25*u,0.09*u+open,0,0,TAU);clayFill(c,'#f08a2c',0,-0.86*u,0.25*u);
  c.beginPath();c.ellipse(0,-0.98*u,0.33*u,0.13*u,0,0,TAU);clayFill(c,'#ff9f3a',0,-0.98*u,0.33*u);
 }else if(type==='monkey'){
  c.fillStyle='#f0c9a0';c.beginPath();c.ellipse(0,-0.92*u,0.48*u,0.36*u,0,0,TAU);c.fill();for(const sx of[-1,1]){c.beginPath();c.arc(sx*0.2*u,-1.3*u,0.24*u,0,TAU);c.fill();}
  c.beginPath();c.ellipse(0,-1.82*u,0.12*u,0.12*u,0,0,TAU);c.fillStyle=shade(col,-0.15);c.fill();
  eyes(c,0.2*u,-1.3*u,0.085*u,happy);cheeks(c,0.42*u,-0.98*u,0.09*u);
  c.fillStyle=C.ink;for(const sx of[-1,1]){c.beginPath();c.arc(sx*0.05*u,-1.06*u,0.025*u,0,TAU);c.fill();}
  happy?oMouth(c,-0.85*u,0.09*u):smile(c,-0.95*u,0.24*u,0.11*u);
 }
}
function drawPaws(c,type,u){if(type==='ghost'||type==='duck')return;const col=type==='mole'?'#e2a08c':BODY[type];
 for(const sx of[-1,1]){c.beginPath();c.ellipse(sx*0.44*u,0.06*u,0.18*u,0.12*u,0,0,TAU);clayFill(c,col,sx*0.44*u,0.06*u,0.18*u);
  c.strokeStyle='rgba(0,0,0,0.25)';c.lineWidth=u*0.02;for(const k of[-1,1]){c.beginPath();c.moveTo(sx*0.44*u+k*0.06*u,0.0);c.lineTo(sx*0.44*u+k*0.06*u,0.1*u);c.stroke();}}}

/* ---------- mallet ---------- */
function drawMallet(c,m){const age=S.t-m.t0;if(age>0.42)return;const u=m.s;
 const a=age<0.08?lerp(0.85,-0.05,easeOut(age/0.08)):age<0.14?-0.05+0.05*((age-0.08)/0.06):0;
 c.save();c.globalAlpha=age>0.3?1-(age-0.3)/0.12:1;
 c.translate(m.x+u*1.9,m.y+u*0.75);c.rotate(a);
 // handle (teal with cream stripes)
 c.save();c.rotate(Math.atan2(-0.75,-1.9));const hl=Math.hypot(1.9,0.75)*u;
 rr(c,0,-u*0.13,hl,u*0.26,u*0.13);clayFill(c,C.teal,hl*0.5,0,hl*0.5);
 c.strokeStyle=C.cream;c.lineWidth=u*0.07;for(let k=0.25;k<1;k+=0.22){c.beginPath();c.moveTo(k*hl,-u*0.12);c.lineTo(k*hl+u*0.12,u*0.12);c.stroke();}
 c.restore();
 // head at tap point
 c.translate(-u*1.9,-u*0.75);c.rotate(-0.38);
 rr(c,-u*0.8,-u*0.52,u*0.8,u*1.04,u*0.32);clayFill(c,'#f59ab0',-u*0.4,0,u*0.7);
 rr(c,-u*0.05,-u*0.5,u*0.75,u*1.0,u*0.3);clayFill(c,C.sun,u*0.3,0,u*0.7);
 c.restore();}

/* ---------- particles ---------- */
function confetti(n,x0,x1,y){const cols=[C.coral,C.sun,C.tealL,'#f59ab0',C.lav,C.green,'#fff'];for(let i=0;i<n&&S.parts.length<460;i++)
 S.parts.push({x:x0+Math.random()*(x1-x0),y,vx:(Math.random()-0.5)*260,vy:-60-Math.random()*220,life:0,max:1.5+Math.random()*0.7,kind:'conf',s:L.m*(0.012+Math.random()*0.012),col:cols[i%cols.length],rot:Math.random()*TAU,vr:(Math.random()-0.5)*14});}
function celebrate(kind){S.banner={kind,t0:S.t};Snd.cheer();confetti(kind==='high'?90:55,W*0.1,W*0.9,L.grass.y);if(kind==='high')for(let i=0;i<4;i++)burst(W*(0.2+i*0.2),L.grass.y+L.grass.h*0.3,'spark',14);}
function burst(x,y,kind,n){for(let i=0;i<n&&S.parts.length<460;i++){const a=Math.random()*TAU,sp=(kind==='spark'?120:90)+Math.random()*220;
 S.parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-(kind==='puff'?40:140),life:0,max:kind==='spark'?1.0:0.7,kind,
  s:L.m*(kind==='puff'?0.03:0.018)*(0.6+Math.random()*0.7),col:kind==='star'?[C.sun,'#fff3a6',C.coral,C.tealL,'#f59ab0'][i%5]:kind==='spark'?['#fff6c2',C.sun,'#ffffff'][i%3]:kind==='puff'?[C.lav,'#e7dcff'][i%2]:'#e7d3b2',rot:Math.random()*TAU});}}
function floatText(x,y,str,col){if(S.floaters.length>30)S.floaters.shift();S.floaters.push({x,y,str,col,t0:S.t});}

/* ---------- game flow ---------- */
function startRun(wave){S.score=0;S.newHigh=false;S.hiCelebrated=false;S.runId=Date.now();startWave(wave);}
function startWave(n){
 S.state='play';S.wave=n;S.cfg=waveConfig(n);S.rng=mulberry32((n*7919)^(Math.random()*1e9|0));
 S.holes=[];layoutHoles(S.cfg.holes);drawBackground();
 S.critters=[];S.waveT=0;S.waveScore=0;S.hits=0;S.good=0;S.combo=0;S.mult=1;S.spawnT=0.5;S.lastHole=-1;S.intro=1.3;S.goldDone=false;S.state='play';
 S.bestAtStart=S.waveBest[n]||0;S.beat=false;S.clearAt=-1;S.tg=waveTargets(n);S.fever=0;S.feverReady=true;S.banner=null;S.missT=-9;S.lastHit=-9;
 S.quota=waveQuota(n);S.quotaMet=false;S.quotaAt=-1;S.quotaPop=-9;S.scoreAtWaveStart=S.score;
 if(n>S.bestWave){S.bestWave=n;store.set('bestWave',n);}
}
function recordRun(){
 if(S.score<=0||!S.runId)return;let a=S.top5.slice();const i=a.findIndex(e=>e.id===S.runId);
 if(i>=0){a[i]={id:a[i].id,s:Math.max(a[i].s,S.score),w:Math.max(a[i].w,S.wave)};}else a.push({id:S.runId,s:S.score,w:S.wave});
 a.sort((x,y)=>y.s-x.s||y.id-x.id);S.top5=a.slice(0,5);store.set('top5',S.top5);}
function endWave(){
 const stars=rate(S.waveScore,S.wave);
 if(S.fever){S.fever=0;}
 let bonus=0;if(S.clearAt>=0)bonus=Math.round(Math.max(0,S.cfg.dur-S.clearAt)*5);
 S.score+=bonus;
 const prev=S.waveBest[S.wave]||0;const rec=prev>0&&S.waveScore>prev;
 if(S.waveScore>prev){S.waveBest[S.wave]=S.waveScore;store.set('waveBest',S.waveBest);}
 if(S.score>S.high){S.high=S.score;store.set('high',S.high);S.newHigh=true;}
 recordRun();
 const next=S.wave+1;if(next>S.bestWave){S.bestWave=next;store.set('bestWave',next);}
 S.endInfo={wave:S.wave,stars,t0:S.t,score:S.score,chimed:0,bonus,rec,waveScore:S.waveScore,passed:true};S.state='waveEnd';Snd.fanfare();if(rec||S.newHigh)confetti(50,W*0.1,W*0.9,H*0.2);
 for(let i=0;i<5;i++)burst(W*(0.2+i*0.15),H*0.3,'star',8);
}
function failWave(){
 if(S.fever)S.fever=0;
 if(S.score>S.high){S.high=S.score;store.set('high',S.high);S.newHigh=true;}
 recordRun();                         // keep high score & best wave; do not advance best wave
 S.endInfo={wave:S.wave,t0:S.t,score:S.score,hits:S.hits,quota:S.quota,passed:false};S.state='tryAgain';
 Snd.tone(392,330,0.28,'triangle',0.1);Snd.tone(330,262,0.4,'triangle',0.08,0.16);
}
function retryWave(){S.score=S.scoreAtWaveStart;S.newHigh=false;startWave(S.wave);}
function goTitle(){if(S.score>S.high){S.high=S.score;store.set('high',S.high);}recordRun();S.fever=0;S.props=[];S.state='title';S.critters=[];S.holes=[];layoutHoles(4);drawBackground();initTitle();}
function initTitle(){S.titleCritters=S.holes.map((h,i)=>({hole:i,type:['mole','bunny','duck','gold'][i%4],phase:i*1.3,hitT:-9}));}

function spawn(forceType,forceHole){
 const free=[];S.holes.forEach((h,i)=>{if(!h.busy)free.push(i);});if(!free.length)return null;
 const cfg=S.cfg,r=S.rng;let type=forceType;
 if(!type){const midway=S.waveT>cfg.dur*0.35&&!S.goldDone;
  if(r()<cfg.trick&&S.waveT>2&&!isFever())type='ghost';else if(r()<cfg.gold||(midway&&r()<0.25))type='gold';else type=cfg.types[Math.floor(r()*cfg.types.length)];}
 if(type==='gold')S.goldDone=true;
 let hi;if(forceHole!=null&&!S.holes[forceHole].busy)hi=forceHole;else{
  // gentle spacing: of 3 random free holes, take the one farthest from moles already up
  const ups=S.critters.filter(k=>!k.hit&&k.phase!=='fall').map(k=>S.holes[k.hole]);let bestD=-1;
  for(let k=0;k<3;k++){const cand=free[Math.floor(r()*free.length)];const hh=S.holes[cand];
   let d=ups.length?Math.min(...ups.map(u=>Math.hypot(u.x-hh.x,u.y-hh.y))):1e9;if(cand===S.lastHole)d-=1e8;if(d>bestD){bestD=d;hi=cand;}}}
 S.lastHole=hi;
 const up=cfg.up*(type==='ghost'?0.85:type==='gold'?1.0:1)*(0.9+r()*0.2)*(isFever()?1.15:1);
 const cr={id:++S.critterSeq,hole:hi,type,t0:S.t,phase:'rise',pt:0,up,h:0,hit:false,hitT:0};S.holes[hi].busy=cr;S.critters.push(cr);
 if(type!=='ghost')S.good++;Snd.pop();return cr;}

function update(dt){
 S.t+=dt;S.shake=Math.max(0,S.shake-dt*3);
 if(S.hold&&S.t-S.hold.t0>=HOLD){const f=S.hold.fn;S.hold=null;f();}
 if(S.hold&&S.state==='title')S.hold=null;
 for(const p of S.parts){p.life+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.kind==='puff'?-30:p.kind==='conf'?260:420)*dt;p.vx*=p.kind==='conf'?0.99:0.98;p.rot+=(p.vr||4)*dt;}
 S.parts=S.parts.filter(p=>p.life<p.max);
 S.floaters=S.floaters.filter(f=>S.t-f.t0<0.9);S.mallets=S.mallets.filter(m=>S.t-m.t0<0.45);
 if(S.state==='play'){
  if(S.intro>0)S.intro-=dt;
  if(!S.holdClock&&S.intro<=0)S.waveT+=dt;const cfg=S.cfg;
  if(S.combo&&S.t-S.lastHit>COMBO_WIN){S.combo=Math.floor(S.combo/2);S.mult=tierOf(S.combo);S.lastHit=S.t;}   // gentle: streak halves, not wipes
  if(S.combo<4)S.feverReady=true;
  if(S.fever&&S.t>=S.fever){S.fever=0;S.combo=Math.floor(S.combo/2);S.mult=tierOf(S.combo);Snd.feverEnd();}
  S.spawnT-=dt;const upCount=S.critters.filter(c=>!c.hit&&c.phase!=='fall').length;
  if(S.spawnT<=0&&S.waveT<cfg.dur-0.6&&S.intro<0.3){if(upCount<eff().maxUp)spawn();S.spawnT=eff().gap*(0.8+S.rng()*0.4);}
  updateCritters(dt);
  if(S.waveT>=cfg.dur&&(S.critters.length===0||S.waveT>cfg.dur+2.5)){if(S.hits>=S.quota)endWave();else failWave();}
 }else if(S.state==='waveEnd'){
  const e=S.endInfo,age=S.t-e.t0;while(e.chimed<e.stars&&age>0.7+e.chimed*0.35){Snd.star(e.chimed);burst(starPos(e.chimed).x,starPos(e.chimed).y,'spark',10);e.chimed++;}
  updateCritters(dt);
 }else if(S.state==='tryAgain'){updateCritters(dt);}
}
const RISE=0.11,FALL=0.11,DROP=0.09;
function eff(){const c=S.cfg,f=isFever();return{maxUp:f?Math.min(S.holes.length-1,c.maxUp+2):c.maxUp,gap:f?c.gap*0.6:c.gap};}
function updateCritters(dt){
 for(const c of S.critters){c.pt+=dt;
  if(c.hit){const k=Math.min(1,c.pt/DROP);c.h=Math.max(0,1-k*k);if(c.pt>=DROP)c.done=true;continue;}
  if(c.phase==='rise'){c.h=easeOutBack(Math.min(1,c.pt/RISE));if(c.pt>=RISE){c.phase='up';c.pt=0;}}
  else if(c.phase==='up'){c.h=1;if(c.pt>=c.up){c.phase='fall';c.pt=0;}}
  else{const k=Math.min(1,c.pt/FALL);c.h=1-k*k;if(c.pt>=FALL)c.done=true;}}
 for(const c of S.critters)if(c.done&&S.holes[c.hole]&&S.holes[c.hole].busy===c)S.holes[c.hole].busy=null;
 S.critters=S.critters.filter(c=>!c.done);}

/* ---------- input ---------- */
function moleHitBox(c,x,y,minH){if(c.h<minH)return false;const h=S.holes[c.hole];if(!h)return false;const r=h.r;
  const hx=Math.max(1.05*r,26),top=h.y-2.0*r*Math.max(c.h,0.35)-Math.max(0.3*r,10);
  return x>=h.x-hx&&x<=h.x+hx&&y>=top&&y<=h.y+0.6*r;}
function hitCritter(x,y){let best=null,bd=1e9;
 for(const c of S.critters){if(c.hit)continue;if(!moleHitBox(c,x,y,0.25))continue;const h=S.holes[c.hole];
  const d=Math.hypot(x-h.x,y-(h.y-h.r*c.h));if(d<bd){bd=d;best=c;}}
 return best;}
function tappedDyingMole(x,y){return S.critters.some(c=>c.hit&&moleHitBox(c,x,y,0.08));}
const POINTS={mole:10,bunny:10,duck:10,monkey:15,gold:50};
function checkRecords(){
 if(!S.beat&&S.bestAtStart>0&&S.waveScore>S.bestAtStart){S.beat=true;celebrate('wave');}
 if(!S.hiCelebrated&&S.high>0&&S.score>S.high){S.hiCelebrated=true;S.newHigh=true;celebrate('high');}
 if(S.clearAt<0&&S.waveScore>=S.tg.silver){S.clearAt=S.waveT;Snd.clear();S.clearPop=S.t;}}
function startFever(){S.fever=S.t+FEVER_DUR;S.feverStart=S.t;S.feverReady=false;Snd.fever();confetti(30,W*0.2,W*0.8,L.grass.y);S.banner={kind:'fever',t0:S.t};}
function malletAt(x,y){S.mallets.push({x,y,t0:S.t,s:clamp(L.m*0.075,26,70)});if(S.mallets.length>8)S.mallets.shift();}
function whack(c){if(!c||c.whacked)return;c.whacked=true;c.hit=true;c.pt=0;c.hitT=S.t;
 const h=S.holes[c.hole];if(h&&h.busy===c)h.busy=null;   // hole frees at once; a new mole in this hole is a new instance
 if(c.type==='ghost'){const loss=Math.min(15,S.score);S.score-=loss;S.waveScore=Math.max(0,S.waveScore-loss);
  S.combo=Math.floor(S.combo/2);S.mult=tierOf(S.combo);S.lastHit=S.t;     // gentle: halve the streak, fever (if on) keeps going
  subtractTime(GHOST_TIME);            // once per mole (whack already no-ops if already claimed)
  Snd.wah();burst(h.x,h.y-h.r,'puff',14);floatText(h.x,h.y-h.r*2,'-'+15,C.purple);return;}
 S.combo++;S.lastHit=S.t;S.hits++;
 if(!S.quotaMet&&S.hits>=S.quota){S.quotaMet=true;S.quotaAt=S.waveT;S.quotaPop=S.t;Snd.clear();burst(L.quotaBox?L.quotaBox.x:W*0.8,L.quotaBox?L.quotaBox.y:H*0.9,'spark',14);}
 const prevMult=S.mult;S.mult=tierOf(S.combo);
 if(S.mult>prevMult){S.comboShow=S.t;Snd.combo(S.mult);}
 if(S.combo>=FEVER_AT&&S.feverReady&&!isFever())startFever();
 const fv=isFever()?2:1;
 const pts=POINTS[c.type]*S.mult*fv;S.score+=pts;S.waveScore+=pts;S.shake=Math.min(1,S.shake+0.35);
 Snd.bonk(S.combo);burst(h.x,h.y-h.r*1.2,'star',8);
 if(c.type==='gold'){Snd.sparkle();burst(h.x,h.y-h.r*1.2,'spark',26);}
 floatText(h.x,h.y-h.r*2.1,'+'+pts,c.type==='gold'?C.sunD:fv>1?'#ff8a1f':C.coral);
 checkRecords();}
function inBtn(b,x,y){return Math.hypot(x-b.x,y-b.y)<=b.r*1.15;}
const HOLD=0.8;
function onTap(x,y,id){
 Snd.unlock();
 for(const b of S.buttons){if(b.active&&inBtn(b,x,y)){if(b.hold){S.hold={id,t0:S.t,fn:b.fn};Snd.pop();}else b.fn();return;}}
 if(S.state==='play'){
  const c=hitCritter(x,y);
  if(c){if(c.hit||c.whacked)return;c.hit=true;c.pt=0;c.hitT=S.t;malletAt(x,y);whack(c);return;}
  if(tappedDyingMole(x,y))return;                 // same instance still visible: no score, combo, miss or sound
  const pr=hitProp(x,y);
  if(pr){malletAt(x,y);bumpProp(pr);return;}      // combos unchanged; cooldown swallows extra taps
  malletAt(x,y);Snd.whiff();burst(x,y,'dust',5);if(S.wave>=4&&S.combo>=3&&S.t-S.missT>0.5){S.missT=S.t;S.combo=Math.floor(S.combo*0.75);S.mult=tierOf(S.combo);}}
 else if(S.state==='title'){malletAt(x,y);for(const tc of S.titleCritters){const h=S.holes[tc.hole];if(h&&Math.abs(x-h.x)<h.r*1.1&&y>h.y-2.2*h.r&&y<h.y+0.6*h.r&&S.t-tc.hitT>0.6){tc.hitT=S.t;Snd.bonk(0);burst(h.x,h.y-h.r,'star',8);if(tc.type==='gold')Snd.sparkle();return;}}Snd.whiff();}
}
function toXY(e){const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
cv.addEventListener('pointerdown',e=>{e.preventDefault();const p=toXY(e);onTap(p.x,p.y,e.pointerId);},{passive:false});
['pointerup','pointercancel','pointerleave'].forEach(ev=>cv.addEventListener(ev,e=>{if(S.hold&&S.hold.id===e.pointerId)S.hold=null;}));
['touchstart','touchmove','touchend','gesturestart','gesturechange','dblclick','contextmenu','selectstart'].forEach(ev=>document.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault();},{passive:false}));
window.addEventListener('resize',layout);window.addEventListener('orientationchange',()=>setTimeout(layout,120));
if(window.visualViewport)window.visualViewport.addEventListener('resize',layout);
window.addEventListener('pagehide',()=>{if(S.score>S.high){S.high=S.score;store.set('high',S.high);}recordRun();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(S.score>S.high){S.high=S.score;store.set('high',S.high);}recordRun();}});
window.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){const b=S.buttons.find(b=>b.active&&b.primary);if(b)b.fn();}});

/* ---------- HUD / overlays ---------- */
function plaque(x,y,w,h){rr(ctx,x-w/2,y-h/2,w,h,h/2);ctx.fillStyle='rgba(80,40,30,0.18)';ctx.save();ctx.translate(0,h*0.08);ctx.fill();ctx.restore();rr(ctx,x-w/2,y-h/2,w,h,h/2);clayFill(ctx,C.cream,x,y,w*0.6);}
function flagIcon(x,y,s,gold){ctx.save();rr(ctx,x-s*0.06,y-s*0.5,s*0.12,s,s*0.06);ctx.fillStyle=C.sunD;ctx.fill();
 ctx.beginPath();ctx.moveTo(x+s*0.06,y-s*0.48);ctx.lineTo(x+s*0.55,y-s*0.3);ctx.lineTo(x+s*0.06,y-s*0.1);ctx.closePath();clayFill(ctx,gold?C.sun:C.coral,x+s*0.25,y-s*0.3,s*0.4);
 ctx.beginPath();ctx.arc(x,y-s*0.52,s*0.1,0,TAU);ctx.fillStyle=C.sun;ctx.fill();ctx.restore();}
function coinIcon(x,y,s){ctx.beginPath();ctx.arc(x,y,s*0.5,0,TAU);clayFill(ctx,C.sun,x,y,s*0.5);ctx.beginPath();ctx.arc(x,y,s*0.38,0,TAU);ctx.strokeStyle=C.sunD;ctx.lineWidth=s*0.06;ctx.stroke();softStar(ctx,x,y,s*0.22,'#f6b324');}
function trophyIcon(x,y,s){ctx.save();ctx.beginPath();ctx.moveTo(x-s*0.38,y-s*0.45);ctx.lineTo(x+s*0.38,y-s*0.45);ctx.quadraticCurveTo(x+s*0.35,y+s*0.05,x,y+s*0.12);ctx.quadraticCurveTo(x-s*0.35,y+s*0.05,x-s*0.38,y-s*0.45);clayFill(ctx,C.sun,x,y-s*0.2,s*0.5);
 ctx.strokeStyle=C.sunD;ctx.lineWidth=s*0.08;for(const sx of[-1,1]){ctx.beginPath();ctx.arc(x+sx*s*0.38,y-s*0.25,s*0.14,sx>0?-Math.PI/2:Math.PI/2,sx>0?Math.PI/2:Math.PI*1.5);ctx.stroke();}
 ctx.fillStyle=C.sunD;ctx.fillRect(x-s*0.06,y+s*0.1,s*0.12,s*0.2);rr(ctx,x-s*0.25,y+s*0.28,s*0.5,s*0.16,s*0.05);ctx.fill();ctx.restore();}
function roundBtn(b,col,draw){const pulse=b.pulse?1+Math.sin(S.t*5)*0.04:1;const r=b.r*pulse*(b.active?1:0.92);
 ctx.save();ctx.globalAlpha=b.active?1:0.55;ctx.beginPath();ctx.arc(b.x,b.y+r*0.1,r,0,TAU);ctx.fillStyle='rgba(60,30,20,0.22)';ctx.fill();
 ctx.beginPath();ctx.arc(b.x,b.y,r,0,TAU);clayFill(ctx,col,b.x,b.y,r);ctx.beginPath();ctx.arc(b.x,b.y,r*0.93,0,TAU);ctx.strokeStyle='rgba(255,255,255,0.35)';ctx.lineWidth=r*0.06;ctx.stroke();draw(b.x,b.y,r);ctx.restore();}
function playTri(x,y,r){ctx.beginPath();ctx.moveTo(x-r*0.3,y-r*0.42);ctx.lineTo(x+r*0.48,y);ctx.lineTo(x-r*0.3,y+r*0.42);ctx.closePath();ctx.lineJoin='round';ctx.lineWidth=r*0.16;ctx.strokeStyle=C.sun;ctx.stroke();clayFill(ctx,C.sun,x,y,r*0.5);}
function homeIcon(x,y,r){ctx.beginPath();ctx.moveTo(x,y-r*0.5);ctx.lineTo(x+r*0.5,y-r*0.02);ctx.lineTo(x+r*0.34,y-r*0.02);ctx.lineTo(x+r*0.34,y+r*0.42);ctx.lineTo(x-r*0.34,y+r*0.42);ctx.lineTo(x-r*0.34,y-r*0.02);ctx.lineTo(x-r*0.5,y-r*0.02);ctx.closePath();ctx.fillStyle=C.coral;ctx.fill();ctx.fillStyle=C.cream;rr(ctx,x-r*0.1,y+r*0.1,r*0.2,r*0.32,r*0.06);ctx.fill();}
function speakerIcon(x,y,r,muted){ctx.save();ctx.fillStyle=C.tealD;ctx.beginPath();ctx.moveTo(x-r*0.45,y-r*0.15);ctx.lineTo(x-r*0.22,y-r*0.15);ctx.lineTo(x+r*0.05,y-r*0.42);ctx.lineTo(x+r*0.05,y+r*0.42);ctx.lineTo(x-r*0.22,y+r*0.15);ctx.lineTo(x-r*0.45,y+r*0.15);ctx.closePath();ctx.fill();
 ctx.lineCap='round';ctx.lineWidth=r*0.1;if(muted){ctx.strokeStyle=C.coral;ctx.beginPath();ctx.moveTo(x+r*0.18,y-r*0.2);ctx.lineTo(x+r*0.5,y+r*0.2);ctx.moveTo(x+r*0.5,y-r*0.2);ctx.lineTo(x+r*0.18,y+r*0.2);ctx.stroke();}
 else{ctx.strokeStyle=C.tealD;for(const k of[0.22,0.4]){ctx.beginPath();ctx.arc(x+r*0.05,y,r*k,-0.8,0.8);ctx.stroke();}}ctx.restore();}


const MEDAL={1:['#d98b5b','#f2b992','Bronze'],2:['#cdd6dd','#f6f9fb','Silver'],3:['#ffd04a','#fff2a8','Gold']};
function medalIcon(x,y,r,kind,on){const m=MEDAL[kind];ctx.save();ctx.globalAlpha*=on===false?0.62:1;
 for(const sx of[-1,1]){ctx.beginPath();ctx.moveTo(x+sx*r*0.75,y-r*1.05);ctx.lineTo(x+sx*r*0.3,y-r*1.05);ctx.lineTo(x-sx*r*0.15,y-r*0.05);ctx.lineTo(x+sx*r*0.3,y-r*0.05);ctx.closePath();clayFill(ctx,sx<0?C.coral:C.teal,x,y-r*0.5,r*0.8);}
 const cy=y+r*0.3;ctx.beginPath();ctx.arc(x,cy,r*0.8,0,TAU);clayFill(ctx,m[0],x,cy,r*0.8);ctx.lineWidth=r*0.07;ctx.strokeStyle='rgba(0,0,0,0.18)';ctx.stroke();
 ctx.beginPath();ctx.arc(x,cy,r*0.6,0,TAU);ctx.strokeStyle='rgba(255,255,255,0.5)';ctx.stroke();softStar(ctx,x,cy,r*0.36,m[1]);ctx.restore();}
function crownIcon(x,y,s){ctx.save();ctx.lineJoin='round';const t=y-s*0.45,b=y+s*0.35;ctx.beginPath();ctx.moveTo(x-s*0.5,b);ctx.lineTo(x-s*0.58,t);ctx.lineTo(x-s*0.26,y-s*0.1);ctx.lineTo(x,t-s*0.1);ctx.lineTo(x+s*0.26,y-s*0.1);ctx.lineTo(x+s*0.58,t);ctx.lineTo(x+s*0.5,b);ctx.closePath();
 ctx.lineWidth=s*0.12;ctx.strokeStyle='#ffe58a';ctx.stroke();clayFill(ctx,'#ffcf3a',x,y,s*0.7);
 for(const k of[-1,0,1]){ctx.beginPath();ctx.arc(x+k*s*0.28,b-s*0.16,s*0.075,0,TAU);ctx.fillStyle=k?C.coral:C.teal;ctx.fill();}ctx.restore();}
function flameIcon(x,y,s,on){ctx.save();ctx.globalAlpha*=on===false?0.35:1;ctx.beginPath();ctx.moveTo(x,y-s*0.55);ctx.bezierCurveTo(x+s*0.15,y-s*0.3,x+s*0.5,y-s*0.1,x+s*0.38,y+s*0.25);ctx.bezierCurveTo(x+s*0.3,y+s*0.55,x-s*0.3,y+s*0.55,x-s*0.38,y+s*0.25);ctx.bezierCurveTo(x-s*0.45,y-s*0.05,x-s*0.1,y-s*0.2,x,y-s*0.55);ctx.closePath();
 const g=ctx.createLinearGradient(0,y-s*0.5,0,y+s*0.55);g.addColorStop(0,'#ffb02e');g.addColorStop(1,'#ee5a3c');ctx.fillStyle=g;ctx.fill();
 ctx.beginPath();ctx.moveTo(x,y-s*0.1);ctx.bezierCurveTo(x+s*0.2,y+s*0.08,x+s*0.24,y+s*0.3,x,y+s*0.4);ctx.bezierCurveTo(x-s*0.24,y+s*0.3,x-s*0.2,y+s*0.08,x,y-s*0.1);ctx.fillStyle='#fff0a0';ctx.fill();ctx.restore();}
function clockIcon(x,y,s){ctx.beginPath();ctx.arc(x,y,s*0.5,0,TAU);clayFill(ctx,C.cream,x,y,s*0.5);ctx.lineWidth=s*0.09;ctx.strokeStyle=C.coral;ctx.stroke();ctx.lineCap='round';ctx.lineWidth=s*0.08;ctx.beginPath();ctx.moveTo(x,y-s*0.3);ctx.lineTo(x,y);ctx.lineTo(x+s*0.2,y+s*0.1);ctx.stroke();}
function rankIcon(x,y,r,rank){if(rank===1)trophyIcon(x,y,r*2);else if(rank<=3)medalIcon(x,y-r*0.1,r*0.95,rank===2?2:1);else{ctx.beginPath();ctx.arc(x,y,r*0.8,0,TAU);clayFill(ctx,C.teal,x,y,r*0.8);clayText(ctx,String(rank),x,y,r*1.05,C.cream,null);}}
function drawBoard(cx,cy,maxW,ch){
 const n=5,gap=ch*0.12,cw=Math.min((maxW-gap*(n-1))/n,ch*1.45);const tot=cw*n+gap*(n-1);let x0=cx-tot/2;
 const ids=S.top5.map(e=>e.id);const newest=ids.length?Math.max(...ids):0;
 for(let i=0;i<n;i++){const e=S.top5[i];const x=x0+i*(cw+gap)+cw/2;const hi=e&&e.id===newest;
  const bob=hi?Math.sin(S.t*5)*ch*0.03:0;ctx.save();ctx.translate(0,bob);
  rr(ctx,x-cw/2,cy-ch/2+ch*0.05,cw,ch,ch*0.28);ctx.fillStyle='rgba(60,30,20,0.18)';ctx.fill();
  rr(ctx,x-cw/2,cy-ch/2,cw,ch,ch*0.28);if(e)clayFill(ctx,hi?'#fff3b8':C.cream,x,cy,cw*0.7);else{ctx.fillStyle='rgba(251,239,217,0.35)';ctx.fill();}
  if(hi){ctx.lineWidth=Math.max(2,ch*0.07);ctx.strokeStyle=C.coral;ctx.stroke();}
  if(e){rankIcon(x,cy-ch*0.17,ch*0.2,i+1);const str=String(e.s);let fs=ch*0.26;ctx.font='900 '+fs+'px '+FONT;const mw=ctx.measureText(str).width;if(mw>cw*0.9)fs*=cw*0.9/mw;clayText(ctx,str,x,cy+ch*0.28,fs,C.coral,null);}
  else{ctx.beginPath();ctx.arc(x,cy-ch*0.05,ch*0.12,0,TAU);ctx.fillStyle='rgba(60,120,115,0.35)';ctx.fill();}
  ctx.restore();}
}
function drawStreak(bx,by,R){
 const fv=isFever(),pulse=fv?1+Math.sin(S.t*14)*0.05:1;ctx.save();ctx.translate(bx,by);ctx.scale(pulse,pulse);
 ctx.beginPath();ctx.arc(0,0,R*1.18,0,TAU);ctx.fillStyle='rgba(60,40,30,0.25)';ctx.fill();
 ctx.beginPath();ctx.arc(0,0,R,0,TAU);clayFill(ctx,fv?'#ff9a2e':C.teal,0,0,R);
 const f=fv?clamp((S.fever-S.t)/FEVER_DUR,0,1):clamp(S.combo/FEVER_AT,0,1);
 ctx.lineCap='round';ctx.lineWidth=R*0.2;ctx.strokeStyle='rgba(0,0,0,0.25)';ctx.beginPath();ctx.arc(0,0,R*1.02,0,TAU);ctx.stroke();
 if(f>0){ctx.strokeStyle=fv?'#fff0a0':f>0.66?C.coral:C.sun;ctx.beginPath();ctx.arc(0,0,R*1.02,-Math.PI/2,-Math.PI/2+f*TAU);ctx.stroke();}
 clayText(ctx,'x'+S.mult,0,R*0.04,R*(S.mult>=10?0.8:0.95),S.mult>1?C.cream:'#e6d7bd',null);
 flameIcon(R*0.78,-R*0.82,R*0.7,fv||S.combo>=FEVER_AT*0.66);ctx.restore();}
function drawBar(){
 const b=L.bar,tg=S.tg,best=S.bestAtStart;const scale=Math.max(tg.gold*1.12,best*1.1,1);
 const fx=v=>b.x+clamp(v/scale,0,1)*b.w;const f=clamp(S.waveScore/scale,0,1);
 if(f>0){rr(ctx,b.x+2,b.y+2,Math.max(b.h-4,(b.w-4)*f),b.h-4,(b.h-4)/2);const g=ctx.createLinearGradient(b.x,0,b.x+b.w,0);
  if(S.beat){g.addColorStop(0,C.sun);g.addColorStop(1,'#fff2a8');}else{g.addColorStop(0,C.tealL);g.addColorStop(1,C.sun);}ctx.fillStyle=g;ctx.fill();}
 const mr=b.h*0.78;
 medalIcon(fx(tg.silver),b.y+b.h*0.55,mr,2,S.waveScore>=tg.silver);medalIcon(fx(tg.gold),b.y+b.h*0.55,mr,3,S.waveScore>=tg.gold);
 if(best>0){const x=fx(best);ctx.fillStyle=S.beat?'#fff':'rgba(255,255,255,0.85)';ctx.fillRect(x-1.5,b.y-b.h*0.5,3,b.h*1.5);
  const k=S.beat&&S.t-(S.banner?S.banner.t0:-9)<1?1+0.25*Math.sin((S.t-S.banner.t0)*14):1;ctx.save();ctx.translate(x,b.y-b.h*0.55);ctx.scale(k,k);crownIcon(0,0,b.h*1.15);ctx.restore();}
 if(S.t-(S.clearPop||-9)<1.4&&S.state==='play'){const k=(S.t-S.clearPop)/1.4;ctx.globalAlpha=1-k;clockIcon(fx(tg.silver),b.y-b.h*(1+k*2),b.h*1.1);ctx.globalAlpha=1;}}

function moleHudIcon(x,y,s){
 ctx.save();ctx.translate(x,y);ctx.scale(s/20,s/20);
 ctx.beginPath();ctx.ellipse(0,3,11,12,0,0,TAU);clayFill(ctx,'#8a5a3c',0,0,14);
 ctx.beginPath();ctx.ellipse(0,5,5,4,0,0,TAU);clayFill(ctx,'#c79570',0,5,6);
 ctx.beginPath();ctx.ellipse(0,3.2,2.4,1.8,0,0,TAU);clayFill(ctx,'#f0788a',0,3,3);
 for(const sx of[-1,1]){ctx.beginPath();ctx.arc(sx*4.6,-1.5,2.1,0,TAU);ctx.fillStyle=C.ink;ctx.fill();ctx.beginPath();ctx.arc(sx*4.6-0.6,-2.1,0.8,0,TAU);ctx.fillStyle='#fff';ctx.fill();}
 ctx.beginPath();ctx.ellipse(0,-7.2,9.5,5.2,0,Math.PI,0);clayFill(ctx,C.sun,0,-9,10);
 ctx.beginPath();ctx.ellipse(0.5,-6.5,11.5,1.7,0,0,TAU);clayFill(ctx,C.sunD,0,-6.5,10);
 ctx.restore();}
function retryIcon(x,y,r){
 ctx.save();ctx.strokeStyle=C.sun;ctx.fillStyle=C.sun;ctx.lineWidth=r*0.16;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.arc(x,y,r*0.42,-Math.PI*0.85,Math.PI*0.7,false);ctx.stroke();
 ctx.beginPath();ctx.moveTo(x-r*0.48,y-r*0.28);ctx.lineTo(x-r*0.18,y-r*0.62);ctx.lineTo(x-r*0.02,y-r*0.28);ctx.closePath();ctx.fill();
 ctx.restore();}
function drawTimerRing(){
 if(!L.ring||S.state==='title')return;
 const b=L.ring,left=timeLeft(),n=timeNum(),frac=S.cfg?clamp(left/S.cfg.dur,0,1):0,low=n<=5;
 ctx.save();
 ctx.beginPath();ctx.arc(b.x,b.y+b.r*0.08,b.r,0,TAU);ctx.fillStyle='rgba(40,30,20,0.2)';ctx.fill();
 ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,TAU);clayFill(ctx,C.cream,b.x,b.y,b.r);
 ctx.lineCap='round';ctx.lineWidth=b.r*0.16;ctx.strokeStyle='rgba(0,0,0,0.12)';ctx.beginPath();ctx.arc(b.x,b.y,b.r*0.82,0,TAU);ctx.stroke();
 if(frac>0){ctx.strokeStyle=low?C.coral:C.sun;ctx.beginPath();ctx.arc(b.x,b.y,b.r*0.82,-Math.PI/2,-Math.PI/2+frac*TAU);ctx.stroke();}
 const pulse=low&&S.state==='play'?1+Math.sin(S.t*8)*0.04:1;
 clayText(ctx,String(n),b.x,b.y,b.r*(n>99?0.85:1.15)*pulse,low?C.coral:C.coral,C.cream);
 ctx.restore();}
function drawQuota(){
 if(!L.quotaBox||S.state==='title'||S.quota==null)return;
 const q=L.quotaBox,str=S.hits+'/'+S.quota,got=S.quotaMet;
 const pop=S.t-(S.quotaPop||-9)<0.7?1+0.18*Math.sin((S.t-S.quotaPop)*10):1;
 ctx.save();ctx.translate(q.x,q.y);ctx.scale(pop,pop);
 plaque(0,0,q.w,q.h);
 const fs=q.h*0.52;ctx.font='900 '+fs+'px '+FONT;const tw=ctx.measureText(str).width;
 const icon=q.h*0.62,ox=-(tw+icon+q.h*0.12)/2;
 moleHudIcon(ox+icon*0.5,0,icon);
 clayText(ctx,str,ox+icon+q.h*0.12+tw/2,0,fs,got?C.greenD:C.coral,null);
 if(got)softStar(ctx,q.w*0.42,-q.h*0.38,q.h*0.16,C.sun);
 ctx.restore();}
function drawTryAgain(){
 const e=S.endInfo,age=S.t-e.t0;ctx.fillStyle='rgba(60,50,70,'+Math.min(0.32,age)+')';ctx.fillRect(0,0,W,H);
 const p=panelRect();const br=clamp(L.m*0.11,40,82);
 const cap=(L.grass?L.grass.y+L.grass.h:H-SA.b-8)-br*2.15;
 if(p.y+p.h>cap)p.h=Math.max(p.h*0.72,cap-p.y);
 const drop=(1-easeOutBack(Math.min(1,age/0.5)))*-H*0.6;
 ctx.save();ctx.translate(0,drop);
 rr(ctx,p.x-p.w*0.03,p.y-p.w*0.03,p.w*1.06,p.h*1.06,p.w*0.09);clayFill(ctx,C.cream,W/2,p.y,p.w*0.7);
 rr(ctx,p.x,p.y,p.w,p.h,p.w*0.07);vFill(ctx,C.teal,p.y,p.y+p.h);
 ctx.save();rr(ctx,p.x,p.y,p.w,p.h,p.w*0.07);ctx.clip();ctx.strokeStyle='rgba(0,0,0,0.1)';ctx.lineWidth=2;for(let y=p.y+p.h/7;y<p.y+p.h;y+=p.h/7){ctx.beginPath();ctx.moveTo(p.x,y);ctx.lineTo(p.x+p.w,y);ctx.stroke();}ctx.restore();
 // friendly mole, clock at 0, quota shortfall — icons only, no scary marks
 ctx.save();ctx.translate(W/2,p.y+p.h*0.46);drawCritter(ctx,'mole',p.h*0.16,true,S.t);ctx.restore();
 clockIcon(W/2-p.w*0.28,p.y+p.h*0.78,p.h*0.16);
 const qs=(e.hits||0)+'/'+(e.quota||0);
 moleHudIcon(W/2+p.w*0.04,p.y+p.h*0.78,p.h*0.18);
 clayText(ctx,qs,W/2+p.w*0.24,p.y+p.h*0.78,p.h*0.14,C.coral,null);
 ctx.restore();
 const ready=age>1.3;
 const by=Math.min((L.grass?L.grass.y+L.grass.h:H-SA.b)-br*1.08,p.y+p.h+br*1.15);
 const pb={x:W/2,y:by,r:br,active:ready,primary:true,pulse:ready,fn:()=>{Snd.click();retryWave();}};
 S.buttons.push(pb);if(age>0.4)roundBtn(pb,C.green,retryIcon);
}
function drawHUD(){
 const hy=L.hud.y,hh=L.hud.h;const left=SA.l+L.pad,right=W-SA.r-L.pad;
 // mute (always)
 const mb={x:right-hh*0.5,y:hy,r:hh*0.5,active:true,fn:()=>{Snd.unlock();Snd.setMuted(!Snd.muted);Snd.click();}};S.buttons.push(mb);
 roundBtn(mb,C.cream,(x,y,r)=>speakerIcon(x,y,r,Snd.muted));
 if(S.state==='title')return;
 const hb={x:right-hh*1.65,y:hy,r:hh*0.5,active:true,hold:true,fn:()=>{Snd.click();goTitle();}};S.buttons.push(hb);roundBtn(hb,C.cream,homeIcon);
 if(S.hold){const k=clamp((S.t-S.hold.t0)/HOLD,0,1);ctx.beginPath();ctx.arc(hb.x,hb.y,hb.r*1.12,-Math.PI/2,-Math.PI/2+k*TAU);ctx.strokeStyle=C.coral;ctx.lineWidth=hb.r*0.22;ctx.lineCap='round';ctx.stroke();}
 // wave plaque
 const ws=String(S.wave),fs=hh*0.62;ctx.font='900 '+fs+'px '+FONT;const ww=hh*0.95+ctx.measureText(ws).width+hh*0.4;
 plaque(left+ww/2,hy,ww,hh);flagIcon(left+hh*0.5,hy+hh*0.18,hh*0.62,S.wave>50);clayText(ctx,ws,left+hh*0.9+ctx.measureText(ws).width/2+hh*0.05,hy,fs,C.coral,null);
 // score plaque
 const ss=String(S.score);ctx.font='900 '+fs+'px '+FONT;const sw=Math.max(hh*2.6,hh*1.1+ctx.measureText(ss).width+hh*0.5);
 let sx=W/2;const minX=left+ww+sw/2+hh*0.2,maxX=hb.x-hh*0.6-hh*0.98-sw/2;sx=clamp(sx,minX,Math.max(minX,maxX));
 plaque(sx,hy,sw,hh);coinIcon(sx-sw/2+hh*0.55,hy,hh*0.72);clayText(ctx,ss,sx+hh*0.3,hy,fs,C.coral,null);
 if(S.newHigh){trophyIcon(sx+sw/2-hh*0.05,hy-hh*0.45,hh*0.5);}
 // streak meter badge (right of score)
 if(S.state==='play'||S.state==='waveEnd'){const R=hh*0.42;const bx=Math.min(sx+sw/2+hh*0.28+R,hb.x-hh*0.5-R*1.1);drawStreak(bx,hy,R);}
 if(S.cfg){drawBar();drawTimerRing();drawQuota();}
}
function starPos(i){const e=panelRect();const bonus=S.endInfo&&S.endInfo.bonus>0;return{x:e.x+e.w*(0.25+i*0.25),y:e.y+e.h*(bonus?0.83:0.74)};}
function panelRect(){const pw=Math.min(W*0.8,H*0.9,560),ph=Math.min(H*0.6,pw*0.72);return{x:W/2-pw/2,y:Math.max(SA.t+8,H*(S.top5.length?0.36:0.42)-ph/2),w:pw,h:ph};}
function rowLayout(widths,gap){const tot=widths.reduce((a,b)=>a+b,0)+gap*(widths.length-1);let x=W/2-tot/2;return widths.map(w=>{const c=x+w/2;x+=w+gap;return c;});}
function drawWaveEnd(){
 const e=S.endInfo,age=S.t-e.t0;ctx.fillStyle='rgba(60,40,70,'+Math.min(0.35,age)+')';ctx.fillRect(0,0,W,H);
 const p=panelRect();const drop=(1-easeOutBack(Math.min(1,age/0.5)))*-H*0.6;
 ctx.save();ctx.translate(0,drop);
 rr(ctx,p.x-p.w*0.03,p.y-p.w*0.03,p.w*1.06,p.h*1.06,p.w*0.09);clayFill(ctx,C.cream,W/2,p.y,p.w*0.7);
 rr(ctx,p.x,p.y,p.w,p.h,p.w*0.07);vFill(ctx,C.teal,p.y,p.y+p.h);
 ctx.save();rr(ctx,p.x,p.y,p.w,p.h,p.w*0.07);ctx.clip();ctx.strokeStyle='rgba(0,0,0,0.1)';ctx.lineWidth=2;for(let y=p.y+p.h/7;y<p.y+p.h;y+=p.h/7){ctx.beginPath();ctx.moveTo(p.x,y);ctx.lineTo(p.x+p.w,y);ctx.stroke();}ctx.restore();
 const big=p.h*0.27;clayText(ctx,String(e.wave),W/2,p.y+p.h*0.19,big,C.coral,null);flagIcon(W/2+big*0.35+p.w*0.1,p.y+p.h*0.2,big*0.8,e.wave>50);
 // medal (bronze/silver/gold = 1/2/3 stars) - pops in with the first star
 const mk=easeOutBack(clamp((age-0.5)/0.35,0,1));ctx.save();ctx.translate(p.x+p.w*0.16,p.y+p.h*0.2);ctx.scale(mk,mk);medalIcon(0,0,p.h*0.105,e.stars,true);ctx.restore();
 if(e.rec){const ck=easeOutBack(clamp((age-0.9)/0.35,0,1));ctx.save();ctx.translate(p.x+p.w*0.84,p.y+p.h*0.2);ctx.scale(ck,ck);ctx.rotate(Math.sin(S.t*4)*0.08);crownIcon(0,0,p.h*0.2);ctx.restore();}
 coinIcon(W/2-p.w*0.28,p.y+p.h*0.41,p.h*0.14);clayText(ctx,String(e.score),W/2+p.w*0.03,p.y+p.h*0.4,p.h*0.15,C.coral,null);
 if(S.newHigh){trophyIcon(W/2+p.w*0.4,p.y+p.h*0.39,p.h*0.14);}
 if(e.bonus>0){clockIcon(W/2-p.w*0.12,p.y+p.h*0.585,p.h*0.12);clayText(ctx,'+'+e.bonus,W/2+p.w*0.1,p.y+p.h*0.585,p.h*0.12,C.sun,null);}
 for(let i=0;i<3;i++){const sp=starPos(i);const got=i<e.chimed;const k=got?easeOutBack(Math.min(1,(age-0.7-i*0.35)/0.3)):1;
  ctx.save();ctx.translate(sp.x,sp.y);ctx.scale(k,k);if(got)softStar(ctx,0,0,p.h*0.1,C.sun);else{ctx.globalAlpha=0.5;softStar(ctx,0,0,p.h*0.09,'#2f8f8b');}ctx.restore();}
 ctx.restore();
 const ready=age>1.3;const br=clamp(L.m*0.11,40,82);const bh=boardH()*0.9,hasB=S.top5.length>0,land=titleLand();const ps=p.y+p.h;
 let px=W/2,py,boardPos=null;
 if(land){py=Math.min(H-SA.b-br*1.1,ps+br*1.2);const bw=Math.min(5*bh*1.45*0.8,W*0.5);if(hasB){const xs=rowLayout([br*2,bw],br*0.5);px=xs[0];boardPos={x:xs[1],y:py,w:bw};}}
 else{if(hasB){boardPos={x:W/2,y:ps+bh*0.75,w:Math.min(W-SA.l-SA.r-L.pad*2,5*bh*1.45)};py=Math.min(H-SA.b-br*1.1,boardPos.y+bh*0.5+br*1.2);}else py=Math.min(H-SA.b-br*1.1,ps+br*1.15);}
 if(boardPos&&age>0.6){ctx.save();ctx.globalAlpha=clamp((age-0.6)/0.4,0,1);drawBoard(boardPos.x,boardPos.y,boardPos.w,bh);ctx.restore();}
 const pb={x:px,y:py,r:br,active:ready,primary:true,pulse:ready,fn:()=>{Snd.click();startWave(S.wave+1);}};
 S.buttons.push(pb);if(age>0.4)roundBtn(pb,C.green,playTri);
}
function drawTitle(){
 const gr=L.grass;const pw=Math.min(gr.w*0.9,560),ph=clamp(L.m*0.17,56,130);const px=W/2,py=L.frame.y-ph*0.15;
 rr(ctx,px-pw/2,py-ph/2,pw,ph,ph*0.35);ctx.fillStyle='rgba(60,30,20,0.2)';ctx.fill();
 rr(ctx,px-pw/2,py-ph/2-4,pw,ph,ph*0.35);clayFill(ctx,C.cream,px,py,pw*0.5);
 const fs=Math.min(ph*0.5,pw/8.5);clayText(ctx,'Whack a Mole',px,py-ph*0.05,fs,C.coral,null);
 ctx.font='900 '+fs+'px '+FONT;const tw=ctx.measureText('Whack a Mole').width;ctx.font='900 '+fs*0.55+'px '+FONT;const mw=ctx.measureText("Molly's").width;clayText(ctx,"Molly's",px-tw/2+mw/2,py-ph*0.42,fs*0.55,C.teal,C.cream);
const br=clamp(L.m*0.12,44,96);const by=gr.y+gr.h-br*1.05;
 const cont=S.bestWave>1,hasB=S.top5.length>0,land=titleLand(),bh=boardH();
 let pxp=cont?W/2-br*1.3:W/2,cxp=W/2+br*1.3,bpos=null;
 if(land){const bw=Math.min(5*bh*1.45*0.85,W*0.45);const ws=[br*2];if(cont)ws.push(br*1.8);if(hasB)ws.push(bw);const xs=rowLayout(ws,br*0.45);pxp=xs[0];if(cont)cxp=xs[1];if(hasB)bpos={x:xs[ws.length-1],y:by,w:bw};}
 else if(hasB)bpos={x:W/2,y:by-br-bh*0.7,w:Math.min(W-SA.l-SA.r-L.pad*2-L.ft*2,5*bh*1.45)};
 if(bpos)drawBoard(bpos.x,bpos.y,bpos.w,bh);
 const pb={x:pxp,y:by,r:br,active:true,primary:true,pulse:true,fn:()=>{Snd.click();startRun(1);}};
 S.buttons.push(pb);roundBtn(pb,C.green,playTri);
 if(cont){const cb={x:cxp,y:by,r:br*0.9,active:true,fn:()=>{Snd.click();startRun(S.bestWave);}};S.buttons.push(cb);
  roundBtn(cb,C.teal,(x,y,r)=>{flagIcon(x-r*0.35,y+r*0.05,r*0.7,S.bestWave>50);clayText(ctx,String(S.bestWave),x+r*0.22,y,r*(S.bestWave>99?0.5:0.68),C.cream,null);
   ctx.beginPath();ctx.moveTo(x-r*0.12,y+r*0.55);ctx.lineTo(x+r*0.12,y+r*0.67);ctx.lineTo(x-r*0.12,y+r*0.79);ctx.closePath();ctx.fillStyle=C.sun;ctx.fill();});}
 if(S.high>0){const hs=String(S.high),fs2=clamp(L.m*0.05,18,40);ctx.font='900 '+fs2+'px '+FONT;const w=fs2*1.8+ctx.measureText(hs).width;
  ctx.setTransform(DPR,0,0,DPR,0,0);const hh=L.hud.h,fs3=hh*0.62;ctx.font='900 '+fs3+'px '+FONT;const w3=hh*1.0+ctx.measureText(hs).width+hh*0.45;const lx=SA.l+L.pad;
  plaque(lx+w3/2,L.hud.y,w3,hh);trophyIcon(lx+hh*0.5,L.hud.y,hh*0.62);clayText(ctx,hs,lx+hh*0.95+ctx.measureText(hs).width/2,L.hud.y,fs3,C.coral,null);}
}

/* ---------- main render ---------- */
function render(){
 S.buttons=[];ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(bg,0,0);
 const sk=S.shake*L.m*0.006;ctx.setTransform(DPR,0,0,DPR,(Math.random()-0.5)*sk*DPR,(Math.random()-0.5)*sk*DPR);
 drawBulbs(S.t);
 if(S.state==='play'||S.state==='waveEnd'||S.state==='tryAgain')for(const pr of S.props)drawProp(ctx,pr,S.t);
 // critters
 let list;
 if(S.state==='title'){list=S.titleCritters.map(tc=>{const ph=(S.t*0.6+tc.phase)%4;const h=ph<0.3?easeOutBack(ph/0.3):ph<2.4?1:ph<2.7?1-(ph-2.4)/0.3:0;return{hole:tc.hole,type:tc.type,h,hit:S.t-tc.hitT<0.5,hitT:tc.hitT};});}
 else list=S.critters;
 const sorted=list.slice().sort((a,b)=>(S.holes[a.hole]?S.holes[a.hole].y:0)-(S.holes[b.hole]?S.holes[b.hole].y:0));
 for(const c of sorted){const h=S.holes[c.hole];if(!h||c.h<=0.001)continue;const u=h.r;
  ctx.save();ctx.beginPath();ctx.rect(h.x-u*3,h.y-u*4,u*6,u*4);ctx.ellipse(h.x,h.y+u*0.42*0.08,u*0.92,u*0.42*0.95,0,0,TAU);ctx.clip();
  const sink=(1-c.h)*2.6*u;let sq=1;if(c.hit){const k=S.t-c.hitT;sq=k<0.15?1-0.25*Math.sin(k/0.15*Math.PI):1;}
  ctx.translate(h.x+(c.type==='ghost'?Math.sin(S.t*5)*u*0.06:0),h.y+sink);ctx.scale(1+(1-sq)*0.6,sq);
  drawCritter(ctx,c.type,u,c.hit,S.t);ctx.restore();
  drawHoleLip(ctx,h);
  if(c.h>0.75&&!c.hit){ctx.save();ctx.translate(h.x,h.y);drawPaws(ctx,c.type,u);ctx.restore();}
  if(c.hit&&c.type!=='ghost'){const k=S.t-c.hitT;for(let i=0;i<3;i++){const a=k*7+i*TAU/3;softStar(ctx,h.x+Math.cos(a)*u*0.7,h.y-u*2.0*c.h-u*0.1+Math.sin(a)*u*0.18,u*0.13,C.sun);}}
  if(c.type==='gold'&&!c.hit){for(let i=0;i<3;i++){const a=S.t*3+i*2.1,tw=0.5+0.5*Math.sin(S.t*9+i*2);sparkle4(h.x+Math.cos(a)*u*0.95,h.y-u*1.2*c.h+Math.sin(a)*u*0.7,u*0.16*tw);}}
 }
 // particles
 for(const p of S.parts){const a=1-p.life/p.max;ctx.globalAlpha=Math.max(0,a);
  if(p.kind==='star'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);softStar(ctx,0,0,p.s,p.col);ctx.restore();}
  else if(p.kind==='spark')sparkle4(p.x,p.y,p.s*1.2,p.col);
  else if(p.kind==='conf'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.scale(1,Math.cos(p.rot*1.7));ctx.fillStyle=p.col;ctx.fillRect(-p.s,-p.s*0.6,p.s*2,p.s*1.2);ctx.restore();}
  else{ctx.beginPath();ctx.arc(p.x,p.y,p.s*(p.kind==='puff'?1+p.life*2:1),0,TAU);ctx.fillStyle=p.col;ctx.fill();}}
 ctx.globalAlpha=1;
 for(const f of S.floaters){const k=(S.t-f.t0)/0.9;ctx.globalAlpha=1-k*k;clayText(ctx,f.str,f.x,f.y-k*L.m*0.08,L.m*0.06*(1+0.3*Math.sin(Math.min(1,k*4)*Math.PI)),f.col,C.cream);}
 ctx.globalAlpha=1;
 // fever glow (board border + tint)
 if(S.state==='play'&&isFever()){const k=clamp((S.fever-S.t)/FEVER_DUR,0,1),fl=0.5+0.5*Math.sin(S.t*12);const g=L.grass;
  ctx.fillStyle='rgba(255,170,60,'+(0.08+0.05*fl)+')';ctx.fillRect(g.x,g.y,g.w,g.h);
  rr(ctx,g.x-L.ft*0.3,g.y-L.ft*0.3,g.w+L.ft*0.6,g.h+L.ft*0.6,L.ft);ctx.lineWidth=L.ft*(0.5+0.25*fl);ctx.strokeStyle='rgba(255,140,40,'+(0.55+0.3*fl)+')';ctx.stroke();
  for(let i=0;i<6;i++){const fx=g.x+g.w*(i+0.5)/6,fs=L.ft*1.6*(0.9+0.2*Math.sin(S.t*9+i));flameIcon(fx,g.y+g.h+L.ft*0.1,fs);}
  if(k<=0.001)S.fever=0;}
 // tier-up popup (brief) and banners
 if(S.state==='play'&&S.mult>1){const k=S.t-S.comboShow;if(k<0.9){const sc=k<0.25?easeOutBack(k/0.25):1;const R=clamp(L.m*0.075,26,64);
  ctx.save();ctx.translate(W/2,L.grass.y+R*1.05);ctx.scale(sc,sc);ctx.globalAlpha=k>0.6?1-(k-0.6)/0.3:0.95;ctx.beginPath();ctx.arc(0,0,R,0,TAU);clayFill(ctx,C.teal,0,0,R);ctx.lineWidth=R*0.1;ctx.strokeStyle=C.sun;ctx.stroke();
  clayText(ctx,'x'+S.mult,0,0,R*1.05,C.coral,C.cream);ctx.restore();}}
 if(S.banner&&S.state==='play'){const k=S.t-S.banner.t0,dur=S.banner.kind==='high'?2.2:1.7;if(k<dur){const R=clamp(L.m*(S.banner.kind==='high'?0.13:0.095),36,110);const sc=k<0.3?easeOutBack(k/0.3):1+Math.sin(k*8)*0.03;
  ctx.save();ctx.translate(W/2,L.grass.y+L.grass.h*0.5);ctx.globalAlpha=k>dur-0.4?(dur-k)/0.4:1;ctx.scale(sc,sc);ctx.rotate(Math.sin(k*9)*0.06);
  ctx.beginPath();ctx.arc(0,0,R*1.15,0,TAU);const gg=ctx.createRadialGradient(0,0,R*0.2,0,0,R*1.15);gg.addColorStop(0,'rgba(255,248,200,0.95)');gg.addColorStop(1,'rgba(255,230,120,0.0)');ctx.fillStyle=gg;ctx.fill();
  if(S.banner.kind==='high')trophyIcon(0,0,R*1.5);else if(S.banner.kind==='wave')crownIcon(0,0,R*1.4);else{flameIcon(0,0,R*1.6);clayText(ctx,'x2',0,R*0.3,R*0.7,C.cream,C.coral);}
  ctx.restore();for(let i=0;i<3;i++){const a=k*4+i*2.1;sparkle4(W/2+Math.cos(a)*R*1.3,L.grass.y+L.grass.h*0.5+Math.sin(a)*R*0.9,R*0.2,'#fff6c2');}}}
 // wave intro
 if(S.state==='play'&&S.intro>0){const k=1-S.intro/1.3;const sc=k<0.25?easeOutBack(k/0.25):1;const a=S.intro<0.3?S.intro/0.3:1;const R=clamp(L.m*0.2,60,170);
  ctx.save();ctx.globalAlpha=a;ctx.translate(W/2,L.grass.y+L.grass.h*0.45);ctx.scale(sc,sc);rr(ctx,-R*1.2,-R*0.7,R*2.4,R*1.4,R*0.35);clayFill(ctx,C.cream,0,0,R*1.4);
  flagIcon(-R*0.6,R*0.12,R*0.9,S.wave>50);clayText(ctx,String(S.wave),R*0.25,0,R*(S.wave>99?0.75:1.0),C.coral,null);ctx.restore();}
 for(const m of S.mallets)drawMallet(ctx,m);
 if(S.state==='title')drawTitle();
 ctx.setTransform(DPR,0,0,DPR,0,0);
 if(S.state==='waveEnd')drawWaveEnd();
 if(S.state==='tryAgain')drawTryAgain();
 drawHUD();
}
function sparkle4(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?s*0.28:s;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.fillStyle=col||'#fff8d0';ctx.fill();ctx.restore();}

/* ---------- loop ---------- */
let last=performance.now(),frames=0;
function frame(now){const dt=Math.min(0.05,(now-last)/1000);last=now;frames++;
 try{update(dt);render();}catch(err){console.error(err);}
 requestAnimationFrame(frame);}

/* ---------- icon renderer (used to make PWA icons) ---------- */
function drawIcon(size,maskable){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');const s=size;
 let g=x.createLinearGradient(0,0,0,s);g.addColorStop(0,C.tealL);g.addColorStop(1,C.teal);x.fillStyle=g;x.fillRect(0,0,s,s);
 const inset=maskable?0.1:0;const n=6,sw=s/n,ah=s*(0.22+inset*0.6);
 for(let i=0;i<n;i++){x.beginPath();x.moveTo(i*sw,0);x.lineTo(i*sw+sw,0);x.lineTo(i*sw+sw,ah);x.arc(i*sw+sw/2,ah,sw/2,0,Math.PI);x.closePath();x.fillStyle=i%2?C.cream:C.coral;x.fill();}
 x.beginPath();x.ellipse(s/2,s*0.92,s*0.7,s*0.3,0,0,TAU);x.fillStyle=C.grass;x.fill();
 const h={x:s/2,y:s*(0.83-inset*0.3),r:s*(0.3-inset*0.5)};drawHoleBack(x,h);
 x.save();x.beginPath();x.rect(0,0,s,h.y);x.ellipse(h.x,h.y,h.r*0.92,h.r*0.4,0,0,TAU);x.clip();x.translate(h.x,h.y);drawCritter(x,'mole',h.r,false,0.3);x.restore();
 drawHoleLip(x,h);x.save();x.translate(h.x,h.y);drawPaws(x,'mole',h.r);x.restore();return c.toDataURL('image/png');}

/* ---------- boot ---------- */
window.__wam={RISE:()=>RISE,FALL:()=>FALL,DROP:()=>DROP,PROP_PENALTY,PROP_COOL,GHOST_TIME,PROP_KINDS,propCount,waveQuota,timeLeft,timeNum,subtractTime,moleBox,layoutProps,hitProp,bumpProp,hitCritter,tappedDyingMole,tierOf,TIERS,FEVER_AT,FEVER_DUR,waveTargets,rate,eff,recordRun,boardH,L:()=>L,S,waveConfig,spawn,startRun,startWave,onTap,drawIcon,frames:()=>frames,failWave,retryWave,
 forceEnd(){if(S.state==='play'){if(!S.quotaMet){S.hits=Math.max(S.hits,S.quota);S.quotaMet=true;if(S.quotaAt<0)S.quotaAt=S.waveT;}S.waveT=S.cfg.dur;S.critters.forEach(c=>{c.done=true;});updateCritters(0);}},
 forceFail(){if(S.state==='play'){S.quotaMet=false;S.hits=Math.min(S.hits,Math.max(0,S.quota-1));S.waveT=S.cfg.dur;S.critters.forEach(c=>{c.done=true;});updateCritters(0);}}};

layout();
const qw=parseInt(Q.get('wave'),10);
if(qw>0)startRun(qw);else{goTitle();}
requestAnimationFrame(frame);
})();
