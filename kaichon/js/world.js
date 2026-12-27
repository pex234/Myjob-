// โลก 3 มิติ: ปั้นไก่ ฉาก กล้อง และท่าทาง
(function () {
// ---------- สีไก่ ----------
// body ลำตัว, hackle สร้อย (โคน, ปลาย), wing ปีก, tail หางกะรวย, fan หางพัด, horn ปากและแข้ง
const PALETTES = [
  { name: 'เหลืองหางขาว', about: 'สร้อยเหลืองทอง ลำตัวดำ หางขาวยาว ปากและแข้งสีงาช้าง',
    body: '#15151b', sheen: '#24324a', hackle: ['#b8630c', '#ffc13a'], wing: '#1a1a22', bay: '#e79a24',
    tail: ['#e8e2d2', '#fffdf4'], fan: '#17171d', horn: '#ead9a8', eye: '#f4e7b0' },
  { name: 'ประดู่หางดำ', about: 'สร้อยแดงเข้มสีเม็ดมะขาม ลำตัวและหางดำ ปากและแข้งสีเข้ม',
    body: '#141217', sheen: '#2b2038', hackle: ['#35090b', '#a3281c'], wing: '#17141a', bay: '#6d1a16',
    tail: ['#0f1216', '#1f3a3c'], fan: '#101014', horn: '#5a4a3c', eye: '#d98f3a' },
  { name: 'เขียวเลาหางขาว', about: 'สร้อยขาว ลำตัวและปีกเหลือบเขียว หางขาว ปากและแข้งสีงาช้าง',
    body: '#0f1a17', sheen: '#1c4a3a', hackle: ['#1d5a42', '#eef0dc'], wing: '#12201b', bay: '#2c7a58',
    tail: ['#dfe3d6', '#fbfdf4'], fan: '#10201a', horn: '#e6d8ae', eye: '#f0e2ac' },
  // สีของคู่ต่อสู้
  { name: 'นกแดง', body: '#5c1c12', sheen: '#7a2a18', hackle: ['#8f2a12', '#d8521f'], wing: '#4a1710', bay: '#b8401a', tail: ['#6d2114', '#a93a1e'], fan: '#4a1710', horn: '#d9bd7e', eye: '#f0c060' },
  { name: 'เทาหางขาว', body: '#4a4d55', sheen: '#6b7079', hackle: ['#8d9098', '#dcdcd8'], wing: '#4d5058', bay: '#8a8d94', tail: ['#d9d9d6', '#f7f6f0'], fan: '#44474e', horn: '#e2d6b4', eye: '#efe3b4' },
  { name: 'นิล', body: '#0d0d12', sheen: '#1c2338', hackle: ['#0e0f16', '#26304a'], wing: '#101118', bay: '#1d2740', tail: ['#0e1016', '#20304a'], fan: '#0c0d12', horn: '#3a3632', eye: '#c9702a' },
  { name: 'ลายหางขาว', body: '#3d3a36', sheen: '#8a8274', hackle: ['#6a6152', '#efe4c6'], wing: '#4a453d', bay: '#b7ab90', tail: ['#e0dac8', '#fbf7ea'], fan: '#4a453d', horn: '#ead9a8', eye: '#f2dc9c' },
  { name: 'ทองแดง', body: '#1c1412', sheen: '#4a2c1c', hackle: ['#7a3a14', '#cf7a34'], wing: '#241814', bay: '#a85a26', tail: ['#17120f', '#3a2a1c'], fan: '#15100e', horn: '#8a6a44', eye: '#e0a040' }
];

// ---------- เครื่องมือปั้นรูปทรง ----------
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const C = c => new THREE.Color(c);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const jit = a => (rnd() - .5) * 2 * a;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
const bump = (x, at, wide) => Math.exp(-Math.pow((x - at) / wide, 2));

// ตาข่ายหนึ่งผืนที่รวมหลายชิ้นไว้ด้วยกัน เพื่อให้มือถือวาดได้เร็ว
class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  vert(v, c, n) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }

  // ขนหนึ่งเส้น: โคน p, ทิศ d, หันหน้าไปทาง n, โค้งตาม bend
  // smooth คือสัดส่วนที่ใช้แสงเงาของผิวตัวแทนของขนแต่ละเส้น ยิ่งมากขนยิ่งกลืนเป็นผืนเดียว
  feather(p, d, n, len, wid, bend, colorAt, { seg = 5, blunt = 0, smooth = .8, along = null, lift = 0 } = {}) {
    const side = V().crossVectors(d, n).normalize(), up = V().crossVectors(side, d).normalize();
    const lit = [-.7, 0, .7].map(q => up.clone().addScaledVector(side, q).normalize().lerp(n, smooth).normalize());
    const shade = (on, q) => on.n.clone().addScaledVector(side, q * (1 - smooth)).normalize();
    let prev = null;
    for (let k = 0; k <= seg; k++) {
      const s = k / seg;
      const on = along && along(s);
      const q = on ? on.p.addScaledVector(on.n, .012 + lift * s) : p.clone().addScaledVector(d, len * s);
      q.addScaledVector(bend, len * s * s);
      const shape = blunt ? Math.sqrt(Math.max(0, 1 - Math.pow(s, 6))) : 1 - Math.pow(s, 1.9);
      const w = wid * (.35 + .65 * Math.min(1, s * 3)) * shape;
      const c = colorAt(s), rim = c.clone().multiplyScalar(.86);
      const row = [
        this.vert(q.clone().addScaledVector(side, -w), rim, on ? shade(on, -.7) : lit[0]),
        this.vert(q.clone().addScaledVector(up, w * .2), c, on ? shade(on, 0) : lit[1]),
        this.vert(q.clone().addScaledVector(side, w), rim, on ? shade(on, .7) : lit[2])];
      if (prev) for (let j = 0; j < 2; j++)
        this.i.push(prev[j], prev[j + 1], row[j], prev[j + 1], row[j + 1], row[j]);
      prev = row;
    }
  }

  // ผิวที่ลากผ่านหน้าตัดตามแนวเส้นกลางลำตัว
  loft(sk, rows, cols, colorAt) {
    const base = this.p.length / 3;
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) {
      const t = r / rows, a = k / cols * Math.PI * 2;
      const q = sk.at(t, a);
      this.vert(q.p, colorAt(t, a), q.n);
    }
    const w = cols + 1;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = base + r * w + k;
      this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }

  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

