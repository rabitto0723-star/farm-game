// 넓은 땅의 모양과 그 위에 놓인 것들. 화면 없이도 돌아가므로 규칙(game.js), 화면(view.js), 검사(test.js)가 같이 쓴다.
const World=(()=>{
const SEA=-3.6, X0=-320, Z0=-180, SIZE=640, CELL=8, N=SIZE/CELL; // 지도 한 칸은 8
const lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{ x=Math.max(0,Math.min(1,(x-a)/(b-a))); return x*x*(3-2*x); };
const hash=(x,y)=>{ const s=Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); };
const TAB=new Float32Array(65536); for(let i=-128;i<128;i++) for(let j=-128;j<128;j++) TAB[(i&255)<<8|(j&255)]=hash(i,j);
const noise=(x,y)=>{ const i=Math.floor(x),j=Math.floor(y); let u=x-i,v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); const a=(i&255)<<8,b=((i+1)&255)<<8,c=j&255,d=(j+1)&255; return lerp(lerp(TAB[a|c],TAB[b|c],u),lerp(TAB[a|d],TAB[b|d],u),v); };
const fbm=(x,y)=>noise(x,y)*.6+noise(x*2.1,y*2.1)*.28+noise(x*4.3,y*4.3)*.12;
const hyp=Math.hypot;
function pd(P,x,z){ let d=1e9; for(let i=1;i<P.length;i++){ const a=P[i-1][0],b=P[i-1][1],u=P[i][0]-a,v=P[i][1]-b; let t=((x-a)*u+(z-b)*v)/(u*u+v*v); t=t<0?0:t>1?1:t; const p=x-a-u*t,q=z-b-v*t,s=p*p+q*q; if(s<d) d=s; } return Math.sqrt(d); }

