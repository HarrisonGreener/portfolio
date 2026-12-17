// Detective's torch hand. Right glove, knuckles up, three jointed fingers wrapped over and under the barrel,
// thumb along the underside, lamp pointing into the scene and down. Built straight in eye space.
export function buildArm(THREE, toon, o = {}) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  const SK = 0xd9ae8c, glove = toon(o.debug ? 0xcc3333 : SK), gF = toon(SK), gT = toon(o.debug ? 0x2244dd : SK);   // bare hands, skin not gloves
  const silver = toon(0x7d8086), chrome = toon(0xb8bbc1), dark = toon(0x1c1c1c), coat = toon(0x2a2a2a);
  const hand = new THREE.Group();
  const add = (geo, m, p) => { const ob = new THREE.Mesh(geo, m); if (p) ob.position.copy(p); if (m === glove || m === gF || m === gT || m === coat) ob.userData.flesh = true; hand.add(ob); return ob; };
  const seg = (a, b, r, m) => { const d = b.clone().sub(a), L = d.length(); const ob = add(new THREE.CapsuleGeometry(r, L, 6, 14), m, a.clone().addScaledVector(d, .5)); ob.quaternion.setFromUnitVectors(UP, d.normalize()); return ob; };
  // rounded box (superellipsoid) for palm and back of hand
  const rbox = (sx, sy, sz, p = .45) => { const g = new THREE.SphereGeometry(1, 28, 20), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const f = c => Math.sign(c) * Math.pow(Math.abs(c), p); a.setXYZ(i, f(a.getX(i)) * sx, f(a.getY(i)) * sy, f(a.getZ(i)) * sz); } g.computeVertexNormals(); return g; };
  // ---- hand frame: x toward the little finger (thumb at -x), y wrist -> knuckles, z out of the back of the hand
  const A = V(1, -(o.dg ?? .35), 0).normalize();          // barrel axis: lamp out of the little-finger side, tail up by the thumb
  const TR = .019, C0 = V(.0, .045, -.034);          // barrel centre line, tucked into the curl of the fingers
  const at = t => C0.clone().addScaledVector(A, t);
  // torch
  const along = (geo, m, a, b) => { const d = b.clone().sub(a), ob = add(geo, m, a.clone().addScaledVector(d, .5)); ob.quaternion.setFromUnitVectors(UP, d.normalize()); return ob; };
  const TL = o.tail ?? 0; along(new THREE.CylinderGeometry(TR, TR, .17 + TL, 20), silver, at(-.07 - TL), at(.1));
  along(new THREE.CylinderGeometry(TR + .002, TR + .002, .03, 20), chrome, at(-.1 - TL), at(-.07 - TL));
  { const cap = add(new THREE.SphereGeometry(TR + .002, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome, at(-.1 - TL)); cap.quaternion.setFromUnitVectors(UP, A.clone().negate()); }
  { const head = add(new THREE.LatheGeometry([[TR, 0], [TR + .002, .01], [.03, .026], [.035, .04], [.036, .05], [.033, .053]].map(([r, y]) => new THREE.Vector2(r, y)), 28), silver, at(.1)); head.quaternion.setFromUnitVectors(UP, A); }
  { const rim = add(new THREE.TorusGeometry(.0335, .004, 8, 28), dark, at(.152)); rim.quaternion.setFromUnitVectors(V(0, 0, 1), A); }
  const lens = add(new THREE.CircleGeometry(.032, 24), new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), at(.154)); lens.quaternion.setFromUnitVectors(V(0, 0, 1), A);
  // palm block: a rounded box sitting on top of the barrel, slightly wedge-shaped
  { const pm = add(rbox(.044, .048, .027, .62), glove, V(.002, .008, .002)); pm.rotation.z = .12; }
  add(rbox(.034, .028, .027, .62), glove, V(.007, -.03, -.004));                                   // heel of the hand
  add(rbox(.024, .032, .022, .62), o.debug ? gT : glove, V(-.032, -.012, -.018)).rotation.z = -.4; // ball of the thumb
  // three fingers, each in three jointed segments wrapping round the barrel
  [-.036, -.012, .012, .035].forEach((x, k) => {   // four fingers: index to little finger, each a touch thinner
    const r = .0142 - k * .0007, c = at(x / A.x), R = TR + r + .001;
    const kn = V(x, .05 - .12 * x, .012);                                      // knuckle on the top front of the hand
    add(new THREE.SphereGeometry(r * 1.18, 14, 10), gF, kn);
    const dy = kn.y - c.y, dz = kn.z - c.z, th0 = Math.atan2(dy, dz);
    const P = (th, rr = R) => V(x, c.y + Math.sin(th) * rr, c.z + Math.cos(th) * rr);
    const j1 = P(th0 + 1.05, R + .002), j2 = P(th0 + 2.25), tip = P(th0 + 3.15 - k * .1);
    seg(kn, j1, r, gF); seg(j1, j2, r * .97, gF); seg(j2, tip, r * .93, gF);
    add(new THREE.SphereGeometry(r * 1.02, 12, 8), gF, j1); add(new THREE.SphereGeometry(r, 12, 8), gF, j2);
  });
  // thumb: from the ball of the thumb, across the palm side of the fingers and over the top end of the barrel
  { const b0 = V(-.036, -.02, -.024), b1 = V(-.05, .012, -.056), b2 = V(-.04, .042, -.079), b3 = V(-.016, .057, -.083);
    seg(b0, b1, .019, gT); seg(b1, b2, .0175, gT); seg(b2, b3, .0165, gT);
    add(new THREE.SphereGeometry(.018, 12, 8), gT, b1); add(new THREE.SphereGeometry(.0172, 12, 8), gT, b2);
    const d = b3.clone().sub(b2).normalize(), cr = add(new THREE.TorusGeometry(.0168, .0019, 6, 18, Math.PI), dark, b2.clone().addScaledVector(d, .004)); cr.userData.flesh = true; cr.quaternion.setFromUnitVectors(V(0, 0, 1), d); cr.rotateZ(Math.PI); }
  // wrist, cuff and sleeve along the forearm (hand frame), with some ulnar deviation and extension
  const Eh = V(0, -1, 0).applyAxisAngle(V(0, 0, 1), (o.u ?? 25) * Math.PI / 180).applyAxisAngle(V(1, 0, 0), (o.f ?? 10) * Math.PI / 180);
  const w0 = V(.006, -.04, -.004), w1 = w0.clone().addScaledVector(Eh, .028), w2 = w0.clone().addScaledVector(Eh, .05), w3 = w0.clone().addScaledVector(Eh, .5);
  // the glove runs straight up into the coat sleeve: no cuff
  { const d = w2.clone().sub(w0), L = d.length(), wr = add(new THREE.CylinderGeometry(.031, .036, L, 20), glove, w0.clone().addScaledVector(d, .5)); wr.quaternion.setFromUnitVectors(UP, d.clone().normalize().negate()); }
  along(new THREE.CylinderGeometry(.044, .054, w3.distanceTo(w2), 20), coat, w2, w3);
  // ---- place in eye space: lamp along D, back of the hand toward N
  const D = (o.D ?? V(-.12, -.38, -.92)).clone().normalize(), N0 = (o.N ?? V(.15, .9, .3)).clone();
  const basis = (a, b) => { a = a.clone().normalize(); b = b.clone().sub(a.clone().multiplyScalar(b.dot(a))).normalize(); return new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b)); };
  const M = basis(D, N0).multiply(basis(A, V(0, 0, 1)).invert());
  hand.quaternion.setFromRotationMatrix(M); hand.position.copy(o.P ?? V(.2, -.2, -.5)); hand.scale.setScalar(o.s ?? 1);
  const g = new THREE.Group(); g.add(hand); hand.updateMatrix();
  g.userData.lamp = at(.16).applyMatrix4(hand.matrix); g.userData.dir = D; g.userData.lens = lens;
  g.userData.fore = Eh.clone().transformDirection(hand.matrix); g.userData.hand = hand; g.userData.wrist = w0.clone();
  return g;
}