// โครงเส้นกลาง: แต่ละจุดคือ [x, y, ครึ่งความสูง, ครึ่งความกว้าง] มุม 0 คือด้านหลังของตัวไก่
function skeleton(pts, z = 0) {
  const path = new THREE.CatmullRomCurve3(pts.map(q => V(q[0], q[1])), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(pts.map(q => V(q[2], q[3])));
  // คำนวณเส้นกลางไว้ล่วงหน้า ปั้นขนหลายพันเส้นจะได้ไม่หน่วงมือถือ
  const N = 160, table = Array.from({ length: N + 1 }, (_, k) => ({ p: path.getPoint(k / N), T: path.getTangent(k / N), s: size.getPoint(k / N) }));
  const long = path.getLength();
  const sk = {
    at(t, a, grow = 1) {
      const x = Math.min(N, Math.max(0, t * N)), k = Math.min(N - 1, Math.floor(x)), f = x - k, A = table[k], B = table[k + 1];
      const T = A.T.clone().lerp(B.T, f).normalize(), up = V(-T.y, T.x);
      const h = Math.max(.004, lerp(A.s.x, B.s.x, f)) * grow, w = Math.max(.004, lerp(A.s.y, B.s.y, f)) * grow;
      const cs = Math.cos(a), sn = Math.sin(a);
      return {
        p: A.p.clone().lerp(B.p, f).addScaledVector(up, cs * h).add(V(0, 0, sn * w + z)),
        n: up.multiplyScalar(cs / h).add(V(0, 0, sn / w)).normalize(), T
      };
    },
    // ทิศที่ขนไหลไปตามผิวจริง (ย้อนไปทางต้นเส้น) และแนวตั้งฉากของผิวตรงนั้น
    skinAt(t, a, grow = 1) {
      const s = sk.at(t, a, grow);
      s.flow = sk.at(Math.max(0, t - .02), a, grow).p.sub(sk.at(Math.min(1, t + .02), a, grow).p).normalize();
      s.n.addScaledVector(s.flow, -s.n.dot(s.flow)).normalize();
      return s;
    },
    // แนวขนที่แนบโค้งไปกับผิวตลอดเส้น พ้น tMin แล้วปล่อยปลายพุ่งออกตรงๆ
    drape(t, a, grow, len, tMin = .04) {
      return s => {
        const want = t - len * s / long, q = sk.skinAt(Math.max(tMin, want), a, grow);
        if (want < tMin) q.p.addScaledVector(q.flow, (tMin - want) * long);
        return q;
      };
    }
  };
  return sk;
}

// ---------- ปั้นไก่ ----------
const plume = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .12, side: THREE.DoubleSide });
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 });
const horny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08 });

function blob(m, x, y, z, rx, ry, rz, color, tilt = 0) {
  const g = new THREE.SphereGeometry(1, 24, 16), pos = g.attributes.position, base = m.p.length / 3, c = C(color);
  for (let k = 0; k < pos.count; k++) {
    const v = V().fromBufferAttribute(pos, k);
    const n = V(v.x / rx, v.y / ry, v.z / rz).normalize().applyAxisAngle(V(0, 0, 1), tilt);
    v.set(v.x * rx, v.y * ry, v.z * rz).applyAxisAngle(V(0, 0, 1), tilt);
    m.vert(v.add(V(x, y, z)), c, n);
  }
  for (const k of g.index.array) m.i.push(base + k);
}

