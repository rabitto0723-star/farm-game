// 효과음. 모든 소리를 코드로 만든다. 음원으로 바꾸려면 FILES에 이름과 파일을 적으면 그 소리만 바뀐다. 예: chop:'sfx/chop.mp3'
const Sfx=(()=>{
const FILES={};
const SR=32000, TAU=Math.PI*2;
let seed=1; const rnd=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }, R=(a,b)=>a+(b-a)*rnd(), white=()=>rnd()*2-1;
const buf=s=>new Float32Array(Math.ceil(s*SR));
const val=(v,t)=>typeof v==='function'?v(t):v;
// 필터: 자르는 높이가 시간에 따라 변할 수 있다
function filt(a,type,fc,q=.7){ let lo=0,bd=0; const o=new Float32Array(a.length); let g=0,k=1/q,a1=0,a2=0,a3=0;
  for(let i=0;i<a.length;i++){ if(i%32===0){ g=Math.tan(Math.PI*Math.min(.45,val(fc,i/SR)/SR)); a1=1/(1+g*(g+k)); a2=g*a1; a3=g*a2; } const v3=a[i]-lo,v1=a1*bd+a2*v3,v2=lo+a2*bd+a3*v3; bd=2*v1-bd; lo=2*v2-lo; o[i]=type==='lp'?v2:type==='bp'?v1*k:a[i]-k*v1-v2; } return o; }
const mul=(a,f)=>{ for(let i=0;i<a.length;i++) a[i]*=f(i/SR); return a; };
const add=(a,b,at=0,g=1)=>{ const s=Math.floor(at*SR); for(let i=0;i<b.length&&s+i<a.length;i++) if(s+i>=0) a[s+i]+=b[i]*g; return a; };
const env=(at,dec)=>t=>t<at?t/at:Math.exp(-(t-at)/dec);
const hiss=(s,type,fc,q,e)=>{ const a=buf(s); for(let i=0;i<a.length;i++) a[i]=white(); return mul(filt(a,type,fc,q),e); };
// 두드린 물체의 울림 [높이, 사그라드는 시간, 세기]
const modal=(s,m)=>{ const a=buf(s); for(const [f,d,g] of m) for(let i=0;i<a.length;i++){ const t=i/SR; a[i]+=Math.sin(TAU*f*t)*Math.exp(-t/d)*g; } return mul(a,t=>Math.min(1,t/.001)); };
// 높이가 미끄러지는 소리. harm은 배음 세기
const tone=(s,f,harm,e)=>{ const a=buf(s); let p=0; for(let i=0;i<a.length;i++){ const t=i/SR; p+=val(f,t)/SR; let v=0; for(let h=0;h<harm.length;h++) v+=Math.sin(TAU*p*(h+1))*harm[h]; a[i]=v*e(t); } return a; };
const saw=n=>Array.from({length:n},(_,i)=>1/(i+1));
// 방울이 맺혔다 떨어지는 소리
const drop=(f,d=.05)=>tone(d*4,t=>f*(1+t*5),[1],env(.002,d));
function room(a,len,mix,damp=.35){ const o=buf(a.length/SR+len),out=new Float32Array(o.length); o.set(a);
  for(const n of [.0297,.0371,.0411,.0437]){ const D=Math.floor(n*SR),l=new Float32Array(D),g=Math.pow(.001,n/len); let s=0; for(let i=0;i<o.length;i++){ const y=l[i%D]; s=y*(1-damp)+s*damp; l[i%D]=o[i]+s*g; out[i]+=y*.25; } }
  for(const n of [.005,.0017]){ const D=Math.floor(n*SR),l=new Float32Array(D); for(let i=0;i<out.length;i++){ const y=l[i%D],x=out[i]; l[i%D]=x+y*.7; out[i]=y-.7*l[i%D]; } }
  for(let i=0;i<o.length;i++) o[i]=o[i]*(1-mix*.3)+out[i]*mix; return mul(o,t=>Math.min(1,(o.length/SR-t)/.05)); }
// 끝을 처음에 겹쳐 이음매 없이 되풀이한다
const loop=(a,f=.8)=>{ const n=Math.floor(f*SR),L=a.length-n,o=a.slice(0,L); for(let i=0;i<n;i++){ const k=i/n; o[i]=a[i]*Math.sqrt(k)+a[L+i]*Math.sqrt(1-k); } return o; };
const seqs=(s,L)=>{ const a=buf(s); for(const [at,b,g=1] of L) add(a,b,at,g); return a; };
const N=n=>440*Math.pow(2,(n-69)/12);
// 엄지 피아노와 종: 알림 소리는 모두 이 두 악기와 같은 다섯 음 안에서 나온다
const kal=(n,d=.5)=>modal(d*4,[[N(n),d,1],[N(n)*2.01,d*.35,.22],[N(n)*5.4,d*.08,.18],[N(n)*.5,d*.5,.12]]);
const bell=(n,d=1.2)=>modal(d*3,[[N(n),d,1],[N(n)*2,d*.6,.5],[N(n)*2.99,d*.4,.25],[N(n)*4.2,d*.2,.12]]);
const pad=(ns,s)=>{ const a=buf(s); for(const n of ns) for(const c of [-.06,.05]) add(a,tone(s,N(n+c),[1,.4,.18,.07],t=>Math.sin(Math.PI*Math.min(1,t/s))**1.2)); return a; };
const knock=(f,g=1)=>seqs(.3,[[0,modal(.3,[[f,.05,1],[f*2.3,.04,.8],[f*4.1,.025,.6],[f*.5,.06,.35]]),g],[0,hiss(.03,'lp',3500,.7,env(.0005,.006)),g*1.2]]);
const swish=(s,f0,f1,q=1.2)=>hiss(s,'bp',t=>f0+(f1-f0)*t/s,q,t=>Math.sin(Math.PI*t/s)**2);
const crumbs=(s,n,lo,hi,d=.008)=>{ const a=buf(s); for(let i=0;i<n;i++){ const x=rnd()**1.6*s*.85; add(a,modal(d*6,[[R(lo,hi),d,1]]),x,R(.2,1)*(1-x/s)); } return a; };
const step=(type,fc,q,d,low)=>seqs(.28,[[0,hiss(.2,type,fc,q,env(.012,d))],[.055,hiss(.2,type,val(fc,.1)*1.25,q,env(.015,d*.8)),.6],[0,modal(.15,[[low,.03,1]]),.5]]);

// [만드는 법, 크기, 가짓수, 되풀이]
const S={
  // 행동
  chop:[()=>seqs(.7,[[0,knock(R(235,270))],[0,modal(.3,[[95,.05,1]]),.5],[.02,crumbs(.4,14,900,3200),.22]]),.75,3],
  mine:[()=>seqs(.8,[[0,modal(.7,[[R(1850,2050),.12,.5],[3170,.09,.4],[4730,.06,.3],[6210,.04,.2]]),.6],[0,hiss(.2,'lp',1500,.8,env(.001,.03)),1.2],[0,knock(130),.7],[.05,crumbs(.55,18,500,1800,.012),.3]]),.62,3],
  pick:[()=>seqs(.5,[[0,swish(.16,1800,4200)],[.11,swish(.2,2600,5200),.8],[.2,crumbs(.2,8,2500,5000,.004),.25]]),.42,3],
  berry:[()=>seqs(.4,[[0,swish(.12,2200,4200),.5],[.1,drop(R(420,520),.03),.9],[.2,drop(R(560,680),.03),.6]]),.5,3],
  dig:[()=>seqs(.65,[[0,hiss(.2,'bp',620,.8,env(.004,.04)),1.4],[0,modal(.2,[[105,.05,1]]),.7],[.16,hiss(.4,'bp',t=>1500-1500*t,.8,env(.05,.09)),.8],[.2,crumbs(.4,16,500,1600,.007),.2]]),.6,3],
  plant:[()=>seqs(.5,[[0,hiss(.2,'lp',900,.8,env(.01,.05)),1],[.12,crumbs(.3,7,1400,2600,.006),.4],[.22,drop(330,.04),.4]]),.5,2],
  harvest:[()=>seqs(.5,[[0,swish(.15,1500,4800),.9],[.1,tone(.12,t=>260+3400*t,[1,.2],env(.004,.035)),.9],[.18,swish(.2,3000,1800),.35]]),.55,3],
  hunt:[()=>seqs(.7,[[0,modal(.2,[[190,.05,1],[382,.03,.5]]),.7],[.02,swish(.22,900,3400,2),.8],[.25,knock(95),1],[.25,hiss(.1,'lp',700,.7,env(.001,.03)),1]]),.6,2],
  scoop:[()=>seqs(.7,[[0,hiss(.35,'bp',t=>500+1400*t,1,env(.05,.08)),.9],[.12,drop(300,.05),.8],[.24,drop(410,.05),.7],[.38,drop(520,.04),.5]]),.55,2],
  cast:[()=>seqs(1.3,[[0,swish(.3,700,3600,2),.7],[.55,drop(260,.05),1],[.56,hiss(.35,'bp',t=>2600-3500*t,.8,env(.005,.07)),.55],[.7,drop(420,.04),.4]]),.55,1],
  bite:[()=>seqs(.7,[[0,hiss(.3,'bp',1500,.8,env(.004,.06)),.8],[0,drop(230,.06),1],[.13,drop(340,.05),1],[.22,kal(81,.2),.5],[.31,kal(86,.2),.5]]),.65,1],
  reel:[()=>{ const a=buf(1.2); for(let i=0;i<20;i++) add(a,modal(.03,[[2300,.004,1],[3900,.003,.6]]),i*.06,i%2?.7:1); return a; },.2,1,1],
  bubble:[()=>seqs(.9,[[0,drop(250,.05),.8],[.1,drop(330,.045),.7],[.19,drop(430,.04),.6],[.27,drop(540,.035),.5],[.34,drop(690,.03),.4],[.02,hiss(.5,'lp',480,.7,env(.05,.2)),.3]]),.5,2],
  sonar:[()=>room(seqs(1.6,[[0,bell(86,.5),.6],[.55,bell(86,.4),.25]]),1.4,.6),.4,1],
  hop:[()=>seqs(.5,[[0,swish(.4,300,900),.5],[0,drop(150,.07),.6]]),.4,2],
  splash:[()=>seqs(1,[[0,hiss(.6,'bp',t=>2400-2400*t,.7,env(.008,.12)),1],[0,drop(180,.08),.9],[.12,drop(320,.05),.5],[.2,drop(480,.04),.4],[.31,drop(390,.04),.3]]),.55,2],
  eat:[()=>seqs(.6,[[0,crumbs(.09,16,900,2800,.005),.6],[0,hiss(.08,'bp',1300,.8,env(.003,.02)),.8],[.2,hiss(.08,'bp',1050,.8,env(.003,.02)),.6],[.38,drop(210,.03),.35]]),.5,2],
  break:[()=>seqs(.9,[[0,knock(140),1],[.09,knock(210),.7],[.16,knock(110),.8],[.05,crumbs(.7,26,400,2200,.012),.35]]),.6,1],
  grass:[()=>step('bp',2300,.6,.035,95),.16,4], dirt:[()=>step('bp',900,.6,.025,85),.24,4], stone:[()=>step('bp',1700,.9,.012,150),.24,4], sand:[()=>step('bp',1400,.5,.05,70),.2,4],
  snow:[()=>seqs(.3,[[0,step('bp',1900,.8,.05,80)],[.02,crumbs(.16,22,1500,3600,.004),.35]]),.24,4], wood:[()=>knock(R(150,185)),.2,4], paddle:[()=>seqs(1,[[0,hiss(.7,'bp',t=>500+700*t,.7,t=>Math.sin(Math.PI*Math.min(1,t/.6))**2),1],[.35,drop(330,.05),.3],[.5,drop(450,.04),.2]]),.22,3],
  // 자연
  rain:[()=>{ const a=hiss(6.8,'hp',1100,.5,()=>.34); add(a,hiss(6.8,'bp',420,.5,()=>.2)); for(let i=0;i<620;i++) add(a,modal(.03,[[R(1500,5200),R(.002,.006),1]]),rnd()*6.7,R(.1,.6)); return loop(a); },.3,1,1],
  wind:[()=>loop(hiss(11,'bp',t=>420+190*Math.sin(TAU*t/5.1)+120*Math.sin(TAU*t/3.4+1),1.1,t=>.6+.3*Math.sin(TAU*t/5.1)+.1*Math.sin(TAU*t/2.04)),1.2),.34,1,1],
  wave:[()=>{ const a=buf(13); for(const [at,g] of [[-3.2,1],[1.4,.8],[6,1],[9.8,1]]) add(a,hiss(6,'lp',t=>500+2300*Math.exp(-((t-2.3)**2)/.9),.6,t=>t<2.2?(t/2.2)**2.4:Math.exp(-(t-2.2)/1.1)*Math.min(1,(6-t)*2)),at,g); add(a,hiss(13,'lp',300,.6,()=>.3)); return loop(a,3.2); },.36,1,1],
  river:[()=>{ const a=hiss(5.8,'bp',800,.4,()=>.22); for(let i=0;i<210;i++) add(a,drop(R(320,1300),R(.012,.04)),rnd()*5.5,R(.05,.4)); return loop(a); },.24,1,1],
  night:[()=>{ const a=buf(6); for(const [f,g,o,p] of [[4150,1,0,.75],[4620,.55,.31,1],[3720,.4,.5,1.2]]) for(let t=o;t<6;t+=p) for(let k=0;k<4;k++) add(a,tone(.045,f,[1,.15],x=>Math.sin(Math.PI*Math.min(1,x/.045))),t+k*.05,g*(.5+k*.15)); return a; },.13,1,1],
  cave:[()=>{ const a=buf(12); for(let i=0;i<9;i++) add(a,drop(R(620,1500),.035),R(0,8.6),R(.35,1)); const w=room(a,2.6,.8).slice(0,12*SR); add(w,hiss(12,'lp',170,.8,t=>.7+.3*Math.sin(TAU*t/6)),0,1.1); return loop(w,1); },.36,1,1],
  thunder:[()=>{ const T=4.6,a=hiss(T,'lp',t=>150+1500*Math.exp(-t*3.2),.6,t=>Math.min(1,t/.02)*Math.exp(-t/1.15)*(.65+.35*Math.sin(t*9+Math.sin(t*4)*2))); add(a,crumbs(.7,46,90,900,.03),0,.4); return add(a,modal(T,[[46,1.1,1],[61,.8,.6]]),.05,.35); },.95,2],
  bird:[()=>{ const a=buf(1.5),f=R(2500,3700),k=Math.floor(R(0,3)); let t=0; for(let i=0;i<(k?4:7);i++){ const d=k===0?.07:k===1?.16:.11,u=k===1?-900:k===2?(i%2?1100:-700):1300,b=f*(1+i*(k?.03:-.02)); add(a,tone(d,x=>b+u*x/d+(k===1?130*Math.sin(x*190):0),[1,.12],x=>Math.sin(Math.PI*x/d)),t,1-i*.08); t+=d+R(.03,.07); } return room(a,.7,.3); },.17,7],
  gull:[()=>{ const a=buf(1.6); for(let i=0;i<3;i++) add(a,filt(tone(.34,t=>1150+520*Math.sin(Math.PI*Math.min(1,t/.3))-300*t,saw(6),t=>Math.sin(Math.PI*Math.min(1,t/.34))**.7),'bp',1900,.8),i*.42,1-i*.22); return room(a,.6,.25); },.15,3],
  // 동물
  deer:[()=>{ const f=R(.92,1.08),v=tone(.5,t=>(540-260*t)*f+16*Math.sin(t*150),saw(9),t=>Math.min(1,t/.04)*Math.exp(-t/.16)); const a=filt(v,'bp',950,1.1); add(a,filt(v,'bp',2100,2),0,.5); add(a,hiss(.4,'bp',1500,.8,env(.02,.07)),0,.3); return room(a,.5,.2); },.32,3],
  wolf:[()=>{ const k=R(.94,1.06),T=3,f=t=>k*(t<.5?300+230*(t/.5)**.7:t<2?530+14*Math.sin(t*28)*Math.min(1,t-.5):530-190*((t-2)/1)**1.6); return room(filt(tone(T,f,[1,.5,.28,.12,.06],t=>Math.min(1,t/.25)*Math.min(1,(T-t)/.7)),'lp',1700),2,.45); },.34,2],
  sheep:[()=>{ const T=R(.7,.95),f=R(300,380),v=tone(T,t=>f*(1-.12*t)+9*Math.sin(TAU*8*t),saw(14),t=>Math.min(1,t/.05)*Math.min(1,(T-t)/.2)*(.68+.32*Math.sin(TAU*8*t))); const a=filt(v,'bp',780,1.6); add(a,filt(v,'bp',1650,3),0,.8); add(a,filt(v,'bp',2700,4),0,.35); return room(a,.3,.12); },.32,3],
  boar:[()=>{ const a=buf(.8); for(const t of [0,.24,.42]) add(a,filt(tone(.2,x=>95-90*x+18*Math.sin(x*260),saw(16),x=>Math.sin(Math.PI*Math.min(1,x/.2))),'bp',520,.9),t,R(.6,1)); return add(a,hiss(.7,'bp',700,.8,t=>Math.max(0,Math.sin(t*15))*.25)); },.36,2],
  duck:[()=>{ const a=buf(.8); for(let i=0;i<3;i++) add(a,filt(tone(.15,t=>430-700*t,saw(12),t=>Math.sin(Math.PI*t/.15)**.6),'bp',1350,1.8),i*.2,1-i*.2); return a; },.24,3],
  sob:[()=>{ const a=buf(1.5),k=R(.94,1.08); for(const [t,f,d,g] of [[0,610,.15,.8],[.26,660,.13,.7],[.5,720,.55,1]]) add(a,filt(tone(d,x=>k*f*(1-.3*x/d)+16*Math.sin(TAU*6.5*x),saw(9),x=>Math.sin(Math.PI*Math.min(1,x/d))**.8),'bp',1150,1.3),t,g); return a; },.3,2], // 길 잃은 아이의 훌쩍임
  // 알림
  click:[()=>modal(.09,[[950,.012,1],[1900,.006,.4]]),.16,1],
  bad:[()=>seqs(.6,[[0,kal(55,.12)],[.12,kal(52,.16)]]),.32,1],
  get:[()=>seqs(.7,[[0,kal(76,.16),.8],[.07,kal(81,.2)]]),.3,1],
  good:[()=>room(seqs(1.6,[[0,kal(72,.3)],[.09,kal(76,.3)],[.18,kal(79,.4)]]),.8,.25),.4,1],
  craft:[()=>room(seqs(1.5,[[0,knock(320),.8],[.16,knock(360),.8],[.32,kal(76,.3)],[.4,kal(81,.4)]]),.6,.2),.5,1],
  build:[()=>room(seqs(1.7,[[0,knock(180)],[.17,knock(210)],[.34,knock(150),1.2],[.34,modal(.4,[[70,.1,1]]),.8],[.52,kal(67,.3),.7],[.62,kal(74,.4),.7]]),.6,.2),.55,1],
  place:[()=>room(seqs(4,[[0,pad([48,55,64,67],3.6),.2],[.15,bell(67,.8),.35],[.45,bell(72,.8),.35],[.75,bell(76,.9),.35],[1.15,bell(79,1.1),.4]]),2,.4),.5,1],
  found:[()=>room(seqs(2.6,[[0,bell(69,.9),.5],[.28,bell(76,.9),.4],[.62,bell(74,1),.45]]),2,.5),.42,1],
  raised:[()=>room(seqs(3,[[0,knock(170)],[.18,knock(200)],[.36,knock(140),1.2],[.6,kal(60,.5)],[.6,kal(67,.5),.8],[.8,kal(72,.5)],[1,kal(76,.7)]]),1.2,.3),.55,1],
  event:[()=>room(seqs(1.6,[[0,kal(79,.25)],[.16,kal(74,.25)],[.32,kal(79,.4)]]),1,.3),.4,1],
  season:[()=>room(seqs(2.4,[60,67,72,76,79,84].map((n,i)=>[i*.09,bell(n,.6),.3])),1.8,.5),.34,1],
  era:[()=>room(seqs(6.5,[[0,pad([48,55,60,64],3.2),.24],[2.2,pad([53,60,65,69],2.6),.2],[3.6,pad([48,55,64,72],2.8),.26],...[60,64,67,72,76,79,84].map((n,i)=>[.2+i*.24,bell(n,.9),.34]),[2.4,bell(77,1),.36],[2.8,bell(81,1),.36],[3.7,bell(84,1.6),.5],[3.7,bell(72,1.6),.4],[3.7,modal(1.5,[[65,.4,1]]),.5]]),2.4,.4),.7,1],
};
// 채집한 것과 소리를 잇는다. 적지 않은 것은 pick
const FOR={wood:'chop',hard:'chop',palm:'scoop',berry:'berry',bushw:'berry',cactus:'berry',clay:'dig',salt:'dig',fossil:'mine',oil:'scoop',oilw:'scoop',pearl:'splash',fish:'splash',star:'found',frost:'pick',stag:'found',turtle:'found',crab:'splash',woolly:'pick'};
for(const k of ['stone','copper','iron','coal','sand','rockw','copperw','ironw','coalw','crystal','sandw','sulfur','obsid']) FOR[k]='mine'; for(const k of ['rabbit','deer','wolf','deerw','rabbitw','boar','duck','goat','gazelle','lizard','reindeer','wolfw']) FOR[k]='hunt';
const CRY={deerw:'deer',stag:'deer',reindeer:'deer',gazelle:'deer',goat:'sheep',woolly:'sheep',wolfw:'wolf',boar:'boar',duck:'duck'};

function render(k,v=0){ seed=1+v*7919+[...k].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7); for(let i=0;i<8;i++) rnd(); const a=S[k][0](); let m=0; for(const x of a) m=Math.max(m,Math.abs(x)); const F=S[k][3]?0:Math.min(a.length,160); for(let i=0;i<a.length;i++) a[i]*=.9/(m||1)*(F?Math.min(1,(a.length-1-i)/F):1); return a; }