const MESAS=[[15,-31,7.5,6.5],[-25,-19,8,8],[36,-30,9,11],[-46,-12,9,6],[52,-14,8,7], [176,322,9,13],[226,268,10,15],[212,352,8,11],[150,372,9,12],[246,316,7,17],[136,318,5,8], [52,-142,3.5,16],[29,-147,2.5,9],[196,-123,2.5,10],[-132,-109,2.5,9]];
const RIVER=[[104,84],[94,52],[88,22],[82,-8],[80,-34],[84,-70]], VALLEY=[[-66,46],[-95,62],[-122,76],[-150,62],[-176,92],[-206,108],[-192,148],[-214,176],[-232,206]], STREAM=VALLEY.map(([x,z],i)=>[x+3+(i%2)*3,z+7-(i%3)*3]), RIDGE=[[-70,262],[-40,247],[30,240],[84,250],[122,262]];
const ISLES=[[40,-128,32,6],[-120,-100,25,5],[190,-112,24,6],[-240,-104,20,5],[118,128,16,3],[286,-70,13,4],[-70,-142,10,3],[118,-150,12,4],[-302,20,11,4],[302,226,12,5],[-290,330,14,5]];
const VOLC=[235,125], LAVA=[[235,125],[229,114],[220,106],[220,98],[214,91],[214,82]], CRATER=27, POOL=[214,78,13,-.4], PEAKS=[[-190,300,34,34],[-96,300,20,20],[-150,378,26,26],[-40,340,17,17],[-222,236,22,22]];
const CAVE=[[[30,184],[30,214],[16,232],[34,250],[62,254],[84,242]],[[16,232],[-10,238],[-32,254]]], ROOMS=[[62,254,10],[-32,254,9],[16,233,8],[84,242,7]], HOLES=[[16,234,2.6],[66,257,2]]; // 천장이 뚫려 빛이 드는 곳
// 거점과 큰 공사가 서는 자리
// 섬의 바위산 [x, z, 너비, 꼭대기 높이]. 첫 번째는 돛처럼 휜 바위가 솟은 산
const TORS=[[52,-142,14,23],[29,-147,8,13],[196,-123,9,15],[-132,-109,9,14],[118,-155,5.5,8],[-247,-111,7,11],[288,-75,4.5,7]];
const inPeak=(x,z,m=0)=>z<-55&&TORS.some(([a,b,r])=>hyp(x-a,z-b)<r+m);
const SITES={ field:[-20,108], bridge:[70,22], plain:[152,6], valley:[-150,62], lake:[56,120], cave:[30,178], waste:[190,290], isle:[38,-112], light:[190,-104], ember:[178,56], snow:[-138,322], obs:[-60,392], pad:[118,34], sub:[-42,-25], moon:[132,60], mars:[156,60], grove:[212,332], calm:[175,89], memorial:[-8,76], lift:[111,48] };
const LATE=['bridge','sub','moon','mars','grove','calm','memorial','lift']; // 나중에 더한 자리: 땅을 고르지 않고 구역도 세지 않는다. 옛 저장본의 땅과 자원 자리가 바뀌지 않게
const PATHS=[[[4,24],[2.5,17],[1,13],[1.6,9.5],[12.9,9.2],[13.4,0],[13.2,-9.4],[12.3,-15.5],[10.5,-19],[8.8,-22.6],[9.2,-24.8],[10.8,-25.6,1.7],[12.8,-24.5,2.7],[15,-24.1,3.6],[17.3,-24.5,4.5],[19.3,-25.6,5.4],[20.9,-27.3,6.4],[18.9,-30.6,6.4],[15.5,-31.5,6.4]],[[1.6,9.5],[-5,9.3],[-13.1,8.2],[-13.3,-8.6],[-16,-11.8],[-18.6,-13.2,.3],[-20.7,-12.9,1.1],[-22.9,-11.9,2.1],[-25.3,-11.6,3],[-27.7,-12.1,4],[-29.8,-13.4,5],[-31.4,-15.2,6],[-32.2,-17.5,6.9],[-32.3,-19.9,7.9],[-28.7,-21.4,7.9],[-25.5,-19.5,7.9]], // 마을 땅(가로 ±12, 세로 ±8)을 둘러 가는 길. 끝은 뒷동산 두 곳을 감아 오른다 (세 번째 값은 그 자리의 높이)
  [[4,24],[-2,46],[-14,74],[-20,108],[0,140],[30,178],[30,190]],[[4,24],[30,30],[54,24],[70,22],[106,22],[128,8],[152,6],[168,24],[178,56]],[[-2,46],[-34,48],[-66,46]],VALLEY.slice(0,8),
  [[-20,108],[20,112],[56,120],[52,168],[110,196],[158,232],[190,290],[190,340]],[[0,140],[-60,180],[-108,226],[-126,270],[-138,322],[-100,360],[-60,392]],
  [[30,176],[40,174],[48,182],[48,192],[55,197],[59,202],[56,206],[50,210]]]; // 마지막은 갱도 어귀에서 산 중턱으로 오르는 길
const box=P=>[Math.min(...P.map(p=>p[0]))-3,Math.max(...P.map(p=>p[0]))+3,Math.min(...P.map(p=>p[1]))-3,Math.max(...P.map(p=>p[1]))+3], PB=PATHS.map(box);
function trail(x,z){ let d=99; for(let i=0;i<PATHS.length;i++){ const b=PB[i]; if(x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]) d=Math.min(d,pd(PATHS[i],x,z)); } return d>2?0:ss(1.15,.5,d+(noise(x*1.3,z*1.3)-.5)*.6)*(cave(x,z)<1?0:1); }

const lakeQ=(x,z)=>hyp(x-112,z-122), volcQ=(x,z)=>hyp(x-VOLC[0],z-VOLC[1]);
// 지역의 씨앗점. 가까운 쪽이 그 지역이 되고, 경계는 일그러뜨린다
const LANDS=['field','plain','valley','ember','waste','snow'], SEEDS=[[0,-10,100],[0,-40,170],[0,30,160],[0,60,190],[0,0,0],[1,125,8],[1,190,8],[1,110,60],[2,-160,50],[2,-185,140],[2,-110,80],[2,-230,90],[3,232,122],[3,225,175],[4,190,270],[4,160,350],[4,245,320],[4,120,400],[4,130,300],[5,-150,300],[5,-80,370],[5,10,380],[5,-210,370],[5,-40,320],[5,50,330]];
const B=new Float64Array(6);
function biome(x,z){ const X=x+(noise(x*.028+7,z*.028)-.5)*52+(noise(x*.11,z*.11)-.5)*12, Z=z+(noise(x*.028,z*.028+31)-.5)*52+(noise(x*.11+9,z*.11)-.5)*12; B.fill(1e9); for(const [k,a,b] of SEEDS){ const q=hyp(X-a,Z-b); if(q<B[k]) B[k]=q; }
  let m=1e9,n=1e9,w=0; for(let i=0;i<6;i++){ if(B[i]<m){ n=m; m=B[i]; w=i; } else if(B[i]<n) n=B[i]; } for(let i=0;i<6;i++) B[i]=ss(-13,13,(i===w?n:m)-B[i]); return w; }