// D คือความถี่ของขน ลดลงสำหรับคู่ต่อสู้เพื่อให้มือถือลื่น
function buildRooster(b, D = 1) {
  const many = n => Math.round(n * D);
  seed = 7;
  const bird = new THREE.Group(), torso = new THREE.Group(), neck = new THREE.Group(), tail = new THREE.Group();
  const black = C(b.body), sheen = C(b.sheen), root = C(b.hackle[0]), tip = C(b.hackle[1]);
  const wing = C(b.wing), bay = C(b.bay), horn = C(b.horn), red = C('#b3202a'), darkRed = C('#7d1420');
  const mix = (p, q, t) => p.clone().lerp(q, t);
  const dark = () => { const c = mix(black, sheen, .15 + rnd() * .2); return s => mix(c, sheen, s * .35); };
  const gold = (from = 0) => { const j = .95 + rnd() * .1; return s => mix(root, tip, Math.min(1, from + s * 1.5)).multiplyScalar(j); };

  // ลำตัว อกผายไหล่ยก ท้ายลาด
  const bodySk = skeleton([
    [-1.55, 3.3, .1, .1], [-1.25, 3.5, .45, .42], [-.65, 3.8, .82, .78], [.05, 4.15, 1, 1],
    [.65, 4.6, .94, .98], [1.02, 5.1, .66, .7], [1.12, 5.5, .4, .44]]);
  const flesh = new Mesher(), coat = new Mesher();
  flesh.loft(bodySk, 48, 48, () => mix(black, sheen, .2));
  for (let r = 0; r < 34; r++) {
    const t = .985 - r * .0285;
    for (let k = 0; k < many(40); k++) {
      const s = bodySk.skinAt(t, (k + (r % 2) / 2) / many(40) * Math.PI * 2);
      const d = s.flow.clone().addScaledVector(s.n, .07).normalize();
      coat.feather(s.p, d, s.n, .4, .105 / D, V(), dark(), { seg: 4, blunt: 1, smooth: .85, lift: .03, along: bodySk.drape(t, (k + (r % 2) / 2) / many(40) * Math.PI * 2, 1, .38 + rnd() * .08) });
    }
  }
  // สร้อยหลังและระย้า ไหลจากหลังลงสองข้างโคนหาง เส้นเล็กและถี่
  for (let r = 0; r < 16; r++) for (let k = 0; k < many(34); k++) {
    const a = (k / (many(34) - 1) - .5) * 1.9 + jit(.04), t = .7 - r * .034, s = bodySk.skinAt(t, a, 1.12);
    const d = s.flow.clone().addScaledVector(s.n, .1).add(V(0, 0, a * .08)).normalize();
    const L = (.75 + r * .035 + rnd() * .35) * (1 - Math.abs(a) * .3);
    coat.feather(s.p, d, s.n, L, .046 / D, V(-.02, -.1 - Math.abs(a) * .08, a * .05), gold(), { seg: 8, smooth: .85, lift: .04, along: bodySk.drape(t, a, 1.12, L, .2) });
  }
  // ปีกหุบแนบลำตัว: ขนปีกยาวหนึ่งแถว แล้วขนคลุมไล่ขนาดเล็กลงขึ้นไปถึงบ่า สีไล่ต่อกันไม่เป็นแถบ
  const wings = [];
  for (const z of [-1, 1]) {
   const feathers = new Mesher();
   for (let r = 0; r < 13; r++) {
    const q = r / 12, flight = r < 2, n = many(flight ? 15 : 18);
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1), lift = lerp(1.03, flight ? 1.09 + r * .02 : 1.15, ease(0, .3, u) * (1 - ease(.8, 1, q) * .6));
      const t = lerp(lerp(.6, .88, q), lerp(.44, .74, q), u), a = z * lerp(1.95, lerp(1.05, .85, q), u), s = bodySk.skinAt(t, a, lift);
      const d = s.flow.clone().addScaledVector(s.n, .035).normalize();
      const glow = .9 * bump(q, .32, .19) * ease(0, .35, u) * (1 - .4 * ease(.75, 1, u));
      const base = mix(wing, sheen, .2 + rnd() * .12), tint = mix(base, bay, glow);
      const L = flight ? 1.72 - r * .3 : lerp(.95, .36, ease(.1, 1, q));
      feathers.feather(s.p, d, s.n, L * (.88 + u * .12), (flight ? .13 : lerp(.12, .09, q)) / D, V(),
        v => mix(base, tint, .55 + v * .45), { seg: 7, blunt: 1, smooth: flight ? .4 : .6, lift: .035, along: bodySk.drape(t, a, lift, L, .38) });
    }
  }
   // จุดหมุนอยู่ที่หัวไหล่ จะได้กางปีกกับกระพือได้
   const wing3d = new THREE.Group(), skinMesh = feathers.mesh(plume);
   wing3d.position.set(.5, 4.95, z * .62);
   skinMesh.position.set(-.5, -4.95, -z * .62);
   wing3d.add(skinMesh); torso.add(wing3d); wings.push(wing3d);
  }
  // สร้อยคอชั้นล่าง คลุมจากโคนคอลงบ่าและหลัง
  for (let r = 0; r < 9; r++) for (let k = 0; k < many(44); k++) {
    const a = (k + (r % 2) / 2) / many(44) * Math.PI * 2, back = .5 + .5 * Math.cos(a);
    if (back < .3) continue;                                 // อกคงสีดำ
    const t = .8 + r * .021, L = .4 + back * .5 + rnd() * .3, s = bodySk.skinAt(t, a, 1.17);
    const d = s.flow.clone().addScaledVector(s.n, .1).normalize();
    coat.feather(s.p, d, s.n, L, .05 / D, V(), gold(.75), { seg: 7, smooth: .85, lift: .02, along: bodySk.drape(t, a, 1.17, L) });
  }
  torso.add(flesh.mesh(plume), coat.mesh(plume));

  // หาง: หางพัดเป็นแผง แล้วทับด้วยหางกะรวยเส้นยาว
  const tl = new Mesher(), t0 = C(b.tail[0]), t1 = C(b.tail[1]), fan = C(b.fan);
  for (const z of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const e = .78 - k * .12;
      tl.feather(V(-1.15, 3.72 - k * .05, z * (.05 + k * .035)), V(-Math.cos(e), Math.sin(e), z * .06 * k * .6).normalize(),
        V(.1, .1, z), 1.9 - k * .08, .23, V(-.12, -.1, z * .02), s => mix(fan, sheen, s * .35), { seg: 12, blunt: 1, smooth: .3 });
    }
    for (let k = 0; k < 22; k++) {
      const e = 1.16 - k * .054 + jit(.02), L = 4.1 - k * .12 + jit(.12);
      tl.feather(V(-1.0 - k * .013, 3.95 - k * .029, z * (.04 + k * .022)),
        V(-Math.cos(e), Math.sin(e), z * (.03 + k * .016)).normalize(), V(.25, .25, z * .9),
        L, .17 - k * .003, V(-.42, -.72 + k * .013, z * .06), s => mix(t0, t1, s), { seg: 20, smooth: .35 });
    }
  }
  tail.add(tl.mesh(plume));
  torso.add(tail);

  // คอยาวตั้ง และหัว
  neck.position.set(1.0, 5.0, 0);
  const nk = new Mesher(), hk = new Mesher(), face = new Mesher(), bill = new Mesher(), eyes = new Mesher();
  const neckSk = skeleton([[-.12, -.35, .5, .55], [.06, .25, .42, .44], [.13, .8, .31, .31], [.17, 1.35, .25, .24], [.27, 1.85, .23, .21], [.36, 2.08, .2, .18]]);
  // หนังแดงใต้คอค่อยๆ จางเข้าหาสร้อย ไม่ตัดเป็นเส้น
  const bareFrom = a => .93 - .27 * ease(.1, .95, -Math.cos(a));
  nk.loft(neckSk, 48, 40, (t, a) => mix(root, red, ease(-.1, .06, t - bareFrom(a))));
  for (let r = 0; r < 32; r++) {
    const u = r / 31, t = .94 - u * .58, n = many(34);       // หยุดเหนือบ่า ขนล่างกางคลุมไหล่
    for (let k = 0; k < n; k++) {
      const a = (k + (r % 2) / 2) / n * Math.PI * 2 + jit(.03), room = bareFrom(a) - t + jit(.025);
      if (room < 0) continue;
      const s = neckSk.skinAt(t, a);
      const d = s.flow.clone().addScaledVector(s.n, .07 + .42 * u * u).normalize();
      hk.feather(s.p, d, s.n, (.4 + u * .45 + rnd() * (.08 + u * .28)) * (.45 + .55 * ease(0, .12, room)), (.036 + u * .02) / D,
        s.n.clone().multiplyScalar(.02 - u * .1), gold(u * .6), { seg: 6, smooth: .88 });
    }
  }
  // หัวปั้นเป็นผิวเดียว โหนกคิ้วกับแก้มนูนออกมาจากผิว
  const headSk = skeleton([[-.02, 2.16, .04, .04], [.06, 2.19, .15, .135], [.2, 2.235, .235, .2], [.36, 2.26, .265, .222], [.54, 2.245, .24, .195], [.7, 2.205, .185, .15], [.82, 2.165, .12, .105]]);
  const skull = { at(t, a) {
    const side = Math.abs(a > Math.PI ? a - 2 * Math.PI : a);
    return headSk.at(t, a, 1 + .15 * bump(side, .95, .24) * bump(t, .62, .17) + .06 * bump(side, 2, .5) * bump(t, .45, .2) - .07 * bump(side, 1.45, .2) * bump(t, .6, .12));
  } };
  face.loft(skull, 48, 56, (t, a) => mix(red, darkRed, .22 + .2 * bump(t, .6, .14) * bump(Math.abs(Math.sin(a)), 1, .3) + .16 * ease(.5, 1, Math.cos(a))));
  // หงอนหิน สามแถวเตี้ยแนบหัว นูนเป็นปุ่มมน
  for (const [z, high, wide] of [[0, .13, .055], [-.085, .085, .045], [.085, .085, .045]]) {
    const ridge = [];
    for (let k = 0; k <= 16; k++) {
      const u = k / 16, hump = Math.sin(u * Math.PI) ** .7;
      ridge.push([.2 + u * .52, 2.475 - u * .1 - Math.abs(z) * .25 + hump * .02, .015 + high * hump * (.86 + .14 * Math.cos(u * Math.PI * 8)), .012 + wide * hump]);
    }
    face.loft(skeleton(ridge, z), 64, 18, (t, a) => mix(C('#a01b26'), C('#cf2f38'), .5 + .5 * Math.cos(a)));
  }
  for (const z of [-1, 1]) {
    // โหนกคิ้วกดลงเหนือตา ให้แววตาดุ
    const brow = [];
    for (let k = 0; k <= 10; k++) {
      const u = k / 10, h = Math.sin(u * Math.PI) ** .6;
      brow.push([.33 + u * .4, 2.385 - u * .085 + .02 * Math.sin(u * Math.PI), .006 + .034 * h, .006 + .05 * h]);
    }
    face.loft(skeleton(brow, z * .178), 28, 16, () => C('#a21c28'));
    blob(face, .23, 2.1, z * .165, .07, .115, .04, '#b8283a', .2);       // ตุ้มหู
    blob(face, .6, 2.02, z * .055, .075, .09, .035, '#a92029', .3);      // เหนียงเล็ก
    blob(eyes, .5, 2.275, z * .172, .074, .07, .05, '#2a1010');          // ขอบตา
    blob(eyes, .503, 2.275, z * .18, .06, .058, .05, b.eye);
    blob(eyes, .512, 2.277, z * .216, .031, .032, .018, '#080608');
    blob(eyes, .523, 2.291, z * .231, .009, .009, .005, '#ffffff');
  }
  const billTone = (t, a) => horn.clone().multiplyScalar(1.02 - t * .2 - (Math.cos(a) > .8 ? .12 : 0));
  bill.loft(skeleton([[.7, 2.24, .13, .12], [.88, 2.235, .125, .1], [1.04, 2.19, .09, .068], [1.15, 2.09, .04, .032], [1.17, 2.02, .008, .008]]), 32, 28, billTone);
  bill.loft(skeleton([[.7, 2.1, .07, .1], [.88, 2.09, .06, .08], [1.03, 2.07, .035, .045], [1.1, 2.06, .006, .008]]), 20, 24, (t, a) => billTone(t, a).multiplyScalar(.82));
  for (const z of [-1, 1]) blob(bill, .9, 2.27, z * .088, .03, .014, .012, '#3a2418', -.2);
  neck.add(nk.mesh(skin), hk.mesh(plume), face.mesh(skin), bill.mesh(horny), eyes.mesh(shiny));
  torso.add(neck);

  const legs = [];
  // ขา: น่องหุ้มขน แข้งมีเกล็ด เดือย และนิ้ว
  for (const z of [-1, 1]) {
    const leg = new THREE.Group(), th = new Mesher(), sh = new Mesher();
    const thigh = skeleton([[.3, 4.35, .3, .1], [.36, 3.9, .46, .25], [.36, 3.4, .55, .36], [.16, 2.8, .4, .28], [-.06, 2.3, .23, .18], [-.16, 2.02, .15, .13]]);
    th.loft(thigh, 32, 32, () => mix(black, sheen, .2));
    for (let r = 0; r < 25; r++) for (let k = 0; k < many(26); k++) {
      const s = thigh.skinAt(.1 + r * .0352, (k + (r % 2) / 2) / many(26) * Math.PI * 2);
      const d = s.flow.clone().negate().addScaledVector(s.n, .06).normalize();
      th.feather(s.p, d, s.n, .32 - r * .006, (.085 - r * .0019) / D, s.n.clone().multiplyScalar(-.12), dark(), { seg: 4, blunt: 1, smooth: .9 });
    }
    const pts = [];
    for (let k = 0; k <= 26; k++) {
      const u = k / 26, knob = .02 * Math.exp(-Math.pow(u * 9, 2)) + .045 * Math.exp(-Math.pow((1 - u) * 7, 2));
      const scale = .004 * (k % 2);
      pts.push([lerp(-.17, .22, u), lerp(2.12, .16, u), .125 + knob + scale, .105 + knob + scale * .6]);
    }
    sh.loft(skeleton(pts), 104, 28, (t, a) => horn.clone().multiplyScalar(.92 + .1 * Math.abs(Math.sin(t * 13 * Math.PI)) - ease(-.4, .8, Math.cos(a)) * .1));
    const spur = [[.06, .82, .085, .085], [-.12, .8, .07, .065], [-.3, .84, .045, .04], [-.46, .95, .006, .006]];
    sh.loft(skeleton(spur), 24, 20, t => horn.clone().multiplyScalar(.95 - t * .45));
    leg.add(th.mesh(plume), sh.mesh(horny));

    for (const [ang, L] of [[.5, 1.0], [0, 1.25], [-.5, 1.0], [Math.PI - .25, .62]]) {
      const toe = new Mesher(), q = [];
      for (let k = 0; k <= 14; k++) {
        const u = k / 14, knuckle = .01 * Math.pow(Math.sin(u * Math.PI * 3.5), 2);
        q.push([u * L, .15 - .06 * u + .05 * Math.sin(u * Math.PI), .105 - .055 * u + knuckle, .11 - .06 * u + knuckle]);
      }
      toe.loft(skeleton(q), 56, 20, t => horn.clone().multiplyScalar(.9 + .1 * Math.abs(Math.sin(t * 9 * Math.PI))));
      toe.loft(skeleton([[L - .03, .1, .055, .05], [L + .13, .11, .042, .034], [L + .27, .02, .004, .004]]), 16, 14, () => horn.clone().multiplyScalar(.42));
      const m = toe.mesh(horny);
      m.position.set(.22, 0, 0);
      m.rotation.y = ang * z;
      leg.add(m);
    }
    // ยืนก้าวขาเหลื่อมกันเล็กน้อย
    // นวมสีแดงหุ้มเดือย ใส่เฉพาะตอนซ้อมลงนวม
    const mitt = new THREE.Mesh(new THREE.CapsuleGeometry(.27, .5, 6, 14), new THREE.MeshStandardMaterial({ color: '#c9202c', roughness: .6 }));
    mitt.position.set(.06, .95, 0); mitt.visible = false; mitt.castShadow = true;
    leg.add(mitt);
    const hip = new THREE.Group();
    hip.position.set(.35 + z * .2, 4, z * .5);
    leg.position.set(-.35, -4, 0);
    leg.rotation.y = -z * .12;
    hip.add(leg); bird.add(hip); legs.push({ hip, mitt });
  }
  // ลำตัวหมุนก้มเงยรอบสะโพก
  const body = new THREE.Group();
  body.position.set(.2, 3.7, 0);
  torso.position.set(-.2, -3.7, 0);
  body.add(torso); bird.add(body);
  return { bird, body, torso, neck, tail, wings, legs };
}

