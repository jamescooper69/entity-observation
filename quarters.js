// The isolation room is separate from the ward. Only one is rendered at a time.
function makeQuarters() {
  const scene = new T.Scene(),
    V = T.Vector3;
  scene.background = new T.Color(0x11140f);
  scene.fog = new T.FogExp2(0x24281e, 0.052);
  let seed = 412;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function paint(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }
  const patina = paint(768, 768, (g, w, h) => {
    g.fillStyle = '#dad9cc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 33000; i++) {
      const x = random() * w,
        y = random() * h;
      g.fillStyle = random() < 0.5 ? '#fff2' : '#08090019';
      g.fillRect(x, y, 1 + random() * 3, random() * 4);
      if (i % 30) continue;
      g.fillStyle = i % 60 ? '#3d412978' : '#39372a40';
      for (let j = 0; j < 8; j++) g.fillRect(x + random() * 10, y + random() * 7, random() * 3, random() * 3);
      if (i % 180 === 0) g.fillRect(x, y, 0.9, random() * 65);
    }
    for (let i = 0; i < 90; i++) {
      const x = random() * w,
        y = random() * h;
      const r = g.createRadialGradient(x, y, 0, x, y, 60);
      r.addColorStop(0, '#312f221e');
      r.addColorStop(1, '#30291a00');
      g.fillStyle = r;
      g.fillRect(x - 60, y - 60, 120, 120);
    }
  });
  patina.wrapS = patina.wrapT = T.RepeatWrapping;
  const steel = 0x878b74,
    trim = 0x535b50,
    pale = 0xbcbca2,
    seal = 0x202624,
    ink = 0x101613,
    gold = 0xc89449;
  const metal = new T.MeshPhongMaterial({
    map: patina,
    bumpMap: patina,
    bumpScale: 0.0011,
    vertexColors: true,
    shininess: 27,
    specular: 0x23241e,
  });
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  const fixed = new T.Group();
  scene.add(fixed);
  let parent = fixed;
  function piece(geo, x, y, z, color, mat = metal) {
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      uv = geo.attributes.uv;
    const c = new T.Color(color),
      a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      c.toArray(a, 3 * i);
      if (mat === metal)
        uv.setXY(
          i,
          (Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) + z : p.getX(i) + x) * 0.61,
          (Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) + z : p.getY(i) + y) * 0.61,
        );
    }
    geo.setAttribute('color', new T.BufferAttribute(a, 3));
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    mesh.castShadow = mesh.receiveShadow = mat === metal;
    return mesh;
  }
  function box(x, y, z, w, h, d, c = steel, m) {
    return piece(new T.BoxGeometry(w, h, d), x, y, z, c, m);
  }
  function ball(x, y, z, w, h, d, c, m) {
    return piece(new T.SphereGeometry(1, 48, 28).scale(w, h, d), x, y, z, c, m);
  }
  function rod(x, y, z, r, h, c) {
    return piece(new T.CylinderGeometry(r, r, h, 16), x, y, z, c);
  }
  function wire(points, r, c = seal) {
    piece(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => new V(...a))), 24, r, 8), 0, 0, 0, c);
  }
  function bevel(x, y, z, w, h, d, c, r = 0.055) {
    const s = new T.Shape(),
      a = w / 2,
      b = h / 2;
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.lineTo(a, -b + r);
    s.lineTo(a, b - r);
    s.lineTo(a - r, b);
    s.lineTo(-a + r, b);
    s.lineTo(-a, b - r);
    s.lineTo(-a, -b + r);
    s.closePath();
    return piece(
      new T.ExtrudeGeometry(s, {
        depth: d,
        bevelSegments: 1,
        bevelSize: 0.008,
        bevelThickness: 0.008,
      }).translate(0, 0, -d / 2),
      x,
      y,
      z,
      c,
    );
  }
  function print(text, x, y, z, width, height, rot = 0, fg = '#c5c2a3', bg = '#2c332d') {
    const map = paint(512, 128, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.font = 'bold 80px Consolas,monospace';
      g.textAlign = 'center';
      g.fillText(text, 256, 91, 463);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = '#0002';
        g.fillRect(random() * w, random() * h, 3, 3);
      }
    });
    const badge = piece(new T.PlaneGeometry(width, height), x, y, z, pale, new T.MeshPhongMaterial({ map }));
    badge.rotation.y = rot;
  }
  function group() {
    const g = new T.Group();
    scene.add(g);
    return g;
  }
  const camera = group(),
    shutter = group(),
    doors = [group(), group()];
  const solids = [],
    covers = [{ x: -3.51, z: 0.5, w: 1.34, d: 2, kind: 'table' }];
  function block(x, z, w, d, h = 3.1, bottom = 0) {
    solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h, bottom });
  }
  block(0, -3.84, 9, 1.14);
  block(0, 4.15, 9, 0.62);
  block(-4.42, 0, 0.42, 9);
  block(4.42, 0, 0.42, 9);
  block(-0.63, -3.27, 0.96, 0.18);
  block(0.97, -3.14, 1.136, 0.685);
  block(-2.31, -3.26, 1.19, 0.34);
  block(-3.51, 0.5, 1.34, 2, 1.1, 0.97);
  block(3.58, -0.76, 1.38, 3.98, 1.46);
  // Floor plates, skirting, removable wall panels and ceiling raceways.
  box(0, -0.09, 0, 9, 0.15, 8, ink);
  box(0, 3.24, 0, 9, 0.1, 8, trim);
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j < 4; j++) {
      box(i, -0.02, j + 0.5, 0.995, 0.04, 0.995, (i + j) % 3 === 0 ? 0x81826f : 0x898a79);
      for (const s of [-1, 1]) rod(i + 0.454 * s, 0.001, j + 0.05, 0.012, 0.002, trim);
    }
  for (let side of [-1, 1]) {
    box(side * 4.45, 1.6, 0, 0.2, 3.2, 8, seal);
    for (let i = 0; i < 6; i++) {
      const z = -3.33 + i * 1.333;
      bevel(side * 4.32, 1.6, z, 1.281, 3.1, 0.1, steel, 0.115).rotation.y = (side * Math.PI) / 2;
      for (let h of [0.22, 2.95])
        for (let t of [-1, 1]) rod(side * 4.245, h, z + 0.52 * t, 0.025, 0.024, seal).rotation.z = pi / 2;
      box(side * 4.21, 1.6, z - 0.65, 0.12, 3.2, 0.047, trim);
    }
    for (let h of [0.09, 0.21, 2.88, 3.02]) box(side * 4.21, h, 0, 0.15, 0.092, 8, trim);
    for (let x of [1.5, 2.45, 3.9]) box(side * x, 3.115, 0, 0.13, 0.18, 8, trim);
    for (let i = 0; i < 7; i++)
      box(side * (2.73 + 0.122 * i), 3.12, 0, 0.071, 0.06, 8, i === 2 ? gold : seal);
    box(side * 2.96, 1.6, 4, 3.04, 3.2, 0.18, steel);
    box(side * 1.52, 1.6, 3.91, 0.26, 3.2, 0.29, trim);
    box(side * 1.62, 1.5, 5.55, 0.21, 3, 3.3, trim);
    box(side * 1.5, 1, 5.55, 0.12, 0.09, 3.3, pale);
    parent = doors[side > 0 ? 1 : 0];
    box(0, 1.46, 3.97, 1.447, 2.92, 0.12, 0x8f8664);
    for (let j = 0; j < 3; j++) box(side * (0.66 - j * 0.062), 1.46, 3.89, 0.022, 2.91, 0.04, seal);
    box(0, 0.2, 3.89, 1.3, 0.15, 0.04, trim);
    parent = fixed;
  }
  box(0, 2.97, 3.98, 3.24, 0.33, 0.36, trim);
  box(0, 1.5, 7.06, 3.2, 3, 0.15, steel);
  for (let i = -3; i <= 3; i++) box(0.4 * i, 1.5, 6.96, 0.03, 3, 0.024, trim);
  box(0, 1, 6.88, 3, 0.1, 0.1, trim);
  box(0, 0, 5.6, 3.3, 0.04, 3.24, trim);
  box(0, 3, 5.6, 3.3, 0.08, 3.24, pale);
  box(0, 2.92, 5.47, 1.22, 0.03, 0.46, 0xedeace, glow);
  box(0, 2.62, 4.09, 0.67, 0.22, 0.04, ink);
  box(-1.64, 1.38, 3.69, 0.31, 0.67, 0.16, seal);
  box(-1.64, 1.46, 3.59, 0.14, 0.17, 0.057, 0xff822e, glow);
  for (let i = 0; i < 17; i++) box((i - 8) * 0.16, 0.003, 3.39, 0.073, 0.005, 0.23, gold).rotation.y = 0.18;
  // Integrated workstation, ribbed return vents and service drawers.
  box(0, 1.6, -4.04, 9, 3.2, 0.2, trim);
  for (let x of [-3.67, -2.31, -0.63, 0.97, 2.34, 3.64]) {
    box(x, 1.51, -3.73, 1.31, 3, 0.45, seal);
    bevel(x, 1.57, -3.49, 1.21, 2.86, 0.11, steel, 0.13);
    for (let side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        box(x + side * (0.59 + 0.026 * j), 1.55, -3.34, 0.018, 2.87, 0.12, j % 2 ? trim : steel);
      for (let y of [0.28, 2.79]) rod(x + side * 0.49, y, -3.406, 0.019, 0.028, trim).rotation.x = pi / 2;
    }
    for (let i = 0; i < 7; i++) box(x, 0.26 + i * 0.041, -3.405, 0.81, 0.017, 0.042, seal);
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.81 + 0.465 * j;
    bevel(-3.67, y, -3.381, 0.93, 0.395, 0.05, trim);
    box(-3.67, y + 0.03, -3.345, 0.48, 0.106, 0.022, ink);
    box(-3.67, y + 0.071, -3.307, 0.48, 0.045, 0.086, steel);
    box(-3.3, y, -3.326, 0.05, 0.022, 0.018, gold);
  }
  const pc = -2.31;
  bevel(pc, 1.52, -3.34, 1.12, 1.23, 0.2, trim);
  bevel(pc, 1.52, -3.22, 0.962, 0.96, 0.066, seal);
  bevel(pc, 1.52, -3.176, 0.863, 0.86, 0.02, ink);
  const crt = paint(640, 640, () => {});
  const display = piece(
    new T.PlaneGeometry(0.807, 0.798, 32, 24),
    pc,
    1.52,
    -3.125,
    pale,
    new T.MeshBasicMaterial({ map: crt }),
  );
  const v = display.geometry.attributes.position;
  for (let i = 0; i < v.count; i++) v.setZ(i, -0.084 * (v.getX(i) ** 2 + v.getY(i) ** 2));
  const g = crt.image.getContext('2d');
  function screen(title, lines = [], index = '') {
    g.fillStyle = '#0a1510';
    g.fillRect(0, 0, 640, 640);
    crt.needsUpdate = true;
    if (!title) return;
    function text(t, x, y, size, fg = '#d2e7c5') {
      g.fillStyle = fg;
      g.font = 'bold ' + size + 'px Consolas, monospace';
      g.fillText(t, x, y, 535);
    }
    if (!index) {
      text('T.A.H OS', 131, 325, 79);
      text('Starting up ...', 169, 396, 32);
    } else {
      g.fillStyle = '#528575';
      g.fillRect(0, 0, 640, 640);
      g.strokeStyle = '#31554c';
      g.lineWidth = 6;
      for (let j = 0; j < 22; j++) {
        g.beginPath();
        g.ellipse(480, 410, 300 + j * 9, 130 + j * 8, -0.8, 0, tau);
        g.stroke();
      }
      g.fillStyle = '#adbaa6';
      g.fillRect(0, 0, 640, 53);
      g.fillRect(0, 583, 640, 57);
      text('ISOLATION ROOM   /   04', 77, 38, 34, '#162722');
      text('T.A.H OS', 25, 622, 32, '#182922');
      g.fillStyle = '#15251f';
      g.fillRect(45, 91, 554, 452);
      g.strokeStyle = '#c2ccb3';
      g.lineWidth = 5;
      g.strokeRect(49, 95, 545, 442);
      g.fillStyle = '#c2ccb3';
      g.fillRect(51, 99, 541, 51);
      text('FIELD TEST   ' + index, 77, 136, 32, '#182922');
      text(title, 76, 244, 46);
      lines.forEach((l, i) => text(l, 77, 322 + 46 * i, 32));
      text('>', 76, 499, 34, '#87c49a');
      text('_', 98, 499, 32);
    }
    for (let y = 0; y < 640; y += 4) {
      g.fillStyle = '#0003';
      g.fillRect(0, y, 640, 2);
    }
  }
  screen();
  box(pc, 0.883, -3.28, 1.09, 0.05, 0.35, trim);
  for (let i = -1; i <= 1; i++) {
    box(pc + i * 0.296, 0.693, -3.34, 0.257, 0.255, 0.15, trim);
    box(pc + i * 0.296, 0.728, -3.25, 0.18, 0.085, 0.04, ink);
  }
  print('T.A.H', pc, 2.39, -3.399, 0.52, 0.13);
  // Recessed ventilation and fused circuits beside the dispenser.
  bevel(-0.63, 1.61, -3.38, 0.96, 1.97, 0.091, trim);
  for (let j = 0; j < 14; j++) box(-0.63, 1.78 + j * 0.047, -3.31, 0.76, 0.023, 0.074, seal);
  for (let j = 0; j < 3; j++) {
    bevel(-0.63, 1.01 + 0.212 * j, -3.284, 0.73, 0.163, 0.088, steel, 0.017);
    box(-0.85, 1.01 + 0.212 * j, -3.23, 0.079, 0.047, 0.024, j === 2 ? gold : seal);
    box(-0.49, 1.01 + 0.212 * j, -3.233, 0.353, 0.06, 0.02, trim);
  }
  box(-0.63, 2.662, -3.21, 0.78, 0.04, 0.24, 0xffffd8, glow);
  // A rolling steel shutter lifts to release the camcorder.
  bevel(0.97, 1.39, -3.388, 1.01, 0.96, 0.06, ink);
  box(0.97, 1.125, -3.215, 0.92, 0.055, 0.38, trim);
  print('VIDEO  /  08', 0.97, 2.06, -3.396, 0.617, 0.125);
  box(0.97, 1.81, -3.22, 0.68, 0.03, 0.215, 0xcbf7de, glow);
  for (const s of [-1, 1]) {
    box(0.97 + s * 0.524, 1.386, -3.148, 0.055, 0.998, 0.562, trim);
    box(0.97 + s * 0.528, 1.83, -2.84, 0.052, 1.946, 0.065, steel);
  }
  box(0.97, 0.915, -3.129, 1.064, 0.071, 0.54, trim);
  box(0.97, 1.878, -3.129, 1.064, 0.071, 0.54, trim);
  parent = shutter;
  for (let i = 0; i < 11; i++) box(0.97, 0.994 + i * 0.082, -2.873, 1, 0.077, 0.058, i === 0 ? seal : trim);
  parent = camera;
  bevel(0.976, 1.308, -3.184, 0.504, 0.266, 0.241, 0x242623, 0.027);
  bevel(1.022, 1.473, -3.167, 0.302, 0.061, 0.062, trim, 0.017);
  for (let i = 0; i < 4; i++)
    rod(0.843, 1.323, -3.058 + 0.03 * i, 0.117 - 0.01 * i, 0.044, i % 2 ? ink : trim).rotation.x = pi / 2;
  ball(0.843, 1.323, -2.941, 0.072, 0.072, 0.016, 0x264145);
  box(1.111, 1.365, -3.045, 0.151, 0.052, 0.05, pale);
  box(1.156, 1.251, -3.055, 0.032, 0.022, 0.034, 0xff4522, glow);
  parent = fixed;
  // Bunk, creased quilt, pillow and a shelf with cups, notes and a cassette.
  box(3.632, 0.24, -1.4, 1.18, 0.46, 2.44, trim);
  box(3.632, 0.529, -1.4, 1.14, 0.155, 2.33, pale);
  ball(3.632, 0.629, -2.258, 0.498, 0.112, 0.263, 0xc2bea1);
  for (let i = 0; i < 20; i++)
    ball(
      3.586,
      0.581,
      -1.807 + 0.083 * i,
      0.607 + 0.017 * Math.sin(i),
      0.102 + random() * 0.042,
      0.106,
      0x6a7551,
    );
  box(3.654, 0.611, 0.55, 1.057, 1.18, 1.143, trim);
  box(3.638, 1.217, 0.55, 1.135, 0.058, 1.19, 0x917255);
  for (let i = 0; i < 2; i++) {
    rod(3.906, 1.335, 0.874 - i * 0.183, 0.073, 0.17, pale);
    rod(3.906, 1.423, 0.874 - i * 0.183, 0.063, 0.007, seal);
  }
  for (let i = 0; i < 4; i++)
    box(3.446, 1.25 + i * 0.003, 0.31, 0.32, 0.005, 0.421, pale).rotation.y = random() * 0.55;
  box(3.366, 1.26, 0.772, 0.174, 0.035, 0.257, seal);
  for (let i = 0; i < 2; i++) rod(3.366, 1.282, 0.715 + 0.11 * i, 0.029, 0.01, steel);
  // Open desk with a crawl space below.
  const dx = -3.51;
  box(dx, 1.04, 0.5, 1.396, 0.095, 2.06, 0xab9b7c);
  for (const s of [-1, 1]) {
    box(dx + s * 0.652, 0.914, 0.5, 0.057, 0.19, 2.02, trim);
    for (const t of [-1, 1]) {
      box(dx + s * 0.637, 0.5, 0.5 + t * 0.93, 0.086, 1, 0.093, trim);
      block(dx + s * 0.637, 0.5 + t * 0.93, 0.086, 0.093, 1);
    }
  }
  wire(
    [
      [-4.09, 2.86, -1.56],
      [-3.99, 1.33, -1.8],
      [-3.91, 0.37, -1.65],
      [-3.502, 0.041, -1],
      [-3.3, 0.025, -1.5],
      [-4.13, 0.025, -1.8],
    ],
    0.024,
  );
  rod(-4.085, 1.186, -1.27, 0.151, 0.633, 0xa03822);
  for (let y of [0.928, 1.378, 1.52]) rod(-4.085, y, -1.27, 0.162, 0.048, seal);
  box(-4.085, 1.589, -1.27, 0.098, 0.071, 0.36, trim);
  for (let j = 0; j < 12; j++) box(-4.224, 1.44 + j * 0.06, 1.197, 0.043, 0.028, 0.95, seal);
  // Backlit test plate. The camera sees its calibration pattern first.
  const mark = paint(512, 512, (g, w, h) => {
    g.fillStyle = '#16241d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b4eabb';
    g.lineWidth = 11;
    for (let r of [52, 133, 189]) {
      g.beginPath();
      g.arc(256, 256, r, 0, tau);
      g.stroke();
    }
    g.fillStyle = '#d8f6bb';
    g.fillRect(246, 246, 20, 20);
    for (let i = 0; i < 4; i++) {
      g.translate(256, 256);
      g.rotate(pi / 2);
      g.translate(-256, -256);
      g.fillRect(251, 33, 10, 113);
    }
  });
  bevel(2.83, 1.456, 3.829, 1.465, 1.596, 0.098, trim, 0.151);
  box(2.83, 1.456, 3.756, 1.241, 1.24, 0.073, ink);
  const plate = piece(
    new T.PlaneGeometry(1.17, 1.17),
    2.83,
    1.456,
    3.713,
    ink,
    new T.MeshBasicMaterial({ map: mark }),
  );
  plate.rotation.y = pi;
  plate.visible = false;
  print('08   /   IR', 2.83, 2.164, 3.742, 0.61, 0.133, pi);
  // All light originates at fixtures. The rear left corner is unlit.
  function lamp(x, y, z, color, power, range) {
    const lamp = new T.PointLight(color, power, range, 1.65);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    return lamp;
  }
  const strip = lamp(-0.59, 2.536, -2.927, 0xfff8cc, 0.98, 2.67);
  lamp(1, 1.723, -3.002, 0xb5efdf, 0.62, 1.83);
  lamp(0, 2.71, 5.46, 0xfff2d4, 1.56, 5.1);
  box(0.37, 2.88, 3.34, 1.89, 0.136, 0.36, trim);
  box(0.37, 2.793, 3.34, 1.72, 0.04, 0.207, 0xf8fcd0, glow);
  lamp(0.37, 2.624, 3.22, 0xe2e7ab, 1.21, 4.9);
  box(2.84, 2.51, 3.714, 1.1, 0.17, 0.32, seal);
  box(2.84, 2.413, 3.624, 0.97, 0.04, 0.14, 0xa2d5c7, glow);
  lamp(2.84, 2.283, 3.435, 0x91dabe, 0.77, 3.47);
  const monitor = lamp(-2.31, 1.55, -2.965, 0x94edce, 0, 1.96);
  const flash = lamp(0, 1, 0, 0xeaffdd, 0, 8);
  for (let x of [-1.82, 1.82]) {
    box(x, 3.088, -0.662, 0.54, 0.122, 3.3, seal);
    for (let j of [-1, 1]) box(x + j * 0.112, 3.001, -0.662, 0.102, 0.059, 3.1, 0xf3ffd9, glow);
    for (let z of [-2.12, -0.66, 0.81]) box(x, 2.959, z, 0.5, 0.043, 0.071, trim);
    const l = new T.SpotLight(x > 0 ? 0xeffac3 : 0xdbe5b3, 1.68, 7.8, 1.253, 0.47, 1.44);
    l.position.set(x, 2.91, -0.66);
    l.target.position.set(x, 0, -1.239);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.normalBias = 0.011;
    l.shadow.bias = -0.00021;
    l.shadow.autoUpdate = false;
    l.shadow.needsUpdate = true;
    scene.add(l, l.target);
  }
  // Merge rigid pieces per moving assembly. Keep screen and labels independent.
  function pack(group, mat) {
    const pos = [],
      norm = [],
      uv = [],
      colors = [],
      idx = [];
    for (const mesh of [...group.children]) {
      if (mesh.material !== mat) continue;
      mesh.updateMatrix();
      const geo = mesh.geometry.applyMatrix4(mesh.matrix),
        a = geo.attributes,
        base = pos.length / 3;
      for (let i = 0; i < (geo.index?.count ?? a.position.count); i++)
        idx.push(base + (geo.index ? geo.index.getX(i) : i));
      pos.push(...a.position.array);
      norm.push(...a.normal.array);
      uv.push(...a.uv.array);
      colors.push(...a.color.array);
      group.remove(mesh);
      geo.dispose();
    }
    if (!pos.length) return;
    const geo = new T.BufferGeometry();
    for (const [key, data] of Object.entries({ position: pos, normal: norm, uv, color: colors }))
      geo.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3));
    geo.setIndex(idx);
    const result = new T.Mesh(geo, mat);
    result.castShadow = result.receiveShadow = mat === metal;
    group.add(result);
  }
  for (const group of [fixed, camera, shutter, ...doors]) {
    pack(group, metal);
    pack(group, glow);
  }
  function lift(t) {
    doors.forEach((d, i) => (d.position.x = (i ? 1 : -1) * (0.73 + t * 1.49)));
  }
  lift(0);
  let previous = '';
  function update() {
    const key = [camera.visible, shutter.position.y, doors[0].position.x].join();
    if (key !== previous) {
      scene.children.forEach((o) => {
        if (o.isSpotLight) o.shadow.needsUpdate = true;
      });
      previous = key;
    }
    flash.position.copy(cam.position);
    flash.intensity = uniforms.flash.value * 3;
    strip.intensity = 1.22 + 0.023 * Math.sin(clock * 16) + 0.021 * Math.sin(clock * 28);
  }
  return { scene, solids, covers, lift, screen, shutter, camera, plate, monitor, update };
}