// 동굴 통로까지의 거리. 음수면 통로 안
function cave(x,z){ if(x<-60||x>110||z<180||z>280) return 99; let d=Math.min(pd(CAVE[0],x,z),pd(CAVE[1],x,z))-3.6; for(const [a,b,r] of ROOMS) d=Math.min(d,hyp(x-a,z-b)-r); return d+(noise(x*.5,z*.5)-.5)*1.5; }
const hole=(x,z)=>HOLES.some(([a,b,r])=>hyp(x-a,z-b)<r+(noise(x,z)-.5));
const floorY=(x,z)=>1.2+(fbm(x*.2,z*.2)-.5)*.8, ceilY=(x,z,c=cave(x,z))=>floorY(x,z)+1.4+(c<-6?6:4.2)*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,c+3.6)/5.4,2)))+(noise(x*.9,z*.9)-.5)*.8;

function raw(x,z){ const h=raw0(x,z); return GRADE?grade(x,z,h):h; }
function raw0(x,z){
  const d=hyp(x/1.3,z)-13.5; // 마을 터는 평평하다
  let h=ss(0,16,d)*(fbm(x*.07+3,z*.07+9)*9-3.2);
  if(z>8) h-=ss(8,34,z)*2*(1-ss(40,70,z));
  const out=ss(55,110,hyp(x,z-10));
  if(out>0){ biome(x,z); const pl=B[1],va=B[2],em=B[3],wa=B[4],sn=B[5];
    let g=((fbm(x*.018+11,z*.018+4)-.42)*22+h*.5)*(1-.72*pl)+1.5; h=lerp(h,Math.max(g,SEA+1.7+noise(x*.1,z*.1)),out);
    if(va>0){ h=lerp(h,Math.max(h,14+fbm(x*.05,z*.05)*9),ss(.45,.95,va)*ss(90,120,hyp(x,z))); }
    const vd=x<-55&&x>-270&&z>25&&z<230?pd(VALLEY,x,z)+(noise(x*.11,z*.11)-.5)*6:99; if(vd<20){ h=lerp(h,SEA+1.1+fbm(x*.09,z*.09)*2.2,ss(19,12,vd)); const st=pd(STREAM,x,z)+(noise(x*.3,z*.3)-.5)*2; h=lerp(h,SEA-.3,ss(3.4,1.6,st)); }
    if(sn>0){ let q=4+fbm(x*.04,z*.04)*9; for(const [a,b,r,H] of PEAKS){ const d=hyp(x-a,z-b); if(d<r+6) q+=H*Math.pow(Math.max(0,1-d/r+(fbm(x*.12,z*.12)-.5)*.5),1.25); } h=lerp(h,q,sn); }
    if(wa>0){ const t=fbm(x*.024+3,z*.024+8)-ss(16,6,pd(PATHS[6],x,z))*.6; h=lerp(h,.6+fbm(x*.07,z*.07)*1.6+ss(.55,.575,t)*5+ss(.65,.675,t)*5.5,wa); }
    if(em>0||volcQ(x,z)<75){ const q=volcQ(x,z)+(fbm(x*.08,z*.08)-.5)*9; h=lerp(h,1+fbm(x*.06,z*.06)*4,em); h=Math.max(h,q<11?23+q*.75:lerp(-9,31.5,Math.pow(Math.max(0,1-(q-11)/56),1.35)+.13*ss(75,40,q))); }
    const md=pd(RIDGE,x,z); if(md<60) h+=ss(54,6,md)*(17+Math.abs(fbm(x*.045,z*.045)-.5)*76);
    const c=cave(x,z); if(c<18&&z>202) h=Math.max(h,lerp(h,17+fbm(x*.09,z*.09)*7,ss(16,8,c)*ss(202,207,z)));
    const lq=lakeQ(x,z)+(noise(x*.05,z*.05)-.5)*22; if(lq<64) h=lerp(h,-9,ss(58,42,lq));
    const rd=x>60&&x<140&&z<95?pd(RIVER,x,z):99; if(rd<11) h=lerp(h,-5.8,ss(10,4.5,rd+(noise(x*.2,z*.2)-.5)*2));
  }
  const ax=Math.abs(x), coast=-24-fbm(x*.05,2)*9+ax*.06+ss(70,300,ax)*78-ss(70,130,ax)*(fbm(x*.021,5)-.3)*52;
  h=lerp(h,-9,ss(coast+4,coast-5,z)); if(z>40||ax>200){ const e=Math.pow(Math.pow(ax/292,2.6)+Math.pow(Math.abs(z-150)/292,2.6),1/2.6)+(fbm(x*.016+40,z*.016)-.5)*.3+(noise(x*.09,z*.09)-.5)*.03; h=lerp(h,-9,ss(.985,1.03,e)); }
  for(const [a,b,r,H] of ISLES){ const q=hyp(x-a,z-b); if(q<r+8) { const j=q+(noise(x*.13,z*.13)-.5)*8,f=fbm(x*.08,z*.08),top=lerp(SEA+2.1+f,H*(.45+f),ss(.45,-.1,(z-b)/r)); h=Math.max(h,lerp(-9,SEA+1.2,ss(r*1.02,r*.8,j))+(top-SEA-1.2)*ss(r*.8,r*.5,j)); } }
  for(const [a,b,r,H] of MESAS){ if(Math.abs(x-a)>r+7||Math.abs(z-b)>r+7) continue; const q=hyp(x-a,z-b)+(fbm(x*.22,z*.22)-.5)*5; h=Math.max(h,lerp(-9,H+(fbm(x*.2,z*.2)-.5)*1.2,ss(r+2.6,r-.6,q))); }
  return h; }