// ---------- ฉาก ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const mat = (color, roughness = .85) => new THREE.MeshStandardMaterial({ color, roughness });

function buildSky() {
  const tex = canvasTexture(1024, 512, g => {
    const s = g.createLinearGradient(0, 0, 0, 512);
    [[0, '#5b3563'], [.24, '#a94a5c'], [.38, '#e8794c'], [.47, '#ffc069'], [.51, '#ffdf9a'], [1, '#c98a55']].forEach(q => s.addColorStop(...q));
    g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
    const sun = g.createRadialGradient(700, 222, 8, 700, 222, 130);
    [[0, '#fffbe6'], [.13, '#fff3bd'], [.17, '#ffdf8a99'], [1, '#ffdf8a00']].forEach(q => sun.addColorStop(...q));
    g.fillStyle = sun; g.fillRect(560, 80, 280, 280);
    seed = 41;
    for (let k = 0; k < 34; k++) {                             // เมฆเป็นแถบบาง
      const x = rnd() * 1024, y = 100 + rnd() * 105, w = 60 + rnd() * 130;
      g.fillStyle = k % 3 ? '#ffd9a133' : '#7b3a5a30';
      g.beginPath(); g.ellipse(x, y, w, 3 + rnd() * 6, 0, 0, 7); g.fill();
    }
  });
  return new THREE.Mesh(new THREE.SphereGeometry(170, 40, 24), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
}

function buildArena() {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, shadow = true, into = g) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = shadow;
    into.add(o);
    return o;
  };
  const ring = new THREE.Group(), home = new THREE.Group();
  g.add(ring, home);
  // พื้นดินอัดในสังเวียน
  const dirt = canvasTexture(1024, 1024, c => {
    c.fillStyle = '#b0713f'; c.fillRect(0, 0, 1024, 1024);
    seed = 99;
    for (let k = 0; k < 5200; k++) {
      c.fillStyle = ['#8f5830', '#c58a54', '#a06436', '#d29c66'][k % 4] + '55';
      c.beginPath(); c.ellipse(rnd() * 1024, rnd() * 1024, 1 + rnd() * 9, 1 + rnd() * 4, rnd() * 3, 0, 7); c.fill();
    }
    c.strokeStyle = '#f7e6c4cc'; c.lineWidth = 9;
    c.beginPath(); c.arc(512, 512, 300, 0, 7); c.stroke();
    c.strokeStyle = '#7a462455'; c.lineWidth = 2;             // รอยคุ้ยดิน
    for (let k = 0; k < 110; k++) {
      const x = 250 + rnd() * 520, y = 250 + rnd() * 520, a = rnd() * 6;
      for (let j = -1; j < 2; j++) { c.beginPath(); c.moveTo(x + j * 6, y); c.lineTo(x + j * 6 + Math.cos(a) * 24, y + Math.sin(a) * 24); c.stroke(); }
    }
  });
  const floor = add(new THREE.CircleGeometry(9.2, 72), new THREE.MeshStandardMaterial({ map: dirt, roughness: .95 }), 0, 0, 0, true, ring);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

  // ขอบสังเวียนสานไม้ไผ่ เบาะแดงด้านบน
  const weave = canvasTexture(256, 128, c => {
    c.fillStyle = '#7d4d22'; c.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
      const up = (x + y) % 2;
      c.fillStyle = up ? '#d9a65a' : '#bd8540';
      up ? c.fillRect(x * 16 + 1, y * 16 - 1, 14, 18) : c.fillRect(x * 16 - 1, y * 16 + 2, 18, 12);
    }
  });
  weave.wrapS = THREE.RepeatWrapping; weave.repeat.set(26, 1);
  add(new THREE.CylinderGeometry(9.2, 9.2, 1.7, 72, 1, true), new THREE.MeshStandardMaterial({ map: weave, roughness: .8, side: THREE.DoubleSide }), 0, .85, 0, true, ring);
  const pad = new THREE.TorusGeometry(9.2, .24, 12, 96);
  add(pad, mat('#b41f2c', .55), 0, 1.78, 0, true, ring).rotation.x = Math.PI / 2;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2;
    const band = add(new THREE.TorusGeometry(.26, .05, 8, 16), mat('#f0b93a', .5), Math.cos(a) * 9.2, 1.78, Math.sin(a) * 9.2, true, ring);
    band.rotation.y = -a;
    add(new THREE.CylinderGeometry(.11, .13, 1.9, 8), mat('#6b3f1d'), Math.cos(a) * 9.42, .9, Math.sin(a) * 9.42, true, ring);
  }
  // ลานดินกับทุ่งนา
  const yard = add(new THREE.CircleGeometry(34, 64), mat('#a86f43', 1), 0, -.03, 0); yard.rotation.x = -Math.PI / 2; yard.castShadow = false;
  const field = add(new THREE.CircleGeometry(165, 64), mat('#8d8a3c', 1), 0, -.08, 0); field.rotation.x = -Math.PI / 2; field.castShadow = false;

  // สุ่มไก่
  const coop = (x, z, s, into = g) => {
    const o = new THREE.Group(), bam = mat('#d8a552', .6);
    const prof = u => [Math.sin(Math.min(1, .2 + u * .95) * Math.PI / 2) * 2, 3.2 * (1 - Math.pow(u, 1.7))];
    for (let k = 0; k < 22; k++) {
      const a = k / 22 * Math.PI * 2, pts = [];
      for (let j = 0; j <= 8; j++) { const [r, y] = prof(j / 8); pts.push(V(Math.cos(a + j * .05) * r, y, Math.sin(a + j * .05) * r)); }
      o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .045, 5), bam));
    }
    for (const u of [0, .16, .4, .62, .82, 1]) {
      const [r, y] = prof(u), ring = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 6, 40), bam);
      ring.rotation.x = Math.PI / 2; ring.position.y = y; o.add(ring);
    }
    o.position.set(x, 0, z); o.scale.setScalar(s); into.add(o);
    return o;
  };
  coop(-15, -25, 2); coop(-22, -21, 1.8); coop(24, 17, 2); coop(17, 25, 1.8); coop(-24, 18, 2);

  // เรือนไทยใต้ถุนสูง
  const house = (x, z, s, turn) => {
    const o = new THREE.Group(), wood = mat('#6d3520'), roof = mat('#8c3322');
    const box = (w, h, d, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); o.add(b); };
    for (const px of [-4, 0, 4]) for (const pz of [-2.4, 2.4]) box(.4, 4, .4, wood, px, 2, pz);
    box(10, .4, 6.6, wood, 0, 4, 0); box(8.4, 3, 5, mat('#8f4a29'), 0, 5.6, 0);
    for (const px of [-2.4, 2.4]) box(1.3, 1.5, .1, mat('#ffcf7a', .4), px, 5.7, 2.52);
    const curve = [[3.9, 6.6], [2.7, 7.5], [1.3, 9], [0, 11.4]], sh = new THREE.Shape();
    sh.moveTo(-3.9, 6.6);
    sh.quadraticCurveTo(-1.5, 7.6, 0, 11.4); sh.quadraticCurveTo(1.5, 7.6, 3.9, 6.6); sh.closePath();
    const rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 9.8, bevelEnabled: false, curveSegments: 10 }), roof);
    rf.rotation.y = Math.PI / 2; rf.position.x = -4.9; o.add(rf);
    for (const px of [-5, 5]) for (const sgn of [-1, 1]) {      // ปั้นลม
      const e = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(px, 6.4, sgn * 4.4), V(px, 7.7, sgn * 1.5), V(px, 12, 0)), 14, .16, 6), mat('#e0a348'));
      o.add(e);
    }
    o.position.set(x, 0, z); o.rotation.y = turn; o.scale.setScalar(s); g.add(o);
  };
  house(-44, -46, 1.7, .7); house(52, -36, 1.5, -.9); house(-40, 52, 1.6, 2.4);

  // ตาลโตนด
  const palms = new Mesher(), trunk = C('#4d3026'), leafA = C('#3f5a2a'), leafB = C('#7f8a3a');
  seed = 23;
  for (let k = 0; k < 19; k++) {
    const a = k / 19 * Math.PI * 2 + jit(.12), r = 60 + rnd() * 62, h = 19 + rnd() * 11, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const lean = jit(1.5);
    palms.loft(skeleton([[x, -.5, .9, .9], [x + lean * .3, h * .35, .55, .55], [x + lean * .7, h * .7, .6, .6], [x + lean, h, .45, .45]], z), 8, 8, () => trunk);
    for (let j = 0; j < 20; j++) {
      const f = j * 2.4, e = 1.25 - j * .11, c = V(x + lean, h, z).add(V(Math.cos(f) * Math.cos(e), Math.sin(e), Math.sin(f) * Math.cos(e)).multiplyScalar(3.1));
      const out = V(Math.cos(f) * Math.cos(e), Math.sin(e), Math.sin(f) * Math.cos(e)), sd = V(-Math.sin(f), 0, Math.cos(f));
      const face = V().crossVectors(out, sd);
      for (let q = -4; q <= 4; q++) {
        const d = out.clone().multiplyScalar(Math.cos(q * .32)).addScaledVector(sd, Math.sin(q * .32)).normalize();
        palms.feather(c, d, face, 2.7, .42, V(0, -.2, 0), s => leafA.clone().lerp(leafB, s), { seg: 2 });
      }
    }
  }
  const pm = palms.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }));
  pm.castShadow = false; g.add(pm);

  // ธงราวรอบลาน
  const flags = new Mesher(), poles = 9, tone = ['#c8202e', '#fff1d0', '#2b4f94', '#f1b32e'].map(C);
  for (let k = 0; k < poles; k++) {
    const A = k / poles * Math.PI * 2, B = (k + 1) / poles * Math.PI * 2, R = 31;
    const p = V(Math.cos(A) * R, 11, Math.sin(A) * R), q = V(Math.cos(B) * R, 11, Math.sin(B) * R);
    add(new THREE.CylinderGeometry(.16, .22, 11.4, 8), mat('#7a4a24'), p.x, 5.6, p.z, false);
    const mid = p.clone().add(q).multiplyScalar(.5); mid.y -= 4;
    const line = new THREE.QuadraticBezierCurve3(p, mid, q);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(line, 20, .04, 4), mat('#e9d9b4')));
    for (let j = 1; j < 18; j++) {
      const c = line.getPoint(j / 18), T = line.getTangent(j / 18).multiplyScalar(.5), i = [c.clone().sub(T), c.clone().add(T), c.clone().add(V(0, -1.5, 0))].map(v => flags.vert(v, tone[j % 4], V(c.x, 0, c.z).normalize()));
      flags.i.push(...i);
    }
  }
  const fm = flags.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }));
  fm.castShadow = false; g.add(fm);

  // ของที่บ้าน: สุ่มใบใหญ่ รางข้าว ตุ่มน้ำ เป้าซ้อม และรั้วไม้ไผ่
  const bigCoop = coop(0, -11, 2.75, home);
  const patch = add(new THREE.CircleGeometry(13, 56), mat('#b57a4a', 1), 0, .01, 0, true, home); patch.rotation.x = -Math.PI / 2; patch.castShadow = false;
  const turned = (pts, m, x, z) => {
    const o = add(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(q => new THREE.Vector2(...q))).getPoints(26), 36), m, x, 0, z, true, home);
    m.side = THREE.DoubleSide; return o;
  };
  turned([[0, .1], [1.5, .1], [2.5, 1.4], [2.6, 3], [1.9, 4.1], [1.7, 4.4], [2, 4.6], [1.75, 4.5]], mat('#7e3f2a', .5), -11, -9);
  const bowl = new THREE.Group(); home.add(bowl); bowl.position.x = -.45;
  add(new THREE.CylinderGeometry(.75, .85, 1.0, 20), mat('#7a4a24'), 3.0, .5, 0, true, bowl);
  add(new THREE.CylinderGeometry(.95, .6, .45, 28), mat('#c9a56a', .6), 3.0, 1.2, 0, true, bowl);
  add(new THREE.SphereGeometry(.84, 20, 8, 0, 7, 0, 1.2), mat('#e8c45e', 1), 3.0, .87, 0, true, bowl);
  const pad3 = new THREE.Group(); home.add(pad3);
  const bag = add(new THREE.CapsuleGeometry(.85, 1.7, 8, 24), mat('#c02a34', .6), 0, -3.2, 0, true, pad3);
  add(new THREE.TorusGeometry(.87, .07, 8, 28), mat('#f0b93a'), 0, 0, 0, true, bag).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(.04, .04, 3, 6), mat('#e9d9b4'), 0, -.6, 0, true, pad3);
  pad3.position.set(4.2, 7.6, 0);
  const frame = new THREE.Group(); home.add(frame);
  add(new THREE.CylinderGeometry(.14, .17, 8.6, 10), mat('#8a5a2c'), 4.2, 4.3, -2.6, true, frame);
  add(new THREE.CylinderGeometry(.12, .12, 3.6, 10), mat('#8a5a2c'), 4.2, 8.2, -1, true, frame).rotation.x = Math.PI / 2;
  for (let k = 0; k < 30; k++) {
    const a = Math.PI * (.93 + k / 29 * 1.14), x = Math.cos(a) * 19, z = Math.sin(a) * 19;
    add(new THREE.CylinderGeometry(.13, .15, 3.4, 7), mat('#c9a052'), x, 1.7, z, false, home);
  }
  for (const y of [1.1, 2.6]) { const rail = add(new THREE.TorusGeometry(19, .1, 6, 60, Math.PI * 1.14), mat('#b98d42'), 0, y, 0, false, home); rail.rotation.set(Math.PI / 2, 0, -Math.PI * 1.07); }
  return { all: g, ring, home, bigCoop, bowl, target: pad3, frame };
}
// ---------- ตัวแสดง ----------
const TAU = Math.PI * 2, sin = Math.sin, abs = Math.abs;
const arc = p => p <= 0 || p >= 1 ? 0 : sin(p * Math.PI);
const REST = { x: 0, y: 0, z: 0, turn: 0, tilt: 0, bow: 0, neckZ: 0, neckY: 0, wing: 0, legA: 0, legB: 0, tail: 0, roll: 0 };

