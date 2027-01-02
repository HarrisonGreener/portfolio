/* DJ Selector, Stack's robot, in 3D. The body is Harry's own model, copied from the Stack app (stack/index.html, "Selector (cel shaded)"); the sitting, looking and waving is for this page.
   Loaded by services.js only when he is near the screen, and never on the light version. Uses the same three.js file as the fruit machine, so it only downloads once. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const S_PATH='M215 40 C160 22,96 26,64 52 C44 68,46 96,64 100 C80 104,86 84,100 76 C130 60,180 62,215 78Z';
function cnv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function markOn(g,cx,cy,R,cut){g.save();g.translate(cx,cy);g.beginPath();g.arc(0,0,R,0,Math.PI*2);{const gr=g.createLinearGradient(0,-R,0,R);gr.addColorStop(0,'#F2AE3D');gr.addColorStop(1,'#C8452B');g.fillStyle=gr}g.fill();g.clip();
  g.scale(R/100,R/100);g.translate(-100,-100);g.fillStyle=cut;const p=new Path2D(S_PATH);g.fill(p);g.translate(200,200);g.rotate(Math.PI);g.fill(p);g.restore()}
function markCanvas(cut,bg){const c=cnv(512,512),g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,512)}markOn(g,256,256,250,cut);return c}
function stripeCanvas(a,b,n){const c=cnv(64,256),g=c.getContext('2d');for(let i=0;i<n;i++){g.fillStyle=i%2?b:a;g.fillRect(0,i*256/n,64,256/n+1)}return c}
function eyeCanvas(){const c=cnv(256,256),g=c.getContext('2d'),r=g.createRadialGradient(128,128,0,128,128,128);
  r.addColorStop(0,'#1b120c');r.addColorStop(.22,'#1b120c');r.addColorStop(.26,'#ffd38a');r.addColorStop(.5,'#E1A73B');r.addColorStop(.72,'#9a5a16');r.addColorStop(.76,'#3a2414');r.addColorStop(1,'#3a2414');
  g.fillStyle=r;g.beginPath();g.arc(128,128,128,0,7);g.fill();g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.arc(92,84,26,0,7);g.fill();return c}
const tex=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
  function rbox(w,h,d,r,s=5,ry){r=Math.min(r,w/2-1e-4,d/2-1e-4);ry=Math.min(ry==null?r:ry,h/2-1e-4);const g=new T.BoxGeometry(w,h,d,s*2,s*2,s*2),p=g.attributes.position,n=g.attributes.normal,v=new T.Vector3(),c=new T.Vector3(),lo=new T.Vector3(-w/2+r,-h/2+ry,-d/2+r),hi=new T.Vector3(w/2-r,h/2-ry,d/2-r),sc=new T.Vector3(r,ry,r);
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);c.copy(v).clamp(lo,hi);const o=v.clone().sub(c);if(o.lengthSq()>1e-10){o.set(o.x/sc.x,o.y/sc.y,o.z/sc.z).normalize();const nn=new T.Vector3(o.x/sc.x,o.y/sc.y,o.z/sc.z).normalize();n.setXYZ(i,nn.x,nn.y,nn.z);v.set(c.x+o.x*sc.x,c.y+o.y*sc.y,c.z+o.z*sc.z);p.setXYZ(i,v.x,v.y,v.z)}}
    p.needsUpdate=true;n.needsUpdate=true;return g}
  const grad=(()=>{const d=new Uint8Array([88,150,205,255]);const g=new T.DataTexture(d,4,1,T.RedFormat);g.minFilter=g.magFilter=T.NearestFilter;g.generateMipmaps=false;g.needsUpdate=true;return g})();
  const toon=(c,o={})=>new T.MeshToonMaterial(Object.assign({color:c,gradientMap:grad},o));
  const INK=new T.MeshBasicMaterial({color:'#24120a',side:T.BackSide,toneMapped:false});
  function hull(geo,th){const g=geo.clone(),p=g.attributes.position,n=g.attributes.normal,acc=new Map(),k=i=>`${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for(let i=0;i<p.count;i++){const kk=k(i);const v=acc.get(kk)||[0,0,0];v[0]+=n.getX(i);v[1]+=n.getY(i);v[2]+=n.getZ(i);acc.set(kk,v)}
    for(let i=0;i<p.count;i++){const v=acc.get(k(i)),l=Math.hypot(v[0],v[1],v[2])||1;p.setXYZ(i,p.getX(i)+v[0]/l*th,p.getY(i)+v[1]/l*th,p.getZ(i)+v[2]/l*th)}p.needsUpdate=true;return g}
  const ol=(m,th=.018)=>{const o=new T.Mesh(hull(m.geometry,th),INK);o.castShadow=false;o.receiveShadow=false;o.renderOrder=-1;m.add(o);return m};
function model(){
  const cream=toon('#F4E8D2'),dark=toon('#3d2a1d'),brown=toon('#6B4423'),orange=toon('#E5802E');
  const stripeT=tex(stripeCanvas('#5a3a22','#8B5A2E',14));stripeT.wrapS=stripeT.wrapT=T.RepeatWrapping;
  const coil=toon('#ffffff',{map:stripeT});
  const bandCols=['#D9752B','#E1A73B','#B6452C'].map(c=>toon(c));
  const SEL=new T.Group(),hip=new T.Group();SEL.add(hip);
  const torso=new T.Group();torso.position.y=.56;hip.add(torso);
  const body=ol(new T.Mesh(rbox(.8,.66,.56,.15,5),cream));body.position.y=.33;body.castShadow=true;torso.add(body);
  bandCols.forEach((m,i)=>{const b=new T.Mesh(rbox(.826,.042,.586,.163,4,.006),m);b.position.y=.6-i*.042;torso.add(b)});
  const panel=ol(new T.Mesh(rbox(.58,.36,.07,.06,6),dark),.01);panel.position.set(0,.27,.27);torso.add(panel);
  const badge=new T.Mesh(new T.CircleGeometry(.1,64),new T.MeshBasicMaterial({map:tex(markCanvas('#3d2a1d')),transparent:true,toneMapped:false}));badge.position.set(-.05,.27,.307);torso.add(badge);
  const chest=['#E1A73B','#D9752B','#E1A73B'].map((c,i)=>{const d=new T.Mesh(new T.SphereGeometry(.026,16,12),new T.MeshBasicMaterial({color:c,toneMapped:false}));d.scale.z=.5;d.position.set(.215,.37-i*.085,.307);torso.add(d);return d});
  const neck=new T.Mesh(new T.CylinderGeometry(.1,.11,.14,32,4),coil);neck.position.y=.7;torso.add(neck);
  const headG=new T.Group();headG.position.y=.74;torso.add(headG);
  const head=ol(new T.Mesh(rbox(1.0,.84,.82,.21,5),cream));head.position.y=.42;head.castShadow=true;headG.add(head);
  bandCols.forEach((m,i)=>{const b=new T.Mesh(rbox(1.026,.052,.846,.223,4,.006),m);b.position.y=.73-i*.052;headG.add(b)});
  const face=ol(new T.Mesh(rbox(.76,.5,.08,.13,6),dark),.01);face.position.set(0,.33,.39);headG.add(face);
  const eyeTex=tex(eyeCanvas()),eyes=[-1,1].map(s=>{const e=new T.Mesh(new T.CircleGeometry(.1,64),new T.MeshBasicMaterial({map:eyeTex,toneMapped:false}));e.position.set(s*.17,.4,.438);headG.add(e);return e});
  const vuM=new T.MeshBasicMaterial({color:'#E9A93B',toneMapped:false}),vuM2=new T.MeshBasicMaterial({color:'#E07A2A',toneMapped:false});
  const vu=[0,1,2,3,4].map(i=>{const b=new T.Mesh(new T.BoxGeometry(.04,.1,.01),i===2?vuM2:vuM);b.geometry.translate(0,.05,0);b.position.set(-.12+i*.06,.15,.44);headG.add(b);return b});
  const bandPts=(()=>{const P=[],cx=.29,cy=.63,rr=.275;P.push(new T.Vector3(.585,.5,0),new T.Vector3(.567,.58,0));for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;P.push(new T.Vector3(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,0))}
    const L=P.map(v=>new T.Vector3(-v.x,v.y,0));return L.concat(P.slice().reverse())})();
  const band=ol(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(bandPts),60,.04,12,false),brown),.012);headG.add(band);
  const cupProfile=(()=>{const R=.175,h=.075,f=.06,pts=[new T.Vector2(0,-h)];for(let i=0;i<=10;i++){const a=-Math.PI/2+i/10*Math.PI/2;pts.push(new T.Vector2(R-f+Math.cos(a)*f,-h+f+Math.sin(a)*f))}
    for(let i=0;i<=10;i++){const a=i/10*Math.PI/2;pts.push(new T.Vector2(R-f+Math.cos(a)*f,h-f+Math.sin(a)*f))}pts.push(new T.Vector2(0,h));return new T.LatheGeometry(pts,36)})();
  [-1,1].forEach(s=>{const cup=ol(new T.Mesh(cupProfile,orange),.013);cup.rotation.z=Math.PI/2;cup.position.set(s*.58,.4,0);cup.castShadow=true;headG.add(cup);
    const pad=new T.Mesh(new T.TorusGeometry(.12,.04,10,32),brown);pad.rotation.y=Math.PI/2;pad.position.set(s*.51,.4,0);headG.add(pad);
    const ci=new T.Mesh(new T.CircleGeometry(.08,48),toon('#F4E8D2'));ci.position.set(s*.656,.4,0);ci.rotation.y=s*Math.PI/2;headG.add(ci);
  });
  function limb(len,r,isLeg){const piv=new T.Group();const geo=new T.CylinderGeometry(r,r,len,32,8);geo.translate(0,-len/2,0);const tx=stripeT.clone();tx.repeat.set(1,len*6);tx.needsUpdate=true;
    const m=ol(new T.Mesh(geo,toon('#ffffff',{map:tx})),.012);m.castShadow=true;piv.add(m);
    if(isLeg){const shoe=ol(new T.Mesh(new T.SphereGeometry(.12,24,10,0,Math.PI*2,0,Math.PI/2),orange),.014);shoe.scale.set(1,.75,1.45);shoe.position.set(0,-len-.015,.05);shoe.castShadow=true;piv.add(shoe);
      const sole=ol(new T.Mesh(rbox(.24,.03,.35,.014,4),bandCols[2]),.01);sole.position.set(0,-len-.015,.05);piv.add(sole)}
    else{const sh=ol(new T.Mesh(new T.SphereGeometry(.075,20,12),brown),.01);piv.add(sh);const hand=ol(new T.Mesh(new T.SphereGeometry(.085,24,16),cream),.014);hand.scale.set(1,1.15,.9);hand.position.y=-len-.06;hand.castShadow=true;piv.add(hand);
      const cuff=new T.Mesh(new T.TorusGeometry(.064,.022,8,24),orange);cuff.rotation.x=Math.PI/2;cuff.position.y=-len;piv.add(cuff)}
    return piv}
  const armL=limb(.42,.045,false),armR=limb(.42,.045,false);armL.position.set(-.43,.55,0);armR.position.set(.43,.55,0);torso.add(armL,armR);
  const pelvis=ol(new T.Mesh(rbox(.5,.11,.32,.05,5),brown),.01);pelvis.position.y=.56;hip.add(pelvis);
  const legL=limb(.5,.055,true),legR=limb(.5,.055,true);legL.position.set(-.17,.545,0);legR.position.set(.17,.545,0);hip.add(legL,legR);
  return {root:SEL,hip,torso,headG,armL,armR,legL,legR,eyes,vu,chest};
}
function pose(s,o){const d={armL:[0,0,.22],armR:[0,0,-.22],legL:[0,0,0],legR:[0,0,0],torso:[0,0,0],head:[0,0,0],bob:0,sq:1};const p=Object.assign(d,o);
  s.armL.rotation.set(p.armL[0],p.armL[1],-p.armL[2]);s.armR.rotation.set(p.armR[0],p.armR[1],-p.armR[2]);s.legL.rotation.set(...p.legL);s.legR.rotation.set(...p.legR);s.torso.rotation.set(...p.torso);s.headG.rotation.set(...p.head);
  s.hip.position.y=p.bob;s.hip.scale.set(1/Math.sqrt(p.sq),p.sq,1/Math.sqrt(p.sq))}

const UP = 1.4, WIDE = 1.9;   // the canvas is bigger than his box, so a waving hand, a hop or his feet never get cut off: 25% above, 15% below
export function start(boxes) {
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.3; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const cv = R.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(16, 1, 1, 40), s = model(); scene.add(s.root); cv.className = 'sel3d'; cv.setAttribute('aria-hidden', 'true');
  scene.add(new T.HemisphereLight('#fff0da', '#5a3a22', 1.5)); const key = new T.DirectionalLight('#ffe2b8', 2.9); key.position.set(3, 5, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 }); scene.add(key); const rim = new T.DirectionalLight('#8fbcd0', 0.9); rim.position.set(-4, 3, -4); scene.add(rim);
  let box = null, seen = false, raf = 0, last = 0, t = 0, hi = -1, hop = -1, px = 0, py = 0, lx = 0, ly = 0;
  const fit = () => {
    const b = boxes.find((q) => q.offsetWidth) || null; if (!b) return; if (b !== box) { box = b; b.append(cv); eye.disconnect(); eye.observe(b); }
    const w = b.offsetWidth * WIDE, h = b.offsetHeight * UP, H = b.offsetHeight, unit = 2.3 / H; R.setSize(w, h, false); cam.aspect = w / h;
    // the seat (0.5 up the model) goes where the line or the book's edge is
    const low = 0.5 - parseFloat(getComputedStyle(b).getPropertyValue('--seat')) * unit, mid = low + H * unit / 2 + H * unit * 0.05, d = h * unit / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, mid + 1.1, d); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix(); draw();
  };
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function draw() {
    const up = hi < 0 ? 0 : ease(hi / 0.45) * (1 - ease((hi - 2.5) / 0.5)), w = Math.sin(Math.max(0, hi - 0.3) * 9.5) * up, j = hop < 0 ? 0 : Math.sin(Math.min(1, hop / 0.5) * Math.PI), b = Math.sin(t * 2.1), k = Math.sin(t * 2.6);
    pose(s, { armL: [-0.16, 0, 0.34 + 0.03 * b + j * 1.5], armR: [-0.12 * up, 0, -(0.34 + 0.03 * b + (1.72 + w * 0.42) * up + j * 1.5 * (1 - up))], legL: [-1.12 + k * 0.17 - j * 0.3, 0, 0.05], legR: [-1.12 - k * 0.17 - j * 0.3, 0, -0.05], torso: [-0.03, lx * 0.16, -0.05 * up + 0.012 * b], head: [ly * 0.2 - 0.05 * up, lx * 0.42, w * 0.07 - 0.1 * up], bob: j * 0.3, sq: 1 + 0.008 * b });
    s.root.rotation.y = 0.24 + lx * 0.2; const bl = (t % 4.3) < 0.13 ? 0.12 : 1; s.eyes.forEach((e) => { e.scale.set(1 + 0.12 * up, bl * (1 + 0.12 * up), 1); });
    [0.5, 1, 1.5, 1.15, 0.7].forEach((v, i) => { s.vu[i].scale.y = up > 0.05 ? v * (0.9 + 0.5 * Math.abs(Math.sin(t * 11 + i * 1.3))) : v * (0.82 + 0.18 * Math.sin(t * 3 + i * 1.1)); }); R.render(scene, cam);
  }
  function tick(now) { raf = seen && !document.hidden ? requestAnimationFrame(tick) : 0; if (now - last < (hi >= 0 || hop >= 0 ? 12 : 28)) return; const d = Math.min(0.05, (now - last) / 1000); last = now; t += d; if (hi >= 0 && (hi += d) > 3.1) hi = -1; if (hop >= 0 && (hop += d) > 0.5) hop = -1; lx += (px - lx) * Math.min(1, d * 5); ly += (py - ly) * Math.min(1, d * 5); draw(); }
  const go = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const eye = new IntersectionObserver((es) => { const e = es[es.length - 1], was = seen; seen = e.isIntersecting; if (e.intersectionRatio > 0.6 && !eye.said) { eye.said = true; hi = 0; } if (!seen) eye.said = false; if (seen && !was) go(); }, { threshold: [0, 0.65] });
  addEventListener('pointermove', (e) => { if (!seen || e.pointerType === 'touch') return; const r = box.getBoundingClientRect(); px = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 500)); py = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * 0.3) / 400)); }, { passive: true });
  boxes.forEach((b) => b.addEventListener('click', () => { hop = 0; hi = 0; })); document.addEventListener('visibilitychange', go); new ResizeObserver(fit).observe(document.documentElement); cv.addEventListener('webglcontextlost', () => boxes.forEach((b) => b.classList.remove('live')));
  fit(); requestAnimationFrame(() => boxes.forEach((b) => b.classList.add('live')));
  return { at: (a) => { t = a.t ?? 1; hi = a.hi ?? -1; hop = a.hop ?? -1; lx = a.lx ?? 0; ly = a.ly ?? 0; draw(); return cv; }, info: () => R.info.render };
}