// 길을 따라 땅을 다듬는다. 길 가운데의 높이를 길을 따라 완만하게(기울기 GK 이하) 잇고, 가파른 데는 깎거나 돋워 눈에 보이는 길턱을 만든다
// STEEP은 걸어 오를 수 있는 가장 가파른 기울기. 울퉁불퉁한 동굴 안에서만 예전처럼 너그럽다
// 길의 꼭짓점에 [x, z, 높이]처럼 높이를 적으면 그 사이는 적은 높이를 따른다(둔덕을 감아 오르는 길). 물과 동굴 안은 건드리지 않는다
const GK=.42, STEEP=1, steep=(x,z)=>z>180&&z<285&&cave(x,z)<2?1.7:STEEP, GB=PATHS.map(P=>box(P).map((v,i)=>v+(i%2?2:-2)));
function soft(b,k){ const n=b.length,U=b.slice(),L=b.slice(); for(let i=1;i<n;i++){ U[i]=Math.min(U[i],U[i-1]+k); L[i]=Math.max(L[i],L[i-1]-k); } for(let i=n-2;i>=0;i--){ U[i]=Math.min(U[i],U[i+1]+k); L[i]=Math.max(L[i],L[i+1]-k); } return b.map((v,i)=>(U[i]+L[i])/2); } // 기울기가 k를 넘지 않게 하는, 원래 모양에 가장 가까운 높이
let GRADE=null; GRADE=PATHS.map(P=>{ const cum=[0]; for(let i=1;i<P.length;i++) cum.push(cum[i-1]+hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const n=Math.ceil(cum[cum.length-1]),H=new Float32Array(n+2),runs=[]; let run=null, seg=1;
  for(let j=0;j<=n+1;j++){ const s=Math.min(j,cum[cum.length-1]); while(seg<P.length-1&&cum[seg]<s) seg++; const a=P[seg-1],b=P[seg],t=(s-cum[seg-1])/Math.max(1e-6,cum[seg]-cum[seg-1]),x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t),g=raw0(x,z);
    H[j]=a[2]!==undefined&&b[2]!==undefined?lerp(a[2],b[2],t):g; if(g<SEA+.6||cave(x,z)<1){ H[j]=g; run=null; } else { if(!run) runs.push(run=[j,j]); run[1]=j; } }
  for(const [a,b] of runs){ const q=soft(soft(Array.from(H.subarray(a,b+1)),GK*2),GK); H.set(q,a); } // 벼랑은 짧은 비탈로, 긴 비탈은 완만하게
  return {P,cum,H}; });