class Actor {
  constructor(look, D) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group();
    this.tilt.position.y = 3.2;
    this.root.add(this.tilt);
    this.now = { ...REST };
    this.dress(look, D);
  }
  dress(look, D) {
    if (this.parts) this.strip();
    this.look = look;
    this.parts = buildRooster(PALETTES[look], D);
    this.parts.bird.position.y = -3.2;
    this.tilt.add(this.parts.bird);
  }
  strip() {
    this.tilt.remove(this.parts.bird);
    this.parts.bird.traverse(o => o.geometry && o.geometry.dispose());
  }
  gloves(on) { this.parts.legs.forEach(l => { l.mitt.visible = on; }); }
  // ค่อยๆ เลื่อนจากท่าปัจจุบันไปท่าใหม่ จะได้ไม่กระตุก
  pose(want, dt, quick) {
    const n = this.now, f = 1 - Math.exp(-dt * quick), P = this.parts;
    for (const k in REST) n[k] += ((want[k] ?? 0) - n[k]) * f;
    this.root.position.set(n.x, n.y, n.z); this.root.rotation.y = n.turn;
    this.tilt.rotation.set(n.roll, 0, n.tilt);
    P.body.rotation.z = n.bow;
    P.neck.rotation.set(0, n.neckY, n.neckZ);
    P.wings.forEach((w, k) => { const z = k ? 1 : -1; w.rotation.set(-z * n.wing, z * n.wing * .25, 0); });
    P.legs[0].hip.rotation.z = n.legA; P.legs[1].hip.rotation.z = n.legB;
    P.tail.rotation.z = n.tail;
  }
}

