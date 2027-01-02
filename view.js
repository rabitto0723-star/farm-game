// 3D 풍경과 농장. 규칙은 모두 Farm(game.js)에 있고, 여기서는 상태를 보고 그리기만 한다.
const View = (() => {
const T=THREE, W=2, {SEA,lerp,ss,hash,noise,fbm,height,trail}=World, B=World.B;
let seedN=7, auraAt=null; const rnd=()=>{ seedN=(seedN*16807)%2147483647; return seedN/2147483647; }; // 늘 같은 풍경
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- 화면 ----
const LITE=matchMedia('(pointer:coarse)').matches; // 휴대폰과 태블릿은 가볍게 시작한다
let R,scene,cam,sun,G,tick=0,woods,beat=0,ratio=Math.min(devicePixelRatio,LITE?1.75:1.5),slow=0,tier=0,dropAt=0,grass, hemi, torch, spark;
const uni={wet:{value:0},night:{value:0},cover:{value:.35},gloom:{value:0},haze:{value:0},dusk:{value:0},flash:{value:0},fogc:{value:new T.Color()},moon:{value:new T.Vector3()},hero:{value:new T.Vector3(0,-99,0)},amt:{value:0},fall:{value:new T.Vector4()},cam:{value:new T.Vector3()},t:{value:0},snow:{value:0},aut:{value:0},sun:{value:new T.Vector3(.8,.72,-.32).normalize()},map:{value:null},focus:{value:new T.Vector2()},span:{value:46},tile:{value:new Float32Array(96)},me:{value:new T.Vector2(99,99)},rim:{value:new T.Color(0,0,0)}};
const mats={};
// 밑동은 어둡게, 가장자리는 햇빛에 빛나게. 미리 계산된 값만 써서 휴대폰에서도 가볍다
const based=(s,k,lo,hi)=>{ s.vertexShader='varying float vLy;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLy=position.y;'); s.fragmentShader='varying float vLy;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n diffuseColor.rgb*=mix(${k.toFixed(2)},1.,smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},vLy));`); };
const rimmed=(s,k)=>{ s.uniforms.uRim=uni.rim; s.fragmentShader='uniform vec3 uRim;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*uRim*(pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*${k.toFixed(2)});\n#include <opaque_fragment>`); };
function seasonal(m,k){ // 초록인 것만 가을엔 물들고 겨울엔 눈이 앉는다
  m.onBeforeCompile=s=>{ s.uniforms.uSnow=uni.snow; s.uniforms.uAut=uni.aut;
    s.fragmentShader='uniform float uSnow;uniform float uAut;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float gr=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r*.92);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.g*1.75,diffuseColor.g*.8,diffuseColor.b*.45),gr*uAut*${k.toFixed(2)});
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.80,.90)*(.55+diffuseColor.g),gr*uSnow*.82);`); based(s,.62,.02,.55); };
  return m;
}
const BRUSH=`float bh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*4375.5);}
float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}
`;
const worldPos=s=>{ s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWp=(modelMatrix*wq).xyz;'); s.fragmentShader='varying vec3 vWp;\n'+BRUSH+s.fragmentShader; };
function painted(m){ m.onBeforeCompile=s=>{ worldPos(s); s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float br=bn(vec2((vWp.x+vWp.z)*13.,vWp.y*2.2))*.6+bn(vWp.xz*5.+vWp.y*3.)*.4; diffuseColor.rgb*=.82+.36*br; diffuseColor.rgb+=vec3(.05,.02,-.01)*(br-.4);`); based(s,.74,0,.6); rimmed(s,.3); }; return m; }
function earthy(m){ m.onBeforeCompile=s=>{ worldPos(s); s.uniforms.uSnow=uni.snow; s.uniforms.uWet=uni.wet; s.uniforms.t=uni.t; s.vertexShader='attribute float aG;attribute float aH;varying float vG;varying float vH;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vG=aG;vH=aH;');
    s.fragmentShader='uniform float uSnow;uniform float uWet;uniform float t;varying float vG;varying float vH;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float br=bn(vWp.xz*1.6)*.5+bn(vWp.xz*vec2(7.,4.)+vWp.y*5.)*.5; diffuseColor.rgb*=.78+.44*br;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.95)*(.85+.2*br),vG*uSnow*.92); diffuseColor.rgb*=1.-.32*uWet;`)
      .replace('#include <opaque_fragment>',`if(vH<-.01){ float cv=smoothstep(0.,.17,-vH),ms=smoothstep(.3,1.,-vH),mn=bn(vWp.xz*2.1)*.6+bn(vWp.xz*7.)*.4; float ml=smoothstep(.42,.62,mn*.55+ms*.62-.08)*step(.31,-vH); vec3 gn=normalize(cross(dFdx(vWp),dFdy(vWp))); float fl=smoothstep(.6,.88,abs(gn.y)); ml*=fl; // 벽으로는 번지지 않는다
        outgoingLight*=mix(1.,.52,cv); outgoingLight=mix(outgoingLight,outgoingLight*vec3(.62,.95,1.12),cv);
        outgoingLight=mix(outgoingLight,mix(vec3(.02,.10,.03),vec3(.19,.40,.05),bn(vWp.xz*17.)*mn*1.7)*(.45+ms*.9),ml*.9); // 형광 이끼
        { vec2 gp=vWp.xz*vec2(.55,.8); float g1=bn(gp+vec2(t*.05,0.))*bn(gp*2.3-vec2(0.,t*.07)); float g2=bn(vWp.xz*vec2(5.,9.)+t*.12); outgoingLight+=vec3(.12,.72,.70)*smoothstep(.40,.72,g1)*smoothstep(.45,.85,g2)*(1.-ml)*1.7*smoothstep(.2,.29,-vH)*fl; } } // 젖은 바닥의 반짝임
      if(vH>.01){ vec2 cp=vWp.xz*.95+vWp.y*vec2(.5,.66); cp+=vec2(bn(cp*1.9),bn(cp*1.9+7.))*.9; float ce=abs(2.*bn(cp)-1.); float ck=smoothstep(.055,.0,ce/(1.+length(vViewPosition)*.02))*smoothstep(.4,.7,bn(vWp.xz*.33+4.)); float fl=.85+.15*sin(t*1.6+bn(vWp.xz*.25)*9.);
        outgoingLight+=(vec3(1.,.15,.015)*vH*vH*.62*(.4+1.1*br)+vec3(1.,.36,.05)*ck*smoothstep(.05,.5,vH)*1.5)*fl; }\n#include <opaque_fragment>`); }; return m; }
// 잎 뭉치: 구름처럼 겹친 잎 카드. 법선은 뭉치 중심에서 바깥으로 두어 부드럽게 빛을 받는다
function leafy(m){ m.onBeforeCompile=s=>{ s.uniforms.uSnow=uni.snow; s.uniforms.uAut=uni.aut; s.uniforms.t=uni.t;
    s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=sin(t*1.3+position.y*2.+position.z*3.)*.035*max(position.y-.6,0.);transformed.z+=cos(t*1.1+position.x*3.)*.025*max(position.y-.6,0.);');
    s.fragmentShader='uniform float uSnow;uniform float uAut;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n if(length(vViewPosition)<2.6*(.55+.45*fract(sin(dot(floor(gl_FragCoord.xy*.5),vec2(12.99,78.2)))*43758.5))) discard;').replace('#include <color_fragment>',`#include <color_fragment>
      float g=diffuseColor.g; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g*1.9,g*.82,g*.16),uAut*.85); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.94)*(.5+g),uSnow*.8);`); }; return m; }
// 털: 몸을 따라 흐르는 결과 햇빛에 빛나는 가장자리
function furry(m){ m.onBeforeCompile=s=>{ s.vertexShader='varying vec3 vLp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLp=position;');
    s.fragmentShader='varying vec3 vLp;\n'+BRUSH+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fr=bn(vec2(vLp.x*16.+vLp.y*9.,(vLp.y-vLp.x*.3)*52.+vLp.z*46.))*.55+bn(vLp.xy*11.+vLp.z*7.)*.45; diffuseColor.rgb*=.80+.42*fr;`)
      .replace('#include <opaque_fragment>','float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); outgoingLight+=diffuseColor.rgb*vec3(1.,.82,.52)*rim*.75;\n#include <opaque_fragment>'); }; return m; }
function leafTexture(){ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d');
  for(let i=0;i<150;i++){ const a=rnd()*6.283,d=Math.sqrt(rnd())*104,l=205+rnd()*50; x.save(); x.translate(128+Math.cos(a)*d,128+Math.sin(a)*d); x.rotate(rnd()*6.283); x.fillStyle=`rgb(${l},${l},${l*.94})`; x.beginPath(); x.ellipse(0,0,17,7.5,0,0,6.283); x.fill(); x.restore(); }
  x.fillStyle='#fff'; x.fillRect(0,0,12,12); const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; return t; }
function canopy(blobs,cards,dark,light,berries=[]){ // blobs [x,y,z,반지름]
  const pos=[],nor=[],uv=[],cl=[],a=new T.Color(dark),b=new T.Color(light),c=new T.Color(),v=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
  const top=Math.max(...blobs.map(o=>o[1]+o[3])),low=Math.min(...blobs.map(o=>o[1]-o[3]));
  const put=(p,m,U,V,k=1)=>{ pos.push(p.x,p.y,p.z); nor.push(m.x,m.y,m.z); uv.push(U,V); c.copy(a).lerp(b,ss(0,1,(p.y-low)/(top-low))*.75+.25*Math.max(0,m.y)); cl.push(c.r*k,c.g*k,c.b*k); };
  const S=base.blob.attributes.position;
  for(const [x,y,z,r] of blobs){ for(let i=0;i<S.count;i++){ n.fromBufferAttribute(S,i).normalize(); v.copy(n).multiplyScalar(r*.86); v.x+=x; v.y+=y; v.z+=z; put(v,n.clone(),.02,.98,.72); }
    for(let i=0;i<cards;i++){ const h=1-2*(i+.5)/cards,w=Math.sqrt(1-h*h),f=i*2.39996; n.set(Math.cos(f)*w,h,Math.sin(f)*w); const o=n.clone().multiplyScalar(r*(.86+rnd()*.22)).add(new T.Vector3(x,y,z)); 
      q.setFromUnitVectors(new T.Vector3(0,0,1),n.clone().add(new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(1.3)).normalize()); const z0=r*(.62+rnd()*.3),k=.86+rnd()*.28;
      for(const [i1,j1] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) put(v.set(i1*z0*.5,j1*z0*.5,0).applyQuaternion(q).add(o),n,(i1+1)/2,(j1+1)/2,k); } }
  for(const [x,y,z,r,cc] of berries){ c.set(cc); for(let i=0;i<S.count;i++){ n.fromBufferAttribute(S,i).normalize(); pos.push(x+n.x*r,y+n.y*r,z+n.z*r); nor.push(n.x,n.y,n.z); uv.push(.02,.98); cl.push(c.r,c.g,c.b); } }
  const g=new T.BufferGeometry(); for(const [k,d,w] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',cl,3]]) g.setAttribute(k,new T.Float32BufferAttribute(d,w)); return g; }
const base={}, col=new T.Color();
function shapes(){
  base.box=new T.BoxGeometry(1,1,1); base.cyl=new T.CylinderGeometry(.5,.5,1,12); base.cone=new T.ConeGeometry(.5,1,12); base.sph=new T.IcosahedronGeometry(.5,2);
  base.tap=new T.CylinderGeometry(.32,.5,1,10); base.blob=new T.IcosahedronGeometry(.5,1); base.dome=new T.SphereGeometry(.5,18,8,0,Math.PI*2,0,Math.PI/2); base.rock=new T.IcosahedronGeometry(.5,0); base.tor=new T.TorusGeometry(.5,.06,6,28);
  base.pyr=new T.ConeGeometry(.7071,1,4); base.pyr.rotateY(Math.PI/4);
  base.roof=new T.BoxGeometry(1,1,1); const p=base.roof.attributes.position; for(let i=0;i<p.count;i++) if(p.getY(i)>0) p.setX(i,0); base.roof.computeVertexNormals();
  base.hex=new T.CylinderGeometry(.5,.5,1,6); base.fdome=new T.SphereGeometry(.5,12,4,0,Math.PI*2,0,Math.PI/2);
  for(const k in base) if(base[k].index) base[k]=base[k].toNonIndexed();
  base.pyr.computeVertexNormals(); base.rock.computeVertexNormals(); base.hex.computeVertexNormals(); base.fdome.computeVertexNormals();
}
// 조각 [모양,색,x,y,z,sx,sy,sz,ry,rz] 여러 개를 한 덩어리로. 색 앞의 *는 빛나는 조각
function tiled(parts){ // 지붕을 한 장씩 얹은 기와로
  return parts.flatMap(p=>{ if(p[0]!=='roof'||p[8]) return [p]; const [,c,x,y,z,a,b,d]=p,ang=Math.atan2(b,a/2),L=Math.hypot(a/2,b),n=Math.max(4,Math.round(d*4)),o=[p,['box',c,x,y+b/2+.03,z,.12,.08,d*1.04]];
    for(const s of [-1,1]) for(let r=0;r<4;r++) for(let k=0;k<n;k++){ const t=(r+.45)/4,j=.8+hash(k*3+r,s*7+a)*.45; col.set(c).multiplyScalar(j); o.push(['box','#'+col.getHexString(),x+s*(a/2)*(1-t)*1.03,y-b/2+b*t+.035,z-d/2+(k+.5)*d/n,L/4*1.35,.05,d/n*.95,0,-s*(ang-.09)]); }
    return o; }); }
function merge(parts){
  const pos=[],nor=[],cl=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),nm=new T.Matrix3();
  for(const [s,c,x,y,z,a,b,d,ry=0,rz=0,rx=0] of parts){ const g=base[s]; m.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),new T.Vector3(a,b,d)); nm.getNormalMatrix(m); col.set(c);
    const P=g.attributes.position,N=g.attributes.normal;
    for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i); const k=.82+.3*(v.y+.5); v.applyMatrix4(m); pos.push(v.x,v.y,v.z); v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize(); nor.push(v.x,v.y,v.z); cl.push(col.r*k,col.g*k,col.b*k); } }
  const o=new T.BufferGeometry(); o.setAttribute('position',new T.Float32BufferAttribute(pos,3)); o.setAttribute('normal',new T.Float32BufferAttribute(nor,3)); o.setAttribute('color',new T.Float32BufferAttribute(cl,3)); return o;
}
const cache={};
// 몸으로 막히는 덩어리 뽑기: 모양 목록의 곧게 선 조각을 원으로 바꾼다 [x,z,반지름,아래,위]. 긴 상자는 원 여러 개로 잇는다
function hardOf(p){ const o=[]; for(const [s,,x,y,z,a,b,d,ry=0,rz=0,rx=0] of p){ if(s==='tor'||s==='fdome'||Math.abs(rz)>.5||Math.abs(rx)>.5) continue; const w=Math.min(a,d), l=Math.max(a,d), n=l>w*1.6?Math.min(40,Math.ceil(l*2/w)):1, ux=a>d?Math.cos(ry):Math.sin(ry), uz=a>d?-Math.sin(ry):Math.cos(ry); for(let i=0;i<n;i++){ const t=n>1?(i/(n-1)-.5)*(l-w):0; o.push([x+ux*t,z+uz*t,w/2,y-b/2,y+b/2]); } } return o; }
function model(key,parts,mat='solid'){
  const c=cache[key]||(cache[key]=(()=>{ const p=typeof parts==='function'?parts():parts; const a=p.filter(x=>x[1][0]!=='*'), b=p.filter(x=>x[1][0]==='*').map(x=>[x[0],x[1].slice(1),...x.slice(2)]); return [a.length&&merge(a),b.length&&merge(b),hardOf(p)]; })());
  const g=new T.Group(); g.userData.hard=c[2];
  if(c[0]){ const m=new T.Mesh(c[0],mats[mat]); m.castShadow=m.receiveShadow=true; g.add(m); }
  if(c[1]) g.add(new T.Mesh(c[1],mats.glow));
  return g;
}

// ---- 건물 모양 ----
const S='#a9a3a6', D='#6d5a4c', WD='#8a5d3b', TH='#c7a35a', MUD='#c99a6b', BR='#b5573f', RF='#a5472f', IR='#59646f', WH='#ece6df', GL='#8fd0d8', LIT='*#ffd98a', NEO='*#8ff5e0';
const pane=(x,y,z,r=.2)=>[['cyl','#7a3f22',x,y,z,r*1.5,.06,r*1.5,0,0,1.571],['cyl',LIT,x,y,z+.02,r*1.1,.06,r*1.1,0,0,1.571],['box','#7a3f22',x,y,z+.05,r*1.1,.03,.03],['box','#7a3f22',x,y,z+.05,.03,r*1.1,.03]];
const barrel=(x,z,y=0,s=1)=>[['cyl','#b5602f',x,y+.17*s,z,.26*s,.34*s,.26*s],['cyl','#6d6a63',x,y+.08*s,z,.275*s,.03,.275*s],['cyl','#6d6a63',x,y+.26*s,z,.275*s,.03,.275*s],['cyl','#d08a4a',x,y+.345*s,z,.22*s,.01,.22*s]];
const ring=(n,r,f)=>[...Array(n)].map((_,i)=>f(Math.cos(i/n*6.283)*r,Math.sin(i/n*6.283)*r,i));
const win=(xs,ys,z,c=LIT,w=.14,h=.2)=>xs.flatMap(x=>ys.map(y=>['box',c,x,y,z,w,h,.04]));
// 나무 뼈대를 드러낸 벽과 박공지붕 (중세풍)
const TB='#8a5a3a', PL='#f0e2c0', SLATE='#6f8fc0', TILE='#b85a3c';
const tframe=(w,h,d,y0=.1,pl=PL)=>[['box',pl,0,y0+h/2,0,w,h,d],...[-1,1].flatMap(a=>[-1,1].map(b=>['box',TB,a*w/2,y0+h/2,b*d/2,.13,h+.04,.13])),
  ...[-1,1].flatMap(b=>[['box',TB,0,y0+h,b*d/2,w+.12,.12,.14],['box',TB,0,y0+.04,b*d/2,w+.1,.1,.13],['box',TB,-w*.3,y0+h*.5,b*(d/2+.01),.07,h*.95,.05,0,.5],['box',TB,w*.3,y0+h*.5,b*(d/2+.01),.07,h*.95,.05,0,-.5]]),
  ...[-1,1].flatMap(a=>[['box',TB,a*w/2,y0+h,0,.14,.12,d+.12],['box',TB,a*(w/2+.01),y0+h*.5,0,.05,h*.95,.07,0,0,.5]])];
const gable=(c,w,b,d,y0,wall=PL)=>{ const ang=Math.atan2(b,w/2),L=Math.hypot(w/2,b); return [['roof',c,0,y0+b/2,0,w,b,d],['roof',wall,0,y0+b*.4,0,w*.8,b*.8,d+.03,1e-4],['box',TB,0,y0+.03,d/2+.03,w*.8,.09,.05],['box',TB,0,y0+.03,-d/2-.03,w*.8,.09,.05],
  ...[-1,1].flatMap(z=>[-1,1].map(s=>['box',TB,s*w/4*1.04,y0+b/2+.06,z*(d/2+.03),L*1.12,.13,.15,0,-s*ang]))]; };
const door=(x,y,z,w=.34,h=.6)=>[['box',TB,x,y+h/2,z,w+.12,h+.06,.05],['cyl',TB,x,y+h,z,w+.12,.05,w+.12,0,0,1.571],['box','#a8703f',x,y+h/2,z+.02,w,h,.05],['cyl','#a8703f',x,y+h,z+.02,w,.05,w,0,0,1.571],...[-1,0,1].map(i=>['box','#8f5c30',x+i*w/3.2,y+h/2,z+.05,.025,h,.02]),['sph','#3a2a26',x+w*.3,y+h*.5,z+.06,.05,.05,.04]];
const sash=(x,y,z,w=.26,h=.3)=>[['box',TB,x,y,z,w+.12,h+.12,.05],['box',LIT,x,y,z+.02,w,h,.05],['box',TB,x,y,z+.05,w,.03,.02],['box',TB,x,y,z+.05,.03,h,.02],['box',TB,x,y-h/2-.07,z+.04,w+.2,.05,.1]];
const pennant=(x,y,z,s=1)=>[['cyl','#6d4a34',x,y+.3*s,z,.05,.6*s,.05],['sph','#f0c040',x,y+.62*s,z,.1,.1,.1],['box','#c8362c',x+.36*s,y+.46*s,z,.7*s,.24*s,.03],['box','#c8362c',x+.82*s,y+.5*s,z,.26*s,.1*s,.03],['box','#c8362c',x+.82*s,y+.4*s,z,.26*s,.1*s,.03],['box','#f0c040',x+.36*s,y+.36*s,z,.7*s,.04*s,.04],['sph','#f0c040',x+.3*s,y+.47*s,z,.13*s,.13*s,.05]];
const ART={
  hut:()=>[['cone','#a87f3a',0,.5,0,1.66,1,1.66],['cone','#c4994a',0,.8,0,1.3,.9,1.3],['cone','#d8b05c',0,1.1,0,.9,.8,.9],...[[.8,.06,'#d2a552'],[.62,.4,'#dcb566'],[.42,.74,'#c09244']].flatMap(([R,y,c],k)=>ring(26-k*6,R,(x,z,i)=>['cone',i%2?c:'#b88a3e',x*.97,y+.1,z*.97,.13,.3,.13,0,0])),['box','#3a2a22',0,.3,.68,.34,.56,.2],['tap',WD,-.24,.32,.76,.08,.66,.08],['tap',WD,.24,.32,.76,.08,.66,.08],['tap',WD,0,.65,.77,.08,.64,.08,0,1.571],['cyl',WD,-.08,1.58,0,.05,.5,.05,0,.35],['cyl',WD,.08,1.58,0,.05,.5,.05,0,-.35],...barrel(.72,.62)],
  fire:()=>[...ring(8,.42,(x,z)=>['rock',S,x,.09,z,.24,.2,.24]),['cyl',WD,0,.14,0,.12,.7,.12,.3,1.4],['cyl',WD,0,.16,0,.12,.7,.12,1.8,1.4],['cone','*#ff9a3c',0,.42,0,.34,.62,.34],['cone','*#ffe08a',0,.36,0,.18,.42,.18],['cyl',WD,-.65,.45,0,.07,.9,.07],['cyl',WD,.65,.45,0,.07,.9,.07],['cyl',WD,0,.88,0,.05,1.4,.05,0,1.571]],
  house:()=>[...[[-.55,-.5],[.55,-.5],[-.55,.5],[.55,.5]].map(([x,z])=>['tap','#a5532a',x,.35,z,.13,.9,.13]),['cyl','#8a4a28',0,.42,0,1.66,.08,1.66],['cyl','#d98243',0,.84,0,1.34,.8,1.34],...ring(14,.67,(x,z,i)=>['box',i%2?'#c96f35':'#e29352',x,.84,z,.26,.8,.05,-i/14*6.283+1.571]),['dome','#c4531f',0,1.16,0,1.95,1.05,1.95],['cyl','#e39a55',0,1.17,0,1.98,.07,1.98],...ring(9,.72,(x,z,i)=>['box',i%2?'#d96a30':'#b84a1c',x,1.4,z,.34,.06,.34,-i/9*6.283,-.75]),['cyl','#e39a55',0,1.4,.72,.44,.24,.44,0,0,1.571],...pane(0,1.4,.86,.2),['box','#f3e2b8',0,.76,.67,.3,.56,.06],['cyl','#f3e2b8',0,1.03,.67,.3,.06,.3,0,0,1.571],['sph','#7a3f22',.08,.76,.71,.05,.05,.05],...pane(-.42,.9,.56,.15),...pane(.42,.9,.56,.15),...[0,1,2].map(i=>['box','#8a4a28',0,.34-i*.13,.88+i*.1,.5,.05,.16]),...barrel(-.75,.75),['tap','#8c5a40',.4,1.7,-.3,.2,.6,.2]],
  kiln:()=>[['dome','#b06a4a',0,0,0,1.4,2,1.4],['cyl','#8f5139',0,1.05,0,.4,.5,.4],['box','#2c1c18',0,.28,.62,.44,.5,.2],['box','*#ff8a3c',0,.2,.7,.3,.26,.1],...[0,1,2].map(i=>['box',BR,.7,.1+i*.13,.55,.4,.12,.22,i*.2])],
  pen:()=>[...[-.8,-.27,.27,.8].flatMap(a=>[['box',WD,a,.3,.8,.09,.6,.09],['box',WD,a,.3,-.8,.09,.6,.09],['box',WD,.8,.3,a,.09,.6,.09],['box',WD,-.8,.3,a,.09,.6,.09]]),['box',WD,0,.4,.8,1.6,.08,.05],['box',WD,0,.4,-.8,1.6,.08,.05],['box',WD,.8,.4,0,.05,.08,1.6],['box',WD,-.8,.4,0,.05,.08,1.6]],
  flowers:()=>[...[[-.5,-.55],[.1,-.15],[-.3,.35],[.45,.6]].map(([x,z],i)=>['cyl',i%2?'#d9d0bd':'#c9bfa8',x,.04,z,.62,.08,.5,i]),...[[-.8,.1,'#ff8fb8'],[.75,-.55,'#ffd84a'],[.8,.15,'#fff2f6'],[-.75,-.75,'#c89aff'],[-.1,.8,'#ff9a5a'],[.3,-.8,'#ff8fb8'],[-.8,.75,'#ffd84a']].flatMap(([x,z,c])=>[['cyl','#4f9150',x,.12,z,.04,.24,.04],['blob',c,x,.28,z,.2,.14,.2]])],
  fence:()=>[...[-.9,0,.9].map(x=>['box',WD,x,.42,0,.13,.84,.13]),['box','#b98a5a',0,.58,0,1.98,.1,.07],['box','#b98a5a',0,.3,0,1.98,.1,.07]],
  fence2:()=>[...[-.9,0,.9].map(z=>['box',WD,0,.42,z,.13,.84,.13]),['box','#b98a5a',0,.58,0,.07,.1,1.98],['box','#b98a5a',0,.3,0,.07,.1,1.98]],
  bench:()=>[['box','#b98a5a',0,.36,.04,1.2,.07,.4],['box','#b98a5a',0,.66,-.17,1.2,.3,.06],...[-.5,.5].flatMap(x=>[['box',WD,x,.18,.18,.08,.36,.08],['box',WD,x,.4,-.18,.08,.8,.08]])],
  lamp:()=>[['cyl','#3a3a44',0,.08,0,.3,.16,.3],['cyl','#3a3a44',0,1.05,0,.07,2,.07],['box','#3a3a44',0,2.1,0,.3,.06,.3],['box','*#ffd98a',0,2.28,0,.22,.3,.22],['pyr','#3a3a44',0,2.5,0,.36,.16,.36]],
  well:()=>[['cyl',S,0,.28,0,1,.56,1],['cyl','#5fa3b5',0,.5,0,.76,.14,.76],['cyl',WD,-.45,.8,0,.09,1.1,.09],['cyl',WD,.45,.8,0,.09,1.1,.09],['roof',RF,0,1.45,0,.9,.4,1.25,1.571],['cyl',WD,0,1.05,0,.06,.9,.06,0,1.571]],
  hotbed:()=>[['box',WD,0,.12,0,1.56,.24,1.3],['roof',TH,0,.52,0,1.7,.6,1.4],['box','#3f2a20',0,.3,.66,.9,.3,.06],...[-.5,0,.5].map(x=>['sph','#5f9f4a',x,.26,.7,.26,.3,.18])],
  scare:()=>[['cyl',WD,0,.7,0,.09,1.4,.09],['cyl',WD,0,.98,0,.07,1.1,.07,0,1.571],['box','#b8564a',0,.86,0,.5,.55,.24],['sph',TH,0,1.36,0,.36,.36,.36],['cone','#8a6a36',0,1.6,0,.62,.35,.62]],
  forge:()=>[['box','#9d978f',-.1,.5,-.1,1.4,1,1.2],...[[-.8,.5],[.6,.5],[-.8,-.7],[.6,-.7]].map(([x,z])=>['box',TB,x,.52,z,.13,1.04,.13]),...ring(9,.5,(x,z,i)=>['box',i%2?'#8a857c':'#b0aba0',-.1+x*1.3,.2+(i%4)*.2,.51,.26,.14,.03]),['roof',TILE,-.1,1.32,-.1,1.74,.7,1.5],...[-1,1].map(z=>['box',TB,-.1,1,-.1+z*.76,1.5,.1,.06]),['box','#8f8a80',.55,1.4,-.35,.36,1.5,.36],['box','#a8a398',.55,2.17,-.35,.44,.08,.44],['box','#2c1c18',-.1,.38,.5,.6,.6,.06],['box','*#ff8a3c',-.1,.28,.54,.44,.34,.04],['box',IR,.68,.28,.62,.4,.2,.2],['box',WD,.68,.1,.62,.24,.2,.2]],
  mill:()=>[['tap','#b9b4a8',0,.95,0,1.5,1.9,1.5],...[0,1,2,3].flatMap(r=>ring(7,.6-r*.05,(x,z,i)=>['box',(i+r)%2?'#9a958a':'#cfcabd',x,.22+r*.44,z,.22,.13,.06,-(i/7*6.283)+1.571])),['cyl','#a8a398',0,1.93,0,1.16,.14,1.16],...ring(8,.54,(x,z)=>['box','#b9b4a8',x,2.06,z,.16,.16,.16]),['cone','#5878a8',0,2.55,0,1.36,1.1,1.36],['cone','#6a8cbc',0,2.75,0,.9,.8,.9],...pennant(0,3.05,0,.7),...door(0,.02,.7,.3,.56),...sash(0,1.25,.56,.16,.22).filter((p,i)=>i<2),...[0,1,2,3].map(i=>['box','#e2d2b0',Math.cos(i*1.571+.4)*.52,1.5+Math.sin(i*1.571+.4)*.52,.74,.9,.2,.04,0,i*1.571+.4]),['cyl',WD,0,1.5,.66,.14,.24,.14,0,0,1.571]],
  nursery:()=>[['box',D,0,.1,0,1.6,.2,1.6],...[-.5,0,.5].flatMap(x=>[-.5,0,.5].map(z=>['cone',x===z?'#7fae4a':'#4f9150',x,.5,z,.36,.65,.36]))],
  shouse:()=>[['box','#a89c8e',0,.07,0,1.6,.14,1.36],...tframe(1.44,.92,1.2,.14),...gable(SLATE,1.9,1.25,1.62,1.06),...door(-.3,.14,.61),...sash(.36,.6,.61),...sash(0,1.5,.83,.2,.26),['box',TB,0,1.06,.62,1.56,.1,.06],['box',PL,.52,1.52,-.1,.46,.36,.42],['roof',SLATE,.56,1.82,-.1,.56,.3,.62,1.571],['box',TB,.76,1.52,-.1,.04,.3,.3],['box',LIT,.78,1.52,-.1,.03,.2,.2],['box',TB,.52,1.34,-.1,.5,.06,.46],['box','#8f8a80',-.42,1.9,-.4,.3,.9,.3],['box','#a8a398',-.42,2.36,-.4,.38,.08,.38],...barrel(.92,.5),['box','#c9955a',-.86,.2,.42,.36,.26,.36],['box','#b8824a',-.86,.36,.42,.42,.06,.42]],
  bloom:()=>[['cyl',D,0,.8,0,1.1,1.6,1.1],['cone','#7d4a3a',0,1.75,0,1.1,.9,1.1],['cyl',D,0,2.1,0,.5,.5,.5],['box','*#ff7a2c',0,.35,.53,.42,.42,.1],['box',IR,.72,.16,.5,.36,.3,.5],['rock','#3a3a42',-.68,.16,.55,.5,.36,.5]],
  loom:()=>[...tframe(1.46,.86,1.08,.06,'#ead9b4'),...gable(TILE,1.84,.72,1.4,.92,'#ead9b4'),...door(-.42,.06,.55,.26,.5),...['#c85f74','#e4b04a','#6d86c4'].map((c,i)=>['box',c,.02+i*.26,.5,.6,.2,.6,.04]),['box',TB,.28,.84,.62,.86,.05,.05],...sash(0,1.24,.72,.18,.2)],
  carp:()=>[...[[-.7,-.5],[.7,-.5],[-.7,.35],[.7,.35]].map(([x,z])=>['box',TB,x,.55,z,.12,1.1,.12]),['box',TB,0,1.08,-.5,1.5,.1,.1],['box',TB,0,1.08,.35,1.5,.1,.1],['roof',TILE,0,1.42,-.08,1.8,.6,1.2],['box','#ead9b4',0,.55,-.5,1.3,1,.06],['box','#a8703f',-.1,.42,0,1,.08,.5],['box',TB,-.5,.2,0,.08,.4,.4],['box',TB,.3,.2,0,.08,.4,.4],['cyl','#8a5d3b',-.1,.56,0,.2,.9,.2,0,0,1.571],['box',IR,.1,.74,0,.5,.22,.02],['box',WD,.38,.8,0,.12,.1,.05],...[0,1,2,3].map(i=>['box',i%2?'#d8b27a':'#c9955a',.55,.06+i*.07,.62,.6,.06,.22,i*.12]),...[[-.6,.62],[-.38,.62],[-.49,.8]].map(([x,z],i)=>['cyl','#8a5d3b',x,i>1?.3:.12,.62,.22,.5,.22,1.571,0,1.571]),['cyl','#d8b27a',-.6,.12,.875,.18,.01,.18,0,0,1.571],['cyl','#d8b27a',-.38,.12,.875,.18,.01,.18,0,0,1.571]],
  compost:()=>[['box',WD,0,.25,0,1.4,.5,1.4],['sph','#5a4030',0,.5,0,1.2,.6,1.2],['sph','#7f9b45',.25,.74,.1,.3,.16,.3],['sph','#c98a45',-.25,.72,.2,.22,.14,.22]],
  factory:()=>[['box',BR,0,.6,.1,1.7,1.2,1.3],...[-.55,0,.55].map(x=>['roof','#6b6470',x,1.4,.1,.56,.42,1.3]),['cyl','#7d4a3a',-.55,1.7,-.62,.32,2.6,.32],['cyl','#7d4a3a',.1,1.5,-.62,.28,2.2,.28],...win([-.6,-.2,.2,.6],[.55],.76,LIT,.24,.4)],
  steam:()=>[['box',IR,0,.3,0,1.5,.6,1.2],['cyl','#7a4a36',-.2,.85,0,.7,1.3,.7,0,1.571],['cyl',IR,.6,1.3,0,.24,1.4,.24],['tor','#c08a3a',-.1,.75,.62,1.1,1.1,1],['rock','#7c5d58',.6,.2,.68,.4,.34,.4]],
  apt:()=>[['box',BR,0,1.05,0,1.5,2.1,1.2],['box','#d9cfc4',0,2.14,0,1.6,.12,1.3],...win([-.5,-.17,.17,.5],[.5,1.05,1.6],.61),['box',D,.45,2.4,-.2,.24,.5,.24]],
  plant:()=>[-.5,.3].flatMap(z=>[['box','#2f4f86',0,.62,z,1.6,.06,.66,0,0,.6],['box','*#5f8fd8',0,.655,z,1.4,.02,.04,0,0,.6],['cyl',IR,-.5,.3,z,.08,.6,.08],['cyl',IR,.5,.3,z,.08,.6,.08]]).concat([['box',WH,.6,.25,.78,.34,.5,.24]]),
  refinery:()=>[['cyl',WH,-.42,.6,.2,.8,1.2,.8],['dome',WH,-.42,1.2,.2,.8,.4,.8],['cyl',IR,.45,1.1,-.2,.34,2.2,.34],['cyl',IR,.72,.8,.35,.24,1.6,.24],['cone','*#ffa040',.45,2.4,-.2,.22,.5,.22],['cyl','#d08a3a',.1,.9,.1,.08,1,.08,0,1.571]],
  fab:()=>[['box',WH,0,.5,0,1.7,1,1.4],['box','#9fb4bd',0,1.1,-.2,1.3,.25,.8],['box',NEO,0,.62,.71,1.4,.14,.04],['cyl',IR,.5,1.4,-.3,.2,.5,.2],['cyl',IR,.1,1.4,-.3,.2,.5,.2]],
  green:()=>[['box',WH,0,.08,0,1.7,.16,1.5],['box',GL,0,.5,0,1.5,.75,1.3],['roof','#bfe6e6',0,1.1,0,1.6,.5,1.4],...[-.75,-.25,.25,.75].map(x=>['box',WH,x,.5,.66,.05,.8,.05]),...[-.5,0,.5].map(x=>['sph','#5f9f4a',x,.4,.6,.34,.4,.2])],
  tower:()=>[['box','#8fb3c4',0,1.9,0,1.1,3.8,1.1],['box',WH,-.4,2.1,-.3,.7,4.2,.6],...win([-.35,-.1,.15,.4],[.5,1,1.5,2,2.5,3,3.5],.56,LIT,.15,.22),['cyl',IR,-.4,4.5,-.3,.05,.7,.05]],
  helio:()=>[['cyl',WH,0,.15,0,1.9,.3,1.9],['cyl','#8a8698',0,.9,0,1.2,1.2,1.2],['sph','*#ffe9a0',0,1.9,0,1.5,1.5,1.5],['tor',WH,0,1.9,0,1.9,1.9,.7,0,0,1.571],...ring(3,1.35,(x,z)=>['cyl',IR,x,.8,z,.16,1.3,.16])],
  redhouse:()=>[['box','#c8603c',0,.3,0,3.4,.6,2.6],['cyl','*#dff6ff',0,.6,0,2.6,3.2,2.6,0,1.571],['box','#a8482c',0,.62,0,3.1,.06,2.3],...[-1,0,1].flatMap(e=>[['sph','#4f9e4a',e,.95,-.4,.6,.6,.6],['sph','#ff6a4a',e+.2,1,.3,.24,.24,.24],['sph','#ffb04a',e-.2,.8,.6,.3,.26,.3]])],
  tidal:()=>[['cyl',WH,0,.15,0,1.9,.3,1.9],['tor','#3b3550',0,.32,0,1.7,1.7,.7,0,0,1.571],['cyl','#6fb7c9',0,1,0,1,1.4,1],...[0,1,2].map(i=>['box','#9fe8ff',0,1.9,0,2.6,.08,.44,i*2.094]),['sph','*#9fe8ff',0,1.95,0,.5,.5,.5],...ring(3,1.3,(x,z)=>['sph','*#9fe8ff',x,.45,z,.26,.26,.26])],
  fusion:()=>[['cyl',WH,0,.15,0,1.8,.3,1.8],['tor','#6fb7c9',0,.8,0,1.5,1.5,4,0,0,1.571],['sph',NEO,0,.8,0,.75,.75,.75],...ring(4,.72,(x,z)=>['box',WH,x,.6,z,.2,1.2,.2])],
  drone:()=>[['cyl',WH,0,.4,0,1.5,.8,1.5],['cyl','#4a5f70',0,.83,0,1.3,.06,1.3],['tor',NEO,0,.88,0,.9,.9,1,0,0,1.571],...ring(3,.5,(x,z,i)=>['box','#e0719a',x,1.3+i*.35,z,.34,.08,.34]),...ring(3,.5,(x,z,i)=>['box',NEO,x,1.36+i*.35,z,.5,.03,.06])],
  starbed:()=>[['cyl',WH,0,.1,0,1.9,.2,1.9],['cyl','#3a8f6a',0,.22,0,1.6,.06,1.6],...ring(7,.55,(x,z,i)=>['cone','#9ff0c8',x,.5+(i%3)*.08,z,.22,.6+(i%2)*.2,.22]),['cyl',WH,0,.9,0,.1,1.5,.1],['sph','*#c8b8ff',0,1.75,0,.34,.34,.34],['tor',NEO,0,1.75,0,.9,.9,.5,0,0,1.571]],
  dome:()=>[['cyl',WH,0,.1,0,1.9,.2,1.9],['sph','#4f9f5a',-.3,.55,.1,.7,.8,.7],['sph','#7fbf5a',.35,.45,-.1,.6,.6,.6],['sph','#58c9b0',.1,.4,.5,.4,.4,.4],...[0,.785,1.571,2.356].map(a=>['tor',WH,0,.2,0,1.8,2.1,.6,a])],
};
// 잎 한 장: 뿌리에서 a 방향으로 t만큼 들려 뻗는다
const leaf=(c,x,y,z,l,w,a,t)=>['sph',c,x+Math.cos(a)*Math.cos(t)*l/2,y+Math.sin(t)*l/2,z-Math.sin(a)*Math.cos(t)*l/2,l,.07,w,a,t];
const rosette=(c1,c2,x,y,z,n,l,w,t,a0=0)=>[...Array(n)].map((_,i)=>leaf(i%2?c1:c2,x,y,z,l,w,a0+i/n*6.283,t));
const CROP={ // 한 포기. p는 [x, z]
  wheat:([x,z])=>[0,2.1,4.2].flatMap((a,i)=>{ const X=x+Math.cos(a+x*9)*.11,Z=z+Math.sin(a+x*9)*.11; return [['cyl','#a9bd52',X,.32,Z,.04,.64,.04],['sph',i%2?'#f0c544':'#e3ae30',X,.74,Z,.13,.36,.13,0,(i-1)*.12],leaf('#8fb548',X,.2,Z,.36,.07,a,.9)]; }),
  bean:([x,z])=>[['cyl','#9a7648',x,.42,z,.04,.84,.04],...rosette('#3f8f44','#5aa84e',x,.16,z,5,.34,.24,.3,x*5),...rosette('#4f9a48','#6cb85a',x,.46,z,4,.28,.2,.45,z*5+.6),...rosette('#5aa84e','#7cc462',x,.72,z,3,.2,.15,.6),['sph','#b8dc6a',x+.1,.36,z+.1,.07,.22,.07,0,.3],['sph','#b8dc6a',x-.11,.56,z-.06,.07,.2,.07,0,-.3]],
  cotton:([x,z])=>[['cyl','#7a5a3c',x,.3,z,.04,.6,.04],...rosette('#4f8a48','#68a257',x,.14,z,5,.36,.24,.4,x*7),...[[0,.66,0],[.15,.46,.1],[-.13,.5,-.1]].flatMap(([a,y,b])=>[['sph','#fffaf2',x+a,y,z+b,.2,.18,.2],['sph','#f2ebe0',x+a+.07,y-.03,z+b+.06,.14,.13,.14],['sph','#fffaf2',x+a-.06,y+.02,z+b+.05,.13,.13,.13]])],
  lumen:([x,z])=>[...rosette('#2f7f7a','#48a39a',x,.1,z,6,.38,.2,.55,x*3),['cyl','#3f8f86',x,.3,z,.05,.5,.05],['sph','*#9dffe6',x,.62,z,.28,.28,.28],['sph','*#d8fff4',x+.12,.4,z+.08,.12,.12,.12]],
  carrot:([x,z])=>[['sph','#f08a2c',x,.06,z,.36,.34,.36],['cyl','#e07a22',x,.2,z,.2,.04,.2],...[0,1,2,3,4].map(i=>{ const a=i*1.257+x*4; return ['cone',i%2?'#8fd04a':'#a8e060',x+Math.cos(a)*.09,.46,z+Math.sin(a)*.09,.13,.56,.07,-a,0,0].concat(); })],
  cabbage:([x,z])=>[...rosette('#3f8a48','#4f9c52',x,.06,z,7,.62,.5,.22,x*3),...rosette('#63b45c','#7cc86a',x,.1,z,6,.46,.42,.75,.5),['sph','#a8dc7c',x,.28,z,.44,.4,.44],['sph','#cdeea0',x,.36,z,.3,.3,.3]],
  pumpkin:([x,z])=>[...ring(7,.13,(a,b,i)=>['sph',i%2?'#f08a24':'#e07818',x+a,.3,z+b,.4,.5,.4]),['cyl','#6a8a3a',x,.62,z,.08,.2,.08,0,.3],...rosette('#3f8a44','#5aa550',x,.05,z,4,.6,.5,.12,x*2+.4)],
  melon:([x,z])=>[['sph','#4fa052',x,.3,z,.72,.6,.72],...[0,1.047,2.094].map(a=>['sph','#1f5a30',x,.3,z,.735,.61,.12,a]),['cyl','#6a8a3a',x,.62,z,.06,.12,.06],...rosette('#3f8a44','#5aa550',x,.05,z,4,.66,.46,.1,z*2)],
  tomato:([x,z])=>[['cyl','#9a7648',x,.5,z,.045,1,.045],...rosette('#3f8f44','#58a650',x,.2,z,5,.36,.24,.25,x*5),...rosette('#4a9a4a','#66b45a',x,.55,z,5,.32,.2,.3,z*5+.5),...rosette('#58a650','#78c262',x,.86,z,4,.24,.16,.5),...[[.14,.36,.08],[-.13,.52,.1],[.04,.72,-.14],[-.08,.3,-.12]].map(([a,y,b],i)=>['sph',i===3?'#f0a03a':'#e0362c',x+a,y,z+b,.19,.18,.19])],
};
const CGRID={cabbage:[-.45,.45],pumpkin:[-.44,.44],melon:[-.44,.44]}, G3=[-.56,0,.56];
const cropParts=c=>()=>(CGRID[c]||G3).flatMap(x=>(CGRID[c]||G3).flatMap(z=>CROP[c]([x+(hash(x,z)-.5)*.12,z+(hash(z,x)-.5)*.12])));
// 절벽 위에 서는 시대의 기념물
const MARK=[
  ()=>[['rock',S,0,.4,0,1.2,1,1],['rock',S,.1,1.1,0,.8,.6,.7],['rock',S,0,1.6,0,.4,.4,.4]],
  ()=>[...ring(9,3.2,(x,z,i)=>['box',S,x,1.2,z,.8,2.4,.5,-i/9*6.283+1.571]),...[0,2,4,6].map(i=>['box','#bab3b3',Math.cos((i+.5)/9*6.283)*3.05,2.6,Math.sin((i+.5)/9*6.283)*3.05,2.8,.4,.6,-(i+.5)/9*6.283+1.571]),['cone','*#ffb04a',0,.6,0,.7,1.2,.7]],
  ()=>[['box','#c9b29a',0,.4,0,8,.8,6],['box','#d6c2aa',0,1.1,0,6.6,.7,4.8],...[-2.6,-1.3,0,1.3,2.6].flatMap(x=>[-1.8,1.8].map(z=>['cyl','#eadfce',x,2.6,z,.5,2.4,.5])),['box','#c08a3a',0,4,0,6.4,.4,4.6],['cone','*#ffb04a',0,4.8,0,.8,1.2,.8]],
  ()=>[['box','#a89e9a',0,1.4,0,7.5,2.8,4],...[-3.6,3.6].flatMap(x=>[-1.9,1.9].map(z=>['cyl','#b8aea8',x,2.2,z,1.7,4.4,1.7])),...[-3.6,3.6].flatMap(x=>[-1.9,1.9].map(z=>['cone',RF,x,5.2,z,2.1,1.7,2.1])),['box','#b8aea8',0,3.6,0,2.2,5.5,2.2],['pyr',RF,0,7.2,0,2.6,1.9,2.6],...win([-2,-1,1,2],[1.6],2.02,LIT,.3,.6)],
  ()=>[['box',BR,0,1.2,0,7,2.4,4],['box','#c9a58a',0,4,0,2.2,7.5,2.2],['pyr','#4d6a70',0,8.7,0,2.7,2,2.7],['cyl','*#fff0c0',0,6.4,1.12,1.5,.06,1.5,0,0,1.571],...[-2.8,2.8].map(x=>['cyl','#7d4a3a',x,3.6,-1,.7,5.6,.7]),...win([-2.8,-2,2,2.8],[1.3],2.02,LIT,.4,.8)],
  ()=>[['box','#9fc0cc',0,5,0,2.6,10,2.6],['box','#c4dade',2.3,3.4,0,2,6.8,2.2],['box',WH,-2.3,2.4,0,2,4.8,2.2],...win([-.9,-.3,.3,.9],[1,2.2,3.4,4.6,5.8,7,8.2,9.2],1.32,LIT,.36,.6),['cyl',WH,-4.6,3.2,0,.26,6.4,.26],...[0,1,2].map(i=>['box',WH,-4.6+Math.cos(i*2.094+.5)*1.4,6.4+Math.sin(i*2.094+.5)*1.4,.2,2.8,.24,.06,0,i*2.094+.5])],
  ()=>[['cyl',WH,0,.4,0,8,.8,8],['cone','#dfeaf0',0,6.5,0,3.4,12,3.4],['tor',NEO,0,4,0,6.4,6.4,2,0,0,1.571],['tor',NEO,0,7,0,4.6,4.6,2,0,0,1.571],['tor',NEO,0,9.6,0,3,3,2,0,0,1.571],['sph',NEO,0,12.8,0,.9,.9,.9]],
];
const ORBIT=()=>[['tor',WH,0,0,0,16,16,10],['tor',NEO,0,0,.1,13.6,13.6,6],['sph','#8fd0d8',0,0,0,4.4,4.4,4.4],['sph','#5fa84a',0,.3,.2,3.8,4,4.2],...ring(6,5,(x,y,i)=>['box',WH,x*.75,y*.75,0,5.2,.24,.24,0,i/6*6.283]),...ring(8,8,(x,y)=>['sph','#6fb84f',x,y,.5,1.7,1.7,1.5])];
// ---- 동물 ----  앞은 +x
// 등뼈를 따라 타원 단면을 이어 매끈한 몸을 만든다. 점 [x,y,z,앞뒤(위아래) 반지름,좌우 반지름], paint(t,위쪽 정도)는 색
function loft(pts,paint,seg=18,rad=12){
  const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t), N=pts.length-1, S=[];
  for(let i=0;i<=seg;i++){ const f=i/seg*N,k=Math.min(N-1,Math.floor(f)),t=f-k,p=n=>pts[Math.max(0,Math.min(N,n))]; S.push([0,1,2,3,4].map(q=>{ const v=cr(p(k-1)[q],p(k)[q],p(k+1)[q],p(k+2)[q],t); return q>2?Math.max(.003,v):v; })); }
  const pos=[],cl=[],idx=[],Z=new T.Vector3(0,0,1),t=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3();
  S.forEach((p,i)=>{ const a=S[Math.max(0,i-1)],b=S[Math.min(seg,i+1)]; t.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(); u.crossVectors(Z,t).normalize(); w.crossVectors(t,u);
    for(let j=0;j<rad;j++){ const h=j/rad*6.2832,c=Math.cos(h),q=Math.sin(h); pos.push(p[0]+u.x*c*p[3]+w.x*q*p[4],p[1]+u.y*c*p[3]+w.y*q*p[4],p[2]+u.z*c*p[3]+w.z*q*p[4]); const C=paint(i/seg,c,q); cl.push(C.r,C.g,C.b);
      if(i<seg){ const A=i*rad+j,B=i*rad+(j+1)%rad; idx.push(A,B,A+rad,B,B+rad,A+rad); } } });
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('color',new T.Float32BufferAttribute(cl,3)); g.setIndex(idx); g.computeVertexNormals(); return g.toNonIndexed(); }
function fuse(list){ const o=new T.BufferGeometry(); for(const k of ['position','normal','color']) o.setAttribute(k,new T.Float32BufferAttribute(list.flatMap(g=>Array.from(g.attributes[k].array)),3)); return o; }
const C3=h=>new T.Color(h), mixc=(a,b,t)=>a.clone().lerp(b,Math.max(0,Math.min(1,t)));
// 등은 짙게, 옆은 바탕색, 배는 밝게
const coat=(back,side,belly,extra)=>{ const B=C3(back),M=C3(side),L=C3(belly); return (t,c,q)=>{ let k=c>0?mixc(M,B,ss(.25,.95,c)):mixc(M,L,ss(.45,.85,-c)); return extra?extra(k,t,c,q):k; }; };
const plain=h=>{ const c=C3(h); return ()=>c; };
const pair=f=>[f(1),f(-1)];
const eyes=(x,y,z,r,ringc)=>pair(s=>merge([['sph',ringc,x,y,z*s,r*2.7,r*2.5,r*1.1],['sph','#20160f',x+r*.12,y,z*s+s*r*.32,r*1.95,r*2,r*1.1],['sph','#ffffff',x+r*.45,y+r*.45,z*s+s*r*.8,r*.55,r*.55,r*.3]]));
const HORN=['buck','stag','rein','gaz','goat','whiterein'];
const HIDE={ // 털빛
  stag:['#e8e4da','#fbf8f0','#ffffff'], rein:['#7a6a60','#a89a8e','#f4efe6'], gaz:['#b8702e','#dc9a4e','#fff2da'], goat:['#cfc6b8','#eae3d6','#ffffff'], snowwolf:['#c9d2dc','#eef2f6','#ffffff'], boar:['#3e2c24','#6b4c3a','#8a6a52'], lizard:['#8c2f1e','#d8582a','#f2b04a'],
  horse:['#6e4226','#a06a3c','#e6cfa4'], camel:['#b08444','#d6aa66','#f2e2b8'], whiterein:['#cfd6e0','#f0f3f8','#ffffff'],
  buck:['#8a5328','#bd8045','#f3e6cb'], doe:['#9c6536','#cc935a','#f6ead2'], fawn:['#a8642f','#cf8a4b','#f8edd8'],
  wolf:['#565560','#8d8b92','#e4dccd'], rabbit:['#9b7d5e','#c7a985','#fbf4e8'], hare:['#8c8078','#b7aba0','#ffffff'], sheep:['#f7eedb','#f7eedb','#f7eedb'],
};
const g3=(key,make)=>cache[key]||(cache[key]=make());
function limb(parent,key,make,x,y,z){ const m=new T.Mesh(g3(key,make),mats.fur); m.castShadow=m.receiveShadow=true; const g=new T.Group(); g.position.set(x,y,z); g.add(m); parent.add(g); return g; }
const both=(...l)=>l.flat();
function deer(kind){
  const o=new T.Group(),[bk,sd,bl]=HIDE[kind],P=(a,b)=>'deer'+kind+a, c=coat(bk,sd,bl), cream=C3(bl), dark=C3('#33241c'), side=C3(sd);
  limb(o,P('torso'),()=>{ const spots=[]; if(kind==='fawn') for(let i=0;i<34;i++){ const x=-.5+(i%9)*.105+hash(i,2)*.04,h=.92+.055*(Math.floor(i/9)%2)+hash(i,5)*.03,q=i%2?1:-1; spots.push(['sph','#fdf3df',x,h+.03,q*(.128+hash(i,7)*.006),.05,.045,.05]); }
    return fuse(both(loft([[-.66,.88,0,.02,.02],[-.61,.89,0,.13,.1],[-.46,.89,0,.205,.165],[-.2,.865,0,.19,.16],[.08,.85,0,.21,.165],[.32,.885,0,.215,.15],[.47,.95,0,.16,.11],[.56,1,0,.03,.03]],coat(bk,sd,bl,(k,t,cc)=>mixc(k,cream,ss(.1,.02,t)*.9)),26,16),spots.length?[merge(spots)]:[])); },0,0,0);
  const neck=limb(o,P('neck'),()=>loft([[-.1,-.09,0,.02,.02],[-.05,-.04,0,.12,.09],[.03,.06,0,.14,.1],[.14,.23,0,.108,.076],[.23,.4,0,.084,.063],[.29,.52,0,.06,.05]],coat(bk,sd,bl,(k,t,cc)=>mixc(k,cream,ss(-.35,-.8,cc)*ss(.25,.6,t))),16,14),.41,.95,0);
  const head=limb(neck,P('head'),()=>fuse(both(
    loft([[-.1,.045,0,.015,.015],[-.065,.045,0,.07,.062],[.02,.035,0,.092,.078],[.11,.0,0,.074,.058],[.21,-.045,0,.052,.042],[.3,-.075,0,.044,.038],[.345,-.09,0,.014,.016]],coat(bk,sd,bl,(k,t,cc)=>{ k=mixc(k,cream,ss(.62,.74,t)*ss(.95,.8,t)*.75); return mixc(k,dark,ss(.88,.93,t)*ss(-.5,-.1,cc)); }),20,14),
    eyes(.055,.055,.066,.021,bl), merge([['sph','#1d1512',.335,-.07,0,.045,.045,.06]]),
    !HORN.includes(kind)?[]:pair(q=>{ const h=t=>mixc(C3('#8d6b45'),C3('#f3e0b6'),t*1.4), v=(a)=>a.map(([x,y,z,w])=>[x,y,z*q,w,w]); return fuse([
      loft(v([[-.02,.1,.032,.024],[-.09,.22,.1,.02],[-.13,.36,.17,.018],[-.07,.5,.2,.014],[.05,.6,.17,.004]]),h,16,7),
      loft(v([[-.05,.17,.07,.015],[.04,.22,.09,.012],[.1,.31,.1,.003]]),h,8,6),
      loft(v([[-.12,.34,.165,.014],[-.03,.42,.23,.011],[.05,.52,.27,.003]]),h,8,6),
      loft(v([[-.1,.44,.19,.012],[-.18,.54,.2,.009],[-.2,.65,.17,.003]]),h,8,6)]); }))),.285,.51,0);
  const ears=limb(head,P('ears'),()=>fuse(pair(q=>loft([[-.0,0,.045*q,.014,.016],[-.03,.05,.1*q,.022,.036],[-.055,.1,.165*q,.02,.042],[-.08,.14,.23*q,.004,.006]],(t,cc)=>mixc(C3(bk),C3('#f0c9b0'),cc>0.2?.85*ss(.05,.3,t):0),10,10))),-.045,.09,0);
  const tail=limb(o,P('tail'),()=>loft([[.03,.02,0,.03,.035],[-.05,-.02,0,.045,.05],[-.1,-.12,0,.04,.045],[-.11,-.23,0,.006,.008]],(t,cc)=>mixc(cream,C3(bk),ss(.0,.5,cc)*ss(.95,.6,t)),10,10),-.6,.99,0);
  const sock=(t)=>mixc(mixc(side,C3(bk),.25),dark,ss(.8,.88,t)), legs=[];
  for(const q of [1,-1]){
    const H=limb(o,P('hu'),()=>loft([[-.02,.13,0,.03,.02],[-.01,.05,0,.15,.062],[.03,-.1,0,.145,.068],[.03,-.24,0,.085,.05],[-.04,-.36,0,.047,.033],[-.09,-.44,0,.036,.027]],(t,cc)=>mixc(mixc(C3(bk),side,.35+t*.6),cream,ss(-.5,-.9,cc)*.55*ss(.8,.2,t)),14,12),-.43,.83,.098*q);
    const h=limb(H,P('hl'),()=>loft([[-.005,.03,0,.03,.024],[0,-.03,0,.036,.027],[.03,-.18,0,.025,.021],[.045,-.31,0,.024,.021],[.055,-.35,0,.032,.026],[.075,-.395,0,.036,.027]],sock,12,10),-.09,-.43,0);
    const F=limb(o,P('fu'),()=>loft([[.0,.12,0,.03,.02],[.01,.03,0,.115,.058],[0,-.12,0,.085,.05],[0,-.28,0,.046,.034],[.005,-.4,0,.036,.029]],(t)=>mixc(C3(bk),side,.4+t*.5),14,12),.31,.81,.09*q);
    const f=limb(F,P('fl'),()=>loft([[.005,.03,0,.031,.026],[.005,-.03,0,.034,.028],[0,-.17,0,.024,.02],[.005,-.3,0,.023,.02],[.015,-.34,0,.031,.026],[.03,-.395,0,.036,.027]],sock,12,10),0,-.4,0);
    legs.push([H,h,q>0?0:Math.PI],[F,f,q>0?Math.PI:0]); }
  if(kind==='horse'){ limb(neck,'horsemane',()=>merge([0,1,2,3,4,5].map(i=>['sph','#2c1c14',-.1+i*.07,.02+i*.095,0,.13,.16,.07,0,-.5])),0,0,0); limb(tail,'horsetail',()=>merge([['sph','#2c1c14',-.1,-.3,0,.13,.6,.12,0,-.15]]),0,0,0); }
  if(kind==='camel') limb(o,'camelhump',()=>merge([['sph','#c89a56',-.1,1.08,0,.5,.4,.3],['sph','#b08444',-.1,1.2,0,.3,.24,.2]]),0,0,0);
  o.userData.rig={neck,head,ears,tail,legs,down:-2.15,nod:.75,gait:4.6}; if(kind==='horse') o.userData.size=1.08; else if(kind==='camel') o.userData.size=1.18; else if(kind==='whiterein') o.userData.size=1.05; else if(kind==='fawn') o.userData.size=.62; else if(kind==='doe') o.userData.size=.92; else if(kind==='stag') o.userData.size=1.25; else if(kind==='goat'||kind==='gaz') o.userData.size=.8; return o; }
// ---- 구운 동물 (Quaternius, CC0): 뼈대에 붙은 한 덩어리 몸을 걷기, 달리기, 서 있기, 풀 뜯기 동작으로 움직인다. 앞은 +x ----
const ZOO=typeof ANIMAL_DATA!=='undefined'?ANIMAL_DATA:{}, zooMade={}; let zooBuf;
const ZTINT={horse:{Main:HIDE.horse,Main_Dark:'#5a351f',Main_Light:'#c08a52',Hooves:'#3a2c24',Hair:'#2c1c14',Muzzle:'#4a3428',Eye_White:'#ffffff',Eye_Black:'#20160f'}, dog:{Main:['#c98a4a','#dba05c','#f3e2c4'],Black:'#2a2320',Main_Light:'#f6ead2',Eyes_Black:'#20160f',Eyes_White:'#ffffff',Eyes_Pupil:'#20160f'}};
function baked(kind){ const D=ZOO[kind], arr=(r,C=Float32Array)=>new C(zooBuf||(zooBuf=Uint8Array.from(atob(ZOO.bin),c=>c.charCodeAt(0)).buffer),r[0],r[1]);
  const M=zooMade[kind]||(zooMade[kind]=(()=>{ const g=new T.BufferGeometry(), m=D.mesh, N=arr(m.nor), mt=arr(m.mat,Uint8Array), c=new Float32Array(N.length), tint=D.mats.map(n=>{ const t=ZTINT[kind][n]; return Array.isArray(t)?coat(...t):plain(t); });
      for(let i=0;i<mt.length;i++){ const k=tint[mt[i]](0,N[i*3+1]); c[i*3]=k.r; c[i*3+1]=k.g; c[i*3+2]=k.b; } // 등은 짙게, 배는 밝게
      g.setAttribute('position',new T.BufferAttribute(arr(m.pos),3)); g.setAttribute('normal',new T.BufferAttribute(N,3)); g.setAttribute('color',new T.BufferAttribute(c,3)); g.setAttribute('skinIndex',new T.BufferAttribute(arr(m.ji,Uint8Array),4)); g.setAttribute('skinWeight',new T.BufferAttribute(arr(m.jw),4)); g.setIndex(new T.BufferAttribute(arr(m.idx,Uint16Array),1));
      const clips={}; for(const a of D.clips) clips[a.name]=new T.AnimationClip(a.name,a.dur,a.tr.map(([b,k,t,v])=>k==='q'?new T.QuaternionKeyframeTrack(D.bones[b][0]+'.quaternion',arr(t),arr(v)):new T.VectorKeyframeTrack(D.bones[b][0]+'.position',arr(t),arr(v)))); return {g,clips,ibm:arr(D.ibm)}; })());
  const o=new T.Group(), rig=new T.Group(), bones=D.bones.map(([n,p,t,r,s])=>{ const b=new T.Bone(); b.name=n; b.position.fromArray(t); b.quaternion.fromArray(r); b.scale.fromArray(s); return b; }); D.bones.forEach((q,i)=>(q[1]<0?rig:bones[q[1]]).add(bones[i]));
  const body=new T.SkinnedMesh(M.g,mats.fur); body.bind(new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().fromArray(M.ibm,i*16))),new T.Matrix4()); body.frustumCulled=false; body.castShadow=body.receiveShadow=true; rig.add(body); o.add(rig);
  const mx=new T.AnimationMixer(rig), A={}; for(const k in M.clips){ A[k]=mx.clipAction(M.clips[k]); A[k].play(); A[k].setEffectiveWeight(k==='Idle'?1:0); } A.Idle.time=Math.random()*3; mx.update(0);
  o.userData.rig={mx,A,cur:'Idle',gait:4.6}; o.userData.size=1.08; return o; }
const horse=()=>ZOO.horse?baked('horse'):deer('horse');
// 구운 동물의 동작 고르기: 빠르면 달리고, 걸으면 걷고, 서면 풀을 뜯거나 둘러본다. 사람이 다가오면 고개를 든다
function clipPose(o,dt,go,near){ const u=o.userData, R=u.rig, to=go>1.15?'Gallop':go?'Walk':u.eat&&!near&&R.A.Eating?'Eating':'Idle';
  if(to!==R.cur){ R.A[to].reset().setEffectiveWeight(1).crossFadeFrom(R.A[R.cur],to==='Eating'||R.cur==='Eating'?.6:.25,false); R.A[to].play(); R.cur=to; }
  R.A[to].timeScale=to==='Walk'?clamp(go/.55,.6,2.2):to==='Gallop'?clamp(go/1.7,.75,1.3):1; R.mx.update(dt); }
function wolf(kind='wolf'){
  const o=new T.Group(),[bk,sd,bl]=HIDE[kind],cream=C3(bl),dark=C3('#2c2a30'),c=coat(bk,sd,bl),P=a=>kind+a;
  limb(o,P('torso'),()=>loft([[-.55,.62,0,.02,.02],[-.5,.62,0,.11,.09],[-.36,.62,0,.155,.125],[-.12,.6,0,.145,.12],[.12,.59,0,.19,.145],[.3,.62,0,.2,.15],[.42,.67,0,.15,.12],[.5,.72,0,.03,.03]],c,24,16),0,0,0);
  const neck=limb(o,P('neck'),()=>loft([[-.14,-.07,0,.17,.14],[-.02,.0,0,.2,.16],[.08,.08,0,.18,.15],[.15,.15,0,.12,.105],[.18,.18,0,.06,.06]],coat(bk,sd,bl),12,14),.36,.7,0);
  const head=limb(neck,P('head'),()=>fuse(both(loft([[-.1,.03,0,.02,.02],[-.05,.03,0,.1,.095],[.04,.02,0,.108,.1],[.12,-.015,0,.075,.066],[.2,-.045,0,.052,.043],[.28,-.055,0,.043,.036],[.315,-.06,0,.012,.014]],coat(bk,sd,bl,(k,t,cc,q)=>mixc(k,cream,ss(.35,.6,t)*ss(.55,.0,cc)*.8)),20,14),
    eyes(.085,.045,.062,.015,'#e9b949'),merge([['sph','#1b1719',.305,-.035,0,.05,.045,.055]]))),.16,.18,0);
  const ears=limb(head,P('ears'),()=>fuse(pair(q=>loft([[0,0,.03*q,.02,.045],[-.005,.06,.04*q,.018,.04],[-.01,.12,.045*q,.012,.022],[-.012,.165,.047*q,.002,.003]],(t,cc)=>mixc(C3(bk),C3('#d9b8a6'),cc>.2?.0:.7),8,10))),-.02,.09,0); ears.children[0].scale.z=1.35;
  const tail=limb(o,P('tail'),()=>loft([[.04,.0,0,.03,.03],[-.08,-.03,0,.065,.06],[-.2,-.14,0,.085,.08],[-.28,-.28,0,.06,.06],[-.31,-.38,0,.005,.005]],(t,cc)=>mixc(mixc(C3(sd),C3(bk),ss(-.3,.6,cc)),dark,ss(.75,.95,t)),14,12),-.5,.68,0);
  const legs=[],sock=t=>mixc(C3(sd),cream,ss(.2,.7,t));
  for(const q of [1,-1]){
    const H=limb(o,P('hu'),()=>loft([[0,.1,0,.03,.02],[0,.03,0,.125,.06],[.03,-.1,0,.105,.058],[.0,-.2,0,.058,.042],[-.07,-.29,0,.038,.032]],t=>mixc(C3(bk),C3(sd),.3+t),12,12),-.36,.6,.08*q), h=limb(H,P('hl'),()=>loft([[0,.02,0,.034,.03],[.01,-.03,0,.036,.03],[.035,-.17,0,.03,.027],[.05,-.26,0,.036,.035],[.09,-.3,0,.045,.038],[.13,-.31,0,.01,.015]],sock,12,10),-.07,-.285,0);
    const F=limb(o,P('fu'),()=>loft([[0,.1,0,.03,.02],[0,.02,0,.1,.055],[0,-.12,0,.068,.045],[0,-.28,0,.04,.034]],t=>mixc(C3(bk),C3(sd),.4+t),12,12),.27,.58,.085*q), f=limb(F,P('fl'),()=>loft([[0,.02,0,.035,.031],[0,-.1,0,.031,.028],[0,-.23,0,.032,.03],[.03,-.28,0,.043,.038],[.075,-.29,0,.01,.015]],sock,12,10),0,-.28,0);
    legs.push([H,h,q>0?0:Math.PI],[F,f,q>0?Math.PI:0]); }
  o.userData.rig={neck,head,ears,tail,legs,down:-.75,nod:.25,gait:5}; return o; }
function rabbit(kind){
  const o=new T.Group(),[bk,sd,bl]=HIDE[kind],P=a=>kind+a,side=C3(sd),pink=C3('#f0b7a8');
  limb(o,P('torso'),()=>fuse([loft([[-.27,.17,0,.02,.02],[-.23,.18,0,.115,.1],[-.1,.205,0,.165,.135],[.04,.19,0,.13,.105],[.13,.215,0,.085,.075],[.18,.24,0,.02,.02]],coat(bk,sd,bl),20,14),...pair(q=>loft([[-.22,.13,.085*q,.02,.02],[-.17,.14,.1*q,.1,.045],[-.08,.12,.105*q,.095,.045],[-.02,.08,.1*q,.02,.015]],coat(bk,sd,sd),10,12)),merge([['sph','#ffffff',-.28,.2,0,.13,.13,.13]])]),0,0,0);
  const neck=limb(o,P('head'),()=>fuse(both(loft([[-.08,.03,0,.02,.02],[-.04,.04,0,.082,.074],[.04,.045,0,.09,.08],[.11,.02,0,.062,.058],[.155,.005,0,.018,.02]],coat(bk,sd,bl),16,14),eyes(.055,.065,.066,.017,bl),merge([['sph','#d98a86',.155,.025,0,.03,.024,.036],['sph',bl,.12,-.008,.025,.075,.06,.06],['sph',bl,.12,-.008,-.025,.075,.06,.06]]))),.14,.27,0);
  const ears=limb(neck,P('ears'),()=>fuse(pair(q=>loft([[0,0,.03*q,.016,.018],[-.02,.08,.042*q,.015,.034],[-.05,.18,.055*q,.013,.038],[-.09,.28,.062*q,.003,.005]],(t,cc)=>cc>.25?mixc(side,pink,ss(.08,.3,t)*.9):C3(bk),12,10))),-.015,.105,0);
  const legs=[]; for(const [k,x] of [['h',-.12],['f',.1]]){ const L=limb(o,P(k),()=>fuse(pair(q=>k==='h'?loft([[-.04,.02,.09*q,.02,.02],[0,-.02,.095*q,.045,.035],[.1,-.035,.095*q,.028,.032],[.15,-.035,.095*q,.008,.01]],plain(sd),8,8):loft([[0,.06,.05*q,.03,.022],[.01,-.04,.05*q,.03,.024],[.03,-.09,.05*q,.03,.026],[.07,-.1,.05*q,.008,.01]],plain(sd),8,8))),x,k==='h'?.065:.11,0); legs.push([L,null,k==='h'?0:2]); }
  o.userData.rig={neck,head:null,ears,tail:null,legs,down:-.55,nod:0,gait:0,hop:true}; return o; }
function sheep(){
  const o=new T.Group();
  limb(o,'sheepbody',()=>{ const l=[['sph','#efe4cd',0,.46,0,.66,.46,.44]]; for(let i=0;i<74;i++){ const h=1-2*(i+.5)/74,w=Math.sqrt(1-h*h),f=i*2.39996; l.push(['sph',i%3?'#ddd0b6':'#c9b998',Math.cos(f)*w*(.3+hash(i,4)*.04),.47+h*.2,Math.sin(f)*w*(.19+hash(i,8)*.03),.15+hash(i,1)*.06,.14+hash(i,3)*.05,.15+hash(i,2)*.06]); } for(const x of [-.17,.17]) for(const z of [-.1,.1]) l.push(['tap','#54443c',x,.14,z,.075,.3,.075],['cyl','#2d2522',x,.02,z,.075,.05,.075]); return merge(l); },0,0,0);
  const neck=limb(o,'sheephead',()=>fuse(both(loft([[-.08,.02,0,.03,.03],[0,.02,0,.095,.08],[.08,-.01,0,.082,.066],[.17,-.055,0,.055,.05],[.21,-.075,0,.012,.014]],coat('#6a564b','#7a6558','#8f7868'),14,12),eyes(.07,.03,.062,.016,'#efe4cd'),pair(q=>loft([[-.0,.03,.06*q,.014,.02],[-.02,.02,.12*q,.018,.032],[-.03,-.02,.18*q,.004,.006]],plain('#6a564b'),8,8)),merge([['sph','#ddd0b6',-.01,.1,0,.17,.12,.17],['sph','#ddd0b6',.04,.09,.03,.1,.08,.1]]))),.31,.55,0);
  o.userData={rig:{neck,head:null,ears:null,tail:null,legs:[],down:-1.05,nod:0,gait:0},ph:rnd()*9,g:0,wait:0}; return o; }
const herd=[]; // 우리 안의 양
// 낮고 다부진 짐승: 멧돼지와 불도마뱀
function beast(kind){ const o=new T.Group(),[bk,sd,bl]=HIDE[kind],P=a=>kind+a,big=kind==='boar',legs=[];
  limb(o,P('torso'),()=>fuse(big?[loft([[-.52,.52,0,.03,.03],[-.45,.52,0,.18,.14],[-.2,.5,0,.24,.18],[.1,.55,0,.29,.21],[.34,.55,0,.24,.18],[.44,.52,0,.05,.05]],coat(bk,sd,bl),20,14),merge([...Array(9)].map((_,i)=>['cone','#2c1e18',-.3+i*.08,.76+Math.sin(i/8*3.1)*.09,0,.07,.2,.04,0,.5]))]
    :[loft([[-.9,.1,.12,.01,.01],[-.6,.12,-.05,.05,.05],[-.3,.17,0,.1,.13],[0,.2,0,.13,.2],[.25,.2,0,.12,.16],[.38,.2,0,.05,.06]],coat(bk,sd,bl),22,12),merge([...Array(10)].map((_,i)=>['cone','*#ff9a3c'.slice(1),-.42+i*.08,.3+Math.sin(i/9*3.1)*.05,0,.05,.13,.04,0,.4]))]),0,0,0);
  const neck=limb(o,P('head'),()=>fuse(big?[loft([[-.1,.02,0,.05,.05],[0,.02,0,.19,.15],[.14,-.03,0,.13,.1],[.28,-.08,0,.075,.065],[.34,-.09,0,.07,.06],[.35,-.09,0,.01,.01]],coat(bk,sd,bl),16,12),...eyes(.12,.05,.1,.016,sd),merge([['sph','#c98a7a',.35,-.09,0,.05,.12,.11],['cone','#fff4dc',.24,-.02,.08,.035,.15,.035,0,.3],['cone','#fff4dc',.24,-.02,-.08,.035,.15,.035,0,.3],['cone',bk,-.02,.2,.1,.09,.16,.05],['cone',bk,-.02,.2,-.1,.09,.16,.05]])]
    :[loft([[-.06,0,0,.05,.06],[.05,.01,0,.085,.12],[.16,-.01,0,.06,.08],[.24,-.02,0,.01,.02]],coat(bk,sd,bl),12,10),...eyes(.08,.06,.08,.018,'#ffd36a')]),big?.4:.36,big?.56:.22,0);
  for(const x of big?[-.3,.24]:[-.22,.22]) for(const q of [1,-1]){ const l=limb(o,P('leg'),()=>big?loft([[0,.1,0,.03,.03],[0,0,0,.1,.07],[0,-.2,0,.05,.045],[0,-.38,0,.045,.045],[.03,-.42,0,.02,.03]],plain(bk),10,10):loft([[0,.03,0,.02,.02],[.02,0,.02,.045,.04],[.05,-.12,.06,.03,.03],[.1,-.17,.07,.015,.03]],plain(sd),8,8),x,big?.44:.18,q*(big?.12:.14)); legs.push([l,new T.Group(),(x>0?Math.PI:0)+(q>0?Math.PI:0)]); }
  o.userData.rig={neck,head:null,ears:null,tail:null,legs,down:big?-.5:0,nod:0,gait:big?6:9}; return o; }
// 걸음, 풀 뜯기, 두리번거림. go는 지금 걷는 빠르기
function pose(o,dt,go){ const u=o.userData,R=u.rig; u.m=lerp(u.m||0,go?1:0,Math.min(1,dt*7)); u.ph=(u.ph||0)+dt*(go||0)*(R.gait||6);
  const near=walking&&me&&Math.hypot(me.position.x-o.position.x,me.position.z-o.position.z)<3.2&&!herd.includes(o); // 사람이 다가오면 고개를 든다
  if(!go&&!u.stop){ u.stop=true; u.eat=u.job!=='wolf'&&u.kind!=='wolfw'&&u.kind!=='lizard'&&Math.random()<.75; } if(go) u.stop=false;
  if(R.mx) return clipPose(o,dt,go,near);
  u.g=lerp(u.g||0,u.eat&&!go&&!near?1:0,Math.min(1,dt*2.6)); const id=o.id*1.7, chew=u.g>.9?Math.sin(tick*5+id)*.035:0;
  R.neck.rotation.z=R.down*u.g+Math.sin(u.ph*2)*.05*u.m+Math.sin(tick*.9+id)*.03+chew; R.neck.rotation.y=(1-u.g)*(1-u.m)*Math.sin(tick*.45+id)*.55;
  if(R.head) R.head.rotation.z=R.nod*u.g; if(R.ears) R.ears.rotation.z=Math.max(0,Math.sin(tick*1.3+id)-.86)*(Math.sin(tick*30)*2.2)-(near?.12:0);
  if(R.tail) R.tail.rotation.x=Math.sin(tick*(u.job==='wolf'?1.6:7)+id)*(u.job==='wolf'?.18:Math.max(0,Math.sin(tick*.7+id)-.5)*.9), R.tail.rotation.z=u.m*-.15;
  if(R.hop){ const h=Math.sin(u.hop||0); R.legs[0][0].rotation.z=-h*.7*u.m; R.legs[1][0].rotation.z=h*.6*u.m; return; }
  // 한 걸음의 60%는 발을 디뎌 곧게 뒤로 밀고, 나머지 동안 무릎을 접어 들어 앞으로 가져온다. 천천히 걸을 때는 네 발이 차례로, 빨라지면 대각선 두 발이 함께 딛는다
  u.trot=lerp(u.trot||0,go>1?1:0,Math.min(1,dt*3)); R.legs.forEach(([a,b,p],i)=>{ const two=b.children.length>0, front=two&&i%2===1, t=((u.ph+p-(front?1.571*(1-u.trot):0))/6.2832%1+1)%1;
    let sw,kn=0; if(t<.6) sw=1-t/.3; else { const k=(t-.6)/.4; sw=k*k*(3-2*k)*2-1; kn=Math.sin(k*Math.PI); }
    a.rotation.z=(sw*.4+kn*(front?.22:.1))*u.m; b.rotation.z=-kn*(front?1.15:.8)*u.m; }); }

// ---- 사람 ----  앞은 +z. 네 등신에 가까운 몸, 그린 얼굴, 결을 따라 겹친 머리카락
const TUNIC=['#4f8a86','#5b8f6a','#3f7fa0','#7a6fb0','#4a6a8c','#d8705a','#e8f2f2'];
const HAIR=['#5a3a2c','#3a2a26','#7a4a2a','#2f2c3a','#8a5a34','#40342c','#6a4438'], SKIN=['#f3c8a6','#e8b48c','#f6d3b6','#c98e66'];
const HEAD=1.388, HIP=.66, tone=(h,k)=>C3(h).multiplyScalar(k), bell=(d,s)=>Math.exp(-d*d/(s*s));
function faceTex(skin,hair){ const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'), css=(h,k)=>'#'+tone(h,k).getHexString(), glow=(x,y,r,f,a)=>{ const q=g.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,f); q.addColorStop(1,f.slice(0,7)+'00'); g.globalAlpha=a; g.fillStyle=q; g.fillRect(x-r,y-r,r*2,r*2); g.globalAlpha=1; };
  g.fillStyle=skin; g.fillRect(0,0,512,512); // 1024점이 길이 1. 가운데가 (256,256)
  const dark=css(skin,.62), low=g.createLinearGradient(0,400,0,500); low.addColorStop(0,dark+'00'); low.addColorStop(1,dark+'80'); g.fillStyle=low; g.fillRect(0,400,512,112);
  const top=g.createLinearGradient(0,120,0,235); top.addColorStop(0,dark+'a0'); top.addColorStop(1,dark+'00'); g.fillStyle=top; g.fillRect(0,0,512,235); // 앞머리 그늘
  for(const s of [-1,1]){ g.save(); g.translate(256,0); g.scale(s,1); glow(112,352,50,'#e07a62',.28); glow(80,290,58,dark,.20);
    const eye=()=>{ g.beginPath(); g.moveTo(46,302); g.quadraticCurveTo(62,258,98,260); g.quadraticCurveTo(122,264,128,288); g.quadraticCurveTo(118,322,86,324); g.quadraticCurveTo(58,324,46,302); };
    g.save(); eye(); g.clip(); g.fillStyle='#fbf7f2'; g.fillRect(30,240,120,100); const ir=g.createLinearGradient(0,262,0,324); ir.addColorStop(0,'#2a1712'); ir.addColorStop(.55,'#5a3422'); ir.addColorStop(1,'#a8683c'); g.fillStyle=ir; g.beginPath(); g.ellipse(86,290,25,31,0,0,7); g.fill(); g.fillStyle='#150b0a'; g.beginPath(); g.ellipse(86,289,11,15,0,0,7); g.fill();
    const sh=g.createLinearGradient(0,258,0,284); sh.addColorStop(0,'#3a2530a0'); sh.addColorStop(1,'#3a253000'); g.fillStyle=sh; g.fillRect(30,240,120,44); g.fillStyle='#fff'; g.beginPath(); g.ellipse(86-s*9,276,7.5,9,0,0,7); g.fill(); g.globalAlpha=.55; g.beginPath(); g.ellipse(86+s*9,305,4,4,0,0,7); g.fill(); g.globalAlpha=1; g.restore();
    g.fillStyle='#2b1a1a'; g.beginPath(); g.moveTo(42,305); g.quadraticCurveTo(60,254,98,254); g.quadraticCurveTo(126,256,138,284); g.quadraticCurveTo(118,266,96,265); g.quadraticCurveTo(64,266,42,305); g.fill(); // 윗눈꺼풀
    g.strokeStyle=css(skin,.55); g.lineWidth=2.5; g.globalAlpha=.7; g.beginPath(); g.moveTo(58,258); g.quadraticCurveTo(92,236,126,254); g.stroke(); g.beginPath(); g.moveTo(64,325); g.quadraticCurveTo(92,332,118,314); g.stroke(); g.globalAlpha=1;
    g.fillStyle=css(hair,.72); g.beginPath(); g.moveTo(36,226); g.quadraticCurveTo(80,198,138,220); g.quadraticCurveTo(84,211,38,240); g.closePath(); g.fill(); g.restore(); }
  glow(256,362,17,dark,.5); g.fillStyle=css(skin,.5); g.globalAlpha=.55; for(const s of [-1,1]){ g.beginPath(); g.ellipse(256+s*8,358,3.4,2,0,0,7); g.fill(); } g.globalAlpha=1;
  g.strokeStyle='#8a4238'; g.lineCap='round'; g.lineWidth=4; g.beginPath(); g.moveTo(222,398); g.quadraticCurveTo(256,413,290,398); g.stroke(); glow(256,416,24,'#d8705c',.34); glow(256,430,20,dark,.18);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; return t; }
function skull(){ const A=44,N=56,pos=[],uv=[],ix=[]; for(let i=0;i<=A;i++) for(let j=0;j<=N;j++){ const h=i/A*Math.PI,s=j/N*2-1,f=Math.sign(s)*Math.pow(Math.abs(s),1.6)*Math.PI,dx=Math.sin(h)*Math.sin(f),dy=Math.cos(h),dz=Math.sin(h)*Math.cos(f),t=Math.max(0,-dy-.05)/.95;
    let x=dx*.196*(1-.37*Math.pow(t,2)),y=dy*.226,z=dz*.212*(dz>0?1-.10*t:1-.5*t); if(dz>0){ const a=Math.abs(x); z+=.034*bell(x,.017)*bell(y+.088,.024)+.008*bell(x,.018)*bell(y+.045,.04)-.011*bell(a-.08,.04)*bell(y+.03,.036)+.007*bell(a-.1,.045)*bell(y+.095,.05)+.007*bell(x,.04)*bell(y+.14,.03)+.012*bell(x,.04)*bell(y+.205,.035); } // 코, 눈두덩, 볼, 입, 턱
    pos.push(x,y,z); uv.push(dz>0?.5+x*2:x>0?1:0,.5+y*2); if(i<A&&j<N){ const a=i*(N+1)+j,b=a+N+1; ix.push(a,b,a+1,b,b+1,a+1); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
function surfc(rows,cols,at){ const pos=[],cl=[],ix=[]; for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){ const [x,y,z,c]=at(i/rows,j/cols); pos.push(x,y,z); cl.push(c.r,c.g,c.b); if(i<rows&&j<cols){ const a=i*(cols+1)+j,b=a+cols+1; ix.push(a,b,a+1,b,b+1,a+1); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('color',new T.Float32BufferAttribute(cl,3)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed(); }
// 머리 둘레의 자리. a는 앞(0)에서 잰 방향, e는 높이 각도, o는 떠 있는 정도
const around=(a,e,o)=>[Math.sin(a)*Math.cos(e)*(.2+o),Math.sin(e)*(.232+o)+.004,Math.cos(a)*Math.cos(e)*(.216+o)];
function lock(a0,a1,e0,e1,w,o,flick,hair){ const n=7, edge=[-1,-.5,0,.5,1,0]; // 끝이 뾰족한 머리카락 한 갈래: 가운데가 도톰하고 안쪽이 어둡다
  return surfc(n,6,(s,q)=>{ const k=Math.round(q*6)%6,u=edge[k],a=lerp(a0,a1,s),e=lerp(e0,e1,s),b=w*Math.min(1,.55+s*1.3)*Math.pow(1-s,.62)*.5,h=k===5?-.008*(1-s):(1-u*u)*.019*(1-s),p=around(a,e,o+h+flick*s*s);
    return [p[0]+Math.cos(a)*u*b,p[1],p[2]-Math.sin(a)*u*b,tone(hair,k===5?.5:(.74+.42*bell(s-.42,.3)+.1*(1-Math.abs(u))))]; }); }
function hairdo(hair,tied,hat){ const L=[],j=(i,k)=>hash(i*1.7+k,k*3.1)-.5, line=a=>{ const b=Math.abs(a); return b<.95?.52:lerp(lerp(.52,.16,ss(.95,1.25,b)),tied?-.4:-.5,ss(1.55,2.2,b)); };
  L.push(surfc(12,36,(s,q)=>{ const a=(q-.5)*-6.2832,e=lerp(1.5708,line(a),s); return [...around(a,e,.004),tone(hair,.62)]; }));
  for(let i=0;i<13;i++){ const a=1.3+i/12*3.68,sd=ss(1.2,.75,Math.abs(Math.abs(a-Math.PI)-1.95)+.4); L.push(lock(a,a+j(i,1)*.35,.55,lerp(tied?-.42:-.86,-.02,sd)+j(i,2)*.22,.15,.004,tied?0:.012+j(i,3)*.02,hair)); }
  for(let i=0;i<12;i++){ const a=1.02+i/11*4.24; L.push(lock(a,a+j(i,4)*.5,hat?.45:1.05,(tied?0:.02)+j(i,5)*.3,.16,.012,tied||hat?.002:.024+j(i,6)*.03,hair)); }
  if(!hat) for(let i=0;i<9;i++){ const a=i/9*6.283+.3; L.push(lock(a-.2,a+.15+j(i,7)*.4,1.5,.5+j(i,8)*.25,.16,.02,tied?0:.034+j(i,9)*.04,hair)); }
  for(const [a,b,e,w] of [[-.3,-.98,.06,.13],[-.15,-.6,.22,.14],[-.05,-.22,.14,.14],[.1,.16,.27,.13],[.2,.52,.16,.14],[.35,.92,.04,.13]]) L.push(lock(a,b,1.3,e,w,.02,.004,hair)); // 앞머리
  for(const s of [-1,1]) L.push(lock(s*1.06,s*1.1,.5,-.3,.07,.004,0,hair));
  if(tied) L.push(loft([[0,.07,-.22,.03,.035],[0,.05,-.27,.045,.05],[0,-.08,-.3,.05,.055],[0,-.22,-.28,.035,.04],[0,-.32,-.26,.004,.004]],t=>tone(hair,.7+.4*bell(t-.45,.3)),12,8));
  return fuse(L).translate(0,HEAD,0); }
// 겉옷, 허리띠, 깃, 목, 귀
function trunk(c,skin){ const s=1.03, cloth=(t,q,f)=>tone(c,.86+.12*f+.06*Math.sin(q*9+t*7)*(1-t)), lea='#54302a', gold='#d9a94a';
  return fuse([loft([[0,.7,0,.118,.092],[0,.82,0,.11,.084],[0,.92,0,.126,.09],[0,1.0,0,.14,.09],[0,1.05,0,.145,.08],[0,1.09,0,.112,.068],[0,1.125,0,.056,.054]],cloth,18,20),
    loft([[0,.795,0,.113*s,.088*s],[0,.797,0,.121,.096],[0,.842,0,.119,.094],[0,.844,0,.108,.082]],()=>C3(lea),6,20),
    merge([['box',gold,0,.82,.096,.066,.058,.014],['box',lea,0,.82,.1,.04,.032,.014],['box',gold,-.004,.82,.106,.03,.009,.008],['sph','#5a6070',-.03,1.02,.092,.013,.013,.008],['sph','#5a6070',.03,1.02,.092,.013,.013,.008],
      ...[-1,1].flatMap(d=>[['sph',skin,d*.2,HEAD-.035,-.012,.034,.092,.062,d*.45,-d*.16],['sph','#'+tone(skin,.72).getHexString(),d*.209,HEAD-.033,.002,.02,.058,.034,d*.45,-d*.16]])]),
    loft([[-.045,.81,.1,.006,.02],[-.05,.74,.118,.006,.021],[-.056,.655,.138,.006,.024],[-.058,.625,.142,.003,.004]],()=>C3(lea),8,8),
    loft([[0,1.07,-.004,.05,.05],[0,1.13,0,.044,.045],[0,1.22,.006,.046,.05]],t=>tone(skin,.95-.22*t),6,14),
    surfc(4,2,(t,q)=>[(q-.5)*.07*(1-t),1.125-.1*t,lerp(.064,.097,Math.sqrt(t))-Math.abs(q-.5)*.006,tone(skin,.92)]),
    surfc(3,26,(t,q)=>{ const a=.42+q*5.44,[r,y]=[[.055,1.1],[.066,1.158],[.082,1.15],[.108,1.098]][Math.round(t*3)],d=Math.pow(Math.abs(q-.5)*2,6)*.03; return [Math.sin(a)*r*1.06,y-d,Math.cos(a)*r,tone(c,t<.4?.66:1.06)]; })]); }
const skirt=c=>loft([[0,.16,0,.111,.086],[0,.06,0,.137,.108],[0,-.05,0,.158,.128],[0,-.13,0,.168,.138]],(t,q,f)=>tone(c,(.9+.1*f)*(1-.1*t)+.05*Math.sin(Math.atan2(f,q)*7)*t),10,28);
const PANTS='#424c70', BOOT='#8c5542';
const thigh=c=>loft([[0,.03,0,.056,.07],[0,-.1,0,.062,.07],[0,-.22,0,.055,.059],[0,-.3,0,.05,.053],[0,-.325,0,.03,.03]],(t,q,f)=>tone(c,.84+.16*f),10,12);
const shin=()=>fuse([loft([[0,.03,0,.03,.03],[0,0,0,.05,.053],[0,-.12,0,.05,.053]],(t,q,f)=>tone(PANTS,.84+.16*f),5,12),
  surfc(9,16,(s,q)=>{ const [y,z,a,b]=[[-.09,0,.055,.057],[-.19,0,.051,.056],[-.25,.002,.05,.06],[-.29,.012,.051,.074],[-.312,.028,.053,.094],[-.332,.04,.056,.108],[-.342,.042,.057,.11],[-.343,.042,.061,.115],[-.36,.042,.061,.115],[-.36,.042,0,0]][Math.round(s*9)],w=q*-6.2832,f=Math.sin(w); return [Math.cos(w)*a*(f>.5&&y<-.3?1.06:1),y,z+f*b,s>.72?C3('#43281f'):tone(BOOT,.9+.14*f)]; }),
  loft([[0,-.07,0,.05,.052],[0,-.068,0,.074,.076],[0,-.105,0,.077,.079],[0,-.138,0,.07,.073],[0,-.137,0,.05,.05]],t=>tone(BOOT,1.16-.24*t),8,14)]);
const upper=c=>loft([[0,.046,0,.003,.003],[0,.04,0,.026,.03],[0,.018,0,.046,.05],[0,-.03,0,.053,.056],[0,-.1,0,.05,.053],[0,-.185,0,.046,.049],[0,-.21,0,.026,.028]],(t,q,f)=>tone(c,.9+.1*f),10,12);
function fore(c,skin,d,roll){ const f=(z,x,l,r)=>loft([[0,-.232,z,r,r],[-d*.004,-.232-l*.5,z*1.06+x,r,r],[-d*.016,-.232-l,z*1.02+x*1.5,r*.8,r*.8],[-d*.019,-.234-l,z*1.02+x*1.6,.002,.002]],t=>tone(skin,.98-.12*t),5,6);
  return fuse([...(roll?[loft([[0,.03,0,.026,.028],[0,0,0,.046,.049],[0,-.004,0,.054,.056],[0,-.045,0,.055,.057],[0,-.046,0,.03,.03]],t=>tone(c,t>.9?.6:1.03),8,12),loft([[0,-.03,0,.036,.038],[0,-.08,0,.035,.037],[0,-.15,0,.026,.029]],()=>tone(skin,.97),6,10)]:[loft([[0,.03,0,.026,.028],[0,0,0,.046,.049],[0,-.08,0,.049,.051],[0,-.105,0,.055,.056]],(t,q,g)=>tone(c,.9+.1*g),6,12),loft([[0,-.1,0,.05,.05],[0,-.096,0,.06,.061],[0,-.155,0,.066,.067],[0,-.157,0,.03,.03]],t=>tone(c,t>.9?.5:1.08),6,14)]),
    loft([[0,-.14,0,.025,.027],[0,-.18,0,.022,.026],[0,-.212,0,.02,.035],[0,-.24,0,.017,.034],[0,-.249,0,.004,.02]],()=>tone(skin,.97),8,10),
    f(-.025,-.002,.044,.0088),f(-.008,0,.056,.0094),f(.009,.001,.054,.0094),f(.025,.002,.046,.0088),loft([[0,-.185,.022,.009,.011],[-d*.006,-.215,.046,.009,.01],[-d*.014,-.246,.05,.007,.008],[-d*.015,-.249,.05,.002,.002]],()=>tone(skin,.95),5,6)]); }
// 일꾼: 걷어 올린 셔츠와 멜빵바지, 낮은 신발, 시대마다 다른 모자
function overall(c,o,skin){ const q=(x,y)=>lerp(.088,.094,ss(.84,.98,y))-Math.abs(x)*.12+.004, dk='#'+tone(o,.72).getHexString(); return fuse([
  loft([[0,.84,0,.112,.086],[0,.92,0,.124,.09],[0,1.0,0,.138,.09],[0,1.05,0,.143,.08],[0,1.09,0,.112,.068],[0,1.125,0,.056,.054]],(t,a,f)=>tone(c,.88+.12*f),14,20), loft([[0,.875,0,.118,.092],[0,.8,0,.122,.097],[0,.7,0,.14,.112],[0,.62,0,.135,.108],[0,.585,0,.05,.05],[0,.58,0,.003,.003]],(t,a,f)=>tone(o,.86+.14*f),12,22),
  surfc(4,6,(t,s)=>{ const y=lerp(.85,1.0,t),x=(s-.5)*lerp(.17,.13,t); return [x,y,q(x,y)+.006,tone(o,1.04)]; }), ...[-1,1].map(d=>loft([[d*.05,.985,.094,.004,.014],[d*.066,1.05,.082,.004,.014],[d*.075,1.096,.02,.004,.014],[d*.066,1.05,-.082,.004,.014],[d*.04,.87,-.098,.004,.014]],()=>C3(dk),16,6)),
  merge([['box',dk,0,.925,.101,.07,.05,.008],...[-1,1].flatMap(d=>[['sph','#e8c060',d*.05,.985,.102,.018,.018,.01],['sph',skin,d*.2,HEAD-.035,-.012,.034,.092,.062,d*.45,-d*.16]])]), loft([[0,1.07,-.004,.05,.05],[0,1.13,0,.044,.045],[0,1.22,.006,.046,.05]],t=>tone(skin,.95-.22*t),6,14),
  surfc(2,26,(t,s)=>{ const a=.3+s*5.68,[r,y]=[[.052,1.115],[.064,1.142],[.08,1.108]][Math.round(t*2)]; return [Math.sin(a)*r,y,Math.cos(a)*r,tone(c,t<.4?.7:1.04)]; })]); }
function slacks(o){ return fuse([loft([[0,.03,0,.03,.03],[0,0,0,.05,.053],[0,-.14,0,.05,.054],[0,-.26,0,.053,.057],[0,-.262,0,.06,.064],[0,-.298,0,.06,.064],[0,-.3,0,.04,.04]],(t,q,f)=>tone(o,t>.84?1.2:.84+.16*f),14,12),
  surfc(6,14,(s,q)=>{ const [y,z,a,b]=[[-.28,0,.036,.04],[-.305,.016,.045,.07],[-.33,.036,.052,.094],[-.343,.038,.053,.097],[-.36,.038,.054,.1],[-.36,.038,0,0],[-.36,.038,0,0]][Math.round(s*6)],w=q*-6.2832; return [Math.cos(w)*a,y,z+Math.sin(w)*b,C3(s>.55?'#3a2a24':'#6d5040')]; })]); }
const HATS=[['#e2bf72','#a8543a',.37],['#e2bf72','#6d7a4a',.37],['#dcb566','#8a5a3a',.35],['#d8b05c','#4a5a7a',.35],['#6a574c','#54443c',.255],['#f2b632','#fff4dc',.27],['#eef4f6','#58c9b0',.26]];
function hat(e){ const [c,band,R1]=HATS[e],soft=e>3, y0=HEAD+.085; return fuse([surfc(7,30,(t,q)=>{ const a=q*-6.2832,h=t*1.5708; return [Math.sin(a)*.232*Math.cos(h),y0+Math.sin(h)*(soft?.2:.215)*(1-.1*t*t),Math.cos(a)*.244*Math.cos(h)-.008,tone(c,(soft?1:.93+.1*(Math.round(t*7)%2))*(.9+.12*t))]; }),
  surfc(3,30,(t,q)=>{ const a=q*-6.2832,f=Math.cos(a),r=lerp(.225,soft&&f<.25?.25:R1,t); return [Math.sin(a)*r,y0-.006-t*(soft?.02:.03)+(soft?0:Math.sin(a*2)*.012*t),f*r*1.04-.008,tone(c,soft?.86:.98-.1*t)]; }),
  surfc(1,30,(t,q)=>{ const a=q*-6.2832; return [Math.sin(a)*.236,y0+.004+t*.036,Math.cos(a)*.248-.008,C3(band)]; })]); }
// 주인공의 붉은 목수건과 어깨 가방
function gear(){ const red='#d8452f', strap=(y,z,x)=>[x,y,z,.006,.016]; return fuse([surfc(5,14,(t,q)=>{ const a=Math.PI+(q-.5)*3.5,w=Math.abs(q-.5)*2,r=lerp(.088,.098+.028*(1-w),t); return [Math.sin(a)*r*lerp(1,1.28,t),lerp(1.128,1.06-.17*(1-w),t),Math.cos(a)*r*lerp(1,.9,t)-.012*Math.sin(t*3.1),tone(red,.92+.14*Math.sin(t*5+q*9)*t)]; }),
  loft([[-.11,1.1,.03,.014,.02],[-.06,1.085,.084,.016,.02],[0,1.068,.102,.018,.022],[.06,1.085,.084,.016,.02],[.11,1.1,.03,.014,.02]],()=>C3(red),12,8), merge([['sph','#b8341f',0,1.064,.11,.04,.036,.03]]), loft([[.004,1.06,.11,.012,.008],[.022,1.02,.118,.018,.007],[.03,.975,.116,.022,.005],[.032,.965,.115,.003,.003]],()=>C3(red),6,8), loft([[-.004,1.06,.11,.012,.008],[-.02,1.03,.117,.016,.007],[-.03,.995,.116,.02,.005],[-.031,.988,.115,.003,.003]],()=>tone(red,.88),6,8),
  loft([strap(1.1,.01,-.1),strap(1.02,.096,-.07),strap(.93,.1,.02),strap(.82,.096,.1),strap(.74,.03,.16),strap(.74,-.05,.16),strap(.86,-.1,.08),strap(.98,-.098,-.03),strap(1.08,-.05,-.1),strap(1.1,.01,-.1)],()=>C3('#6a4030'),30,6), merge([['box','#9a6238',.172,.68,-.01,.05,.13,.15],['box','#b87a48',.186,.71,-.01,.04,.08,.16],['sph','#e8c060',.208,.675,-.01,.014,.024,.024]])]); }
function person(e,farmer,i=0,K){ const g=new T.Group(), b=g.userData.body=new T.Group(), skin=K?SKIN[K.skin]:farmer?SKIN[0]:SKIN[i%4], hair=K?K.hair:farmer?HAIR[0]:HAIR[(i*3+e+1)%7], tied=K?K.tied:!farmer&&i%2===1, c=K?K.c:farmer?TUNIC[e]:['#efe2c4','#dccaa6','#e6dcd0'][i%3], o1=K?K.o:['#8a6a48','#6f7a58','#54698c'][(i+(e>3?2:0))%3], PT=farmer?'':o1, he=K?K.hat:e; // K: 마을 사람의 제 모습, hat -1은 맨머리
  const put=(p,k,make,x,y,z,m=mats.man)=>{ const o=new T.Mesh(g3(k,make),m), q=new T.Group(); o.castShadow=o.receiveShadow=true; q.position.set(x,y,z); q.add(o); p.add(q); return q; }, fk=skin+hair; g.add(b);
  if(farmer){ put(b,'mtrunk'+c+skin,()=>fuse([trunk(c,skin),gear()]),0,0,0); g.userData.skirt=put(b,'mskirt'+c,()=>skirt(c),0,HIP,0); }
  else put(b,'mwork'+c+o1+skin+he,()=>fuse([overall(c,o1,skin),...(he<0?[]:[hat(he)])]),0,0,0);
  put(b,'mhair'+hair+tied+farmer+(he<0),()=>hairdo(hair,tied,!farmer&&he>=0),0,0,0);
  put(b,'mskull',skull,0,HEAD,0,mats[fk]||(mats[fk]=new T.MeshLambertMaterial({map:faceTex(skin,hair)})));
  g.userData.limbs=[...[-1,1].map(d=>{ const o=put(b,'mthigh'+PT,()=>thigh(PT||PANTS),d*.07,HIP,0); o.userData.low=put(o,'mshin'+PT,farmer?shin:()=>slacks(o1),0,-.3,0); return o; }),...[-1,1].map(d=>{ const o=put(b,'mupper'+c,()=>upper(c),d*.137,1.03,0); o.rotation.z=d*.15; o.userData.low=put(o,'mfore'+c+skin+d+farmer,()=>fore(c,skin,d,!farmer),0,-.19,0); return o; })]; return g; }
// 걷기: 앞으로 내딛는 다리는 무릎이 굽고, 팔꿈치는 늘 조금 굽어 있다
function swing(o,a,ph){ const u=o.userData; u.body.position.y=Math.abs(Math.cos(ph))*.03*a; u.limbs.forEach((l,i)=>{ const q=ph+(i===1||i===2?Math.PI:0),s=Math.sin(q); l.rotation.x=s*a*(i>1?.85:.8); l.userData.low.rotation.x=i>1?-.16-a*(.7-.35*s):.04+Math.max(0,-Math.cos(q))*a*1.5; }); }
// ---- 모델 주인공: 모험가 몸(mint.gg, CC0)에 뼈대를 넣고 Quaternius(CC0) 동작을 입힌다. 자료는 hero_data.js, 없으면 예전 주인공을 쓴다 ----
const HD=typeof HERO_DATA!=='undefined'?HERO_DATA:null, heroTex={}; let heroBuf, heroGeo, heroActs, heroImg, heroMask;
const clay=(c,map)=>{ const m=new T.MeshLambertMaterial({color:c,map:map||null}); m.onBeforeCompile=mats.man.onBeforeCompile; return m; };
const heroArr=(r,C=Float32Array)=>new C(heroBuf||(heroBuf=Uint8Array.from(atob(HD.bin),c=>c.charCodeAt(0)).buffer),r[0],r[1]), heroDec=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
function heroClips(LEG){ if(heroActs) return heroActs; const out={}, nm=b=>HD.bones[b][0], has=new Set(HD.adv.names);
  for(const c of HD.clips) out[c.name]=new T.AnimationClip(c.name,c.dur,c.tr.filter(([b,k])=>k==='q'?has.has(nm(b)):nm(b)==='pelvis').map(([b,k,t,v])=>k==='q'?new T.QuaternionKeyframeTrack(nm(b)+'.quaternion',heroArr(t),heroArr(v)):new T.VectorKeyframeTrack(nm(b)+'.position',heroArr(t),Float32Array.from(heroArr(v),x=>x*LEG)))); // 골반 높이는 짧은 다리에 맞춘다
  const arm=/^(clavicle|upperarm|lowerarm|hand)_/, mix=(n,legs,arms)=>out[n]=new T.AnimationClip(n,-1,[...out[legs].tracks.filter(t=>!arm.test(t.name)),...out[arms].tracks.filter(t=>arm.test(t.name))]);
  mix('Stand_Drive','Idle_Loop','Driving_Loop'); mix('Ride','Sitting_Idle_Loop','Driving_Loop'); return heroActs=out; } // 서서 모는 탈것, 동물 등에 앉기
// 시대마다 윗옷 색을 바꾼 그림. 첫 시대는 본래 가죽옷 그대로. 윗옷 세모를 그림 자리에 칠해 가릴 곳을 정하고, 그 안의 가죽빛만 밝기를 살려 새 색으로 바꾼다
function heroSkin(e){ if(heroTex[e]) return heroTex[e]; const D=HD.adv, N=1024, cv=document.createElement('canvas'); cv.width=cv.height=N; const t=heroTex[e]=Object.assign(new T.CanvasTexture(cv),{flipY:false,colorSpace:T.SRGBColorSpace,anisotropy:4}), x=cv.getContext('2d',{willReadFrequently:true});
  const paint=()=>{ x.drawImage(heroImg,0,0,N,N); const im=x.getImageData(0,0,N,N), p=im.data;
    if(!heroMask){ const m=document.createElement('canvas'); m.width=m.height=N; const y=m.getContext('2d',{willReadFrequently:true}), uv=heroDec(D.uv,Uint16Array), reg=heroDec(D.reg,Uint8Array), ix=heroDec(D.idx,Uint16Array), k=N/65535; y.lineWidth=3; y.lineJoin='round';
      for(const [bit,c] of [[1,'#f00'],[4,'#00f']]){ y.fillStyle=y.strokeStyle=c; y.beginPath(); for(let i=0;i<ix.length;i+=3){ const a=ix[i],b=ix[i+1],q=ix[i+2]; if(!(reg[a]&reg[b]&reg[q]&bit)) continue; y.moveTo(uv[a*2]*k,uv[a*2+1]*k); y.lineTo(uv[b*2]*k,uv[b*2+1]*k); y.lineTo(uv[q*2]*k,uv[q*2+1]*k); y.closePath(); } y.fill(); y.stroke(); }
      heroMask=y.getImageData(0,0,N,N).data; }
    const w=e?C3(TUNIC[e]).convertLinearToSRGB():null;
    for(let i=0;i<p.length;i+=4){ const r=p[i],g=p[i+1],b=p[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);
      if(heroMask[i+2]>99&&mx-mn<mx*.28){ const v=(r+g+b)/3/150; p[i]=Math.min(255,196*v); p[i+1]=Math.min(255,150*v); p[i+2]=Math.min(255,104*v); } // 침낭말이 끝의 잿빛 원판은 천 빛깔로
      else if(w&&heroMask[i]>99&&g<r*.66&&b<=g&&mx-mn>mx*.3){ const v=(r*.5+g*.4+b*.1)/112; p[i]=Math.min(255,w.r*255*v); p[i+1]=Math.min(255,w.g*255*v); p[i+2]=Math.min(255,w.b*255*v); } }
    x.putImageData(im,0,0); t.needsUpdate=true; };
  if(!heroImg){ heroImg=new Image(); heroImg.src=D.tex; } if(heroImg.complete&&heroImg.naturalWidth) paint(); else heroImg.addEventListener('load',paint); return t; }
function hero(e){ const g=new T.Group(), b=g.userData.body=new T.Group(), rig=new T.Group(), D=HD.adv, B={}; g.add(b); b.add(rig);
  const par=HD.bones.map(q=>q[1]), N=HD.bones.map(q=>q[0]), qw=[], pw=[], bq=[], bp=[], bones=[], at=k=>new T.Vector3().fromArray(D.P[k]), end=Object.fromEntries(D.E);
  HD.bones.forEach(([n,p,t,r],i)=>{ const q=new T.Quaternion().fromArray(r), v=new T.Vector3().fromArray(t); if(p>=0){ v.applyQuaternion(qw[p]).add(pw[p]); q.premultiply(qw[p]); } qw.push(q); pw.push(v); }); // 동작을 만든 뼈대의 쉬는 자세
  const LEG=D.P.pelvis[1]/pw[1].y;
  N.forEach((n,i)=>{ if(n!=='root'&&!D.P[n]){ bones.push(null); bq.push(null); bp.push(null); return; } const q=qw[i].clone(); bp.push(n==='root'?new T.Vector3():at(n)); // 관절은 새 몸의 자리에, 뼈의 방향은 옛 뼈대대로 두어 동작이 그대로 먹게 한다
    if(/^(upperarm|lowerarm|hand|thigh|calf)_/.test(n)) q.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0).applyQuaternion(qw[i]),at(end[n]).sub(at(n)).normalize())); // 팔다리는 새 몸이 뻗은 쪽으로 맞춘다
    bq.push(q); const o=new T.Bone(); o.name=n; B[n]=o; bones.push(o); const p=par[i];
    if(p<0){ o.quaternion.copy(q); rig.add(o); } else { const iq=bq[p].clone().invert(); o.position.copy(bp[i]).sub(bp[p]).applyQuaternion(iq); o.quaternion.copy(iq).multiply(q); bones[p].add(o); } });
  rig.updateMatrixWorld(true);
  if(!heroGeo){ const q=heroGeo=new T.BufferGeometry(), set=(k,v,n,nm)=>q.setAttribute(k,new T.BufferAttribute(v,n,!!nm)); set('position',Float32Array.from(heroDec(D.pos,Int16Array),v=>v*D.S/32767),3); set('normal',heroDec(D.nor,Int8Array),3,1); set('uv',heroDec(D.uv,Uint16Array),2,1); set('skinIndex',heroDec(D.ji,Uint8Array),4); set('skinWeight',heroDec(D.jw,Uint8Array),4,1); q.setIndex(new T.BufferAttribute(heroDec(D.idx,Uint16Array),1)); }
  const o=new T.SkinnedMesh(heroGeo,clay('#ffffff',heroSkin(e))); o.bind(new T.Skeleton(D.names.map(n=>B[n])),new T.Matrix4()); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; rig.add(o); rig.scale.setScalar(1.69/1.85);
  const CL=heroClips(LEG), mx=new T.AnimationMixer(rig), A={}; for(const k in CL){ A[k]=mx.clipAction(CL[k]); A[k].play(); A[k].setEffectiveWeight(0); }
  let cur='Idle_Loop', use='Interact', still=1, wide=0, run=0, act=0, last=0; A[cur].setEffectiveWeight(1); const F=new T.Vector3(), Q=new T.Quaternion(), Qi=new T.Quaternion(), Rq=new T.Quaternion(), Qw=new T.Quaternion(), V=new T.Vector3();
  const LN=[B.thigh_l,B.thigh_r,B.foot_l,B.foot_r,B.Head], lean=(o,a)=>{ o.parent.getWorldQuaternion(Q); o.quaternion.premultiply(Rq.setFromAxisAngle(F,a).premultiply(Qi.copy(Q).invert()).multiply(Q)); }; // 세상 기준으로 뼈를 더 돌린다
  // v 걷는 빠르기, mode 'drive' 'stand' 'ride' 'sit' 'air' 또는 '', hit 막 손을 쓴 남은 시간, chop 도끼질인지. 골반 높이를 돌려준다 (앉을 자리에 엉덩이를 맞추는 데 쓴다)
  g.userData.pose=(dt,v,mode,hit,chop)=>{ if(hit>last){ act=.8; use=chop?'TreeChopping_Loop':'Interact'; if(cur===use) A[use].time=0; } last=hit; act-=dt;
    const to=mode==='drive'?'Driving_Loop':mode==='stand'?'Stand_Drive':mode==='ride'?'Ride':mode==='sit'?'Sitting_Idle_Loop':mode==='air'?'Jump_Loop':v<.3?(act>0?use:'Idle_Loop'):v<2.2?'Walk_Loop':v<4.3?'Jog_Fwd_Loop':'Sprint_Loop';
    if(to!==cur){ A[to].reset().setEffectiveWeight(1).crossFadeFrom(A[cur],.18,false); A[to].play(); cur=to; }
    A[cur].timeScale=cur==='Walk_Loop'?Math.max(.7,v/1.5):cur==='Jog_Fwd_Loop'?v/2.8:cur==='Sprint_Loop'?v/4.6:cur==='Interact'?2.4:cur==='TreeChopping_Loop'?1.2:1; mx.update(dt);
    const k=Math.min(1,dt*6); still+=((cur==='Idle_Loop'||cur===use||cur==='Stand_Drive'?1:0)-still)*k; wide+=((cur==='Ride'?1:0)-wide)*k; run+=((cur==='Sprint_Loop'?1:cur==='Jog_Fwd_Loop'?.5:0)-run)*k;
    for(const o of LN){ const u=o.userData; if(u.w&&o.quaternion.equals(u.w)) o.quaternion.copy(u.b); else (u.b||(u.b=new T.Quaternion())).copy(o.quaternion); } // 동작이 멈춰 있는 뼈는 mixer가 다시 써 주지 않는다. 지난번에 더 돌린 값이 남아 있으면 본래 값으로 되돌려 돌림이 쌓이지 않게 한다
    rig.updateMatrixWorld(true); V.setFromMatrixPosition(B.pelvis.matrixWorld); b.worldToLocal(V); rig.getWorldQuaternion(Qw); F.set(0,0,1).applyQuaternion(Qw);
    for(const [n,d] of [['l',-1],['r',1]]){ lean(B['thigh_'+n],d*.14*still); lean(B['foot_'+n],-d*.14*still); } // 쉴 때 벌어진 다리를 모은다
    if(wide>.01){ F.set(0,1,0); lean(B.thigh_l,.5*wide); lean(B.thigh_r,-.5*wide); } // 동물 등에서는 무릎을 벌린다
    F.set(1,0,0).applyQuaternion(Qw); lean(B.Head,-.3*(.5+.5*still)-.4*run); for(const o of LN) (o.userData.w||(o.userData.w=new T.Quaternion())).copy(o.quaternion); return V.y; }; // 큰 머리가 앞으로 숙지 않게 든다. 달릴 때는 더 든다
  return g; }


// ---- 받아 온 모델 (mint.gg, CC0): 이웃과 일손, 돌과 광석, 건물 8가지, 멧돼지. 자료는 model_data.js, 없으면 예전 모양을 쓴다 ----
const MD=typeof MODEL_DATA!=='undefined'?MODEL_DATA:null, statC={}, rigC={}; let statWait=0;
// 줄여 구운 모델: 가장 긴 변이 1, 바닥 y=0, 앞 +z. 그림이 풀릴 때까지는 재질을 숨겨 검게 보이지 않게 한다
function stat(n){ if(statC[n]) return statC[n]; const D=MD[n], g=new T.BufferGeometry(), im=new Image(), map=Object.assign(new T.Texture(im),{flipY:false,colorSpace:T.SRGBColorSpace,anisotropy:4}), s=statC[n]={g,D,im,map,ok:false,mats:[]};
  g.setAttribute('position',new T.BufferAttribute(heroDec(D.pos,Int16Array),3,true)); g.setAttribute('normal',new T.BufferAttribute(heroDec(D.nor,Int8Array),3,true)); g.setAttribute('uv',new T.BufferAttribute(heroDec(D.uv,Uint16Array),2,true)); g.setIndex(new T.BufferAttribute(heroDec(D.idx,Uint16Array),1));
  statWait++; im.onload=()=>{ map.needsUpdate=true; s.ok=true; statWait--; for(const m of s.mats) m.visible=true; }; im.onerror=()=>{ statWait--; }; im.src=D.tex; s.mat=statMat(s); return s; }
const statMat=(s,c='#ffffff')=>{ const m=clay(c,s.map); m.visible=s.ok; s.mats.push(m); return m; };
// 광석은 석탄 바위 하나를 쓰고 검은 덩이만 제 빛깔로 칠한다
function tinted(n,c){ const key=n+c; if(statC[key]) return statC[key]; const s=stat(n), cv=document.createElement('canvas'), map=Object.assign(new T.CanvasTexture(cv),{flipY:false,colorSpace:T.SRGBColorSpace,anisotropy:4}), mat=clay('#ffffff',map); mat.visible=false; statWait++;
  const paint=()=>{ const N=cv.width=cv.height=s.im.naturalWidth, x=cv.getContext('2d',{willReadFrequently:true}); x.drawImage(s.im,0,0); const d=x.getImageData(0,0,N,N), q=d.data, t=C3(c).convertLinearToSRGB();
    for(let i=0;i<q.length;i+=4){ const l=(q[i]+q[i+1]+q[i+2])/3, k=Math.max(0,Math.min(1,(95-l)/30)), b=.75+l/110; q[i]=q[i]*(1-k)+t.r*255*b*k; q[i+1]=q[i+1]*(1-k)+t.g*255*b*k; q[i+2]=q[i+2]*(1-k)+t.b*255*b*k; } x.putImageData(d,0,0); map.needsUpdate=true; mat.visible=true; statWait--; };
  if(s.ok) paint(); else s.im.addEventListener('load',paint); return statC[key]={...s,map,mat}; }
const statObj=(n,w,h,mat)=>{ const s=stat(n), m=new T.Mesh(s.g,mat||s.mat), g=new T.Group(); m.castShadow=m.receiveShadow=true; m.scale.setScalar(Math.min(w/Math.max(s.D.size[0],s.D.size[2]),h/s.D.size[1])); g.add(m); return g; };
const NEWB={house:[2,1.95],well:[1.45,1.75],scare:[1.4,1.7],forge:[1.95,2],factory:[2.1,2.2],apt:[1.7,2.6],refinery:[2,2],tower:[2,3.9]}; // 새 건물이 차지할 너비와 높이
const PUFF={forge:[0,1.9,-.46],factory:[.55,1.74,-.1]}, LAMPZ={house:1.3,apt:1.1,tower:1.25}; // 새 건물의 굴뚝 자리와, 창 불빛이 벽에 묻히지 않게 내미는 거리
const bld=k=>MD&&MD[k]&&NEWB[k]?statObj(k,...NEWB[k]):model(k,()=>tiled(ART[k]()));
const ORE={stone:['rock'],clay:['ore','#b3694a'],copper:['ore','#d8763a'],iron:['ore','#8c3f34'],coal:['ore'],sand:['ore','#ead29a'],rockw:['rock'],copperw:['ore','#d8763a'],ironw:['ore','#8c3f34'],coalw:['ore'],sandw:['ore','#ead29a']};
const oreObj=k=>{ const [n,c]=ORE[k], s=c?tinted(n,c):stat(n); if(n==='rock') s.mat.color.setRGB(.62,.64,.7); return statObj(n,1.5,1.2,s.mat); };
// 이웃: 통짜 모델의 점을 자리로 나눠 다리와 팔 뼈에 맡긴다. userData.body, limbs, limbs[i].userData.low가 person()과 같은 모양이라 swing()과 괭이질이 그대로 먹는다
// 단위: 키 1.85, 발바닥 y=0, 앞 +z. h 게임 속 키, hip 다리가 도는 높이, top 다리로 치기 시작하는 높이(치맛단), kn 무릎, lx 다리 간격, arm [어깨, 팔꿈치, 손끝, 굵기, 이 높이 아래만]. arm이 없으면 팔은 몸과 함께만 움직인다
const FOLK3D={ dalle:{h:.98,hip:.42,top:.31,kn:.2,lx:.09,arm:[[.16,.72,-.0],[.25,.58,0],[.34,.43,0],.085,.72]}, gomchi:{h:1.2,hip:.6,top:.56,kn:.3,lx:.14,arm:[[.33,1.1,-.08],[.42,.85,-.1],[.44,.42,.02],.16,1.15]}, sori:{h:1.22,hip:.44,top:.4,kn:.24,lx:.13}, bori:{h:1.36,hip:.44,top:.38,kn:.2,lx:.14},
  miru:{h:1.24,hip:.45,top:.37,kn:.2,lx:.1,arm:[[.18,.82,.02],[.3,.66,.05],[.42,.45,.1],.12,.84]}, soedol:{h:1.34,hip:.56,top:.46,kn:.25,lx:.15,arm:[[.4,1.1,-.08],[.52,.85,-.02],[.52,.55,.1],.3,1.05]}, hanui:{h:1.2,hip:.42,top:.36,kn:.2,lx:.11,arm:[[.24,.88,0],[.36,.68,0],[.44,.45,.02],.12,.92]},
  nuri:{h:1.24,hip:.45,top:.34,kn:.17,lx:.12,arm:[[.2,.82,-.02],[.35,.58,0],[.43,.38,.02],.11,.86],one:1}, farmer:{h:1.22,hip:.46,top:.42,kn:.24,lx:.17,ox:.12,lm:.36} }; // one 한쪽 팔만(다른 손은 플라스크), ox 몸 가운데를 맞추는 밀기, lm 이보다 바깥(쇠스랑)은 다리로 치지 않는다
const ss3=(a,b,v)=>{ v=Math.max(0,Math.min(1,(v-a)/(b-a))); return v*v*(3-2*v); };
function villager(id,i=0,h){ const S=FOLK3D[id], A=S.arm, c=rigC[id]||(rigC[id]=(()=>{ const st=stat(id), k=1.85/st.D.size[1], g=st.g, P=g.attributes.position, n=P.count, pos=new Float32Array(n*3), ji=new Uint8Array(n*4), jw=new Float32Array(n*4);
    const seg=(p,a,b)=>{ const d=b.map((v,i)=>v-a[i]), t=Math.max(0,Math.min(1,d.reduce((s,v,i)=>s+v*(p[i]-a[i]),0)/d.reduce((s,v)=>s+v*v,0))); return Math.hypot(...a.map((v,i)=>v+d[i]*t-p[i])); };
    for(let i=0;i<n;i++){ const x=P.getX(i)*k+(S.ox||0), y=P.getY(i)*k, z=P.getZ(i)*k, L=x<0?0:1; pos.set([x,y,z],i*3);
      let leg=ss3(S.top+.02,S.top-.06,y)*(S.hip-S.top>.07?1:ss3(.0,.05,Math.abs(x))), arm=0, low=0; if(S.lm&&Math.abs(x)>S.lm) leg=0;
      if(A&&!(S.one&&L===0)&&y<A[4]){ const q=[Math.abs(x),y,z]; arm=ss3(A[3]+.03,A[3]-.03,Math.min(seg(q,A[0],A[1]),seg(q,A[1],A[2])))*ss3(A[0][0]-.05,A[0][0]+.05,q[0]+(A[0][1]-y)*.25)*ss3(A[4],A[4]-.08,y); low=ss3(A[1][1]+.06,A[1][1]-.06,y); if(arm>.3) leg=0; }
      const kn=ss3(S.kn+.05,S.kn-.05,y); if(arm>0){ ji.set([0,5+L,7+L,0],i*4); jw.set([1-arm,arm*(1-low),arm*low,0],i*4); } else { ji.set([0,1+L,3+L,0],i*4); jw.set([1-leg,leg*(1-kn),leg*kn,0],i*4); } } // 뼈: 0 몸, 1/2 넓적다리, 3/4 정강이, 5/6 위팔, 7/8 아래팔
    const G=new T.BufferGeometry(); G.setAttribute('position',new T.BufferAttribute(pos,3)); for(const a of ['normal','uv']) G.setAttribute(a,g.attributes[a]); G.setAttribute('skinIndex',new T.BufferAttribute(ji,4)); G.setAttribute('skinWeight',new T.BufferAttribute(jw,4)); G.setIndex(g.index);
    return {G,st,mats:[st.mat]}; })());
  const o=new T.Group(), b=o.userData.body=new T.Bone(), at=(p,x,y,z,q=[0,0,0])=>{ const c=new T.Bone(); c.position.set(x-q[0],y-q[1],z-q[2]); p.add(c); return c; }; o.add(b);
  const th=[-1,1].map(d=>at(b,d*S.lx,S.hip,0)), sh=th.map(t=>at(t,0,S.kn-S.hip,0)), a0=A?A[0]:[.2,.8,0], a1=A?A[1]:[.3,.6,0], ua=[-1,1].map(d=>at(b,d*a0[0],a0[1],a0[2])), fa=ua.map((u,j)=>at(u,(j?1:-1)*(a1[0]-a0[0]),a1[1]-a0[1],a1[2]-a0[2]));
  const v=id==='farmer'?i%3:0, mat=c.mats[v]||(c.mats[v]=statMat(c.st,['#ffffff','#e6ecfa','#fbead6'][v])); // 이름 없는 일손은 같은 몸을 함께 쓰고 빛깔과 키만 조금씩 다르다
  o.updateMatrixWorld(true); const mesh=new T.SkinnedMesh(c.G,mat); mesh.castShadow=mesh.receiveShadow=true; mesh.frustumCulled=false; o.add(mesh); mesh.bind(new T.Skeleton([b,...th,...sh,...ua,...fa]),new T.Matrix4());
  o.userData.limbs=[...th.map((t,j)=>(t.userData.low=sh[j],t)),...ua.map((t,j)=>(t.userData.low=fa[j],t))]; o.scale.setScalar((h||S.h*(id==='farmer'?.93+(i*7%5)*.035:1))/1.85); return o; }
// 멧돼지: 다리 넷과 머리를 나눠 pose()가 쓰는 rig 모양(neck, legs)에 맞춘다. 앞은 +x
function boar3(){ const c=rigC.boar||(rigC.boar=(()=>{ const st=stat('boar'), g=st.g, P=g.attributes.position, N=g.attributes.normal, n=P.count, s=.86/st.D.size[1], pos=new Float32Array(n*3), nor=new Float32Array(n*3), ji=new Uint8Array(n*4), jw=new Float32Array(n*4);
    for(let i=0;i<n;i++){ const x=P.getZ(i)*s, y=P.getY(i)*s, z=-P.getX(i)*s; pos.set([x,y,z],i*3); nor.set([N.getZ(i),N.getY(i),-N.getX(i)],i*3); const leg=ss3(.36,.24,y), head=ss3(.28,.42,x+(y-.5)*.15)*(1-leg), L=(x>0?2:0)+(z>0?0:1); ji.set([0,1,2+L,0],i*4); jw.set([1-leg-head,head,leg,0],i*4); }
    const G=new T.BufferGeometry(); G.setAttribute('position',new T.BufferAttribute(pos,3)); G.setAttribute('normal',new T.BufferAttribute(nor,3)); G.setAttribute('uv',g.attributes.uv); G.setAttribute('skinIndex',new T.BufferAttribute(ji,4)); G.setAttribute('skinWeight',new T.BufferAttribute(jw,4)); G.setIndex(g.index);
    const mat=statMat(st); mat.color.setRGB(1.7,1.55,1.4); return {G,mat}; })()); // 어두운 털을 게임 빛에 맞게 밝힌다
  const o=new T.Group(), bn=(x,y,z)=>{ const b=new T.Bone(); b.position.set(x,y,z); o.add(b); return b; }, root=bn(0,0,0), neck=bn(.3,.55,0), legs=[[-.35,.1],[-.35,-.1],[.25,.1],[.25,-.1]].map(([x,z])=>[bn(x,.34,z),new T.Group(),(x>0?Math.PI:0)+(z>0?Math.PI:0)]);
  o.updateMatrixWorld(true); const m=new T.SkinnedMesh(c.G,c.mat); m.castShadow=m.receiveShadow=true; m.frustumCulled=false; o.add(m); m.bind(new T.Skeleton([root,neck,...legs.map(l=>l[0])]),new T.Matrix4());
  o.userData.rig={neck,head:null,ears:null,tail:null,legs,down:-.5,nod:0,gait:6}; return o; }
// ---- 채집하는 것들의 자리 ----
const spots={ // [x,z] 목록
  tree:[...Array(26)].map((_,i)=>{ const s=i%2; return [(s?18:-18.5)+(s?1:-1)*(Math.floor(i/2)%3)*1.9+rnd()*.8,-9+Math.floor(i/6)*3.4+rnd()*1.4]; }),
  berry:[...Array(10)].map((_,i)=>[-6.8+i*1.5+rnd()*.5,10.4+rnd()*1.2]), grass:[...Array(14)].map((_,i)=>[-9+i*1.4+rnd()*.6,-9.9-rnd()*1.7]),
  fish:[...Array(8)].map((_,i)=>[-10+i*3+rnd(),-37-rnd()*5]), rabbit:[], deer:[], wolf:[],
};
const roam={rabbit:[14.2,17.4,-5.5,3.6,10],deer:[-10,11,-17,-12.8,12],wolf:[-27,-23,-6,7,5]}; // x0,x1,z0,z1,수
const veins={stone:[-15.4,5.6,S],clay:[-14.8,9.6,'#b3694a'],copper:[-15.8,2.2,'#c97b4a'],iron:[-15.8,-1.2,'#7c4d48'],coal:[-15.6,-4.4,'#2f2f38'],sand:[15.2,10,'#e2d2a8'],oil:[15.4,6.6,'#2b2733']};
// 돌무더기와 광맥이 생길 자리: 종류마다 제 터에서 가까운 순서로 여러 곳. 밭, 길, 물, 짐승 터, 다른 채집물과 겹치지 않게 고른다 (늘 같은 자리라 저장본의 자리 번호와 맞는다)
const veinAt={}; { const taken=Object.values(spots).flat(), box=Object.values(roam), ok=(x,z)=>!(Math.abs(x)<13.2&&Math.abs(z)<9.2)&&trail(x,z)<.25&&height(x,z)>SEA+.5&&!World.deck(x,z)&&Math.hypot(x-1.2,z-13.5)>3&&!box.some(b=>x>b[0]-1&&x<b[1]+1&&z>b[2]-1&&z<b[3]+1)&&taken.every(p=>Math.hypot(p[0]-x,p[1]-z)>2.3);
  for(const k in veins){ const [ax,az]=veins[k], L=veinAt[k]=[]; for(let i=0;L.length<Farm.VEIN_SPOTS&&i<600;i++){ const a=i*2.39996, r=Math.sqrt(i)*1.5, x=ax+Math.cos(a)*r, z=az+Math.sin(a)*r; if(ok(x,z)){ L.push([x,z]); taken.push([x,z]); } } } }

const eco={}, vein={}, tiles=[], pick=[], people=[]; let ground=[], ringMesh, ghost, ghostKey, landmark, markEra=-1, orbit, puffs=[];
const V3=(x,z,y=0)=>new T.Vector3(x,height(x,z)+y,z);
const wild=new Map(), marks=new Map(); // 지금 곁에 있는 채집물, 거점과 자취
const TRUNK=[['tap','#8a5a3c',0,.55,0,.34,1.25,.34],['tap','#8a5a3c',.2,1.15,.05,.16,.8,.16,0,-.6],['tap','#8a5a3c',-.18,1.2,-.06,.15,.7,.15,0,.55],['cone','#7a4e34',0,.1,0,.6,.3,.6]];
const CROWN=[[0,1.95,0,.82],[.58,1.72,.18,.58],[-.56,1.78,-.15,.6],[.08,2.5,-.05,.6],[-.1,1.7,.5,.5]];
const GREENS=[['#3f8048','#b4d060'],['#3c8468','#a0d098'],['#5c8a38','#d2d864']];
function leafModel(key,make){ const g=cache[key]||(cache[key]=make()); const m=new T.Mesh(g,mats.leaf); m.castShadow=m.receiveShadow=true; return m; }
function treeModel(i){ const g=new T.Group(); g.add(model('trunk',TRUNK),leafModel('crown'+i%3,()=>canopy(CROWN,34,...GREENS[i%3]))); return g; }

// ---- 번짐과 가장자리 어둠: 다 그린 화면을 작게 줄여 밝은 곳만 흐리게 얹는다 ----
const FX={on:true};
function fxInit(){ const V='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk=(f,un)=>new T.ShaderMaterial({uniforms:{m:{value:null},...un},vertexShader:V,fragmentShader:'varying vec2 u;uniform sampler2D m;'+f,depthTest:false,depthWrite:false});
  FX.cam=new T.OrthographicCamera(-1,1,1,-1,0,1); FX.quad=new T.Mesh(new T.PlaneGeometry(2,2)); FX.quad.frustumCulled=false; FX.scene=new T.Scene(); FX.scene.add(FX.quad);
  FX.cut=mk('uniform vec2 px;uniform float th;void main(){vec3 c=(texture2D(m,u+px*vec2(-1.,-1.)).rgb+texture2D(m,u+px*vec2(1.,-1.)).rgb+texture2D(m,u+px*vec2(-1.,1.)).rgb+texture2D(m,u+px).rgb)*.25;float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*(max(l-th,0.)/max(l,.001)),1.);}',{px:{value:new T.Vector2()},th:{value:.8}});
  FX.blur=mk('uniform vec2 px;void main(){vec3 c=texture2D(m,u).rgb*.227+(texture2D(m,u+px*1.385).rgb+texture2D(m,u-px*1.385).rgb)*.316+(texture2D(m,u+px*3.231).rgb+texture2D(m,u-px*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}',{px:{value:new T.Vector2()}});
  FX.copy=mk('void main(){gl_FragColor=texture2D(m,u);}',{});
  FX.mix=mk('uniform sampler2D w;uniform float k;uniform float vg;void main(){vec3 b=texture2D(m,u).rgb*.55+texture2D(w,u).rgb*.65;float d=length((u-.5)*vec2(1.25,1.));gl_FragColor=vec4(b*k,1.-vg*smoothstep(.42,.95,d));}',{w:{value:null},k:{value:.6},vg:{value:.2}});
  Object.assign(FX.mix,{transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.SrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}); } // 화면 = 번짐 + 화면 x 가장자리 어둠
function fxSize(){ if(!FX.cam) return; const v=R.getDrawingBufferSize(new T.Vector2()),w=v.x,h=v.y,o={depthBuffer:false}; for(const k of ['src','a','b','c','d']) if(FX[k]) FX[k].dispose();
  FX.src=new T.FramebufferTexture(w,h); FX.src.minFilter=FX.src.magFilter=T.LinearFilter; FX.w=w; FX.h=h;
  FX.a=new T.WebGLRenderTarget(w>>2||1,h>>2||1,o); FX.b=new T.WebGLRenderTarget(w>>2||1,h>>2||1,o); FX.c=new T.WebGLRenderTarget(w>>3||1,h>>3||1,o); FX.d=new T.WebGLRenderTarget(w>>3||1,h>>3||1,o); }
function fxDraw(){ if(!FX.on||!FX.src) return; const go=(mat,from,to,x=0,y=0)=>{ mat.uniforms.m.value=from; if(mat.uniforms.px) mat.uniforms.px.value.set(x,y); FX.quad.material=mat; R.setRenderTarget(to); R.render(FX.scene,FX.cam); }, {a,b,c,d}=FX;
  R.copyFramebufferToTexture(FX.src); go(FX.cut,FX.src,a,1/FX.w,1/FX.h);
  go(FX.blur,a.texture,b,1/a.width,0); go(FX.blur,b.texture,a,0,1/a.height); go(FX.copy,a.texture,c);
  go(FX.blur,c.texture,d,1/c.width,0); go(FX.blur,d.texture,c,0,1/c.height);
  FX.mix.uniforms.w.value=c.texture; R.autoClear=false; go(FX.mix,a.texture,null); R.autoClear=true; }

function init(canvas){
  R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); // 휴대폰도 가장자리를 다듬는다. 느리면 아래 frame()이 해상도부터 덜어 낸다
  R.setPixelRatio(ratio); R.shadowMap.enabled=true; R.shadowMap.autoUpdate=false; R.shadowMap.type=T.PCFShadowMap; fxInit();
  scene=new T.Scene(); scene.fog=new T.Fog('#cfe0dd',30,190); cam=new T.PerspectiveCamera(46,1,.15,900);
  mats.solid=new T.MeshLambertMaterial({vertexColors:true}); mats.glow=new T.MeshBasicMaterial({vertexColors:true}); mats.plantlife=seasonal(new T.MeshLambertMaterial({vertexColors:true}),.8); painted(mats.solid); mats.earth=earthy(new T.MeshLambertMaterial({vertexColors:true}));
  mats.fur=furry(new T.MeshLambertMaterial({vertexColors:true}));
  mats.man=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}); mats.man.onBeforeCompile=s=>rimmed(s,.5);
  mats.leaf=leafy(new T.MeshLambertMaterial({vertexColors:true,map:leafTexture(),alphaTest:.45,side:T.DoubleSide}));
  shapes();
  hemi=new T.HemisphereLight('#dcecff','#c8a868',2.3); scene.add(hemi); torch=new T.PointLight('#ffb060',0,17,1.4); spark=new T.PointLight('#7fd8ff',0,13,1.4); scene.add(torch,spark);
  sun=new T.DirectionalLight('#ffd592',3.6); scene.add(sun.target); sun.castShadow=true; sun.shadow.mapSize.set(LITE?1024:2048,LITE?1024:2048); sun.shadow.bias=-.0006; sun.shadow.normalBias=.05;
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:26,bottom:-26,near:1,far:130}); scene.add(sun);
  sky(); sea(); lava(); forest(); meadow(); rainfall(); caveDecor(); isles(); fence(); for(let q=0;q<LOWS.length;q++) lowChunk(q);
  // 채집물
  for(const k of ['tree','berry','grass','fish']) eco[k]=spots[k].map(([x,z],i)=>{
    const o=k==='tree'?treeModel(i)
      :k==='berry'?leafModel('bush',()=>canopy([[0,.38,0,.44],[.32,.34,.1,.32],[-.32,.33,-.06,.34]],16,'#2f6a3c','#9fc258',ring(12,.46,(x,z,j)=>[x,.3+(j%3)*.15,z*.8,.055,'#d8324e'])))
      :k==='grass'?model('grass',ring(9,.2,(x,z,j)=>['cone',j%2?'#8fb04a':'#5f9040',x,.36,z,.09,.75+(j%3)*.2,.09,0,-x*1.2,z*1.2]).concat(ring(3,.12,(x,z)=>['sph','#f3d27a',x,.85,z,.09,.16,.09])),'plantlife')
      :model('fish',[['tor','*#fff0dc',0,.06,0,1.8,1.8,.4,0,0,1.571],['sph','#7f9fb0',0,.3,0,1,.3,.3,0,.4],['cone','#7f9fb0',-.55,.08,0,.4,.4,.14,0,-1.1]]);
    o.position.copy(k==='fish'?new T.Vector3(x,SEA+.1,z):V3(x,z,-.05)); o.rotation.y=k==='fish'?0:rnd()*6; o.userData={job:{tree:'wood',grass:'fiber'}[k]||k,full:k==='tree'?1.25+rnd()*.5:k==='grass'?.8:1,s:0,on:false}; return add(o); });
  for(const k in roam){ const [x0,x1,z0,z1,n]=roam[k]; eco[k]=[...Array(n)].map((_,i)=>{ const o=k==='deer'?deer(['buck','doe','doe','fawn'][i%4]):k==='wolf'?wolf():rabbit(i%3?'rabbit':'hare'); const x=lerp(x0,x1,rnd()),z=lerp(z0,z1,rnd()); o.position.copy(V3(x,z)); Object.assign(o.userData,{job:k,full:(k==='rabbit'?.8:.95)*(o.userData.size||1),s:0,on:false,box:roam[k],to:[x,z],wait:rnd()*4,ph:rnd()*6}); o.rotation.y=rnd()*6.283; return add(o); }); }
  for(const k in veins){ const c=veins[k][2]; vein[k]=veinAt[k].map(([x,z],i)=>{ const o=MD&&MD.ore&&ORE[k]?oreObj(k):model('v'+k,k==='oil'?[['cyl',c,0,.05,0,1.8,.1,1.5],['rock',D,.8,.2,.3,.5,.5,.5],['rock',D,-.8,.15,-.3,.6,.4,.5]]:[['rock',k==='clay'||k==='sand'?c:'#8b8388',0,.35,0,1.5,1.1,1.3],['rock',c,.6,.3,.35,.8,.7,.7],['rock',c,-.45,.6,.3,.6,.6,.55],['rock',c,.1,.85,-.1,.55,.5,.5]]); o.position.copy(V3(x,z)); o.rotation.y=i*1.7; o.userData={job:k,spot:i,s:0,full:1,on:false}; return add(o); }); }
  // 칸
  const pg=new T.PlaneGeometry(W*.94,W*.94); pg.rotateX(-Math.PI/2);
  for(let i=0;i<Farm.COLS*Farm.ROWS;i++){ const m=new T.Mesh(pg,new T.MeshLambertMaterial({color:'#b7b26a',transparent:true,opacity:.3,depthWrite:false})); m.position.copy(at(i)).y=.03; m.receiveShadow=true; scene.add(m); ground.push(m); tiles.push({key:'',o:null}); }
  ringMesh=new T.Mesh(new T.RingGeometry(.9,1.05,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff3c4',transparent:true,opacity:.9,depthTest:false})); ringMesh.visible=false; ringMesh.renderOrder=5; scene.add(ringMesh);
  for(let i=0;i<14;i++){ const m=new T.Mesh(base.sph,new T.MeshBasicMaterial({color:'#f3e4dc',transparent:true,opacity:0,depthWrite:false})); m.visible=false; scene.add(m); puffs.push({m,a:i/14}); }
  controls(canvas); addEventListener('resize',size); size();
}
// 장면에서 뺄 때 그것만 쓰던 것(뼈대 텍스처, 수정 모양)을 함께 버린다. 그냥 빼기만 하면 돌아다닐수록 쌓인다
const gone=o=>{ if(!o) return; scene.remove(o); o.traverse(a=>{ if(a.skeleton) a.skeleton.dispose(); if(a.isInstancedMesh) a.dispose(); if(a.geometry&&a.geometry.userData.own) a.geometry.dispose(); }); };
const add=o=>{ o.scale.setScalar(.001); o.visible=false; scene.add(o); pick.push(o); return o; };
const CX=(Farm.COLS-1)/2, CZ=(Farm.ROWS-1)/2, at=i=>new T.Vector3((i%Farm.COLS-CX)*W,0,(Math.floor(i/Farm.COLS)-CZ)*W);

const NOISE=`float h(vec2 p){return fract(sin(dot(mod(p,289.),vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const STARS=`vec3 stars(vec3 v,float t){vec2 q=v.xz/(1.2+v.y)*1.;float az=q.x,el=q.y;vec2 g=q*120.;vec2 id=floor(g),f=fract(g)-.5;float r=h(id);
        float tw=.65+.35*sin(t*2.+r*90.);float st=step(.72,r)*smoothstep(.16*(.4+r*r),.0,length(f-(vec2(h(id+3.),h(id+7.))-.5)*.6))*tw;
        vec2 g2=q*42.;vec2 i2=floor(g2);float r2=h(i2+40.);st+=step(.93,r2)*smoothstep(.13,.0,length(fract(g2)-.5-(vec2(h(i2+5.),h(i2+9.))-.5)*.5))*1.6;
        float band=dot(q,normalize(vec2(.8,.6)))+(fbm(q*3.)-.5)*.35;float mw=exp(-band*band*22.)*(.35+.9*fbm(q*7.+3.));mw*=1.-.75*smoothstep(.45,.7,fbm(q*9.+11.));
        vec3 sc=mix(vec3(.75,.84,1.),vec3(1.,.86,.72),h(id+13.));float hz=smoothstep(.0,.22,v.y);
        return hz*(sc*st+vec3(.42,.46,.78)*mw*.75+vec3(.65,.38,.55)*mw*mw*.35);}`;
let dome, water;
// 바다의 밤낮은 하늘과 따로 둔다 (정거장에서는 하늘만 밤)
const WN={value:0};
const SKYU=()=>({t:uni.t,sun:uni.sunAt,moon:uni.moon,night:uni.night,cover:uni.cover,gloom:uni.gloom,haze:uni.haze,dusk:uni.dusk,flash:uni.flash,fogc:uni.fogc,cam:uni.cam});
function sky(){ // 해, 달, 별, 은하수, 구름. 고개를 들면 하늘 꼭대기까지 보인다
  uni.sunAt={value:new T.Vector3(.8,.5,-.3).normalize()};
  dome=new T.Mesh(new T.SphereGeometry(500,40,30),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:SKYU(),
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 d;uniform float t,night,cover,gloom,dusk,flash,haze;uniform vec3 sun,moon,fogc;${NOISE}${STARS}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sun),0.),m=max(dot(v,moon),0.);
      vec3 day=mix(vec3(.82,.90,.88),vec3(.27,.55,.90),smoothstep(.0,.42,y));
      vec3 nt=mix(vec3(.19,.17,.30),vec3(.025,.045,.13),smoothstep(-.02,.5,y));
      vec3 c=mix(day,nt,night);
      float west=.35+.65*pow(max(dot(normalize(v.xz+.0001),normalize(sun.xz)),0.),2.);
      c=mix(c,mix(vec3(1.,.55,.30),vec3(.86,.45,.52),smoothstep(.0,.28,y)),dusk*west*(1.-smoothstep(.05,.62,y))*.85);
      if(night>.02) c+=night*stars(v,t);
      c+=vec3(1.,.93,.75)*(smoothstep(.9992,.9996,dot(v,sun))*1.2)*(1.-night)+mix(vec3(1.,.95,.76),vec3(1.,.6,.3),dusk)*pow(s,14.)*.45*(1.-night*.9);
      float mo=smoothstep(.99945,.99965,dot(v,moon));c=mix(c,vec3(.98,.95,.86)*(.82+.25*fbm(v.xy*40.)),mo*night);c+=vec3(.35,.42,.62)*(pow(m,220.)*.4+pow(m,30.)*.1)*night;
      vec2 p=v.xz/(v.y*1.0+.22)*1.15+vec2(t*.006,t*.002);float w=fbm(p*1.3)*.6;float f=fbm(p+w);
      float th=mix(.66,.24,cover)-.34*smoothstep(.8,1.,cover);float cl=smoothstep(th,th+mix(.07,.20,cover),f);float lit=smoothstep(-.10,.14,f-fbm(p+w+sun.xz*.16));
      vec3 cd=mix(vec3(.86,.74,.76),vec3(1.,.965,.84),lit);cd=mix(cd,mix(vec3(.62,.36,.44),vec3(1.,.72,.42),lit),dusk);
      cd=mix(cd,mix(vec3(.045,.05,.10),vec3(.16,.18,.29),lit),night);
      vec3 gr=mix(vec3(.13,.15,.22),vec3(.42,.45,.54),clamp(lit*.6+f*.6-.1,0.,1.))*(1.-night*.72);gr=mix(gr,vec3(1.,.72,.36),dusk*pow(s,3.)*lit*.7*(1.-night));cd=mix(cd,gr,gloom);
      cd+=vec3(.62,.55,1.)*flash*(.25+.9*lit);
      c=mix(c,cd,cl*smoothstep(-.02,.10,v.y)*.97);
      c=mix(fogc,c,smoothstep(-.02-haze*.5,mix(.10,.42,max(gloom*.7,haze))+haze*.9,v.y));
      gl_FragColor=vec4(c,1.);
    }`})); dome.renderOrder=5; dome.frustumCulled=false; scene.add(dome);
}
function sea(){
  const n=320,D=new Uint16Array(n*n),st=World.SIZE/n; for(let j=0;j<n;j++) for(let i=0;i<n;i++) D[j*n+i]=T.DataUtils.toHalfFloat(SEA-World.surf(World.X0+(i+.5)*st,World.Z0+(j+.5)*st)); // 물 깊이: 얕은 곳은 옥빛, 물가는 흰 거품
  const dt=new T.DataTexture(D,n,n,T.RedFormat,T.HalfFloatType); dt.minFilter=dt.magFilter=T.LinearFilter; dt.needsUpdate=true;
  water=new T.Mesh(new T.PlaneGeometry(1600,1600).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...SKYU(),deep:{value:dt},night:WN},
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 w;uniform sampler2D deep;uniform float t,night,gloom,dusk,flash;uniform vec3 sun,moon,fogc;${NOISE}${STARS}
    void main(){vec3 v=w-cameraPosition;float L=length(v);v/=L;float ch=.8+gloom*1.4;
      vec2 p=w.xz*.5;ch*=1.-night*(1.-gloom)*.72; float a=n(p+vec2(t*.35,t*.2))+n(p*2.3-vec2(t*.3,-t*.25))*.6,b=n(p.yx+vec2(-t*.25,t*.3)+9.)+n(p.yx*2.1+t*.3)*.6;
      vec3 N=normalize(vec3((a-.8)*.16*ch,1.,(b-.8)*.16*ch));vec3 r=reflect(v,N);float s=max(dot(r,sun),0.),m=max(dot(r,moon),0.);
      float fr=pow(1.-max(-v.y,0.),4.);
      vec3 lo=mix(vec3(.10,.47,.55),vec3(.02,.05,.13),night),hi=mix(vec3(.60,.80,.86),vec3(.13,.15,.30),night);hi=mix(hi,vec3(.95,.62,.48),dusk*.6);lo=mix(lo,vec3(.10,.17,.23)*(1.-night*.7),gloom*.8);hi=mix(hi,vec3(.36,.41,.48)*(1.-night*.7),gloom*.8);
      float dp=texture2D(deep,(w.xz-vec2(-320.,-180.))/640.).r,dn=n(w.xz*.45+t*.12);lo=mix(lo,mix(vec3(.34,.84,.76),lo,.25+.5*gloom)*(1.-night*.8),smoothstep(6.2,.6,dp+dn*.8-.4));
      vec3 c=mix(lo,hi,clamp(fr*1.1,0.,1.));float wv=fract(dp*.75+t*.11+dn*.35);c=mix(c,vec3(.93,.97,.95)*(1.-night*.72)*(1.-gloom*.3),max(smoothstep(.34,.12,dp+dn*.22-.08*sin(t*.9+w.x*.2)),smoothstep(.8,.97,wv)*smoothstep(1.9,.5,dp)*smoothstep(.35,.65,n(w.xz*1.7+3.))*.6)*.85*smoothstep(150.,60.,L));c+=(.07+.10*gloom)*smoothstep(1.15,1.4,a+b*.3)*(1.-night*.7);
      if(night>.02) c+=night*(1.-gloom)*stars(normalize(vec3(r.x,abs(r.y)+.02,r.z)),t)*(.35+.65*fr);
      c+=(1.-gloom)*(1.-night)*(mix(vec3(1.,.93,.74),vec3(1.,.6,.3),dusk)*pow(s,30.)*.4+vec3(1.,.86,.56)*pow(s,420.)*.75);c+=night*(1.-gloom)*vec3(.6,.7,1.)*(pow(m,60.)*.25+pow(m,500.)*.8);
      c+=vec3(.5,.45,.9)*flash*.3;c=mix(c,fogc,smoothstep(60.,360.,L));
      gl_FragColor=vec4(c,1.);
    }`})); water.renderOrder=4; water.position.y=SEA; scene.add(water);
}
// ---- 용암: 분화구, 산비탈을 타는 물길, 절벽 아래 호수 ----
// 꼭짓점마다 무늬 좌표(q), 흐르는 방향(v), 가장자리까지의 거리(d)를 담는다
function lava(){ const P=[],Q=[],V=[],E=[],I=[], put=(x,y,z,a,b,u,v,d)=>{ P.push(x,y,z); Q.push(a,b); V.push(u,v); E.push(d); return P.length/3-1; };
  const EDDY=[[208,72,1],[219,80,-1],[213,87,1],[224,70,-1],[233,122,1],[238,129,-1]], swirl=(x,z)=>{ let u=.15,v=-.1; for(const [a,b,s] of EDDY){ const X=x-a,Z=z-b,k=s*Math.exp(-(X*X+Z*Z)/30)*.42; u-=Z*k; v+=X*k; } return [u,v]; };
  const sheet=(x0,x1,z0,z1,y,dist)=>{ const id={},st=1; for(let z=z0;z<=z1;z+=st) for(let x=x0;x<=x1;x+=st){ const d=dist(x,z); if(d<3.5) id[x+','+z]=put(x,y,z,x,z,...swirl(x,z),d); }
    for(let z=z0;z<z1;z+=st) for(let x=x0;x<x1;x+=st){ const a=id[x+','+z],b=id[x+1+','+z],c=id[x+','+(z+1)],d=id[x+1+','+(z+1)]; if([a,b,c,d].every(k=>k!==undefined)) I.push(a,c,b,b,c,d); } };
  sheet(188,242,54,104,World.POOL[3],World.poolQ); sheet(220,250,110,140,World.CRATER,(x,z)=>World.volcQ(x,z)-10.5);
  const F=World.FLOW; let s=0,prev=null; for(let i=0;i<F.length;i++){ const [x,z,y]=F[i],a=F[Math.max(0,i-1)],b=F[Math.min(F.length-1,i+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L; if(i) s+=Math.hypot(x-a[0],y-a[2],z-a[1]);
    if(World.poolQ(x,z)<-2.5) break; const row=[-3.6,-2.2,-.8,.8,2.2,3.6].map(k=>put(x+nx*k,y+.03+(y>World.POOL[3]+1?.12*(1-Math.abs(k)/3.6):0),z+nz*k,k,-s,0,-2.6,Math.abs(k)-2.7)); if(prev) for(let k=0;k<5;k++) I.push(prev[k],row[k],prev[k+1],prev[k+1],row[k],row[k+1]); prev=row; }
  const g=new T.BufferGeometry(); for(const [k,a,n] of [['position',P,3],['q',Q,2],['v',V,2],['d',E,1]]) g.setAttribute(k,new T.Float32BufferAttribute(a,n)); g.setIndex(I);
  const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:uni.t,fogc:uni.fogc},vertexShader:'attribute vec2 q;attribute vec2 v;attribute float d;varying vec2 Q,V;varying vec3 w;varying float D;void main(){Q=q;V=v;D=d;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 Q,V;varying vec3 w;varying float D;uniform float t;uniform vec3 fogc;${NOISE}
    vec2 melt(vec2 p){vec2 a=vec2(n(p*.17+t*.03),n(p*.17+vec2(9.,-t*.026)))*1.7;vec2 q=p*.24+a;float b=fbm(q);float r=1.-abs(2.*fbm(q*1.25+b*1.9+3.)-1.);return vec2(b,r);}
    vec3 ramp(float h){vec3 c=mix(vec3(.085,.028,.03),vec3(.42,.07,.02),smoothstep(.08,.3,h));c=mix(c,vec3(.90,.25,.02),smoothstep(.28,.52,h));c=mix(c,vec3(1.,.58,.10),smoothstep(.5,.76,h));return mix(c,vec3(1.,.93,.62),smoothstep(.76,1.12,h));}
    void main(){bool run=V.y<-2.;if(run&&D>-1.5+n(vec2(Q.y*.45,sign(Q.x)*7.))*1.5)discard;float a=fract(t*.11),b=fract(t*.11+.5);vec2 m=mix(melt(Q-V*(a-.5)*(V.y<-2.?4.:2.2)),melt(Q+31.-V*(b-.5)*(V.y<-2.?4.:2.2)),abs(a*2.-1.)); // 두 겹을 번갈아 흘려 무늬가 끝없이 늘어나지 않게
    float h=smoothstep(.36,.66,m.x)*.5+pow(m.y,9.)*.8-.05+.05*sin(t*.9+m.x*20.);h+=smoothstep(-2.4,-.2,D)*.26;h-=smoothstep(.58,.8,n(Q*.33+t*.02))*.4;
    vec3 c=ramp(h);c=mix(c,fogc,smoothstep(50.,240.,distance(w,cameraPosition))*.6);gl_FragColor=vec4(c,1.);}`})); scene.add(m); m.frustumCulled=true;
  // 불티와 달아오른 공기
  const hot=[]; let sd=7; const rnd=()=>(sd=sd*16807%2147483647)/2147483647; for(let k=0;hot.length<260&&k<4000;k++){ const c=rnd(),x=c<.8?192+rnd()*46:225+rnd()*20,z=c<.8?60+rnd()*36:115+rnd()*20; if((c<.8?World.poolQ(x,z):World.volcQ(x,z)-10)<-.5) hot.push(x,c<.8?World.POOL[3]:World.CRATER,z); } const pg=new T.BufferGeometry(); pg.setAttribute('position',new T.Float32BufferAttribute(hot,3)); pg.setAttribute('s',new T.Float32BufferAttribute(hot.filter((_,i)=>i%3===0).map(()=>rnd()),1));
  const em=new T.Points(pg,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:uni.t},vertexShader:'attribute float s;uniform float t;varying float a;void main(){float k=fract(t*(.07+s*.1)+s*17.);vec3 p=position;p.y+=k*(5.+s*11.);p.x+=sin(t*(.6+s)+s*40.)*(.4+k*1.8);p.z+=cos(t*(.5+s)+s*70.)*(.4+k*1.6);a=smoothstep(0.,.08,k)*(1.-k)*(.6+.4*sin(t*9.+s*90.));vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((110.+s*150.)/-v.z,2.,18.);}',
    fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.35,.05),vec3(1.,.85,.45),smoothstep(.6,.0,r)),smoothstep(1.,.1,r)*a);}'})); em.renderOrder=6; em.frustumCulled=false; scene.add(em);
  const cv=document.createElement('canvas'); cv.width=cv.height=64; const x=cv.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.5,'rgba(255,255,255,.35)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,64,64);
  glowMat=new T.SpriteMaterial({map:new T.CanvasTexture(cv),color:'#ff6a1c',transparent:true,opacity:.2,depthWrite:false,blending:T.AdditiveBlending,fog:false}); for(const [a,y,b,r] of [[206,1.5,72,20],[220,1.5,76,22],[213,2,86,20],[214,6,93,12],[212,1.5,66,16],[235,28,125,24],[222,24,107,10]]){ const o=new T.Sprite(glowMat); o.position.set(a,y,b); o.scale.set(r,r*.6,1); o.renderOrder=6; scene.add(o); } }
let glowMat;
const heatAt=(x,z,h,ny)=>{ if(z>205&&z<275){ if(World.cave(x,z)>1.6||h>World.ceilY(x,z)) return 0; let m=0; for(const [a,b,r] of clumps) m=Math.max(m,ss(r+1.1,r*.35,Math.hypot(a-x,b-z))); const up=ss(1.2,.35,h-World.floorY(x,z)); return -deep(x,z)*(.18+up*(.12+.7*m)); } // 음수는 수정 동굴: -0.18 벽, -0.3 바닥, -1 이끼
  const d=World.lavaD(x,z); if(d>12) return 0; const pool=World.poolQ(x,z)<12&&h<20, up=h-World.POOL[3]; // 용암이 비추는 빛. 절벽 안쪽은 밝고 위쪽 평평한 바위는 어둡다
  if(pool) return d<0?ss(1,-.1,up)*.6:ss(11,0,up)*ss(6,0,d)*lerp(.3,1,ss(.93,.6,ny))+ss(7,2,d)*.13; return ss(5,0,d)*lerp(.4,.85,ss(.93,.6,ny)); };

// ---- 땅: 가까운 곳은 촘촘한 조각, 먼 곳은 성긴 조각 ----
const patch=(x,z)=>ss(.36,.70,fbm(x*.13+4,z*.13))*.92; // 0 초록 풀, 1 노란 풀
const CH=40, NC=World.SIZE/CH, FINE=80, LOWS=[...Array(NC*NC).keys()], low=[], fineC=new Map(), TEX=320;
const c1=new T.Color(), c2=new T.Color(), shade={g:0,p:0};
const mixh=(h,k)=>{ if(k>0) c1.lerp(c2.set(h),k); };
function tint(x,z,h,ny,road){ // 땅 색. shade.g 풀이 자라는 정도, shade.p 풀빛(-1 짙은 숲, 0 초록, 1 노랑, 2 눈)
  const far=ss(50,75,Math.hypot(x,z-10)), f=patch(x,z); if(far>0) World.biome(x,z); else B.fill(0);
  const pl=B[1]*far,va=B[2]*far,wa=B[4]*far,sn=B[5]*far, ld=World.lavaD(x,z), em=far*Math.max(B[3],ss(70,58,World.volcQ(x,z)),ss(15,8,ld)), md=far?ss(50,30,World.pd(World.RIDGE,x,z)):0, isle=z<-55?1:0, cliff=ss(isle?.72:.86,isle?.55:.66,ny), beach=ss(SEA+(isle?3+noise(x*.3,z*.3)*.9:1.5),SEA+(isle?2:.5),h)*(1-va*.9), cv=z>202&&z<270&&World.cave(x,z)<1.6?1:0;
  c1.set('#6e8a35'); mixh('#c2a344',Math.min(1,f*(1-va)*(isle?.3:1)+pl*.5)); mixh('#33542c',va*.85); mixh('#857d74',md*ss(4,14,h)*.85); mixh(noise(x*.2,z*.2)>.5?'#4b4041':'#574a48',em); mixh(h>8?'#e6a562':h>4?'#d98a4c':'#e2ae70',wa); mixh('#e9eff6',sn); mixh('#eef3f8',md*ss(25,31,h));
  mixh(wa>.5?(Math.sin(h*2.4)>0?'#b9582f':'#d27a45'):em>.5?'#352c30':sn>.5?'#8fa6be':md>.4||isle?'#8d867f':va>.5?'#5b5145':f>.5?'#c08a5c':'#96694c',cliff);
  mixh('#ecd29c',beach*(1-em*.8)*(1-sn*.6)); mixh(sn>.5?'#c9cfd6':em>.5?'#7a6458':'#dcab6a',road*(1-cliff)); if(cv) c1.set('#6d6270').lerp(c2.set('#4f6048'),noise(x*.3,z*.3)*.6);
  if(ld<9) mixh(Math.sin(h*2.6+noise(x*.4,z*.4)*4)>.2?'#33292c':'#1f191d',ss(11,4,ld)*.94); // 용암 둘레의 검은 바위
  shade.g=(1-ss(0,.7,road))*ss(SEA+(va>.5?.4:isle?2.5:1.2),SEA+(va>.5?1:isle?3.4:2),h)*(1-wa*(1-.85*ss(.44,.6,fbm(x*.06+9,z*.06))))*(1-em*.95)*(1-sn*.8)*(1-cv)*(1-md*ss(8,18,h)*.9); shade.p=sn>.5?2:va>.4?-va:Math.min(1,f*(isle?.35:1)+pl*.45+wa); shade.s=Math.max(0,1-cliff-beach-road*.6)*(1-cv)*(1-em)*(1-wa); }
const grid={}; // 조각 하나를 조금씩 만든다: 높이 -> 색 -> 모양
function* chunkMaker(ci,cj,seg,fine){ const st=CH/seg,x0=World.X0+ci*CH,z0=World.Z0+cj*CH,w=seg+3,H=new Float32Array(w*w),hf=fine?height:World.surf;
  for(let j=0;j<w;j++){ for(let i=0;i<w;i++) H[j*w+i]=hf(x0+(i-1)*st,z0+(j-1)*st); if(fine&&j%3===0) yield; }
  const pos=new Float32Array(w*w*3),nor=new Float32Array(w*w*3),cl=new Float32Array(w*w*3),aG=new Float32Array(w*w),aH=new Float32Array(w*w),data=fine&&new Uint16Array(FINE*FINE*4),HF=T.DataUtils.toHalfFloat;
  for(let j=0;j<w;j++){ for(let i=0;i<w;i++){ const q=j*w+i,edge=!i||!j||i===w-1||j===w-1,I=Math.max(1,Math.min(w-2,i)),J=Math.max(1,Math.min(w-2,j)),x=x0+(I-1)*st,z=z0+(J-1)*st,h=H[J*w+I],dx=H[J*w+I+1]-H[J*w+I-1],dz=H[(J+1)*w+I]-H[(J-1)*w+I],n=1/Math.hypot(dx,2*st,dz);
      pos[q*3]=x; pos[q*3+1]=h-(edge?1.6:0); pos[q*3+2]=z; nor[q*3]=-dx*n; nor[q*3+1]=2*st*n; nor[q*3+2]=-dz*n; const road=trail(x,z); tint(x,z,h,2*st*n,road); cl[q*3]=c1.r; cl[q*3+1]=c1.g; cl[q*3+2]=c1.b; aG[q]=shade.s; aH[q]=heatAt(x,z,h,2*st*n);
      if(data&&i>0&&j>0&&i<=FINE&&j<=FINE){ const k=((j-1)*FINE+i-1)*4; data[k]=HF(h); data[k+1]=HF(shade.g*ss(.75,.45,(Math.abs(dx)+Math.abs(dz))*.5)); data[k+2]=HF(shade.p); data[k+3]=HF(fbm(x*.35+20,z*.35)); } } if(fine&&j%3===0) yield; }
  const key=seg; if(!grid[key]){ const ix=[]; for(let j=0;j<w-1;j++) for(let i=0;i<w-1;i++){ const a=j*w+i; ix.push(a,a+w,a+1,a+1,a+w,a+w+1); } grid[key]=new T.BufferAttribute(new Uint16Array(ix),1); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('normal',new T.BufferAttribute(nor,3)); g.setAttribute('color',new T.BufferAttribute(cl,3)); g.setAttribute('aG',new T.BufferAttribute(aG,1)); g.setAttribute('aH',new T.BufferAttribute(aH,1)); g.setIndex(grid[key]); g.computeBoundingSphere();
  const m=new T.Mesh(g,mats.earth); m.receiveShadow=true; scene.add(m); return {m,data,ci,cj}; }
const run=g=>{ let r; do r=g.next(); while(!r.done); return r.value; };
function lowChunk(q){ const i=q%NC,j=Math.floor(q/NC),x=World.X0+i*CH,z=World.Z0+j*CH; low[q]=run(chunkMaker(i,j,x>160&&x<250&&z>20&&z<140?40:12,false)).m; } // 용암 물길은 멀리서도 파여 보이게 촘촘히
let making=null, turf;
function bakeTurf(c){ const ox=(c.ci%4)*FINE,oy=(c.cj%4)*FINE; for(let j=0;j<FINE;j++) turf.image.data.set(c.data.subarray(j*FINE*4,(j+1)*FINE*4),((oy+j)*TEX+ox)*4); turf.needsUpdate=true; }
const inTurf=new Map(); // 무늬판의 자리마다 어느 조각이 들었는지
function lay(fx,fz,all){ // 초점 둘레 4x4 조각을 갖춘다. all이면 한꺼번에
  const a=Math.round((fx-World.X0)/CH)-2,b=Math.round((fz-World.Z0)/CH)-2,want=[]; for(let j=b;j<b+4;j++) for(let i=a;i<a+4;i++) if(i>=0&&j>=0&&i<NC&&j<NC) want.push([i,j,Math.hypot((i+.5)*CH+World.X0-fx,(j+.5)*CH+World.Z0-fz)]); want.sort((p,q)=>p[2]-q[2]);
  const keep=new Set(want.map(w=>w[1]*NC+w[0]));
  for(const [i,j] of want){ const q=j*NC+i,c=fineC.get(q),slot=(j%4)*4+i%4; if(c){ c.m.visible=true; low[q].visible=false; c.used=beat; if(inTurf.get(slot)!==q){ inTurf.set(slot,q); bakeTurf(c); } } }
  for(const [q,c] of fineC) if(!keep.has(q)){ c.m.visible=false; low[q].visible=true; }
  if(fineC.size>48){ const o=[...fineC].filter(([q])=>!keep.has(q)).sort((x,y)=>x[1].used-y[1].used)[0]; if(o){ gone(o[1].m); o[1].m.geometry.dispose(); fineC.delete(o[0]); } }
  const t0=performance.now();
  while(true){ if(!making){ const n=want.find(([i,j])=>!fineC.has(j*NC+i)); if(!n) return; making=chunkMaker(n[0],n[1],FINE,true); }
    const s=making.next(); if(s.done){ making=null; const c=s.value,q=c.cj*NC+c.ci; c.used=beat; fineC.set(q,c); if(!all){ if(!keep.has(q)) c.m.visible=false; return; } }
    if(!all&&performance.now()-t0>4) return; } }

// ---- 나무와 바위 ----
const KIND={}, FARK={}; let stand=[1e9,1e9];
const chunks=new Map();
function scatter(ci,cj){ const key=cj*NC+ci; if(chunks.has(key)) return chunks.get(key); const out=[],x0=World.X0+ci*CH,z0=World.Z0+cj*CH,G1=12,st=CH/G1, near=o=>o.x>x0-3&&o.x<x0+CH+3&&o.z>z0-3&&o.z<z0+CH+3, N1=World.nodes.filter(near).concat(World.pois.filter(near)), S1=Object.values(World.SITES).filter(([x,z])=>near({x,z})||Math.hypot(x-x0-20,z-z0-20)<44);
  for(let j=0;j<G1;j++) for(let i=0;i<G1;i++){ const a=ci*G1+i,b=cj*G1+j,x=x0+(i+.15+hash(a,b)*.7)*st,z=z0+(j+.15+hash(b+.5,a)*.7)*st,r=hash(a+.3,b+.7),q=hash(b+.1,a+.9),h=height(x,z); if(h<SEA+.6) continue;
    if(World.lavaD(x,z)<2.4) continue; const reg=World.region(x,z,h), slope=Math.abs(height(x+.6,z)-h)+Math.abs(height(x,z+.6)-h); let k=null,s=1;
    if(slope>1.15||trail(x,z)>0||trail(x+1.4,z)>0||trail(x-1.4,z)>0) continue; if(z>180&&z<280&&World.cave(x,z)<9) continue; if(Math.hypot(x-World.POND[0],z-World.POND[1])<World.POND[2]+1.5) continue; if(S1.some(p=>Math.hypot(p[0]-x,p[1]-z)<11)||N1.some(p=>Math.hypot(p.x-x,p.z-z)<2)) continue;
    if(reg==='home'){ if(h<SEA+1.3||Math.hypot(x/1.35,z/1.02)<17.5||(x<-13&&x>-28&&Math.abs(z)<10)||Math.hypot(x-15,z+30)<10.5||(z>10.5&&z<29&&Math.abs(x)<18)) continue; if(fbm(x*.13+5,z*.13)>.44&&r<.72) k=q<.1?'pine':'oak',s=1.1+q*1.1; else if(r>.95) k='rock',s=.4+q; }
    else if(reg==='field'){ if(fbm(x*.05+5,z*.05)>.52&&r<.62) k=q<.1?'pine':'oak',s=1.1+q*1.3; else if(r>.985) k='oak',s=2.3+q*.8; else if(r>.95) k=q<.5?'bush':'rock',s=.7+q*.7; }
    else if(reg==='plain'){ if(r>.988) k='oak',s=1.8+q; else if(r>.965) k='rock',s=.5+q*1.4; }
    else if(reg==='valley'){ if(r<.52) k=q<.16?'fir':'oak',s=1.7+q*1.5; else if(r<.86) k='bush',s=1+q*.9; else if(r>.95) k='rock',s=.6+q*1.6; }
    else if(reg==='lake'){ if(h>SEA+1.4&&r<.24) k=q<.2?'fir':'oak',s=1.2+q*1.2; else if(r>.9) k=q<.6?'bush':'rock',s=.7+q; }
    else if(reg==='mount'){ if(h<24&&r<.3) k='fir',s=1+q*1.1; else if(r>.86) k='rock',s=.8+q*2.4; }
    else if(reg==='waste'){ if(r<.05) k='cacti',s=.8+q*.9; else if(r<.15) k='bush',s=.9+q*.9; else if(r<.2&&fbm(x*.05+7,z*.05)>.5) k='oak',s=.8+q*.6; else if(r>.93) k='redrock',s=.6+q*2.6; }
    else if(reg==='ember'){ if(World.volcQ(x,z)<16) continue; if(r<.07) k='dead',s=1+q; else if(r>(World.lavaD(x,z)<11?.62:.88)) k='blackrock',s=.6+q*2.2; }
    else if(reg==='snow'){ if(fbm(x*.05+2,z*.05)>.44&&r<.46) k='snowfir',s=1.1+q*1.3; else if(r>.975) k='icerock',s=.7+q*2.2; else if(r>.9) k='snowrock',s=.6+q*1.6; }
    else if(reg==='isle'){ if(h<SEA+1||World.inPeak(x,z,1.5)) continue; if(h<SEA+2.6){ if(r<.09) k='palmt',s=.9+q*.7; else if(r>.95) k='rock',s=.7+q; } else if(r<.3) k='oak',s=.95+q*.8; else if(r<.4) k='bush',s=.7+q*.5; else if(r>.95) k='rock',s=.8+q*1.4; }
    if(k) out.push([k,x,h-.08,z,s,hash(a,b+.4)*6.28,q,reg]); }
  for(const [x,z,s] of [[-6.5,-13,2.5],[4.5,-14.5,2.9],[-20,8.5,2.6],[17.5,-11.5,2.4],[20,8,2.7],[-3,-17,2.2],[-11,31,2.5],[9,32,2.6]]) if(x>=x0&&x<x0+CH&&z>=z0&&z<z0+CH) out.push(['oak',x,height(x,z)-.1,z,s,x,.4,'home']); // 농장 둘레의 아름드리나무
  chunks.set(key,out); return out; }
function forest(){
  const inst=(k,g,mat,n,store=KIND)=>{ const I=new T.InstancedMesh(g,mat,n); I.castShadow=I.receiveShadow=true; I.frustumCulled=false; I.count=0; I.setColorAt(0,col.set('#ffffff')); scene.add(I); (store[k]=store[k]||[]).push(I); return I; };
  woods=inst('oak',canopy(CROWN,26,'#5a8f62','#e0ec9c'),mats.leaf,420); inst('oak',merge(TRUNK),mats.solid,420);
  const lo=(c,trunk)=>merge([...CROWN.map(([x,y,z,r],i)=>['rock',i%2?c[0]:c[1],x,y,z,r*2,r*1.9,r*2]),['tap',trunk,0,.6,0,.34,1.3,.34]]);
  const F1=inst('oak',lo(['#6d9a4c','#93b65a'],'#8a5a3c'),mats.plantlife,3200,FARK); F1.castShadow=false;
  const conif=(cs,edge,n=5)=>merge([['tap','#6a4430',0,.4,0,.2,.9,.2],...[...Array(n).keys()].flatMap(i=>[['cone',cs[i%2],0,.8+i*.46,0,1.5-i*.27,.75,1.5-i*.27],...ring(9-i,.62-i*.11,(x,z)=>['cone',edge,x,.55+i*.46,z,.24,.32,.24,0,-x*1.2,z*1.2])])]);
  inst('pine',conif(['#c79a34','#b58a2e'],'#dcb14a'),mats.solid,300); inst('fir',conif(['#2f6a4c','#275a44'],'#3f7f58'),mats.solid,700); inst('snowfir',merge([['tap','#4a3a34',0,.5,0,.2,1.1,.2],...[...Array(7).keys()].flatMap(i=>{ const R=1.25-i*.165,y=.95+i*.52; return [['cone',i%2?'#2f5f6c':'#3a6f7a',0,y,0,R,.9,R],['cone','#eef5fb',0,y+.16,0,R*.62,.62,R*.62],...ring(6-Math.floor(i/2),R*.4,(x,z)=>['rock','#f6fafe',x,y-.28,z,.4,.2,.4])]; })]),mats.solid,700);
  inst('snowrock',merge([['blob','#8f9cab',0,.2,0,1,.6,.9],['blob','#f2f7fc',0,.36,0,.96,.5,.86],['blob','#9aa7b6',.5,.1,.3,.55,.36,.5],['blob','#f6fafe',.5,.2,.3,.52,.3,.47]]),mats.solid,300);
  inst('bush',canopy([[0,.3,0,.46],[.34,.26,.1,.34],[-.34,.25,-.08,.36]],14,'#2c6238','#8fc258'),mats.leaf,520);
  const rocks=(c,d)=>merge([['rock',c,0,.22,0,.9,.7,.8,.4],['rock',d,.4,.1,.2,.5,.4,.5],['rock',c,-.38,.12,.15,.45,.42,.4,1]]);
  inst('rock',rocks('#a89c90','#938a80'),mats.solid,420); inst('redrock',merge([['cyl','#d07a44',0,.3,0,.9,.7,.8],['cyl','#b5582f',0,.7,0,.75,.2,.7],['cyl','#e09a5c',0,.95,.03,.85,.35,.72],['rock','#c96f3e',.55,.15,.2,.5,.4,.5]]),mats.solid,300); inst('blackrock',rocks('#3a3034','#574448'),mats.solid,300); inst('icerock',merge([['cone','#cfe6f6',0,.5,0,.5,1.4,.5,0,.12],['cone','#a9cfe8',.3,.32,.1,.34,.9,.34,0,-.25],['cone','#e6f4fc',-.28,.28,.12,.3,.8,.3,0,.3],['rock','#eef5fb',0,.08,0,1,.3,.9]]),mats.solid,300);
  inst('cacti',merge([['cyl','#5f9a5a',0,.7,0,.3,1.4,.3],['dome','#5f9a5a',0,1.4,0,.3,.3,.3],['cyl','#6faa62',.3,.75,0,.2,.2,.2,0,1.571],['cyl','#6faa62',.42,1,0,.2,.55,.2],['dome','#6faa62',.42,1.27,0,.2,.2,.2],['cyl','#6faa62',-.36,.95,0,.18,.45,.18],['cyl','#6faa62',-.25,.72,0,.18,.25,.18,0,1.571],['sph','#e85f8a',0,1.58,0,.14,.12,.14]]),mats.solid,160);
  inst('dead',merge([['tap','#2f2628',0,.7,0,.26,1.5,.26],['tap','#3a2f30',.28,1.4,0,.12,.8,.12,0,-.8],['tap','#3a2f30',-.25,1.5,.05,.11,.8,.11,0,.6],['tap','#2f2628',.05,1.7,-.2,.09,.7,.09,0,0,-.6]]),mats.solid,160);
  inst('palmt',merge([...[0,1,2,3,4].map(i=>['tap','#a8784c',i*i*.035,.25+i*.45,0,.26-i*.025,.52,.26-i*.025,0,-i*.07]),...ring(9,.55,(x,z,i)=>['cone',i%2?'#4f9a4c':'#74b45a',.55+x,2.36-(i%3)*.06,z,.34,1.25,.08,-Math.atan2(z,x),-1.9]),['sph','#8a5a34',.62,2.2,.12,.2,.2,.2],['sph','#8a5a34',.44,2.2,-.1,.2,.2,.2]]),mats.solid,260);
}
const Q0=new T.Quaternion(), UP=new T.Vector3(0,1,0), M0=new T.Matrix4(), P0=new T.Vector3(), S0=new T.Vector3(), OAKC=['#c9e0a8','#a8d0b0','#f0e6a0','#9cc8b8','#d8e8a0','#b8d890'];
function plantTrees(fx,fz){ if(Math.hypot(fx-stand[0],fz-stand[1])<9) return; stand=[fx,fz]; const all=[],R1=190,ci=Math.floor((fx-World.X0)/CH),cj=Math.floor((fz-World.Z0)/CH),n=Math.ceil(R1/CH);
  for(let j=cj-n;j<=cj+n;j++) for(let i=ci-n;i<=ci+n;i++) if(i>=0&&j>=0&&i<NC&&j<NC){ const dx=World.X0+(i+.5)*CH-fx,dz=World.Z0+(j+.5)*CH-fz; if(Math.hypot(dx,dz)<R1+20) for(const o of scatter(i,j)) all.push([Math.hypot(o[1]-fx,o[3]-fz),o]); }
  all.sort((a,b)=>a[0]-b[0]); const used={}, farN={}; for(const [d,[k,x,y,z,s,ry,q,reg]] of all){ let L=KIND[k],c=used,lim=k==='oak'?62:k==='bush'||k==='rock'?95:R1; if(d>lim||(c[k]||0)>=L[0].instanceMatrix.count){ L=FARK[k]; c=farN; if(!L||(c[k]||0)>=L[0].instanceMatrix.count) continue; }
    const i=c[k]=(c[k]||0)+1; M0.compose(P0.set(x,y,z),Q0.setFromAxisAngle(UP,ry),S0.set(s,s*(.9+q*.25),s)); for(const I of L){ I.setMatrixAt(i-1,M0); if(k==='oak'||k==='bush'){ col.set(OAKC[Math.floor(q*5.99)]); if(reg==='valley') col.lerp(c2.set('#4f8f5c'),.62); else if(reg==='waste') col.lerp(c2.set('#8a8f4c'),.75); else if(reg==='isle') col.lerp(c2.set('#8fcf6a'),.5); I.setColorAt(i-1,col); } } }
  for(const [S1,c] of [[KIND,used],[FARK,farN]]) for(const k in S1) for(const I of S1[k]){ I.count=c[k]||0; I.instanceMatrix.needsUpdate=true; if(I.instanceColor) I.instanceColor.needsUpdate=true; if(I===woods) I.computeBoundingSphere(); } }

// 풀과 들꽃: 보는 곳을 따라다니는 넓은 조각. 높이, 길, 색은 무늬판에서 읽는다
function meadow(){
  turf=new T.DataTexture(new Uint16Array(TEX*TEX*4),TEX,TEX,T.RGBAFormat,T.HalfFloatType); turf.minFilter=turf.magFilter=T.LinearFilter; turf.wrapS=turf.wrapT=T.RepeatWrapping; turf.needsUpdate=true; uni.map.value=turf;
  const field=(blades,n,flower)=>{ const g=new T.InstancedBufferGeometry(),pos=[],nor=[],tip=[],c=[];
    for(const [pts,cc] of blades) for(const p of pts){ pos.push(p[0],p[1],p[2]); nor.push(0,1,0); tip.push(p[3]); col.set(cc); c.push(col.r,col.g,col.b); }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new T.Float32BufferAttribute(nor,3)); g.setAttribute('aT',new T.Float32BufferAttribute(tip,1)); g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    const a=new Float32Array(n*4); for(let i=0;i<n*4;i++) a[i]=rnd(); g.setAttribute('aP',new T.InstancedBufferAttribute(a,4)); g.instanceCount=n;
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.customProgramCacheKey=()=>flower?'flower':'grass'; // 없으면 풀과 꽃이 같은 셰이더를 나눠 쓴다
    mat.onBeforeCompile=s=>{ Object.assign(s.uniforms,{t:uni.t,uMap:uni.map,focus:uni.focus,span:uni.span,uTile:uni.tile,me:uni.me,uSnow:uni.snow,uAut:uni.aut});
      s.vertexShader=`attribute float aT;attribute vec4 aP;uniform float t;uniform sampler2D uMap;uniform vec2 focus;uniform float span;uniform float uTile[96];uniform vec2 me;uniform float uSnow;varying float vT;varying vec3 vM;\n`+s.vertexShader.replace('#include <begin_vertex>',`
        vec2 q=focus+mod(aP.xy*span-focus+span*.5,span)-span*.5; vec4 m=texture2D(uMap,(q-vec2(-320.,-180.)+.25)/160.);
        float k=m.g*smoothstep(span*.5,span*.36,distance(q,focus)); vec2 c=floor(q/2.+vec2(6.,4.));
        if(c.x>=0.&&c.y>=0.&&c.x<12.&&c.y<8.){ float u=uTile[int(c.y)*12+int(c.x)]; k*=${flower?'step(u,0.)':'1.-u'}; } // 열리지 않은 칸은 들판 그대로, 열린 칸은 짧은 풀, 지은 칸은 풀 없음
        ${flower?`k*=smoothstep(.50,.60,m.a)*(.55+.45*aP.z);`:`k*=(.32+.55*aP.z)*(.7+.75*m.a)*(1.-.45*uSnow);`}
        float an=aP.w*6.283; vec3 transformed=position*${flower?'1.':'vec3(1.25,1.,1.25)'}*k; transformed.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*transformed.xz;
        float gust=sin(t*1.6+q.x*.45+q.y*.3)+.5*sin(t*3.1+q.x*1.3); transformed.x+=aT*aT*k*(.10+.07*gust); transformed.z+=aT*aT*k*.05*gust;
        vec2 aw=q-me; float pr=smoothstep(.75,.1,length(aw)); transformed.xz+=normalize(aw+.001)*pr*aT*.22*k; transformed.y*=1.-.45*pr;
        transformed+=vec3(q.x,m.r-.04,q.y); vT=aT; vM=vec3(m.b,aP.z,m.a);`);
      s.fragmentShader='varying float vT;varying vec3 vM;uniform float uSnow;uniform float uAut;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <color_fragment>',flower?`#include <color_fragment>
        diffuseColor.rgb*=1.-.9*step(.5,uSnow)*0.;`:`
        float yl=clamp(vM.x,0.,1.),dp=clamp(-vM.x,0.,1.),wh=smoothstep(1.3,1.9,vM.x); vec3 lo=mix(vec3(.13,.20,.035),vec3(.36,.27,.06),yl),hi=mix(vec3(.30,.47,.09),vec3(.72,.56,.12),yl); lo=mix(lo,vec3(.03,.10,.03),dp); hi=mix(hi,vec3(.16,.40,.10),dp); lo=mix(lo,vec3(.62,.68,.78),wh); hi=mix(hi,vec3(.92,.96,1.),wh); hi=mix(hi,vec3(.92,.70,.22),vM.y*vM.y*.4); lo=mix(lo,vec3(.36,.22,.06),uAut*.5); hi=mix(hi,vec3(.95,.50,.13),uAut*.55);
        diffuseColor.rgb=mix(mix(lo,hi,vT),vec3(.72,.76,.86)*(.7+.4*vT),uSnow*.85);`); };
    const M=new T.Mesh(g,mat); M.receiveShadow=true; M.frustumCulled=false; scene.add(M); return M; };
  const blade=(x,z,a,h,b)=>{ const cx=Math.cos(a)*.022,cz=Math.sin(a)*.022,L=(y,k)=>[x+b*k*k*Math.sin(a),y,z-b*k*k*Math.cos(a)],A=L(0,0),B=L(h*.55,.55),C=L(h,1); const p=(P,s,w,t)=>[P[0]+s*cx*w,P[1],P[2]+s*cz*w,t];
    return [[p(A,-1,1,0),p(A,1,1,0),p(B,1,.8,.55),p(A,-1,1,0),p(B,1,.8,.55),p(B,-1,.8,.55),p(B,-1,.8,.55),p(B,1,.8,.55),p(C,0,0,1)],'#ffffff']; };
  grass=field([...Array(6)].map((_,i)=>blade((rnd()-.5)*.24,(rnd()-.5)*.24,i*1.1+rnd(),.26+rnd()*.2,.1+rnd()*.08)),46000,false); if(LITE) grass.geometry.instanceCount=26000;
  const flower=(x,z,h,c)=>{ const o=[blade(x,z,x*9,h,0)]; o[0][1]='#5f8a35'; const q=[]; for(let i=0;i<6;i++){ const a=i*1.047,b=a+.75,r=.075; q.push([x,h,z,1],[x+Math.cos(a)*r,h+.03,z+Math.sin(a)*r,1],[x+Math.cos(b)*r,h+.03,z+Math.sin(b)*r,1]); } o.push([q,c]); return o; };
  for(const [c,c2] of [['#ffffff','#fff0d8'],['#f28a9a','#ffc0c4'],['#b59ae8','#ffd23c']]) flowers.push(field([...flower(0,0,.42,c),...flower(.13,.07,.33,c2),...flower(-.1,.11,.37,c),...flower(-.07,-.12,.28,c2)],2600,true));
  // 나비
  const wing=new T.BufferGeometry(); wing.setAttribute('position',new T.Float32BufferAttribute([0,0,-.02, .075,0,-.07, .06,0,.005, 0,0,-.02, .06,0,.005, 0,0,.03, 0,0,.01, .05,0,.01, .035,0,.06],3));
  for(let i=0;i<12;i++){ const g=new T.Group(),mt=new T.MeshBasicMaterial({color:['#f08a2c','#fbe7a8','#e8604a','#8fc4e8'][i%4],side:T.DoubleSide}),a=new T.Mesh(wing,mt),b=new T.Mesh(wing,mt); b.scale.x=-1; g.add(a,b); g.userData={a,b,p:rnd()*99}; scene.add(g); flies.push(g); }
  const bw=new T.BufferGeometry(); bw.setAttribute('position',new T.Float32BufferAttribute([0,0,-.12, .5,.05,-.05, 0,0,.12, .5,.05,-.05, .95,0,.12, 0,0,.12],3)); const bb=merge([['sph','#ffffff',0,0,0,.2,.18,.5],['cone','#e8a33c',0,0,-.3,.07,.16,.07,0,0,-1.571]]);
  for(let i=0;i<9;i++){ const g=new T.Group(),mt=new T.MeshLambertMaterial({color:'#ffffff',side:T.DoubleSide}),a=new T.Mesh(bw,mt),b=new T.Mesh(bw,mt),q=new T.Mesh(bb,mt); b.scale.x=-1; g.add(a,b,q); g.userData={a,b,mt,p:rnd()*99,i}; scene.add(g); birds.push(g); }

}
const flowers=[],flies=[],birds=[];
// 비와 눈: 카메라 둘레를 도는 줄기들
function rainfall(){ const n=3600,g=new T.InstancedBufferGeometry(),a=new Float32Array(n*4); g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,0,0,1,1,0,-1,1,0],3)); for(let i=0;i<a.length;i++) a[i]=Math.random(); g.setAttribute('aP',new T.InstancedBufferAttribute(a,4)); g.instanceCount=n;
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:uni.t,amt:uni.amt,fall:uni.fall,night:uni.night},vertexShader:`attribute vec4 aP;uniform float t,amt;uniform vec4 fall;varying float k;varying vec2 u;
    void main(){vec3 B=vec3(34.,20.,34.);vec3 v=vec3(fall.x,-fall.y,fall.x*.35);vec3 p=aP.xyz*B+v*t*(.8+.4*aP.w);p.x+=sin(t*1.3+aP.w*40.)*fall.w;p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;
      vec4 q=viewMatrix*vec4(p,1.);vec3 d=normalize((viewMatrix*vec4(v,0.)).xyz);vec2 s=normalize(vec2(-d.y,d.x)+.0001);float L=fall.z;float w=fall.w>.05?.028:.011;q.xyz+=d*position.y*(L+w*2.);q.xy+=s*position.x*w;k=step(aP.w,amt)*smoothstep(17.,8.,length(q.xyz))*smoothstep(.6,2.,-q.z);u=vec2(position.x,position.y);gl_Position=k>0.?projectionMatrix*q:vec4(2.,2.,2.,1.);}`,
    fragmentShader:`varying float k;varying vec2 u;uniform vec4 fall;uniform float night;void main(){float a=fall.w>.05?smoothstep(1.,.2,length(vec2(u.x,u.y*2.-1.)))*.95:(1.-abs(u.x))*.42*u.y;gl_FragColor=vec4((fall.w>.05?vec3(1.):vec3(.78,.85,.95))*(1.-night*.45),a*k);}`})); m.frustumCulled=false; m.renderOrder=6; scene.add(m); rain=m; }
let bolt, nextBolt=3, rain;
function lightning(dt,go){ uni.flash.value=Math.max(0,uni.flash.value-dt*2.8); if(bolt){ bolt.material.opacity=uni.flash.value>.45?1:0; } if(!go||calm||(nextBolt-=dt)>0) return; if(on.thunder) on.thunder(); nextBolt=4+Math.random()*9; uni.flash.value=1;
  const a=L.yaw+Math.PI+(Math.random()-.5)*1.1,d=130+Math.random()*90,x=cam.position.x+Math.sin(a)*d,z=cam.position.z+Math.cos(a)*d,pos=[],rx=Math.cos(a),rz=-Math.sin(a); const strike=(px,py,w,n)=>{ let ox=px,oy=py; for(let i=0;i<n&&oy>SEA;i++){ const nx=ox+(Math.random()-.5)*11,ny=oy-5-Math.random()*4; for(const [q,y] of [[ox-w,oy],[ox+w,oy],[nx+w,ny],[ox-w,oy],[nx+w,ny],[nx-w,ny]]) pos.push(x+rx*q,y,z+rz*q); if(w>.3&&Math.random()<.3) strike(nx,ny,w*.45,5); ox=nx; oy=ny; } }; strike(0,95,.65,22);
  if(!bolt){ bolt=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:'#e6dcff',transparent:true,fog:false,side:T.DoubleSide})); bolt.frustumCulled=false; scene.add(bolt); } bolt.geometry.dispose(); bolt.geometry=new T.BufferGeometry(); bolt.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3)); }

// ---- 수정: 여섯 모난 기둥을 비스듬히 깎고, 안에서 빛나는 결과 반짝임을 넣는다 ----
// 하나는 [x, y, z, 높이, 반지름, 기울기, 기우는 방향, 빛깔(0 청록, 1 보라)]
let gemMat;
function gems(list){ const P=[],N=[],L=[],U=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],n=new T.Vector3(),w=new T.Vector3();
  list.forEach(([x,y,z,h,r,a,d,c],i)=>{ const H=k=>hash(i*3.7+k,x*1.3+z*.7); m.compose(n.set(x,y,z).clone(),q.setFromEuler(e.set(a,d,0)),w.set(1,1,1).clone()); const lo=[],hi=[],tip=[(H(20)-.5)*r*1.1,h,(H(21)-.5)*r*1.1]; for(let k=0;k<6;k++){ const t=k/6*6.2832+H(9)*3,R1=r*(.78+H(k)*.4); lo.push([Math.cos(t)*R1,-r*.8,Math.sin(t)*R1]); hi.push([Math.cos(t)*R1*.84,h-r*(1.1+H(k+10)*1.7),Math.sin(t)*R1*.84]); }
    const tri=(...t)=>{ t.forEach((p,k)=>{ v[k].set(...p).applyMatrix4(m); }); n.subVectors(v[1],v[0]).cross(w.subVectors(v[2],v[0])).normalize(); t.forEach((p,k)=>{ P.push(v[k].x,v[k].y,v[k].z); N.push(n.x,n.y,n.z); L.push(p[0]+i*3.1,p[1],p[2]+i*1.7); U.push(Math.max(0,p[1])/h,h,c); }); };
    for(let k=0;k<6;k++){ const j=(k+1)%6; tri(lo[k],hi[k],lo[j]); tri(lo[j],hi[k],hi[j]); tri(hi[k],tip,hi[j]); } });
  if(!gemMat) gemMat=new T.ShaderMaterial({uniforms:{t:uni.t,fogc:uni.fogc,hero:uni.hero},vertexShader:'attribute vec3 l;attribute vec3 u;varying vec3 L,U,N1,W;void main(){L=l;U=u;vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;N1=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 L,U,N1,W;uniform float t;uniform vec3 fogc,hero;${NOISE}void main(){vec3 e=cameraPosition-W;float d=length(e);e/=d;
      vec3 a=hero-cameraPosition;float al=length(a),k=dot(-e*d,a/al),off=length(-e*d-a/al*k),dz=h(floor(gl_FragCoord.xy*.5));if(d<1.+.5*dz||k<al-.5&&off<.75+.55*dz)discard; // 주인공을 가리는 수정은 비켜 준다
      
      vec2 q=vec2(L.x+L.z*.8,L.y*.42+(L.x-L.z)*.3)*1.7;float f=fbm(q),s=fbm(q*vec2(3.1,2.3)+f*2.+4.);float up=U.x;
      vec3 c=mix(mix(vec3(.16,.58,.57),vec3(.18,.44,.82),smoothstep(.25,1.,up+f*.5-.25)),mix(vec3(.36,.32,.70),vec3(.62,.50,.95),up),U.z);
      float lit=.42+.38*max(0.,dot(N1,normalize(vec3(.35,.7,.4))))+.3*max(0.,dot(N1,normalize(vec3(-.6,.1,-.5))));c*=lit*(.75+f*.7);
      c+=mix(vec3(.42,.92,.90),vec3(.95,.75,1.),U.z)*((smoothstep(.5,.68,s)*.34+smoothstep(.6,.8,n(q*vec2(9.,5.)+s*4.))*smoothstep(.4,.6,f)*.3)+pow(1.-abs(2.*f-1.),14.)*.16); // 결을 따라 박힌 반짝임
      c+=mix(vec3(.16,.78,.56),vec3(.60,.38,.95),U.z)*exp(-up*U.y*1.5)*.38*(.9+.1*sin(t*1.1+L.x)); // 발치의 이끼 빛
      c+=mix(vec3(.45,.85,1.),vec3(1.,.8,1.),U.z)*pow(1.-abs(dot(N1,e)),2.6)*.42;
      c=mix(c,fogc*1.3+vec3(.0,.03,.04),smoothstep(12.,46.,d)*.72);gl_FragColor=vec4(c,1.);}`});
  const g=new T.BufferGeometry(); g.userData.own=true; for(const [k,a] of [['position',P],['normal',N],['l',L],['u',U]]) g.setAttribute(k,new T.Float32BufferAttribute(a,3)); return new T.Mesh(g,gemMat); }
const pillars=[], HERO=[64.4,247.6], clumps=[]; // 가장 큰 수정과 수정 무더기들 [x, z, 퍼진 너비]
const deep=(x,z)=>ss(214,226,z); // 어귀는 옛 돌기둥과 횃불, 안쪽으로 갈수록 수정 동굴
function crystalCave(){ let sd=97; const rnd=()=>(sd=sd*16807%2147483647)/2147483647, G1=[], near=(x,z,r)=>World.nodes.some(n=>Math.hypot(n.x-x,n.z-z)<r), fy=World.floorY;
  for(let k=0;k<9000&&clumps.length<74;k++){ const x=-44+rnd()*140,z=212+rnd()*58,c=World.cave(x,z); if(c<-1.5||c>.1||rnd()>.15+deep(x,z)||!World.covered(x,z)||near(x,z,1.7)||Math.hypot(x-HERO[0],z-HERO[1])<4.5||clumps.some(q=>Math.hypot(q[0]-x,q[1]-z)<2.6)) continue;
    const E=.5,gx=World.cave(x+E,z)-World.cave(x-E,z),gz=World.cave(x,z+E)-World.cave(x,z-E),out=Math.atan2(-gx,-gz),room=World.ceilY(x-gx*2,z-gz*2)-fy(x,z),big=.55+rnd()*.75; clumps.push([x,z,1.3+big]);
    const n=5+Math.floor(rnd()*7); for(let i=0;i<n;i++){ const f=i?rnd():0,a=rnd()*6.283,R1=i?.25+f*1.35*big:0,X=x+Math.cos(a)*R1,Z=z+Math.sin(a)*R1,h=(i?lerp(1.7,.35,f)*(.6+rnd()*.7):Math.min(room*.95,3.4+rnd()*2.2))*big; G1.push([X,fy(X,Z)-.05,Z,h,h*(i?.13+rnd()*.07:.12+rnd()*.05),i?.12+rnd()*.45:.06+rnd()*.2,i?Math.atan2(X-x,Z-z)+(rnd()-.5):out+(rnd()-.5)*1.2,0]); }
    if(rnd()<.45&&deep(x,z)>.5) for(let i=0;i<4;i++){ const X=x-gx*(1+rnd()*2)+rnd()-.5,Z=z-gz*(1+rnd()*2)+rnd()-.5; if(World.cave(X,Z)<-.6) G1.push([X,World.ceilY(X,Z)+.25,Z,.7+rnd()*1.3,.11+rnd()*.09,Math.PI+(rnd()-.5)*.5,rnd()*6,0]); } }
  // 넓은 방 벽에 서로 기대어 엇갈린 큰 기둥
  for(const [a,b,r] of World.ROOMS.slice(0,2)) for(const w of [.6,2.5,4.4]) for(let i=0;i<7;i++){ const t=w+(i-3)*.085,X=a+Math.sin(t)*(r-.3),Z=b+Math.cos(t)*(r-.3); if(World.cave(X,Z)>1.2||near(X,Z,1.2)) continue; G1.push([X,fy(X,Z)-.2,Z,4.4+rnd()*2,.17+rnd()*.12,.3+rnd()*.25,t+Math.PI/2*(i%2?1:-1)+(rnd()-.5)*.5,0]); if(i===3) clumps.push([X,Z,2.4]); }
  const [hx,hz]=HERO,y=fy(hx,hz); G1.push([hx,y-.4,hz,5.4,1.05,.36,2.2,0]); for(let i=0;i<9;i++){ const a=i*.7+rnd()*.3; G1.push([hx+Math.cos(a)*1.15,fy(hx+Math.cos(a)*1.15,hz+Math.sin(a)*1.15)-.05,hz+Math.sin(a)*1.15,.5+rnd()*.9,.13+rnd()*.06,.3,Math.PI/2-a,0]); } clumps.push([hx,hz,3.6]);
  for(const g of G1) if(g[4]>.3&&g[5]<1) pillars.push([g[0],g[2],g[4]+.22]); const mesh=gems(G1); mesh.frustumCulled=false; scene.add(mesh); mesh.visible=false; caveOnly.push(mesh);
  // 큰 수정을 두른 푸른 꽃밭
  const fl=merge([['cyl','#3f7a5a',0,.1,0,.02,.2,.02],...[0,1,2,3,4].map(i=>['rock','#ffffff',Math.cos(i*1.257)*.055,.22,Math.sin(i*1.257)*.055,.075,.035,.075]),['rock','#ffd070',0,.235,0,.04,.04,.04]]),M=new T.InstancedMesh(fl,new T.MeshBasicMaterial({vertexColors:true,color:'#ffffff'}),900),o=new T.Object3D(); for(let i=0;i<900;i++){ const a=rnd()*6.283,R1=1.5+Math.sqrt(rnd())*1.7,x=hx+Math.cos(a)*R1,z=hz+Math.sin(a)*R1; o.position.set(x,fy(x,z),z); o.rotation.set((rnd()-.5)*.5,rnd()*6,(rnd()-.5)*.5); o.scale.setScalar(.5+rnd()*.45); o.updateMatrix(); M.setMatrixAt(i,o.matrix); M.setColorAt(i,c1.set(rnd()<.1?'#f0a84a':rnd()<.5?'#5f7fe8':'#86a4ff')); } M.frustumCulled=false; M.visible=false; scene.add(M); caveOnly.push(M);
  // 지하 호수: 서쪽 막다른 방에 고인 맑은 물. 낮은 바닥은 잠기고 높은 곳은 섬처럼 남는다
  { const [lx,lz,lr]=World.ROOMS[1], lake=new T.Mesh(new T.CircleGeometry(lr+3,40).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:uni.t},vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p;uniform float t;void main(){float r=length(p);float w=sin(p.x*1.7+t*.9)*sin(p.y*1.3-t*.7)*.5+.5;float g=sin(r*2.2-t*1.2)*.5+.5;float k=pow(max(0.,sin(p.x*3.1+p.y*2.3+t*1.6)),12.);vec3 c=mix(vec3(.04,.3,.42),vec3(.3,.92,.9),w*.32+g*.1)+k*.5;gl_FragColor=vec4(c,.8*smoothstep('+(lr+3).toFixed(1)+','+lr.toFixed(1)+',r));}'}));
    lake.position.set(lx,1.34,lz); lake.renderOrder=3; lake.visible=false; scene.add(lake); caveOnly.push(lake);
    const lp=model('cavelily',[...Array(9)].flatMap((_,i)=>{ const a=i*2.4, r=1.5+hash(i,311)*5.5, x=Math.cos(a)*r, z=Math.sin(a)*r; return [['cyl','#3f9a7a',x,0,z,.9+i%3*.3,.03,.9+i%3*.3],...(i%2?[['sph','*#ffd0f0',x+.1,.12,z,.26,.2,.26],['sph','*#fff6c0',x+.1,.2,z,.1,.1,.1]]:[])]; })); lp.position.set(lx,1.36,lz); lp.visible=false; scene.add(lp); caveOnly.push(lp); }
  // 빛나는 버섯, 고사리, 돌순: 벽 가까이에 무리 지어 난다
  { const sh=[], fe=[], st=[], N=LITE?2400:5200; for(let i=0;i<N;i++){ const x=-44+hash(i,312)*140, z=206+hash(i,313)*62, c=World.cave(x,z); if(c<-2.6||c>-.25||!World.covered(x,z)||near(x,z,1.6)||clumps.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]+.3)) continue; const y=fy(x,z), big=i%37===0&&c<-1.2;
      if(i%5<2) sh.push([x,z,big?4+hash(i,314)*3:.7+hash(i,314)*1.6,y-.03,hash(i,315)*6.28]); else if(i%5<4) fe.push([x,z,1+hash(i,316)*1.6,y-.02,hash(i,317)*6.28]); else st.push([x,z,.5+hash(i,318)*1.1,y-.05,hash(i,319)*6.28,.7+hash(i,320)*1.5]); if(big) pillars.push([x,z,.35]); }
    for(const o of [sprigs('shroom',sh,['#5ff0d8','#8fc8ff','#c89aff','#ff9fe0','#9fffb0','#6fe8ff'],0,0,'glow'),sprigs('fern',fe,['#3f8a5a','#4f9a6a','#2f7a5a','#5fa878'],0),sprigs('stal',st,['#6b6270','#5b5566','#7a7080','#4d5a6a'],0)]){ o.frustumCulled=false; o.visible=false; scene.add(o); caveOnly.push(o); } }
  // 떠다니는 빛 알갱이
  const D1=[]; for(let k=0;D1.length<1500&&k<9000;k++){ const x=-44+rnd()*140,z=214+rnd()*56; if(World.cave(x,z)<-.4) D1.push(x,fy(x,z)+.2+rnd()*3.4,z); } const dg=new T.BufferGeometry(); dg.setAttribute('position',new T.Float32BufferAttribute(D1,3)); dg.setAttribute('s',new T.Float32BufferAttribute(D1.filter((_,i)=>i%3===0).map(()=>rnd()),1));
  const dust=new T.Points(dg,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:uni.t},vertexShader:'attribute float s;uniform float t;varying float a;void main(){vec3 p=position+vec3(sin(t*.3+s*50.),sin(t*.23+s*80.)*.6,cos(t*.27+s*30.))*.5;a=.25+.75*pow(.5+.5*sin(t*(.8+s)+s*90.),3.);vec4 v=viewMatrix*vec4(p,1.);a*=smoothstep(.8,2.,-v.z)*smoothstep(30.,12.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp((26.+s*34.)/-v.z,1.5,12.);}',fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.45,1.,.9),smoothstep(1.,0.,r)*a*.75);}'})); dust.renderOrder=6; dust.frustumCulled=false; dust.visible=false; scene.add(dust); caveOnly.push(dust); }
const caveOnly=[]; // 동굴 밖에서는 그리지 않는다

// ---- 동굴: 지붕을 덮고, 덩굴과 기둥, 횃불, 빛줄기를 놓는다 ----
const shafts=[];
function caveDecor(){ const st=.8,x0=-52,z0=196,nx=Math.ceil(160/st),nz=Math.ceil(78/st),on=new Uint8Array(nx*nz),pos=[],cl=[]; const X=i=>x0+i*st,Zz=j=>z0+j*st;
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) on[j*nx+i]=World.covered(X(i)+st/2,Zz(j)+st/2)?1:0;
  crystalCave(); const sn=[],ch=[],top=(x,z)=>World.surf(x,z)+.03,bot=(x,z)=>World.ceilY(x,z), rock=(x,y,z,k)=>{ pos.push(x,y,z); const q=deep(x,z); c1.set('#5d5560').lerp(c2.set('#4d6242'),noise(x*.35,z*.35)*.7).lerp(c2.set(noise(x*.5,z*.5+y*.4)>.5?'#2f3c52':'#263044'),q*.92); cl.push(c1.r*k,c1.g*k,c1.b*k); sn.push(0); ch.push(-.16*q); }, grass=(x,y,z)=>{ pos.push(x,y,z); tint(x,z,y,.75,0); cl.push(c1.r,c1.g,c1.b); sn.push(1); ch.push(0); };
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ if(!on[j*nx+i]) continue; const a=X(i),b=Zz(j),c=a+st,d=b+st; const Tt=[top(a,b),top(c,b),top(a,d),top(c,d)],Bb=[bot(a,b),bot(c,b),bot(a,d),bot(c,d)];
    grass(a,Tt[0],b); grass(a,Tt[2],d); grass(c,Tt[1],b); grass(c,Tt[1],b); grass(a,Tt[2],d); grass(c,Tt[3],d); rock(a,Bb[0],b,1); rock(c,Bb[1],b,1); rock(a,Bb[2],d,1); rock(c,Bb[1],b,1); rock(c,Bb[3],d,1); rock(a,Bb[2],d,1);
    for(const [di,dj,p,q] of [[-1,0,0,2],[1,0,3,1],[0,-1,1,0],[0,1,2,3]]) if(!on[(j+dj)*nx+i+di]){ const px=[a,c,a,c],pz=[b,b,d,d]; for(const [w,s] of [[p,1],[p,0],[q,1],[q,1],[p,0],[q,0]]) rock(px[w],s?Tt[w]:Bb[w],pz[w],.9); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('color',new T.Float32BufferAttribute(cl,3)); g.setAttribute('aG',new T.Float32BufferAttribute(sn,1)); g.setAttribute('aH',new T.Float32BufferAttribute(ch,1)); g.computeVertexNormals(); const m=new T.Mesh(g,mats.earth.clone()); m.material.side=T.DoubleSide; m.material.onBeforeCompile=mats.earth.onBeforeCompile; m.castShadow=m.receiveShadow=true; scene.add(m);
  const P=[],vine=(x,y,z,l)=>{ P.push(['cyl','#3f6a38',x,y-l/2,z,.045,l,.045]); for(let q=.15;q<l;q+=.19) P.push(['sph',q%.4<.2?'#4f8a44':'#6fa552',x+(rnd()-.5)*.2,y-q,z+(rnd()-.5)*.2,.2,.07,.15,rnd()*6,rnd()-.5]); }; for(let k=0;k<900;k++){ const x=-46+rnd()*142,z=204+rnd()*66,c=World.cave(x,z); if(c>1||!World.covered(x,z)) continue; const f=World.floorY(x,z),y=World.ceilY(x,z); const t=rnd(),dp=deep(x,z)>.5;
      if(c>-1.6&&c<.2){ if(dp&&t>=.12){ if(t>=.34&&t<.8) rnd(); continue; } if(t<.2) P.push(['cone',dp?'#2c3a4e':'#6b6270',x,f+.5,z,.5,1.2+rnd(),.5]); else if(t<.34) P.push(['cyl','#8d8578',x,f+1.5,z,.62,3.2,.62],['box','#a39a8a',x,f+.12,z,.95,.28,.95],['box','#a39a8a',x,f+3.15,z,.9,.25,.9]); else if(t<.8) vine(x,y,z,1.2+rnd()*2); else P.push(['sph','*#8ff0d0',x,f+.16,z,.2,.16,.2],['cyl','#d8d0c0',x,f+.06,z,.06,.16,.06]); }
      else if(t<.35) P.push(['cone',dp?'#2c3a4e':'#5b5260',x,y-.35,z,.35,1+rnd()*1.2,.35,0,Math.PI]); }
  for(const [x,z] of [[26.4,205],[33.6,205],[27,213],[33,221],[21,236]]){ const y=World.floorY(x,z); P.push(['cyl','#5a3d2c',x,y+1.1,z,.1,.7,.1],['cone','*#ffb04a',x,y+1.6,z,.22,.5,.22],['cone','*#fff0a0',x,y+1.52,z,.12,.3,.12]); }
  for(const s of [-1,1]) P.push(['box','#9a917f',30+s*4.4,3.2,203.5,1.3,5.2,1.3],['box','#b0a692',30+s*4.4,.9,203.5,1.7,.7,1.7],['box','#b0a692',30+s*4.4,5.9,203.5,1.7,.5,1.7]); P.push(['box','#a39a8a',30,6.6,203.5,11,1,1.6]);
  for(let i=0;i<34;i++) vine(25+rnd()*10,6.4,202.5+rnd()*.5,1+rnd()*2.6);
  scene.add(model('cavebits',P));
  for(const [x,z,r] of World.HOLES){ const y0=World.floorY(x,z),h=16,s=new T.Mesh(new T.CylinderGeometry(r*.8,r*1.5,h,20,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{night:uni.night,gloom:uni.gloom,t:uni.t},vertexShader:'varying vec3 p;varying vec3 nn;varying vec3 e;void main(){p=position;nn=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);e=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',fragmentShader:`varying vec3 p;varying vec3 nn;varying vec3 e;uniform float night,gloom,t;void main(){float f=pow(abs(dot(nn,e)),1.6);float a=atan(p.z,p.x);float s=.7+.3*sin(a*7.+t*.2)*sin(a*3.-t*.13);gl_FragColor=vec4(mix(vec3(1.,.93,.66),vec3(.5,.6,1.),night)*f*s*(.42-.25*night)*(1.-gloom*.6)*smoothstep(8.,-2.,p.y),1.);}`})); s.position.set(x,y0+h/2,z); scene.add(s); shafts.push(s); }
  const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:uni.t},vertexShader:'varying vec2 u;varying float d;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec2 u;varying float d;uniform float t;void main(){float s=sin(u.x*3.1416);s*=.6+.4*sin(u.x*23.+t*.25)*sin(u.x*9.-t*.17);gl_FragColor=vec4(mix(vec3(.62,.34,.86),vec3(.36,.42,.95),1.-u.y)*s*smoothstep(0.,.45,u.y)*.5*smoothstep(1.5,5.,d),1.);}'});
  for(const [x,z,a] of [[61,250,.5],[70,254,-.4],[57,259,.9],[-30,250,.3],[-35,257,-.6],[14,231,.8],[84,241,.2],[36,251,-.5]]) for(const r of [0,1.57]){ const y=World.floorY(x,z),h=World.ceilY(x,z)-y+.6,s=new T.Mesh(new T.PlaneGeometry(2.6,h*1.12),beam); s.position.set(x,y+h/2,z); s.rotation.set(0,a+r,.3); s.renderOrder=5; s.visible=false; scene.add(s); caveOnly.push(s); }
}

// ---- 농장 살림: 시대가 오를수록 바닥이 깔리고 문과 등불과 살림살이가 는다 ----
const PAVE=[['#b89468'],['#b89468'],['#c9bda4','#b5a88f','#d6ccb4','#c0b298'],['#9aa0a8','#8a9098','#a8aab0'],['#b5573f','#a34a35','#c46a4c'],['#c9c9c4','#bdbdb8','#d2d2cc'],['#eef2f4','#e2eaee','#f6f8f9']], STEP=[0,.9,.34,.58,.44,.88,.88], NOPAD=new Set(['scare','pen','fire','compost','nursery','flowers','fence','fence2','bench','lamp']), tileHit=(t,dx,dz,m)=>{ if(!t||t.b==='plot') return false; const B=Farm.BUILD[t.b]; return B.deco?!!B.hit&&dx<B.hit[0]+m-.72&&dz<B.hit[1]+m-.72:dx<m&&dz<m; }; // 꾸밈은 제 모양만큼만 막는다
function paver(e,x,y,z){ const h=hash(x*7.3,z*5.1), c=PAVE[e][Math.floor(h*PAVE[e].length)%PAVE[e].length], r=hash(z*3.1,x*1.7)-.5;
  if(e<=2) return [['box',c,x+r*.06,y+.025,z-r*.05,.24+h*.1,.05,.24+hash(x,z+1)*.1,r*1.6]];
  if(e===3) return [['box',c,x,y+.025,z,.5+h*.07,.05,.5+hash(x,z+1)*.07,r*.14]];
  if(e===4){ const t=(Math.round(x/.44)+Math.round(z/.44))%2?0:1.571, o=t?[.11,0]:[0,.11]; return [-1,1].map(q=>['box',q>0?c:PAVE[4][Math.floor(hash(z,x+2)*3)%3],x+o[0]*q,y+.025,z+o[1]*q,.41,.05,.19,t]); }
  return [['box',c,x,y+.025,z,.84,.05,.84],...(e===6?[['box','*#8ff5e0',x+.44,y+.02,z,.04,.05,.88],['box','*#8ff5e0',x,y+.02,z+.44,.88,.05,.04]]:[])]; }
const padParts=e=>()=>{ const st=STEP[e]||.9,n=Math.max(1,Math.round(1.84/st)),P=[['box',['#b89468','#b89468','#7d7566','#6a6f76','#6d4a3c','#a2a29c','#cfd8dc'][e],0,.02,0,1.92,.04,1.92]];
  if(e>=2) for(let a=0;a<n;a++) for(let b=0;b<n;b++) P.push(...paver(e,(a-(n-1)/2)*st,.03,(b-(n-1)/2)*st)); else for(let i=0;i<5;i++) P.push(['rock','#9c8e7c',(hash(i,e)-.5)*1.7,.05,(hash(e,i+3)-.5)*1.7,.12,.07,.1,i]); return P; };
function roadParts(e){ const st=STEP[e],P=[]; if(!st) return P; let i=0; // 울타리 앞길과 남쪽으로 난 길에 돌을 깐다
  for(let a=Math.round(-13/st);a*st<=14;a++) for(let b=Math.round(8.8/st);b*st<=19;b++){ const x=a*st,z=b*st; if(z<8.78||World.trail(x,z)<(e===1?.97:.7)||z>15.5&&hash(a,b)>(19-z)/3.5||e===1&&i++%3) continue; P.push(...paver(Math.max(e,2),x,height(x,z),z)); } return P; }
function lamp(e,x,z,L){ const y=height(x,z), f=(k,c,dx,dy,dz,...r)=>[k,c,x+dx,y+dy,z+dz,...r]; L.push([x,y+[1,1.05,1.05,1.4,1.9,2.05,1.62][e],z]);
  return [
    ()=>[f('cyl',WD,0,.45,0,.07,.9,.07,0,.06),f('cyl','#5a3a24',0,.88,0,.12,.08,.12),f('cone','*#ffb14a',0,1.04,0,.16,.3,.16),f('sph','*#ffe08a',0,.95,0,.12,.12,.12)],
    ()=>[f('box',WD,0,.65,0,.09,1.3,.09),f('box',WD,.14,1.26,0,.38,.06,.06),f('box','#5a3a24',.27,1.13,0,.17,.04,.17),f('box',LIT,.27,1.03,0,.12,.16,.12),f('box','#5a3a24',.27,.93,0,.17,.04,.17)],
    ()=>[f('cyl','#8f8676',0,.05,0,.38,.1,.38),f('cyl','#a39a8a',0,.42,0,.26,.74,.26),f('tap','#6d5a4c',0,.88,0,.36,.18,.36,0,Math.PI),f('cone','*#ffb14a',0,1.12,0,.2,.34,.2),f('sph','*#ffe08a',0,1,0,.17,.15,.17)],
    ()=>[f('cyl',IR,0,.05,0,.2,.1,.2),f('cyl',IR,0,.8,0,.07,1.6,.07),f('box',IR,.15,1.58,0,.36,.05,.05),f('pyr',IR,.3,1.52,0,.2,.1,.2),f('box',LIT,.3,1.38,0,.13,.18,.13),f('box',IR,.3,1.27,0,.17,.04,.17)],
    ()=>[f('cyl','#2f3a40',0,.1,0,.22,.2,.22),f('cyl','#2f3a40',0,.9,0,.08,1.8,.08),f('cyl','#2f3a40',0,.5,0,.12,.06,.12),f('box','#2f3a40',0,1.68,0,.5,.05,.05),f('box','#2f3a40',0,1.77,0,.24,.04,.24),f('box',LIT,0,1.9,0,.2,.22,.2),f('pyr','#2f3a40',0,2.08,0,.3,.14,.3)],
    ()=>[f('cyl','#6d747a',0,.08,0,.2,.16,.2),f('cyl','#8e959b',0,1.1,0,.08,2.2,.08),f('box','#8e959b',.22,2.18,0,.5,.06,.08),f('box','#6d747a',.42,2.13,0,.3,.07,.16),f('box','*#fff2c8',.42,2.085,0,.24,.03,.12)],
    ()=>[f('cyl','#cfd8dc',0,.06,0,.24,.12,.24),f('cyl','#eef2f4',0,.8,0,.07,1.6,.07),f('tor',NEO,0,1.62,0,.44,.44,.44,0,0,1.571),f('sph',NEO,0,1.62,0,.14,.14,.14),f('tor',NEO,0,.14,0,.5,.5,.5,0,0,1.571)]
  ][e](); }
function gateParts(e,L){ const a=.2,b=3.2,z=8.55,m=(a+b)/2,w=b-a,E=[a,b],y=height(m,z); // 울타리 사이 문
  return [
    ()=>[...E.flatMap((x,i)=>[['cyl',WD,x,.7,z,.12,1.4,.12,0,i?-.05:.05],['cyl','#d8c9a6',x,1.1,z,.15,.06,.15],...lamp(0,x+(i?.32:-.32),z+.1,L)])],
    ()=>[...E.flatMap(x=>[['box',WD,x,.95,z,.15,1.9,.15],['box','#6d4a2c',x,.1,z,.24,.2,.24]]),['box',WD,m,1.88,z,w+.6,.13,.13],['box','#d8b27a',m,1.56,z,.9,.3,.05],['box',WD,m-.3,1.75,z,.03,.14,.03],['box',WD,m+.3,1.75,z,.03,.14,.03],...lamp(1,a-.34,z,L),...lamp(1,b+.34,z,L)],
    ()=>[...E.flatMap(x=>{ L.push([x,y+1.95,z]); return [...[0,1,2].map(i=>['box',i%2?'#8f8676':'#a39a8a',x,.25+i*.5,z,.46-.04*i,.5,.46-.04*i,i*.3]),['box','#b8ad98',x,1.54,z,.5,.08,.5],['tap','#6d5a4c',x,1.68,z,.4,.2,.4,0,Math.PI],['cone','*#ffb14a',x,1.94,z,.22,.36,.22],['sph','*#ffe08a',x,1.82,z,.18,.16,.18]]; })],
    ()=>[...E.flatMap((x,i)=>{ L.push([x+(i?-.36:.36),y+1.78,z]); return [['box',TB,x,1.05,z,.17,2.1,.17],['box','#8f8676',x,.12,z,.3,.24,.3],['box',IR,x+(i?-.36:.36),1.96,z,.03,.16,.03],['box',LIT,x+(i?-.36:.36),1.8,z,.13,.17,.13],['pyr',IR,x+(i?-.36:.36),1.92,z,.2,.08,.2]]; }),['box',TB,m,2.1,z,w+.5,.14,.14],['roof',TILE,m,2.42,z,.9,.46,w+1,1.571],['box','#c85f74',m,1.68,z+.02,.5,.66,.03],['pyr','#c85f74',m,1.3,z+.02,.36,.2,.03,0,Math.PI],['cyl','*#ffe08a',m,1.72,z+.045,.22,.01,.22,0,0,1.571]],
    ()=>[...E.flatMap(x=>{ L.push([x,y+2.3,z]); return [['box',BR,x,.9,z,.42,1.8,.42],['box','#8f8676',x,.08,z,.52,.16,.52],['box',WH,x,1.85,z,.54,.1,.54],['box','#2f3a40',x,2.02,z,.22,.04,.22],['box',LIT,x,2.15,z,.18,.22,.18],['pyr','#2f3a40',x,2.33,z,.28,.14,.28]]; }),['box','#2f3a40',m,2.46,z,w-.3,.05,.05],['box','#2f3a40',a+.42,2.2,z,.62,.05,.05,0,.72],['box','#2f3a40',b-.42,2.2,z,.62,.05,.05,0,-.72],...ring(5,0,(_,__,i)=>['box','#2f3a40',m-.8+i*.4,2.34,z,.03,.24,.03]),['tor','#2f3a40',m,2.62,z,.3,.3,.6]],
    ()=>[...E.flatMap(x=>[['box','#c9c9c4',x,1.15,z,.3,2.3,.3],['box','#8e959b',x,.1,z,.42,.2,.42]]),['box','#3f8f6a',m,2.28,z,w+.34,.52,.1],['box','#f4f4f0',m,2.28,z+.055,w-.3,.1,.01],['box','#f4f4f0',m,2.28,z-.055,w-.3,.1,.01],...[a+.6,b-.6].flatMap(x=>{ L.push([x,y+1.9,z]); return [['box','#6d747a',x,1.99,z,.36,.06,.16],['box','*#fff2c8',x,1.955,z,.3,.02,.12]]; })],
    ()=>{ L.push([a,y+2.35,z],[b,y+2.35,z],[m,y+2.25,z]); return [...E.flatMap(x=>[['cyl','#eef2f4',x,1.1,z,.18,2.2,.18],['cyl','#cfd8dc',x,.08,z,.36,.16,.36],['sph',NEO,x,2.34,z,.24,.24,.24],['tor',NEO,x,.2,z,.5,.5,.5,0,0,1.571]]),['tor',NEO,m,.55,z,w+.3,w+.3,1.1]]; }
  ][e](); }
function stuff(e){ const A=[-12.9,7.3],B=[12.9,7.4], crate=(x,z,y=0,s=.42,c='#b98a52',r=0)=>[['box',c,x,y+s/2,z,s,s,s,r],['box','#8a5d3b',x,y+s*.5,z,s*1.04,s*.1,s*1.04,r],['box','#8a5d3b',x,y+s*.95,z,s*1.04,s*.08,s*1.04,r]],
    sack=(x,z,c='#c9b48a')=>[['sph',c,x,.15,z,.38,.32,.32],['sph',c,x,.32,z,.12,.1,.12]], jar=(x,z,s=1)=>[['sph','#c27a4e',x,.22*s,z,.36*s,.44*s,.36*s],['cyl','#c27a4e',x,.48*s,z,.14*s,.14*s,.14*s],['cyl','#a8623c',x,.56*s,z,.2*s,.04*s,.2*s]],
    hay=(x,z,s=1)=>[['cyl',TH,x,.22*s,z,.9*s,.44*s,.9*s],['dome','#d8b66a',x,.44*s,z,.92*s,1*s,.92*s],['cone','#b8944a',x,.96*s,z,.18*s,.18*s,.18*s]],
    bench=(x,z,c=WD,l='#6d4a2c')=>[['box',c,x,.32,z,.95,.06,.32],['box',c,x,.58,z-.15,.95,.2,.05],['box',l,x-.38,.16,z,.07,.32,.3],['box',l,x+.38,.16,z,.07,.32,.3],['box',l,x-.38,.5,z-.15,.06,.4,.05],['box',l,x+.38,.5,z-.15,.06,.4,.05]],
    pot=(x,z,c,f)=>[['box',c,x,.14,z,.5,.28,.3],...[-.15,0,.15].flatMap((d,i)=>[['sph','#4f9a4a',x+d,.32,z,.2,.16,.2],['sph',f[i%f.length],x+d,.42,z+(i-1)*.04,.1,.1,.1]])];
  return [
    ()=>[...[0,1,2].map(i=>['cyl','#8a5d3b',A[0]-.3+i*.24,.12,A[1],.22,.85,.22,0,0,1.571]),...[0,1].map(i=>['cyl','#9a6a44',A[0]-.18+i*.24,.32,A[1],.22,.85,.22,0,0,1.571]),...[-1,1].map(q=>['cyl',WD,A[0]+.6+q*.36,.5,A[1]+.1,.06,1,.06]),['cyl',WD,A[0]+.6,.96,A[1]+.1,.05,.86,.05,0,1.571],['box','#c9a070',A[0]+.6,.6,A[1]+.1,.58,.62,.03],
      ...[-1,1].map(q=>['cyl','#8a5d3b',B[0]+q*.42,.16,B[1],.38,.32,.38]),...[-1,1].map(q=>['cyl',WD,B[0]+q*.4,.42,B[1]+.62,.05,.84,.05]),['cyl',WD,B[0],.8,B[1]+.62,.04,.9,.04,0,1.571],...[0,1,2,3].map(i=>['box','#9fb0b8',B[0]-.27+i*.18,.64,B[1]+.62,.07,.24,.03])],
    ()=>[...hay(A[0]-.2,A[1]),['tap','#c9a35a',A[0]+.55,.13,A[1]+.3,.36,.26,.36,0,Math.PI],['tap','#b8924a',A[0]+.6,.13,A[1]-.25,.3,.26,.3,0,Math.PI],...jar(A[0]+.15,A[1]+.62,.8),
      ...bench(B[0],B[1]),['box',WD,B[0],.16,B[1]+.7,.95,.28,.36],['box','#6fb8d8',B[0],.28,B[1]+.7,.84,.05,.26]],
    ()=>[...jar(A[0]-.4,A[1]+.3),...jar(A[0],A[1]+.45,.85),...jar(A[0]-.15,A[1]-.1,1.15),...crate(A[0]+.55,A[1]),...crate(A[0]+.5,A[1]+.5,0,.36),...hay(A[0]-.05,A[1]-.75,.7),
      ['box','#a39a8a',B[0],.3,B[1],.95,.1,.36],...[-1,1].map(q=>['box','#8f8676',B[0]+q*.34,.13,B[1],.16,.26,.32]),...[-1,1].flatMap(q=>[...jar(B[0]+q*.75,B[1]+.1,.9),['sph','#5f8f4a',B[0]+q*.75,.7,B[1]+.1,.44,.4,.44]])],
    ()=>[...barrel(A[0]-.35,A[1]+.2),...barrel(A[0]-.02,A[1]+.5),...barrel(A[0]-.2,A[1]-.25),...crate(A[0]+.5,A[1]),...crate(A[0]+.52,A[1]+.48,0,.38),...crate(A[0]+.5,A[1]+.02,.42,.36,'#c9955a',.4),...sack(A[0]+.15,A[1]-.65),...sack(A[0]+.55,A[1]-.55,'#bfa67a'),
      ...bench(B[0],B[1]),...[-1,1].flatMap((q,i)=>[...barrel(B[0]+q*.8,B[1]+.05),['sph','#4f9a4a',B[0]+q*.8,.42,B[1]+.05,.4,.22,.4],...ring(5,.13,(x,z,j)=>['sph',['#e8604a','#f0c84a','#f4f1e6'][(i+j)%3],B[0]+q*.8+x,.5,B[1]+.05+z,.1,.1,.1])]),['box',WD,B[0]-.1,.6,B[1]+.7,.08,1.2,.08],['box','#d8b27a',B[0]+.12,1,B[1]+.7,.5,.16,.04],['box','#d8b27a',B[0]-.28,.76,B[1]+.7,.46,.16,.04]],
    ()=>[...crate(A[0]-.3,A[1]),...crate(A[0]+.16,A[1]+.05),...crate(A[0]-.08,A[1]+.02,.42,.4,'#c9955a',.3),...crate(A[0]+.6,A[1]+.5,0,.36),...[0,1,2].flatMap(i=>[['cyl','#a8b0b6',A[0]-.4+i*.3,.2,A[1]+.6,.22,.4,.22],['cyl','#8e959b',A[0]-.4+i*.3,.44,A[1]+.6,.12,.08,.12]]),...sack(A[0]+.5,A[1]-.55,'#3a3a40'),...sack(A[0]+.1,A[1]-.6,'#44444a'),
      ...bench(B[0],B[1],'#9a6a44','#2f3a40'),...pot(B[0]-.85,B[1]+.05,'#8a5d3b',['#e8604a','#f4f1e6']),...pot(B[0]+.85,B[1]+.05,'#8a5d3b',['#f0c84a','#c85f74']),['cyl','#c23b2e',B[0]+.1,.45,B[1]+.75,.3,.9,.3],['dome','#c23b2e',B[0]+.1,.9,B[1]+.75,.3,.24,.3],['cyl','#8e2a20',B[0]+.1,.03,B[1]+.75,.36,.06,.36],['box','#2b2b2b',B[0]+.1,.68,B[1]+.9,.18,.03,.02]],
    ()=>[['box','#c9955a',A[0]-.15,.05,A[1],.9,.1,.9],...crate(A[0]-.36,A[1]-.2,.1,.4,'#c8a878'),...crate(A[0]+.08,A[1]-.2,.1,.4,'#c8a878'),...crate(A[0]-.36,A[1]+.24,.1,.4,'#d2b488'),...crate(A[0]-.14,A[1],.5,.4,'#c8a878',.2),...[0,1].flatMap(i=>[['cyl','#2f6fb5',A[0]+.62,.3,A[1]-.25+i*.5,.38,.6,.38],['cyl','#25588f',A[0]+.62,.45,A[1]-.25+i*.5,.395,.04,.395]]),['cone','#f07a2a',A[0]+.25,.22,A[1]+.75,.22,.4,.22],['box','#f07a2a',A[0]+.25,.02,A[1]+.75,.3,.04,.3],['cyl','#f4f4f0',A[0]+.25,.24,A[1]+.75,.15,.07,.15],
      ...bench(B[0]+.1,B[1],'#b98a52','#6d747a'),['box','#d94b3d',B[0]-.75,.7,B[1]+.1,.6,1.4,.46],['box','*#dff6ff',B[0]-.78,.88,B[1]+.335,.38,.7,.02],['box','#2b2b2b',B[0]-.75,.26,B[1]+.335,.42,.12,.02],['box','#f4f4f0',B[0]-.75,1.32,B[1]+.335,.5,.1,.02],['cyl','#4f8f5a',B[0]+.9,.25,B[1]+.1,.3,.5,.3],['cyl','#3a6f44',B[0]+.9,.52,B[1]+.1,.33,.05,.33]],
    ()=>[...[[-.35,-.1],[.25,.05],[-.1,.55]].flatMap(([dx,dz],i)=>[['box','#eef2f4',A[0]+dx,.26,A[1]+dz,.5,.5,.5,i*.25],['box','#cfd8dc',A[0]+dx,.53,A[1]+dz,.42,.04,.42,i*.25],['box',NEO,A[0]+dx,.26,A[1]+dz,.52,.04,.52,i*.25]]),['box','#eef2f4',A[0]+.6,.78,A[1]+.6,.4,.4,.4,.5],['box',NEO,A[0]+.6,.78,A[1]+.6,.42,.04,.42,.5],['tor',NEO,A[0]+.6,.3,A[1]+.6,.5,.5,.5,0,0,1.571],['cyl','#cfd8dc',A[0]-.6,.9,A[1]-.6,.04,1.8,.04],['sph',NEO,A[0]-.6,1.84,A[1]-.6,.12,.12,.12],
      ['box','#eef2f4',B[0],.32,B[1],1.05,.08,.38],['box','#eef2f4',B[0],.56,B[1]-.18,1.05,.24,.05],...[-1,1].map(q=>['box','#cfd8dc',B[0]+q*.42,.16,B[1],.06,.32,.3]),['box',NEO,B[0],.27,B[1]+.19,.95,.02,.01],['cyl','#cfd8dc',B[0],.5,B[1]+.75,.05,1,.05],['box','*#8ff5e0',B[0],1.25,B[1]+.75,.8,.44,.02],['box','#eef2f4',B[0],1.25,B[1]+.74,.86,.5,.02],['box','#eef2f4',B[0]-.9,.16,B[1]+.1,.44,.32,.44],['sph','*#9fffe8',B[0]-.98,.42,B[1]+.1,.14,.2,.14],['sph','*#7fe8ff',B[0]-.82,.46,B[1]+.14,.12,.26,.12],['sph','#4f9a8a',B[0]-.9,.36,B[1]+.06,.34,.16,.34]]
  ][e](); }
let yard=null, yardEra=-1, lampMat=null;
function dress(e){ if(yard) gone(yard); yard=new T.Group(); const L=[], P=[...roadParts(e),...gateParts(e,L),...stuff(e)];
  for(const [x,z] of [[-11.9,8.55],[12,8.55],[-12.2,-8.75],[12.2,-8.75],[-5.9,8.55],[7.6,8.55],[0,-8.75]].slice(0,[0,2,4,7,7,7,7][e])) P.push(...lamp(e,x,z,L));
  yard.add(model('yard'+e,P)); if(!lampMat) lampMat=new T.SpriteMaterial({map:glowMat.map,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});
  lampMat.color.set(e===6?'#6fe8d8':e===5?'#ffeccc':'#ffae5a'); for(const [x,y,z] of L){ const q=new T.Sprite(lampMat); q.position.set(x,y,z); q.scale.setScalar(e?3.2:2.4); yard.add(q); } scene.add(yard); }
const FENCE=[[-12.2,12.2,-8.75],[-11.9,.2,8.55],[3.2,12,8.55]];
function fence(){ // 농장 앞뒤의 나무 울타리
  const parts=[]; for(const [x0,x1,z] of FENCE){ for(let x=x0;x<x1;x+=.24){ const h=.5+hash(x,z)*.16; parts.push(['box',['#c07a42','#ad6a38','#cf8d50'][Math.floor(hash(z,x)*3)],x,h/2,z+(hash(x,1)-.5)*.03,.17,h,.05,0,(hash(x,9)-.5)*.12]); } parts.push(['box','#9c5a30',(x0+x1)/2,.32,z-.04,x1-x0,.06,.04]); }
  scene.add(model('fence',parts)); blocks.push([-12.9,7.3,.55],[12.9,7.4,.55]); for(const [x0,x1,z] of FENCE) for(let x=x0;x<=x1+.01;x+=.3) blocks.push([x,z,.1,height(x,z)+.62]);
}

// ---- 들의 채집물 ----
const STONE=(c,d)=>()=>[['rock','#8b8388',0,.35,0,1.4,1,1.2],['rock',c,.55,.35,.35,.75,.7,.65],['rock',c,-.45,.6,.3,.6,.6,.55],['rock',d||c,.1,.85,-.1,.6,.55,.5]];
const NM={ rockw:STONE('#a49c96'), copperw:STONE('#d07c45','#5fae94'), ironw:STONE('#8a4f42'), coalw:STONE('#2f2f38'), sandw:STONE('#ead9ac','#f6eccd'),
  hard:()=>[['tap','#5f3d2a',0,1.7,0,1.1,3.5,1.1],...ring(5,.55,(x,z)=>['cone','#4f3222',x,.3,z,.5,.9,.5,0,-x*.7,z*.7]),['tap','#5f3d2a',.6,3.4,.1,.4,1.6,.4,0,-.7],['tap','#5f3d2a',-.6,3.5,-.1,.4,1.6,.4,0,.7]],
  herb:()=>[...ring(7,.17,(x,z,i)=>['cone',i%2?'#4f9a6a':'#79bd7e',x,.22,z,.12,.5,.05,-Math.atan2(z,x),0,0]),...ring(4,.12,(x,z)=>['sph','#b48af0',x,.5,z,.11,.13,.11]),['sph','#e0c8ff',0,.6,0,.12,.15,.12]],
  mush:()=>[[0,0,1],[.32,.12,.7],[-.25,.2,.55],[.05,-.3,.6]].flatMap(([x,z,k])=>[['tap','#f2e6cf',x,.16*k,z,.16*k,.34*k,.16*k],['dome','#c8553c',x,.3*k,z,.5*k,.4*k,.5*k],['sph','#fff2dc',x+.1*k,.46*k,z+.08*k,.08*k,.05*k,.08*k],['sph','#fff2dc',x-.1*k,.45*k,z-.05*k,.07*k,.05*k,.07*k]]),
  pearl:()=>[['tor','*#ffffff',0,.04,0,1.8,1.8,.3,0,0,1.571],['cyl','#4f9a5a',.7,.05,.3,.6,.03,.6],['cyl','#5fae62',-.6,.05,-.4,.5,.03,.5],['sph','#f6a8c4',.7,.14,.3,.22,.2,.22],['dome','#e0c8c0',0,.02,0,.6,.35,.5],['sph','*#fff6ff',0,.24,.12,.2,.2,.2]],
  crystal:()=>[['rock','#5d5566',0,.15,0,1.1,.5,1],...[[0,0,1.5,0,'*#8fd0ff'],[.3,.1,1,-.4,'*#b8a8ff'],[-.3,.05,1.05,.42,'*#7fe0ff'],[.1,.3,.7,-.15,'*#d8c8ff'],[-.1,-.3,.8,.2,'*#8fd0ff']].flatMap(([x,z,h,a,c])=>[['cyl',c,x,h*.4,z,.24,h*.8,.24,0,a],['cone',c,x-Math.sin(a)*h*.5,h*.4+Math.cos(a)*h*.5,z,.24,.28,.24,0,a]])],
  fossil:()=>[['cyl','#c9854c',0,.05,0,1.7,.12,1.5],['tor','#f2e4c4',0,.17,0,.9,.9,1.6,0,0,1.571],['tor','#f2e4c4',.08,.2,.04,.5,.5,1.6,0,0,1.571],['sph','#f2e4c4',.1,.2,.05,.18,.1,.18],...ring(6,.62,(x,z)=>['box','#e8d6b0',x,.16,z,.22,.06,.06,-Math.atan2(z,x)]),['sph','*#ffb53a',-.55,.2,.45,.2,.2,.2]],
  cactus:()=>[['sph','#5f9a5a',0,.35,0,.8,.8,.8],...ring(8,.36,(x,z)=>['box','#8fbf7a',x,.4,z,.04,.6,.04]),...ring(5,.2,(x,z)=>['sph','#e23f78',x,.78,z,.17,.2,.17]),['sph','#ff8ab0',0,.82,0,.18,.2,.18]],
  oilw:()=>[['cyl','#1f1b24',0,.04,0,1.9,.06,1.5],['cyl','#3a2f4a',.1,.06,.1,.9,.03,.6],['rock','#a8643c',.9,.15,.3,.5,.4,.5],['rock','#a8643c',-.85,.12,-.35,.6,.35,.5]],
  palm:()=>[['tap','#8f8070',0,1.1,0,.4,2.3,.4],['cyl','#c8a070',.2,.75,.02,.3,.3,.3],['box','#f4efe4',.18,1.05,0,.04,.4,.05,0,-.4],...ring(7,.7,(x,z,i)=>['sph',i%2?'#3f8a50':'#5fae5c',x,2.4+(i%3)*.12,z,.9,.35,.6]),['sph','#4f9a54',0,2.65,0,1.1,.6,1.1]],
  salt:()=>[['cyl','#dfe9ee',0,.04,0,1.7,.08,1.4],['cone','#ffffff',0,.28,0,.8,.55,.8],['cone','#f4fafc',.5,.18,.25,.5,.35,.5],['box','#ffffff',-.45,.14,.25,.22,.22,.22,.5]],
  sulfur:()=>[['rock','#3a3034',0,.25,0,1.3,.7,1.1],['cone','#e6cf3a',.1,.5,.1,.5,.6,.5],['cone','#f4e46a',-.3,.4,.2,.35,.5,.35,0,.3],['cone','#d8b82a',.4,.35,-.1,.35,.5,.35,0,-.3],['sph','*#fff08a',.1,.8,.1,.1,.1,.1]],
  obsid:()=>[['rock','#241c2e',0,.4,0,1.1,1.2,.9],['cone','#3a2f4c',.35,.6,.2,.4,1.1,.4,0,-.3],['cone','#1c1626',-.3,.7,.1,.45,1.3,.45,0,.2],['box','*#b89aff',.2,.7,.38,.04,.3,.04,0,-.3]],
  frost:()=>[...ring(6,.2,(x,z)=>['cone','#a8d8ee',x,.25,z,.1,.55,.1,0,-x*1.6,z*1.6]),...ring(6,.16,(x,z)=>['sph','*#e8fbff',x*1.3,.55,z*1.3,.14,.06,.14]),['sph','*#ffffff',0,.6,0,.14,.14,.14]],
  star:()=>[['cyl','#c9d8e6',0,.03,0,1.5,.06,1.5],['rock','*#ffe37a',0,.4,0,.5,.6,.5],['cone','*#fff6c4',0,.85,0,.26,.5,.26],['cone','*#ffd34a',.35,.4,0,.2,.5,.2,0,-1.571],['cone','*#ffd34a',-.35,.4,0,.2,.5,.2,0,1.571]],
  crab:()=>[['sph','#d8573a',0,.18,0,.5,.24,.36],...[-1,1].flatMap(q=>[['sph','#e87850',.24,.22,q*.26,.2,.14,.14],['cone','#e87850',.36,.24,q*.26,.1,.14,.06,0,-1.4],...[-.15,0,.15].map(x=>['box','#b8432c',x,.1,q*.25,.04,.2,.04,0,0,q*.7]),['sph','#20160f',.18,.33,q*.07,.05,.05,.05]])],
  turtle:()=>[['dome','#4f7a4a',0,.14,0,1.1,.75,.9],['tor','#7fa35f',0,.18,0,1.05,.9,1.2,0,0,1.571],['sph','#8fae6a',.62,.26,0,.32,.24,.24],['sph','#20160f',.72,.32,.09,.05,.05,.04],['sph','#20160f',.72,.32,-.09,.05,.05,.04],...[[.4,.42],[.4,-.42],[-.4,.38],[-.4,-.38]].map(([x,z])=>['sph','#8fae6a',x,.08,z,.42,.1,.26,x*z>0?-.6:.6])],
  duck:()=>[['sph','#8a6a4c',0,.12,0,.55,.28,.32],['sph','#f0e6d4',.05,.08,0,.48,.22,.3],['cone','#5a4434',-.3,.2,0,.14,.26,.16,0,.9],['cyl','#2f7a58',.2,.28,0,.1,.24,.1,0,-.2],['sph','#2f7a58',.24,.42,0,.2,.18,.17],['cone','#e8a33c',.37,.4,0,.08,.16,.1,0,-1.571],['sph','#111111',.28,.45,.075,.03,.03,.03],['sph','#111111',.28,.45,-.075,.03,.03,.03]],
};
const BEAST={deerw:i=>deer(['buck','doe','doe','fawn'][i%4]),stag:()=>deer('stag'),gazelle:()=>deer('gaz'),reindeer:()=>deer('rein'),goat:()=>deer('goat'),wolfw:()=>wolf('snowwolf'),rabbitw:i=>rabbit(i%2?'rabbit':'hare'),boar:()=>MD&&MD.boar?boar3():beast('boar'),lizard:()=>beast('lizard'),woolly:()=>sheep()};
function nodeModel(kind,i){ let o; if(BEAST[kind]){ o=BEAST[kind](i); o.userData.full=.95*(o.userData.size||1); } else if(kind==='bushw'){ o=leafModel('bush',()=>canopy([[0,.38,0,.44],[.32,.34,.1,.32],[-.32,.33,-.06,.34]],16,'#2f6a3c','#9fc258',ring(12,.46,(x,z,j)=>[x,.3+(j%3)*.15,z*.8,.055,'#d8324e']))); o.userData.full=1.1; }
  else if(kind==='crystal'){ o=new T.Group(); o.add(gems([[0,0,0,1.5,.17,.06,0,1],[.28,0,.1,1,.13,.4,1.3,1],[-.28,0,.06,1.1,.13,.42,-1.4,1],[.08,0,.3,.7,.1,.35,.2,1],[-.1,0,-.3,.8,.11,.35,3,1]])); o.userData.full=1; }
  else { o=MD&&MD.ore&&ORE[kind]?oreObj(kind):model('n'+kind,NM[kind]); if(kind==='hard'){ const c=leafModel('hardcrown',()=>canopy([[0,4.9,0,1.5],[1.3,4.4,.3,1.1],[-1.3,4.5,-.2,1.1],[.2,5.9,-.1,1.05],[-.2,4.4,1.1,1]],34,'#235a3a','#9fc65a')); o.add(c); } o.userData.full=1; } return o; }
// ---- 거점과 자취 ----
ART.tent=()=>[['pyr','#e4c088',0,.65,0,1.7,1.3,1.5],['box','#4a3428',0,.3,.62,.4,.6,.2],['cyl','#8a5d3b',0,1.35,0,.06,.4,.06],['pyr','#c8503c',.14,1.45,0,.3,.14,.05]];
ART.pier=()=>[...[0,1,2,3,4,5,6,7].map(i=>['box',i%2?'#a8744a':'#b98252',0,.16,i*.72,1.7,.09,.66]),...[0,2,4,5].flatMap(i=>[-.8,.8].map(x=>['cyl','#6d4a34',x,-.6,i*1.1,.17,2,.17]))];
// ---- 돛배: 널을 겹쳐 댄 둥근 선체와 한쪽으로 부푼 삼각돛 ----
const HB=.74, hz=q=>.6+q*1.75, hw=q=>HB*Math.pow(Math.max(0,1-Math.pow(Math.abs(q),q<0?3.4:2.5)),.62)+.035, htop=q=>.5+.3*q*q*(q>0?1.25:.8), hkeel=q=>-.3+.34*Math.pow(Math.abs(q),3);
const hull=(q,a,r)=>{ const c=Math.min(1,a)*1.5707; return [Math.max(0,hw(q)-r)*Math.pow(Math.cos(c),.62),lerp(htop(q),hkeel(q)+r,Math.pow(Math.sin(c),1.15)),hz(q*(1-r*.35))]; };
const inw=(z,y)=>{ const q=(z-.6)/1.75; for(let a=0;a<1;a+=.02){ const p=hull(q,a,.09); if(p[1]<=y) return p[0]; } return 0; }; // 그 높이에서 선체 안쪽 반너비
const sail=(u,v)=>{ const k=Math.max(.001,1-v),q=Math.min(1,u/k); return [-.04-u*1.62,.95+v*2.15,1.02-u*.34+Math.sin(q*Math.PI)*.42*Math.pow(k,.7)]; };
function boatShapes(){ const V=(...a)=>new T.Vector3(...a);
  const grid=(n,m,f,both)=>{ const P=[],I=[]; for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) P.push(...f(i/n,j/m)); for(let i=0;i<n;i++) for(let j=0;j<m;j++){ const a=i*(m+1)+j,b=a+m+1; I.push(a,b,a+1,b,b+1,a+1); } const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); const o=g.toNonIndexed(); return both?twoSided(o):o; };
  const twoSided=g=>{ const p=[...g.attributes.position.array],n=[...g.attributes.normal.array],P=[...p],N=[...n]; for(let i=0;i<p.length;i+=9) for(const k of [0,6,3]) for(let d=0;d<3;d++){ P.push(p[i+k+d]-n[i+k+d]*.012); N.push(-n[i+k+d]); } const o=new T.BufferGeometry(); o.setAttribute('position',new T.Float32BufferAttribute(P,3)); o.setAttribute('normal',new T.Float32BufferAttribute(N,3)); return o; };
  const tube=(pts,r,seg=24)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),seg,r,6).toNonIndexed(), Q=t=>t*2-1;
  // 널 다섯 장을 아래로 갈수록 조금씩 안으로 겹친다
  for(let k=0;k<5;k++) for(const e of [1,-1]) base['plank'+k+(e>0?'a':'b')]=grid(22,3,(t,v)=>{ const p=hull(Q(e>0?t:1-t),(k+v*1.06)/5,(1-v)*.055); return [p[0]*e,p[1],p[2]]; });
  for(const e of [1,-1]){ base['inner'+(e>0?'a':'b')]=grid(22,5,(t,v)=>{ const p=hull(Q(e>0?1-t:t),v*.85,.075); return [p[0]*e,p[1],p[2]]; });
    base['rim'+(e>0?'a':'b')]=tube([...Array(13)].map((_,i)=>{ const p=hull(Q(i/12)*.99,0,.03); return [p[0]*e,p[1]+.02,p[2]]; }),.062,36); }
  for(let k=1;k<5;k++) for(const e of [1,-1]) base['seam'+k+(e>0?'a':'b')]=tube([...Array(21)].map((_,i)=>{ const p=hull(Q((i+1)/22),k/5+.004,0); return [p[0]*e,p[1],p[2]]; }),.012,40);
  base.floor=grid(16,1,(t,v)=>[(v*2-1)*inw(hz(Q(t)*.88),.12),.12,hz(Q(t)*.88)]);
  // 이물과 고물의 말아 올린 기둥
  base.prow=tube([[0,-.02,2.2],[0,.42,2.42],[0,.86,2.44],[0,1.1,2.3],[0,1.08,2.14],[0,.96,2.16],[0,.95,2.26]],.075,26); base.stern=tube([[0,-.05,-1.02],[0,.4,-1.2],[0,.78,-1.24],[0,.95,-1.14],[0,.88,-1.03],[0,.79,-1.08]],.07,22);
  base.canvas=grid(14,14,(a,b)=>sail(a*(1-b*.985),b*.985),true); base.tipcloth=grid(8,5,(a,b)=>{ const v=.72+b*.268,p=sail(a*(1-v),v); p[2]+=.014; return p; },true); base.hem=grid(16,1,(a,b)=>{ const v=b*.07,p=sail(a*(1-v),v); p[2]+=.012; return p; },true);
  // 돛의 무늬: 둥근 테 안에 밀 이삭
  const on=(x,y)=>{ const p=sail(.33+x,.29+y*.75); p[2]+=.022; return p; }, leaf=(cx,cy,a,l,w)=>(t,v)=>{ const k=(t-.5)*l,q=(v-.5)*w*Math.sin(Math.PI*Math.min(1,Math.max(0,t))); return on(cx+Math.cos(a)*k-Math.sin(a)*q,cy+Math.sin(a)*k+Math.cos(a)*q); };
  base.crest=grid(36,1,(t,v)=>{ const r=.225+v*.035; return on(Math.cos(t*6.2832)*r,Math.sin(t*6.2832)*r); },true); base.stalk=grid(8,1,(t,v)=>on((v-.5)*.02,-.17+t*.3),true);
  base.ear0=grid(8,2,leaf(0,.16,1.571,.12,.075),true); [0,1,2].forEach(i=>{ base['ear'+(i*2+1)]=grid(8,2,leaf(.05,.09-i*.075,1.0,.12,.07),true); base['ear'+(i*2+2)]=grid(8,2,leaf(-.05,.09-i*.075,2.14,.12,.07),true); });
  base.boom=tube([[.1,.93,1.04],[-.8,.93,.87],[-1.75,.93,.68]],.05,8); base.sheet=tube([[-1.55,.92,.72],[-1.1,.62,.42],[-.62,.5,.2],[-.2,.56,.24]],.014,14); base.stay=tube([[0,3.16,1.02],[0,2.1,1.72],[0,1.05,2.34]],.013,6);
  base.ropering=new T.TorusGeometry(.075,.024,6,12).toNonIndexed(); }
ART.boat=()=>{ if(!base.canvas) boatShapes(); const o=(k,c)=>[k,c,0,0,0,1,1,1], CL=['#d39a48','#ad7030','#c98d3f','#9c622a','#84501f'];
  return [...CL.flatMap((c,k)=>[o('plank'+k+'a',c),o('plank'+k+'b',c)]),...[1,2,3,4].flatMap(k=>[o('seam'+k+'a','#6b3f1a'),o('seam'+k+'b','#6b3f1a')]),o('innera','#a8702f'),o('innerb','#a8702f'),o('rima','#dba550'),o('rimb','#dba550'),o('prow','#d39c48'),o('stern','#d39c48'),o('floor','#7a3424'),
    ...[...Array(9)].map((_,i)=>{ const q=-.76+i*.19,w=Math.min(inw(hz(q)-.15,.13),inw(hz(q)+.15,.13))*2; return ['box',i%2?'#b4553a':'#a44a32',0,.142,hz(q),w*.97,.035,.3]; }),
    ['box','#c98d3f',0,.3,-.02,2*inw(-.19,.27),.07,.34],['box','#c98d3f',0,.34,1.02,2*inw(1.13,.3),.08,.22],['box','#d8a24c',0,.45,-.75,2*inw(-.9,.42),.06,.3],
    ['cyl','#a86f33',0,1.72,1.02,.115,3.2,.115],['sph','#dba550',0,3.34,1.02,.17,.15,.17],['cyl','#7a4a24',0,.46,1.02,.2,.2,.2],o('boom','#b87a34'),['ropering','#f3e6c4',-1.52,.95,.74,1,1,1,1.4],['ropering','#f3e6c4',-.06,1.02,1.02,1.1,1.1,1.1,0,0,1.571],['ropering','#f3e6c4',-.04,2.9,1.02,1,1,1,0,0,1.571],o('sheet','#f3e6c4'),o('stay','#f3e6c4'),
    ['canvas','#f4ecd2',0,0,0,1,1,1],...[0,-1].flatMap(b=>[['tipcloth','#c9543a',0,0,b*.04,1,1,1],['hem','#c9543a',0,0,b*.036,1,1,1],['crest','#4f8a5a',0,0,b*.056,1,1,1],['stalk','#c98a24',0,0,b*.056,1,1,1],...[0,1,2,3,4,5,6].map(i=>['ear'+i,i%2?'#dd9f2c':'#c98a24',0,0,b*.056,1,1,1])]), // 무늬는 앞뒤로
    ...barrel(.32,1.55,.14,.95),['tap','#c9a35c',-.28,.26,1.52,.34,.24,.34],['sph','#d6b26a',-.28,.38,1.52,.32,.1,.32],['sph','#c8503c',-.33,.45,1.55,.13,.13,.13],['sph','#e0a53a',-.22,.45,1.48,.13,.13,.13],['sph','#7fa848',-.26,.46,1.6,.12,.12,.12],
    ['cyl','#b87a34',.0,.72,-.98,.05,.75,.05,0,0,1.25],['box','#a96d2e',0,.12,-1.3,.05,.75,.26]]; };
// ---- 배가 지나간 물살 ----
let wake=null; const TRAIL=[]; 
function wash(dt,x,z,a,sp){ const N=26; if(!wake){ const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*8*3),3)); g.setAttribute('color',new T.BufferAttribute(new Float32Array(N*8*4),4)); const I=[]; for(let i=0;i<N-1;i++) for(const s of [0,2,4,6]){ const p=i*8+s,q=p+8; I.push(p,q,p+1,q,q+1,p+1); } g.setIndex(I);
    wake=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide})); wake.frustumCulled=false; wake.renderOrder=4.5; scene.add(wake); }
  for(const t of TRAIL) t.age+=dt; while(TRAIL.length&&TRAIL[TRAIL.length-1].age>3.4) TRAIL.pop(); const h=TRAIL[0]; if(sp>.3&&(!h||Math.hypot(h.x-x,h.z-z)>.42)){ if(h&&Math.hypot(h.x-x,h.z-z)>4) TRAIL.length=0; TRAIL.unshift({x,z,a,age:0,g:Math.min(1,sp/4)}); if(TRAIL.length>N-1) TRAIL.pop(); }
  const P=wake.geometry.attributes.position,C=wake.geometry.attributes.color; wake.visible=TRAIL.length>1; if(!wake.visible) return; const L=sp>.3?[{x,z,a,age:0,g:Math.min(1,sp/4)},...TRAIL]:TRAIL;
  for(let i=0;i<N;i++){ const t=L[Math.min(i,L.length-1)],cx=Math.cos(t.a),sx=-Math.sin(t.a),k=t.age/3.4,f=i<L.length?t.g*Math.pow(1-k,1.6)*(i===L.length-1?0:1):0,o=.6+t.age*.62,w=.12+t.age*.2,wob=Math.sin(t.x*2.3+t.z*1.7)*.07;
    [[-o-w,0],[-o,.75],[o,.75],[o+w,0],[-.34-t.age*.12+wob,0],[wob,.62*(1-k)],[wob,.62*(1-k)],[.34+t.age*.12+wob,0]].forEach(([d,al],j)=>{ P.setXYZ(i*8+j,t.x+cx*d-Math.sin(t.a)*(j<4?-1.1:.9),SEA+.045,t.z+sx*d-Math.cos(t.a)*(j<4?-1.1:.9)); C.setXYZW(i*8+j,1,1,1,al*f*(j>3?Math.min(1,i/2):1)); }); }
  P.needsUpdate=C.needsUpdate=true; const n=.95-.6*uni.night.value; wake.material.color.setRGB(n,n,Math.min(1,n+.05)); }
ART.raft=()=>[...[-2,-1,0,1,2].map(i=>['cyl',i%2?'#a8744a':'#8f6038',i*.27,.08,0,.27,2,.27,0,0,1.571]),['box','#c9a35c',0,.24,.6,1.4,.05,.1],['box','#c9a35c',0,.24,-.6,1.4,.05,.1]];
ART.sign=()=>[['cyl','#6d4a34',0,.7,0,.12,1.5,.12],['box','#c08a52',0,1.25,.06,1,.5,.08],['box','#8a5d3b',0,1.25,.11,.8,.05,.02],['cyl','#c8503c',.75,.4,.3,.06,.8,.06],['cyl','#c8503c',-.75,.4,.3,.06,.8,.06],['cyl','#c8503c',-.7,.4,-1.1,.06,.8,.06],['cyl','#c8503c',.7,.4,-1.1,.06,.8,.06]];
ART.lighthouse=()=>[['cyl','#a89c90',0,.4,0,3,.9,3],...[0,1,2,3,4].map(i=>['tap',i%2?'#c8503c':'#f4ead6',0,1.6+i*1.5,0,2.2-i*.24,1.55,2.2-i*.24]),['cyl','#6d4a34',0,8.4,0,1.9,.16,1.9],['cyl','*#ffe9a0',0,9,0,.9,1.1,.9],['cone','#c8503c',0,9.9,0,1.5,.8,1.5]];
ART.obs=()=>[['cyl','#c9d6e0',0,1,0,5,2,5],['cyl','#e8eef4',0,3.4,0,3.4,3,3.4],['dome','#8fb0c8',0,4.9,0,3.8,3.8,3.8],['cyl','#f4f8fb',.9,6.6,.9,.7,3,.7,-.78,-.7,.0],['cyl',NEO,0,2.05,0,4.4,.08,4.4],...ring(6,2.1,(x,z)=>['box',WH,x,1.6,z,.3,3.2,.3])];
ART.mine=()=>[['box','#6d4a34',-1.1,1.1,0,.3,2.3,.4],['box','#6d4a34',1.1,1.1,0,.3,2.3,.4],['box','#8a5d3b',0,2.35,0,2.9,.35,.5],['box',IR,0,.05,.8,.08,.06,3],['box',IR,.6,.05,.8,.08,.06,3],['box','#8a5d3b',.3,.45,1.4,.9,.5,1.1],['rock','#8fd0ff',.3,.8,1.4,.6,.4,.7]];
ART.crag=()=>[...ring(9,1.15,(x,z,i)=>['tap',i%2?'#8d8a86':'#a3a09a',x,1.1+(i%3)*.5,z,1.1,2.6+(i%4)*.7,1,i*1.3,x*.1,z*.1]),['tap','#96938e',0,2.6,0,1.7,5.4,1.6,.4],['tap','#b0aca4',.5,2.2,.4,1.2,4.4,1.1,1.1,-.08],['tap','#84817d',-.5,2,-.3,1.2,4,1.2,.7,.1]];
const RUIN={ cairn:()=>[[0,.2,1.2,.5],[.05,.55,.9,.4],[-.05,.88,.65,.34],[.03,1.15,.42,.28],[0,1.36,.24,.2]].map(([x,y,w,h],i)=>['sph',i%2?'#a39a92':'#8d857e',x,y,0,w,h,w*.85]), rock:()=>[['rock','#948b84',-.3,.8,0,1.5,2,1.2,.4],['rock','#a69d94',.75,.6,.1,1.1,1.5,1],['sph','#6f8f4a',-.3,1.7,0,.9,.3,.7]],
  stele:()=>[['box','#7d766f',0,.12,0,1.5,.25,1.1],['box','#a39a8f',0,1.2,0,.9,2.1,.34],['box','#c4baa8',0,1.35,.18,.6,1.2,.03],...[0,1,2,3].map(i=>['box','*#ffd98a',0,1.05+i*.22,.2,.4-i*.05,.04,.02]),['sph','#6f8f4a',.3,2.2,0,.5,.16,.35]],
  cart:()=>[['box','#8a5d3b',0,.55,0,1.8,.12,1],['box','#a8744a',0,.8,.48,1.8,.4,.07],['box','#a8744a',0,.8,-.48,1.8,.4,.07],['tor','#6d4a34',.5,.45,.6,.95,.95,1.4],['tor','#6d4a34',-.6,.15,.95,.95,.95,1.4,0,0,1.5],['cyl','#6d4a34',1.4,.4,0,.08,1.3,.08,0,1.3],['sph','#8fa35a',-.3,.75,0,.9,.4,.7]],
  ring:()=>[...ring(8,1.9,(x,z,i)=>['box',i%2?'#a39a92':'#8d857e',x,.75+(i%3)*.12,z,.5,1.5+(i%3)*.3,.36,-Math.atan2(z,x)]),['cyl','#9a917f',0,.05,0,2.2,.1,2.2],['cyl','*#ffe9a0',0,.11,0,.5,.03,.5]], hutr:()=>[['cyl','#8a7a66',0,.2,0,2.2,.4,2.2],...ring(9,.95,(x,z,i)=>i<6?['cyl','#7a5a40',x,.8,z,.13,1.3+(i%3)*.3,.13,0,-x*.2,z*.2]:['rock','#8d857e',x,.25,z,.4,.4,.4]),['cone','#b08a4a',-.2,1.6,-.2,1.6,.7,1.5,0,.25]],
  tree:()=>[...TRUNK.map(p=>[p[0],p[1],p[2]*2,p[3]*2,p[4]*2,p[5]*3,p[6]*2,p[7]*3,...p.slice(8)]),...ring(8,1.1,(x,z,i)=>['box',['#c8503c','#f4d35e','#5fa8c4','#f4ead6'][i%4],x,2.1+(i%3)*.3,z,.06,.6,.02])], chest:()=>[['box','#8a5d3b',0,.32,0,1.1,.6,.7],['cyl','#a8744a',0,.62,0,.7,1.1,.6,0,1.571],['box','#d8a83a',0,.5,.37,.18,.24,.06],['box','#6d5a34',-.4,.45,0,.08,.75,.74],['box','#6d5a34',.4,.45,0,.08,.75,.74]],
  bones:()=>[...[0,1,2,3,4,5].flatMap(i=>[-1,1].map(q=>['tor','#f2ead6',-1.2+i*.5,.35,0,1.5-Math.abs(i-2)*.16,1.5-Math.abs(i-2)*.16,1.6,1.571])).filter((_,i)=>i%2===0),['cyl','#f2ead6',0,1,0,.16,3.2,.16,0,1.571],['sph','#fff6e2',1.9,.6,0,.9,.6,.6],['cone','#fff6e2',2.3,.9,.25,.12,.8,.12,.3,-.8],['cone','#fff6e2',2.3,.9,-.25,.12,.8,.12,-.3,-.8],['sph','#2f2628',2.05,.68,.24,.16,.14,.1]],
  wreck:()=>[['sph','#6d4a34',0,.35,0,1.9,1.5,4.6,0,.35],['box','#8a5d3b',-.1,.85,0,1.4,.1,3.4,0,.35],['cyl','#5a3d2c',-.5,2,.4,.16,3.4,.16,0,.5],['box','#e8dcc0',-1.2,2.3,.4,.04,1.3,1.1,0,.5],...[0,1,2,3].map(i=>['box','#5a3d2c',.75,.7,-1.4+i*.9,.1,1,.12,0,-.3])] };
const put=(g,k,x,z,ry=0,s=1,y=0)=>{ const o=bld(k); if(NEWB[k]&&MD&&MD[k]) o.userData.hardR=.36; o.position.set(x,y,z); o.rotation.y=ry; o.scale.setScalar(s); g.add(o); return o; };
// ---- 섬: 깎아 놓은 듯한 바위산, 돛바위, 돌 망루, 닻을 내린 큰 배 ----
const GREY=['#7f827a','#9a968a'], RED=['#b85a30','#d88a4e'], ICE=['#8fbfdc','#b9dcf0','#f4f9fd'], blocks=[], floats=[]; // 몸으로 막히는 바위 [x, z, 반지름] / 물결에 흔들리는 배
let cragMat=null;
function cragMesh(build){ const P=[],N=[],C=[],a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3();
  const tri=(p,q,r,c,k)=>{ n.subVectors(a.set(...q),b.set(...p)).cross(b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2])).normalize(); [p,q,r].forEach((v,i)=>{ P.push(...v); N.push(n.x,n.y,n.z); const s=k[i]; C.push(c.r*s,c.g*s,c.b*s); }); };
  const quad=(p,q,r,s,c,lo,hi)=>{ tri(p,q,s,c,[lo,hi,lo]); tri(s,q,r,c,[lo,hi,hi]); };
  build({ // 모서리를 비스듬히 깎은 바위 기둥. tilt만큼 dir 쪽으로 기운다
    slab(x,y,z,r,h,tilt,dir,id,pal=GREY){ const H=k=>hash(id*3.1+k,x*.7+z*1.3),m=4+Math.floor(H(1)*2.4),t0=H(2)*6.28,A=[],sx=(H(3)-.5)*.75,sz=(H(4)-.5)*.75,c=new T.Color(pal[0]).lerp(new T.Color(pal[1]),H(5)).multiplyScalar(.88+H(6)*.2),cc=pal[2]?new T.Color(pal[2]):c;
      for(let i=0;i<m;i++){ const t=t0+(i+(H(7+i)-.5)*.5)/m*6.283,R=r*(.85+H(20+i)*.3); A.push([t-.13,R],[t+.13,R]); }
      const tp=Math.tan(tilt),R=(k,y0,f)=>A.map(([t,q])=>{ const X=Math.cos(t)*q*k,Z=Math.sin(t)*q*k,Y=y0+f*(X*sx+Z*sz); return [x+X+Math.cos(dir)*tp*Y,y+Y,z+Z+Math.sin(dir)*tp*Y]; }),bv=Math.min(.55,r*.16),L=[R(1.12,-1.5,0),R(.95,h-bv,1),R(.95-bv/r*1.1,h,1)],M=A.length,mid=[0,1,2].map(d=>L[2].reduce((s,p)=>s+p[d],0)/M);
      for(let i=0;i<M;i++){ const j=(i+1)%M,e=i%2?1:1.22; quad(L[0][i],L[1][i],L[1][j],L[0][j],c,.62*e,1.02*e); quad(L[1][i],L[2][i],L[2][j],L[1][j],cc,pal[2]?1:1.3,pal[2]?1.04:1.36); tri(L[2][i],mid,L[2][j],cc,pal[2]?[1,.96,1]:[1.18,1.12,1.18]); } },
    // 마디마다 단면을 이어 만든 덩어리. S: [앞, 위, 기운 각(0 위, 90 앞), 반너비, 반두께, 밝기, 옆]
    loft(S,at,yaw,sc){ const c=new T.Color('#8b8d85'),cs=Math.cos(yaw),sn=Math.sin(yaw),W=(f,u,s)=>[at[0]+(f*cs-s*sn)*sc,at[1]+u*sc,at[2]+(f*sn+s*cs)*sc],K=10,R=S.map(([f,u,g,w,d,,o=0],q)=>[...Array(K).keys()].map(i=>{ const t=(i+.5)/K*6.283,a1=g*Math.PI/180,p=v=>Math.sign(v)*Math.pow(Math.abs(v),.72),j=1+(hash(q*2.3+o,i*1.7)-.5)*.13,A=p(Math.cos(t))*d*j,B1=p(Math.sin(t))*w*j; return W(f+A*Math.cos(a1),u-A*Math.sin(a1),o+B1); }));
      for(let q=0;q<S.length-1;q++) for(let i=0;i<K;i++){ const j=(i+1)%K; quad(R[q][i],R[q+1][i],R[q+1][j],R[q][j],c,S[q][5]*(i%2?.95:1.05),S[q+1][5]*(i%2?.95:1.05)); }
      const e=S[S.length-1],tip=W(e[0],e[1],e[6]||0); for(let i=0;i<K;i++) tri(R[S.length-1][i],tip,R[S.length-1][(i+1)%K],c,[e[5],e[5],e[5]]); } });
  if(!cragMat){ cragMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}); cragMat.onBeforeCompile=s=>{ worldPos(s); s.uniforms.hero=uni.hero; s.fragmentShader='uniform vec3 hero;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 ca=hero-cameraPosition,cw=vWp-cameraPosition;float al=length(ca),ck=dot(cw,ca/al),dz=bh(floor(gl_FragCoord.xy*.5));if(length(cw)<1.+.5*dz||ck<al-.5&&length(cw-ca/al*ck)<.75+.55*dz)discard; // 주인공을 가리면 비켜 준다
      float br=bn(vec2((vWp.x+vWp.z)*1.3,vWp.y*.5))*.6+bn(vWp.xz*3.+vWp.y*2.)*.4;diffuseColor.rgb*=.84+.32*br;
      float red=step(diffuseColor.g*1.35,diffuseColor.r);diffuseColor.rgb*=1.-red*.2*step(.55,fract(vWp.y*.42+bn(vWp.xz*.25)*1.4)); // 붉은 바위의 가로 결`); }; }
  const g=new T.BufferGeometry(); for(const [k,v] of [['position',P],['normal',N],['color',C]]) g.setAttribute(k,new T.Float32BufferAttribute(v,3)); const o=new T.Mesh(g,cragMat); o.castShadow=o.receiveShadow=true; scene.add(o); return o; }
ART.watch=()=>[['tap','#8f8d82',0,1.1,0,3.6,2.4,3.6],['cyl','#b5b0a0',0,2.4,0,3.1,.35,3.1],['cyl','#d79a3e',0,2.62,0,2.9,.12,2.9],['cyl','#6f6d66',0,3.7,0,1.9,2.4,1.9],...ring(6,1.12,(x,z,i)=>['tap','#c9c4b2',x,3.75,z,.5,2.3,.5]),['cyl','#b5b0a0',0,5,0,3,.4,3],['cyl','#d79a3e',0,5.25,0,2.8,.14,2.8],['cyl','#5b5850',0,5.75,0,2.3,.9,2.3],...ring(6,1.1,(x,z,i)=>['box','*#ffcf7a',x,5.75,z,.42,.46,.42,-i/6*6.283]),['cyl','#8f8d82',0,6.25,0,2.8,.25,2.8],['dome','#4d4f52',0,6.35,0,2.5,2.4,2.5],['tor','#d79a3e',0,6.5,0,2.5,2.5,2.5,0,0,1.571],['cone','#d79a3e',0,7.75,0,.3,.7,.3]];
const flag=(x,y,z,s=1)=>[['cyl','#5d3b22',x,y,z,.12*s,3*s,.12*s],['box','#22252a',x+.72*s,y+1.05*s,z,1.3*s,.85*s,.04],...[-1,1].flatMap(e=>[['sph','#efe9da',x+.72*s,y+1.1*s,z+e*.03,.36*s,.36*s,.05],['box','#efe9da',x+.72*s,y+.88*s,z+e*.03,.2*s,.14*s,.05],['sph','#22252a',x+.64*s,y+1.1*s,z+e*.05,.09*s,.1*s,.05],['sph','#22252a',x+.8*s,y+1.1*s,z+e*.05,.09*s,.1*s,.05]])];
ART.galleon=()=>{ if(!base.canvas) boatShapes(); const o=(k,c)=>[k,c,0,0,0,1,1,1],CL=['#6b4a30','#4a3324','#5d4029','#402c20','#33241b'],Q=[];
  if(!base.square){ const g=new T.PlaneGeometry(1,1,8,6),p=g.attributes.position; for(let i=0;i<p.count;i++) p.setZ(i,Math.cos(p.getX(i)*2.6)*Math.cos(p.getY(i)*2.4)*.3); g.computeVertexNormals(); const a=g.toNonIndexed(),b=a.clone(),q=b.attributes.position,m=b.attributes.normal; for(let i=0;i<q.count;i+=3){ const v=[q.getX(i),q.getY(i),q.getZ(i)]; q.setXYZ(i,q.getX(i+1),q.getY(i+1),q.getZ(i+1)); q.setXYZ(i+1,...v); } for(let i=0;i<m.count;i++) m.setXYZ(i,-m.getX(i),-m.getY(i),-m.getZ(i)); base.square=a; base.squareb=b; }
  for(const [z,h,w] of [[1.45,2.5,1.25],[.45,3.1,1.5],[-.5,2.3,1.05]]){ Q.push(['cyl','#4a3020',0,.3+h/2,z,.08,h,.08],['cyl','#6d4a2c',0,.35+h*.62,z,.34,.12,.34]); for(const [y,k] of [[.36,1],[.76,.72]]){ Q.push(['cyl','#5d3b22',0,.3+h*(y+.17),z,.05,w*k*1.1,.05,0,1.571]); for(const f of ['square','squareb']) Q.push([f,y>.5?'#2b2d33':'#34363d',0,.3+h*y,z+.04,w*k,h*.32,.7]); } }
  return [...CL.flatMap((c,k)=>[o('plank'+k+'a',c),o('plank'+k+'b',c)]),o('innera','#5d4029'),o('innerb','#5d4029'),o('rima','#c08a3c'),o('rimb','#c08a3c'),o('prow','#c08a3c'),['box','#7a5534',0,.42,.55,1.25,.05,2.7],['box','#6b4a30',0,.72,-.82,1.15,.6,.75],['box','#7a5534',0,1.03,-.82,1.25,.06,.85],...[-.35,0,.35].map(x=>['box','*#ffcf7a',x,.72,-1.21,.2,.24,.04]),['cyl','#5d3b22',0,.98,2.75,.06,1.2,.06,0,0,1.25],...[-.1,.35,.8].flatMap(z=>[-1,1].map(e=>['cyl','#22252a',e*.74,.3,z,.1,.34,.1,0,1.571])),...Q,...flag(0,3.7,.45,.3)]; };
// 나무로 지은 해적풍 항구. 단계마다 층이 올라간다
const plank=(x,y,z,w,h,d,rf='#7a4c2a')=>{ const o=[['box','#c98f4a',x,y+h/2,z,w,h,d]]; for(let i=0;i<Math.round(w/.4);i++) for(const e of [-1,1]) o.push(['box',i%2?'#b97c3a':'#dba45c',x-w/2+.2+i*.4,y+h/2,z+e*(d/2+.02),.34,h,.06]); for(const a of [-1,1]) for(const b of [-1,1]) o.push(['box','#7d5230',x+a*w/2,y+h/2,z+b*d/2,.16,h+.1,.16]); const s=Math.atan2(.9,w/2+.3),L=Math.hypot(.9,w/2+.3); for(const e of [-1,1]) o.push(['box',rf,x+e*(w/4+.15),y+h+.42,z,L,.14,d+.6,0,-e*s]); for(const e of [-1,1]) o.push(['box','#c98f4a',x,y+h+.2,z+e*(d/2-.05),w*.6,.45,.1],['box',LIT,x,y+h*.55,z+e*(d/2+.07),.45,.55,.05],['box','#7d5230',x,y+h*.55-.32,z+e*(d/2+.08),.62,.08,.1]); return o; };
const wharf=(x,y,z,w,d)=>{ const o=[]; for(let i=0;i<Math.round(w/.5);i++) o.push(['box',i%3?'#b98252':'#a06c3e',x-w/2+.25+i*.5,y,z,.46,.14,d]); for(let i=0;i<=Math.round(w/2.4);i++) for(const e of [-1,1]) o.push(['cyl','#6d4a34',x-w/2+i*2.4*w/(Math.round(w/2.4)*2.4),y-1.2,z+e*(d/2-.1),.24,3.2,.24]); return o; };
ART.port1=()=>[...wharf(0,0,0,14,4.4),...wharf(-4.5,0,5.6,2.2,7),...wharf(4.8,0,5.1,2.2,6),...plank(-3.6,.07,-.6,3,2.2,2.4),...barrel(1,.6,.1,2),...barrel(1.9,.9,.1,1.7),['box','#c98f4a',3.6,.5,.4,.9,.8,.9],['box','#b97c3a',4.5,.42,.9,.7,.7,.7],['box','#dba45c',3.8,1.15,.5,.6,.5,.6],...flag(6.4,1.5,-1.6)];
ART.port2=()=>[...plank(0,0,0,4.4,2.4,3.2),...plank(-.3,2.9,0,3.2,2,2.6,'#8f5b30'),...wharf(3.9,2.4,.2,3.4,2.8),...plank(6.6,0,-.4,3,2,2.8),['cyl','#7d5230',4.6,4.2,1,.2,3.6,.2],['cyl','#8a5d3b',5.6,5.7,1,.16,3.2,.16,0,-1.2],['cyl','#d9c08a',6.9,4.7,1,.04,2.6,.04],['box','#c98f4a',6.9,3.3,1,.7,.6,.7]];
ART.port3=()=>[...[-1.5,1.5].flatMap(x=>[-1.5,1.5].map(z=>['cyl','#7d5230',x,3.6,z,.28,7.4,.28])),...[2.4,4.9].flatMap(y=>wharf(0,y,0,4,4).filter(p=>p[0]==='box')),...plank(0,0,0,2.7,2.1,2.7),...plank(0,5,0,2.6,1.9,2.6,'#9c4a30'),...[-1,1].flatMap(e=>[['box','#a06c3e',0,3.7,e*1.5,.14,3.6,.12,0,.9],['box','#a06c3e',0,3.7,e*1.5,.14,3.6,.12,0,-.9]]),...flag(0,9,0,1.2),...plank(-4.6,0,.6,3.2,2.1,2.6,'#8f5b30')];
function harbor(g,l){ const y=SEA+.62-siteY('isle'); put(g,'port1',0,12.6,0,1,y); put(g,'fire',0,1.4,0,1); put(g,'tent',-3.4,-1.4,.5,1.35); for(const [x,z,a] of [[-9.5,21,.4],[8.6,21,-.9]]) put(g,'boat',x,z,a,1.4,SEA-siteY('isle')).userData.bob=1;
  if(l>1){ const p=(x,z)=>height(World.SITES.isle[0]+x,World.SITES.isle[1]+z)-siteY('isle')-.1; put(g,'port2',-1.5,6.4,0,1,p(-1.5,6.4)); if(l>2) put(g,'port3',-9,3.4,.15,1,p(-9,3.4)-.2); } }
function isles(){ const sailrock=[[-1.5,-6,0,6,6.4,.62],[-1.6,2,-4,5.4,5.6,.8],[-1,7,4,4.4,4.6,.9],[.2,10.6,22,4.2,4.4,1],[2.2,13.6,48,4,4.2,1.1],[5.2,14.9,78,3.5,3.7,1.16],[7.4,15.6,86,2.4,2.2,1.1],[9.6,15.9,90,1.2,1.1,1.05],[11,16,92,.15,.15,1]];
  const near=(x,z,r)=>trail(x,z)>0||[0,1.6,3.2,4.8].some(t=>trail(x+Math.cos(t)*r,z+Math.sin(t)*r)>0)||World.nodes.some(n=>Math.hypot(n.x-x,n.z-z)<r)||World.pois.some(n=>Math.hypot(n.x-x,n.z-z)<r)||Object.values(World.SITES).some(([a,b])=>Math.hypot(a-x,b-z)<r+8);
  World.TORS.forEach(([a,b,R,H],pi)=>cragMesh(m=>{ let id=pi*100; const add=(x,z,r,top,tilt,dir)=>{ if(near(x,z,r*.95+1)) return; const y=Math.max(World.surf(x,z),SEA-2)-.6; m.slab(x,y,z,r,Math.max(r*.7,top-y),tilt,dir,id++); blocks.push([x,z,r*.98]); };
    for(const [k,h,w] of [[1,.34,.2],[.8,.52,.21],[.6,.7,.22],[.38,.88,.23],[.12,1,.3]]){ const n=Math.max(2,Math.round(k*R*6.283/(R*w*1.5))); for(let i=0;i<n;i++){ const t=(i+hash(pi+k,i)*.6)/n*6.283,q=hash(i+k*7,pi+3),x=a+Math.cos(t)*R*k,z=b+Math.sin(t)*R*k; add(x,z,R*w*(.8+q*.45),SEA+(H-SEA)*h*(.78+hash(pi*3+i,k)*.42),.1+.1*k,t+Math.PI); } }
    if(!pi){ const yaw=Math.atan2(.62,-.78),at=[a,H-1.5,b]; m.loft(sailrock,at,yaw,1.3);
      for(let i=0;i<7;i++){ const t=yaw+Math.PI+(i-3)*.42,x=a+Math.cos(t)*6,z=b+Math.sin(t)*6; m.slab(x,H-7,z,2.5+hash(i,9)*.9,12+hash(i,4)*6,.12,t+Math.PI,900+i); } } }));
  // 해변과 언덕 가장자리에 드러난 바위
  cragMesh(m=>{ let id=2000; World.ISLES.forEach(([a,b,r],k)=>{ if(b>-55) return; const n=Math.round(r*.42); for(let i=0;i<n;i++){ const t=(i+hash(k,i)*.7)/n*6.283,q=r*(.52+hash(i,k+5)*.42),x=a+Math.cos(t)*q,z=b+Math.sin(t)*q; if(World.surf(x,z)<SEA-1||World.inPeak(x,z,2)||near(x,z,4.4)||Math.hypot(x-38,z+100)<14) continue; for(let j=0;j<3;j++){ const g=hash(i*3+j,k+8),x1=x+Math.cos(j*2.1+t)*1.7*(j?1:0),z1=z+Math.sin(j*2.1+t)*1.7*(j?1:0),R=1+g*1.2; m.slab(x1,World.surf(x1,z1)-.4,z1,R,1.2+g*2.6-(j?.6:0),.14,t+Math.PI+g,id++); blocks.push([x1,z1,R*.95]); } } });
    for(const [x,z,y] of TOWERS) for(let i=0;i<7;i++){ const t=i/7*6.283,R=1.3+hash(i,x)*.7,X=x+Math.cos(t)*2.5,Z=z+Math.sin(t)*2.5; m.slab(X,y-2.4,Z,R,2.2+hash(x,i)*1.3,.1,t+Math.PI,id++); blocks.push([X,Z,R]); } });
  for(const [x,z,y] of TOWERS){ const o=model('watch',ART.watch); o.position.set(x,y-.3,z); scene.add(o); blocks.push([x,z,2]); }
  for(const [x,z,a,s] of [[17,-86,2.1,3.3],[-104,-70,.7,2.7]]){ const o=model('galleon',ART.galleon); o.position.set(x,SEA+.25,z); o.rotation.y=a; o.scale.setScalar(s); scene.add(o); floats.push(o); blocks.push([x,z,3.4]); }
  // 바다 위 볼거리: 모래톱에 얹힌 옛 배, 바다 지킴 요새, 보물섬의 궤짝
  for(const p of Farm.LANDMARK){ const g=new T.Group(), y=Math.max(World.height(p.x,p.z),SEA-.5);
    if(p.k==='wreck'){ const o=MD&&MD.wreck?Object.assign(statObj('wreck',15,11),{userData:{hardR:.2}}):model('lmwreck',[['box','#6d4a34',0,1.2,0,9,2.4,3,0,.16],['cyl','#8a5d3b',0,4,0,.3,7,.3,0,.3]]); o.rotation.z=.16; o.rotation.y=.7; o.position.y=-.9; g.add(o,model('lmwreck2',[['box','#8a5d3b',5,.2,2.6,1,.7,.7,.4],['box','#8a5d3b',6.2,.15,1.4,.8,.5,.6,1],['cyl','#6d4a34',-5,.3,3,.5,.8,.5,0,0,1.571],['cyl','#6d4a34',4,.25,-3.4,.16,4.4,.16,.5,1.571],['sph','*#ffd98a',5,.75,2.6,.28,.28,.28]])); }
    else if(p.k==='fort'){ g.add(MD&&MD.fort?statObj('fort',9,8):model('lmfort',[['box','#a39a8a',0,2,0,7,4,7],...ring(4,4.6,(x,z)=>['cyl','#8d8578',x,2.8,z,2.2,5.6,2.2])]),model('lmfort2',[['cyl','#5a3d2c',0,8.6,0,.1,3,.1],['box','#d8452f',.7,9.6,0,1.3,.8,.05],['cyl','#3a4048',5.4,.5,2.2,.5,1.8,.5,.6,1.571],['box','#5a3d2c',5.2,.25,2.1,.9,.3,.8,.6],['cyl','#3a4048',-5.2,.5,2.8,.5,1.8,.5,-.5,1.571],['box','#5a3d2c',-5.1,.25,2.7,.9,.3,.8,-.5],['sph','#2a2e34',4.2,.2,3.4,.36,.36,.36],['sph','#2a2e34',4.6,.2,3.8,.36,.36,.36],['sph','*#ffd98a',0,2.4,4.7,.3,.3,.3]])); blocks.push([p.x,p.z,4.2]); }
    else { g.add(model('lmchest0',[['cyl','#e6d39a',0,.1,0,5,.24,5],['box','#d8452f',1.9,.24,1.6,1.6,.04,.26,.785],['box','#d8452f',1.9,.24,1.6,1.6,.04,.26,-.785],['cyl','#8a5d3b',-2.2,1.6,-1.2,.3,3.2,.3,0,.12],...[0,1.257,2.513,3.77,5.027].map(a=>['box','#3f9a5a',-2.4+Math.sin(a)*.9,3.1,-1.2+Math.cos(a)*.9,.5,.06,2,a,0,-.5]),['sph','#6d4a34',-2.3,2.9,-1,.3,.3,.3],['box','#8a5d3b',2.4,.5,-1.6,.16,1,.16,0,.3],['box','#8a5d3b',2.5,1,-1.6,.8,.5,.06,0,.1]]));
      const c=MD&&MD.chest?Object.assign(statObj('chest',2.4,2),{userData:{hardR:.42}}):model('lmchest',[['box','#8a5d3b',0,.5,0,1.8,1,1.2],['box','*#ffd24a',0,1.05,0,1.5,.2,1]]); c.position.y=.2; g.add(c,model('lmchest2',[['sph','*#ffe08a',0,1.5,0,.4,.4,.4],...ring(7,1.6,(x,z,i)=>['cyl','*#ffd24a',x,.26,z,.22,.05,.22])])); }
    g.position.set(p.x,y,p.z); scene.add(g); if(p.k!=='fort') blocks.push(...hardFrom(g,y)); }
  badlands(near); tundra(near); }
// 협곡: 평평한 붉은 언덕마다 깎아지른 벽을 두르고, 들판 여기저기에 높은 바위기둥을 세운다
function badlands(near){ cragMesh(m=>{ let id=5000; const add=(x,z,r,top,tilt,dir)=>{ if(near(x,z,r+1.2)||World.surf(x,z)<SEA+.3) return; m.slab(x,World.surf(x,z)-.8,z,r,top,tilt,dir,id++,RED); blocks.push([x,z,r*.98]); };
    for(const [a,b,r,H] of World.MESAS){ if(b<200) continue; const n=Math.round(r*1.5); for(let i=0;i<n;i++){ const t=(i+hash(i,a)*.5)/n*6.283,q=hash(a+i,b); add(a+Math.cos(t)*(r+.6),b+Math.sin(t)*(r+.6),r*(.3+q*.14),(H+2)*(.55+hash(i*3,b)*.6),.05,t+Math.PI); } }
    for(const [x,z,r,h] of [[199,303,3,24],[169,283,2.4,17],[233,293,2.6,19],[187,341,3,21],[221,337,2.2,15],[151,342,2.5,18],[206,263,2,14],[176,362,2.6,19],[240,350,2.2,15],[128,352,2.4,16],[216,381,2.4,17],[160,306,2,12]]){ add(x,z,r,h,.04,x); for(let i=0;i<4;i++){ const t=i*1.7+x,q=hash(x+i,z); add(x+Math.cos(t)*r*1.25,z+Math.sin(t)*r*1.25,r*(.55+q*.3),h*(.25+q*.4),.1,t+Math.PI); } } }); }
// 설원: 흰 눈을 인 푸른 얼음 절벽과 얼어붙은 못
function tundra(near){ cragMesh(m=>{ let id=7000; for(let z=284;z<412;z+=11) for(let x=-236;x<64;x+=11){ const q=hash(x*.7,z*.3); if(q>.42) continue; const X=x+hash(x,z)*8,Z=z+hash(z,x)*8,h=World.surf(X,Z); if(World.region(X,Z,h)!=='snow'||h<SEA+2||Math.hypot(X-World.POND[0],Z-World.POND[1])<World.POND[2]+5) continue;
      const big=q<.12; for(let i=0;i<(big?5:3);i++){ const t=i*1.9+x,g=hash(x+i,z+i),d=i?(big?3.2:2)*(.7+g*.6):0,x1=X+Math.cos(t)*d,z1=Z+Math.sin(t)*d,R=(big?2.6:1.5)*(.7+g*.6); if(near(x1,z1,R+1.2)) continue; m.slab(x1,World.surf(x1,z1)-.8,z1,R,(big?9:3.4)*(.6+hash(z+i,x)*.8)*(i?.7:1),.07,t+Math.PI,id++,ICE); blocks.push([x1,z1,R*.98]); } } });
  const [px,pz,pr]=World.POND, P=[],C=[]; for(let i=0;i<40;i++){ const a=i/40*6.283,b=(i+1)/40*6.283,R=t=>pr*(.86+.1*Math.sin(t*3)+.05*Math.sin(t*7+1)); P.push(0,0,0,Math.sin(a)*R(a),0,Math.cos(a)*R(a),Math.sin(b)*R(b),0,Math.cos(b)*R(b)); C.push(.16,.4,.62,.36,.62,.8,.36,.62,.8); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.computeVertexNormals(); const ice=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:60,specular:'#33506a'})); ice.position.set(px,World.surf(px,pz)+.12,pz); ice.receiveShadow=true; scene.add(ice);
  // 얼어붙은 못: 갈라진 금, 눈 둔덕, 얼음낚시 구멍과 썰매
  { const py=World.surf(px,pz)+.13, o=model('pondbits',()=>[...[...Array(14)].map((_,i)=>{ const a=hash(i,331)*6.283, r=hash(i,332)*pr*.6; return ['box','#f4fbff',Math.cos(a)*r,.02,Math.sin(a)*r,1.6+hash(i,333)*3.4,.02,.05,hash(i,334)*3.14]; }),...[...Array(18)].map((_,i)=>{ const a=i/18*6.283, r=pr*(.9+hash(i,335)*.16); return ['sph','#ffffff',Math.sin(a)*r,.1,Math.cos(a)*r,2.2+hash(i,336)*1.6,.7+hash(i,337)*.5,1.6+hash(i,338)]; }),
      ['cyl','#1f4a6a',2.2,.03,-1.4,1.3,.03,1.3],['tor','#ffffff',2.2,.06,-1.4,1.5,1.5,2.4,0,0,1.571],['box','#8a5d3b',3.5,.5,-1.2,.08,1,.08,0,-.5],['box','#8a5d3b',2.9,1.02,-1.3,1.5,.05,.05,0,.2],['cyl','#e8e8e8',2.25,.5,-1.38,.01,.9,.01],['box','#8a5d3b',3.9,.24,-2.2,.7,.4,.5,.4],
      ['box','#a8714a',-3.2,.3,2.4,1.9,.1,.8,.5],['box','#6d4a34',-3.5,.14,2.2,2,.06,.08,.5],['box','#6d4a34',-2.9,.14,2.7,2,.06,.08,.5],['box','#d8452f',-3.2,.42,2.4,.9,.14,.6,.5],['cyl','#5a3d2c',-5.4,.5,-3,.08,1,.08],['box','#3a3a40',-5.4,1.1,-3,.3,.36,.3],['sph','*#ffd98a',-5.4,1.1,-3,.2,.2,.2]]); o.position.set(px,py,pz); scene.add(o); }
  // 자작나무와 눈 덮인 덤불, 받아 온 큰 눈소나무: 소나무만 있던 숲에 모양을 보탠다
  { const bi=[], bu=[], bg=[]; for(let i=0;i<(LITE?900:1700);i++){ const x=-236+hash(i,341)*300, z=284+hash(i,342)*128, h=World.surf(x,z); if(h<SEA+2||World.region(x,z,h)!=='snow'||Math.hypot(x-px,z-pz)<pr+2||near(x,z,2.4)) continue; if(i%29===0) bg.push([x,h,z,hash(i,343)]); else if(i%4===0) bi.push([x,z,.9+hash(i,345)*.8,h-.05,hash(i,346)*6.28]); else if(i%4===1) bu.push([x,z,.55+hash(i,344)*.8,h-.05,hash(i,346)*6.28]); }
    snowOnly.push(sprigs('birch',bi,['#ffffff','#f4f1ea','#e8eef4'],0),sprigs('sbush',bu,['#ffffff','#f0f6ff'],0)); scene.add(...snowOnly); for(const q of bi) blocks.push([q[0],q[1],.22]);
    if(MD&&MD.snowpine&&bg.length){ const st=stat('snowpine'), I=new T.InstancedMesh(st.g,st.mat,bg.length), m4=new T.Matrix4(), q4=new T.Quaternion(), e4=new T.Euler(), v4=new T.Vector3(), w4=new T.Vector3(), k0=11/st.D.size[1]; bg.forEach(([x,h,z,r],i)=>{ const k=k0*(.75+r*.6); m4.compose(v4.set(x,h-.2,z),q4.setFromEuler(e4.set(0,r*6.28,0)),w4.set(k,k,k)); I.setMatrixAt(i,m4); blocks.push([x,z,.5]); }); I.frustumCulled=false; scene.add(I); snowOnly.push(I); } }
  // 오로라: 설원의 밤하늘에 초록과 보랏빛 빛 장막이 일렁인다
  { const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:uni.t,night:uni.night,k:{value:0}},vertexShader:'varying vec2 u;uniform float t;void main(){u=uv;vec3 p=position;p.z+=sin(p.x*.02+t*.12)*14.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'varying vec2 u;uniform float t,night,k;void main(){float rays=.5+.5*sin(u.x*70.+t*.5+sin(u.x*19.-t*.23)*2.5);rays=.35+.65*rays*rays;float band=smoothstep(0.,.14,u.y)*pow(1.-u.y,1.5);float ends=sin(u.x*3.1416);vec3 c=mix(vec3(.15,1.,.5),vec3(.55,.28,1.),pow(u.y,.7));gl_FragColor=vec4(c*rays*band*ends*night*k*1.1,1.);}'});
    aurora=new T.Group(); for(let i=0;i<3;i++){ const g=new T.PlaneGeometry(560-i*90,90-i*14,90,1), P=g.attributes.position; for(let j=0;j<P.count;j++) P.setZ(j,Math.sin(P.getX(j)*.011+i*1.7)*46+Math.sin(P.getX(j)*.031+i)*12); const r=new T.Mesh(g,mat); r.position.set(-90+i*40,120+i*16,470+i*50); r.frustumCulled=false; r.renderOrder=4; aurora.add(r); } aurora.userData.k=mat.uniforms.k; aurora.visible=false; scene.add(aurora); } }
let aurora=null, offE=null, earthHid=[]; const snowOnly=[]; // 설원 가까이에서만 그리는 것, 땅을 떠나 있을 때 숨긴 것
const TOWERS=[[61,-101,SEA+1],[8,-108,SEA+1],[172,-94,SEA+1],[-101,-84,SEA+1]];
// ---- 발사장과 로켓: 단계가 오를수록 한 단씩 올라간다. 정거장에 올라가 있는 동안은 로켓이 자리에 없다 ----
const PADBASE=()=>[['cyl','#9aa3ad',0,.3,0,11,.6,11],['cyl','#6d7681',0,.62,0,5.4,.06,5.4],...(MD&&MD.padtower?[]:[...[-.6,.6].map(z=>['box',IR,-4.4,6,z,.36,11,.36]),...[1.6,3.8,6,8.2,10.4].map(y=>['box',IR,-4.4,y,0,.3,.3,1.5]),['box','#d8452f',-3,10.6,0,2.6,.3,.6],['sph','*#ffd98a',-4.4,11.8,0,.4,.4,.4]]),...ring(8,4.9,(x,z)=>['box','*#ffd98a',x,.66,z,.3,.06,.3])];
const rocketParts=L=>[['cyl',WH,0,2.9,0,2.6,5.2,2.6],['cyl','#d8452f',0,5.3,0,2.68,.5,2.68],...ring(3,.7,(x,z)=>['cone','#59646f',x,.25,z,1,1.1,1]),...[0,1.571,3.1416,4.712].map(a=>['box','#d8452f',Math.cos(a)*1.6,1.3,-Math.sin(a)*1.6,1.2,2.4,.16,a]),
  ...(L>2?[['cyl','#f0a03c',0,7.9,0,2.4,4.7,2.4],['cyl',WH,0,10.3,0,2.5,.3,2.5]]:[]),...(L>3?[['tap',WH,0,11.5,0,2.5,2.2,2.5],['cone','#d8452f',0,13.6,0,1.62,2.2,1.62],['sph','#8fd0d8',0,11.5,.95,.9,.9,.4]]:[]),...(L>4?[['tor',NEO,0,5.6,0,2.9,2.9,1.5,0,0,1.571],['sph','*#ffd98a',0,14.8,0,.3,.3,.3]]:[])];
const FLAME=[['cone','*#ffb04a',0,-2.3,0,3.4,5.4,3.4,0,3.1416],['cone','*#fff0c0',0,-1.3,0,1.9,3.2,1.9,0,3.1416]];
let fxR=null;
// 받아 온 로켓: 조립 단계만큼만 아래에서부터 보이게 잘라 낸다 (2 엔진, 3 연료통, 4부터 다 보임)
const RCUT=[0,0,.4,.72,1,1], RH=11.5, rocketMat={};
function rocket3(Lv){ const r=new T.Group(), s=stat('rocket'), cut=RCUT[Lv]; let mat=s.mat;
  if(cut<1){ R.localClippingEnabled=true; const [px,pz]=World.SITES.pad; mat=rocketMat[Lv]||(rocketMat[Lv]=statMat(s)); mat.clippingPlanes=[new T.Plane(new T.Vector3(0,-1,0),siteY('pad')+.6+RH*cut)]; mat.clipShadows=true;
    r.add(model('rcap'+Lv,[['cyl','#c9d2da',0,RH*cut-.04,0,RH*.47,.1,RH*.47],['tor',IR,0,RH*cut+.25,0,RH*.62,RH*.62,.9,0,0,1.571],...ring(4,RH*.31,(x,z)=>['box',IR,x,RH*cut*.5,z,.14,RH*cut,.14])])); }
  else if(Lv>4) r.add(model('rtip',[['sph','*#ffd98a',0,RH+.15,0,.34,.34,.34]]));
  if(Lv>2) r.add(model('rboost',()=>[-1,1].flatMap(e=>[['cyl',WH,e*2.2,3.4,-2.2,1.3,5.2,1.3],['cone','#d8452f',e*2.2,6.7,-2.2,1.3,1.5,1.3],['cyl','#d8452f',e*2.2,2,-2.2,1.36,.3,1.36],['cyl','#3a4048',e*2.2,4.6,-2.2,1.36,.16,1.36],['cone','#59646f',e*2.2,.5,-2.2,1.2,.9,1.2],['box',IR,e*1.6,4.6,-1.6,.9,.16,.3,e*.785],['box',IR,e*1.6,2,-1.6,.9,.16,.3,e*.785]])));
  r.add(statObj('rocket',99,RH,mat)); return r; }
function rise(dt){ const q=fxR; q.t+=dt; q.f.visible=q.t>.8; q.f.scale.setScalar(1+Math.sin(tick*40)*.12); q.r.position.y=.6+(q.t>1.4?Math.pow(q.t-1.4,2.4)*2.4:0); q.r.position.x=q.t>.8&&q.t<2.4?Math.sin(tick*60)*.04:0;
  const s=q.s.position; cam.position.set(s.x+15,s.y+2.5,s.z+21); cam.lookAt(s.x,s.y+6+q.r.position.y*.8,s.z); if(q.t>5.4){ q.f.visible=false; q.r.position.y=.6; fxR=null; q.done(); } }
// ---- 궤도 정거장: 섬 위 높은 곳에 떠 있다. 칸마다 둥근 모듈을 놓고 맞닿은 모듈끼리 문으로 잇는다 ----
const ORB={x:0,z:10,y:600,S:7}, FL={vx:0,vz:0,vy:0,h:.9}, PN=()=>G?(G.up&&G.orb?'orb':G.dn&&G.sea?'sea':G.lu&&G.moon?'moon':G.ma&&G.mars?'mars':''):'', ALOFT=()=>!!(PN()&&walking), DEEP=()=>ALOFT()&&wasUp==='sea', MOONY=()=>ALOFT()&&wasUp==='moon', MARSY=()=>ALOFT()&&wasUp==='mars', LANDY=()=>ALOFT()&&(wasUp==='moon'||wasUp==='mars'), PS=()=>G[wasUp||'orb'], PM=()=>wasUp==='sea'?Farm.SEAMOD:wasUp==='moon'?Farm.MOONMOD:wasUp==='mars'?Farm.MARSMOD:Farm.MOD;
const orbAt=c=>[ORB.x+(c%Farm.OW-(Farm.OW-1)/2)*ORB.S,ORB.z+(Math.floor(c/Farm.OW)-(Farm.OH-1)/2)*ORB.S];
const orbCell=(x,z)=>{ const a=Math.round((x-ORB.x)/ORB.S+(Farm.OW-1)/2),b=Math.round((z-ORB.z)/ORB.S+(Farm.OH-1)/2); return a<0||b<0||a>=Farm.OW||b>=Farm.OH?-1:b*Farm.OW+a; };
function inOrb(x,z){ const c=orbCell(x,z),M=PS().m; if(c<0||!M[c]) return false; const [cx,cz]=orbAt(c),dx=x-cx,dz=z-cz; if(Math.hypot(dx,dz)<2.7) return true;
  if(Math.abs(dz)<.8){ const n=c+Math.sign(dx); if(Math.floor(n/Farm.OW)===Math.floor(c/Farm.OW)&&M[n]) return true; } return Math.abs(dx)<.8&&!!M[c+Math.sign(dz)*Farm.OW]; }
const shell=c=>[['cyl','#e9eef2',0,-.12,0,5.8,.24,5.8],['tor',WH,0,.05,0,6.1,6.1,1.7,0,0,1.571],['tor',c,0,.08,0,5,5,1,0,0,1.571]];
const RACKAT=[[-1.45,-1.25],[1.45,-1.25],[-1.45,1.25],[1.45,1.25]];
const MODP={
  core:()=>[...shell(NEO),['cyl','*#8ff5e0',0,.03,0,1.7,.05,1.7],['tor','#d8452f',0,.08,0,2.1,2.1,2,0,0,1.571],['box',IR,1.9,.5,-1.3,.8,1,.5],['box',NEO,1.9,1.04,-1.3,.66,.08,.4],['box',IR,-1.9,.5,-1.3,.8,1,.5],['box','*#ffd98a',-1.9,1.04,-1.3,.66,.08,.4]],
  solar:()=>[...shell('*#6fa8ff'),['cyl',WH,0,2.6,0,.34,5.2,.34],['box',WH,0,5.1,0,11.6,.14,.2],...[-1,1].flatMap(e=>[['box','#2f5fae',e*3.9,5.1,0,5.2,.08,2.4],['box','#6fa8ff',e*3.9,5.15,0,5,.02,.1],['box','#6fa8ff',e*2.6,5.15,0,.1,.02,2.3],['box','#6fa8ff',e*5.2,5.15,0,.1,.02,2.3]]),['sph','*#6fa8ff',0,5.4,0,.5,.5,.5]],
  farm:()=>[...shell('*#9ff0c8'),...RACKAT.flatMap(([x,z])=>[['box',WH,x,.5,z,1.5,.14,1],['box','#3a6a4a',x,.58,z,1.36,.04,.86],['box',IR,x-.6,.22,z,.08,.44,.8],['box',IR,x+.6,.22,z,.08,.44,.8]]),['cyl',WH,0,2.2,0,.12,4.4,.12],['box','*#c8ffd8',0,3.6,0,3.4,.06,.2],['box','*#c8ffd8',0,3.6,0,.2,.06,3.4]],
  hab:()=>[...shell('*#ffd98a'),['box','#e0719a',-1.5,.45,-1.1,1.9,.3,.9],['box',WH,-2.2,.66,-1.1,.5,.16,.7],['box','#7a86b8',1.5,.45,-1.1,1.9,.3,.9],['box',WH,2.2,.66,-1.1,.5,.16,.7],['cyl',WD,0,.5,1.3,1.2,.1,1.2],['cyl',IR,0,.25,1.3,.16,.5,.16],['sph','*#ffd98a',0,3.5,0,.5,.5,.5]],
  scoop:()=>[...shell('*#c8b8ff'),['cyl',WH,0,1.3,0,.5,2.6,.5],...(MD&&MD.dish?[]:[['cone','#c8b8ff',0,3.9,0,5.2,2.8,5.2,0,3.1416],['cone','#8f7fd0',0,4,0,4.4,2.4,4.4,0,3.1416],['sph','*#c8b8ff',0,4.6,0,.7,.7,.7]]),['box',IR,2,.4,0,.7,.8,.7]],
  dock:()=>[...shell('*#ffb04a'),['tor',WH,0,2.7,-2.2,5.2,5.2,4],['tor','*#ffb04a',0,2.7,-2.1,4.4,4.4,1.4],...ring(8,2.55,(x,y)=>['sph','*#ffd98a',x,2.7+y,-2.05,.2,.2,.2]),['box',IR,-2.2,.5,-1.6,.5,1,.5],['box',IR,2.2,.5,-1.6,.5,1,.5]],
};
MODP.hangar=()=>[...shell('*#ffb04a'),['box','#dfe6f2',0,1.2,-1.2,4.2,2.4,2],['box','#3a4454',0,1,-.18,3,1.7,.06],['box','#ff8a5c',0,2.46,-1.2,4.4,.14,2.2],['cyl','*#ffd98a',0,.03,1.2,2.4,.05,2.4],['box','*#9fe8ff',-1.9,2.7,-1.2,.2,.3,.2],['box','*#9fe8ff',1.9,2.7,-1.2,.2,.3,.2]];
MODP.airlock=()=>[...shell('*#9fe8ff'),['cyl','#dfe6f2',0,1.3,-1.6,2.6,2.6,1,0,0,1.571],['cyl','#3a4454',0,1.3,-1.08,1.9,1.9,.06,0,0,1.571],['tor','*#9fe8ff',0,1.3,-1.04,1.1,1.1,1],['cyl','#ffb04a',1.6,.5,.8,.9,.16,.9],['tor','#ffb04a',1.6,.66,.8,.5,.5,.5,0,0,1.571],['box',IR,-1.7,.5,.9,.7,1,.7],['sph','*#ffffff',-1.7,1.2,.9,.5,.5,.5]];
MODP.cargo=()=>[...shell('*#ffd98a'),['cyl','#8a93a3',0,.12,0,3.6,.16,3.6],['cyl','*#ffd98a',0,.22,0,2.6,.04,2.6],['box','#c8603c',-1.3,.6,-.9,.9,.8,.9],['box','#3f8f6a',-1.3,.6,.2,.9,.8,.9],['box','#b8b4c8',-.3,.6,-1.2,.9,.8,.9],['box','#c8603c',-1.25,1.35,-.35,.8,.7,.8,.4],['cyl',IR,1.5,1.4,1.2,.14,2.8,.14],['box',IR,.8,2.7,1.2,1.6,.12,.12],['box','*#ffb04a',.1,2.3,1.2,.3,.5,.3]];
MODP.pond=()=>[...shell('*#6fd8ff'),['cyl','#3f8fb8',0,.1,0,3.8,.12,3.8],['cyl','*#8fe0ff',0,.17,0,3.4,.04,3.4],...ring(6,1.25,(x,z,i)=>['cone','#3f8f6a',x,.7+(i%2)*.2,z,.24,1.2+(i%2)*.4,.24]),['sph','*#9fe8ff',0,.45,0,.5,.5,.5],['box',IR,2.1,.4,-1,.6,.8,.6]];
// 바닷속 돔. 돔마다 유리 지붕을 씌운다
// 바닷속 돔: 놋쇠 테를 두른 받침에 산호와 조개가 붙어 자란다
const sshell=c=>[['cyl','#2f6a78',0,-.3,0,6.9,.3,7.1],['cyl','#d8b46a',0,-.1,0,6.25,.2,6.25],['cyl',c,0,-.02,0,5.7,.04,5.7],['cyl','#f4ead6',0,-.01,0,5.4,.05,5.4],...ring(5,3.3,(x,z,i)=>['cone',['#ff8a7a','#ffb04a','#c8a0ff','#ff9fd0','#7fe0c8'][i],x,.1,z,.5,.9+(i%2)*.4,.5,0,(i%2?.3:-.3)]),...ring(5,3.45,(x,z,i)=>['sph',i%2?'#ffe0ec':'#f4ead6',z,-.1,x,.6,.3,.5])];
const SMODP={
  core:()=>[...sshell(NEO),['cyl','*#8ff5e0',0,.03,0,1.7,.05,1.7],['tor','#f0b83c',0,.08,0,2.1,2.1,2,0,0,1.571],['box',IR,1.9,.5,-1.3,.8,1,.5],['box',NEO,1.9,1.04,-1.3,.66,.08,.4],['box',IR,-1.9,.5,-1.3,.8,1,.5],['box','*#ffd98a',-1.9,1.04,-1.3,.66,.08,.4]],
  tide:()=>[...sshell('*#6fd8ff'),['cyl',WH,0,1.2,0,.5,2.4,.5],...[0,1,2].map(i=>['box','#6fd8ff',0,2.5,0,3.6,.1,.5,i*2.094]),['sph','*#6fd8ff',0,2.5,0,.6,.6,.6],['box',IR,2,.4,0,.7,.8,.7]],
  kelp:()=>[...sshell('*#7fe0a8'),...RACKAT.flatMap(([x,z])=>[['cyl','#c9b98a',x,.2,z,1.3,.4,1.3],['cyl','#3a6a4a',x,.42,z,1.1,.04,1.1]])],
  hab:()=>[...sshell('*#ffd98a'),['box','#e0719a',-1.5,.45,-1.1,1.9,.3,.9],['box',WH,-2.2,.66,-1.1,.5,.16,.7],['box','#7a86b8',1.5,.45,-1.1,1.9,.3,.9],['box',WH,2.2,.66,-1.1,.5,.16,.7],['cyl',WD,0,.5,1.3,1.2,.1,1.2],['cyl',IR,0,.25,1.3,.16,.5,.16],['sph','*#ffd98a',0,3.5,0,.5,.5,.5]],
  lamp:()=>[...sshell('*#c8b8ff'),['cyl',WH,0,3,0,.5,6,.34],['sph','*#fff2b0',0,6.5,0,1.5,1.5,1.5],['tor',WH,0,6.5,0,2.1,2.1,.8,0,0,1.571],['cone','#c8b8ff',0,7.6,0,1.7,.8,1.7],...ring(4,1.5,(x,z)=>['sph','*#c8b8ff',x,.5,z,.3,.3,.3])],
  lab:()=>[...sshell('*#ff9fd0'),['box',WH,-1.6,.6,-1.2,1.6,1.2,.8],['box',NEO,-1.6,1.1,-.78,1.2,.5,.04],['cyl',WH,1.5,.5,-1,.9,1,.9],['sph','*#9fe8ff',1.5,1.3,-1,.7,.7,.7],['cyl',WD,0,.5,1.4,1.4,.1,1.4],['cyl',IR,0,.25,1.4,.16,.5,.16]],
};
MODP.gemlamp=()=>[...shell('*#ff9a5c'),['cyl',WH,0,1.2,0,.5,2.4,.7],...ring(5,.9,(x,z,i)=>['cone','*#ff9a5c',x,2.6+(i%2)*.3,z,.5,1.4+(i%2)*.5,.5]),['cone','*#ffd98a',0,3.2,0,.7,2.2,.7]];
SMODP.coral=()=>[...sshell('*#ff8a6a'),['cyl','#c8603c',0,.16,0,3.5,.3,3.5],...ring(6,1.3,(x,z,i)=>['cone',['#ff8a6a','#ff6a8a','#ffb04a'][i%3],x,.9+(i%2)*.3,z,.5,1.5+(i%2)*.6,.5]),['sph','#ff8a6a',0,.7,0,1,.8,1],['sph','*#ffd0c0',.3,1.2,.2,.3,.3,.3]];
MODP.mirror=()=>[...shell('*#ffe9a0'),['cyl',WH,0,1.6,0,.4,3.2,.4],['cyl','#dfe6f2',0,3.6,0,5.4,.12,5.4,0,.5],['cyl','*#fff6c8',0,3.68,0,4.6,.04,4.6,0,.5],['box',IR,2,.4,0,.7,.8,.7]];
SMODP.icewell=()=>[...sshell('*#bfe8ff'),['cyl','#9fd8f0',0,.2,0,3.4,.4,3.4],['cyl','*#dff6ff',0,.42,0,3,.04,3],...ring(5,1.1,(x,z,i)=>['cone','*#bfe8ff',x,1+(i%2)*.3,z,.5,1.6+(i%2)*.6,.5]),['sph','*#ffffff',0,.7,0,.4,.4,.4]];
// 달 기지
// 곳마다 받침이 다르다. 달: 달흙 벽돌로 쌓은 육각 돌받침과 모서리 등
const HEXP=[0,1,2,3,4,5].map(i=>[Math.sin(i*1.0472),Math.cos(i*1.0472)]);
const mshell=c=>[['hex','#8f8ca4',0,-.3,0,7,.3,7],['hex','#b9b6c8',0,-.1,0,6.4,.2,6.4],['hex',c,0,-.02,0,5.8,.04,5.8],['hex','#dcd9e6',0,-.01,0,5.5,.05,5.5],...HEXP.flatMap(([x,z])=>[['cyl','#6f6c84',x*3,.25,z*3,.28,.7,.28],['sph',c,x*3,.7,z*3,.26,.26,.26]])];
// 먼 곳의 바닥: 촘촘한 판에 자리마다 색을 입힌다
function landFloor(R,seg,paint){ const g=new T.PlaneGeometry(R*2,R*2,seg,seg).rotateX(-Math.PI/2), p=g.attributes.position, c=new Float32Array(p.count*3), k=new T.Color(); g.userData.own=1; for(let i=0;i<p.count;i++){ paint(k,p.getX(i),p.getZ(i)); c[i*3]=k.r; c[i*3+1]=k.g; c[i*3+2]=k.b; } g.setAttribute('color',new T.BufferAttribute(c,3)); const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true})); m.receiveShadow=true; return m; }
// 풀포기나 꽃, 잔돌을 한 번에 그린다. pts [x,z,크기]
const SPRIG={coral:()=>[['cone','#ffffff',0,.3,0,.14,.6,.14],['cone','#f0f0f0',.14,.34,0,.1,.5,.1,0,-.6],['cone','#e8e8e8',-.12,.3,.06,.1,.44,.1,0,.6],['cone','#f4f4f4',0,.28,-.14,.09,.4,.09,0,0,-.6],['sph','#ffffff',.26,.52,0,.1,.1,.1],['sph','#ffffff',-.22,.46,.1,.09,.09,.09]], tuft:()=>[['pyr','#ffffff',0,.25,0,.16,.5,.16],['pyr','#e4e4e4',.1,.2,.06,.13,.4,.13,0,.35],['pyr','#f2f2f2',-.09,.18,-.05,.13,.36,.13,0,-.35]], bloom:()=>[['cyl','#7fae6a',0,.15,0,.03,.3,.03],['sph','#ffffff',0,.34,0,.2,.12,.2],['sph','#ffe9a0',0,.38,0,.08,.08,.08]], peb:()=>[['rock','#ffffff',0,.2,0,1,.6,.9]], pit:()=>[['tor','#ffffff',0,.04,0,1,1,1.2,0,0,1.571],['tor','#e0e0e0',0,.02,0,1.16,1.16,.6,0,0,1.571],['cyl','#9a9a9a',0,.012,0,.92,.02,.92],['cyl','#808080',.1,.016,-.08,.6,.02,.6]], print:()=>[['box','#ffffff',0,.008,.04,.13,.016,.2],['box','#ffffff',0,.008,-.12,.11,.016,.09]], rut:()=>[['box','#ffffff',0,.008,0,.22,.016,.5]], star:()=>[...[0,1,2,3,4].map(i=>['cone','#ffffff',Math.sin(i*1.257)*.2,.04,Math.cos(i*1.257)*.2,.16,.42,.07,-i*1.257+3.1416,0,1.571]),['sph','#f0f0f0',0,.05,0,.22,.1,.22]], grass:()=>[...[0,1,2,3,4].map(i=>['box',i%2?'#ffffff':'#d8d8d8',Math.sin(i*1.9)*.12,.45+i%3*.1,Math.cos(i*2.3)*.12,.07,.9+i%3*.2,.02,i*1.3,(i-2)*.12])], shroom:()=>[['cyl','#e8f4ff',0,.15,0,.07,.3,.07],['dome','#ffffff',0,.26,0,.42,.3,.42],['cyl','#d8ecff',0,.26,0,.4,.02,.4],['cyl','#e8f4ff',.2,.08,.1,.04,.16,.04],['dome','#ffffff',.2,.14,.1,.2,.16,.2],['cyl','#e8f4ff',-.16,.06,-.12,.035,.12,.035],['dome','#ffffff',-.16,.1,-.12,.15,.12,.15]], fern:()=>[...[0,1,2,3,4,5].flatMap(i=>{ const a=i*1.047; return [['box','#ffffff',Math.sin(a)*.16,.16,Math.cos(a)*.16,.1,.02,.36,a,0,-.7],['box','#e0e0e0',Math.sin(a)*.38,.26,Math.cos(a)*.38,.08,.02,.3,a,0,.25]]; })], stal:()=>[['cone','#ffffff',0,.5,0,.5,1,.5],['cone','#e4e4e4',.28,.3,.12,.34,.6,.34],['rock','#d0d0d0',-.2,.12,-.1,.5,.26,.44]], birch:()=>[['cyl','#f4f1ea',0,1.6,0,.16,3.2,.16,0,.04],...[.5,1.1,1.8,2.4].map((y,i)=>['box','#3a3a40',.02,y,.075,.1,.05,.03,i]),...[0,1,2,3,4].flatMap(i=>{ const a=i*1.257+.3, y=2+i*.32; return [['box','#e0dcd2',Math.sin(a)*.42,y+.3,Math.cos(a)*.42,.05,1.1,.05,a,0,.85],['blob','#ffffff',Math.sin(a)*.8,y+.68,Math.cos(a)*.8,.42,.2,.36]]; }),['blob','#ffffff',0,3.3,0,.5,.26,.5],['blob','#ffffff',0,.06,0,.8,.2,.8]], sbush:()=>[['blob','#3f6a5a',0,.3,0,1,.7,.9],['blob','#4f7a66',.4,.26,.3,.7,.5,.7],['blob','#ffffff',0,.56,0,.86,.36,.76],['blob','#ffffff',.42,.44,.3,.56,.26,.56],['box','#6b4a34',-.5,.24,-.2,.04,.6,.04,0,.5],['rock','#d8452f',-.66,.5,-.2,.08,.08,.08],['rock','#d8452f',-.5,.42,-.32,.07,.07,.07]], dune:()=>[['sph','#ffffff',0,0,0,1,.16,.5],['sph','#f2f2f2',.22,0,.15,.7,.11,.36],['sph','#e6e6e6',-.3,0,-.1,.5,.08,.3]], bush:()=>[['cyl','#9a8a7a',0,.07,0,.08,.16,.08],['sph','#ffffff',0,.3,0,.7,.5,.7],['sph','#dcdcdc',.3,.24,.1,.5,.4,.5],['sph','#f0f0f0',-.26,.22,-.1,.46,.36,.46],['sph','#e6e6e6',.02,.2,.3,.4,.3,.4]]};
// 나무 여러 그루를 한 번에. pts [x,z,크기,y]
function groveI(pts){ const tg=cache.sp_trunk||(cache.sp_trunk=merge(TRUNK)), cg=cache.crown0||(cache.crown0=canopy(CROWN,34,...GREENS[0])), A=new T.InstancedMesh(tg,mats.solid,pts.length), B=new T.InstancedMesh(cg,mats.leaf,pts.length), m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), w=new T.Vector3();
  pts.forEach(([x,z,k,y],i)=>{ m.compose(v.set(x,y,z),q.setFromEuler(e.set(0,hash(i,17)*6.28,0)),w.set(k,k*(.9+hash(i,18)*.3),k)); A.setMatrixAt(i,m); B.setMatrixAt(i,m); }); for(const I of [A,B]){ I.castShadow=I.receiveShadow=true; I.frustumCulled=false; } A.userData.trees=pts; return [A,B]; }
function sprigs(kind,pts,cols,y,shade,mat='solid'){ const g=cache['sp_'+kind]||(cache['sp_'+kind]=merge(SPRIG[kind]())), I=new T.InstancedMesh(g,mats[mat],pts.length), m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), w=new T.Vector3();
  pts.forEach(([x,z,k,py,ry,sy],i)=>{ m.compose(v.set(x,py===undefined?y:py,z),q.setFromEuler(e.set(0,ry===undefined?hash(i,7)*6.28:ry,0)),ry===undefined?w.set(k,k*(.7+hash(i,8)*.7),k):w.set(k,sy||1,k)); I.setMatrixAt(i,m); I.setColorAt(i,col.set(cols[Math.floor(hash(i,9)*cols.length)])); }); I.receiveShadow=true; I.castShadow=!!shade; I.frustumCulled=false; return I; }
let trailP=null, glassM=null, glassR=null, lineM=null, lineR=null, fpI=null, fpN=0, fpD=0; const FPM=new T.Matrix4(), FPQ=new T.Quaternion(), FPV=new T.Vector3(), FPS=new T.Vector3(1,1,1);
function glassInit(){ if(!glassMat){ glassMat=new T.MeshLambertMaterial({color:'#cfefff',transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide}); glassM=new T.MeshLambertMaterial({color:'#bfe8ff',transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}); glassR=new T.MeshLambertMaterial({color:'#fff4e8',transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}); lineM=new T.LineBasicMaterial({color:'#eaf6ff',transparent:true,opacity:.6}); lineR=new T.LineBasicMaterial({color:'#fff6ea',transparent:true,opacity:.85}); cache.fedge=new T.EdgesGeometry(base.fdome,1); } }
const MMODP={
  core:()=>[...mshell(NEO),['cyl','*#8ff5e0',0,.03,0,1.7,.05,1.7],['tor','#c8b8ff',0,.08,0,2.1,2.1,2,0,0,1.571],['box',IR,1.9,.5,-1.3,.8,1,.5],['box',NEO,1.9,1.04,-1.3,.66,.08,.4]],
  panel:()=>[...mshell('*#6fa8ff'),['cyl',WH,0,1.1,0,.34,2.2,.34],...[-1,1].flatMap(e=>[['box','#2f5fae',e*2.3,2.3,0,4,.1,3,0,e*.35],['box','#6fa8ff',e*2.3,2.36,0,3.8,.02,.1,0,e*.35]]),['sph','*#6fa8ff',0,2.4,0,.4,.4,.4]],
  airdome:()=>[...mshell('*#7fe0a8'),['cyl','#3f8fb8',0,.16,0,3.6,.3,3.6],['cyl','*#8fe0ff',0,.33,0,3.2,.04,3.2],...ring(6,1.2,(x,z,i)=>['cone','#3f8f6a',x,.9+(i%2)*.2,z,.26,1.4+(i%2)*.5,.26])],
  spring:()=>[...mshell('*#ffb04a'),['cyl',IR,0,.3,0,3.6,.16,3.6],['cyl','#ff8a5c',0,.42,0,3.2,.1,3.2],['cyl','*#ffd98a',0,.48,0,1.2,.04,1.2],...ring(6,1.75,(x,z)=>['cyl',WH,x,.2,z,.14,.4,.14])],
  beacon:()=>[...mshell('*#9fe8ff'),['cyl',WH,0,3.5,0,.5,7,.3],['box',IR,0,5,0,1.8,.1,.1],['box',IR,0,6,0,.1,.1,1.4],['sph','*#9fe8ff',0,7.3,0,.8,.8,.8],['cone','#dfe6f2',1.2,5.6,0,1.4,.6,1.4,0,-1.2]],
  kiln:()=>[...mshell('*#ff9a6a'),['cyl','#8a8698',0,1,0,2.4,2,2.4],['sph','#8a8698',0,2,0,2.4,1.6,2.4],['box','*#ffb04a',0,.8,1.15,1,.9,.3],['cyl',IR,.7,3,-.3,.4,1.4,.4],['box',IR,-2,.4,0,.7,.8,.7]],
  lab:()=>[...mshell('*#ff9fd0'),['box',WH,-1.6,.6,-1.2,1.6,1.2,.8],['box',NEO,-1.6,1.1,-.78,1.2,.5,.04],['cyl',WH,1.5,.5,-1,.9,1,.9],['sph','*#ffe9a0',1.5,1.3,-1,.7,.7,.7],['cyl',WD,0,.5,1.4,1.4,.1,1.4],['cyl',IR,0,.25,1.4,.16,.5,.16]],
  garden:()=>[...mshell('*#7fe0a8'),['cyl','#6fb35a',0,.16,0,3.7,.3,3.7],...[[-1.1,-.7,1],[1,.2,1.25],[-.2,1.2,.85],[.9,-1.3,.8]].flatMap(([x,z,s])=>[['cyl','#8a5a3a',x,.3+s*.5,z,.22*s,s,.28*s],['sph','#4f9e4a',x,.5+s*1.25,z,1.3*s,1.2*s,1.3*s],['sph','#6fbf5a',x+.3*s,.6+s*1.6,z-.2*s,.8*s,.8*s,.8*s]]),...ring(5,1.5,(x,z,i)=>['sph',['#ffd98a','#ff9fd0','#ffffff'][i%3],x*.9,.38,z*.9,.16,.16,.16])],
  lake:()=>[...mshell('*#8fd0ff'),['cyl','#6fb35a',0,.16,0,3.7,.3,3.7],['cyl','*#6fc8f0',0,.33,0,2.9,.04,2.9],['cyl','#bfeaff',.3,.36,-.2,1.6,.02,1.6],['rock','#a7a4b8',-1.5,.4,.6,.7,.5,.6],['rock','#a7a4b8',1.3,.38,1,.5,.4,.5],...[[1.5,-1],[-1.2,-1.3]].flatMap(([x,z])=>[['cyl','#8a5a3a',x,.7,z,.14,.8,.18],['sph','#4f9e4a',x,1.4,z,.9,.8,.9]]),['cyl','#7fcf6a',-.6,.37,.9,.5,.02,.5],['sph','#ff9fd0',-.6,.44,.9,.14,.14,.14]],
}, MGLASS={core:1,airdome:1,spring:1,lab:1,garden:1,lake:1};
MMODP.brick=()=>[...mshell('*#ff9a6a'),['box','#b8583a',0,1,0,2.8,2,2.4],['box','#8a3a24',0,2.3,0,3.2,.7,2.8,0,0,0],['box','*#ffd98a',0,1.1,1.21,.7,.8,.06],['box','#6a2a18',-.9,.8,1.21,.6,1.5,.06],['cyl','#8a3a24',.9,3,-.5,.4,1,.4]];
// 화성 기지: 붉은 흙벽돌 둘레에 모래가 쌓인 둥근 흰 받침
const rshell=c=>[['cyl','#8a3a24',0,-.3,0,6.9,.3,7.1],['cyl','#f4f1ea',0,-.1,0,6.2,.2,6.2],['cyl',c,0,-.02,0,5.7,.04,5.7],['cyl','#efe6da',0,-.01,0,5.4,.05,5.4],['sph','#d8744a',2.7,-.2,1.6,2.6,.7,1.8],['sph','#c8683c',-2.4,-.2,-2,2.2,.6,2],['sph','#d8744a',-.6,-.2,3,2,.5,1.4],...ring(4,3.05,(x,z)=>['box','#d8452f',x,.12,z,.5,.3,.5,.785])];
const RMODP={
  core:()=>[...rshell(NEO),['cyl','*#ffb48a',0,.03,0,1.7,.05,1.7],['tor','#c8b8ff',0,.08,0,2.1,2.1,2,0,0,1.571],['box',IR,1.9,.5,-1.3,.8,1,.5],['box',NEO,1.9,1.04,-1.3,.66,.08,.4]],
  wind:()=>[...rshell('*#ffd98a'),['cyl',WH,0,2.4,0,.3,4.8,.44],['sph',IR,0,4.8,.1,.5,.5,.5],...[0,2.094,4.189].map(a=>['box','#f4f1ea',Math.sin(a)*1.5,4.8+Math.cos(a)*1.5,.36,.34,3,.06,0,-a]),['box',IR,1.6,.4,-1,.8,.8,.6]],
  moss:()=>[...rshell('*#7fe0a8'),['cyl','#a8502c',0,.16,0,3.6,.3,3.6],['cyl','#5fae5a',0,.33,0,3.2,.06,3.2],...ring(7,1.2,(x,z,i)=>['sph',i%2?'#7fcf6a':'#4f9e4a',x,.45,z,.8,.36,.8])],
  garage:()=>[...rshell('*#ffb04a'),['box','#dfe6f2',0,1.1,-.9,3.6,2.2,1.6],['box','#3a4454',0,.9,-.08,2.6,1.6,.06],['box','#ff8a5c',0,2.26,-.9,3.8,.14,1.8],['cyl',IR,-.8,.3,1,.6,.3,.6,0,1.571],['cyl',IR,.8,.3,1,.6,.3,.6,0,1.571],['box',WH,0,.55,1,2,.3,1]],
  tower:()=>[...rshell('*#ffb48a'),['cyl',WH,0,3.5,0,.5,7,.3],['box',IR,0,5,0,1.8,.1,.1],['box',IR,0,6,0,.1,.1,1.4],['sph','*#ffb04a',0,7.3,0,.9,.9,.9],['cone','#dfe6f2',1.2,5.6,0,1.4,.6,1.4,0,-1.2]],
  orchard:()=>[...rshell('*#ffb48a'),['cyl','#b8583a',0,.16,0,3.7,.3,3.7],['cyl','#6fb35a',0,.33,0,3.1,.04,3.1],...[[-1.1,-.7,1],[1,.2,1.2],[-.2,1.2,.85],[.9,-1.3,.8]].flatMap(([x,z,s])=>[['cyl','#8a5a3a',x,.3+s*.5,z,.22*s,s,.28*s],['sph','#4f9e4a',x,.5+s*1.25,z,1.3*s,1.2*s,1.3*s],['sph','#ff6a4a',x+.45*s,.5+s*1.3,z+.3*s,.22,.22,.22],['sph','#ffb04a',x-.4*s,.5+s*1.1,z+.4*s,.22,.22,.22]])],
  lab:()=>[...rshell('*#ff9fd0'),['box',WH,-1.6,.6,-1.2,1.6,1.2,.8],['box',NEO,-1.6,1.1,-.78,1.2,.5,.04],['cyl',WH,1.5,.5,-1,.9,1,.9],['sph','*#ff9a5c',1.5,1.3,-1,.7,.7,.7],['cyl',WD,0,.5,1.4,1.4,.1,1.4],['cyl',IR,0,.25,1.4,.16,.5,.16]],
  hut:()=>[...rshell('*#ffd98a'),['cyl','#b8583a',0,.8,0,3,1.6,3.2],['cone','#c8a05a',0,2.5,0,4.2,2.2,4.2],['cone','#b08a48',0,3.1,0,2.6,1.5,2.6],['box','#5a2a18',0,.7,1.5,.9,1.4,.2],['box','*#ffd98a',0,.75,1.56,.6,1.1,.1],['box','*#ffb04a',1.2,1,1,.5,.5,.5,0,.7],['cyl','#6a3a24',-1.7,.3,1.4,.7,.6,.7],['sph','*#ffb04a',-1.7,.75,1.4,.4,.5,.4],['cyl',WD,1.9,.4,1.5,.16,.8,.16],['box',WD,1.9,.85,1.5,.9,.1,.1]],
}, RGLASS={core:1,moss:1,orchard:1,lab:1,hut:1};
// 정원과 호수가 늘수록 달에는 큰 온실 돔이 서고, 화성에는 기지 둘레가 풀밭으로 번진다. 달 북쪽 벼랑에는 기지가 커지는 만큼 층층이 달 도시가 선다
let moonG=null, moonGn=-1, BIO=null;
const bioAt=()=>{ if(BIO) return BIO; BIO=[]; for(const r of [50,62,74,86,98]) for(let j=0;j<14&&BIO.length<6;j++){ const a=j/14*6.283+r*.37,x=Math.cos(a)*r,z=Math.sin(a)*r; if(z<-60||Math.abs(x)<46&&Math.abs(z)<40) continue; if(Farm.MOONNODE.some(n=>Math.hypot(n.x-x,n.z-z)<15)||BIO.some(([p,q])=>Math.hypot(p-x,q-z)<26)) continue; BIO.push([x,z]); } return BIO; };
function moonGrow(){ const n=Farm.landGreen(G,wasUp), red=wasUp==='mars', nm=Object.keys(PS().m).length, key=n*100+nm; if(!seaG||key===moonGn) return; moonGn=key; if(moonG){ seaG.remove(moonG); moonG.traverse(a=>{ if(a.isInstancedMesh) a.dispose(); if(a.geometry&&a.geometry.userData.own) a.geometry.dispose(); }); } moonG=new T.Group(); seaG.add(moonG); glassInit();
  if(!red){ const X=ORB.x,Y=ORB.y-.25,Z=ORB.z, lake=Farm.mods(G,'lake','moon'), H=[9,20,33], put=(o,x,y,z)=>{ o.position.set(X+x,Y+y,Z+z); moonG.add(o); return o; };
    // 층진 벼랑과 그 위의 도시
    const SEG=7, segF=(t,q)=>hash(t*7+q,241)*7;
    put(model('mcliff2',()=>[...H.flatMap((h,t)=>[...Array(SEG)].flatMap((_,q)=>{ const W=(300-t*70)/SEG, x=(q-(SEG-1)/2)*W, f=segF(t,q), zf=-135-t*26+f, h0=t?H[t-1]:0, c=['#a9a6bc','#b9b6c8','#9f9cb4'][(q+t)%3], o=[['box',c,x,h/2,zf-30,W+.1,h,60],['box','#e4e2ee',x,h+.12,zf-.5,W+.1,.34,1.2],['box','#8f8ca4',x-W/2,h/2,zf+.3,1.6,h,1.4]];
        for(let r=0;r<(t?2:1);r++) for(let v=0;v<3;v++) if(hash(q*9+v+r*3,242+t)>.35) o.push(['box',['*#9fe8ff','*#ffd98a','*#8ff5e0'][(q+v+t)%3],x+(v-1)*W*.27,h0+(h-h0)*(.38+r*.32),zf+.06,W*.14,(h-h0)*.13,.1]); return o; })),...ring(16,1,(x,z,i)=>['rock','#9a97b0',(i<8?-1:1)*(150-(i%8)*9+hash(i,181)*10),5+(i%8)*2,-150-(i%8)*10,34,16+(i%8)*5,30,hash(i,182)*3])]),0,0,0);
    // 유리 정원: 벼랑 단마다 숲이 든 큰 유리 돔, 거기서 벼랑을 타고 떨어지는 물, 건물을 잇는 유리 다리
    const HALL=[[-62,0],[44,1],[112,0],[-8,2]].slice(0,Math.min(LITE?2:4,Math.ceil(nm/4))), zT=t=>-148-t*26, frontZ=(x,t)=>-135-t*26+segF(t,Math.max(0,Math.min(SEG-1,Math.round(x/((300-t*70)/SEG)+(SEG-1)/2))));
    const B=[], tp=[], hg=[], hf=[]; HALL.forEach(([x,t],i)=>{ const y=H[t], z=zT(t), R=11, h0=t?H[t-1]:0, zf=frontZ(x+R*.5,t);
      B.push(['cyl','#8f8ca4',x,y+.15,z,R*2+1.4,.5,R*2+1.4],['cyl','#6fb35a',x,y+.42,z,R*2-.4,.1,R*2-.4],['cyl','#82c46a',x+2,y+.44,z-2,R,.1,R*.8],['tor','#e4e2ee',x,y+.5,z,R*2,R*2,3,0,0,1.571],['cyl','*#6fc8f0',x+R*.45,y+.47,z+R*.35,7,.08,5],['box','*#6fc8f0',x+R*.5,y+.46,(z+R*.5+zf)/2,2.2,.08,Math.abs(zf-z-R*.5)+1],
        ['box','*#8fe0ff',x+R*.5,(y+h0)/2,zf+.5,2.4,y-h0,.3],['box','*#dff6ff',x+R*.5-.5,(y+h0)/2,zf+.62,.5,y-h0,.12],['cyl','#8f8ca4',x+R*.5,h0+.12,zf+4.5,12,.4,9],['cyl','*#6fc8f0',x+R*.5,h0+.36,zf+4.5,10.4,.1,7.6],['sph','#ffffff',x+R*.5,h0+.5,zf+1.3,3,1,1.6],['cyl','#5fae5a',x+R*.5+4,h0+.4,zf+6.6,3,.1,2]);
      const d=put(new T.Mesh(base.fdome,glassM),x,y+.4,z); d.scale.set(R*2,R*1.5,R*2); d.renderOrder=3; const l=put(new T.LineSegments(cache.fedge,lineM),x,y+.4,z); l.scale.copy(d.scale);
      if(!LITE){ const e=put(new T.Mesh(base.fdome,glassM),x+R*.5,h0+.3,zf+4.5); e.scale.set(12.4,7,9.4); e.renderOrder=3; }
      for(let j=0;j<7;j++){ const a=j*.9+i, r=2.5+hash(j,243+i)*6.5, tx=Math.cos(a)*r, tz=Math.sin(a)*r; if(Math.hypot((tx-R*.45)/4,(tz-R*.35)/3)<1) continue; tp.push([X+x+tx,Z+z+tz,1.1+hash(j,244+i)*.8,Y+y+.45]); }
      for(let j=0;j<90;j++){ const a=hash(j,245+i)*6.283, r=Math.sqrt(hash(j,246+i))*(R-1.2); (j%5?hg:hf).push([X+x+Math.cos(a)*r,Z+z+Math.sin(a)*r,j%5?.6+hash(j,247)*.6:.9+hash(j,248)*.5,Y+y+.47]); } });
    for(let j=0;j<Math.min(LITE?2:4,Math.floor(nm/3));j++){ const t=j%2, x=[-118,74,-24,140][j]*(1-t*.2), y=H[t]+7+j%3, z=zT(t)+3, Lb=34+j*5; B.push(...[-1,1].flatMap(e=>[['cyl','#c9c6d6',x+e*Lb/2,H[t]+(y-H[t])/2,z,1.6,y-H[t]+2.4,1.6],['sph','*#9fe8ff',x+e*Lb/2,y+2,z,1.2,1.2,1.2]]),['box','#e4e2ee',x,y-1.1,z,Lb,.24,2.2],...[...Array(7)].map((_,q)=>['tor',q%2?'*#9fe8ff':'#e4e2ee',x+(q-3)*Lb/7,y,z,3.2,3.2,1.4,1.571]));
      const g=put(new T.Mesh(base.cyl,glassM),x,y,z); g.rotation.z=1.571; g.scale.set(3,Lb,3); g.renderOrder=3; }
    if(tp.length){ moonG.add(...groveI(tp)); moonG.add(sprigs('tuft',hg,['#8fd468','#74c052','#a8e07a','#6fbf5a'],0)); moonG.add(sprigs('bloom',hf,['#ffd98a','#ff9fd0','#ffffff','#c8b8ff'],0)); }
    for(let j=0;j<Math.min(30,nm*2);j++){ const t=j%3, x=(hash(j,183)-.5)*(250-t*70), z=-150-t*26+hash(j,184)*10, y=H[t], k=j%4; if(HALL.some(([hx,ht])=>ht===t&&Math.abs(hx-x)<16)) continue; const c=['*#9fe8ff','*#ffd98a','*#8ff5e0','*#ffb48a'][j%4], w=5+hash(j,185)*5;
      if(k===0) B.push(['dome','#dcd9e6',x,y,z,w*1.6,w*1.3,w*1.6],['cyl',c,x,y+.5,z,w*1.62,.5,w*1.62]);
      else if(k===1) B.push(['cyl','#c9c6d6',x,y+w,z,w*.5,w*2,w*.5],['cyl',c,x,y+w*1.3,z,w*.52,.4,w*.52],['cyl',c,x,y+w*.7,z,w*.52,.4,w*.52],['sph',c,x,y+w*2.15,z,w*.3,w*.3,w*.3]);
      else if(k===2) B.push(['box','#b9b6c8',x,y+w*.5,z,w*1.4,w,w],['box',c,x,y+w*.55,z+w*.51,w*1.1,w*.16,.1],['box',c,x,y+w*.25,z+w*.51,w*1.1,w*.12,.1],['hex','#dcd9e6',x,y+w+.3,z,w*.9,.6,w*.9]);
      else B.push(['hex','#c9c6d6',x,y+w*.35,z,w*1.5,w*.7,w*1.5],['fdome','#8fd0e8',x,y+w*.7,z,w*1.3,w*1.2,w*1.3],['hex',c,x,y+w*.7,z,w*1.52,.3,w*1.52]); }
    if(B.length){ cache.mcityB=null; put(model('mcityB',B),0,0,0); }
    // 큰 온실 돔: 달의 풀과 나무는 유리 안에서만 자란다
    const gp=[], fp=[]; bioAt().slice(0,Math.min(6,n)).forEach(([x,z],i)=>{ const Rb=10, pond=i%2===1||i===0&&lake;
      { const bo=put(model('bio'+(pond?1:0),()=>[['cyl','#8f8ca4',0,.05,0,Rb*2+1.6,.5,Rb*2+1.6],['cyl','#6fb35a',0,.3,0,Rb*2-.4,.1,Rb*2-.4],['cyl','#82c46a',2,.31,-3,Rb*.9,.1,Rb*.7],['tor','#dcd9e6',0,.4,0,Rb*2,Rb*2,3,0,0,1.571],...(pond?[['cyl','#5a9e58',-2.5,.33,2,8.4,.08,6.4],['cyl','*#6fc8f0',-2.5,.36,2,7.6,.06,5.6],['cyl','#bfeaff',-2,.38,1.6,4,.05,2.6],['rock','#a7a4b8',-5.4,.6,3.6,1.2,.8,1],['rock','#a7a4b8',.8,.55,3.8,.9,.6,.8]]:[['rock','#a7a4b8',3,.6,3,1.4,.9,1.2],['box','#c9a06a',-3,.7,2.6,2,.12,.6],['box','#8a5a3a',-3.8,.5,2.6,.14,.4,.5],['box','#8a5a3a',-2.2,.5,2.6,.14,.4,.5]]),['box','#dcd9e6',0,1.6,Rb-.1,2.4,3.2,.5],['box','*#9fe8ff',0,1.5,Rb+.16,1.6,2.6,.06]]),x,0,z); bo.rotation.y=Math.atan2(-x,-z); bo.userData.ring=Rb; }
      const d=put(new T.Mesh(base.fdome,glassM),x,.3,z); d.scale.set(Rb*2,Rb*1.7,Rb*2); d.renderOrder=3; const l=put(new T.LineSegments(cache.fedge,lineM),x,.3,z); l.scale.copy(d.scale);
      for(let j=0;j<6;j++){ const a=j*1.05+i,r=3.6+hash(j,186+i)*4.6,tx=Math.cos(a)*r,tz=Math.sin(a)*r; if(pond&&Math.hypot(tx+2.5,tz-2)<4.6) continue; const o=put(treeModel(j+i),x+tx,.3,z+tz); o.scale.setScalar(1.25+hash(j,187+i)*.7); o.rotation.y=hash(j,188)*6.28; }
      for(let j=0;j<130;j++){ const a=hash(j,189+i)*6.283,r=Math.sqrt(hash(j,190+i))*(Rb-1.2),tx=Math.cos(a)*r,tz=Math.sin(a)*r; if(pond&&Math.hypot((tx+2.5)/4,(tz-2)/3)<1) continue; (j%6?gp:fp).push([X+x+tx,Z+z+tz,j%6?.5+hash(j,191)*.6:.8+hash(j,192)*.5]); } });
    if(gp.length){ moonG.add(sprigs('tuft',gp,['#8fd468','#74c052','#a8e07a','#6fbf5a'],Y+.34)); moonG.add(sprigs('bloom',fp,['#ffd98a','#ff9fd0','#ffffff','#c8b8ff','#ff8a6a'],Y+.34)); }
    return; }
  { const B=[], X=ORB.x, Y=ORB.y-.25, Z=ORB.z, TH=[10,22,36], AD=['#e8c8a0','#d8a878','#f0d8b8','#c89868'];
    if(nm>1){ for(let q=0;q<13;q++){ const x=(q-6)*19; B.push(['box',AD[q%2],x,TH[1]+2.2,-198,19.2,4.4,1.6],['box','#b8583a',x,TH[1]+4.5,-198,19.4,.3,1.9],...(q%2?[]:[['box',AD[2],x,TH[1]+5.2,-198,2.4,1.2,2]])); if(q%3===0) B.push(['cyl',AD[1],x,TH[1]+4,-198,5,8,5],['cone','#b8583a',x,TH[1]+9,-198,6,2.4,6],['box','*#ffd98a',x,TH[1]+5.6,-195.4,.9,1.4,.1]); }
      B.push(['box','#8a4a2c',0,TH[1]+2,-197.1,4.4,4,.3],['cyl','#8a4a2c',0,TH[1]+4,-197.1,4.4,.3,4.4,0,0,1.571]); }
    for(let j=0;j<Math.min(LITE?14:26,nm*2);j++){ const t=j%3===2?2:1, x=(hash(j,281)-.5)*(t>1?150:230), z=(t>1?-232:-203)-hash(j,282)*16, y=TH[t], w=5+hash(j,283)*5, k=j%4, c=['*#ffd98a','*#9fe8ff','*#ffb48a'][j%3];
      if(k===0) B.push(['box',AD[j%4],x,y+w*.5,z,w*1.3,w,w],['box',AD[(j+1)%4],x+w*.2,y+w*1.25,z,w*.8,w*.5,w*.8],['box',c,x,y+w*.5,z+w*.51,w*.5,w*.24,.1],['box',c,x+w*.2,y+w*1.25,z+w*.41,w*.3,w*.18,.1]);
      else if(k===1) B.push(['cyl',AD[j%4],x,y+w*.4,z,w*1.4,w*.8,w*1.4],['dome','#f4ead6',x,y+w*.8,z,w*1.4,w*1.1,w*1.4],['cyl',c,x,y+w*.8,z,w*1.43,.3,w*1.43]);
      else if(k===2) B.push(['box',AD[j%4],x,y+w*.35,z,w*1.6,w*.7,w*1.1],['fdome','#8fd0e8',x,y+w*.7,z,w*1.3,w*.9,w*1],['box',c,x,y+w*.3,z+w*.56,w*1.1,w*.14,.1]);
      else B.push(['tap',AD[j%4],x,y+w*.9,z,w*.7,w*1.8,w*.7],['cone','#b8583a',x,y+w*2.1,z,w*.9,w*.7,w*.9],['box',c,x,y+w*1.3,z+w*.3,w*.16,w*.3,.1]); }
    if(nm>5) B.push(['tap','#e8c8a0',20,TH[2]+17,-244,7,34,7],['cyl','#d8a878',20,TH[2]+34.4,-244,8,1,8],['cyl','#f4ead6',20,TH[2]+37,-244,4.4,4.4,4.4],['sph','*#8fd8ff',20,TH[2]+41,-244,5,5,5],['tor','*#9fe8ff',20,TH[2]+41,-244,8,8,3,0,0,1.571],['cone','#b8583a',20,TH[2]+45,-244,3,5,3],...[10,20,28].map(h=>['box','*#ffd98a',20,TH[2]+h,-240.9,1,1.8,.1]));
    if(B.length){ cache.rcityB=null; const o=model('rcityB',B); o.position.set(X,Y,Z); moonG.add(o); } }
  if(!n) return;
  const Rg=18+7*n, g=new T.PlaneGeometry(Rg*2,Rg*2,60,60).rotateX(-Math.PI/2), p=g.attributes.position, c=new Float32Array(p.count*4), a=new T.Color(), b=new T.Color(); g.userData.own=1;
  for(let i=0;i<p.count;i++){ const x=p.getX(i),z=p.getZ(i),e=Math.hypot(x,z)/Rg+(World.fbm(x*.09+2,z*.09)-.5)*.5; a.set('#8fce6a').lerp(b.set('#5fa84a'),World.fbm(x*.2,z*.2)).lerp(b.set('#b8a05a'),ss(.6,.95,e)); c[i*4]=a.r; c[i*4+1]=a.g; c[i*4+2]=a.b; c[i*4+3]=(1-ss(.6,.98,e))*(.5+.5*ss(.32,.52,World.fbm(x*.3+9,z*.3+4))+.3*(1-ss(.2,.6,e))); } g.setAttribute('color',new T.BufferAttribute(c,4));
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false})); m.receiveShadow=true; m.renderOrder=1; m.position.set(ORB.x,ORB.y-.21,ORB.z); moonG.add(m);
  const ok=(x,z,r)=>!(Math.abs(x)<34&&Math.abs(z)<27)&&!Farm.LANDS[wasUp].N.some(q=>Math.hypot(q.x-x,q.z-z)<r), gp=[], fp=[];
  for(let i=0;i<Math.min(LITE?700:1400,n*220);i++){ const t=hash(i,84)*6.283,r=Math.sqrt(hash(i,85))*Rg*.86,x=Math.cos(t)*r,z=Math.sin(t)*r; if(!ok(x,z,2.5)) continue; (i%7?gp:fp).push([ORB.x+x,ORB.z+z,i%7?.5+hash(i,86)*.6:.8+hash(i,87)*.5]); }
  { const bp=[]; for(let i=0;i<Math.min(LITE?60:140,n*24);i++){ const t=hash(i,284)*6.283,r=(.35+hash(i,285)*.95)*Rg,x=Math.cos(t)*r,z=Math.sin(t)*r; if(ok(x,z,3)) bp.push([ORB.x+x,ORB.z+z,(r>Rg*.9?.7:1)*(.8+hash(i,286)*1.1)]); } if(bp.length) moonG.add(sprigs('bush',bp,['#5f9e4a','#7ab85a','#8a9a4a','#4f8a4a','#a8b060'],ORB.y-.22,1)); }
  if(gp.length){ moonG.add(sprigs('tuft',gp,['#8fd468','#74c052','#a8e07a','#c4dc78'],ORB.y-.2)); moonG.add(sprigs('bloom',fp,['#ffd98a','#ff9fd0','#ffffff','#ff8a6a'],ORB.y-.2)); }
  for(let i=0;i<n*6;i++){ const t=hash(i,81)*6.283,r=15+hash(i,82)*(Rg*.8-15),x=Math.cos(t)*r,z=Math.sin(t)*r; if(!ok(x,z,5)) continue; const o=treeModel(i); o.scale.setScalar(1.3+hash(i,83)*.9); o.rotation.y=hash(i,88)*6.28; o.position.set(ORB.x+x,ORB.y-.25,ORB.z+z); moonG.add(o); } }

const GLASSY={core:1,farm:1,hab:1,pond:1};
// 받아 온 모델을 모듈에 덧붙인다: [모델, 너비, 높이, x, y, z, 앞뒤 기울기]
const DECO={scoop:['dish',5,5,0,2.5,0,-.95],dock:['capsule',3.6,4,0,4.6,0,0],core:['arm',4,4.4,-3.3,-.2,-3.3,0]}; let satO=null, cargoO=null;
let station=null, stKey='', rackO=[], portO=[], wasUp='', globe=null, glassMat=null;
function makeGlobe(){ const Rg=40000,g=new T.SphereGeometry(Rg,180,76,0,Math.PI*2,0,.24),P=g.attributes.position,C=new Float32Array(P.count*3),c=new T.Color(),d=new T.Color();
  for(let i=0;i<P.count;i++){ const x=P.getX(i),z=P.getZ(i),r=Math.hypot(x,z),f=World.fbm(x*.00035+5,z*.00035+9),land=ss(.55,.6,f)*ss(500,1300,r),sh=ss(.44,.56,f)*ss(400,1200,r),cl=ss(.5,.72,World.fbm(x*.0006+40,z*.00028+3))*ss(700,1500,r),dp=World.fbm(x*.0011+70,z*.0011+20);
    c.set('#2b78c4').lerp(d.set('#1a3f8e'),ss(.35,.7,dp)*.7).lerp(d.set('#1b4a92'),ss(1500,8000,r)*.6); c.lerp(d.set('#37b8c8'),sh*.75); c.lerp(d.set(f>.68?'#d2c190':'#5f9a58'),land); c.lerp(d.set('#ffffff'),cl*.9); c.lerp(d.set('#bfefff'),ss(5000,6900,r)*.85); C[i*3]=c.r; C[i*3+1]=c.g; C[i*3+2]=c.b; }
  g.setAttribute('color',new T.BufferAttribute(C,3)); const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false})); m.position.set(ORB.x,SEA-.6-Rg,ORB.z); return m; }
function buildStation(){ const S0=PS(), sea=wasUp==='sea', M=S0.m, key=wasUp+JSON.stringify(M)+Object.keys(S0.r).map(i=>i+S0.r[i].c).join(); if(key===stKey&&station) return; stKey=key; if(station) gone(station); station=new T.Group(); rackO=[]; portO=[];
  glassInit();
  const orb=wasUp==='orb', moon=wasUp==='moon', mars=wasUp==='mars'; satO=null; if(orb&&MD&&MD.sat){ satO=statObj('sat',7,7); satO.position.set(ORB.x+34,ORB.y+13,ORB.z-30); station.add(satO); }
  cargoO=null; if(orb&&Object.values(M).includes('cargo')){ const w=new T.Group(), b=MD&&MD.shuttle?statObj('shuttle',5,7):model('cship',[['cyl',WH,0,0,0,1.4,4,1.4,0,0,1.571],['cone','#d8452f',0,0,2.6,1.4,1.4,1.4,0,0,1.571]]); b.position.set(30,0,0); b.rotation.y=Math.PI; w.add(b); w.position.set(ORB.x,ORB.y+9,ORB.z); station.add(w); cargoO=w; }
  for(const c in M){ const k=M[c],[x,z]=orbAt(+c),o=model((sea?'sm_':moon?'mm_':mars?'rm_':'m_')+k,(sea?SMODP:moon?MMODP:mars?RMODP:MODP)[k]),dc=orb&&DECO[k]; o.position.set(x,ORB.y,z); station.add(o);
    if(dc&&MD&&MD[dc[0]]){ const q=statObj(dc[0],dc[1],dc[2]); q.position.set(x+dc[3],ORB.y+dc[4],z+dc[5]); q.rotation.x=dc[6]; station.add(q); }
    if(sea||(moon?MGLASS:mars?RGLASS:GLASSY)[k]){ const fac=moon||mars, d=new T.Mesh(fac?base.fdome:base.dome,mars?glassR:moon?glassM:glassMat); d.scale.set(5.9,fac?7.6:8.8,5.9); d.position.set(x,ORB.y,z); d.renderOrder=3; station.add(d); if(fac){ const l=new T.LineSegments(cache.fedge,mars?lineR:lineM); l.scale.copy(d.scale); l.position.copy(d.position); station.add(l); } }
    for(let j=0;j<(PM()[k].racks||0);j++){ const i=c*Farm.RACKS+j,r=S0.r[i]; if(!r) continue; const q=r.c==='kelp'?kelpObj():model('c'+r.c,cropParts(r.c)),f=model('flag',[['pyr','*#ffe08a',0,.16,0,.26,.32,.26],['pyr','*#ffc94a',0,-.12,0,.26,.24,.26,0,Math.PI]]); q.position.set(x+RACKAT[j][0],ORB.y+.6,z+RACKAT[j][1]); f.position.set(x+RACKAT[j][0],ORB.y+1.7,z+RACKAT[j][1]); f.scale.setScalar(.5); station.add(q,f); rackO.push({i,q,f}); }
    for(const [n,ry] of [[+c+1,1.571],[+c+Farm.OW,0]]){ if(!M[n]||ry&&n%Farm.OW===0) continue; const [a,b]=orbAt(n),t=sea?model('sway'+ry,[['box','#f4ead6',0,-.12,0,ry?1.8:1.7,.22,ry?1.7:1.8],...[-.75,.75].map(e=>['tor','#d8b46a',ry?e:0,1.3,ry?0:e,2.7,2.7,1.5,ry]),['tor','#9fe8ff',0,1.3,0,2.6,2.6,.6,ry]]):mars?model('rway'+ry,[['box','#efe6da',0,-.12,0,ry?1.9:1.6,.22,ry?1.6:1.9],...[-.62,0,.62].map((e,j)=>['tor',j===1?'#d8452f':WH,ry?e:0,1.1,ry?0:e,2.5,2.5,1.6,ry])]):moon?model('mway'+ry,[['box','#b9b6c8',0,-.12,0,ry?2:1.5,.2,ry?1.5:2],...[-.68,.68].map(e=>['box','*#9fe8ff',ry?0:e,0,ry?e:0,ry?2:.08,.04,ry?.08:2])]):model('tube'+ry,[['box','#e9eef2',0,-.12,0,ry?1.8:1.7,.22,ry?1.7:1.8],...[-.75,.75].map(e=>['tor',WH,ry?e:0,1.3,ry?0:e,2.7,2.7,1.3,ry])]); t.position.set((x+a)/2,ORB.y,(z+b)/2); station.add(t); } }
  for(const c of Farm.orbPorts(G,wasUp)){ const [x,z]=orbAt(c); for(const n of [c-1,c+1,c-Farm.OW,c+Farm.OW]){ if(!M[n]||Math.abs(n%Farm.OW-c%Farm.OW)>1) continue; const [a,b]=orbAt(n),px=a+Math.sign(x-a)*2.25,pz=b+Math.sign(z-b)*2.25,o=model('port',[['tor','*#ffd98a',0,.12,0,.95,.95,1.6,0,0,1.571],['box','*#ffd98a',0,.12,0,.5,.05,.12],['box','*#ffd98a',0,.12,0,.12,.05,.5]]); o.position.set(px,ORB.y,pz); station.add(o); portO.push({c,o}); } }
  scene.add(station); }
// ---- 바닷속 ----  모래 바닥, 산호와 다시마, 주울 것, 헤엄치는 물고기, 물방울
const kelpObj=()=>{ const g=new T.Group(); g.add(MD&&MD.kelpm?statObj('kelpm',1.1,2.3):model('ckelp',[['cone','#3f8f6a',0,.9,0,.3,1.8,.3],['cone','#2f7a58',.2,.6,.1,.24,1.2,.24],['cone','#4fa87a',-.2,.7,-.1,.24,1.4,.24]])); return g; };
let podO=null, shipOn=false, seaG=null, seaN=[], seaF=[], bub=null, fxD=null, seaEdge=false;
function buildSea(){ seaG=new T.Group(); seaN=[]; seaF=[]; const Y=ORB.y-.25, at=(o,x,z,y=0)=>{ o.position.set(ORB.x+x,Y+y,ORB.z+z); seaG.add(o); return o; }, own=g=>(g.userData.own=1,g);
  const d=new T.Color(), free=(x,z,r)=>!(Math.abs(x)<32+r&&Math.abs(z)<25+r)&&!Farm.SEANODE.some(n=>Math.hypot(n.x-x,n.z-z)<r+4);
  // 바닥: 물결 자국이 난 모래. 돔에서 멀어질수록 깊고 어두워진다
  at(landFloor(230,110,(k,x,z)=>{ const b=World.fbm(x*.05+3,z*.05+7), w=.5+.5*Math.sin(x*.9+z*.35+b*8); k.set('#e2cc94').lerp(d.set('#a9c0a0'),b).lerp(d.set('#f4e4b4'),w*w*.3).lerp(d.set('#1f5670'),ss(45,170,Math.hypot(x,z))*.9); }),0,0);
  if(!cache.seaTex){ const cv=document.createElement('canvas'), c=cv.getContext('2d'), N=256; cv.width=cv.height=N; c.fillStyle='#f0f0f0'; c.fillRect(0,0,N,N); c.lineCap='round';
    for(let i=0;i<30;i++){ const y0=i*N/30; for(const [dy,st,lw] of [[0,'rgba(150,150,140,'+(.3+hash(i,291)*.3)+')',2+hash(i,292)*2],[3,'rgba(255,255,255,.6)',1.2]]){ c.strokeStyle=st; c.lineWidth=lw; c.beginPath(); for(let x=-8;x<=N+8;x+=8){ const y=y0+dy+Math.sin(x/N*6.283*3+i*.9)*3.4+Math.sin(x/N*6.283*7+i)*1.2; x<0?c.moveTo(x,y):c.lineTo(x,y); } c.stroke(); } }
    for(let i=0;i<420;i++){ const v=130+Math.floor(hash(i,293)*125); c.fillStyle='rgba('+v+','+v+','+(v-10)+',.5)'; c.beginPath(); c.arc(hash(i,294)*N,hash(i,295)*N,.6+hash(i,296)*1.6,0,7); c.fill(); }
    const t=cache.seaTex=new T.CanvasTexture(cv); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(30,30); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; }
  seaG.children[0].material.map=cache.seaTex;
  // 바닥 채우기: 산호가 없는 모래밭에는 바다풀 밭과 불가사리, 조약돌
  { const gp=[], st=[], rk=[]; for(let i=0;i<(LITE?700:1500);i++){ const a=hash(i,297)*6.283,r=8+Math.pow(hash(i,298),1.1)*100,x=Math.cos(a)*r,z=Math.sin(a)*r,f=World.fbm(x*.06+9,z*.06); if(!free(x,z,0)) continue; if(i%14===0) st.push([ORB.x+x,ORB.z+z,.7+hash(i,299)*.9]); else if(i%9===0) rk.push([ORB.x+x,ORB.z+z,.4+hash(i,300)*1.3]); else if(f<.47&&World.fbm(x*.11+30,z*.11+8)>.36) gp.push([ORB.x+x,ORB.z+z,.8+hash(i,301)*1.5]); }
    seaG.add(sprigs('grass',gp,['#4fb88a','#3fa87a','#6fd0a0','#8fd8a0','#2f9a7a'],Y)); seaG.add(sprigs('star',st,['#ff8a5c','#ff6a8a','#ffb04a','#c88aff','#ff9fd0'],Y+.02,0,'glow')); seaG.add(sprigs('peb',rk,['#8a7f9a','#6f7a8e','#a99ab0','#5f6a7e'],Y,1)); }
  // 햇빛 무늬: 물결이 비친 빛 그물이 바닥 위를 흐른다
  { const cv=document.createElement('canvas'), N=128, cx=cv.getContext('2d'); cv.width=cv.height=N; const im=cx.createImageData(N,N), P=[...Array(14)].map((_,i)=>[hash(i,221)*N,hash(i,222)*N]);
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ let a=1e9,b=1e9; for(const [px,py] of P){ let dx=Math.abs(x-px),dy=Math.abs(y-py); dx=Math.min(dx,N-dx); dy=Math.min(dy,N-dy); const q=Math.hypot(dx,dy); if(q<a){ b=a; a=q; } else if(q<b) b=q; } const v=Math.pow(Math.max(0,1-(b-a)/9),2.2)*255, i=(y*N+x)*4; im.data[i]=im.data[i+1]=im.data[i+2]=v; im.data[i+3]=255; } cx.putImageData(im,0,0);
    for(let j=0;j<2;j++){ const t=new T.CanvasTexture(cv); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(j?7:10,j?7:10); const cg=own(new T.CircleGeometry(70,40).rotateX(-Math.PI/2)), ca=new Float32Array(cg.attributes.position.count*4).fill(1); for(let i=1;i<cg.attributes.position.count;i++) ca[i*4+3]=0; cg.setAttribute('color',new T.BufferAttribute(ca,4)); const m=new T.Mesh(cg,new T.MeshBasicMaterial({map:t,color:'#bfeaff',vertexColors:true,transparent:true,opacity:j?.16:.22,blending:T.AdditiveBlending,depthWrite:false})); m.renderOrder=2; at(m,0,0,.05+j*.02); seaF.push({o:m,caus:j?-1:1,tile:140/(j?7:10)}); } }
  // 산호밭과 조개, 다시마 숲
  { const cp=[], sp=[]; for(let i=0;i<(LITE?500:900);i++){ const a=hash(i,223)*6.283,r=12+Math.pow(hash(i,224),1.3)*95,x=Math.cos(a)*r,z=Math.sin(a)*r; if(!free(x,z,0)||World.fbm(x*.06+9,z*.06)<.36) continue; (i%4?cp:sp).push([ORB.x+x,ORB.z+z,i%4?1.2+hash(i,225)*2:.3+hash(i,226)*.4]); }
    seaG.add(sprigs('coral',cp,['#ff8a7a','#ffb04a','#c8a0ff','#ff9fd0','#7fe0c8','#ffe08a'],Y,0,'glow')); seaG.add(sprigs('peb',sp,['#f4ead6','#ffe0ec','#d8c8b0'],Y)); }
  // 산호 언덕: 돔 가까이에 알록달록한 산호가 무더기로 자란다
  { const CC=['#ff8a7a','#ffb04a','#c8a0ff','#ff9fd0','#7fe0c8','#ffe08a','#ff6a8a','#8fb8ff']; let k=0; for(let i=0;i<22&&k<(LITE?7:11);i++){ const a=i*2.4+.7, r=40+(i%4)*9, x=Math.cos(a)*r, z=Math.sin(a)*r*.9; if(!free(x,z,5)) continue; k++;
      const o=at(model('reef'+(i%3),()=>[['sph','#8a7f9a',0,.3,0,7,2.2,5.6],['sph','#9a8fb0',1.6,.5,.8,4,2,3.4],['sph','#7a6f8e',-2,.3,-1,3.6,1.6,3],...[...Array(16)].flatMap((_,j)=>{ const t=j*2.4+i, q=.6+hash(j,241+i)*2.4, cx=Math.cos(t)*q, cz=Math.sin(t)*q*.8, y=1.5-q*.32, c=CC[(j+i)%8], m=j%4;
        return m===0?[['cone',c,cx,y+.7,cz,.3,1.4,.3],['cone',c,cx+.3,y+.6,cz,.22,1.1,.22,0,-.5],['cone',c,cx-.28,y+.55,cz+.1,.22,1,.22,0,.5]]:m===1?[['sph',c,cx,y+.3,cz,1.1,.8,1.1],['sph','#ffffff',cx+.2,y+.62,cz+.1,.2,.14,.2]]:m===2?[['cyl',c,cx,y+.7,cz,1.5,1.3,.08,t]]:[['cyl',c,cx,y+.5,cz,.14,1,.14],['sph',c,cx,y+1.05,cz,.5,.26,.5],['cyl',c,cx+.4,y+.4,cz+.2,.12,.8,.12],['sph',c,cx+.4,y+.85,cz+.2,.4,.22,.4]]; })]),x,z); o.rotation.y=hash(i,242)*6.28; o.scale.setScalar(1.3+hash(i,243)*.7); } }
  // 물고기 떼: 산호 언덕 위를 무리 지어 돈다
  { const fg=cache.sp_fish||(cache.sp_fish=merge([['sph','#ffffff',0,0,0,.5,.24,.12],['cone','#e8e8e8',-.36,0,0,.22,.3,.06,0,1.571]])), m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), w=new T.Vector3(), FC2=[['#ffd24a','#ffe88a'],['#6fb8ff','#9fd8ff'],['#ff8a4a','#ffb07a'],['#e8eef4','#bfd0e0']];
    for(let sI=0;sI<4;sI++){ const nF=LITE?26:44, I=new T.InstancedMesh(fg,mats.glow,nF), R0=5+sI*1.5; for(let j=0;j<nF;j++){ const a=hash(j,244+sI)*6.283, r=R0*(.55+hash(j,245+sI)*.6), k=1.5+hash(j,246)*1.1; m.compose(v.set(Math.cos(a)*r,(hash(j,247+sI)-.5)*2.4,Math.sin(a)*r),q.setFromEuler(e.set(0,-a-1.571,0)),w.set(k,k,k)); I.setMatrixAt(j,m); I.setColorAt(j,col.set(FC2[sI][j%2])); } I.frustumCulled=false; const a0=sI*1.7+.5; I.position.set(ORB.x+Math.cos(a0)*(26+sI*7),Y+3+sI*.8,ORB.z+Math.sin(a0)*(24+sI*6)); seaG.add(I); seaF.push({o:I,school:1,ph:sI}); }
    if(MD&&MD.clownfish) [['clownfish',.9,-20,16,2.2],['angelfish',1.2,24,-22,4],['clownfish',.8,36,26,3],['angelfish',1.1,-34,-24,5.5]].slice(0,LITE?2:4).forEach(([kk,sz,x0,z0,y0],sI)=>{ const st=stat(kk), nF=LITE?16:26, I=new T.InstancedMesh(st.g,st.mat,nF), sc=sz/Math.max(st.D.size[0],st.D.size[2]); for(let j=0;j<nF;j++){ const a=j/nF*6.283+hash(j,302+sI)*.5, r=4.5+hash(j,303+sI)*3.5, k=sc*(.8+hash(j,304)*.6); m.compose(v.set(Math.cos(a)*r,(hash(j,305+sI)-.5)*2.6,Math.sin(a)*r),q.setFromEuler(e.set(0,-a+3.1416,0)),w.set(k,k,k)); I.setMatrixAt(j,m); } I.frustumCulled=false; I.position.set(ORB.x+x0,Y+y0,ORB.z+z0); seaG.add(I); seaF.push({o:I,school:1,ph:sI+5}); }); }
  for(let i=0;i<(LITE?24:50);i++){ const c=i%5, a=c*1.31+.4, r=36+c*9, x=Math.cos(a)*r+(hash(i,227)-.5)*12, z=Math.sin(a)*r+(hash(i,228)-.5)*12, h=5+hash(i,229)*6; if(!free(x,z,1)) continue; const o=at(model('kelpT'+(i%2),()=>[...Array(5)].flatMap((_,j)=>[['cyl',j%2?'#4fa87a':'#3f9a6a',Math.sin(j*1.3)*.05,.1+j*.2,Math.cos(j*1.7)*.04,.03,.22,.03,0,Math.sin(j*2)*.2],['sph',j%2?'#6fc890':'#5fb880',Math.sin(j*1.3)*.05+(j%2?.07:-.07),.16+j*.2,0,.15,.05,.05,j,j%2?.6:-.6]])),x,z); o.scale.set(h*.8,h,h*.8); o.rotation.y=hash(i,230)*6.28; seaF.push({o,sway:1,ph:i*.7}); }
  for(let i=0;i<90;i++){ const a=hash(i,71)*6.283,r=26+hash(i,72)*80,x=Math.cos(a)*r,z=Math.sin(a)*r; if(Math.abs(x)<32&&Math.abs(z)<25||Farm.SEANODE.some(n=>Math.hypot(n.x-x,n.z-z)<5)) continue;
    const k=['coralrock','staghorn','seafan','kelpm','kelpm',MD&&MD.sponge?(i%12<6?'sponge':'anemone'):'coralrock'][i%6], w=k==='coralrock'?3+hash(i,73)*3.5:k==='kelpm'?1.6+hash(i,73)*1.2:1.6+hash(i,73)*1.6, o=MD&&MD[k]?statObj(k,w,k==='kelpm'?w*2.6:w*1.3):model('srock',[['rock','#8a7f9a',0,.4,0,1.6,1,1.4],['cone','#e8604a',.5,.9,.2,.3,.9,.3],['cone','#f0b83c',-.4,.8,-.2,.3,.7,.3]]); o.rotation.y=hash(i,74)*6.28; if(k==='coralrock'||k==='staghorn'||k==='seafan'||k==='sponge') o.userData.hardR=.34; at(o,x,z); if(k==='kelpm') seaF.push({o,sway:1,ph:i}); }
  Farm.SEANODE.forEach((n,i)=>{ const g=new T.Group(); let glow;
    if(n.k==='wreck'){ const q=MD&&MD.wreck?statObj('wreck',12,9):model('swreck',[['box','#6d4a34',0,1,0,7,2,2.4,0,.2],['cyl','#8a5d3b',0,3,0,.3,5,.3,0,.3]]); q.userData.hardR=.22; g.add(q); glow=model('sglow',[['box','#8a5d3b',0,0,0,1,.7,.7],['box','*#ffd98a',0,.38,0,1.04,.1,.74],['sph','*#fff2b0',0,.7,0,.3,.3,.3]]); glow.position.set(2.6,.35,0); }
    else if(n.k==='clam'){ const q=MD&&MD.clam?statObj('clam',2.4,2.2):model('sclam',[['sph','#e8d8c8',0,.4,0,1.8,.8,1.4]]); q.userData.hardR=.36; g.add(q); glow=model('spearl',[['sph','*#9fe8ff',0,0,0,.5,.5,.5]]); glow.position.y=.85; }
    else glow=model('snod',[['sph','#3b3550',0,.3,0,.9,.6,.8],['sph','#4a4266',.6,.22,.3,.6,.44,.6],['sph','#3b3550',-.5,.2,-.4,.5,.4,.5],['sph','*#b8a8ff',.1,.64,0,.16,.16,.16],['sph','*#b8a8ff',.62,.46,.3,.1,.1,.1]]);
    g.add(glow); g.rotation.y=hash(i,75)*6.28; at(g,n.x,n.z); seaN.push({g,glow,i}); });
  const swim=(k,w,n,R,y,sp)=>{ if(MD&&MD[k]) for(let j=0;j<n;j++){ const o=statObj(k,w,w); seaG.add(o); seaF.push({o,R:R*(1+hash(j,w*9)*.6),y:y+hash(j,77)*3,sp:sp*(.7+hash(j,78)*.6)*(j%2?1:-1),ph:hash(j,79)*6.28,cx:(hash(j,80+w)-.5)*70,cz:(hash(j,81+w)-.5)*70}); } };
  swim('clownfish',.8,8,5,1.2,.4); swim('angelfish',1,7,7,2.6,.3); swim('seaturtle',2.6,2,20,5,.1); if(MD&&MD.whale) [[30,40,15,.05,0],[13,36,12.5,.05,.42]].forEach(([w,R,y,sp,ph])=>{ const o=statObj('whale',w,w); seaG.add(o); seaF.push({o,R,y,sp,ph,cx:6,cz:4,big:1}); });
  if(MD&&MD.jelly) for(let j=0;j<7;j++){ const o=statObj('jelly',1.5,1.8); at(o,(hash(j,90)-.5)*90,(hash(j,91)-.5)*80); seaF.push({o,bob:1,ph:j*1.7,y0:Y+3+hash(j,92)*5}); }
  for(let j=0;j<9;j++){ const b=new T.Mesh(own(new T.CylinderGeometry(.3,2.6,70,10,1,true)),new T.MeshBasicMaterial({color:'#c8f4ff',transparent:true,opacity:.03,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide})); at(b,(hash(j,95)-.5)*90,(hash(j,96)-.5)*80,33); b.rotation.z=.22; seaF.push({o:b,ray:1,ph:j}); }
  const pg=own(new T.BufferGeometry()); pg.setAttribute('position',new T.BufferAttribute(new Float32Array(40*3),3)); const cv=document.createElement('canvas'), cx=cv.getContext('2d'); cv.width=cv.height=32; cx.strokeStyle='#fff'; cx.lineWidth=4; cx.beginPath(); cx.arc(16,16,12,0,7); cx.stroke(); cx.fillStyle='#fff'; cx.beginPath(); cx.arc(11,11,3,0,7); cx.fill();
  bub=new T.Points(pg,new T.PointsMaterial({color:'#e8f8ff',size:.22,map:new T.CanvasTexture(cv),transparent:true,opacity:.8,depthWrite:false})); bub.frustumCulled=false; seaG.add(bub); scene.add(seaG); }
function seaTick(){ const p=me.position, B=bub.geometry.attributes.position;
  for(const n of seaN){ n.glow.visible=Farm.seaReady(G,n.i); if(Farm.SEANODE[n.i].k!=='nodule') n.glow.position.y+=calm?0:Math.sin(tick*2+n.i)*.0015; }
  for(const f of seaF){ if(f.ray) f.o.material.opacity=.045+Math.sin(tick*.4+f.ph)*.02; else if(f.caus){ f.o.position.x=p.x; f.o.position.z=p.z; f.o.material.map.offset.set(p.x/f.tile+(calm?0:tick*.012*f.caus),-p.z/f.tile+(calm?0:tick*.009)); } else if(calm) continue; else if(f.school){ f.o.rotation.y=tick*.22*f.school+f.ph; f.o.position.y+=Math.sin(tick*.5+f.ph)*.003; } else if(f.sway) f.o.rotation.z=Math.sin(tick*.8+f.ph)*.07; else if(f.bob) f.o.position.y=f.y0+Math.sin(tick*.5+f.ph)*1.2;
    else { const a=f.ph+tick*f.sp; f.o.position.set(ORB.x+f.cx+Math.cos(a)*f.R,ORB.y+f.y+Math.sin(tick*.3+f.ph),ORB.z+f.cz+Math.sin(a)*f.R); f.o.rotation.y=-a+(f.sp>0?Math.PI:0); if(f.big){ f.o.rotation.z=Math.sin(tick*.5+f.ph)*.06; f.o.rotation.x=Math.sin(tick*.35+f.ph)*.05; } } }
  for(let i=0;i<40;i++) B.setXYZ(i,p.x+(hash(i,1)-.5)*16+Math.sin(tick+i)*.15,p.y-2.5+(tick*(.5+hash(i,3)*.7)+hash(i,2)*9)%9,p.z+(hash(i,4)-.5)*16); B.needsUpdate=true; }
// ---- 달 ----  잿빛 땅과 분화구, 높은 바위 위의 얼음, 하늘에 뜬 지구. 무게가 가벼워 높이 뛴다
const moonH=(x,z)=>{ if(wasUp!=='moon') return 0; for(const n of Farm.MOONNODE) if(n.h&&Math.hypot(n.x+ORB.x-x,n.z+ORB.z-z)<2.8) return n.h; return 0; };
function buildAst(){ seaG=new T.Group(); seaN=[]; seaF=[]; bub=null; podO=MD&&MD.pod?statObj('pod',2.6,2.2):model('pod',[['sph','#f4f1ea',0,.9,0,2.2,1.5,2.8],['box','#d8452f',0,.75,0,2.3,.14,2.9],['box','#dfe6f2',-1.5,.7,-.3,1.2,.1,1],['box','#dfe6f2',1.5,.7,-.3,1.2,.1,1],['cyl','#59646f',-.6,.8,-1.5,.5,.6,.5,0,0,1.571],['cyl','#59646f',.6,.8,-1.5,.5,.6,.5,0,0,1.571],['cyl','*#ffb04a',-.6,.8,-1.84,.36,.1,.36,0,0,1.571],['cyl','*#ffb04a',.6,.8,-1.84,.36,.1,.36,0,0,1.571],['sph','*#ffd98a',0,.8,1.42,.3,.3,.3]]); if(MD&&MD.pod) podO.children[0].rotation.y=Math.PI; else podO.scale.setScalar(.55); podO.visible=false; podO.userData.soft=1; seaG.add(podO);
  Farm.ORBNODE.forEach((n,i)=>{ const g=new T.Group(), sat=n.k==='sat', s=2.6+hash(i,71)*2.4, b=n.k==='hulk'&&MD&&MD.freighter?statObj('freighter',10,5):n.k==='comet'?model('acomet',[['rock','#bfe8ff',0,0,0,3.4,2.6,3],['rock','#dff6ff',.8,.6,.4,1.6,1.4,1.4],['cone','*#dff6ff',-3.2,0,0,1.8,5,1.8,0,1.571],['cone','*#9fe8ff',-2.4,.3,.5,1,3,1,0,1.4]]):n.k==='hulk'?model('ahulk',[['box','#8a93a3',0,0,0,6,1.8,2.2],['box','#6d7681',1.8,1.2,0,1.8,1,1.6],['box','#2f5fae',-1,0,2,2.6,.1,1.6],['cyl','#59646f',-3.4,0,0,1.2,1,1.2,0,1.571],['box','#3a4454',.6,.2,1.12,1.2,.8,.06],['box','*#ffd98a',2.4,1.3,.82,.4,.3,.04]]):sat?(MD&&MD.sat?statObj('sat',4,4):model('asat',[['box','#dfe6f2',0,0,0,1.4,1.4,1.4],['box','#2f5fae',2,0,0,2.4,.1,1.2],['box','#2f5fae',-2,0,0,2.4,.1,1.2]])):(MD&&MD.asteroid&&i%2?statObj('asteroid',s,s):MD&&MD.moonrock?statObj('moonrock',s,s):model('arock',[['rock','#8a8698',0,0,0,2.4,1.8,2]])), glow=model('aglow'+sat,[['sph',sat?'*#9fe8ff':'*#ffe9a0',0,0,0,.5,.5,.5],['tor',sat?'*#9fe8ff':'*#ffe9a0',0,0,0,1.6,1.6,.5,0,0,1.571]]);
    b.userData.hardR=.28; b.position.y=sat?-1:-.6; b.rotation.set(hash(i,72)*3,hash(i,73)*6,hash(i,74)*3); glow.position.y=2.2; g.add(b,glow); g.position.set(ORB.x+n.x,ORB.y+1.2+hash(i,75)*1.6,ORB.z+n.z); seaG.add(g); seaN.push({g,glow,i,b}); });
  // 지구 가장자리로 떠오르는 해와, 정거장 둘레를 떠다니는 것들
  { const cv=document.createElement('canvas'), cx=cv.getContext('2d'); cv.width=cv.height=128; const gr=cx.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(255,250,235,1)'); gr.addColorStop(.12,'rgba(255,224,160,.9)'); gr.addColorStop(.4,'rgba(255,170,110,.28)'); gr.addColorStop(1,'rgba(255,150,120,0)'); cx.fillStyle=gr; cx.fillRect(0,0,128,128);
    const tx=new T.CanvasTexture(cv); for(const [w,h,o] of [[3600,3600,1],[11000,700,.55]]){ const sp=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,fog:false})); sp.scale.set(w,h,1); sp.position.set(ORB.x+5400,ORB.y-640,ORB.z-3600); seaG.add(sp); } }
  { const cv=document.createElement('canvas'), cx=cv.getContext('2d'), N=128; cv.width=cv.height=N; for(let i=0;i<22;i++){ const x=24+hash(i,251)*80, y=30+hash(i,252)*68, r=10+hash(i,253)*22, gr=cx.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(255,255,255,'+(.22+hash(i,254)*.3)+')'); gr.addColorStop(1,'rgba(255,255,255,0)'); cx.fillStyle=gr; cx.fillRect(0,0,N,N); }
    const tx=new T.CanvasTexture(cv), far=(sp,x,y,z)=>{ const n=Math.hypot(x,y,z); sp.position.set(ORB.x+x/n*6400,ORB.y+y/n*6400,ORB.z+z/n*6400); seaG.add(sp); return sp; };
    [['#ff4f9a',-.8,.3,-.5,7600,4200,.8,.3],['#a45cff',-.3,.5,-.8,8200,4800,.7,-.4],['#3f7dff',.5,.36,-.75,8600,4800,.75,.5],['#58e0ff',.9,.26,.1,5600,3000,.6,1.1],['#ff7a5c',-.95,.18,.35,5200,2600,.55,-.9],['#c86bff',.05,.45,.9,7200,3800,.6,.2],['#4fa8ff',-.55,.24,.85,6200,3200,.55,2]].slice(0,LITE?4:7).forEach(([c,x,y,z,w,h,o,r])=>{ const m=new T.SpriteMaterial({map:tx,color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,fog:false}); m.rotation=r; far(new T.Sprite(m),x,y,z).scale.set(w,h,1); });
    // 해를 두른 푸른 테와 가로로 뻗는 빛줄기
    const rv=document.createElement('canvas'), rx=rv.getContext('2d'); rv.width=rv.height=128; const rg=rx.createRadialGradient(64,64,0,64,64,64); rg.addColorStop(0,'rgba(255,255,255,0)'); rg.addColorStop(.3,'rgba(120,220,255,0)'); rg.addColorStop(.4,'rgba(120,230,255,.85)'); rg.addColorStop(.5,'rgba(90,160,255,.3)'); rg.addColorStop(1,'rgba(80,120,255,0)'); rx.fillStyle=rg; rx.fillRect(0,0,128,128);
    const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(rv),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); halo.scale.set(2300,2300,1); halo.position.set(ORB.x+5400,ORB.y-640,ORB.z-3600); seaG.add(halo);
    const st=new T.Sprite(new T.SpriteMaterial({map:tx,color:'#9fd8ff',transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,fog:false})); st.scale.set(26000,150,1); st.position.copy(halo.position); seaG.add(st);
    // 정거장을 멀리 두른 돌 띠
    const belt=new T.Group(), pts=[]; belt.position.set(ORB.x,ORB.y,ORB.z); for(let i=0;i<(LITE?110:240);i++){ const a=hash(i,255)*6.283, r=210+hash(i,256)*hash(i,257)*190; pts.push([Math.cos(a)*r,Math.sin(a)*r,1.5+hash(i,258)*hash(i,259)*13,(hash(i,260)-.5)*(30+r*.12)-8]); } belt.add(sprigs('peb',pts,['#8f8ca4','#6f6c84','#a9a6bc','#7a6a72','#5f6478'],0,0));
    if(MD&&MD.asteroid) [[-250,40,-120,46],[190,-30,-230,34],[120,26,270,28],[-300,-46,160,38]].forEach(([x,y,z,w],i)=>{ const o=statObj('asteroid',w,w); o.position.set(x,y,z); o.rotation.set(i,i*2,i*.7); belt.add(o); });
    seaG.add(belt); seaF.push({o:belt,spin:.0035});
    // 별문: 돌 띠 너머에 떠 있는 빛나는 고리
    const gate=model('stargate',()=>[['tor','#8a93a3',0,0,0,70,70,22],['tor','*#8ff5e0',0,0,0,64,64,8],['tor','*#c8b8ff',0,0,0,58,58,4],...ring(8,36.5,(x,z,i)=>['box',i%2?'#dfe6f2':'#59646f',x,z,0,7,7,6,0,-(i/8*6.283)]),...ring(8,36.5,(x,z,i)=>['sph',i%2?'*#ffb04a':'*#9fe8ff',x*1.09,z*1.09,0,2.4,2.4,2.4])]), gl=new T.Mesh(Object.assign(new T.CircleGeometry(29,32),{userData:{own:1}}),new T.MeshBasicMaterial({map:tx,color:'#9a7cff',transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide})), gg=new T.Group(); gg.add(gate,gl); gg.position.set(ORB.x-250,ORB.y+34,ORB.z+150); gg.lookAt(ORB.x,ORB.y+10,ORB.z); seaG.add(gg); seaF.push({o:gl,roll:.12}); }
  if((G.site.lift||0)>=3){ const hub=model('lifthub',()=>[['cyl','#dfe6f2',0,0,0,11,1.2,11],['tor',NEO,0,.7,0,11.6,11.6,2,0,0,1.571],['cyl','#8a93a3',0,-1.4,0,5,1.8,5],['dome','#f4f1ea',0,.6,0,7,3.4,7],['cyl','*#9fe8ff',0,.9,0,7.06,.5,7.06],['sph','*#ffd98a',0,4.3,0,.6,.6,.6],['cyl','#c9d2da',0,-262,0,.7,520,.7],['cyl','*#9fe8ff',0,-262,0,.3,520,.3],...[0,2.094,4.189].map(a=>['cyl','#8a93a3',Math.cos(a)*1.1,-262,Math.sin(a)*1.1,.22,520,.22]),...[...Array(12)].map((_,i)=>['tor',i%2?'*#ffd98a':'#dfe6f2',0,-8-i*40,0,2.8,2.8,1.6,0,0,1.571]),['sph','#f4f1ea',0,-5.4,0,4.6,3.4,4.6],['cyl','*#9fe8ff',0,-5.2,0,4.5,.9,4.5],['cyl','#d8452f',0,-6.3,0,4,.3,4],['box','#dfe6f2',7.5,0,0,6,.5,2.2],...ring(8,5.2,(x,z)=>['sph','*#8ff5e0',x,.7,z,.3,.3,.3])]); hub.position.set(ORB.x-46,ORB.y-.4,ORB.z+2); seaG.add(hub); }
  const FLT=[[['box','#c9955a',0,0,0,.5,.5,.5],['box','#8a5d3b',0,0,0,.54,.1,.54]],[['sph','#e0452f',0,0,0,.3,.3,.3],['cyl','#5a3a24',0,.18,0,.04,.1,.04]],[['cyl','#8a93a3',0,0,0,.1,.7,.1],['box','#8a93a3',0,.36,0,.3,.14,.1]],[['tor','#dfe6f2',0,0,0,.5,.5,1.6]],[['sph','*#9fe8ff',0,0,0,.16,.16,.16],['sph','#dfe6f2',0,0,0,.34,.34,.34]],[['box','#2f5fae',0,0,0,.8,.04,.5],['box','#dfe6f2',0,0,0,.84,.02,.06]],[['cyl','#f4f1ea',0,0,0,.24,.5,.24],['cyl','#d8452f',0,.2,0,.25,.08,.25]],[['sph','#f4d35e',0,0,0,.26,.3,.26]]];
  for(let i=0;i<(LITE?8:14);i++){ const o=model('flt'+(i%8),FLT[i%8]), a=hash(i,231)*6.283, r=9+hash(i,232)*20; o.position.set(ORB.x+Math.cos(a)*r,ORB.y+1+hash(i,233)*5,ORB.z+Math.sin(a)*r*.8); o.userData.soft=1; seaG.add(o); seaF.push({o,float:1,ph:i*1.9,y0:o.position.y}); }
  scene.add(seaG); }
function buildMoon(){ seaG=new T.Group(); seaN=[]; seaF=[]; bub=null; const Y=ORB.y-.25, at=(o,x,z,y=0)=>{ o.position.set(ORB.x+x,Y+y,ORB.z+z); seaG.add(o); return o; }, own=g=>(g.userData.own=1,g), d=new T.Color(), free=(x,z,r)=>!(Math.abs(x)<33+r&&Math.abs(z)<26+r)&&!Farm.MOONNODE.some(n=>Math.hypot(n.x-x,n.z-z)<r+4);
  // 바닥: 밝은 달흙에 어두운 달의 바다가 번지고, 잔 얼룩이 깔린다
  { const fl=at(landFloor(430,120,(k,x,z)=>{ const a=World.fbm(x*.011+3,z*.011+7), b=World.fbm(x*.1,z*.1); k.set('#e4e1ee').lerp(d.set('#7f7c9a'),ss(.4,.56,a)).lerp(d.set('#fbfaff'),b*b*.45); }),0,0);
    if(!cache.mtex){ const cv=document.createElement('canvas'), c=cv.getContext('2d'), N=256; cv.width=cv.height=N; c.fillStyle='#e9e9e9'; c.fillRect(0,0,N,N);
      for(let i=0;i<2600;i++){ const v=150+Math.floor(hash(i,221)*105), r=.5+hash(i,222)*hash(i,223)*3; c.fillStyle='rgba('+v+','+v+','+v+',.5)'; c.beginPath(); c.arc(hash(i,224)*N,hash(i,225)*N,r,0,7); c.fill(); }
      for(let i=0;i<7;i++){ const x=hash(i,226)*N,y=hash(i,227)*N,r=2+hash(i,228)*hash(i,229)*7; for(const [ox,oy] of [[0,0],[N,0],[-N,0],[0,N],[0,-N]]){ c.fillStyle='rgba(120,120,128,.55)'; c.beginPath(); c.arc(x+ox,y+oy,r,0,7); c.fill(); c.fillStyle='rgba(96,96,106,.5)'; c.beginPath(); c.arc(x+ox-r*.18,y+oy-r*.18,r*.62,0,7); c.fill(); c.strokeStyle='rgba(255,255,255,.9)'; c.lineWidth=Math.max(1,r*.16); c.beginPath(); c.arc(x+ox,y+oy,r,.4,3.6); c.stroke(); } }
      const t=cache.mtex=new T.CanvasTexture(cv); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(23,23); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; }
    fl.material.map=cache.mtex; }
  for(let i=0;i<44;i++){ const a=hash(i,61)*6.283,r=38+hash(i,62)*230,x=Math.cos(a)*r,z=Math.sin(a)*r,w=(i<26?4:2)+hash(i,63)*(i<26?12:4); if(!free(x,z,w*.5)) continue; at(model('crater2'+(i%3),()=>[['cyl','#cfccdc',0,.012,0,1.5,.02,1.5],['tor','#f2f0fa',0,.1,0,1,1,1.6+(i%3)*.5,0,0,1.571],['tor','#e4e2ee',0,.07,0,1.1,1.1,1.2,0,0,1.571],['tor','#d4d1e0',0,.04,0,1.22,1.22,.7,0,0,1.571],['cyl','#77748e',0,.03,0,.92,.02,.92],['cyl','#615e78',.1,.04,-.08,.62,.02,.62],['cone','#c9c6d6',0,.09,0,.16,.16,.16],...ring(7,.74,(x,z,j)=>['rock','#b9b6c8',x,.05,z,.1+j%3*.04,.08,.1])]),x,z,.2).scale.set(w,w*.5,w); }
  { const pts=[], ruts=[]; for(let i=0;i<(LITE?160:320);i++){ const a=hash(i,231)*6.283,r=12+Math.pow(hash(i,232),.8)*170,x=Math.cos(a)*r,z=Math.sin(a)*r; if(free(x,z,1)) pts.push([ORB.x+x,ORB.z+z,.5+hash(i,233)*hash(i,234)*2.6]); } seaG.add(sprigs('pit',pts,['#f4f2fa','#e4e2ee','#d4d1e0'],Y+.01));
    // 바람이 없어 지워지지 않는 바퀴 자국: 기지에서 가까운 캘 곳까지
    Farm.MOONNODE.filter(n=>n.k!=='ice').slice(0,LITE?3:6).forEach((n,j)=>{ const L=Math.hypot(n.x,n.z), ux=n.x/L, uz=n.z/L, ry=Math.atan2(ux,uz); for(let t=30;t<L-5;t+=.62){ const wob=Math.sin(t*.09+j)*2.2, cx=ux*t-uz*wob, cz=uz*t+ux*wob; if(!free(cx,cz,.5)) continue; for(const e of [-.75,.75]) ruts.push([ORB.x+cx-uz*e,ORB.z+cz+ux*e,1,Y+.012,ry]); } });
    if(ruts.length) seaG.add(sprigs('rut',ruts,['#aeabc2','#a3a0b6'],Y));
    fpI=sprigs('print',[...Array(140)].map(()=>[0,0,0,-9999,0]),['#9a97b0'],Y); fpI.instanceMatrix.setUsage(T.DynamicDrawUsage); fpN=0; fpD=0; seaG.add(fpI); }
  for(let i=0;i<70;i++){ const a=hash(i,64)*6.283,r=30+hash(i,65)*230,x=Math.cos(a)*r,z=Math.sin(a)*r,w=1.2+hash(i,66)*3.8; if(!free(x,z,1)) continue; const o=MD&&MD.moonrock?statObj('moonrock',w,w):model('mrock',[['rock','#a7a4b8',0,.4,0,1.4,.9,1.2]]); o.userData.hardR=.38; o.rotation.y=hash(i,67)*6.28; at(o,x,z,.1); }
  { const pts=[]; for(let i=0;i<420;i++){ const a=hash(i,161)*6.283,r=14+Math.pow(hash(i,162),.7)*150,x=Math.cos(a)*r,z=Math.sin(a)*r; if(free(x,z,0)) pts.push([ORB.x+x,ORB.z+z,.15+hash(i,163)*.5]); } seaG.add(sprigs('peb',pts,['#b4b1c6','#9a97b0','#cfccdc','#85829c'],Y,1)); }
  // 하늘 끝을 두른 달 산. 공기가 없어 멀어도 또렷하다
  at(model('mhoriz',()=>ring(40,1,(x,z,i)=>{ const r=345+hash(i,171)*60,w=60+hash(i,172)*70,h=22+hash(i,173)*70; return ['cone',i%2?'#b9b6c8':'#a3a0b6',x*r,h*.45,z*r,w*(i%3?1:1.6),h*(i%3?1:.55),w*(.7+hash(i,174)*.5),hash(i,175)*3]; }).concat(ring(22,1,(x,z,i)=>['rock','#8f8ca4',x*(300+hash(i,176)*30),4,z*(300+hash(i,176)*30),40+hash(i,177)*30,14+hash(i,178)*10,30,hash(i,179)*3]))),0,0);
  Farm.MOONNODE.forEach((n,i)=>{ const g=new T.Group(); let glow;
    if(n.k==='ice'){ g.add(model('mesa'+n.h,()=>[['cyl','#9f9cb2',0,n.h/2,0,5.8,n.h,5.8],['cyl','#c4c1d2',0,n.h+.02,0,5.7,.06,5.7],['rock','#8e8ba2',2.2,n.h*.3,1.8,2,n.h*.6,1.8],['rock','#8e8ba2',-2.4,n.h*.25,-1.4,1.8,n.h*.5,2]])); glow=model('mice',[['cone','*#bfe8ff',0,.6,0,.5,1.2,.5],['cone','*#dff6ff',.5,.4,.2,.36,.8,.36],['cone','*#9fd8f0',-.4,.45,-.3,.4,.9,.4]]); glow.position.y=n.h; }
    else if(n.k==='probe'){ { const q=MD&&MD.probe?statObj('probe',3.4,3):model('mprobe',[['box','#dfe6f2',0,.8,0,1.8,.8,1.2],['cyl',IR,0,1.6,0,.1,1.2,.1]]); q.userData.hardR=.3; g.add(q); } glow=model('mflag',[['cyl',WH,0,1,0,.08,2,.08],['box','*#ffd98a',.4,1.7,0,.8,.5,.04]]); glow.position.set(1.8,0,1); }
    else if(n.k==='vent'){ g.add(model('mvent',[['tor','#8e8ba2',0,.12,0,1.5,1.5,1.4,0,0,1.571],['cyl','#6f6c84',0,.04,0,1.2,.04,1.2]])); glow=model('mgas',[['sph','*#ffe9a0',0,.6,0,.7,.9,.7],['sph','*#fff6c8',.2,1.3,.1,.44,.6,.44],['sph','*#ffe9a0',-.1,1.9,0,.26,.36,.26]]); }
    else glow=model('mheap',[['sph','#c9c6d6',0,.25,0,2,.9,1.8],['sph','#b4b1c6',.7,.2,.5,1.2,.6,1.1],['sph','*#e8e4ff',-.2,.66,.1,.16,.16,.16]]);
    g.add(glow); g.rotation.y=hash(i,75)*6.28; at(g,n.x,n.z); seaN.push({g,glow,i}); });
  if(MD&&MD.lander){ const o=statObj('lander',6,6); o.userData.hardR=.32; at(o,9,-9,.1); } if(MD&&MD.rover){ const o=statObj('rover',3.2,2.6); o.userData.hardR=.32; at(o,-8,-7,.1).rotation.y=.7; }
  { const s=MD&&MD.earth&&stat('earth'), e=s?new T.Mesh(s.g,Object.assign(statMat(s),{fog:false})):new T.Mesh(own(new T.SphereGeometry(.5,24,16)),new T.MeshBasicMaterial({color:'#4f9be0',fog:false})); e.scale.setScalar(120); e.position.set(ORB.x-200,ORB.y+95,ORB.z-330); seaG.add(e); seaF.push({o:e,spin:1}); }
  scene.add(seaG); moonG=null; moonGn=-1; moonGrow(); }
// ---- 화성 ----  붉은 벌판과 먼 바위산, 노을빛 하늘. 수레를 타고 달린다
let rover=null; const TMPC=new T.Color();
function buildMars(){ seaG=new T.Group(); seaN=[]; seaF=[]; bub=null; const Y=ORB.y-.25, at=(o,x,z,y=0)=>{ o.position.set(ORB.x+x,Y+y,ORB.z+z); seaG.add(o); return o; }, own=g=>(g.userData.own=1,g), d=new T.Color(), free=(x,z,r)=>!(Math.abs(x)<33+r&&Math.abs(z)<26+r)&&!Farm.MARSNODE.some(n=>Math.hypot(n.x-x,n.z-z)<r+4);
  // 바닥: 바람이 쓸고 간 모래 물결과 어두운 자갈밭
  at(landFloor(440,130,(k,x,z)=>{ const a=World.fbm(x*.012+5,z*.012+9), b=World.fbm(x*.06,z*.06), w=.5+.5*Math.sin(x*.42+z*.2+b*7); k.set('#d27a4a').lerp(d.set('#9a4428'),ss(.45,.62,a)).lerp(d.set('#eda06a'),w*w*.32*(1-ss(.45,.62,a))); }),0,0);
  if(!cache.marsTex){ const cv=document.createElement('canvas'), c=cv.getContext('2d'), N=256; cv.width=cv.height=N; c.fillStyle='#ececec'; c.fillRect(0,0,N,N); c.lineCap='round';
    for(let i=0;i<34;i++){ const y0=i*N/34; c.strokeStyle='rgba(150,140,140,'+(.25+hash(i,261)*.3)+')'; c.lineWidth=1+hash(i,262)*2; c.beginPath(); for(let x=-8;x<=N+8;x+=8){ const y=y0+Math.sin(x/N*6.283*2+i*.7)*3+Math.sin(x/N*6.283*5+i)*1.2; x<0?c.moveTo(x,y):c.lineTo(x,y); } c.stroke(); c.strokeStyle='rgba(255,255,255,.5)'; c.lineWidth=1; c.beginPath(); for(let x=-8;x<=N+8;x+=8){ const y=y0+2.5+Math.sin(x/N*6.283*2+i*.7)*3+Math.sin(x/N*6.283*5+i)*1.2; x<0?c.moveTo(x,y):c.lineTo(x,y); } c.stroke(); }
    for(let i=0;i<9;i++){ let x=hash(i,263)*N, y=hash(i,264)*N, a=hash(i,265)*6.283; c.strokeStyle='rgba(90,70,70,.6)'; c.lineWidth=1.2; c.beginPath(); c.moveTo(x,y); for(let j=0;j<7;j++){ a+=(hash(i*9+j,266)-.5)*1.6; x+=Math.cos(a)*9; y+=Math.sin(a)*9; c.lineTo(x,y); } c.stroke(); }
    for(let i=0;i<500;i++){ const v=120+Math.floor(hash(i,267)*120); c.fillStyle='rgba('+v+','+(v-14)+','+(v-20)+',.45)'; c.fillRect(hash(i,268)*N,hash(i,269)*N,1+hash(i,270)*2,1+hash(i,271)*2); }
    const t=cache.marsTex=new T.CanvasTexture(cv); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(26,26); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; }
  seaG.children[0].material.map=cache.marsTex;
  const STR=['#b85a34','#d27a4a','#9a4428','#c8683c','#a8502c','#e08a58'], strata=(x,z,w,h,dz,n,q=0)=>[...Array(n)].map((_,j)=>['cyl',STR[(j+q)%6],x,h*(j+.5)/n,z,w*(1-j*.05)*(j%2?1:1.06),h/n*1.02,dz*(1-j*.05)*(j%2?1:1.06)]);
  // 층진 벼랑: 북쪽을 막아선 긴 절벽과 둘레의 탁자 바위
  at(model('rcliff',()=>[...[10,22,36].flatMap((h,t)=>[...Array(4)].map((_,j)=>['box',STR[(j+t)%6],0,(t?[10,22][t-1]:0)+(h-(t?[10,22][t-1]:0))*(j+.5)/4,-200-t*30,(380-t*90)*(j%2?1:1.02),(h-(t?[10,22][t-1]:0))/4*1.02,66])),...ring(12,1,(x,z,i)=>['rock','#9a4428',(i<6?-1:1)*(195-(i%6)*12+hash(i,201)*12),6+(i%6)*3,-185-(i%6)*12,40,20+(i%6)*6,34,hash(i,202)*3])]),0,0);
  for(let i=0;i<18;i++){ const a=i/18*6.283+hash(i,91)*.3,r=205+hash(i,92)*110,w=26+hash(i,93)*44,h=20+hash(i,94)*44,x=Math.cos(a)*r,z=Math.sin(a)*r; if(z<-150) continue; at(model('butte'+(i%4),()=>[...strata(0,0,1,1,1.2,6,i%4),['cyl',STR[i%6],.22,1.12,.1,.36,.26,.46],...(i%2?[['cyl',STR[(i+2)%6],-.9,.3,.3,.3,.6,.34],['cyl',STR[(i+3)%6],-.9,.66,.3,.22,.14,.26]]:[])]),x,z).scale.set(w,h,w); }
  // 돌 아치와 선 바위
  for(let i=0;i<7;i++){ const a=hash(i,203)*6.283,r=150+hash(i,204)*50,x=Math.cos(a)*r,z=Math.sin(a)*r,w=6+hash(i,205)*6; if(z<-140) continue; const o=at(!(i%2)&&MD&&MD.spire?statObj('spire',1.3,3.2):model('rarch'+(i%2),()=>i%2?[['box','#a8502c',-1,1,0,.7,2,.8],['box','#9a4428',1,.9,0,.7,1.8,.8],['box','#c8683c',0,2.1,0,3,.5,.9],['rock','#b85a34',0,2.4,0,1.6,.5,.9]]:[...strata(0,0,.7,2.6,.7,5,i),['rock','#c8683c',0,2.8,0,1.1,.5,1.1]]),x,z); o.scale.setScalar(w); o.rotation.y=hash(i,206)*6.28; if(!(i%2)&&MD&&MD.spire) o.userData.hardR=.3; }
  for(let i=0;i<110;i++){ const a=hash(i,95)*6.283,r=30+hash(i,96)*220,x=Math.cos(a)*r,z=Math.sin(a)*r,w=.6+hash(i,97)*2.6; if(!free(x,z,1)) continue; const o=model('rrock'+(i%2),[['rock',i%2?'#9a4a30':'#7a3a28',0,.4,0,1.4,.9,1.2]]); o.scale.set(w,w*(.45+hash(i,99)*.6),w*(.7+hash(i,100)*.6)); o.rotation.y=hash(i,98)*6.28; at(o,x,z,.1); }
  { const pts=[]; for(let i=0;i<460;i++){ const a=hash(i,207)*6.283,r=14+Math.pow(hash(i,208),.7)*160,x=Math.cos(a)*r,z=Math.sin(a)*r; if(free(x,z,0)) pts.push([ORB.x+x,ORB.z+z,.15+hash(i,209)*.5]); } seaG.add(sprigs('peb',pts,['#8a3a24','#7a3a28','#b85a34','#5a2a1c'],Y,1)); }
  // 모래 둔덕
  { const pts=[]; for(let i=0;i<(LITE?50:90);i++){ const a=hash(i,210)*6.283,r=40+hash(i,211)*250,x=Math.cos(a)*r,z=Math.sin(a)*r,far=r>205,w=far?26+hash(i,212)*40:8+hash(i,212)*16; if(!free(x,z,w*.6)) continue; pts.push([ORB.x+x,ORB.z+z,w,Y+.02,.45+hash(i,213)*.4,far?w*.55:w*.22]); } seaG.add(sprigs('dune',pts,['#e89a68','#dc8a58','#f0a878','#e08a58'],Y)); }
  for(let i=0;i<(LITE?8:16);i++){ const a=hash(i,272)*6.283,r=62+hash(i,273)*150,x=Math.cos(a)*r,z=Math.sin(a)*r,w=3+hash(i,274)*5; if(!free(x,z,w*1.4)) continue; const o=at(model('rslab'+(i%3),()=>[...[...Array(5)].map((_,j)=>['box',STR[(j+i)%6],j*.14-.2,j*.2-.15,0,2.3-j*.2,.22,1.3-j*.08-(i%3)*.1,0,.3+(i%3)*.12]),['rock','#9a4428',1.3,-.05,.5,.7,.4,.6],['sph','#e89a68',-1,-.1,.1,2.2,.3,1.8]]),x,z); o.scale.setScalar(w); o.rotation.y=hash(i,275)*6.28; }
  // 지평선의 모래폭풍과, 수레 뒤로 이는 먼지
  if(!cache.puffTex){ const cv=document.createElement('canvas'), cx=cv.getContext('2d'), N=128; cv.width=cv.height=N; for(let i=0;i<26;i++){ const x=22+hash(i,276)*84, y=40+hash(i,277)*60, r=12+hash(i,278)*22, gr=cx.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(255,255,255,'+(.2+hash(i,279)*.3)+')'); gr.addColorStop(1,'rgba(255,255,255,0)'); cx.fillStyle=gr; cx.fillRect(0,0,N,N); } cache.puffTex=new T.CanvasTexture(cv); }
  for(let i=0;i<(LITE?4:8);i++){ const a=2.5+i*.19, sp=new T.Sprite(new T.SpriteMaterial({map:cache.puffTex,color:i%2?'#f0b080':'#d88a5c',transparent:true,opacity:.75,depthWrite:false,fog:false})); sp.scale.set(300+i%3*60,120+i%2*50,1); sp.position.set(ORB.x+Math.cos(a)*(330+i%2*30),Y+38+i%3*12,ORB.z+Math.sin(a)*(330+i%2*30)); seaG.add(sp); seaF.push({o:sp,storm:1,ph:i*1.7,y0:sp.position.y}); }
  { const nT=26, a=new Float32Array(nT*3).fill(-9999), g=own(new T.BufferGeometry()); g.setAttribute('position',new T.BufferAttribute(a,3)); trailP=new T.Points(g,new T.PointsMaterial({map:cache.puffTex,color:'#f4c8a0',size:1.5,transparent:true,opacity:.55,depthWrite:false})); trailP.frustumCulled=false; trailP.userData.age=new Float32Array(nT).fill(9); trailP.userData.i=0; trailP.userData.t=0; seaG.add(trailP); }
  // 바람: 날리는 모래와 회오리
  if(!calm){ const nP=LITE?160:320, a=new Float32Array(nP*3); for(let i=0;i<nP;i++){ a[i*3]=ORB.x+(hash(i,214)-.5)*90; a[i*3+1]=ORB.y+hash(i,215)*hash(i,216)*7; a[i*3+2]=ORB.z+(hash(i,217)-.5)*90; } const g=own(new T.BufferGeometry()); g.setAttribute('position',new T.BufferAttribute(a,3)); const o=new T.Points(g,new T.PointsMaterial({color:'#ffd8b0',size:.2,transparent:true,opacity:.5,depthWrite:false})); o.frustumCulled=false; seaG.add(o); seaF.push({o,dust:1});
    const cg=own(new T.ConeGeometry(.5,1,10,1,true).rotateX(Math.PI)), cm=new T.MeshBasicMaterial({color:'#f0c098',transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide}); for(let i=0;i<3;i++){ const w=new T.Group(); for(let j=0;j<3;j++){ const m=new T.Mesh(cg,cm); m.scale.set(3.4-j*.9,9+j*3,3.4-j*.9); m.position.y=(9+j*3)/2; w.add(m); } seaG.add(w); seaF.push({o:w,devil:1,ph:i*2.1,R:70+i*30}); } }
  Farm.MARSNODE.forEach((n,i)=>{ const g=new T.Group(); let glow;
    if(n.k==='probe'){ { const q=MD&&MD.probe?statObj('probe',3.4,3):model('mprobe',[['box','#dfe6f2',0,.8,0,1.8,.8,1.2],['cyl',IR,0,1.6,0,.1,1.2,.1]]); q.userData.hardR=.3; g.add(q); } glow=model('rflag',[['cyl',WH,0,1,0,.08,2,.08],['box','*#ffd98a',.4,1.7,0,.8,.5,.04]]); glow.position.set(1.8,0,1); }
    else if(n.k==='frost'){ g.add(model('rfrost0',[['cyl','#e8d8d0',0,.05,0,3,.06,3],['rock','#9a4a30',1.2,.3,-.6,1,.7,.9]])); glow=model('rfrost',[['cone','*#f4fbff',0,.5,0,.6,1,.6],['cone','*#dff0ff',.6,.35,.3,.44,.7,.44],['cone','*#ffffff',-.5,.4,-.3,.5,.8,.5],['sph','*#f4fbff',.1,.2,.7,.5,.3,.5]]); }
    else if(n.k==='gem'){ g.add(model('rgem0',[['rock','#7a3a28',0,.4,0,2,.9,1.7]])); glow=model('rgem',[['cone','*#ff9a5c',0,1.2,0,.5,1.6,.5],['cone','*#ffb04a',.5,1,.2,.36,1.1,.36,0,-.4],['cone','*#ff7a4a',-.4,1,-.2,.4,1.2,.4,0,.4]]); }
    else glow=model('rdune',[['sph','#d8744a',0,.3,0,2.4,1.1,2],['sph','#c8603c',.8,.25,.6,1.4,.7,1.2],['sph','*#ffd0a8',-.2,.8,.1,.16,.16,.16]]);
    g.add(glow); g.rotation.y=hash(i,99)*6.28; at(g,n.x,n.z); seaN.push({g,glow,i}); });
  if(MD&&MD.lander){ const o=statObj('lander',6,6); o.userData.hardR=.32; at(o,9,-9,.1); }
  rover=model('rrover',[['box','#f4f1ea',0,.55,0,1.5,.3,2.5],['box','#d8452f',0,.72,0,1.56,.06,2.56],['box','#f4f1ea',0,.8,1.05,1.3,.34,.4],['box','#3a4454',0,.95,-.75,1.2,.6,.12],['box','*#ffd98a',-.45,.72,1.27,.26,.16,.04],['box','*#ffd98a',.45,.72,1.27,.26,.16,.04],['cyl',IR,.6,1.3,-1,.05,1.5,.05],['box','*#ffb04a',.78,1.9,-1,.34,.22,.03],...[-1,1].flatMap(e=>[-1,0,1].map(q=>['cyl','#3a3a44',e*.86,.36,q*.92,.72,.3,.72,0,1.571]))]); if(MD&&MD.rover){ const o=statObj('rover',3.2,2.6); o.userData.hardR=.32; at(o,-8,-7,.1).rotation.y=.7; }
  { const w=new T.Group(); rover.scale.setScalar(.85); w.add(rover); rover=w; w.userData.soft=1; seaG.add(w); }
  { const e=new T.Mesh(own(new T.SphereGeometry(.5,12,8)),new T.MeshBasicMaterial({color:'#9fd0ff',fog:false})); e.scale.setScalar(5); e.position.set(ORB.x-150,ORB.y+170,ORB.z-300); seaG.add(e); }
  scene.add(seaG); moonG=null; moonGn=-1; moonGrow(); }
function hop(dt){ const p=me.position,u=me.userData,red=wasUp==='mars',sp=red?Farm.marsSpeed(G):3.4; let x=keys.x,y=keys.y,n=Math.hypot(x,y),tx=0,tz=0; route=null;
  if(steed){ gone(steed); steed=null; steedKind=null; } lift=air=vy=0; if(hoverDisc) hoverDisc.visible=false;
  if(n>.05){ goal=null; n=Math.max(1,n); const s=keys.run?sp*1.5:sp; tx=(x*Math.cos(L.yaw)-y*Math.sin(L.yaw))/n*s; tz=(-x*Math.sin(L.yaw)-y*Math.cos(L.yaw))/n*s; L.yaw-=x/n*dt*.6; }
  else if(goal){ const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz); if(d<Math.max(.6,goal.reach)){ const f=goal.done; goal=null; if(f) f(); } else { const s=Math.min(sp,d*1.5+.4); tx=dx/d*s; tz=dz/d*s; } }
  const gh=(x,z)=>Math.max(moonH(x,z),offTop(x,z,FL.h)), g0=gh(p.x,p.z), up=FL.h>g0+.03, k=1-Math.exp(-dt*(up?.9:red?3.5:7)); FL.vx=lerp(FL.vx,tx,k); FL.vz=lerp(FL.vz,tz,k); // 떠 있는 동안에는 방향을 조금만 바꿀 수 있다
  let nx=p.x+FL.vx*dt,nz=p.z+FL.vz*dt; const d=Math.hypot(nx-ORB.x,nz-ORB.z),R=Farm.landReach(G,wasUp)+3; seaEdge=d>R; if(!edgeO||edgeO.parent!==seaG){ const g=new T.RingGeometry(.994,1,120).rotateX(-Math.PI/2); g.userData.own=1; edgeO=new T.Mesh(g,new T.MeshBasicMaterial({color:red?'#ffe0a0':'#9fe8ff',transparent:true,opacity:.6,depthWrite:false,fog:false})); edgeO.position.set(ORB.x,ORB.y-.18,ORB.z); edgeO.renderOrder=2; seaG.add(edgeO); } edgeO.scale.set(R,1,R); if(d>R){ nx=ORB.x+(nx-ORB.x)*R/d; nz=ORB.z+(nz-ORB.z)*R/d; FL.vx*=.4; FL.vz*=.4; }
  if(moonH(nx,nz)>FL.h+.35){ nx=p.x; nz=p.z; FL.vx*=-.2; FL.vz*=-.2; } p.x=nx; p.z=nz; offPush(p,FL.h); const g1=gh(p.x,p.z);
  FL.vy-=(red?9:2.6)*dt; FL.h+=FL.vy*dt; if(FL.h<=g1){ if(FL.vy<-1.5) on.jump&&on.jump(false); FL.h=g1; FL.vy=0; } p.y=ORB.y+FL.h;
  const m=Math.hypot(FL.vx,FL.vz); if(!red&&fpI&&g1<.05&&FL.h<=g1+.03&&(fpD+=m*dt)>.55){ fpD=0; const sd=fpN%2?.16:-.16, c=Math.cos(me.rotation.y), sn=Math.sin(me.rotation.y); fpI.setMatrixAt(fpN%140,FPM.compose(FPV.set(p.x+c*sd,ORB.y-.238,p.z-sn*sd),FPQ.setFromAxisAngle(UP,me.rotation.y),FPS)); fpN++; fpI.instanceMatrix.needsUpdate=true; }
  if(m>.15){ let a=Math.atan2(FL.vx,FL.vz)-me.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); me.rotation.y+=a*Math.min(1,dt*6); }
  if(u.pose){ u.pose(dt,red?0:FL.h>g1+.03?0:m,!red&&FL.h>g1+.03?'air':'',armed,chop); u.body.position.set(0,red?.62:0,red?-.1:0); } u.body.rotation.x=u.body.rotation.z=0; if(armed>0) armed-=dt;
  if(red&&trailP&&!calm){ const U=trailP.userData, P=trailP.geometry.attributes.position, a=P.array; if(m>1.5&&FL.h<=g1+.05&&(U.t+=dt)>.06){ U.t=0; const j=U.i++%U.age.length, sn=Math.sin(me.rotation.y), cs=Math.cos(me.rotation.y), e=(j%2?.7:-.7); a[j*3]=p.x-sn*1.3+cs*e; a[j*3+1]=p.y+.15; a[j*3+2]=p.z-cs*1.3-sn*e; U.age[j]=0; } for(let j=0;j<U.age.length;j++){ if(U.age[j]>1.4){ a[j*3+1]=-9999; continue; } U.age[j]+=dt; a[j*3+1]+=dt*.7; a[j*3]+=dt*1.2; } P.needsUpdate=true; }
  if(red&&rover){ rover.position.copy(p); rover.rotation.y=me.rotation.y; rover.position.y+=Math.sin(tick*30)*.012*Math.min(1,m/3); }
  moonGrow(); for(const n of seaN) n.glow.visible=Farm.landReady(G,n.i,wasUp); for(const f of seaF){ if(calm) continue; if(f.spin) f.o.rotation.y=tick*.02;
    else if(f.devil){ f.o.position.set(ORB.x+Math.cos(tick*.03+f.ph)*f.R,ORB.y-.25,ORB.z+Math.sin(tick*.041+f.ph*2)*f.R); f.o.rotation.y=tick*3; f.o.children.forEach((q,j)=>{ q.position.x=Math.sin(tick*1.7+j)*.5*j; }); }
    else if(f.storm){ f.o.material.rotation=Math.sin(tick*.04+f.ph)*.25; f.o.position.y=f.y0+Math.sin(tick*.07+f.ph)*6; }
    else if(f.dust){ const P=f.o.geometry.attributes.position, a=P.array, gu=.5+.5*Math.sin(tick*.16); for(let i=0;i<a.length;i+=3){ a[i]+=dt*(8+gu*16+(i%7)); a[i+2]+=dt*(2+(i%5)); if(a[i]>p.x+45) a[i]-=90; else if(a[i]<p.x-45) a[i]+=90; if(a[i+2]>p.z+45) a[i+2]-=90; else if(a[i+2]<p.z-45) a[i+2]+=90; } P.needsUpdate=true; f.o.material.opacity=.2+.5*gu; } } for(const q of portO) q.o.rotation.y=tick*.8; }
function sink(dt){ const q=fxD; q.t+=dt; q.r.position.y-=dt*(.4+q.t*1.6); q.r.rotation.z=Math.min(.22,q.t*.15); if(q.t>2){ fxD=null; q.done(); if(!PN()){ me.visible=true; q.r.position.y=-2.2; q.r.rotation.z=0; } } }
// 정거장에서는 머리에 유리 헬멧을 쓴다 (머리뼈가 앞으로 기울어 있어 그만큼 되돌려 붙인다)
let helmGeo=null, helmMat=null;
function helm(on){ const b=me&&me.getObjectByName('Head'); if(!b) return; let h=b.getObjectByName('helm'); if(!on){ if(h) b.remove(h); return; } if(h) return;
  helmGeo=helmGeo||new T.SphereGeometry(.5,20,14); helmMat=helmMat||new T.MeshLambertMaterial({color:'#dff4ff',transparent:true,opacity:.22,depthWrite:false});
  h=new T.Group(); h.name='helm'; const g=new T.Mesh(helmGeo,helmMat); g.scale.setScalar(1.22); g.renderOrder=5; h.add(g,model('helmring',[['tor',WH,0,-.5,0,.8,.8,1.2,0,0,1.571]])); h.position.set(0,.34,-.19); h.rotation.x=-.5; b.add(h); }
function drift(dt){ const p=me.position,u=me.userData,ox=p.x,oz=p.z; let x=keys.x,y=keys.y,n=Math.hypot(x,y),tx=0,tz=0; route=null;
  if(steed){ gone(steed); steed=null; steedKind=null; } lift=air=vy=0; if(hoverDisc) hoverDisc.visible=false;
  if(n>.05){ goal=null; n=Math.max(1,n); const s=(keys.run?4.2:2.8)*(shipOn&&wasUp==='orb'?3:1); tx=(x*Math.cos(L.yaw)-y*Math.sin(L.yaw))/n*s; tz=(-x*Math.sin(L.yaw)-y*Math.cos(L.yaw))/n*s; L.yaw-=x/n*dt*.6; }
  else if(goal){ const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz); if(d<Math.max(.6,goal.reach)){ const f=goal.done; goal=null; if(f) f(); } else { const s=Math.min(2.8,d*1.2+.4); tx=dx/d*s; tz=dz/d*s; } }
  // 미는 동안에는 천천히 빨라지고, 손을 떼도 한참 떠간다
  const k=1-Math.exp(-dt*(n>.05||goal?1.8:.3)); FL.vx=lerp(FL.vx,tx,k); FL.vz=lerp(FL.vz,tz,k);
  const nx=p.x+FL.vx*dt,nz=p.z+FL.vz*dt,deep=DEEP(); let out=false;
  if(deep){ const d=Math.hypot(nx-ORB.x,nz-ORB.z),R=Farm.seaReach(G)+3,e=d>R?R/d:1; p.x=ORB.x+(nx-ORB.x)*e; p.z=ORB.z+(nz-ORB.z)*e; if(e<1){ FL.vx*=.4; FL.vz*=.4; } out=!inOrb(p.x,p.z);
    seaEdge=e<1; if(Farm.seaAir(G,out,dt)){ const [x,z]=orbAt(Farm.OCORE); p.x=x+1.2; p.z=z+1.2; FL.vx=FL.vz=0; goal=null; out=false; } seaTick(); }
  else if(Farm.orbOut(G)){ const d=Math.hypot(nx-ORB.x,nz-ORB.z),R=Farm.orbReach(G),e=d>R?R/d:1; shipOn=!inOrb(nx,nz)&&Farm.mods(G,'hangar')>0; if(podO){ podO.visible=shipOn; podO.position.set(p.x,p.y-.5,p.z); podO.rotation.y=me.rotation.y; } p.x=ORB.x+(nx-ORB.x)*e; p.z=ORB.z+(nz-ORB.z)*e; if(e<1){ FL.vx*=.4; FL.vz*=.4; } seaEdge=e<1; out=!inOrb(p.x,p.z); for(const n of seaN){ n.glow.visible=Farm.orbReady(G,n.i); n.glow.rotation.y=tick; if(!calm) n.b.rotation.y+=dt*.12; } }
  else if(inOrb(nx,nz)){ p.x=nx; p.z=nz; } else if(inOrb(nx,p.z)){ p.x=nx; FL.vz*=-.45; } else if(inOrb(p.x,nz)){ p.z=nz; FL.vx*=-.45; } else { FL.vx*=-.45; FL.vz*=-.45; }
  if(offPush(p,FL.h)&&!(deep||Farm.orbOut(G))&&!inOrb(p.x,p.z)){ p.x=ox; p.z=oz; FL.vx=FL.vz=0; } // 돔 안에서는 밀려도 벽 밖으로 나가지 않는다
  FL.vy+=(.9-FL.h)*.5*dt; FL.vy*=Math.exp(-dt*.5); FL.h+=FL.vy*dt; if(FL.h<.15){ FL.h=.15; FL.vy=Math.abs(FL.vy)*.5; } { const hi=out?5:2.5; if(FL.h>hi){ FL.h=Math.max(hi,FL.h-dt*3); FL.vy=-Math.abs(FL.vy)*.5; } }
  p.y=ORB.y+FL.h+(calm?0:Math.sin(tick*.9)*.06); const m=Math.hypot(FL.vx,FL.vz); if(m>.15){ let a=Math.atan2(FL.vx,FL.vz)-me.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); me.rotation.y+=a*Math.min(1,dt*4); }
  if(u.pose){ u.pose(dt,0,'air',armed,chop); u.body.position.set(0,0,0); } u.body.rotation.x=lerp(u.body.rotation.x,Math.min(out?1.35:.95,m*(out?.5:.3)),1-Math.exp(-dt*3)); u.body.rotation.z=calm?0:Math.sin(tick*.6)*.08; if(armed>0) armed-=dt;
  for(const r of rackO){ const s=PS().r[r.i]; if(!s) continue; r.q.scale.setScalar(.25+.6*s.g); r.f.visible=s.g>=1; r.f.rotation.y=tick; } for(const q of portO) q.o.rotation.y=tick*.8; if(cargoO) cargoO.rotation.y=tick*.09; if(satO){ satO.rotation.y=tick*.12; satO.position.y=ORB.y+13+Math.sin(tick*.2)*1.5; } }
const SUBP=()=>[['sph','#f0b83c',0,1.5,0,5.6,2.8,2.8],['cyl','#f0b83c',-.3,3,0,1.2,.9,1.2],['cyl',IR,-.3,3.7,0,.16,.8,.16],['sph','*#9fe8ff',1.7,1.7,0,1.5,1.5,2.2],['cone','#d8452f',-3.1,1.5,0,1.6,1.2,1.6,0,1.571],['box','#d8452f',-2.4,2.6,0,.9,.8,.14]];
// 밤하늘: 정거장을 띄우면 밝은 점이 하늘을 가로지르고, 달 기지를 세우면 달에 불빛이, 화성에 닿으면 붉은 별이 뜬다
let skyL=null;
function skyLights(){ const on=G&&!ALOFT()&&uni.night.value>.25&&(G.orb||G.moon||G.mars); if(!on){ if(skyL) skyL.visible=false; return; }
  if(!skyL){ const cv=document.createElement('canvas'), cx=cv.getContext('2d'); cv.width=cv.height=32; const gr=cx.createRadialGradient(16,16,0,16,16,16); gr.addColorStop(0,'#fff'); gr.addColorStop(.3,'rgba(255,255,255,.7)'); gr.addColorStop(1,'rgba(255,255,255,0)'); cx.fillStyle=gr; cx.fillRect(0,0,32,32); const tx=new T.CanvasTexture(cv);
    skyL=new T.Group(); for(const [c,w] of [['#eaf4ff',14],['#ffd98a',5],['#9fe8ff',4],['#ffd98a',4],['#ff8a5c',11]]){ const sp=new T.Sprite(new T.SpriteMaterial({map:tx,color:c,transparent:true,depthWrite:false,fog:false})); sp.scale.setScalar(w); skyL.add(sp); } scene.add(skyL); }
  skyL.visible=true; const C=skyL.children, o=Math.min(1,(uni.night.value-.25)*2.5), M=uni.moon.value, at=(sp,x,y,z,show)=>{ sp.visible=!!show&&y>.03; sp.position.set(cam.position.x+x*700,cam.position.y+y*700,cam.position.z+z*700); sp.material.opacity=o; };
  const t=tick*.02, sx=Math.cos(t), sz=Math.sin(t)*.8, n=Math.hypot(sx,.75,sz); at(C[0],sx/n,.75*Math.sin(t*.5)**2/n+.12,sz/n,G.orb);
  at(C[1],M.x+.008,M.y+.006,M.z,G.moon); at(C[2],M.x-.011,M.y-.004,M.z,G.moon&&Farm.mods(G,0,'moon')>4); at(C[3],M.x+.002,M.y-.012,M.z,G.moon&&Farm.mods(G,0,'moon')>8); at(C[4],-.52,.42,.74,G.mars); }
function siteModel(k,l){ const g=new T.Group(),lk=k==='lake',il=k==='isle';
  if(k==='lift'){ if(!l) return put(g,'sign',0,0,.2,.8),g; const H=l>2?560:l>1?60:0, AN=[0,2.094,4.189].map(a=>[Math.cos(a)*6.4,Math.sin(a)*6.4]);
    g.add(model('liftB'+l,()=>[['cyl','#9aa3ad',0,.25,0,17,.5,17],['cyl','#6d7681',0,.55,0,13,.12,13],['tor',NEO,0,.62,0,14,14,1.4,0,0,1.571],['tor','#dfe6f2',0,.62,0,16.4,16.4,1.2,0,0,1.571],
      ...AN.flatMap(([x,z],i)=>[['box','#6d7681',x,1.2,z,2.4,2.4,2.4,-i*2.094],['box','#d8452f',x,2.5,z,2.6,.24,2.6,-i*2.094],['cyl',IR,x,3,z,1.2,1,1.2,0,0,1.571],['sph',l>1?'*#9fe8ff':'#8a93a3',x,3.9,z,.5,.5,.5]]),
      ['cyl','#8a93a3',0,1.5,0,4.4,2,4.4],['cyl','#dfe6f2',0,2.7,0,5,.4,5],['cyl','*#ffd98a',0,1.6,0,4.44,.5,4.44],
      ...(l<3?[['box',IR,-5.5,5,-4,.5,10,.5],['box','#f0a04a',-3.4,9.8,-2.5,5.6,.4,.5,.62],['box',IR,-1.4,8.6,-1,.08,2.4,.08],['box','#c9955a',4.6,1,-4.2,1.5,1,1.5],['box','#c9955a',5.6,.9,-2.6,1.1,.8,1.1],['cyl','#dfe6f2',3.6,1.1,4.6,2,1.2,2,0,0,1.571]]:[]),
      ...(H?[['cyl','#c9d2da',0,3+H/2,0,.7,H,.7],['cyl','*#9fe8ff',0,3+H/2,0,.3,H,.3],...[0,2.094,4.189].flatMap(a=>[['cyl','#8a93a3',Math.cos(a)*1.1,3+H/2,Math.sin(a)*1.1,.22,H,.22]]),...[...Array(l>2?26:4)].map((_,i)=>['tor',i%2?'*#ffd98a':'#dfe6f2',0,9+i*(l>2?21:13),0,2.8,2.8,1.6,0,0,1.571]),...AN.flatMap(([x,z],i)=>[...Array(5)].map((_,q)=>['box','#8a93a3',x*(1-(q+.5)/5*.83),3.6+(q+.5)*4.4,z*(1-(q+.5)/5*.83),.2,4.6,.2,-i*2.094,.24]))]:[]),
      ...(l>2?[['cyl','#f4f1ea',0,4.6,0,9,3,9],['cyl','*#9fe8ff',0,4.9,0,9.06,1,9.06],['cyl','#d8452f',0,6.2,0,9.4,.3,9.4],['dome','#dfe6f2',0,6.3,0,9,2.4,9],['box','#dfe6f2',0,1.5,6.2,3,2,4.4],['box','*#ffd98a',0,1.6,8.42,2,1.2,.06],['box','#8a93a3',0,.75,9.6,3.4,.3,2.6],...ring(10,7.6,(x,z)=>['sph','*#8ff5e0',x,.75,z,.3,.3,.3])]:[])]));
    if(l>2){ const mk=(n,c)=>model(n,[['sph','#f4f1ea',0,0,0,4.6,3.4,4.6],['cyl','*#9fe8ff',0,.2,0,4.5,.9,4.5],['cyl',c,0,-.9,0,4,.3,4],['cyl',c,0,1.2,0,3.4,.3,3.4],['cyl','#59646f',0,1.9,0,1.6,.8,1.6],['cyl','#59646f',0,-1.7,0,1.6,.6,1.6],['sph','*#ffd98a',0,2.5,0,.5,.5,.5]]), cg=new T.Group(), car=mk('liftcar','#d8452f'), pod=mk('liftpod','#2f8fae'); car.position.y=9.6; cg.add(car); cg.position.y=.6; pod.scale.setScalar(.7); pod.position.y=40; g.add(cg,pod); g.userData.rocket=cg; g.userData.flame=new T.Group(); g.userData.pod=pod; }
    g.scale.setScalar(.72); return g; }
  if(k==='grove'||k==='calm'||k==='memorial'){ if(!l) return put(g,'sign',0,0,.2,.8),g; const [a,b]=World.SITES[k], y0=siteY(k), hy=(x,z)=>height(a+x,b+z)-y0, dry=(x,z)=>height(a+x,b+z)>SEA+.4&&!World.hot(a+x,b+z), lite=LITE?.55:1;
    const scatter=(n,R,r0,seed,f)=>{ for(let i=0;i<n;i++){ const t=hash(i,seed)*6.283,r=r0+Math.sqrt(hash(i,seed+1))*(R-r0),x=Math.cos(t)*r,z=Math.sin(t)*r; if(dry(x,z)) f(x,z,i); } };
    if(k==='memorial'){ g.add(model('memorial',[['cyl','#a9a3a6',0,.2,0,9,.4,9],['cyl','#c9c3c6',0,.55,0,7,.3,7],['cyl','#e0dad4',0,.85,0,5,.3,5],['tap','#ece6df',0,4.2,0,1.6,6.6,1.6],['cyl','#d9a94a',0,7.6,0,1.5,.2,1.5],['sph','*#ffd98a',0,8.5,0,1.3,1.3,1.3],['tor','*#ffe9a0',0,8.5,0,2.6,2.6,1,0,0,1.571],
        ['cyl','#8a8698',3,1.5,0,.8,1,.8],['sph','#4f9be0',3,2.7,0,1.5,1.5,1.5],['sph','#5fa84a',3.2,2.9,.3,1,1,1],['cyl','#8a8698',-3,1.5,0,.8,1,.8],['sph','#d6d3e0',-3,2.6,0,1.3,1.3,1.3],['sph','#aeabc0',-2.8,2.8,.3,.5,.4,.5],['cyl','#8a8698',0,1.5,3,.8,1,.8],['sph','#d27a4a',0,2.6,3,1.3,1.3,1.3],['sph','#a8502c',.25,2.8,3.3,.6,.5,.6],['cyl','#8a8698',0,1.5,-3,.8,1,.8],['sph','#2a86a8',0,2.6,-3,1.3,1.3,1.3],['sph','*#9fe8ff',.2,2.9,-2.7,.4,.4,.4],
        ...ring(8,4,(x,z)=>['cyl','#6d5a4c',x,1.3,z,.16,.9,.16]),...ring(8,4,(x,z)=>['sph',LIT,x,1.85,z,.3,.3,.3])])); put(g,'hut',6.5,3,-.8,.8); return g; }
    const tp=[], gp=[], fp=[];
    if(k==='grove'){ const R=[0,20,34,50][l];
      g.add(model('grove'+l,[['cyl','#dfe6f2',0,1.2,0,1.6,2.4,1.6],['cyl','#8a93a3',0,2.45,0,1.8,.16,1.8],['sph','*#bfe8ff',0,3.2,0,1.5,1.3,1.5],['box','#8a93a3',1.8,.3,.5,2.4,.24,.24],['cyl','#7a6a58',4.5,.04,1,7.6,.3,5.8],['cyl','*#6fc8f0',4.5,.2,1,6.8,.06,5],['cyl','#bfeaff',4.8,.22,.8,3.4,.05,2.2],['rock','#a49c96',7.6,.4,2.6,1.2,.8,1],['rock','#a49c96',1.6,.35,3.2,.9,.6,.8],...(l>1?[['cyl','#7a6a58',-7,.04,-5,6,.3,4.6],['cyl','*#6fc8f0',-7,.2,-5,5.2,.06,3.8],['box','#c9955a',-2.6,.5,-2.4,1.6,1,1.2],['box','#8a5d3b',-2.6,1.05,-2.4,1.7,.1,1.3]]:[])])); put(g,'tent',-3.4,2.8,.6,1.2); if(l>1) put(g,'house',-6,4,1,1.3); if(l>2){ put(g,'shouse',7,-6,-.6,1.5); put(g,'well',2.6,-3.4,0,1.1); }
      scatter(Math.round([0,16,40,80][l]*lite),R,7,301,(x,z,i)=>tp.push([x,z,1.2+hash(i,303)*1,hy(x,z)])); scatter(Math.round(260*l*lite),R,3,305,(x,z,i)=>(i%6?gp:fp).push([x,z,i%6?.6+hash(i,307)*.7:.8+hash(i,308)*.5,hy(x,z)+.02])); }
    else { for(let j=0;j<l;j++){ const [x,z]=[[5,1],[-6,4],[1,-7]][j], w=j?4.4:5.6; g.add(model('spa'+j,[['cyl','#4a4048',0,.05,0,w+1,.36,w*.8+1],['cyl','*#7fe8e0',0,.25,0,w,.06,w*.8],['cyl','#c8fff4',.3,.27,-.2,w*.5,.05,w*.4],...ring(7,w*.5+.3,(p,q,i)=>['rock',i%2?'#5a5058':'#3a3038',p,.3,q*.8,.9,.6,.8]),...[0,1,2].flatMap(i=>[['sph','#ffffff',-.6+i*.6,1.3+i*.7,.2*i,.9-i*.2,.6-i*.12,.9-i*.2],['sph','#f4f4f4',.4-i*.3,1.7+i*.7,-.3,.6-i*.12,.4-i*.1,.6-i*.12]])])).position.set(x,hy(x,z),z); }
      put(g,'tent',-2.6,-1.6,.5,1.2); if(l>1){ g.add(model('spadike',ring(9,11,(x,z,i)=>['box',i%2?'#b8583a':'#a8502c',x,.5,z,3.4,1,1.2,-(i/9*6.283)+1.571]))); put(g,'house',-8,-3,1,1.3); } if(l>2){ if(MD&&MD.onsen){ const o=statObj('onsen',7,5); o.position.set(8,hy(8,-5),-5); o.rotation.y=-.6; g.add(o); } else put(g,'shouse',8,-5,-.6,1.5); put(g,'house',3,7,2.4,1.3); g.add(model('spalamp',ring(6,8,(x,z)=>['cyl','#6d5a4c',x,.9,z,.14,1.8,.14]).concat(ring(6,8,(x,z)=>['sph',LIT,x,1.95,z,.34,.34,.34])))); }
      if(l>1) scatter(Math.round([0,0,10,24][l]*lite),32,12,311,(x,z,i)=>tp.push([x,z,1.1+hash(i,313)*.8,hy(x,z)])); scatter(Math.round(120*l*lite),10+l*8,3,315,(x,z,i)=>(i%7?gp:fp).push([x,z,i%7?.6+hash(i,317)*.6:.8+hash(i,318)*.4,hy(x,z)+.02])); }
    if(tp.length) g.add(...groveI(tp)); if(gp.length) g.add(sprigs('tuft',gp,['#8fd468','#74c052','#a8e07a','#c4dc78'],0)); if(fp.length) g.add(sprigs('bloom',fp,['#ffd98a','#ff9fd0','#ffffff','#ff8a6a'],0)); return g; }
  if(k==='moon'||k==='mars'){ const Lv=Math.floor(l),red=k==='mars'; if(!Lv) return put(g,'sign',0,0,.2,.8),g; g.add(model(k+'base'+(Lv>3),[['cyl','#9aa3ad',0,.25,0,9,.5,9],['cyl','#6d7681',0,.52,0,4.6,.06,4.6],...[[-3.6,-2.6],[-3.6,2.6]].flatMap(([x,z])=>[['box',IR,x,3,z,.3,6,.3],['box',IR,x+.9,5.8,z,2,.24,.24]]),['box',IR,-3.6,3.2,0,.24,.24,5.2],...ring(6,4.1,(x,z)=>['sph',Lv>3?(red?'*#ffb04a':'*#9fe8ff'):'#c8503c',x,.7,z,.3,.3,.3])]));
    if(Lv>1&&l===Lv){ const r=new T.Group(), b=red?model('rship',[['cyl',WH,0,3.4,0,2.2,5.6,2.4],['cone','#d8452f',0,7.4,0,2.2,2.4,2.2],['cyl','#d8452f',0,3.4,0,2.3,.5,2.5],['cyl','*#9fe8ff',0,5,1.05,.8,.1,.8,0,0,1.571],...[0,2.094,4.189].map(a=>['box','#d8452f',Math.sin(a)*1.5,1.4,Math.cos(a)*1.5,.24,2.8,1.6,a]),['cyl',IR,0,.4,0,1.6,.8,1.9]]):MD&&MD.shuttle?statObj('shuttle',6.5,9):model('mship',[['cyl',WH,0,2.6,0,2,5.2,2],['cone',WH,0,6,0,2,1.8,2],['box','#d8452f',0,1,0,5,1.4,.3]]), f=model('flame',FLAME); if(!red){ b.rotation.x=MD&&MD.shuttle?-1.571:0; b.position.set(0,MD&&MD.shuttle?3.4:0,MD&&MD.shuttle?1.9:0); } r.add(b); if(Lv>2) r.add(model('mtank',[-1,1].flatMap(e=>[['cyl','*#7fe0a8',e*1.5,1.4,-1.2,.8,2.4,.8],['sph','*#7fe0a8',e*1.5,2.6,-1.2,.8,.8,.8]]))); r.position.y=.6; f.visible=false; r.add(f); g.add(r); g.userData.rocket=r; g.userData.flame=f; } return g; }
  if(k==='sub'){ const Lv=Math.floor(l), wy=SEA-siteY(k); if(!Lv) return put(g,'sign',0,0,.2,.8),g; const p=[]; for(let i=0;i<20;i++) p.push(['box',i%3?'#a8744a':'#c08a52',0,wy+.75,-2.4-i*.72,2.8,.14,.66,(hash(i,5)-.5)*.03]); for(let i=0;i<5;i++) for(const q of [-1.3,1.3]) p.push(['cyl','#6d4a34',q,wy-1,-3-i*3.3,.3,4.4,.3],['sph',Lv>3?'*#ffd98a':'#c8503c',q,wy+1.45,-3-i*3.3,.3,.26,.3]);
    g.add(model('subpier'+(Lv>3),p)); put(g,'tent',4.6,1.4,-.5,1.3); g.add(model('bar2',[...barrel(-3.4,.6,0,1.6),...barrel(-4.1,1.2,0,1.4)])); if(MD&&MD.pier){ const d=statObj('pier',7,4); d.position.set(0,wy-.9,-19.5); g.add(d); }
    if(Lv>1&&l===Lv){ const s0=new T.Group(), s=new T.Group(), b=MD&&MD.sub?statObj('sub',6.4,5.4):model('subm',SUBP); s.position.y=-2.2; s0.add(s); s.add(b); if(Lv>2) s.add(model('subbag',[-1,1].flatMap(e=>[['sph','*#9ff0c8',-.4,2.9,e*3,1.7,1.3,1.3],['box',IR,-.4,2.9,e*2.4,.2,.2,.8]]))); if(Lv>3) s.add(model('sublamp',[['sph','*#fff2b0',3.1,3.3,0,.8,.8,.8],['cyl',IR,2.7,3.3,0,.24,.5,.24,0,1.571]])); s0.position.set(5.4,wy,-14); s0.rotation.y=1.571; s0.userData.bob=1; g.add(s0); g.userData.subm=s; } return g; }
  if(k==='pad'){ const Lv=Math.floor(l); if(!Lv) return put(g,'sign',0,0,.2,.8),g; g.add(model('padbase',PADBASE)); g.add(model('padx'+Math.min(5,Lv),()=>[['box','#3a4048',5.2,.32,0,6,.5,2.8],['box','#59646f',8.3,.7,0,.5,1.4,4],['box','*#ffb04a',5.2,.6,0,5.6,.04,.5],
      ['box','#dfe6f2',-9.5,1.1,6.5,4.2,2.2,3],['box','#8a93a3',-9.5,2.3,6.5,4.5,.24,3.3],['box','*#9fe8ff',-9.5,1.3,8.02,3,.7,.06],['cyl',IR,-10.6,3.2,5.8,.12,1.6,.12],['cone','#dfe6f2',-10.6,4.2,5.8,1.5,.5,1.5,0,.5],['cyl',IR,-6.6,14.6,0,.1,3.4,.1],['sph','*#ff6a4a',-6.6,16.4,0,.3,.3,.3],
      ['box','#dfe6f2',-6.6,4.4,1.7,2,1.5,1.6],['box','*#ffd98a',-6.6,4.5,2.52,1.4,.6,.06],['box','#dfe6f2',-6.6,8.4,1.7,2,1.5,1.6],['box','*#9fe8ff',-6.6,8.5,2.52,1.4,.6,.06],
      ...(Lv>1?[...ring(4,3.1,(x,z)=>['box',IR,x,1.5,z,.5,1.9,.5]),...ring(4,3.1,(x,z)=>['box','#d8452f',x*.86,2.4,z*.86,.9,.3,.9]),['tor',IR,0,1.1,0,7.4,7.4,1.5,0,0,1.571],['box','#c9955a',4.6,.95,4.6,1.2,.7,1.2],['box','#c9955a',5.9,.9,3.9,.9,.6,.9]]:[]),
      ...(Lv>2?[...[[7.2,-6],[10,-4.2]].flatMap(([x,z],i)=>[['sph',WH,x,2.5,z,3,3,3],['cyl','*#9fe8ff',x,2.5,z,3.04,.3,3.04],...ring(3,1,(a,b)=>['cyl',IR,x+a,.8,z+b,.14,1.8,.14]),['cyl',IR,x,4.2,z,.2,.5,.2]]),['box',IR,5.2,.9,-4.4,4.2,.16,.16,.72],['box',IR,3.6,.9,-2.5,.16,.16,2.2],['cyl','#f0a04a',12.4,1.9,-7.6,1.6,3.4,1.6],['cone','#d8452f',12.4,3.9,-7.6,1.7,.7,1.7]]:[]),
      ...(Lv>3?[['box','#dfe6f2',-3.6,8.5,0,4.4,.9,1.1],['box','*#9fe8ff',-3.6,8.6,.57,3.6,.4,.04],['box',IR,-3.6,7.9,0,4.4,.12,1.2],['box','#d8452f',-1.5,8.5,0,.5,1.3,1.5],['box',IR,-3.6,5.2,0,3,.2,.4],['box',IR,-2.2,5.2,0,.3,.2,1.4]]:[]),
      ...(Lv>4?[...[[7.5,7],[-1.5,9.5],[9.5,1.5]].flatMap(([x,z],i)=>[['cyl',IR,x,4.6,z,.2,9.2,.2],['box','#59646f',x,9.4,z,1.6,.8,.5,-Math.atan2(z,x)+1.571],['box','*#fff6d0',x-x*.03,9.4,z-z*.03,1.4,.6,.4,-Math.atan2(z,x)+1.571]]),['sph','#ffffff',2.4,.9,1.6,1.6,.9,1.4],['sph','#f4f4f4',-1.8,.8,2.4,1.3,.8,1.2],['sph','#ffffff',1.2,.7,-2.6,1.2,.7,1.2],...ring(8,5.1,(x,z)=>['sph','*#8ff5e0',x,.75,z,.24,.24,.24])]:[])])); if(MD&&MD.padtower){ const t=statObj('padtower',13,13); t.position.set(-6.6,.5,0); g.add(t); } if(Lv>1&&l===Lv){ const r=MD&&MD.rocket?rocket3(Lv):model('rocket'+Lv,()=>rocketParts(Lv)),f=model('flame',FLAME); r.position.y=.6; f.visible=false; r.add(f); g.add(r); g.userData.rocket=r; g.userData.flame=f; } return g; }
  if(k==='bridge'){ if(!l) return put(g,'sign',0,0,-1.2,1.1),g; const p=[]; for(let i=0;i<44;i++) p.push(['box',i%3?'#a8744a':'#c08a52',2.6+i*.68,-.02,0,.62,.12,2.7,0,0,(hash(i,3)-.5)*.02]); for(let i=0;i<8;i++) for(const q of [-1.3,1.3]) p.push(['cyl','#6d4a34',3+i*4.1,-1.6,q,.3,5,.3],['box','#8a5d3b',4.9+i*4.1,.78,q,4.2,.1,.1],['sph','#c8503c',3+i*4.1,.98,q,.3,.25,.3]); g.add(model('bridge',p)); return g; }
  if(!l){ put(g,'sign',0,0,.2,.8); if(il){ put(g,'boat',-7,9,.7,1); } return g; }
  if(k==='light'){ put(g,'lighthouse',0,0,0,1.25); put(g,'house',4.5,1,-.6,1.1); return g; } if(k==='obs'){ put(g,'obs',0,0,0,1.5); return g; }
  if(il){ harbor(g,l); return g; }
  put(g,'tent',-2.6,-1.6,.5,1.35); put(g,'fire',0,.6,0,1); g.add(model('bar2',[...barrel(1.6,-1.2,0,1.6),...barrel(2.3,-1,0,1.4)]));
  if(k==='cave') put(g,'mine',3.8,3.4,2.6,1.1); if(k==='plain'){ put(g,'pen',4.4,1.6,.2,1.7); for(const [x,z] of [[4,1.3],[5,2.1]]){ const q=sheep(); q.position.set(x,0,z); g.add(q); herd.push(q); } }
  if(lk){ for(const [x,z,y] of [[7,4,-1.6],[7,-3,1.1]]){ const p=put(g,'pier',x,z,1.57,1.3,-3.65-siteY(k)); p.rotation.y=1.57; } for(const [x,z,a] of [[20,-1,.5],[27,10,-.6],[16,13,2]]) put(g,'boat',x,z,a,1.25,SEA-siteY(k)).userData.bob=1; }
  if(l>1){ put(g,'house',-5,2.6,1,1.5); put(g,k==='valley'?'shouse':'house',4.2,-4.2,-.5,1.5); put(g,'tent',.8,-5,0,1.2); }
  if(l>2){ put(g,'shouse',-5.2,-4.6,.7,1.9); put(g,'mill',7.6,-1.6,-.6,1.9); put(g,'well',-1.4,3.4,0,1.2); }
  return g; }
const siteY=k=>height(...World.SITES[k]);
// 곁에 온 것만 세워 두고, 멀어지면 치운다
const slow4=[0]; let bigs=null;
const heart=()=>model('heart',[['sph','*#ff6f91',-.1,.07,0,.24,.24,.14],['sph','*#ff6f91',.1,.07,0,.24,.24,.14],['cone','*#ff6f91',0,-.12,0,.36,.3,.14,0,0,3.1416]]);
const PETM={horse,camel:()=>deer('camel'),rein:()=>deer('whiterein'),hog:()=>{ const o=MD&&MD.boar?boar3():beast('boar'); o.userData.size=.62; return o; },newt:()=>{ const o=beast('lizard'); o.userData.size=1.2; return o; },
  turtle:()=>{ const o=new T.Group(); o.add(model('nturtle',NM.turtle)); o.userData.size=.95; return o; },
  swan:()=>model('swan',[['sph','#ffffff',0,.3,0,.9,.5,.56],['sph','#f4f4f0',-.42,.42,0,.4,.3,.3,0,.5],['cyl','#ffffff',.36,.62,0,.13,.6,.13,0,-.35],['cyl','#ffffff',.5,.96,0,.12,.3,.12,0,-1.2],['sph','#ffffff',.62,1.0,0,.22,.18,.18],['cone','#f08a2c',.78,.98,0,.09,.2,.09,0,-1.571],['sph','#20160f',.66,1.04,.08,.04,.04,.03],['sph','#20160f',.66,1.04,-.08,.04,.04,.03],['sph','#f4f4f0',-.05,.42,.26,.6,.3,.12,.15],['sph','#f4f4f0',-.05,.42,-.26,.6,.3,.12,-.15]])};
const petSize=k=>{ if(Farm.RIDE[k]) return 1; const s=G.pet[k]; return .7+.1*(s&&s.lv||3); }, PETHOME=k=>{ const i=Object.keys(Farm.PET).indexOf(k); return [-9+i*3,18.5]; }; // 농장 앞마당. 들어서는 자리와 카메라를 가리지 않게 조금 떨어뜨린다
function petModel(k){ const o=PETM[k](); o.userData.size=(o.userData.size||1); return o; }
ART.board=()=>[['cyl','#6d4a34',-.5,.6,0,.11,1.3,.11],['cyl','#6d4a34',.5,.6,0,.11,1.3,.11],['box','#e2c088',0,1.1,0,1.4,.8,.08],['box','#8a5d3b',0,1.1,.045,1.1,.05,.02],['box','#8a5d3b',0,.95,.045,.9,.04,.02],['box','#8a5d3b',0,1.25,.045,.7,.04,.02],['roof','#b85a3c',0,1.62,0,1.7,.3,.5]];
function settle(x,z){
  for(const k in Farm.PET){ const tm=Farm.tamed(G,k),at=tm?PETHOME(k):Farm.petAt(k),key='pet'+k,o=marks.get(key),d=Math.hypot(at[0]-x,at[1]-z),show=d<100&&!(tm&&steedKind===k),lv=tm?G.pet[k].lv:0;
    if(show&&(!o||o.userData.lv!==lv)){ if(o) drop(key); const m=petModel(k); m.position.set(at[0],height(at[0],at[1]),at[1]); m.scale.setScalar(m.userData.size*(tm?petSize(k):1)); Object.assign(m.userData,{pet:k,lv,box:[at[0]-2.4,at[0]+2.4,at[1]-1.6,at[1]+1.6],to:at,wait:hash(at[0],3)*3,ph:0,kind:k});
      if(!tm){ const h=heart(); h.position.y=k==='swan'||k==='turtle'||k==='hog'||k==='newt'?1.5:2.1; h.scale.setScalar(1/m.scale.x); h.userData.heart=1; m.add(h); } scene.add(m); marks.set(key,m); }
    else if(o&&!show) drop(key); }
  Farm.SIGN.forEach((p,i)=>{ const key='sg'+i,o=marks.get(key),d=Math.hypot(p[0]-x,p[1]-z),read=!!G.done[key];
    if(d<120&&(!o||o.userData.read!==read)){ if(o) drop(key); const m=new T.Group(); m.add(model('board',ART.board)); if(!read){ const q=model('bang',[['box','*#ffd54a',0,.2,0,.16,.5,.16],['sph','*#ffd54a',0,-.2,0,.2,.2,.2]]); q.position.y=2.5; q.userData.heart=1; m.add(q); } m.position.set(p[0],height(p[0],p[1])-.05,p[1]); m.rotation.y=Math.atan2(-p[0],10-p[1])+Math.PI; m.userData.sign=i; m.userData.read=read; scene.add(m); marks.set(key,m); }
    else if(o&&d>135) drop(key); });
  if(!bigs){ bigs=[]; for(const [a,b,s] of [[30,262,3.4],[-44,250,2.4],[96,254,2.6]]){ const o=model('crag',ART.crag); o.position.set(a,World.surf(a,b)-1.5,b); o.scale.setScalar(s); scene.add(o); bigs.push(o); }
    const c=model('peak',[['cone','*#bfe8ff',0,2,0,1.6,5,1.6],['cone','*#e8f8ff',.9,1.2,.3,.8,2.8,.8,0,-.3],['cone','*#e8f8ff',-.8,1.1,-.2,.8,2.6,.8,0,.35]]); c.position.set(30,World.surf(30,262)+16,262); c.scale.setScalar(1.6); scene.add(c); const b=new T.Mesh(new T.CylinderGeometry(.5,2.2,150,14,1,true),new T.MeshBasicMaterial({color:'#bfe8ff',transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide})); b.position.set(30,World.surf(30,262)+92,262); scene.add(b); }
  World.nodes.forEach((n,i)=>{ const d=Math.hypot(n.x-x,n.z-z),o=wild.get(i),far=n.kind==='hard'?150:85; if(d<far&&!o){ const m=nodeModel(n.kind,i),wet=n.kind==='pearl'||n.kind==='duck'; m.position.set(n.x,(wet?SEA+.02:height(n.x,n.z)),n.z); m.rotation.y=hash(i,4)*6.28; const live=!!BEAST[n.kind]||n.kind==='crab'||n.kind==='duck'; Object.assign(m.userData,{node:i,s:0,on:false,kind:n.kind,job2:n.kind,wait:hash(i,2)*4,ph:hash(i,3)*6,to:[n.x,n.z],wet}); if(live){ const q=n.kind==='stag'?7:4.5; m.userData.box=[n.x-q,n.x+q,n.z-q,n.z+q]; } wild.set(i,add(m)); }
    else if(o&&d>far+15){ gone(o); pick.splice(pick.indexOf(o),1); wild.delete(i); } });
  for(const k in World.SITES){ const [a,b]=World.SITES[k],key='s'+k,l=(G.site[k]||0)+(k==='pad'&&G.up||k==='sub'&&G.dn||k==='moon'&&G.lu||k==='mars'&&G.ma?.5:0),o=marks.get(key),d=Math.hypot(a-x,b-z); if(d<230&&(!o||o.userData.l!==l)){ if(o) drop(key); const m=siteModel(k,l); m.position.set(a,k==='bridge'?-.75:siteY(k),b); m.userData.site=k; m.userData.l=l; scene.add(m); marks.set(key,m); m.userData.hw=hardFrom(m,m.position.y); } else if(o&&d>250) drop(key); }
  World.pois.forEach((p,i)=>{ const key='p'+i,o=marks.get(key),d=Math.hypot(p.x-x,p.z-z); if(d<110&&!o){ const m=model('r'+p.shape,RUIN[p.shape]); m.position.set(p.x,height(p.x,p.z)-.05,p.z); m.rotation.y=hash(i,8)*6.28; m.scale.setScalar(1.15); m.userData.poi=i; scene.add(m); marks.set(key,m); } else if(o&&d>125) drop(key); }); }
function drop(key){ const o=marks.get(key); o.traverse(a=>{ const q=herd.indexOf(a); if(q>=0) herd.splice(q,1); }); gone(o); marks.delete(key); }
// ---- 시대별 탈것 ----  앞은 +x, 타는 자리가 x=0. lift 앉거나 서는 높이, stand 서서 몬다
const wheel=(k,r1,x,z,make)=>{ const o=model('wh'+k,make); o.position.set(x,r1,z); o.userData.r=r1; return o; };
const spoked=(r1,c,hub,n=8)=>()=>[['tor',c,0,0,0,r1*2,r1*2,1.1],['tor',c,0,0,.02,r1*1.86,r1*1.86,1],['tor',c,0,0,-.02,r1*1.86,r1*1.86,1],['cyl',hub,0,0,0,r1*.36,.16,r1*.36,0,0,1.571],...[...Array(n/2)].map((_,i)=>['box',c,0,0,0,r1*1.86,.035,.035,0,i/n*6.283])];
const tire=(r1,c)=>()=>[['cyl','#2c2a30',0,0,0,r1*2,.17,r1*2,0,0,1.571],['cyl',c,0,0,0,r1*1.15,.19,r1*1.15,0,0,1.571],...ring(5,r1*.34,(x,y)=>['cyl','#55545c',x,y,0,.05,.2,.05,0,0,1.571])];
function rig4(parts,key,wheels,team=[]){ const o=new T.Group(); o.add(model(key,parts)); for(const w of wheels) o.add(w); for(const [q,x,z,s] of team){ q.position.set(x,0,z); q.scale.setScalar(s); o.add(q); } Object.assign(o.userData,{wheels,team:team.map(t=>t[0])}); return o; }
const RIG={
  roller:()=>({lift:.36,stand:1,o:rig4([['box','#b8824a',-.02,.31,0,1.2,.07,.66],...[-.24,-.08,.08,.24].map(z=>['box','#c9955a',-.02,.35,z,1.22,.02,.14]),['cyl','#8a5d3b',.5,.72,.24,.06,.8,.06,0,.12],['cyl','#8a5d3b',.5,.72,-.24,.06,.8,.06,0,.12],['cyl','#a8703f',.44,1.1,0,.07,.66,.07,0,0,1.571],['box',TH,.47,.72,0,.05,.1,.52],['tor',TH,.47,.95,.24,.12,.12,2,1.571],['tor',TH,.47,.95,-.24,.12,.12,2,1.571]],'roller',[-.42,0,.42].map((x,i)=>wheel('log',.14,x,0,()=>[['cyl','#8a5d3b',0,0,0,.28,.84,.28,0,0,1.571],['cyl','#d8b27a',0,0,.425,.24,.01,.24,0,0,1.571],['cyl','#d8b27a',0,0,-.425,.24,.01,.24,0,0,1.571],['box','#6d4a34',.13,0,0,.04,.05,.6],['box','#6d4a34',-.1,.09,0,.05,.04,.5]])))}),
  wagon:()=>({lift:.66,o:rig4([['box','#b5602f',-.3,.42,0,1.3,.08,.74],...[-1,1].flatMap(s=>[['box','#d08a4a',-.45,.6,s*.36,1.04,.1,.05],['box','#c47a3c',-.45,.74,s*.37,1.04,.1,.05],['cyl','#8a4a28',.06,.62,s*.36,.06,.46,.06],['cyl','#8a4a28',-.95,.62,s*.36,.06,.46,.06],['box','#8a5d3b',.72,.46,s*.24,1.3,.05,.05]]),['box','#c47a3c',-.96,.64,0,.05,.3,.72],['box','#8a5d3b',0,.56,0,.3,.1,.7],['box','#8a5d3b',1.28,.5,0,.06,.06,.54],['sph','#e2bf72',-.6,.62,.06,.66,.5,.6],['sph','#d8b05c',-.5,.78,-.1,.4,.3,.4],['sph','#f08a2c',-.3,.72,.2,.16,.14,.16],['sph','#e88420',-.78,.8,.12,.2,.16,.2]],'wagon',[-1,1].map(s=>wheel('solid',.3,-.35,s*.47,()=>[['cyl','#a8703f',0,0,0,.6,.09,.6,0,0,1.571],['tor','#6d4a34',0,0,0,.58,.58,1.4],['box','#8a5a3a',0,0,0,.1,.54,.11],['cyl','#54302a',0,0,0,.14,.16,.14,0,0,1.571]])),[[sheep(),1.12,0,1.15]])}),
  chariot:()=>({lift:.44,stand:1,o:rig4([['box','#8a4a28',-.08,.4,0,.8,.07,.72],...[...Array(9)].map((_,i)=>{ const a=(i-4)*.36; return ['box',i%2?'#c08a3a':'#b0702c',-.02+Math.cos(a)*.42,.72-Math.abs(a)*.06,Math.sin(a)*.37,.05,.6-Math.abs(a)*.12,.16,-a]; }),...[...Array(9)].map((_,i)=>{ const a=(i-4)*.36; return ['box','#e8c060',-.02+Math.cos(a)*.42,1.03-Math.abs(a)*.12,Math.sin(a)*.37,.08,.05,.17,-a]; }),['sph','#e8c060',.42,.74,0,.07,.26,.26],['sph','#c8362c',.45,.74,0,.06,.14,.14],['box','#8a5d3b',1.05,.55,0,1.5,.06,.07,0,.14],['box','#8a5d3b',1.62,.98,0,.07,.07,.5]],'chariot',[-1,1].map(s=>wheel('bronze',.38,-.1,s*.48,spoked(.38,'#c08a3a','#8a4a28',6))),[[horse(),1.6,0,.95]])}),
  coach:()=>({lift:.9,o:rig4([['box','#54302a',-.55,.5,0,2.0,.08,.5],['box','#2f5a78',-1.0,.72,0,1.1,.36,.76],['box','#3b6f92',-1.0,.9,0,1.16,.05,.82],['box','#e8c060',-1.0,.55,0,1.14,.04,.8],['box','#e8c060',-1.0,.74,.385,.5,.24,.01],['box','#2f5a78',-1.0,.74,.39,.46,.2,.01],['box','#e8c060',-1.0,.74,-.385,.5,.24,.01],['box','#a83a34',-1.28,.94,0,.3,.1,.66],['box','#a83a34',-1.48,1.1,0,.1,.34,.7],['box','#a83a34',-.68,.94,0,.24,.08,.66],['cyl','#3a3038',-1.56,1.02,0,.24,.8,.24,0,0,1.571],['box','#54302a',-.02,.74,0,.36,.08,.68],['box','#a83a34',-.02,.81,0,.34,.07,.64],['box','#54302a',.36,.6,0,.34,.05,.6,0,.45],...[-1,1].flatMap(s=>[['box',IR,.1,.98,s*.38,.07,.14,.07],['box','*#ffd98a',.1,.98,s*.38,.075,.08,.075],['cone',IR,.1,1.08,s*.38,.12,.08,.12]]),['box','#8a5d3b',1.2,.56,0,1.7,.06,.07],['box','#8a5d3b',1.9,.84,0,.07,.06,1.0]],'coach',[...[-1,1].map(s=>wheel('cb',.42,-1.1,s*.5,spoked(.42,'#a83a34','#e8c060',10))),...[-1,1].map(s=>wheel('cf',.32,.2,s*.5,spoked(.32,'#a83a34','#e8c060',8)))],[-1,1].map(s=>[horse(),1.75,s*.36,.95]))}),
  steamer:()=>({lift:.7,puff:[1.12,1.75],o:rig4([['box','#3a3038',.1,.42,0,2.3,.1,.62],['cyl','#2f6a4a',.95,.82,0,.62,1.0,.62,0,1.571],...[.5,.78,1.08,1.4].map(x=>['cyl','#d9a94a',x,.82,0,.65,.05,.65,0,1.571]),['dome','#2f6a4a',1.46,.82,0,.56,.3,.56,0,-1.571],['cyl','#3a3038',1.15,1.32,0,.18,.6,.18],['cyl','#d9a94a',1.15,1.63,0,.28,.07,.28],['sph','#d9a94a',.8,1.16,0,.2,.24,.2],['box','#8a3a30',-.12,.56,0,.5,.18,.7],['box','#a8503f',-.32,.86,0,.12,.44,.7],['box','#2f6a4a',-.75,.62,0,.7,.36,.7],['box','#d9a94a',-.75,.8,0,.74,.04,.74],['sph','#2c2a30',-.75,.82,0,.62,.3,.6],['cyl',IR,.36,.9,0,.05,.5,.05,0,.5],['tor','#54302a',.24,1.06,0,.34,.34,1.2,0,1.1,0],['sph','*#ffd98a',1.66,.84,0,.14,.16,.16],...[-1,1].map(s=>['box','#d9a94a',.55,.36,s*.46,1.2,.05,.03])],'steamer',[...[-1,1].map(s=>wheel('sb',.44,-.55,s*.48,spoked(.44,'#a83a34','#d9a94a',10))),...[-1,1].map(s=>wheel('sf',.32,1.1,s*.46,spoked(.32,'#a83a34','#d9a94a',8)))])}),
  truck:()=>({lift:.64,o:rig4([['box','#35343c',-.3,.34,0,2.7,.12,.7],['box','#d8503a',.78,.64,0,.74,.4,.86],['box','#e86a50',.78,.86,0,.7,.06,.8],['box','#d8503a',-.02,.5,0,.9,.24,.94],['box','#e8e4dc',1.16,.58,0,.04,.24,.6],['box','#c8c4bc',1.2,.38,0,.1,.12,.94],...[-1,1].flatMap(s=>[['sph','*#fff2c0',1.17,.7,s*.33,.08,.17,.17],['box','#d8503a',.74,.5,s*.44,.66,.16,.14],['box','#d8503a',-1.1,.66,s*.45,1.2,.3,.05],['box','#35343c',.4,1.06,s*.4,.05,.42,.05,0,.2],['sph','*#ff5a3c',-1.72,.56,s*.38,.05,.1,.12]]),['box','#bfe3ea',.41,1.04,0,.02,.32,.74,0,.2],['box','#35343c',.36,1.27,0,.06,.05,.86],['box','#3a3038',-.04,.64,0,.42,.1,.8],['box','#3a3038',-.28,.84,0,.1,.4,.8],['tor','#2c2a30',.26,.92,0,.32,.32,1.2,0,1.2,0],['box','#8a8780',-1.1,.5,0,1.24,.06,.9],['box','#d8503a',-1.71,.66,0,.05,.3,.94],['box','#c9955a',-.8,.7,.18,.4,.34,.4],['box','#b8824a',-.8,.88,.18,.44,.04,.44],['cyl','#e2bf72',-1.3,.74,0,.44,.8,.44,0,0,1.571],['sph','#e0362c',-.78,.93,.1,.14,.13,.14],['sph','#3f9a4c',-.7,.74,-.24,.34,.3,.3]],'truck',[[.78,1],[.78,-1],[-1.1,1],[-1.1,-1]].map(([x,s])=>wheel('tire',.29,x,s*.44,tire(.29,'#e8e4dc'))))}),
  glider:()=>({lift:.62,float:1,o:rig4([['sph','#f2f6f8',-.1,.5,0,2.5,.44,1.06],['sph','#dfe8ee',.5,.52,0,1.2,.38,.9],['cyl','#35434f',-.1,.62,0,.74,.14,.66],['box','#58c9b0',-.3,.8,0,.1,.36,.5],['box','#58c9b0',-.06,.66,0,.42,.08,.5],['cyl',NEO,-.1,.34,0,1.5,.05,.7],['sph',NEO,1.06,.52,0,.14,.1,.46],...[-1,1].flatMap(s=>[['sph','#dfe8ee',-.85,.46,s*.58,.8,.22,.26],['cyl',NEO,-1.24,.46,s*.58,.14,.05,.14,0,1.571],['box','#f2f6f8',-1.1,.78,s*.3,.34,.36,.04,0,-.35],['box',NEO,-1.16,.95,s*.3,.3,.03,.05,0,-.35]]),['box','#bfeff0',.42,.84,0,.02,.34,.6,0,.7],['box','#35434f',.28,.78,0,.06,.2,.34,0,.5]],'glider',[])}),
};
const steedOf=k=>{ if(!RIG[k]) return petModel(k); const q=RIG[k](); Object.assign(q.o.userData,{size:1,car:q}); if(q.puff) q.o.userData.smoke=[0,1,2,3].map(i=>{ const m=new T.Mesh(base.sph,new T.MeshBasicMaterial({color:'#f6efe8',transparent:true,depthWrite:false})); m.userData.i=i/4; q.o.add(m); return m; }); return q.o; };
function drive(o,dt,sp){ const u=o.userData,c=u.car,p=me.position,s=Math.sin(me.rotation.y),k=Math.cos(me.rotation.y); for(const w of u.wheels) w.children.forEach(a=>a.rotation.z-=sp*dt/w.userData.r); for(const q of u.team) pose(q,dt,sp>.05?Math.min(2.2,sp*.3):0);
  const a=Math.atan2(foot(p.x+s*.8,p.z+k*.8,p.y)-foot(p.x-s*.8,p.z-k*.8,p.y),1.6); u.tilt=lerp(u.tilt||0,air?0:clamp(a,-.5,.5),Math.min(1,dt*7)); o.rotation.order='YXZ'; o.rotation.z=u.tilt; if(c.float) o.position.y+=.1+Math.sin(tick*2.2)*.035; // 비탈에 맞춰 기운다
  if(u.smoke) for(const m of u.smoke){ const t=(tick*.5+m.userData.i)%1; m.visible=!calm; m.position.set(c.puff[0]-t*sp*.12,c.puff[1]+t*.9,Math.sin(t*5+m.userData.i*9)*.08); m.scale.setScalar(.14+t*.42); m.material.opacity=.5*(1-t); } }
let bob, beacon, boat, boatKind, hoverDisc, lastWarn=0, steed=null, steedKind=null, lift=0;

// ---- 카메라와 조작 ----
const ERA=()=>Math.min(6,G.era); // 마을과 사람의 모습은 미래 시대까지 있다
const C={x:0,z:-1,yaw:0,d:36,pad:{r:0,b:0}}; let on={}, held=false, digOn=false, walking=true, me=null, goal=null, stuck=0, phase=0, armed=0;
const L={yaw:0,pitch:.16,d:4.3}, keys={x:0,y:0,run:false}, eye=new T.Vector3();
let air=0, vy=0, top=0, route=null, chop=false; // 점프: air 발밑 높이, vy 오르는 빠르기, top 발의 실제 높이 / route 지도에 찍은 곳까지의 길
const bridge=()=>!!G.site.bridge, foot=(x,z,y)=>World.ground(x,z,y,bridge());
// ---- 몸으로 막히는 것 ----  [x, z, 반지름, 윗면 높이]. 윗면이 있으면 그 높이까지 뛰어올라 밟고 설 수 있다. 풀, 덤불, 작물은 막지 않는다
// 늘 있는 것(blocks와 흩어진 나무, 바위)은 8칸 격자에 담아 두고, 캐면 사라지는 것은 그때그때 살핀다
// 세워 둔 것에서 막히는 원을 모은다 [x,z,반지름,꼭대기(, 문 방향)]. y0는 바닥 높이. 바닥에 닿고 키가 반 걸음은 넘는 것만
const HV=new T.Vector3(), HBX=new T.Box3();
function hardFrom(o,y0,out=[],top=true){ const u=o.userData; if(top) o.updateMatrixWorld(true); else if(u.soft||o===moonG) return out; const M=o.matrixWorld, e=M.elements;
  if(u.hardR){ HBX.setFromObject(o); const r=Math.min(HBX.max.x-HBX.min.x,HBX.max.z-HBX.min.z)*u.hardR; if(r>.15&&HBX.max.y-y0>.62) out.push([(HBX.min.x+HBX.max.x)/2,(HBX.min.z+HBX.max.z)/2,r,HBX.max.y]); return out; }
  if(u.ring) out.push([e[12],e[14],u.ring,1e9,o.rotation.y]);
  if(u.trees) for(const [x,z,k,y] of u.trees){ HV.set(x,y||0,z).applyMatrix4(M); out.push([HV.x,HV.z,.2*k,HV.y+2.4*k]); }
  if(u.hard&&u.hard.length){ const s=Math.sqrt(Math.hypot(e[0],e[1],e[2])*Math.hypot(e[8],e[9],e[10])); for(const [x,z,r,lo,hi] of u.hard){ if(u.ring&&Math.hypot(x,z)>u.ring-1) continue; HV.set(x,lo,z).applyMatrix4(M); const a=HV.y; HV.set(x,hi,z).applyMatrix4(M); const b=Math.max(a,HV.y), c=Math.min(a,HV.y); if(c-y0<=1.3&&b-y0>=.62&&b-c>=.5&&r*s>=.1) out.push([HV.x,HV.z,r*s*.95,b]); } }
  for(const q of o.children) hardFrom(q,y0,out,false); return out; }
// 먼 곳(정거장, 바닷속, 달, 화성)의 막히는 것. 풍경, 자라난 것, 이어 붙인 돔이 바뀌면 다시 모은다. 꼭대기는 발 높이(FL.h) 기준
let offA=[], edgeO=null, festO=null;
// 철마다의 축제 마당: 장대 여섯과 가운데 차림. 축제가 끝나면 치운다
const FESTP=[
  ['#ff9ec4','*#ffd0e4',[['blob','#6aa84f',0,.35,0,2,.7,2],...ring(9,.7,(x,z,i)=>['blob',i%2?'#ff8fb8':'#fff2f6',x,.62+i%3*.1,z,.42,.36,.42]),['blob','#ffd84a',0,.9,0,.5,.4,.5]]],
  ['#4aa8e8','#f4f8ff',[['cyl','#8a5a3c',-.9,.9,0,.12,1.8,.12],['cyl','#8a5a3c',.9,.9,0,.12,1.8,.12],['cyl','#8a5a3c',0,1.75,0,.1,2,.1,0,1.571],...[-.6,-.2,.2,.6].map((x,i)=>['blob',['#6fb8e0','#e89a5a','#9ad0a0','#d8d8e8'][i],x,1.3-i%2*.12,0,.2,.6,.1]),['cyl','#a8784c',0,.35,.8,.7,.7,.7],['cyl','#5a9ad8',0,.71,.8,.6,.04,.6]]],
  ['#e89a3a','#c0392b',[['box','#a8784c',0,.55,0,2,.12,1.1],...[[-.85,-.4],[.85,-.4],[-.85,.4],[.85,.4]].map(([x,z])=>['cyl','#8a5a3c',x,.27,z,.1,.55,.1]),['blob','#e8862a',-.5,.8,0,.5,.4,.5],['blob','#f0a03a',.1,.76,.15,.38,.3,.38],['blob','#d8b05c',.65,.74,-.1,.44,.26,.34],...[-1.5,1.5].flatMap(x=>[['cone','#d8b05c',x,.6,.3,.7,1.2,.7],['cyl','#b88a3e',x,.62,.3,.5,.08,.5]])]],
  ['*#ffd98a','*#ff9a3c',[...ring(8,.75,(x,z)=>['rock','#8a8f96',x,.12,z,.34,.26,.34]),['cyl','#6a4430',0,.2,0,.14,1.1,.14,.4,1.4],['cyl','#6a4430',0,.24,0,.14,1.1,.14,2,1.4],['cone','*#ff9a3c',0,.75,0,.7,1.2,.7],['cone','*#ffe08a',0,.62,0,.38,.8,.38]]]];
function festMake(k){ const [c1,c2,mid]=FESTP[k], o=model('fest'+k,[...mid,...ring(6,4.4,(x,z,i)=>[['cyl','#8a5a3c',x,1.2,z,.11,2.4,.11],[k===1?'box':'blob',i%2?c1:c2,x,2.5,z,k===1?.5:.42,k===1?.34:.46,k===1?.06:.42,-Math.atan2(z,x)]]).flat(),...ring(12,4.4,(x,z,i)=>['blob',i%2?c2:c1,x*.97,2.05+(i%2)*.1,z*.97,.2,.2,.2])]), [x,z]=Farm.FEST; o.position.set(x,height(x,z),z); o.userData.hw=hardFrom(o,o.position.y); return o; }
function offList(){ const mg=moonG&&moonG.parent===seaG?moonG:null; if(offA.s!==seaG||offA.g!==mg||offA.m!==station){ const L=[]; for(const o of [seaG,mg,station]) if(o) for(const q of hardFrom(o,ORB.y-.25)){ q[3]-=ORB.y; L.push(q); } L.s=seaG; L.g=mg; L.m=station; offA=L; } return offA; }
// 파고든 만큼 밖으로 민다(비스듬히 닿으면 둘레를 따라 미끄러진다). 밟을 만큼 낮은 것은 막지 않는다. 가려던 곳이 그 안이면 다 온 것으로 친다
function offPush(p,h){ let hit=false; for(const b of offList()){ const dx=p.x-b[0],dz=p.z-b[1]; if(Math.abs(dx)>b[2]+1||Math.abs(dz)>b[2]+1) continue; const q=Math.hypot(dx,dz)||.001;
    if(b.length>4){ const dR=q-b[2]; let a=Math.atan2(dx,dz)-b[4]; a=Math.atan2(Math.sin(a),Math.cos(a)); if(Math.abs(dR)<BODY+.15&&Math.abs(a)>1.3/b[2]){ const e=(b[2]+(dR<0?-1:1)*(BODY+.15))/q; p.x=b[0]+dx*e; p.z=b[1]+dz*e; hit=true; } continue; }
    const R=b[2]+BODY; if(h>=b[3]-.35||q>=R) continue; p.x=b[0]+dx/q*R; p.z=b[1]+dz/q*R; hit=true; if(goal&&Math.hypot(goal.x-b[0],goal.z-b[1])<R+.1){ const f=goal.done; goal=null; if(f) f(); } } return hit; }
function offTop(x,z,h){ let t=0; for(const b of offList()) if(b.length<5&&b[3]<=h+.35&&b[3]>t&&Math.hypot(x-b[0],z-b[1])<b[2]) t=b[3]; return t; }
const BODY=.22, HARD={oak:[.2],pine:[.3],fir:[.3],snowfir:[.3],palmt:[.18],dead:[.2],cacti:[.3],rock:[.55,.55],blackrock:[.55,.55],redrock:[.5,1.05],snowrock:[.5,.58],icerock:[.42,1.2]}, HARDN={rockw:[.62,.8],copperw:[.62,.8],ironw:[.62,.8],coalw:[.62,.8],sandw:[.62,.8],hard:[.55],palm:[.2],cactus:[.3]}, HARDP={rock:[.8],stele:[.6],cairn:[.7,.8],chest:[.5,.6]};
const hardG=new Map(), hardC=new Set(), HL=[]; let hardN=0;
const hput=b=>{ const k=Math.floor(b[0]/8)*4096+Math.floor(b[1]/8), L=hardG.get(k); L?L.push(b):hardG.set(k,[b]); };
function hardList(x,z,live){ while(hardN<blocks.length) hput(blocks[hardN++]);
  for(let j=Math.floor((z-3-World.Z0)/CH),j1=Math.floor((z+3-World.Z0)/CH);j<=j1;j++) for(let i=Math.floor((x-3-World.X0)/CH),i1=Math.floor((x+3-World.X0)/CH);i<=i1;i++){ const k=j*NC+i; if(i<0||j<0||i>=NC||j>=NC||hardC.has(k)) continue; hardC.add(k); for(const [kind,X,y,Z,s,ry,q] of scatter(i,j)){ const h=HARD[kind]; if(h) hput([X,Z,h[0]*s,h[1]?y+.08+h[1]*s*(.9+q*.25):undefined]); } }
  HL.length=0; const a=Math.floor(x/8),b=Math.floor(z/8); for(let i=a-1;i<=a+1;i++) for(let j=b-1;j<=b+1;j++){ const L=hardG.get(i*4096+j); if(L) for(const q of L) HL.push(q); }
  if(festO&&Math.abs(festO.position.x-x)<9&&Math.abs(festO.position.z-z)<9) for(const q of festO.userData.hw) HL.push(q);
  for(const o of marks.values()){ const H=o.userData.hw; if(H&&Math.abs(o.position.x-x)<60&&Math.abs(o.position.z-z)<60) for(const q of H) if(Math.abs(q[0]-x)<q[2]+3&&Math.abs(q[1]-z)<q[2]+3) HL.push(q); } // 거점에 세운 것들
  if(live){ for(const o of pick){ const u=o.userData,P=o.position; if(!u.on||Math.abs(P.x-x)>4||Math.abs(P.z-z)>4) continue; const h=u.node!==undefined?HARDN[u.kind]:u.spot!==undefined?HARDN.rockw:u.job==='wood'?HARD.oak:null; if(h) HL.push([P.x,P.z,h[0]*(u.job==='wood'?u.full:1),h[1]?P.y+h[1]:undefined]); }
    for(const o of marks.values()){ const P=o.position,h=o.userData.poi!==undefined&&Math.abs(P.x-x)<4&&Math.abs(P.z-z)<4&&HARDP[World.pois[o.userData.poi].shape]; if(h) HL.push([P.x,P.z,h[0],h[1]?P.y+h[1]:undefined]); } }
  return HL; }
const over=(f,t)=>t!==undefined&&f>=t-.15; // 그 높이의 발이 윗면을 밟을 수 있는지
function bump(x,z){ const p=me.position,f=p.y+air; for(const [a,b,r,t] of hardList(x,z,true)){ if(over(f,t)) continue; const q=Math.hypot(x-a,z-b); if(q<r+BODY&&q<=Math.hypot(p.x-a,p.z-b)) return true; } return false; } // 파고드는 걸음만 막는다. 안에 들어가 있으면 나올 수는 있다
function shove(x,z){ const p=me.position,f=p.y+air; for(let n=0;n<2;n++) for(const [a,b,r,t] of hardList(x,z,true)){ if(over(f,t)) continue; const R=r+BODY+.01,q=Math.hypot(x-a,z-b); if(q<R&&q>.001&&Math.hypot(p.x-a,p.z-b)>R-.3){ x=a+(x-a)/q*R; z=b+(z-b)/q*R; } } return [x,z]; } // 비스듬히 닿으면 둘레를 따라 미끄러진다
function perch(x,z,f){ let y=-1e9; for(const [a,b,r,t] of hardList(x,z,true)) if(over(f,t)&&t>y&&Math.hypot(x-a,z-b)<r+BODY) y=t; return y; }
const rest=(x,z,y)=>Math.max(foot(x,z,y),perch(x,z,y+air)); // 발이 놓이는 높이: 땅이거나 밟고 선 바위
// 오르막 기울기는 0.3 앞을 내다보고 잰다. 한 걸음마다 재면 땅의 잔 굴곡에 걸려 멈춘다
// scr: 가파른 비탈(기울기 1.7까지)을 1.5초 넘게 밀고 있으면 느리게 기어오른다. 내려갔다가 못 올라와 갇히는 일을 막는다
let scr=false;
const climb=(p,x,z)=>{ const d=Math.hypot(x-p.x,z-p.z)||1,k=Math.max(1,.3/d); return (foot(p.x+(x-p.x)*k,p.z+(z-p.z)*k,p.y)-foot(p.x,p.z,p.y))/(d*k); };
const free=(x,z)=>{ const p=me.position,h=foot(x,z,p.y); if(bump(x,z)||z>205&&z<275&&p.y<8&&pillars.some(([a,b,r])=>{ const q=Math.hypot(x-a,z-b); return q<r&&q<=Math.hypot(p.x-a,p.z-b); })||!World.inside(x,z,4)||climb(p,x,z)>(scr?1.7:World.steep(x,z))) return false; const need=World.gate(x,z,h,bridge()); if(need&&!G.tools[need]&&!(need==='raft'&&G.tools.ship)&&World.gate(p.x,p.z,p.y,bridge())!==need){ if(tick-lastWarn>3){ lastWarn=tick; on.blocked&&on.blocked(need); } return false; }
  const a=Math.round(x/W+CX),b=Math.round(z/W+CZ),t=a>=0&&b>=0&&a<Farm.COLS&&b<Farm.ROWS&&G.tiles[b*Farm.COLS+a];
  return !tileHit(t,Math.abs(x-(a-CX)*W),Math.abs(z-(b-CZ)*W),.86); };
const afloat=()=>me&&!(bridge()&&World.deck(me.position.x,me.position.z))&&height(me.position.x,me.position.z)<SEA-.55;
const inCave=()=>{ const p=me.position; return p.z>196&&p.z<285&&World.cave(p.x,p.z)<1.4&&p.y<World.ceilY(p.x,p.z)&&World.surf(p.x,p.z)>p.y+5; };
function unstick(){ if(!me) return; const p=me.position; for(let n=0;n<3;n++) for(const [a,b,r,t] of hardList(p.x,p.z,true)){ const R=r+BODY+.02,q=Math.hypot(p.x-a,p.z-b); if(q<R&&!over(p.y,t)){ const k=q>.001?R/q:0; p.x=k?a+(p.x-a)*k:a+R; p.z=k?b+(p.z-b)*k:b; } } if(Math.hypot(p.x,p.z)<30&&!free(p.x,p.z)) p.set(1.2,height(1.2,12.5),12.5); } // 나무나 바위 안에서 시작하면 밖으로 내보낸다 // 서 있던 자리에 건물이 들어선 경우
// 지도에 찍은 곳까지의 길. 몸으로 막히는 것은 여기서 알려 주고, 나머지는 World.path가 찾는다
function solid(x,z,top){ for(const [a,b,r] of hardList(x,z)) if(Math.hypot(x-a,z-b)<r+.3) return true; if(!top&&z>205&&z<275&&pillars.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.3)) return true; const a=Math.round(x/W+CX),b=Math.round(z/W+CZ),t=a>=0&&b>=0&&a<Farm.COLS&&b<Farm.ROWS&&G.tiles[b*Farm.COLS+a]; return tileHit(t,Math.abs(x-(a-CX)*W),Math.abs(z-(b-CZ)*W),1); }
function plan(x,z,bad=[]){ const p=me.position,find=World.pathing([p.x,p.z,p.y],[x,z],{has:k=>!!G.tools[k]||k==='raft'&&!!G.tools.ship,bridge:bridge(),solid:(a,b,t)=>solid(a,b,t)||bad.some(q=>Math.hypot(a-q[0],b-q[1])<1)}); return {find,x,z,bad,P:null,i:0,full:false}; }
function seek(){ const t=performance.now(); let r; do r=route.find.next(); while(!r.done&&performance.now()-t<9); if(!r.done) return; if(r.value) Object.assign(route,r.value,{find:null}); else leave('none'); }
function leave(why){ if(!route) return; const r=route; route=null; stuck=0; if(r.then){ if(why==='done') goal=r.then; return; } on.route&&on.route(why,r.full,Math.hypot(r.x-me.position.x,r.z-me.position.z)); }
const parked=()=>!!Farm.RIDE[G.ride]&&inCave(), stride=()=>afloat()?(G.tools.ship?1.7:1.05)*Farm.pace(G,true):Farm.pace(G,false,parked()); // 수레와 차는 동굴 밖에 세워 둔다
// ask: 공중에서 누른 점프를 .15초 기억해 두었다가 땅에 닿자마자 뛴다. 연달아 넘을 때 누름이 씹히지 않는다
let ask=0;
function jump(){ if(LANDY()){ if(FL.h<=moonH(me.position.x,me.position.z)+.03){ FL.vy=MARSY()?4.6:Math.sqrt(5.2*Farm.moonJump(G)); on.jump&&on.jump(true); } return true; } if(ALOFT()){ FL.vy=Math.min(2.4,FL.vy+1.4); on.jump&&on.jump(true); return true; } if(!walking||!me||afloat()) return false; if(air>0||vy){ ask=.15; return false; } vy=5.3; top=me.position.y; on.jump&&on.jump(true); return true; }
function fly(dt){ if(!vy&&!air) return; const p=me.position; vy-=14*dt; top+=vy*dt; if(vy>0&&inCave()&&top+1.5>World.ceilY(p.x,p.z)) vy=0; ask-=dt; if(top<=p.y||afloat()){ air=vy=0; on.jump&&on.jump(false); if(ask>0) jump(); ask=0; } else air=top-p.y; }
function stroll(dt){ let x=keys.x,y=keys.y,p=me.position,dx=0,dz=0,n=Math.hypot(x,y),sp=0;
  if(n>.05){ goal=null; leave('hand'); n=Math.max(1,n); dx=(x*Math.cos(L.yaw)-y*Math.sin(L.yaw))/n; dz=(-x*Math.sin(L.yaw)-y*Math.cos(L.yaw))/n; sp=(keys.run?5.2:3.3)*(G.tools.boots?1.2:1)*(G.perk.walk?1.12:1)*stride(); L.yaw-=x/n*dt*.75; if(stuck>1.5) scr=true; if(scr) sp=Math.min(sp,1.5); }
  else if(goal){ dx=goal.x-p.x; dz=goal.z-p.z; const d=Math.hypot(dx,dz); if(d>=goal.reach+1&&stuck>.6){ const g=goal; goal=null; stuck=0; if(!g.tried){ g.tried=1; route=plan(g.x,g.z); route.then=g; } return; } // 막혔으면 돌아가는 길을 찾고, 그래도 못 가면 멈춘다
    if(d<goal.reach||stuck>.6){ const f=goal.done; me.rotation.y=Math.atan2(dx,dz); goal=null; stuck=0; if(f){ armed=.45; chop=false; f(); } return; } dx/=d; dz/=d; sp=4.6*(G.tools.boots?1.2:1)*Math.min(1.6,stride()); }
  else if(route&&route.find) seek();
  else if(route){ while(route.i<route.P.length&&Math.hypot(route.P[route.i][0]-p.x,route.P[route.i][1]-p.z)<(route.i<route.P.length-1?.5:.25)) route.i++;
    if(stuck>.5&&Math.hypot(route.x-p.x,route.z-p.z)<7) leave('done');
    else if(stuck>.5){ const t=route.P[Math.min(route.i,route.P.length-1)],a=Math.atan2(t[0]-p.x,t[1]-p.z),bad=[...route.bad,[p.x+Math.sin(a)*1.3,p.z+Math.cos(a)*1.3]],q=bad.length<9; stuck=0; if(q){ const g=route.then; route=plan(route.x,route.z,bad); route.then=g; } else leave('lost'); } // 막히면 그 자리를 피해 다시 찾는다
    else if(route.i>=route.P.length) leave('done');
    else { dx=route.P[route.i][0]-p.x; dz=route.P[route.i][1]-p.z; const d=Math.hypot(dx,dz); dx/=d; dz/=d; sp=Math.min(d/dt,5.2*(G.tools.boots?1.2:1)*(G.perk.walk?1.12:1)*stride()); let a=Math.atan2(dx,dz)+Math.PI-L.yaw; a=Math.atan2(Math.sin(a),Math.cos(a)); if(!held) L.yaw+=a*Math.min(1,dt*1.3); } }
  const m=Math.hypot(dx,dz)*sp;
  if(m>.05){ const ox=p.x,oz=p.z,far=dt*sp,nn=Math.ceil(far/.2),s=far/nn;
    // 탈것으로 빨리 달려도 울타리나 가는 나무를 건너뛰지 않게 한 걸음을 잘게 나눈다
    for(let i=0;i<nn;i++){ if(scr&&(n<=.05||climb(p,p.x+dx*s,p.z+dz*s)<World.steep(p.x,p.z)*.8)) scr=false; const [nx,nz]=shove(p.x+dx*s,p.z+dz*s); if(free(nx,nz)){ p.x=nx; p.z=nz; } else if(free(p.x+dx*s,p.z)) p.x+=dx*s; else if(free(p.x,p.z+dz*s)) p.z+=dz*s; else break; }
    stuck=Math.hypot(p.x-ox,p.z-oz)<far*.3?stuck+dt:0; let a=Math.atan2(dx,dz)-me.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); me.rotation.y+=a*Math.min(1,dt*11); if(!air) phase+=dt*sp*3.6; }
  const wet=afloat(); { const n=Math.floor(phase/Math.PI); if(n!==stepAt){ stepAt=n; if(!wet&&!air&&!steed&&!G.tools.hover&&W8.dark<.4) footprint(); } } const sit=wet&&!!G.tools.ship; p.y=lerp(p.y,wet?SEA+(sit?.06:.32)+Math.sin(tick*1.7)*.05:rest(p.x,p.z,p.y),air?1:Math.min(1,dt*14)); fly(dt); const rd=!wet&&Farm.owns(G,G.ride)&&!parked()?G.ride:null; if(rd!==steedKind){ if(steed) gone(steed); steedKind=rd; steed=rd?steedOf(rd):null; if(steed) scene.add(steed); }
  if(steed){ const S=steed.userData.size*petSize(rd); steed.scale.setScalar(S); steed.position.set(p.x,p.y+air,p.z); steed.rotation.y=me.rotation.y-Math.PI/2; const car=steed.userData.car; if(car){ drive(steed,dt,m>.05?m:0); lift=car.lift+(car.float?.1+Math.sin(tick*2.2)*.035:0); } else { pose(steed,dt,m>.05?Math.min(2.2,m*.3):0); steed.userData.eat=false; lift=S*(rd==='camel'?1.16:1.0)-.2+Math.abs(Math.sin(steed.userData.ph||0))*.03; } } else lift=0;
  const u=me.userData,l=u.limbs,low=l&&l.map(o=>o.userData.low),car=steed&&steed.userData.car,up=car&&car.stand,seat=steed&&!up||sit;
  if(u.pose){ const hip=u.pose(dt,m>.05&&!wet&&!G.tools.hover&&!steed?m:0,car?(up?'stand':'drive'):steed?'ride':sit?'sit':air?'air':bob&&bob.visible?'stand':'',armed,chop); u.body.position.set(0,(seat?.34-hip:0)+(lift+air)/.75,steed&&!car?.16:0); }
  else { swing(me,m>.05&&!wet&&!G.tools.hover&&!steed&&!air?.72:.02,phase); l[0].rotation.z=l[1].rotation.z=0; u.skirt.scale.set(1,1,1);
  if(seat){ u.body.position.y=-.32; u.skirt.scale.y=.45; } // 앉으면 엉덩이가 자리에 닿게 내린다
  if(car){ l[2].rotation.x=l[3].rotation.x=-.85; low[2].rotation.x=low[3].rotation.x=-.5; if(!up){ l[0].rotation.x=l[1].rotation.x=-1.45; low[0].rotation.x=low[1].rotation.x=1.1; } } // 손잡이와 핸들을 잡는다
  else if(steed){ l[0].rotation.x=l[1].rotation.x=-1.05; l[0].rotation.z=-.42; l[1].rotation.z=.42; low[0].rotation.x=low[1].rotation.x=.95; l[2].rotation.x=l[3].rotation.x=-.55; low[2].rotation.x=low[3].rotation.x=-.6; }
  else if(sit){ l[0].rotation.x=l[1].rotation.x=-1.4; low[0].rotation.x=low[1].rotation.x=.35; l[2].rotation.x=-.75+Math.sin(tick*1.3)*.06; l[3].rotation.x=-.85+Math.sin(tick*1.3+.6)*.06; low[2].rotation.x=low[3].rotation.x=-.5; }
  else if(air){ const k=Math.min(1,air*3); l[0].rotation.x=-.75*k; low[0].rotation.x=1.15*k; l[1].rotation.x=.15*k; low[1].rotation.x=.75*k; l[2].rotation.x=-.5*k; l[3].rotation.x=-.8*k; low[2].rotation.x=low[3].rotation.x=-.8*k; }
  u.body.position.y+=(lift+air)/.75; u.body.position.z=steed&&!car?.16:0; }
  const kind=wet?(G.tools.ship?'boat':'raft'):null; if(kind!==boatKind){ if(boat) gone(boat); boatKind=kind; boat=kind?model(kind,ART[kind]):null; if(boat) scene.add(boat); } if(boat){ boat.position.set(p.x,p.y-(sit?.08:.34),p.z); boat.rotation.set(Math.sin(tick*1.3)*.03,me.rotation.y,Math.sin(tick*1.7)*.04+(sit?-Math.min(.06,m*.012):0)); } if(wet||TRAIL.length) wash(dt,p.x,p.z,me.rotation.y,wet?m:0);
  const hv=G.tools.hover&&!wet&&!steed; if(hv&&!hoverDisc) scene.add(hoverDisc=model('hover',[['cyl','#e8f2f2',0,.0,0,.8,.06,.8],['cyl','*#8ff5e0',0,-.05,0,.62,.04,.62]])); if(hoverDisc){ hoverDisc.visible=!!hv; hoverDisc.position.set(p.x,p.y+air+.06,p.z); if(hv) me.position.y+=0; } if(armed>0){ armed-=dt; if(l){ l[3].rotation.x=-1.7+Math.sin(armed*18)*.7; low[3].rotation.x=-.45; } } }
// 고개를 숙이면 카메라가 위로, 들면 낮은 자리에서 하늘을 올려다본다
let camK=1;
function placeWalk(snap,dt){ const p=me.position, k=1-Math.exp(-dt*12), t=new T.Vector3(p.x,p.y+.8+lift*.8+air*.45,p.z); if(snap) eye.copy(t); else eye.lerp(t,k);
  const q=Math.max(L.pitch,.1), up=Math.min(0,L.pitch-.1), cv=inCave(), dirx=Math.sin(L.yaw)*Math.cos(q),diry=Math.sin(q),dirz=Math.cos(L.yaw)*Math.cos(q); let d=L.d*(1+up*.35)*(steed&&steed.userData.car?1.35:1);
  if(cv) for(let s=.5;s<=d;s+=.3){ const x=eye.x+dirx*s,z=eye.z+dirz*s,y=eye.y+diry*s,c=World.cave(x,z); if(c>-.1&&World.surf(x,z)>y||y>World.ceilY(x,z,c)-.25&&c<1.3){ d=Math.max(.9,s-.35); break; } }
  cam.position.set(eye.x+dirx*d,eye.y+diry*d,eye.z+dirz*d); if(!cv&&!ALOFT()){ const g=Math.max(foot(cam.position.x,cam.position.z,cam.position.y),SEA)+.5; if(cam.position.y<g) cam.position.y=g;
    // 언덕 마루나 벼랑 턱이 주인공과 카메라 사이를 막으면 그 앞까지(2.4보다 가깝게는 말고) 당겨 와 비탈 위에서 내려다본다. 당길 때는 빨리, 풀 때는 천천히
    const cx=cam.position.x-eye.x,cy=cam.position.y-eye.y,cz=cam.position.z-eye.z,len=Math.hypot(cx,cy,cz); let f=1; for(let s=.6;s<len-.2;s+=.35){ const r=s/len,y=eye.y+cy*r; if(foot(eye.x+cx*r,eye.z+cz*r,y)>y+.05){ f=Math.min(1,Math.max(2.4,s-.45)/len); break; } }
    camK=snap?f:lerp(camK,f,1-Math.exp(-dt*(f<camK?16:2.5))); if(camK<.999){ cam.position.set(eye.x+cx*camK,eye.y+cy*camK,eye.z+cz*camK); const g2=Math.max(foot(cam.position.x,cam.position.z,cam.position.y),SEA)+.45; if(cam.position.y<g2) cam.position.y=g2; } }
  const v=new T.Vector3(eye.x,eye.y+.35,eye.z).sub(cam.position).normalize(); if(up<0){ const h=Math.hypot(v.x,v.z),a=Math.min(1.5,Math.atan2(v.y,h)-up*1.35); v.set(v.x/h*Math.cos(a),Math.sin(a),v.z/h*Math.cos(a)); } cam.lookAt(cam.position.x+v.x,cam.position.y+v.y,cam.position.z+v.z); }
function place(){ const k=ss(12,33,C.d), pitch=lerp(.72,.34,k); cam.position.set(C.x+Math.sin(C.yaw)*Math.cos(pitch)*C.d,Math.sin(pitch)*C.d+1,C.z+Math.cos(C.yaw)*Math.cos(pitch)*C.d);
  const g=height(cam.position.x,cam.position.z)+2.5; if(cam.position.y<g) cam.position.y=g; cam.lookAt(C.x,1+k*3.2,C.z); }
function size(){ const w=innerWidth,h=innerHeight; R.setSize(w,h,false); cam.aspect=w/h; cam.fov=walking?(w<h?66:52):(w<h?62:46); cam.setViewOffset(w,h,C.pad.r/2,C.pad.b/2,w,h); fxSize(); }
const ray=new T.Raycaster(), P=new T.Vector2(), flat=new T.Plane(new T.Vector3(0,1,0),0);
function hit(x,y,tilesOnly){ if(ALOFT()) return null;
  P.set(x/innerWidth*2-1,1-y/innerHeight*2); ray.setFromCamera(P,cam);
  const objs=tilesOnly?[]:pick.filter(o=>o.visible&&(!walking||Math.hypot(o.position.x-cam.position.x,o.position.z-cam.position.z)<70)).concat([...marks.values()]).concat(tiles.filter(t=>t.o&&t.key[0]!=='p').map(t=>t.o)).concat(people.filter(o=>o.userData.folk&&o.visible));
  const h=ray.intersectObjects(tilesOnly?objs:[...objs,woods],true)[0];
  if(h&&h.object===woods){ // 배경 나무를 눌러도 가장 가까운 벨 수 있는 나무를 벤다
    const o=pick.filter(o=>o.userData.job==='wood'&&o.userData.on).sort((a,b)=>a.position.distanceTo(h.point)-b.position.distanceTo(h.point))[0]; return o&&(!walking||Math.hypot(h.point.x-me.position.x,h.point.z-me.position.z)<60)?{job:'wood',o,far:h.point}:null; }
  if(h){ let o=h.object; while(o&&!o.userData.job&&o.userData.tile===undefined&&o.userData.node===undefined&&!o.userData.site&&o.userData.poi===undefined&&!o.userData.pet&&o.userData.sign===undefined&&!o.userData.folk) o=o.parent; if(o&&o.userData.folk) return {folk:o.userData.folk,o}; if(o&&o.userData.pet) return {pet:o.userData.pet,o}; if(o&&o.userData.sign!==undefined) return {sign:o.userData.sign,o}; if(o&&o.userData.node!==undefined) return {node:o.userData.node,o}; if(o&&o.userData.site) return {site:o.userData.site,o}; if(o&&o.userData.poi!==undefined) return {poi:o.userData.poi,o}; if(o) return o.userData.job?{job:o.userData.job,o}:{tile:o.userData.tile}; }
  const v=ray.ray.intersectPlane(flat,new T.Vector3()); if(v){ const a=Math.round(v.x/W+CX),b=Math.round(v.z/W+CZ); if(a>=0&&b>=0&&a<Farm.COLS&&b<Farm.ROWS) return {tile:b*Farm.COLS+a}; }
  if(!tilesOnly) for(const o of pick) if(o.visible){ const q=screen(o.position,.4); if(Math.hypot(q.x-x,q.y-y)<20) return o.userData.node!==undefined?{node:o.userData.node,o}:{job:o.userData.job,o}; } // 작은 짐승도 누르기 쉽게
  return null;
}
function screen(p,up=0){ const v=p.clone(); v.y+=up; v.project(cam); return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight}; }
function controls(c){
  const pts=new Map(); let moved=0,gap=0,ang=0;
  c.addEventListener('pointerdown',e=>{ c.setPointerCapture(e.pointerId); held=true; pts.set(e.pointerId,[e.clientX,e.clientY]); moved=0; gap=0; });
  c.addEventListener('pointermove',e=>{ const p=pts.get(e.pointerId); if(!p){ on.hover&&on.hover(e.clientX,e.clientY); return; }
    const dx=e.clientX-p[0],dy=e.clientY-p[1]; moved+=Math.abs(dx)+Math.abs(dy); pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size>1){ const [a,b]=[...pts.values()],n=Math.hypot(a[0]-b[0],a[1]-b[1]); const an=Math.atan2(a[1]-b[1],a[0]-b[0]); if(gap){ zoom(gap/n); if(!walking) C.yaw+=Math.atan2(Math.sin(an-ang),Math.cos(an-ang)); } gap=n; ang=an; moved=99; } // 두 손가락을 벌려 키우고, 내려다볼 때는 비틀어 돌린다
    else if(moved>7&&walking){ L.yaw-=dx*.0055; L.pitch=clamp(L.pitch+dy*.004,-.95,1.1); }
    else if(moved>7){ if(e.buttons&2||e.shiftKey) C.yaw-=dx*.004; else pan(-dx*.0016*C.d,-dy*.0024*C.d); } });
  const up=e=>{ if(pts.delete(e.pointerId)&&moved<=7&&e.type==='pointerup'&&e.button===0) on.tap&&on.tap(e.clientX,e.clientY); gap=0; held=pts.size>0; };
  c.addEventListener('pointerup',up); c.addEventListener('pointercancel',up); c.addEventListener('pointerleave',()=>on.hover&&on.hover(-1,-1)); c.addEventListener('contextmenu',e=>e.preventDefault());
  c.addEventListener('wheel',e=>{ e.preventDefault(); zoom(Math.exp(clamp(e.deltaY,-60,60)*.003)); },{passive:false});
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const zoom=k=>walking?L.d=clamp(L.d*k,2.2,9):C.d=clamp(C.d*k,11,52);
const pan=(x,z)=>{ C.x=clamp(C.x+x*Math.cos(C.yaw)+z*Math.sin(C.yaw),-16,16); C.z=clamp(C.z+z*Math.cos(C.yaw)-x*Math.sin(C.yaw),-11,10); };

// ---- 손맛: 캘 때 튀는 조각, 발자국, 밤에 집 앞에 번지는 불빛 ----
const chips=[], prints=[], chipMat={}; let printN=0, stepAt=0, homeMat, doorMat;
const CHIP={wood:'#b98a5a',hard:'#9a6a40',palm:'#b98a5a',fiber:'#7fae4e',berry:'#5a9a4a',bushw:'#5a9a4a',herb:'#7fae4e',mush:'#c9a27a',cactus:'#6fae5a',frost:'#cfeaf4',clay:'#c9835a',copper:'#c8794a',copperw:'#c8794a',iron:'#8a6a5a',ironw:'#8a6a5a',coal:'#3a3a40',coalw:'#3a3a40',oil:'#2b2a35',oilw:'#2b2a35',sand:'#e0d3a8',sandw:'#e0d3a8',crystal:'#9fd8e8',fossil:'#d8a040',salt:'#f4f0e8',sulfur:'#e0c040',obsid:'#2f2a3a',star:'#ffe9a0',pearl:'#f2ece0',stone:'#9a97a0',rockw:'#9a97a0'};
function chip(o){ const u=o.userData, c=CHIP[u.job||u.kind]; if(!c||calm) return; const m=chipMat[c]=chipMat[c]||new T.MeshLambertMaterial({color:c}), soft=['fiber','berry','bushw','herb','frost','cactus'].includes(u.job||u.kind);
  for(let i=0;i<(LITE?5:7);i++){ let q=chips.find(q=>q.life<=0); if(!q){ if(chips.length>=28) break; q={m:new T.Mesh(base.box,m),v:new T.Vector3(),life:0}; scene.add(q.m); chips.push(q); }
    const a=Math.random()*6.283, r=.8+Math.random()*1.4; q.m.material=m; q.m.visible=true; q.m.position.copy(o.position); q.m.position.y+=.35+Math.random()*.5*(u.full||1); q.v.set(Math.cos(a)*r,(soft?1.6:2.6)+Math.random()*1.8,Math.sin(a)*r); q.g=soft?5:12; q.s=(soft?.07:.045)+Math.random()*.045; q.life=q.t=.55+Math.random()*.3; q.floor=o.position.y+.04; } }
function feel(dt){ for(const q of chips) if(q.life>0){ q.life-=dt; q.v.y-=q.g*dt; q.m.position.addScaledVector(q.v,dt); if(q.m.position.y<q.floor){ q.m.position.y=q.floor; q.v.multiplyScalar(.35); q.v.y=Math.abs(q.v.y); } q.m.rotation.x+=dt*9; q.m.rotation.z+=dt*7; q.m.scale.setScalar(q.s*Math.min(1,q.life/q.t*2.5)); if(q.life<=0) q.m.visible=false; }
  for(const q of prints) if(q.life>0){ q.life-=dt; q.material.opacity=.3*Math.min(1,q.life/3); if(q.life<=0) q.visible=false; } }
function footprint(){ if(calm) return; let q=prints[printN%12]; if(!q){ q=new T.Mesh(new T.CircleGeometry(.5,10),new T.MeshBasicMaterial({color:'#2f261e',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})); q.rotation.order='YXZ'; q.rotation.x=-Math.PI/2; q.scale.set(.15,.26,1); q.renderOrder=1; scene.add(q); prints[printN%12]=q; }
  const s=printN++%2?1:-1, y=me.rotation.y; q.position.set(me.position.x+Math.cos(y)*.1*s,me.position.y+.03,me.position.z-Math.sin(y)*.1*s); q.rotation.y=y; q.visible=true; q.life=7; }
function lampFor(b){ if(!homeMat){ homeMat=glowMat.clone(); homeMat.color.set('#ffb45a'); homeMat.opacity=0; doorMat=new T.MeshBasicMaterial({color:'#ffc870',transparent:true,opacity:0,fog:false}); }
  const g=new T.Group(), tall=b==='tower'?2:b==='apt'?1.1:.55, s=new T.Sprite(homeMat); s.position.set(0,tall,MD&&LAMPZ[b]||.86); s.scale.set(2.6,1.5+tall,1); s.renderOrder=6; g.add(s);
  if(b==='hut'){ const d=new T.Mesh(new T.PlaneGeometry(.3,.5),doorMat); d.position.set(0,.31,.785); g.add(d); } return g; }
// ---- 상태를 화면에 맞추기 ----
let lastHit=null;
function sync(){
  for(const k in eco){ const L=eco[k],n=Math.floor(G.eco[k]); let have=L.filter(o=>o.userData.on).length;
    if(have>n&&lastHit&&L.includes(lastHit)&&lastHit.userData.on){ const u=lastHit.userData; u.on=false; have--; if(k==='tree'&&me&&!calm){ const dx=lastHit.position.x-me.position.x, dz=lastHit.position.z-me.position.z, l=Math.hypot(dx,dz)||1; u.fall=1.15; u.q0=lastHit.quaternion.clone(); u.ax=new T.Vector3(dz/l,0,-dx/l); } } // 벤 나무는 선 자리 반대쪽으로 쓰러진다
    for(const o of L){ if(have<n&&!o.userData.on){ o.userData.on=true; have++; } else if(have>n&&o.userData.on){ o.userData.on=false; have--; } } }
  lastHit=null;
  for(const k in vein){ const R=(Farm.JOBS[k].era||0)<=G.era?G.vein[k].r:[]; for(const o of vein[k]){ const u=o.userData, r=R.find(r=>r[0]===u.spot); u.on=!!r; if(r){ u.left=r[1]; u.full=(.5+.08*r[2])*(.5+.5*r[1]/r[2]); } } } // 큰 무더기는 오래 캐고, 캘수록 작아진다
  for(const [i,o] of wild) o.userData.on=!Farm.cool(G,i); if(me) settle(walking?me.position.x:0,walking?me.position.z:0);
  const op=new Set(Farm.open(G)), reach=new Set(auraAt==null?[]:Farm.near(auraAt)), dg=new Set(digOn?Farm.digs(G):[]);
  G.tiles.forEach((t,i)=>{ const V=tiles[i], key=!t?'':t.b==='plot'?'p'+(t.crop||''):t.b;
    ground[i].visible=dg.has(i)||op.has(i)&&!!(ghost||!walking); uni.tile.value[i]=t?1:op.has(i)?.55:0; ground[i].material.opacity=ghost&&!t?.75:t&&t.b!=='plot'?.55:.22; ground[i].material.color.set(ghost&&!t?'#fff0b8':'#b7a066'); ground[i].position.y=.03; if(dg.has(i)){ ground[i].material.opacity=.8; ground[i].material.color.set('#ffd36a'); } if(reach.has(i)){ ground[i].material.opacity=t?.5:.9; ground[i].material.color.set('#7fd47a'); if(t&&t.b==='plot') ground[i].position.y=.37; } // 밭 위에도 보이게 살짝 띄운다 // 놓으려는 건물의 힘이 닿는 칸
    if(V.key!==key){ if(V.o){ gone(V.o); for(const a of V.o.children){ const q=herd.indexOf(a); if(q>=0) herd.splice(q,1); } } V.key=key; V.o=null; V.crop=null; V.pad=null; V.padEra=-1;
      if(t){ if(t.b==='plot'){ V.o=new T.Group(); V.soil=model('soil',[['box','#ffffff',0,.1,0,1.72,.2,1.72],...[-.56,0,.56].map(z=>['cyl','#ffffff',0,.19,z,.3,1.68,.3,0,1.571])]); V.soil.children[0].material=new T.MeshLambertMaterial({vertexColors:true}); V.o.add(V.soil);
          V.o.add(model('bed',[...[-1,1].flatMap(e=>[['box','#ecd6a4',0,.15,e*.9,1.92,.3,.12],['box','#e2c88e',e*.9,.15,0,.12,.3,1.7],['box','#f6e6bc',0,.31,e*.9,1.96,.04,.16],['box','#f6e6bc',e*.9,.31,0,.16,.04,1.74]])])); // 밝은 나무 틀을 두른 두둑
          if(t.crop){ V.crop=model('c'+t.crop,cropParts(t.crop)); V.crop.position.y=.2; V.o.add(V.crop); V.flag=model('flag',[['pyr','*#ffe08a',0,.16,0,.26,.32,.26],['pyr','*#ffc94a',0,-.12,0,.26,.24,.26,0,Math.PI]]); V.flag.scale.setScalar(.6); V.flag.visible=false; V.o.add(V.flag); V.bar=growBar(); V.o.add(V.bar); } }
        else V.o=bld(t.b); if(Farm.BUILD[t.b].hands&&t.b!=='drone') V.o.add(lampFor(t.b)); if(t.b==='pen') for(const [x,z,a] of [[-.2,.3,-.5],[.2,-.35,-2.2]]){ const q=sheep(); q.position.set(x,0,z); q.rotation.y=a; q.scale.setScalar(.85); V.o.add(q); herd.push(q); }
        V.o.position.copy(at(i)); V.o.userData.tile=i; V.pop=0; scene.add(V.o); } }
    if(V.o&&t&&t.b!=='plot'&&!NOPAD.has(t.b)&&V.padEra!==ERA()){ if(V.pad) V.o.remove(V.pad); V.pad=model('pad'+ERA(),padParts(ERA())); V.o.add(V.pad); V.padEra=ERA(); }
    if(t&&t.b==='plot'){ V.soil.children[0].material.color.set('#9a7350').lerp(col.set('#4c3226'),t.soil/100); if(V.crop){ const s=.18+.82*t.g; V.crop.scale.set(.6+.4*t.g,s,.6+.4*t.g); V.ripe=t.g>=1; V.g=t.g; V.stall=!Farm.grows(G,i); } }
  });
  const ids=Object.keys(G.folk||{}).filter(k=>LOOK[k]), want=Math.min(12,Math.max(Farm.hands(G),ids.length)), key='person'+ERA()+ids;
  if(people.length!==want||people.key!==key){ const old=people.map(p=>p.position.clone()); people.forEach(p=>gone(p)); people.length=0; people.key=key; for(let i=0;i<want;i++){ const K=LOOK[ids[i]], N3=MD&&MD[ids[i]||'farmer'], o=N3?villager(ids[i]||'farmer',i):person(ERA(),false,i,K), ks=N3?o.scale.x:K?K.s:.7, ty=N3?1.85+.2/ks:1.92; o.position.set(rnd()*12-6,0,rnd()*8-4); Object.assign(o.userData,{to:[0,0],wait:rnd()*2,folk:K&&ids[i]}); if(old[i]){ o.position.copy(old[i]); o.userData.to=[old[i].x,old[i].z]; } else for(let n=0;n<30&&solid(o.position.x,o.position.z);n++) o.position.set(Math.random()*24-12,0,Math.random()*16-8); o.scale.setScalar(ks);
      if(K){ const u=o.userData, n=Farm.FOLK[ids[i]].name; u.tag=tag(n,'#2b2a35','#fff',34+n.length*32); u.tag.position.y=ty; u.tag.scale.multiplyScalar(1/ks); u.bang=tag('!','#f2b632','#2b2a35',56); u.bang.position.y=ty+.44/ks; u.bang.scale.multiplyScalar(1/ks); o.add(u.tag,u.bang); }
      scene.add(o); people.push(o); } }
  if(ZOO.dog&&!dog!==!ids.length){ if(dog){ gone(dog); dog=null; } else { dog=baked('dog'); dog.position.set(2.5,0,8.6); Object.assign(dog.userData,{to:[2.5,8.6],wait:1}); scene.add(dog); } } // 마을 개는 첫 이웃과 함께 온다
  if(!me||me.era!==ERA()){ const old=me; me=HD?hero(ERA()):person(ERA(),true); me.era=ERA(); me.scale.setScalar(.75); if(old){ gone(old); if(heroTex[old.era]){ heroTex[old.era].dispose(); delete heroTex[old.era]; } me.position.copy(old.position); me.rotation.y=old.rotation.y; } else { const q=G.pos&&World.inside(...G.pos,6)&&!World.hot(...G.pos)?G.pos:[1.2,13.5]; me.position.set(q[0],foot(q[0],q[1],-50),q[1]); me.rotation.y=Math.PI; placeWalk(true,0); lay(q[0],q[1],true); } scene.add(me); if(!old) unstick(); }
  { const k=G.evt&&Farm.EVENT[G.evt.id]&&Farm.EVENT[G.evt.id].fest?+G.evt.id.slice(4):-1; if((festO?festO.userData.k:-1)!==k){ if(festO){ gone(festO); festO=null; } if(k>=0){ festO=festMake(k); festO.userData.k=k; scene.add(festO); } } }
  if(yardEra!==ERA()){ yardEra=ERA(); dress(ERA()); }
  if(markEra!==ERA()){ if(landmark) gone(landmark); markEra=ERA(); landmark=model('mark'+ERA(),MARK[ERA()]); landmark.position.set(15,height(15,-31)-.3,-31); landmark.rotation.y=-.3; landmark.scale.setScalar(1.15); scene.add(landmark); }
  { const pl=PN(); if(pl!==wasUp&&me){ const was=wasUp; wasUp=pl; if(station){ gone(station); station=null; stKey=''; } if(seaG){ gone(seaG); seaG=null; } fxD=null; me.visible=true; goal=route=null; air=vy=0; FL.vx=FL.vz=FL.vy=0; FL.h=.9; const u=me.userData; if(u.body){ u.body.rotation.x=u.body.rotation.z=0; }
      if(pl){ ORB.y=pl==='sea'?-500:pl==='moon'?1400:pl==='mars'?2200:600; const [x,z]=orbAt(Farm.OCORE); me.position.set(x+1.2,ORB.y+.9,z+1.2); if(pl==='orb') buildAst(); if(pl==='sea') buildSea(); else if(pl==='moon'||pl==='mars'){ (pl==='mars'?buildMars:buildMoon)(); FL.h=0; me.position.y=ORB.y; } else if(!globe){ globe=makeGlobe(); scene.add(globe); } } else { const sea=was==='sea',[x,z]=World.SITES[sea?'sub':was==='moon'||was==='mars'?was:'pad'],dz=sea?2:was==='moon'?-8:was==='mars'?8:9; me.position.set(x+2,foot(x+2,z+dz,50),z+dz); stand=[1e9,1e9]; lay(me.position.x,me.position.z,true); }
      if(globe) globe.visible=pl==='orb'; if(walking) placeWalk(true,0); } if(pl&&pl===wasUp) buildStation(); helm(!!pl&&pl===wasUp); }
  if((G.won||G.era>6)&&!orbit){ orbit=model('orbit',ORBIT); orbit.position.set(-6,17,-75); orbit.rotation.y=.3; scene.add(orbit); }
  if(!G.won&&G.era<7&&orbit){ gone(orbit); orbit=null; }
}
// ---- 마을 사람들: 일손 가운데 앞의 몇이 이름과 제 모습을 가진 이웃이 된다 ----
let dog=null;
const LOOK={dalle:{skin:2,hair:'#7a4a2a',tied:true,c:'#f4d9a0',o:'#c96f5a',hat:-1,s:.56}, gomchi:{skin:1,hair:'#d9d6d0',tied:false,c:'#dfe6ea',o:'#4f6a7a',hat:0,s:.68}, sori:{skin:3,hair:'#3a2a26',tied:false,c:'#efe2c4',o:'#a8743c',hat:-1,s:.73}, bori:{skin:0,hair:'#8a5a34',tied:true,c:'#fff4e0',o:'#d9b98a',hat:6,s:.7},
  miru:{skin:3,hair:'#2f2c3a',tied:true,c:'#8a9a6a',o:'#5a4a3a',hat:2,s:.74}, soedol:{skin:1,hair:'#2a2422',tied:false,c:'#8d8d92',o:'#3c3a40',hat:-1,s:.79}, hanui:{skin:2,hair:'#4a4a7a',tied:true,c:'#d9d4ee',o:'#3f4a7c',hat:-1,s:.7}, nuri:{skin:0,hair:'#c9653a',tied:false,c:'#e9f4f2',o:'#2fa39a',hat:5,s:.66}};
function tag(text,bg,fg,w){ const c=document.createElement('canvas'); c.width=w; c.height=56; const x=c.getContext('2d'); x.fillStyle=bg; x.beginPath(); x.roundRect?x.roundRect(2,2,w-4,52,26):x.rect(2,2,w-4,52); x.fill(); x.fillStyle=fg; x.font='600 30px "IBM Plex Sans KR",sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(text,w/2,30);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; const s=new T.Sprite(new T.SpriteMaterial({map:t,depthWrite:false,fog:false})); s.scale.set(w/190,56/190,1); s.visible=false; return s; }
function walk(o,box,speed,dt,flatY){ const u=o.userData; if((u.wait-=dt)>0) return;
  const dx=u.to[0]-o.position.x,dz=u.to[1]-o.position.z,d=Math.hypot(dx,dz);
  if(d<.15){ u.wait=1+Math.random()*4; for(let n=0;n<6;n++){ u.to=[lerp(box[0],box[1],Math.random()),lerp(box[2],box[3],Math.random())]; if(!solid(u.to[0],u.to[1])) break; } return; }
  // 건물, 나무, 울타리 앞에서는 돌아선다
  { const nx=o.position.x+dx/d*speed*dt,nz=o.position.z+dz/d*speed*dt; if(!u.wet&&solid(nx,nz)&&!solid(o.position.x,o.position.z)){ u.to=[o.position.x,o.position.z]; return; } o.position.x=nx; o.position.z=nz; } const y=flatY?0:u.wet?SEA+.02:Math.max(height(o.position.x,o.position.z),SEA-.2); const R=u.rig;
  if(R&&R.hop){ u.hop=(u.hop||0)+dt*9; o.position.y=y+Math.max(0,Math.sin(u.hop))*.15; } else o.position.y=y+(R?Math.abs(Math.sin(u.ph||0))*.012:Math.abs(Math.sin(tick*speed*5))*.09*speed);
  let a=Math.atan2(-dz,dx); if(R){ a-=o.rotation.y; a=o.rotation.y+Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*5); } o.rotation.y=a; }
// ---- 하루와 날씨 ----
let place_='home', fresh=0; const W8={cover:.35,gloom:0,rain:0,snow:0,fog:0,storm:0,dark:0,mist:0,ash:0,cold:0}, FC=new T.Color(), KEY=(a,b,k)=>c1.set(a).lerp(c2.set(b),k);
function atmosphere(dt){ const p=walking?me.position:{x:0,y:0,z:0}; if((fresh-=dt)<0){ fresh=.5; place_=World.region(p.x,p.z); }
  const w=Farm.wxAt(G,place_), k=1-Math.exp(-dt*.55), to={cover:{clear:.3,cloud:.86,rain:.95,storm:1,snow:.92,fog:.7}[w],gloom:Math.max(place_==='ember'?.34:0,{clear:0,cloud:.42,rain:.78,storm:1,snow:.25,fog:.2}[w]),rain:w==='rain'?.55:w==='storm'?1:0,snow:w==='snow'?.75:0,fog:w==='fog'?1:0,storm:w==='storm'?1:0,mist:place_==='valley'?1:0,ash:place_==='ember'?1:0,cold:place_==='snow'?1:0,dark:0};
  if(tick<1) Object.assign(W8,to); for(const q in to) W8[q]=lerp(W8[q],to[q],k); const cv=walking&&inCave()?ss(2,-6,World.cave(p.x,p.z)-0)*ss(203,214,p.z):0; W8.dark=lerp(W8.dark,cv,1-Math.exp(-dt*3)); const D=W8.dark, open=1-D;
  const h=Farm.hour(G), a=(h-.25)*6.2832, el=Math.sin(a), day=ss(-.1,.2,el), dusk=Math.exp(-Math.pow((el-.03)/.2,2))*(1-W8.gloom*.45); uni.night.value=1-day; uni.dusk.value=dusk; uni.cover.value=W8.cover; uni.gloom.value=W8.gloom; uni.haze.value=Math.max(W8.fog,W8.mist*.25); uni.wet.value=lerp(uni.wet.value,W8.rain>.2?1:0,1-Math.exp(-dt*.25));
  uni.sunAt.value.set(Math.cos(a)*.95,el*1.05,-.68).normalize(); uni.moon.value.set(-Math.cos(a)*.8,-el*.95+.12,-.6).normalize();
  const lit=day>.35, src=lit?uni.sunAt.value:uni.moon.value; uni.sun.value.set(src.x,Math.max(src.y,.3),src.z).normalize(); const swap=ss(0,.22,Math.abs(day-.35)); // 해와 달이 바뀔 때 그림자가 튀지 않게 잠깐 어두워진다
  sun.color.copy(lit?KEY('#ffe2b0','#ff9a52',dusk):KEY('#8fa8e8','#8fa8e8',0)); sun.intensity=(lit?4.1*(1-dusk*.25):1.15)*swap*(1-W8.gloom*.78)*open;
  if(lampMat) lampMat.opacity=(1-day)*.45*open; uni.rim.value.copy(sun.color).multiplyScalar(sun.intensity*.32); FX.cut.uniforms.th.value=lerp(.8,.5,1-day); FX.mix.uniforms.k.value=lerp(.5,.8,1-day)*(1-.4*uni.snow.value);
  hemi.color.copy(KEY('#dcecff','#5d78c8',1-day)).lerp(c2.set('#aab6c8'),W8.gloom*.7*day); hemi.groundColor.copy(KEY('#c8a868','#2f3550',1-day)); hemi.intensity=(lerp(.78,2.1,day)*(1-W8.gloom*.34)+uni.flash.value*2.6)*lerp(1,.24,D);
  FC.copy(KEY('#cfe0dd','#262a48',1-day)).lerp(c2.set('#f0a878'),dusk*.5*(1-W8.gloom)); FC.lerp(KEY('#8d9aa8','#1c2033',1-day),W8.gloom*.85); FC.lerp(KEY('#d5dcd9','#3a405a',1-day),W8.fog*.8); FC.lerp(KEY('#9dbb9c','#1f3038',1-day),W8.mist*.55); FC.lerp(KEY('#8f6a5c','#2c1c24',1-day),W8.ash*.6); uni.hero.value.set(p.x,p.y+.7,p.z); const dq=D*(walking?deep(p.x,p.z):0); FC.lerp(c2.set('#14121c').lerp(c1.set('#0b2230'),dq),D); for(const o of caveOnly) o.visible=walking&&(D>.02||p.z>196&&p.z<285&&World.cave(p.x,p.z)<3);
  hemi.color.lerp(c2.set('#5fd0e0'),dq*.75); hemi.groundColor.lerp(c2.set('#2a4a78'),dq*.8); hemi.intensity*=1+dq*.35;
  scene.fog.color.copy(FC); uni.fogc.value.copy(FC).convertLinearToSRGB(); let far=lerp(230,120,W8.rain); far=lerp(far,88,W8.storm*.8); far=lerp(far,95,W8.snow); far=lerp(far,46,W8.fog); far=lerp(far,Math.min(far,105),W8.mist); far=lerp(far,Math.min(far,130),W8.ash); if(!walking) far+=30; scene.fog.far=lerp(far,42,D); scene.fog.near=lerp(lerp(32,2,Math.max(W8.fog,W8.rain*.8,W8.snow*.8,W8.mist*.8)),5,D);
  const sn=W8.snow>W8.rain; uni.amt.value=(sn?W8.snow:W8.rain)*open*(walking?1:.6); rain.visible=uni.amt.value>.02; uni.fall.value.set(sn?1.2:2.5+W8.storm*7,sn?1.9:19,sn?.02:.55,sn?.6:0);
  lightning(dt,W8.storm>.6&&D<.5);
  torch.position.set(p.x+.3,p.y+1.5,p.z+.2); torch.intensity=(G.tools.torch?16:3)*D*(1-dq*.62)*(.93+Math.sin(tick*13)*.05+Math.sin(tick*29)*.03)+(1-day)*open*(G.tools.torch?6:1.5)*(walking?1:0); let nd=1e9; spark.intensity=0; const ht=walking?ss(17,3,World.lavaD(p.x,p.z)):0; glowMat.opacity=lerp(.08,.24,1-day)*(1+Math.sin(tick*1.3)*.08); if(homeMat){ const n=ss(.45,.95,1-day); homeMat.visible=doorMat.visible=n>.01; homeMat.opacity=n*.5*(1+Math.sin(tick*2.1)*.05); doorMat.opacity=n*.9; } spark.color.set(ht>0?'#ff6a20':'#7fd8ff'); if(ht>0){ let b=1e9; for(const f of [[208,75],[219,75],[213,87],...World.FLOW]){ const q=Math.hypot(f[0]-p.x,f[1]-p.z); if(q<b){ b=q; spark.position.set(lerp(p.x,f[0],Math.min(1,4/q)),p.y+.6,lerp(p.z,f[1],Math.min(1,4/q))); } } spark.intensity=ht*(9+Math.sin(tick*5)*1.2); } else if(dq>.3){ for(const [a,b] of clumps){ const q=Math.hypot(a-p.x,b-p.z); if(q<nd){ nd=q; const k=Math.min(1,1.6/Math.max(.1,q)); spark.position.set(lerp(a,p.x,k),p.y+1.3,lerp(b,p.z,k)); } } spark.color.set('#5ff0e0'); spark.intensity=11*dq; } else if(D>.2) for(const [i,o] of wild) if(o.userData.kind==='crystal'&&o.userData.on){ const q=o.position.distanceToSquared(me.position); if(q<nd){ nd=q; spark.position.copy(o.position).y+=1; spark.intensity=9*D; } }
  if(DEEP()){ // 바닷속: 위에서 내려오는 옅은 빛, 등대를 이을수록 멀리 보인다
    uni.night.value=.12; uni.dusk.value=uni.cover.value=uni.gloom.value=uni.haze.value=0; sun.color.set('#d8f6ff'); sun.intensity=1.45; uni.sun.value.set(.25,.93,.2).normalize(); uni.rim.value.copy(sun.color).multiplyScalar(.5); hemi.color.set('#8fdcff'); hemi.groundColor.set('#c8c090'); hemi.intensity=1.05;
    FC.set('#247a9e'); scene.fog.color.copy(FC); uni.fogc.value.copy(FC).convertLinearToSRGB(); scene.fog.near=5; scene.fog.far=Farm.seaReach(G)+16; rain.visible=false; uni.amt.value=0; torch.intensity=spark.intensity=0; }
  else if(MARSY()){ // 화성: 노을빛 하늘과 붉은 먼지. 가꿀수록 하늘이 조금씩 파래진다
    const gr=Math.min(1,Farm.landGreen(G,'mars')/6); uni.night.value=0; uni.dusk.value=.75-.45*gr; uni.cover.value=0; uni.gloom.value=0; uni.haze.value=.5; sun.color.set('#ffd29a'); sun.intensity=2.7; uni.sun.value.set(.62,.3,.42).normalize(); uni.rim.value.copy(sun.color).multiplyScalar(.9); hemi.color.set('#ffd0b0'); hemi.groundColor.set('#c8683c'); hemi.intensity=1.05;
    FC.set('#e8a878').lerp(TMPC.set('#cfe0f0'),gr*.6); scene.fog.color.copy(FC); uni.fogc.value.copy(FC).convertLinearToSRGB(); { const gu=calm?0:ss(.7,1,.5+.5*Math.sin(tick*.16)); scene.fog.near=lerp(120,30,gu); scene.fog.far=lerp(560,200,gu); } rain.visible=false; uni.amt.value=0; torch.intensity=spark.intensity=0; }
  else if(MOONY()){ // 달: 까만 하늘에 별과 지구, 센 햇빛과 긴 그림자
    uni.night.value=1; uni.dusk.value=uni.cover.value=uni.gloom.value=uni.haze.value=0; sun.color.set('#fff6e8'); sun.intensity=3; uni.sun.value.set(.55,.5,.4).normalize(); uni.rim.value.copy(sun.color).multiplyScalar(.8); hemi.color.set('#c8d0ff'); hemi.groundColor.set('#d8d4e8'); hemi.intensity=.85;
    FC.set('#23243a'); scene.fog.color.copy(FC); uni.fogc.value.copy(FC).convertLinearToSRGB(); scene.fog.near=420; scene.fog.far=1500; rain.visible=false; uni.amt.value=0; torch.intensity=spark.intensity=0; }
  else if(ALOFT()){ // 정거장: 별이 뜬 까만 하늘, 센 햇빛, 발아래에서 올라오는 푸른 빛
    uni.night.value=1; uni.dusk.value=uni.cover.value=uni.gloom.value=uni.haze.value=0; sun.color.set('#fff6e8'); sun.intensity=3.3; uni.sun.value.set(.45,.75,.35).normalize(); uni.rim.value.copy(sun.color).multiplyScalar(1); hemi.color.set('#cdb8ff'); hemi.groundColor.set('#4f9ae8'); hemi.intensity=1.3;
    if(!calm) for(const f of seaF){ if(f.float){ f.o.position.y=f.y0+Math.sin(tick*.25+f.ph)*.5; f.o.rotation.set(tick*.2+f.ph,tick*.13+f.ph,0); } else if(f.spin) f.o.rotation.y=tick*f.spin; else if(f.roll) f.o.rotation.z=tick*f.roll; }
    FC.set('#2b6cb0'); scene.fog.color.copy(FC); uni.fogc.value.copy(FC).convertLinearToSRGB(); scene.fog.near=4000; scene.fog.far=20000; rain.visible=false; uni.amt.value=0; torch.intensity=spark.intensity=0; }
  { const off=!!(ALOFT()||DEEP()), sn=!off&&me.position.z>150; for(const o of snowOnly) o.visible=sn;
    // 땅을 떠나 있는 동안에는 땅의 풀과 숲처럼 어디서나 그려지던 무거운 것들을 그리지 않는다 (거기서는 보이지 않는다)
    if(off!==offE){ offE=off; if(off){ earthHid=scene.children.filter(o=>o.visible&&o.isMesh&&!o.frustumCulled&&(o.isInstancedMesh||(o.geometry.instanceCount&&isFinite(o.geometry.instanceCount))||o.geometry.attributes.position.count>60000)); for(const o of earthHid) o.visible=false; } else { for(const o of earthHid) o.visible=true; earthHid=[]; } } }
  skyLights(); if(aurora){ const k=ALOFT()||DEEP()?0:ss(215,285,me.position.z)*ss(120,60,me.position.x)*uni.night.value; aurora.visible=k>.01; aurora.userData.k.value=k; } { const lf=marks.get('slift'); if(lf&&lf.userData.pod&&!calm) lf.userData.pod.position.y=150+Math.sin(tick*.12)*125; }
  floats.forEach((o,i)=>{ o.position.y=SEA+.25+Math.sin(tick*.8+i*2)*.12; o.rotation.z=Math.sin(tick*.6+i)*.025; }); dome.position.copy(cam.position); dome.visible=!DEEP(); water.visible=!DEEP()&&!LANDY(); scene.background=DEEP()?FC:null; water.position.x=cam.position.x; water.position.z=cam.position.z; WN.value=ALOFT()?0:uni.night.value; water.scale.setScalar(ALOFT()?2.2:1); }
// ---- 안내: 찾을 것의 작은 그림과 그 위에 띄우는 표시 ----
// 작은 그림은 게임 속 물건을 화면 한구석에 잠깐 그려서 뜬다. 같은 frame의 본 그림이 그 자리를 덮으므로 눈에 보이지 않는다
const shots={}, shotKind={}, shotQ=[], wants=[]; let kid, shotScene, shotCam, shotCan, shotDark, shotS=-1, wantList=[];
function shoot(){ const key=shotQ.shift(), [kind,id]=key.split(':'), own=kind==='job', o=own?(vein[id]?vein[id][0]:pick.find(o=>o.userData.job===id)):(shotKind[key]=shotKind[key]||(kind==='pet'?petModel(id):kind==='folk'?(MD&&MD[id]?villager(id):person(0,false,0,LOOK[id])):kind==='crop'?model('c'+id,cropParts(id)):nodeModel(id,0))); shots[key]=''; if(!o) return; if(statWait>0){ shotQ.push(key); return; } // 들의 것은 한 번 만든 모형을 다시 쓴다. 받아 온 모델의 그림이 아직 안 풀렸으면 다음에 찍는다
  if(!shotScene){ shotScene=new T.Scene(); shotScene.background=new T.Color('#fff6cf'); shotScene.add(new T.HemisphereLight('#fffaf0','#a89878',2.4)); const d=new T.DirectionalLight('#fff2d8',2.2); d.position.set(4,7,5); shotScene.add(d); shotCam=new T.PerspectiveCamera(28,1,.1,400); shotCan=document.createElement('canvas'); shotCan.width=shotCan.height=128; }
  const par=o.parent, p=o.position.clone(), r=o.rotation.clone(), s=o.scale.clone(), v=o.visible; shotScene.add(o); o.position.set(0,0,0); o.rotation.set(0,.6,0); o.scale.setScalar(o.userData.full||1); o.visible=true; o.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(o), c=box.getCenter(new T.Vector3()), rad=box.getSize(new T.Vector3()).length()/2; shotCam.position.set(.5,.42,1).normalize().multiplyScalar(rad/Math.sin(.244)).add(c); shotCam.lookAt(c); shotCam.updateMatrixWorld();
  const S=96, z=R.getSize(new T.Vector2()), e=R.domElement, k=Math.round(R.getPixelRatio()*S); R.setRenderTarget(null); R.setViewport(0,0,S,S); R.setScissor(0,0,S,S); R.setScissorTest(true); R.render(shotScene,shotCam); R.setScissorTest(false); R.setViewport(0,0,z.x,z.y);
  shotCan.getContext('2d').drawImage(e,0,e.height-k,k,k,0,0,128,128); shots[key]=shotCan.toDataURL('image/jpeg',.86);
  { shotScene.overrideMaterial=shotDark=shotDark||new T.MeshBasicMaterial({color:'#b9ad8c'}); R.setViewport(0,0,S,S); R.setScissor(0,0,S,S); R.setScissorTest(true); R.render(shotScene,shotCam); R.setScissorTest(false); R.setViewport(0,0,z.x,z.y); shotScene.overrideMaterial=null; shotCan.getContext('2d').drawImage(e,0,e.height-k,k,k,0,0,128,128); shots['!'+key]=shotCan.toDataURL('image/jpeg',.8); } // 도감에서 아직 못 만난 것은 그림자로 보인다
  shotScene.remove(o); if(own){ par.add(o); o.position.copy(p); o.rotation.copy(r); o.scale.copy(s); o.visible=v; } }
const barGeo=new T.PlaneGeometry(1,1), barMat=c=>new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true,opacity:.92,fog:false}), BAR={back:barMat('#2b2a35'),grow:barMat('#7ed957'),stall:barMat('#a9c1d6')};
// 자라는 밭 위에는 얼마나 자랐는지 막대로, 자라지 않는 계절에는 푸르스름하게 보인다
function growBar(){ const g=new T.Group(), a=new T.Mesh(barGeo,BAR.back), b=new T.Mesh(barGeo,BAR.grow); a.scale.set(1.04,.2,1); a.renderOrder=6; b.renderOrder=7; g.add(a,b); g.position.y=1.3; g.visible=false; return g; }
const spot=a=>{ const p=V3(a[0],a[1]); p.y=Math.max(p.y,SEA); return p; }; // 옛 기록의 찾아온 일이 물가에 있어도 물 위에 보이게
function wantMark(){ const g=new T.Group(), ring=new T.Mesh(new T.RingGeometry(.78,1,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffd54a',transparent:true,opacity:.95,fog:false,polygonOffset:true,polygonOffsetFactor:-4})); ring.position.y=.12; g.add(ring,model('want',[['cone','*#ffd54a',0,0,0,.42,.56,.42,0,Math.PI],['sph','*#fff8e0',0,.5,0,.24,.24,.24]])); scene.add(g); return g; }
function frame(dt){
  if(shotQ.length&&R) shoot();
  if(C.spin){ const a=Math.abs(C.spin)<.004?C.spin:C.spin*Math.min(1,dt*9); C.yaw+=a; C.spin-=a; } // 내려다보는 방향을 부드럽게 돌린다
  slow=lerp(slow,dt,.03); if(slow>.04&&beat-dropAt>90){ dropAt=beat; slow=.025; // 느린 기기에서는 해상도, 풀, 그림자 순서로 덜어 낸다
    if(ratio>.7){ ratio*=.85; R.setPixelRatio(ratio); size(); } else if(tier===0){ tier=1; grass.geometry.instanceCount=Math.floor(grass.geometry.instanceCount*.45); } else if(tier===1){ tier=2; FX.on=false; } else if(tier===2){ tier=3; sun.castShadow=false; } }
  tick+=dt; uni.t.value=calm?0:tick; const s=Farm.season(G), k=1-Math.exp(-dt*1.2);
  uni.snow.value=lerp(uni.snow.value,s===3&&!ALOFT()&&!['waste','ember'].includes(place_)?1:0,k); atmosphere(dt); uni.aut.value=lerp(uni.aut.value,s===2&&!ALOFT()?1:0,k);
  for(const o of pick){ const u=o.userData, goal=u.on?u.full:0; if(u.fall>0){ u.fall-=dt; const q=Math.min(1,(1.15-u.fall)/.8); o.quaternion.setFromAxisAngle(u.ax,q*q*1.48).multiply(u.q0); if(q>=1&&!u.thud){ u.thud=1; on.fell&&on.fell(); } }
    else if(u.s!==goal){ u.s=Math.abs(goal-u.s)<.01?goal:lerp(u.s,goal,1-Math.exp(-dt*7)); o.scale.setScalar(Math.max(u.s,.001)); o.visible=u.s>.02; if(u.q0&&u.s<.03){ o.quaternion.copy(u.q0); u.q0=null; u.thud=0; } }
    if(!calm&&u.on){ if(u.box){ const v=u.rig&&u.rig.hop?1.1:u.job==='wolf'||u.kind==='wolfw'?.95:u.kind==='woolly'?.35:.6; walk(o,u.box,v,dt); if(u.rig) pose(o,dt,u.wait<=0?v:0); } else if(u.job==='fish') o.position.y=SEA+.12+Math.sin(tick*2+o.position.x)*.12; }
    if(u.shake>0&&!u.q0){ u.shake-=dt; o.rotation.z=calm?0:Math.sin(u.shake*45)*u.shake*.35; } }
  for(const t of tiles) if(t.o){ if(t.pop<1){ t.pop=calm?1:Math.min(1,t.pop+dt*3.4); const q=t.pop; t.o.scale.setScalar(1+Math.sin(q*Math.PI*2)*.12*(1-q)-(1-q)*.35); } if(t.crop){ const x=t.o.position.x,z=t.o.position.z; if(!calm){ t.crop.rotation.z=Math.sin(tick*1.7+x*1.3)*.045; t.crop.rotation.x=Math.cos(tick*1.3+z*1.7)*.035; } // 작물이 바람에 흔들린다
    const close=!walking||Math.hypot(x-me.position.x,z-me.position.z)<7; t.flag.visible=t.ripe&&close; t.bar.visible=!t.ripe&&close; if(t.bar.visible){ const b=t.bar.children[1], g=Math.max(.04,t.g); t.bar.quaternion.copy(cam.quaternion); b.material=t.stall?BAR.stall:BAR.grow; b.scale.set(g,.13,1); b.position.x=(g-1)/2; } if(t.flag.visible){ t.flag.position.y=1.5+(calm?0:Math.sin(tick*3+x)*.08); t.flag.rotation.y=tick; } } } // 다 익었다는 표시는 가까이 있는 밭에만 띄운다
  const hr=Farm.hour(G), bed=hr<.17||hr>.9; // 깊은 밤에는 집으로 들어간다
  for(const p of people){ const u=p.userData, d=Math.hypot(me.position.x-p.position.x,me.position.z-p.position.z);
    if(u.folk){ const s=G.folk[u.folk], a=s&&Farm.folkAsk(G,u.folk); u.tag.visible=walking&&d<11; u.bang.visible=u.tag.visible&&!!s&&(!s.met||!!(a&&a.done)); }
    if(calm) continue;
    if(festO){ const k=people.indexOf(p), a=k/people.length*6.283, F0=festO.position, tx=F0.x+Math.cos(a)*2.7, tz=F0.z+Math.sin(a)*2.7, dx=tx-p.position.x, dz=tz-p.position.z, L=Math.hypot(dx,dz); p.visible=true; u.bed=false; u.body.rotation.x=0; // 축제에는 밤에도 모두 마당에 둘러선다
      if(L>.15){ const st=Math.min(L,1.7*dt); p.position.x+=dx/L*st; p.position.z+=dz/L*st; p.position.y=Math.max(height(p.position.x,p.position.z),SEA-.2); p.rotation.y=Math.atan2(dx,dz); swing(p,.6,tick*7+p.id); }
      else { p.rotation.y=Math.atan2(F0.x-p.position.x,F0.z-p.position.z); swing(p,0,0); u.body.position.y=Math.abs(Math.sin(tick*4+p.id))*.09; for(const i of [2,3]) u.limbs[i].rotation.x=-2.5+Math.sin(tick*4+p.id+i)*.3; } u.to=[p.position.x,p.position.z]; continue; }
    if(bed!==!!u.bed){ u.bed=bed; if(bed){ const H=tiles.filter(t=>t.o&&Farm.BUILD[t.key]&&Farm.BUILD[t.key].hands&&t.key!=='drone'), h=H.length&&H[p.id%H.length].o.position; if(h) u.to=[h.x,h.z+.8]; u.wait=0; } else p.visible=true; }
    if(bed&&(!p.visible||Math.hypot(u.to[0]-p.position.x,u.to[1]-p.position.z)<.3)){ p.visible=false; continue; }
    if(u.folk&&walking&&d<2.4&&!bed){ const a=Math.atan2(me.position.x-p.position.x,me.position.z-p.position.z)-p.rotation.y; p.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*6); swing(p,0,0); u.body.rotation.x=0; continue; } // 다가오면 일을 멈추고 돌아본다
    walk(p,[-12.8,12.8,-8.3,8.1],.9,dt); if(u.wait>0&&!u.busy){ u.busy=1; u.wait+=4; } // 한자리에서 일하는 시간을 넉넉히
    if(u.wait<=0){ u.busy=0; p.rotation.y+=Math.PI/2; swing(p,.6,tick*7+p.id); u.body.rotation.x=0; }
    else { swing(p,0,0); const a=Math.sin(tick*5.5+p.id), pick=people.indexOf(p)%2; const lean=u.body.rotation.x=pick?.5:.16+a*.05; u.limbs[0].rotation.x=u.limbs[1].rotation.x=-lean; for(const i of [2,3]){ const l=u.limbs[i]; l.rotation.x=pick?-.55+Math.sin(tick*5.5+p.id+i*2)*.25:-1.15+a*.5; l.userData.low.rotation.x=pick?-.25:-.55; } } } // 멈춰 선 일꾼은 괭이질을 하거나 허리를 굽혀 작물을 돌본다 (다리는 반대로 돌려 곧게 세운다)
  if(dog&&!calm){ const u=dog.userData, q=dog.position, m=me.position, d=Math.hypot(m.x-q.x,m.z-q.z), yard=walking&&Math.abs(m.x)<17&&m.z>-11&&m.z<17, run=yard&&d>4&&d<9; // 마당에 들어온 주인공을 따라다니고, 밤에는 집 앞에서 잔다
    if(bed){ const h=tiles.find(t=>t.o&&Farm.BUILD[t.key]&&Farm.BUILD[t.key].hands); if(h){ u.to=[h.o.position.x+1,h.o.position.z+.9]; if(Math.hypot(u.to[0]-q.x,u.to[1]-q.z)<.3) u.wait=1; } }
    else if(yard&&d<9){ if(d>1.7){ u.to=[m.x,m.z]; u.wait=0; } else u.wait=Math.max(u.wait,.5); }
    const x=q.x, z=q.z; walk(dog,[-12.8,12.8,-8.3,8.1],run?2.7:1.1,dt); pose(dog,dt,Math.hypot(q.x-x,q.z-z)>1e-5?(run?1.6:.6):0); }
  if(fxD) sink(dt); else if(fxR) rise(dt); else if(walking) (LANDY()?hop:ALOFT()?drift:stroll)(dt);
  feel(dt);
  if(!calm) for(const q of herd) pose(q,dt,0);
  if(orbit&&!calm) orbit.rotation.z+=dt*.05;
  const smoke=tiles.filter(t=>['fire','kiln','forge','bloom','factory','steam'].includes(t.key));
  puffs.forEach((p,i)=>{ const src=smoke[i%Math.max(1,smoke.length)]; p.m.visible=!calm&&!!src; if(!src) return; p.a+=dt*.28; if(p.a>1) p.a-=1; const q=MD&&PUFF[src.key]; p.m.position.copy(src.o.position); if(q){ p.m.position.x+=q[0]; p.m.position.z+=q[2]; } p.m.position.y=(q?q[1]:1.4+(src.key==='factory'?1.4:src.key==='fire'?-.5:.5))+p.a*2.6; p.m.position.x+=Math.sin(p.a*4+i)*.25+p.a*.7; p.m.scale.setScalar(.25+p.a*.75); p.m.material.opacity=.26*(1-p.a); });
  if(ghost) ghost.position.y=.1+(calm?0:Math.sin(tick*5)*.05);
  R.shadowMap.needsUpdate=(++beat%2===0); // 그림자는 두 장에 한 번만 다시 그려 가볍게
  me.visible=!fxR; if(fxR); else if(walking) placeWalk(false,dt); else place();
  const fx=walking?me.position.x-Math.sin(L.yaw)*13:C.x,fz=walking?me.position.z-Math.cos(L.yaw)*13:C.z-6; uni.focus.value.set(fx,fz); uni.span.value=walking?42:66; uni.me.value.set(me.position.x,me.position.z);
  const e=walking?19:32,sx=Math.round((walking?fx+Math.sin(L.yaw)*4:0)/2)*2,sz=Math.round((walking?fz+Math.cos(L.yaw)*4:0)/2)*2,sc=sun.shadow.camera; sun.target.position.set(sx,0,sz); sun.position.copy(uni.sun.value).multiplyScalar(45).add(sun.target.position); if(sc.right!==e){ sc.left=sc.bottom=-e; sc.right=sc.top=e; sc.updateProjectionMatrix(); }
  for(const f of flowers) f.visible=uni.snow.value<.5&&['home','field','plain','valley','lake'].includes(place_);
  for(const g of flies){ const u=g.userData,a=calm?u.p:u.p+tick*.35,w=calm?.4:Math.sin(tick*16+u.p)*.9; g.visible=uni.snow.value<.3&&uni.night.value<.5&&W8.rain<.2&&['home','field','plain','valley','lake'].includes(place_); const x=(walking?me.position.x:C.x)+Math.sin(a*.9+u.p)*(3+u.p%4),z=(walking?me.position.z-2:C.z)+Math.cos(a*.7+u.p*2)*(3+u.p%3); g.position.set(x,Math.max(height(x,z),SEA)+.75+Math.sin(a*2.3)*.3,z); g.rotation.y=a; u.a.rotation.z=w; u.b.rotation.z=-w; }
  const birdy=place_==='waste'?'#3a2c2a':place_==='isle'||place_==='sea'||place_==='lake'?'#ffffff':null, hall=W8.dark>.3; for(const g of birds){ const u=g.userData,a=u.p+tick*(.22+u.i*.012),R1=hall?2.5+u.i*.35:10+u.i*2.4,w=calm?.2:Math.sin(tick*(hall?13:7)+u.p)*.7; g.visible=walking&&!PN()&&W8.storm<.5&&(hall||uni.night.value<.6); const bx=hall?16:me.position.x,bz=hall?234:me.position.z-6; g.position.set(bx+Math.cos(a)*R1,(hall?4.2+(u.i%4)*.5:Math.max(me.position.y,0)+9+u.i*1.1)+Math.sin(a*2)*.5,bz+Math.sin(a)*R1); g.rotation.y=-a+Math.PI; g.scale.setScalar(hall?.42:.8); u.a.rotation.z=w; u.b.rotation.z=-w; u.mt.color.set(birdy&&!hall?birdy:['#e8604a','#4fb8a8','#8fc94a','#f0b83c'][u.i%4]); }
  if(bob&&bob.visible) bob.children[0].position.y=SEA+(bob.userData.bite?-.12+Math.sin(tick*22)*.07:Math.sin(tick*2)*.03);
  if(beat%3===0) lay(walking?me.position.x-Math.sin(L.yaw)*8:0,walking?me.position.z-Math.cos(L.yaw)*8:0,false); plantTrees(walking?me.position.x:0,walking?me.position.z:0);
  for(const m of marks.values()){ const u=m.userData; if(u.pet&&!calm){ const v=u.rig?.5:.25; walk(m,u.box,v,dt); if(u.rig) pose(m,dt,u.wait<=0?v:0); } for(const o of m.children) if(o.userData.heart){ o.position.y+=Math.sin(tick*3+m.position.x)*.004; o.rotation.y=tick*1.5; } }
  for(const m of marks.values()) for(const o of m.children) if(o.userData.bob){ o.rotation.z=calm?0:Math.sin(tick*1.2+o.position.x)*.05; o.position.y=SEA-m.position.y+(calm?0:Math.sin(tick*1.6+o.position.z)*.07); }
  const tg=on.aim&&on.aim(); if(tg&&!beacon){ beacon=new T.Mesh(new T.CylinderGeometry(.7,.7,60,16,1,true),new T.MeshBasicMaterial({color:'#ffc83a',transparent:true,opacity:.3,depthWrite:false,fog:false,side:T.DoubleSide})); scene.add(beacon); } if(beacon){ beacon.visible=!!tg&&walking; if(tg){ beacon.position.set(tg[0],Math.max(height(tg[0],tg[1]),SEA)+29,tg[1]); const q=Math.hypot(tg[0]-me.position.x,tg[1]-me.position.z); beacon.material.opacity=.32*ss(5,16,q); beacon.scale.set(1+q*.012,1+q*.006,1+q*.012); } }
  { const s=Farm.season(G); if(s!==shotS){ shotS=s; for(const k in shots) delete shots[k]; } // 계절이 바뀌면 그림도 새로 뜬다
    for(let i=0;i<Math.max(wants.length,wantList.length);i++){ const w=wantList[i]; let m=wants[i]; if(!w||!walking||(w.o&&!w.o.userData.on)){ if(m) m.visible=false; continue; } if(!m) m=wants[i]=wantMark();
      const p=w.o?w.o.position:w.at?spot(w.at):at(w.tile), u=w.o&&w.o.userData; if(u&&u.top===undefined){ const s=w.o.scale.x||1; u.top=clamp((new T.Box3().setFromObject(w.o).max.y-p.y)/s*(u.full||1),.7,2.6); }
      const q=Math.hypot(p.x-me.position.x,p.z-me.position.z), k=clamp(q/9,1,2.4); m.visible=true; m.position.copy(p); m.children[0].scale.setScalar((w.o?(u.job==='rabbit'?.6:1):1.1)*(1+Math.sin(tick*5)*.08)); m.children[1].position.y=(u?u.top:w.at?1:.45)+.45*k+(calm?0:Math.sin(tick*4)*.12); m.children[1].scale.setScalar(k); m.children[1].rotation.y=tick*2; } }
  { const w=walking&&wantList.find(w=>w.kid); if(w&&!kid){ kid=MD&&MD.sori?villager('sori',0,.82):person(0,false,1); if(!MD||!MD.sori) kid.scale.setScalar(.5); scene.add(kid); } if(kid){ kid.visible=!!w; if(w){ kid.position.copy(spot(w.at)); kid.rotation.y=Math.atan2(me.position.x-w.at[0],me.position.z-w.at[1]); } } } // 길 잃은 아이는 그 자리에 서서 이쪽을 본다
  { const up=ALOFT(); cam.near=up?.3:walking?.12:.5; cam.far=up?9000:900; if(orbit){ orbit.visible=!up||wasUp==='orb'; if(up) orbit.position.set(ORB.x-34,ORB.y+9,ORB.z-30); else orbit.position.set(-6,17,-75); } } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); R.render(scene,cam); fxDraw();
}
const waterAt=(x,z)=>World.lakeQ(x,z)<78?'lake':(x>60&&x<140&&z>-30&&z<100)||(x<-55&&z>25)&&World.region(x,z)!=='sea'?'river':'sea';
return { blocks, init, frame, sync, hit, at, zoom, pan, screen,
  bind(g,h){ if(G!==g&&me){ gone(me); me=null; route=null; air=vy=0; wasUp=false; if(station){ gone(station); station=null; stKey=''; } if(globe) globe.visible=false; fxR=null; } G=g; on=h; markEra=-1; }, get pos(){ return me&&[me.position.x,me.position.z]; }, get yaw(){ return L.yaw; }, get heading(){ return me?me.rotation.y:0; }, get eye(){ return walking?null:[C.x,C.z,C.yaw]; }, get pitch(){ return L.pitch; }, get region(){ return place_; }, get cave(){ return W8.dark>.4; }, get afloat(){ return !!boatKind; }, get air(){ return air; }, jump, get auto(){ return route; }, travel(x,z){ if(ALOFT()) return; goal=null; stuck=0; route=plan(x,z); }, halt(){ route=null; },
  look(y,p){ L.yaw=y; L.pitch=p; }, teleport(x,z){ if(ALOFT()) return; me.position.set(x,foot(x,z,-50),z); goal=route=null; air=vy=0; stand=[1e9,1e9]; lay(x,z,true); placeWalk(true,0); sync(); },
  near5(){ return !walking||!me||Math.hypot(me.position.x,me.position.z)<40; },
  cast(on){ if(!bob){ bob=new T.Group(); bob.add(model('bob',[['sph','#e2483c',0,.06,0,.22,.22,.22],['cyl','#fff4dc',0,.2,0,.05,.22,.05]]),new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:'#fff8e8'})),model('rod',[['tap','#8a5d3b',0,.7,0,.05,1.5,.05]])); scene.add(bob); } bob.visible=!!on; bob.userData.bite=on==='bite'; if(!on||on==='bite') return; const a=me.rotation.y,p=me.position,s=Math.sin(a),c=Math.cos(a); let d=2.5; while(d<8&&height(p.x+s*d,p.z+c*d)>SEA-.3) d+=.5; d+=1;
    const A=new T.Vector3(p.x+s*.25,p.y+.5,p.z+c*.25),R=bob.children[2]; R.position.copy(A); R.rotation.set(.7,a,0,'YXZ'); bob.children[0].position.set(p.x+s*d,SEA,p.z+c*d); const tip=new T.Vector3(0,1.45,0).applyEuler(R.rotation).add(A),e=bob.children[0].position,L1=[]; for(let i=0;i<=12;i++){ const k=i/12; L1.push(new T.Vector3(lerp(tip.x,e.x,k),lerp(tip.y,e.y+.2,k)-Math.sin(k*3.14)*.35,lerp(tip.z,e.z,k))); } bob.children[1].geometry.setFromPoints(L1); },
  shore(){ if(!me) return null; const p=me.position; for(const d of [1,3,5]){ const x=p.x+Math.sin(me.rotation.y)*d,z=p.z+Math.cos(me.rotation.y)*d; if(height(x,z)<SEA-.55&&!(bridge()&&World.deck(x,z)&&d<2)) return waterAt(x,z); } return null; }, waterAt, get stride(){ return phase; }, get herd(){ return herd; },
  keys, get walking(){ return walking; }, walk(v){ walking=v; goal=route=null; air=vy=0; keys.x=keys.y=0; if(!v&&me){ C.x=clamp(me.position.x*.5,-6,6); C.z=-1; } unstick(); size(); if(v&&me) placeWalk(true,0); }, unstick,
  go(h,done){ if(ALOFT()&&!h.orb&&h.sea===undefined&&h.moon===undefined&&h.ast===undefined) return; route=null; const p=h.far||(h.o?h.o.position:at(h.tile)), r=h.site?4.5:h.pet?2.4:h.sign!==undefined?2.6:h.poi!==undefined?3:h.job==='fish'?9:h.tile!==undefined?1.5:1.6; if(h.job==='fish'&&me.position.z>-20) goal={x:3,z:-24,reach:1.5,done}; else goal={x:p.x,z:p.z,reach:r,done}; stuck=0; },
  liftoff(done,k='pad'){ const s=marks.get('s'+k),r=s&&s.userData.rocket; if(!r||calm) return done(); goal=route=null; fxR={t:0,r,f:s.userData.flame,s,done}; }, get up(){ return ALOFT(); }, get deep(){ return DEEP(); }, get edge(){ return ALOFT()&&seaEdge; }, get hard(){ return ALOFT()?offList():null; }, get mars(){ return MARSY(); }, get moony(){ return MOONY(); }, get out(){ return DEEP()&&!inOrb(me.position.x,me.position.z); }, dive(done){ const s=marks.get('ssub'),r=s&&s.userData.subm; if(!r||calm) return done(); goal=route=null; me.visible=false; fxD={t:0,r,done}; },
  stroll(x,y){ P.set(x/innerWidth*2-1,1-y/innerHeight*2); ray.setFromCamera(P,cam); const o=ray.ray.origin,d=ray.ray.direction; if(ALOFT()){ const t=(ORB.y+.9-o.y)/d.y; if(t>0&&t<60){ goal={x:o.x+d.x*t,z:o.z+d.z*t,reach:.6}; } return; } for(let t=1;t<90;t+=.35){ const X=o.x+d.x*t,Z=o.z+d.z*t,Y=o.y+d.y*t; if(Y<foot(X,Z,me.position.y)){ goal={x:X,z:Z,reach:.2}; route=null; stuck=0; return; } } },
  near(){ if(!me) return null; const p=me.position; let b=null,d=1.9;
    if(ALOFT()){ const at=(x,z)=>({position:new T.Vector3(x,ORB.y,z),userData:{}}); let best=null,bd=1.5; for(const r of portO){ const q=Math.hypot(r.o.position.x-p.x,r.o.position.z-p.z); if(q<bd){ bd=q; best={orb:'port',c:r.c,o:r.o}; } }
      if(wasUp==='orb'&&Farm.orbOut(G)) for(const n of seaN){ const q=Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z)-1.6; if(q<bd&&n.glow.visible){ bd=q; best={ast:n.i,o:n.g}; } }
      if(LANDY()) for(const n of seaN){ const N=Farm.LANDS[wasUp].N[n.i], q=Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z)-(N.k==='ice'?1.6:N.k==='probe'?1.6:.8); if(q<bd&&n.glow.visible&&Math.abs(FL.h-N.h)<.9){ bd=q; best={moon:n.i,o:n.g}; } }
      if(DEEP()) for(const n of seaN){ const q=Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z)-(Farm.SEANODE[n.i].k==='wreck'?3:.8); if(q<bd&&n.glow.visible){ bd=q; best={sea:n.i,o:n.g}; } }
      for(const c in PS().m){ const [x,z]=orbAt(+c); for(let j=0;j<(PM()[PS().m[c]].racks||0);j++){ const q=Math.hypot(x+RACKAT[j][0]-p.x,z+RACKAT[j][1]-p.z); if(q<bd){ bd=q; best={orb:'rack',i:c*Farm.RACKS+j,o:at(x+RACKAT[j][0],z+RACKAT[j][1])}; } } }
      if(!best){ const [x,z]=orbAt(Farm.OCORE); if(Math.hypot(x-p.x,z-p.z)<1.1) best={orb:'down',o:at(x,z)}; } return best; } for(const o of people) if(o.userData.folk&&o.visible){ const dx=o.position.x-p.x,dz=o.position.z-p.z,q=Math.hypot(dx,dz); if(q<2.2&&(dx*Math.sin(me.rotation.y)+dz*Math.cos(me.rotation.y))>q*.3) return {folk:o.userData.folk,o}; } // 바라보고 선 이웃이 먼저
    for(const o of pick) if(o.userData.on){ const q=Math.hypot(o.position.x-p.x,o.position.z-p.z)-(o.userData.spot!==undefined?.5:0); if(q<d){ d=q; b=o; } }
    for(const k of [0,.9,1.5]){ const a=Math.round((p.x+Math.sin(me.rotation.y)*k)/W+CX),c=Math.round((p.z+Math.cos(me.rotation.y)*k)/W+CZ); if(a>=0&&c>=0&&a<Farm.COLS&&c<Farm.ROWS&&G.tiles[c*Farm.COLS+a]) return {tile:c*Farm.COLS+a}; }
    if(b) return b.userData.node!==undefined?{node:b.userData.node,o:b}:{job:b.userData.job,o:b}; for(const k of ['pad','sub','moon','mars','lift']){ const o=marks.get('s'+k); if(o&&(G.site[k]||0)>=Farm.SITE[k].cost.length&&Math.hypot(o.position.x-p.x,o.position.z-p.z)<7) return {site:k,o}; } for(const o of marks.values()) if((o.userData.pet||o.userData.sign!==undefined)&&Math.hypot(o.position.x-p.x,o.position.z-p.z)<3.2) return o.userData.pet?{pet:o.userData.pet,o}:{sign:o.userData.sign,o}; for(const o of marks.values()) if(o.userData.site&&(G.site[o.userData.site]||0)<Farm.SITE[o.userData.site].cost.length&&Math.hypot(o.position.x-p.x,o.position.z-p.z)<6) return {site:o.userData.site,o}; return null; },
  swingArm(job){ armed=.45; chop=job==='wood'; }, head(){ return screen(me.position,1.35); }, pad(r,b){ C.pad={r,b}; size(); },
  turn(a){ C.spin=(C.spin||0)+a; },
  digs(v){ digOn=!!v; sync(); }, // 땅을 일구는 중인지
  ghost(b){ if(ghost) gone(ghost); ghost=null; if(b){ ghost=b==='plot'?model('soilg',[['box','#8a6244',0,.06,0,1.84,.14,1.84]]):bld(b); ghost.visible=false; scene.add(ghost); } sync(); },
  aura(i){ if(i===auraAt) return; auraAt=i; sync(); }, // 힘이 닿는 둘레 칸을 초록으로 보인다 (null이면 지운다)
  lift(i){ for(const V of tiles) if(V.o) V.o.position.y=0; if(i!=null&&tiles[i].o) tiles[i].o.position.y=.45; }, // 옮기려고 고른 것을 들어 보인다
  mark(h){ ringMesh.visible=!!h; if(ghost) ghost.visible=!!h&&h.tile!==undefined; if(!h) return; if(h.o){ ringMesh.position.copy(h.o.position); ringMesh.scale.setScalar(h.site?2.4:h.poi!==undefined?1.8:h.o.userData.job==='rabbit'?.55:1); } else { ringMesh.position.copy(at(h.tile)); ringMesh.scale.setScalar(1.05); if(ghost){ ghost.position.x=ringMesh.position.x; ghost.position.z=ringMesh.position.z; } } ringMesh.position.y+=.12; },
  struck(h){ lastHit=h.o; h.o.userData.shake=.45; chip(h.o); },
  spot(id){ // 일이나 칸의 화면 위치
    if(id==='ui') return null; if(id[0]==='n'&&wild.has(+id.slice(1))) return screen(wild.get(+id.slice(1)).position,1.4); if(id[0]==='t'&&!isNaN(id.slice(1))) return screen(at(+id.slice(1)),1.2);
    const o=pick.find(o=>o.userData.job===id&&o.userData.on); return o?screen(o.position,1.4):null; },
  pickFor(id){ return pick.find(o=>o.userData.job===id&&o.userData.on); },
  seek(test){ if(!me) return null; let b=null,d=1e9; for(const o of pick) if(o.userData.on&&test(o.userData)){ const q=Math.hypot(o.position.x-me.position.x,o.position.z-me.position.z); if(q<d){ d=q; b=o; } } return b&&(b.userData.node!==undefined?{node:b.userData.node,o:b}:{job:b.userData.job,o:b}); }, // 조건에 맞는 가장 가까운 것
  shot(){ frame(1e-3); return R.domElement.toDataURL('image/jpeg',.92); }, // 그린 바로 다음에 읽어야 빈 그림이 아니다
  folkAt(id){ const o=people.find(o=>o.userData.folk===id); return o&&o.visible?o.position:null; },
  want(L){ wantList=L||[]; }, thumb(key,dark){ if(shots[key]===undefined&&!shotQ.includes(key)) shotQ.push(key); return shots[(dark?'!':'')+key]||''; },
};
})();