const GQ=new Float32Array(64), GS=new Float32Array(64);
function grade(x,z,h){ let sw=0,sh=0,wm=0; for(let k=0;k<GRADE.length;k++){ const b=GB[k]; if(x<b[0]||x>b[1]||z<b[2]||z>b[3]) continue; const {P,cum,H}=GRADE[k]; let d=1e9,n=0;
    for(let i=1;i<P.length;i++){ const a=P[i-1][0],c=P[i-1][1],u=P[i][0]-a,v=P[i][1]-c; let t=((x-a)*u+(z-c)*v)/(u*u+v*v); t=t<0?0:t>1?1:t; const q=hyp(x-a-u*t,z-c-v*t); if(q<5.2){ GQ[n]=q; GS[n++]=cum[i-1]+t*(cum[i]-cum[i-1]); if(q<d) d=q; } }
    if(d<4.4){ let s=0,e=0; for(let i=0;i<n;i++){ const w=ss(d+.8,d,GQ[i]); s+=w*GS[i]; e+=w; } s/=e; // 굽이 안쪽에서 가까운 구간이 바뀔 때 높이가 뚝 끊기지 않게 섞는다
      const j=Math.floor(s),w=ss(4.4,1.5,d); sw+=w; sh+=w*lerp(H[j],H[j+1],s-j); if(w>wm) wm=w; } }
  return sw?lerp(h,sh/sw,wm*ss(SEA+.2,SEA+1.2,h)*(cave(x,z)<1?0:1)):h; }
const POND=[-96,348,9]; // 설원의 얼어붙은 못
const PADS=[[70,22,-.8,4],[104,22,-.8,4],[POND[0],POND[1],raw(POND[0],POND[1])-.5,POND[2]],...Object.entries(SITES).filter(([k])=>!LATE.includes(k)).map(([k,[x,z]])=>[x,z,k==='cave'?1.2:Math.max(raw(x,z),SEA+1.8),8])];
// 용암: 분화구에서 흘러 기슭의 용암 호수로 떨어진다. FLOW는 [x, z, 용암 높이], 높이는 내려가기만 한다
const poolQ=(x,z)=>hyp((x-POOL[0])/1.22,z-POOL[1])-POOL[2]+(fbm(x*.16+3,z*.16)-.5)*9+(noise(x*.7,z*.7)-.5)*1.1;
const FLOW=(()=>{ const o=[],P=LAVA,c=(a,b,d,e,t)=>.5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t*t*t); let y=CRATER; for(let i=0;i<P.length-1;i++) for(let k=0;k<10;k++){ const p=[P[Math.max(0,i-1)],P[i],P[i+1],P[Math.min(P.length-1,i+2)]],t=k/10,x=c(p[0][0],p[1][0],p[2][0],p[3][0],t),z=c(p[0][1],p[1][1],p[2][1],p[3][1],t); y=poolQ(x,z)<0?POOL[3]:Math.min(y,volcQ(x,z)<12?CRATER:raw(x,z)-.35); o.push([x,z,y]); } return o; })();
const FL={d:99,y:0}; function flow(x,z){ FL.d=99; if(x<203||x>246||z<72||z>136) return FL; for(let i=1;i<FLOW.length;i++){ const a=FLOW[i-1],b=FLOW[i],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v))),d=hyp(x-a[0]-u*t,z-a[1]-v*t); if(d<FL.d){ FL.d=d; FL.y=lerp(a[2],b[2],t); } } return FL; }
const flowW=(x,z)=>2.3+(noise(x*.35,z*.35)-.5)*1.5;
const lavaD=(x,z)=>x<180||x>262||z<45||z>152?99:Math.min(poolQ(x,z),flow(x,z).d-flowW(x,z),volcQ(x,z)-10); // 용암 가장자리까지의 거리. 음수면 용암
const CRAG=[[208,81,2.4,1.5],[221,74,2,1.1],[215,70,1.5,.7],[224,82,1.6,.9]]; // 호수에 솟은 검은 바위
function surf(x,z){ let h=raw(x,z);
  if(x>180&&x<262&&z>45&&z<152){ const f=flow(x,z),w=flowW(x,z),q=poolQ(x,z),v=volcQ(x,z); if(v<12) h=lerp(h,CRATER-1.5,ss(10.8,8.6,v+(noise(x*.5,z*.5)-.5)*1.6)); if(f.d<w+5&&volcQ(x,z)>8){ h+=ss(w+5,w+1.6,f.d)*.8; h=lerp(h,Math.min(h,f.y-1),ss(w+1.3,w-.4,f.d)); }
    if(q<9){ h+=ss(9,2.4,q)*(.2+noise(x*.4,z*.4)*.9); h=lerp(h,POOL[3]-1.6,ss(2.2,-.4,q)); for(const [a,b,r,H] of CRAG) h=Math.max(h,lerp(-2,POOL[3]+H,ss(r+.7,r*.45,hyp(x-a,z-b)+(noise(x*.9,z*.9)-.5)*1.4))); } } for(const [a,b,y,r] of PADS){ if(Math.abs(x-a)<r+6&&Math.abs(z-b)<r+6){ const q=hyp(x-a,z-b); if(q<r+6) h=lerp(h,y,ss(r+5,r,q)); } } return h; }