// ---------- ท่าทางที่บ้าน: รับเวลาที่ผ่านไป คืนท่า ----------
function calm(t, k = 0) {
  const beat = Math.floor(t / 1.7 + k);
  return { y: 0, bow: sin(t * 1.9 + k) * .008, neckY: sin(beat * 12.9) * .32, neckZ: sin(beat * 7.3) * .06, tail: sin(t * 1.1) * .03 };
}
const flap = (t, hz = 5) => .75 + .6 * sin(t * TAU * hz);
const ACTS = {
  run(t) {
    const a = t * 1.5 + Math.PI / 2, R = 7.4, s = sin(t * 13);
    return { x: Math.cos(a) * R, z: -11 + sin(a) * R, turn: -a - Math.PI / 2, y: abs(s) * .28, legA: s * .75, legB: -s * .75, neckZ: -.18 + sin(t * 26) * .05, bow: -.1, wing: .06, dust: abs(s) < .12 };
  },
  jump(t) {
    const p = t % 1.15 / 1.15, h = arc((p - .2) / .7);
    return { y: h * 3.1, bow: h * .12 - (p < .2 ? .22 * arc(p / .2) : 0), wing: h > 0 ? flap(t) : .1, legA: -h * .4, legB: h * .5, neckZ: h * .1, dust: p > .9 || (p > .18 && p < .24) };
  },
  target(t) {
    const p = t % 1.2 / 1.2, h = arc((p - .15) / .6);
    return { x: .3 + h * .8, y: h * 2.4, tilt: h * .45, wing: h > 0 ? flap(t) : .08, legA: h * 1.35, legB: h * 1.0, neckZ: -h * .35, thump: p > .4 && p < .48 };
  },
  spar(t) { return ACTS.target(t); },
  sun(t) { return { wing: .42 + sin(t * 2) * .05, bow: .06, neckZ: .16 + sin(t * 1.3) * .05, neckY: sin(t * .8) * .25, tail: -.12 }; },
  feed(t) {
    const p = t % .8 / .8, d = p < .55 ? arc(p / .55) : 0;
    return { x: .15, bow: -.62 - d * .16, neckZ: -.75 - d * .45, tail: .25, legA: 0, legB: 0 };
  },
  forage(t) {
    const p = t % 2.4, scratch = p < 1.1 ? sin(p * 17) : 0, dip = p >= 1.1 ? abs(sin((p - 1.1) * 5)) : 0;
    return { x: Math.min(3, t * .8) - 1.5, bow: -.2 - dip * .6, neckZ: -.2 - dip * 1.1, legA: scratch * .5, tail: .1, dust: abs(scratch) > .9 };
  },
  bath(t) { return { wing: .25 + .25 * sin(t * 24) * (sin(t * 2.2) > 0 ? 1 : 0), roll: .05 * sin(t * 26) * (sin(t * 2.2) > 0 ? 1 : 0), neckY: sin(t * 3) * .4, bow: -.05, water: true }; },
  rest(t) { return { y: -.5 * Math.min(1, t), bow: -.06, neckZ: .24, neckY: .5, legA: .12, legB: -.12, wing: .05 }; },
  win(t) {
    const up = arc((t % 2.6) / 1.7);
    return { bow: .16 + up * .16, neckZ: .1 + up * .3, wing: t % 2.6 > 1.75 ? flap(t, 4) * .8 : .1, tail: .2, y: 0 };
  }
};
ACTS.egg = ACTS.feed;