let ctx=null, out=null, vol=1; const made={}, loops={}, last={};
function buffer(k,v){ const id=k+v; if(made[id]) return made[id]; const a=render(k,v),b=ctx.createBuffer(1,a.length,SR); b.copyToChannel(a,0); return made[id]=b; }
// 브라우저는 사람이 한 번 누른 뒤에만 소리를 내 준다
// 아이폰은 웹 소리를 벨소리 스위치에 따라 끈다. 소리를 켠 동안에는 'playback'으로 바꿔 무음 모드에서도 들리게 하고, 소리 끔일 때는 'ambient'로 돌려 듣던 음악을 막지 않는다
function session(){ try{ if(navigator.audioSession) navigator.audioSession.type=vol?'playback':'ambient'; }catch{} }
function wake(){ session(); if(ctx){ if(ctx.state!=='running'&&!document.hidden) ctx.resume().catch(()=>{}); return; } const C=window.AudioContext||window.webkitAudioContext; if(!C) return; ctx=new C(); const lim=ctx.createDynamicsCompressor(); lim.threshold.value=-12; lim.ratio.value=6; out=ctx.createGain(); out.gain.value=vol; out.connect(lim); lim.connect(ctx.destination);
  for(const k in FILES) fetch(FILES[k]).then(r=>{ if(!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b=>ctx.decodeAudioData(b)).then(b=>{ for(let v=0;v<(S[k][2]||1);v++) made[k+v]=b; if(loops[k]){ loops[k].s.stop(); delete loops[k]; } }).catch(e=>console.warn('소리 파일을 못 읽어 만든 소리를 씁니다',k,e)); }
function play(k,{g=1,pan=0,at=0,gap=.04}={}){ if(!ctx||!vol||ctx.state!=='running'||!S[k]) return; const now=ctx.currentTime+at; if(Math.abs(now-(last[k]??-9))<gap) return; last[k]=now;
  const s=ctx.createBufferSource(),a=ctx.createGain(); s.buffer=buffer(k,Math.floor(Math.random()*(S[k][2]||1))); if(S[k][2]>1) s.playbackRate.value=.94+Math.random()*.12; a.gain.value=S[k][1]*g; s.connect(a); let e=a; if(pan&&ctx.createStereoPanner){ const p=ctx.createStereoPanner(); p.pan.value=Math.max(-1,Math.min(1,pan)); a.connect(p); e=p; } e.connect(out); s.start(now); }
// 되풀이하는 소리의 세기를 정한다. 0이면 서서히 잦아든다
function bed(k,g,soft=1.2){ if(!ctx||ctx.state!=='running') return; let l=loops[k]; if(!l){ if(g<.01||!vol) return; const s=ctx.createBufferSource(),a=ctx.createGain(); s.buffer=buffer(k,0); s.loop=true; a.gain.value=0; s.connect(a); a.connect(out); s.start(0,Math.random()*s.buffer.duration); l=loops[k]={s,a,g:-1}; } if(Math.abs(l.g-g)>.005){ l.g=g; l.a.gain.setTargetAtTime(S[k][1]*g,ctx.currentTime,soft/3); } }
// ---- 배경음악: 시대마다 으뜸음과 음계, 빠르기, 악기가 다르다. 마디마다 정해진 씨앗에서 가락을 지어 조용히 튕긴다 (같은 시대, 같은 마디는 늘 같은 가락) ----
const TUNE=[ // [으뜸음, 다섯 음, 한 박(초), 악기, 쉬는 정도]
  [57,[0,3,5,7,10],.66,'kal',.55],[60,[0,2,4,7,9],.56,'kal',.45],[62,[0,2,5,7,9],.52,'kal',.4],[55,[0,2,4,7,9],.5,'bell',.45],
  [58,[0,2,3,7,9],.46,'kal',.35],[60,[0,2,4,7,11],.44,'bell',.4],[64,[0,2,6,7,11],.54,'bell',.5]];
function bar(era,n){ const [root,sc,,ins,rest]=TUNE[era]; let s=(era*7919+n*104729+1)>>>0; const r=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; for(let i=0;i<4;i++) r();
  const deg=d=>root+sc[((d%5)+5)%5]+12*Math.floor(d/5), home=[0,3,2,4][n%4], out=[[0,deg(home)-12,.8,'low']]; if(n%2===0) out.push([4,deg(home+2)-12,.5,'low']); if(n%8===7) return out; // 여덟 마디마다 한 마디는 숨을 고른다
  let d=home+(r()<.5?2:4); for(let b=0;b<8;b++){ if(b&&r()<rest) continue; d=Math.max(0,Math.min(9,d+Math.round((r()-.5)*3.4))); out.push([b,deg(d),b%4?.55:.9,ins]); } return out; } // [박, 음높이, 세기, 악기]
const note=(ins,n)=>{ const a=ins==='bell'?bell(n,.9):kal(n,ins==='low'?1:.6); let m=0; for(const x of a) m=Math.max(m,Math.abs(x)); for(let i=0;i<a.length;i++) a[i]*=.9/m; return a; };
let mus=null, musOn=true, barN=0, barAt=0, barEra=-1; const notes={};
// 조금 뒤에 울릴 마디를 미리 잡아 둔다. 처음 쓰는 음은 한 번에 둘씩만 만들어 화면이 멈칫하지 않게 한다
function tune(era,level=1){ if(!ctx||ctx.state!=='running') return; if(!mus){ mus=ctx.createGain(); mus.gain.value=0; mus.connect(out); } const now=ctx.currentTime; mus.gain.setTargetAtTime(musOn&&vol?.11*level:0,now,.6); if(!musOn||!vol) return;
  if(era!==barEra||barAt<now-.05){ barEra=era; barN=0; barAt=now+1.6; } if(barAt-now>1.3) return; const T=TUNE[era]||TUNE[0], L=bar(TUNE[era]?era:0,barN); let fresh=0;
  for(const [,n,,ins] of L) if(!notes[ins+n]){ if(fresh++>1) return; const a=note(ins,n), b=ctx.createBuffer(1,a.length,SR); b.copyToChannel(a,0); notes[ins+n]=b; }
  for(const [b,n,g,ins] of L){ const s=ctx.createBufferSource(), a=ctx.createGain(); s.buffer=notes[ins+n]; a.gain.value=g; s.connect(a); a.connect(mus); s.start(barAt+b*T[2]); } barAt+=8*T[2]; barN++; }
return {S,FOR,CRY,FILES,SR,TUNE,bar,note,tune,render,wake,play,bed, get music(){ return musOn; }, set music(v){ musOn=!!v; },hush(h){ if(ctx) (h?ctx.suspend():ctx.resume()).catch(()=>{}); }, get vol(){ return vol; }, set vol(v){ vol=v; session(); if(out) out.gain.setTargetAtTime(v,ctx.currentTime,.05); }, get on(){ return !!ctx&&ctx.state==='running'; }, get beds(){ return Object.fromEntries(Object.keys(loops).map(k=>[k,+loops[k].g.toFixed(2)])); }};
})();
if(typeof module!=='undefined') module.exports=Sfx;