function height(x,z){ const h=surf(x,z); if(z<180||z>280) return h; const c=cave(x,z); return c<1.3?Math.min(h,lerp(floorY(x,z),h,ss(-.1,1.2,c))):h; }
const covered=(x,z)=>{ const c=cave(x,z); return c<1.4&&surf(x,z)>ceilY(x,z,c)+.6&&!hole(x,z); };
const deck=(x,z)=>Math.abs(z-22)<1.5&&x>72&&x<102;
// 발이 닿는 높이. y는 지금 높이(동굴 안인지 그 위의 산인지 가른다)
function ground(x,z,y,bridge){ if(bridge&&deck(x,z)) return -.75; if(z>180&&z<280&&covered(x,z)&&y>ceilY(x,z)-.5) return surf(x,z); return Math.max(height(x,z),SEA+.1); }

const REGIONS={ home:['움막 들판','#8fae52'], field:['느린볕 들','#7fae4e'], plain:['바람누리 평원','#c9b458'], valley:['깊은숨 골짜기','#35694a'], lake:['달그릇 호수','#5aa7bd'], mount:['하늘지붕 산','#93847c'], waste:['붉은결 협곡','#df8f55'], ember:['잿불 화산','#5d4a4c'], isle:['흩은별 섬들','#e2cf92'], snow:['긴겨울 고원','#e8eef4'], sea:['바다','#4d93ae'] };
function region(x,z,h=surf(x,z)){
  if(z<-52&&h>SEA-1||h>SEA&&ISLES.some(([a,b,r],i)=>i>4&&hyp(x-a,z-b)<r+6)) return 'isle';
  if(lakeQ(x,z)<70) return 'lake';
  if(h<SEA&&!(x>60&&x<140&&z<95&&z>-30)&&!(x<-55&&x>-270&&z>25&&z<230&&pd(STREAM,x,z)<9)) return 'sea';
  if(hyp(x,z)<62) return 'home'; if(pd(RIDGE,x,z)<44||cave(x,z)<12) return 'mount'; if(volcQ(x,z)<62) return 'ember'; return LANDS[biome(x,z)]; }
const hot=(x,z)=>poolQ(x,z)<2.6||flow(x,z).d<flowW(x,z)+1.1||volcQ(x,z)<11.8;
// 그 자리에 들어가려면 있어야 하는 도구
function gate(x,z,y,bridge){ if(bridge&&deck(x,z)) return null; if(x>180&&x<262&&z>45&&z<152&&hot(x,z)) return 'never'; const h=height(x,z);
  if(h<SEA-.55) return lakeQ(x,z)<78||(x>60&&x<140&&z>-30&&z<100)?'raft':'ship'; // 얕은 물은 걸어서 건넌다
  if(z>200&&z<280&&y<ceilY(x,z)&&covered(x,z)) return 'torch'; if(x>140&&z>20&&z<215&&volcQ(x,z)<66) return 'suit';
  if(z>200&&hyp(x,z-10)>120){ const w=LANDS[biome(x,z)]; if(w==='snow'&&B[5]>.7&&pd(RIDGE,x,z)>30) return 'coat'; if(w==='waste'&&B[4]>.7) return 'flask'; } return null; }