// ---------- เริ่มทำงาน ----------
const World = window.World = { ready: false, palettes: PALETTES };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const cam = { az: .95, el: .14, r: 1, wide: 3.7, tall: 4.9, eye: 4.1 };
const want = { wide: 3.7, tall: 4.9, eye: 4.1 };
const fingers = new Map();
let renderer, scene, camera, set, sun, stage, canvas, dirty = true;
let me = null, foe = null, act = null, bout = null, gone = null, sway = 0;
let puffs, puffAt = 0;

World.start = function (stageEl, canvasEl) {
  stage = stageEl; canvas = canvasEl;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, .5, 400);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.fog = new THREE.Fog('#f0a566', 45, 190);

  // แสงสะท้อนใช้ฟ้าโทนกลาง ขนดำจะได้ไม่ติดส้ม
  const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.MeshBasicMaterial({
    side: THREE.BackSide, map: canvasTexture(8, 256, g => {
      const s = g.createLinearGradient(0, 0, 0, 256);
      [[0, '#93a9d6'], [.4, '#d9d3dc'], [.5, '#ffe9c6'], [.56, '#8c7566'], [1, '#5d4c46']].forEach(q => s.addColorStop(...q));
      g.fillStyle = s; g.fillRect(0, 0, 8, 256);
    }) })));
  scene.environment = pm.fromScene(env, .02, 1, 400).texture;
  pm.dispose();
  set = buildArena();
  scene.add(buildSky(), set.all);

  sun = new THREE.DirectionalLight('#fff0d6', 2.7);
  sun.position.set(11, 17, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  const rim = new THREE.DirectionalLight('#ffb98c', 1.5);
  rim.position.set(-12, 8, -12);
  scene.add(sun, rim);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(PUFFS * 3).fill(-50), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(PUFFS * 3), 3));
  const dot = canvasTexture(32, 32, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 14, 0, 7); c.fill(); });
  puffs = new THREE.Points(g, new THREE.PointsMaterial({ size: .28, vertexColors: true, map: dot, alphaTest: .4, transparent: true, opacity: .85 }));
  puffs.frustumCulled = false;
  scene.add(puffs);

  listen();
  const watch = new ResizeObserver(resize);
  watch.observe(stage);
  resize(); World.place('home'); World.light(0);
  requestAnimationFrame(frame);
  return World.ready = true;
};

// ---------- ฝุ่น น้ำ ขนปลิว ----------
const PUFFS = 160, bits = Array.from({ length: PUFFS }, () => ({ life: 0, v: V() }));
function puff(x, y, z, color, n, force = 1, fall = 9) {
  const pos = puffs.geometry.attributes.position, col = puffs.geometry.attributes.color, c = C(color);
  for (let k = 0; k < n; k++) {
    const i = puffAt = (puffAt + 1) % PUFFS, a = Math.random() * TAU;
    bits[i].life = .5 + Math.random() * .5; bits[i].fall = fall;
    bits[i].v.set(Math.cos(a) * force * (1 + Math.random()), force * (1 + Math.random() * 1.6), sin(a) * force * (1 + Math.random()));
    pos.setXYZ(i, x + (Math.random() - .5) * .6, y, z + (Math.random() - .5) * .6);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}
function drift(dt) {
  const pos = puffs.geometry.attributes.position;
  let any = false;
  bits.forEach((b, i) => {
    if (b.life <= 0) return;
    any = true; b.life -= dt; b.v.y -= b.fall * dt;
    b.life <= 0 ? pos.setY(i, -50) : pos.setXYZ(i, pos.getX(i) + b.v.x * dt, Math.max(.05, pos.getY(i) + b.v.y * dt), pos.getZ(i) + b.v.z * dt);
  });
  pos.needsUpdate = true;
  return any;
}

// ---------- คำสั่งจากหน้าจอเกม ----------
World.dress = look => {
  if (!me) { me = new Actor(look); scene.add(me.root); } else if (me.look !== look) me.dress(look);
  dirty = true;
};
World.place = where => {
  const ring = where === 'ring';
  set.ring.visible = ring; set.home.visible = !ring;
  Object.assign(want, ring ? { wide: 5.4, tall: 5.2, eye: 3.8 } : { wide: 3.7, tall: 4.9, eye: 4.1 });
  cam.r = 1; cam.az = ring ? .55 : .95; cam.el = ring ? .2 : .14; sway = 0;
  act = null; bout = null; gone = null;
  if (foe) { scene.remove(foe.root); foe.strip(); foe = null; }
  if (me) { me.now = { ...REST }; me.gloves(false); }
  props(null);
  dirty = true;
};
World.light = slot => {
  const [color, power, expo] = [['#ffeccb', 2.6, 1], ['#fff8ea', 3.1, 1.06], ['#ffc78c', 2.3, .86]][slot];
  sun.color.set(color); sun.intensity = power; renderer.toneMappingExposure = expo; dirty = true;
};
function props(name) {
  set.bowl.visible = name === 'feed' || name === 'egg';
  set.target.visible = set.frame.visible = name === 'target' || name === 'spar';
  set.bigCoop.visible = true;
  const under = name === 'rest';
  set.bigCoop.position.set(0, 0, under ? 0 : -11);
}
// ทำท่าวนไปจนกว่าจะสั่งหยุดด้วย null
World.act = name => {
  act = name ? { name, t: 0, said: 0 } : null;
  props(name); me.gloves(name === 'spar');
  Object.assign(want, name === 'run' ? { wide: 8, tall: 5.6, eye: 3.4 } : name === 'jump' || name === 'target' || name === 'spar' ? { wide: 4.6, tall: 6, eye: 4.6 } : { wide: 3.7, tall: 4.9, eye: 4.1 });
  if (!name) me.now.turn = Math.atan2(sin(me.now.turn), Math.cos(me.now.turn));
};
World.enterRing = look => {
  World.place('ring');
  foe = new Actor(look, .6); scene.add(foe.root);
  me.now.x = -6; foe.now.x = 6; foe.now.turn = Math.PI;
  bout = { spin: 0, e: null, p: 1, len: 1, t: 0 };
};
// เล่นหนึ่งจังหวะของไฟต์ เรียก onHit ตอนแข้งถึงตัว
World.beat = (e, secs, onHit) => new Promise(done => { bout.e = e; bout.p = 0; bout.len = secs; bout.onHit = onHit; bout.done = done; });
World.finish = winner => { gone = { winner, t: 0 }; };
World.cut = () => { if (bout && bout.done) { const d = bout.done; bout.done = null; if (bout.onHit) bout.onHit(); bout.onHit = null; bout.p = 1; d(); } };

// ---------- ท่าในสังเวียน ----------
function duel(i, t) {
  const side = i ? 1 : -1, b = bout, e = b.e, face = i ? Math.PI : 0, wob = sin(t * 5 + i * 2);
  const pose = { x: side * 2.75, turn: face, y: abs(wob) * .08, bow: -.1 + wob * .03, neckZ: -.12 + sin(t * 3.1 + i) * .12, neckY: sin(t * 2.3 + i * 3) * .1, wing: .05, legA: wob * .12, legB: -wob * .12, tail: .06 };
  if (gone) {
    const g = Math.min(1, gone.t / 1.6);
    if (gone.winner === i) return { ...pose, x: side * lerp(2.75, 1.2, g), ...ACTS.win(gone.t) };
    const s = sin(gone.t * 9) * (g < 1 ? 1 : 0);                  // แพ้แล้วหันหลังเดินหนี
    return { ...pose, x: side * lerp(2.75, 6.2, g), turn: face + Math.PI * Math.min(1, g * 2.4), bow: -.2, neckZ: -.35, tail: -.35, legA: s * .5, legB: -s * .5 };
  }
  if (!e || b.p >= 1) return pose;
  const p = b.p;
  if (e.by === i) {
    const h = arc((p - .12) / .62), go = arc((p - .05) / .85);
    return { ...pose, x: side * (2.75 - go * 1.45), y: h * (e.crit ? 2.7 : 2), tilt: h * .5, wing: h > 0 ? flap(t, 6) : .1, legA: h * 1.4 * (p > .3 ? 1 : .4), legB: h * 1.05, neckZ: -h * .45, bow: h * .12 };
  }
  if (e.hit) {
    const r = arc((p - .4) / .55);
    return { ...pose, x: side * (2.75 + r * (e.crit ? 1.9 : 1.15)), y: r * .45, tilt: r * .3, wing: r * .8, neckZ: .1 + r * .35, roll: r * .16, legA: -r * .4, legB: r * .4 };
  }
  const r = arc((p - .2) / .6);                                   // มุดหลบ
  return { ...pose, z: r * 1.7 * side, bow: -.1 - r * .55, neckZ: -.12 - r * .8, wing: r * .15, legA: r * .4, legB: -r * .3 };
}

function step(dt, t) {
  let quick = 9;
  if (bout) {
    if (gone) gone.t += dt;
    if (bout.p < 1) {
      bout.p = Math.min(1, bout.p + dt / bout.len);
      if (bout.p > .44 && bout.onHit) {
        const e = bout.e, side = e.by ? -1 : 1, tgt = e.by ? me : foe;
        if (e.hit) {
          const at = V(side * 2.1, 4.3, 0);
          puff(at.x, at.y, at.z, PALETTES[tgt.look].hackle[1], e.crit ? 16 : 8, 1.6, 4);
          puff(at.x, .2, at.z, '#d9a873', 6, 1.1);
        }
        const f = bout.onHit; bout.onHit = null; f();
      }
      if (bout.p >= 1 && bout.done) { const d = bout.done; bout.done = null; d(); }
    }
    quick = 16;
    me.pose(duel(0, t), dt, quick); foe.pose(duel(1, t), dt, quick);
  } else if (me) {
    let pose = calm(t);
    if (act) {
      act.t += dt; pose = ACTS[act.name](act.t); quick = 14;
      if (act.t > act.said) {
        const n = me.now;
        if (pose.dust) { puff(n.x, .15, n.z, '#d9a873', 4, .9); act.said = act.t + .16; }
        if (pose.thump) { puff(3.4, 4, 0, '#ffe3a0', 5, 1.2, 5); act.said = act.t + .3; }
        if (pose.water) { puff(0, 6.6, 0, '#bfe4f2', 5, 1.1); act.said = act.t + .05; }
      }
      set.target.rotation.z = act.name === 'target' || act.name === 'spar' ? .3 * arc((act.t % 1.2 / 1.2 - .42) / .5) : 0;
    }
    if (act?.name === 'run') { me.now.turn = pose.turn; quick = 20; }
    me.pose(pose, dt, quick);
  }
}

// ---------- กล้อง ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; dirty = true;
}
function aim() {
  const half = Math.tan(camera.fov * Math.PI / 360), fit = Math.max(cam.tall / half, cam.wide / (half * camera.aspect));
  const d = Math.min(30, fit * cam.r), ce = Math.cos(cam.el), az = cam.az + sway;
  const near = Math.max(0, 1 - cam.r), look = V(bout || act?.name === 'run' ? 0 : -.45 * Math.min(1, cam.r), cam.eye + near * 3.4, act?.name === 'run' ? -10 : 0);
  camera.position.set(look.x + sin(az) * ce * d, look.y + sin(cam.el) * d, look.z + Math.cos(az) * ce * d);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
}
function turn(dx, dy, zoom = 1) {
  cam.az -= dx; cam.el = Math.min(1.25, Math.max(.05, cam.el + dy));
  cam.r = Math.min(1.45, Math.max(.38, cam.r * zoom));
  dirty = true;
}
function listen() {
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId), now = [e.clientX, e.clientY];
    if (other) {
      const gap = q => Math.max(20, Math.hypot(q[0] - other[1][0], q[1] - other[1][1]));
      turn(0, 0, gap(was) / gap(now));
    } else turn((now[0] - was[0]) * .009, (now[1] - was[1]) * .006);
    fingers.set(e.pointerId, now);
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); turn(0, 0, Math.exp(e.deltaY * .001)); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08], '+': [0, 0, .9], '=': [0, 0, .9], '-': [0, 0, 1.1] }[e.key];
    if (k) { e.preventDefault(); turn(...k); }
  });
}

// ---------- วาดทุกเฟรม ----------
let last = 0, slow = 0, counted = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const real = (ms - last) / 1000, dt = Math.min(.06, real);
  last = ms;
  if (document.hidden || !me) return;
  const quiet = still.matches && !act && !bout;
  if (quiet && !dirty) return;
  // เครื่องช้าก็ลดความคมชัดลงทีละขั้น
  if (!quiet && real < .5) {
    slow += real;
    if (++counted === 50) {
      const ratio = renderer.getPixelRatio();
      if (slow / counted > .03 && ratio > 1) { renderer.setPixelRatio(Math.max(1, ratio - .5)); resize(); }
      slow = counted = 0;
    }
  }
  if (quiet) me.pose(REST, 1, 99);
  else {
    step(dt, ms / 1000);
    if (!still.matches) sway = sin(ms / 6500) * .22;
  }
  const moving = drift(dt), f = quiet ? 1 : 1 - Math.exp(-dt * 4);
  for (const k in want) cam[k] += (want[k] - cam[k]) * f;
  dirty = quiet && moving;
  aim();
  renderer.render(scene, camera);
}
})();