const inside=(x,z,m=2)=>x>X0+m&&x<X0+SIZE-m&&z>Z0+m&&z<Z0+SIZE-m;

// 걸어서 가는 길. 물, 절벽, 막힌 것을 돌아가고, 닿지 못하면 가장 가까운 곳까지 간다. from [x,z,y], to [x,z], o {has(도구), bridge, solid(x,z,산 위인지)}
// 두 칸(2)마다 밟아 보고 사이는 0.5마다 살핀다. 동굴이 있는 곳은 안(0)과 산 위(1)를 따로 센다
let PH=null, PK=null, psig='', RD=null;
const ROAD=.6, road=(x,z)=>{ const D=SIZE/2+1,k=Math.round((z-Z0)/2)*D+Math.round((x-X0)/2); if(!RD) RD=new Uint8Array(D*D); if(!RD[k]){ let d=9; for(let i=0;i<PATHS.length;i++){ const b=PB[i]; if(x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]) d=Math.min(d,pd(PATHS[i],x,z)); } RD[k]=d<1.7?2:1; } return RD[k]===2; }; // 길 위의 걸음은 싸게 쳐서, 자동 이동이 길을 따라가게 한다
function* pathing(from,to,o){
  const M=SIZE*2+1, D=SIZE/2+1, sig=String(o.bridge)+['raft','ship','torch','flask','suit','coat'].map(o.has); if(!PH) PH=new Float32Array(M*M*2); if(!PK) PK=new Uint8Array(M*M*2); if(psig!==sig){ PK.fill(0); psig=sig; }
  const S={y:0,t:0,w:0}, step=(x,z,y)=>{ if(!inside(x,z,5)) return false; const t=z>180&&z<280&&covered(x,z)&&y>ceilY(x,z)-.5?1:0, i=(x-X0)*2, j=(z-Z0)*2, whole=Number.isInteger(i)&&Number.isInteger(j), k=whole?(j*M+i)*2+t:-1; let g,c=whole?PK[k]:0;
    if(c) g=PH[k]; else { g=ground(x,z,y,o.bridge); const n=gate(x,z,g,o.bridge); c=!n?1:n==='never'||!o.has(n)?3:n==='raft'||n==='ship'?2:1; if(whole){ PK[k]=c; PH[k]=g; } }
    S.y=g; S.t=t; S.w=c===2; return c<3&&!(hyp(x-from[0],z-from[1])>1.6&&o.solid&&o.solid(x,z,t)); };
  const walk=(ax,az,y,bx,bz,lim,n)=>{ const d=hyp(bx-ax,bz-az)/n; let c=0; for(let s=1;s<=n;s++){ const px=ax+(bx-ax)*s/n,pz=az+(bz-az)*s/n; if(!step(px,pz,y)) return -1; const q=(S.y-y)/d; if(q>steep(px,pz)+lim||lim<-.1&&(q<-1.3||S.w)) return -1; c+=d*(S.w?1.3:1)*(q>.9?4:q<-2?7:1); y=S.y; } return c; }; // 가파른 데는 되도록 피한다
  const G1=new Float32Array(D*D*2).fill(1e9), Y=new Float32Array(D*D*2), up=new Int32Array(D*D*2).fill(-1), done=new Uint8Array(D*D*2), X=k=>X0+((k>>1)%D)*2, Zz=k=>Z0+Math.floor((k>>1)/D)*2, H=[], F=[];
  const push=(k,f)=>{ let i=H.length; H.push(k); F.push(f); while(i){ const p=(i-1)>>1; if(F[p]<=f) break; H[i]=H[p]; F[i]=F[p]; i=p; } H[i]=k; F[i]=f; }, pop=()=>{ const r=H[0],k=H.pop(),f=F.pop(),n=H.length; if(n){ let i=0; for(;;){ let c=i*2+1; if(c>=n) break; if(c+1<n&&F[c+1]<F[c]) c++; if(F[c]>=f) break; H[i]=H[c]; F[i]=F[c]; i=c; } H[i]=k; F[i]=f; } return r; };
  const near=k=>hyp(X(k)-to[0],Zz(k)-to[1]), a0=Math.round((from[0]-X0)/2), b0=Math.round((from[1]-Z0)/2); // 선 자리 둘레의 칸에서 시작한다
  for(let b=b0-1;b<=b0+1;b++) for(let a=a0-1;a<=a0+1;a++){ const x=X0+a*2,z=Z0+b*2,c=walk(from[0],from[1],from[2],x,z,0,5); if(c<0) continue; const k=(b*D+a)*2+S.t; G1[k]=c; Y[k]=S.y; push(k,c+ROAD*near(k)); }
  // lost: 찍은 곳이 지금 도구로는 못 들어가는 데(물, 용암 같은 곳)면 끝까지 뒤지지 않는다. 더 가까워지지 않은 채 CUT칸을 펼치면 그때까지의 가장 가까운 곳으로 간다
  const gn=inside(to[0],to[1],5)?gate(to[0],to[1],1e3,o.bridge):'never', lost=!!gn&&(gn==='never'||!o.has(gn)), CUT=12000;
  let best=-1,bd=1e9,cnt=0,last=0; while(H.length){ if(++cnt%200===0) yield; if(lost&&cnt-last>CUT) break; const k=pop(); if(done[k]) continue; done[k]=1; const x=X(k),z=Zz(k),d=near(k); if(d<bd){ bd=d; best=k; last=cnt; } if(d<1.5) break;
    for(let e=-1;e<=1;e++) for(let a=-1;a<=1;a++){ if(!a&&!e) continue; let c=walk(x,z,Y[k],x+a*2,z+e*2,-.05,4); if(c<0) continue; if(road(x+a*2,z+e*2)) c*=ROAD; const q=k-(k&1)+(e*D+a)*2+S.t,g=G1[k]+c; if(g<G1[q]-1e-4&&!done[q]){ G1[q]=g; Y[q]=S.y; up[q]=k; push(q,g+ROAD*hyp(x+a*2-to[0],z+e*2-to[1])); } } }
  if(best<0) return null; const C=[]; for(let k=best;k>=0;k=up[k]) C.unshift([X(k),Zz(k),Y[k]]); const full=bd<1.5; if(full&&step(to[0],to[1],Y[best])) C.push([to[0],to[1],S.y]);
  const P=[]; let p=from,i=0; while(i<C.length){ let n=i; for(let q=i+1;q<Math.min(C.length,i+14);q++){ const d=hyp(C[q][0]-p[0],C[q][1]-p[1]); if(walk(p[0],p[1],p[2],C[q][0],C[q][1],-.2,Math.max(2,Math.ceil(d/.4)))>=0&&Math.abs(S.y-C[q][2])<1) n=q; } p=C[n]; P.push([p[0],p[1]]); i=n+1; } // 곧게 갈 수 있는 데는 편다
  return {P,full}; }
function path(...a){ const g=pathing(...a); let r; do r=g.next(); while(!r.done); return r.value; }

// 지도 칸마다의 지역
const cells=[], total={}; for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const r=region(X0+(i+.5)*CELL,Z0+(j+.5)*CELL); cells.push(r); total[r]=(total[r]||0)+1; }

const {nodes,pois}=typeof PLACES!=='undefined'?PLACES:(()=>{ try{ return require('./places.js'); }catch{ return {nodes:[],pois:[]}; } })();
return {STEEP,steep,GK,raw0,POND,MESAS,TORS,inPeak,ISLES,SEA,X0,Z0,SIZE,CELL,N,lerp,ss,hash,noise,fbm,pd,trail,cave,ceilY,floorY,surf,height,covered,deck,ground,region,gate,inside,path,pathing,REGIONS,SITES,VALLEY,cells,total,nodes,pois,lakeQ,volcQ,VOLC,LAVA,POOL,CRATER,FLOW,lavaD,poolQ,hole,HOLES,ROOMS,CAVE,STREAM,RIVER,RIDGE,PATHS,B,biome,hot};
})();
if(typeof module!=='undefined') module.exports=World;
