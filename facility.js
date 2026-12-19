// A metre-based floor plan. Solids are shared by movement, navigation and camera sight tests.
function facility(scene) {
  const T = THREE,
    H = 3.65,
    solids = [],
    covers = [],
    occluders = [],
    spots = [],
    lamps = [],
    batches = {},
    V = T.Vector3;
  let seed = 3962;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function canvas(size, paint) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    paint(g, size);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function surface(type, n = 512) {
    return canvas(n, (g, s) => {
      const tiles = type === 'floor' ? 7 : type === 'glass' ? 6 : type === 'vent' ? 16 : 1;
      g.fillStyle = '#bebeba';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < tiles; i++)
        for (let j = 0; j < tiles; j++) {
          const w = s / tiles,
            x = i * w,
            y = j * w;
          g.fillStyle = 'rgba(255,255,245,' + rand() * 0.23 + ')';
          g.fillRect(x, y, w, w);
          if (type === 'glass') {
            const r = g.createRadialGradient(
              x + w * 0.5,
              y + w * 0.48,
              w * 0.1,
              x + w / 2,
              y + w / 2,
              w * 0.66,
            );
            r.addColorStop(0, '#fdf7db');
            r.addColorStop(0.53, '#bebaa1');
            r.addColorStop(0.85, '#726952');
            r.addColorStop(1, '#272720');
            g.fillStyle = r;
            g.fillRect(x, y, w, w);
            for (let a = 0; a < 45; a++) {
              g.strokeStyle = rand() < 0.5 ? '#403b2318' : '#ffffdc2c';
              g.lineWidth = rand() * 6;
              g.beginPath();
              g.moveTo(x + w * rand(), y + w * rand());
              g.lineTo(x + w * rand(), y + w * rand());
              g.stroke();
            }
          }
          if (type !== 'iron' && type !== 'wall') {
            g.lineWidth = type === 'glass' ? 5 : 1.45;
            g.strokeStyle = '#262922';
            g.strokeRect(x, y, w, w);
            g.lineWidth = 1;
            g.strokeStyle = '#ffffec99';
            g.strokeRect(x + 2, y + 2, w - 4, w - 4);
          }
          if (type === 'vent') {
            g.fillStyle = '#1a1b19';
            g.fillRect(x + 2, y + 2, w - 3, w - 3);
          }
        }
      for (let l = 4; l <= 128; l *= 2) {
        let q = document.createElement('canvas');
        q.width = q.height = l;
        let b = q.getContext('2d');
        for (let x = 0; x < l; x++)
          for (let y = 0; y < l; y++) {
            b.fillStyle = rand() < 0.5 ? '#2b291c' : 'white';
            b.fillRect(x, y, 1, 1);
          }
        g.globalAlpha = type === 'iron' ? 0.05 : 0.085;
        g.drawImage(q, 0, 0, s, s);
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 1800; i++) {
        let x = rand() * s,
          y = rand() * s;
        g.fillStyle = rand() < 0.82 ? '#42392451' : '#f7f6d963';
        g.fillRect(x, y, rand() * 2, rand() * 3);
        if (i % 20 === 0) {
          g.fillStyle = '#38280e16';
          g.fillRect(x, y, rand() * 3, rand() * 80);
        }
      }
      // Scratches and old chips with a bright lip and a darker inner edge.
      if (type === 'wall' || type === 'floor') {
        const floor = type === 'floor';
        for (let j = 0; j < (floor ? 49 : 24); j++) {
          const x = rand() * s,
            y = rand() * s,
            r = (floor ? 19 : 11) * rand() ** 4 + 1;
          for (let m = 0; m < 14; m++) {
            const px = x + rand() * r * 2,
              py = y + rand() * r,
              a = 0.6 + rand() * r * 0.41;
            g.fillStyle = '#f2eacd8c';
            g.fillRect(px, py + 1, a, a * 0.7);
            g.fillStyle = rand() < 0.4 ? '#454536a6' : '#726b50a1';
            g.fillRect(px, py, a, a * 0.68);
          }
        }
        for (let k = 0; k < 95; k++) {
          let x = rand() * s,
            y = rand() * s;
          g.strokeStyle = rand() < 0.44 ? '#fffce759' : '#2f2b2538';
          g.lineWidth = rand() * 1.1;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + rand() * 32 - 16, y + rand() * 23);
          g.stroke();
        }
        if (!floor) {
          g.fillStyle = '#3c372630';
          g.fillRect(0, s * 0.456, s, s * 0.113);
          g.lineWidth = 2;
          g.strokeStyle = '#fff9c968';
          for (let i = -90; i < s; i += 8) {
            g.beginPath();
            g.moveTo(i, s * 0.566);
            g.lineTo(i + s * 0.105, s * 0.46);
            g.stroke();
          }
        }
      }
      if (type === 'ceil') {
        for (const [a, c] of [
          [0, '#484d45'],
          [5, '#a5a799'],
          [12, '#575c53'],
          [24, '#242d28'],
          [32, '#777b70'],
          [48, '#373c35'],
          [52, '#b6b29e'],
        ]) {
          g.fillStyle = c;
          g.beginPath();
          g.roundRect(a, a, s - a * 2, s - a * 2, Math.max(3, 24 - a / 3));
          g.fill();
        }
        for (let x of [36, s - 36])
          for (let y of [36, s - 36]) {
            g.fillStyle = '#242920';
            g.beginPath();
            g.arc(x, y, 4, 0, Math.PI * 2);
            g.fill();
          }
        const fill = g.createLinearGradient(0, 0, 0, s);
        for (let j = 0; j < 11; j++) fill.addColorStop(j / 10, j % 2 ? '#24251017' : '#ffffd01a');
        g.fillStyle = fill;
        g.fillRect(54, 54, s - 108, s - 108);
      }
      let a = g.getImageData(0, 0, s, s);
      for (let i = 0; i < a.data.length; i += 4) {
        let k = (rand() - 0.5) * (type === 'wall' ? 52 : 38);
        for (let j = 0; j < 3; j++) a.data[i + j] += k;
      }
      g.putImageData(a, 0, 0);
    });
  }
  const textures = {
    wall: surface('wall', 768),
    floor: surface('floor', 1024),
    iron: surface('iron', 256),
    glass: surface('glass'),
    vent: surface('vent'),
    ceil: surface('ceil'),
  };
  const diffuser = canvas(256, (g, n) => {
    const field = g.createRadialGradient(128, 128, 16, 128, 128, 167);
    field.addColorStop(0, '#fffde1');
    field.addColorStop(0.74, '#dbd9b2');
    field.addColorStop(1, '#68634c');
    g.fillStyle = field;
    g.fillRect(0, 0, n, n);
    for (let j = 0; j < n; j++) {
      g.fillStyle = 'rgba(61,72,49,' + (0.108 + 0.108 * Math.cos(j * 0.101)) + ')';
      g.fillRect(0, j, n, 1);
    }
    for (let k = 0; k < 680; k++) {
      g.fillStyle = '#251f114b';
      g.fillRect(rand() * n, rand() * n, rand() * 2, rand() * 2);
    }
  });
  function emitter(x, y, z, axis, color, power, range, cone, soft, geometry, map, flaky = false) {
    const tint = new T.Color(color);
    const bulb = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, color: tint, fog: true }));
    bulb.position.set(x, y, z);
    scene.add(bulb);
    const direction = new V(...axis).normalize();
    lamps.push({
      origin: bulb.position.clone().addScaledVector(direction, 0.086),
      axis: direction,
      power,
      range,
      cone,
      soft,
      decay: 1.62,
      tint,
      bulb,
      flaky,
      index: lamps.length,
      mod: 1,
    });
    return bulb;
  }
  function ceiling(x, z, c, p, r, flaky = false, y = 3.32) {
    box(x, y + 0.162, z, 1.39, 0.235, 1.4, iron, 'ceil', 1.4);
    box(x, y + 0.048, z, 1.19, 0.07, 1.2, dark);
    emitter(
      x,
      y,
      z,
      [0, -1, 0.001],
      c,
      p,
      r,
      1.12,
      0.46,
      new T.BoxGeometry(1.06, 0.035, 1.07),
      diffuser,
      flaky,
    );
    for (const i of [-1, 1])
      for (const j of [-1, 1]) box(x + i * 0.519, y - 0.02, z + j * 0.51, 0.073, 0.046, 0.09, iron);
  }
  // Preselect complete meshes inside each fixture's reach. Every depth pass
  // can then submit the original opaque geometry in one draw, with no textures.
  const casterPositions = [],
    casterIndices = [],
    ranges = [];
  function addCaster(g) {
    const p = g.attributes.position,
      base = casterPositions.length / 3;
    const start = casterIndices.length;
    for (const v of p.array) casterPositions.push(v);
    if (g.index) for (const i of g.index.array) casterIndices.push(base + i);
    else for (let i = 0; i < p.count; i++) casterIndices.push(base + i);
    ranges.push({ box: g.boundingBox, start, end: casterIndices.length });
  }
  // Lighting is evaluated per fragment. Geometry batches carry albedo and normals only.
  function add(g, mat, color, scale = 2, lit = true) {
    g.computeBoundingBox();
    const bounds = g.boundingBox,
      center = bounds.getCenter(new V());
    const key =
        (mat || 'plain') + '_' + Math.floor((center.x + 6) / 12) + '_' + Math.floor((center.z + 5) / 10),
      b = (batches[key] ??= { p: [], u: [], c: [], normals: [], idx: [], mat }),
      n = b.p.length / 3;
    const p = g.attributes.position,
      m = g.attributes.normal,
      col = new T.Color(color);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        ny = m.getY(i),
        nx = m.getX(i),
        nz = m.getZ(i);
      b.p.push(x, y, z);
      b.u.push((Math.abs(nx) > 0.6 ? z : x) / scale, (Math.abs(ny) > 0.6 ? z : y) / scale);
      b.normals.push(nx, ny, nz);
      b.c.push(col.r, col.g, col.b);
    }
    if (g.index) for (let i of g.index.array) b.idx.push(n + i);
    else for (let i = 0; i < p.count; i++) b.idx.push(n + i);
    if (mat !== 'floor' && mat !== 'ceil') addCaster(g);
    g.dispose();
  }
  const wallColor = 0xbec29d,
    iron = 0x525955,
    dark = 0x242c29,
    edge = 0x8e9587,
    ochre = 0xe7ba69;
  function box(x, y, z, w, h, d, c = wallColor, mat = 'iron', s = 1.45, lit = true) {
    let geo = new T.BoxGeometry(w, h, d).translate(x, y, z);
    if (h > 0.08 && y < 3.3 && w * d > 0.018)
      occluders.push(
        new T.Box3(new V(x - w / 2, y - h / 2, z - d / 2), new V(x + w / 2, y + h / 2, z + d / 2)),
      );
    add(geo, mat, c, s, lit);
  }
  function pipe(points, r, c = iron, curve = false) {
    let path = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
    add(
      new T.TubeGeometry(path, curve ? 24 : Math.max(2, Math.ceil(path.getLength())), r, 8, false),
      'iron',
      c,
    );
  }
  function solid(x, z, w, d, h = H) {
    const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h };
    solids.push(b);
    return b;
  }
  function wall(x, z, w, d) {
    solid(x, z, w, d);
    box(x, H / 2, z, w, H, d, wallColor, 'wall', 2.7);
    for (const [y, h, e, c] of [
      [0.42, 0.84, 0.014, 0x737765],
      [0.86, 0.046, 0.048, iron],
      [0.903, 0.015, 0.018, edge],
      [0.092, 0.184, 0.046, dark],
      [3.42, 0.25, 0.076, iron],
      [3.23, 0.04, 0.023, dark],
    ])
      box(x, y, z, w + e, h, d + e, c);
    for (let side of [-1, 1]) {
      if (w > 1)
        for (let a = -w * 0.5 + 0.12; a < w / 2; a += 1.45)
          box(x + a, 1.72, z + (side * d) / 2, 0.023, 3.32, 0.034, iron);
      if (d > 1)
        for (let a = -d * 0.5 + 0.12; a < d / 2; a += 1.45)
          box(x + (side * w) / 2, 1.72, z + a, 0.034, 3.32, 0.023, iron);
    }
  }
  for (let side of [-1, 1]) {
    // Three connections to each wing and a second path between the rooms.
    for (let [a, b] of [
      [-14, -10.6],
      [-7.4, -1.6],
      [1.6, 7.4],
      [10.6, 14],
    ])
      wall(12.2 * side, (a + b) / 2, 0.4, b - a);
    wall(24.2 * side, 0, 0.4, 28);
    for (let z of [-14.2, 14.2]) wall(18.2 * side, z, 12.4, 0.4);
    for (let z of [-4.5, 4.5]) {
      wall(15.45 * side, z, 6.1, 0.38);
      wall(22.8 * side, z, 2.4, 0.38);
      box(20.05 * side, 3.31, z, 3.15, 0.63, 0.39, iron);
      for (let a of [18.5, 21.6]) box(side * a, 1.55, z, 0.15, 3.1, 0.54, edge);
    }
    for (let z of [-9, 0, 9]) {
      box(12.2 * side, 3.3, z, 0.54, 0.7, 3.28, iron);
      for (let j of [-1, 1]) {
        box(12.2 * side, 1.5, z + 1.59 * j, 0.55, 3, 0.16, dark);
        box(12.2 * side, 0.47, z + 1.59 * j, 0.58, 0.4, 0.19, ochre);
      }
      box(12.2 * side, 0.013, z, 0.52, 0.022, 3.1, iron, 'vent', 1.3);
    }

    if (side < 0) wall(0, -14.2, 24, 0.4);
    else {
      solid(0, 14.2, 24, 0.4);
      for (let j of [-1, 1]) wall(j * 6.73, 14.2, 10.54, 0.4);
      box(0, 3.3, 14.2, 3, 0.7, 0.4, iron);
    }
    wall(5.3 * side, 4.6, 5, 3.2);
    wall(6.45 * side, -8.7, 1.75, 4.6);
    wall(4.25 * side, 10.26, 0.81, 1.3);
  }
  wall(0, -2.7, 11.6, 1.8);
  solid(0, -10, 4, 1.32);
  function glass(x, z, w, h, side) {
    box(x, 1.69, z, w + 0.22, h + 0.22, 0.18, iron);
    const blocks = emitter(
      x,
      1.69,
      z + 0.12 * side,
      [0, -0.23, side],
      0xc68d27,
      0.76,
      6.1,
      1.31,
      0.4,
      new T.BoxGeometry(w, h, 0.05),
      textures.glass,
    );
    let uv = blocks.geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 1.17, uv.getY(j) * 1.66);
    for (let a of [-1, 1]) box(x + w * 0.5 * a, 1.69, z + 0.15 * side, 0.06, h + 0.06, 0.081, dark);
  }
  for (let s of [-1, 1]) {
    glass(3 * s, -1.76, 2.43, 2.68, 1);
    glass(3 * s, 13.95, 1.95, 2.7, -1);
    glass(3.4 * s, -13.95, 1.8, 2.4, 1);
    box(1.56 * s, 1.52, -1.65, 0.22, 3.04, 0.34, dark);
    box(s * 0.67, 1.42, -1.68, 1.3, 2.84, 0.14, iron);
    box(s * 0.67, 1.95, -1.59, 0.9, 1.15, 0.07, dark, 'vent', 2.5);
    for (let i = 0; i < 4; i++) box((0.32 + 0.23 * i) * s, 1.95, -1.52, 0.032, 1.21, 0.05, edge);
    box(s * 1.61, 1.65, 13.79, 0.34, 3.3, 0.4, iron);
    // Elevator interior
    box(s * 1.62, 1.49, 15.54, 0.18, 3, 3.2, 0x555c50, 'iron', 1, false);
    box(s * 1.48, 1, 15.54, 0.12, 0.09, 3.2, edge, 'iron', 1, false);
  }
  box(0, 1.5, 17.06, 3.2, 3, 0.16, 0x9c9f85, 'wall', 2, false);
  box(0, 1, 16.88, 3, 0.1, 0.1, iron, 'iron', 1, false);
  box(0, 0.001, 15.54, 3.16, 0.02, 3.21, 0x484d45, 'floor', 2.82, false);
  box(0, 3, 15.54, 3.16, 0.03, 3.21, 0xccd9a2, 'ceil', 0.92, false);
  for (let x = -1.24; x < 1.36; x += 0.4) box(x, 1.51, 16.95, 0.026, 3, 0.04, iron, 'iron', 1, false);
  const doors = [];
  for (let s of [-1, 1]) {
    let door = new T.Group();
    scene.add(door);
    doors.push(door);
    function part(x, y, z, w, h, d, c, map) {
      let o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshPhongMaterial({ color: c, map: map || null }));
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      door.add(o);
    }
    part(0, 1.46, 13.91, 1.445, 2.92, 0.11, 0x8f8664, textures.iron);
    for (let j = 0; j < 3; j++) part(s * (0.67 - 0.062 * j), 1.45, 13.84, 0.02, 2.9, 0.04, 0x393932);
    part(0, 0.19, 13.828, 1.32, 0.17, 0.05, 0x2b2b23, textures.vent);
  }
  let opening = 0;
  function lift(t) {
    opening = t;
    doors[0].position.x = -0.73 - t * 1.49;
    doors[1].position.x = 0.73 + t * 1.49;
  }
  lift(0);
  box(1.63, 1.4, 13.5, 0.28, 0.68, 0.12, dark);
  const panel = new T.Mesh(new T.BoxGeometry(0.14, 0.17, 0.07), new T.MeshBasicMaterial({ color: 0xff6131 }));
  panel.position.set(1.63, 1.45, 13.42);
  scene.add(panel);
  function arch(z, span) {
    for (let s of [-1, 1]) {
      box(s * span, 1.64, z, 0.28, 3.28, 0.31, iron);
      box(s * (span - 0.13), 1.58, z, 0.076, 3.14, 0.18, dark);
      for (let y of [0.2, 1.14, 2.77]) box(s * span, y, z, 0.37, 0.18, 0.37, edge);
      pipe(
        [
          [s * span, 2.55, z],
          [s * (span - 0.05), 2.98, z],
          [s * (span - 0.37), 3.17, z],
          [s * (span - 1), 3.22, z],
        ],
        0.095,
        iron,
        true,
      );
    }
    box(0, 3.45, z, span * 2, 0.43, 0.3, iron);
    box(0, 3.24, z, span * 2, 0.077, 0.4, dark);
  }
  arch(6.25, 2.8);
  arch(3, 2.8);
  arch(-7.6, 5.59);
  for (let s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      let x = (1.47 + i * 0.24) * s;
      for (let [start, end] of [
        [-14, -3.6],
        [-1.8, 14],
      ])
        pipe(
          [
            [x, 3.42, start],
            [x, 3.42, end],
          ],
          0.072 + i * 0.006,
          i === 2 ? 0x977d50 : iron,
        );
    }
    for (let x of [9.3, 9.65, 10]) {
      pipe(
        [
          [x * s, 3.37, -14],
          [x * s, 3.37, 14],
        ],
        0.138,
        iron,
      );
      for (let z = -12; z < 14; z += 2.6) box(x * s, 3.38, z, 0.33, 0.33, 0.095, edge);
    }
    for (let z of [6.6, -2.2, -11, 13.9]) {
      for (let i = 0; i < 3; i++)
        pipe(
          [
            [s * (11.85 - 0.16 * i), 3.61, z],
            [s * (11.85 - 0.16 * i), 2.4, z],
            [s * (11.85 - 0.16 * i), 0.64, z],
            [s * (11.85 - 0.16 * i), 0.22, z - 0.23],
            [s * (11.85 - 0.16 * i), 0.18, z - 2.32],
          ],
          0.059,
          i === 0 ? ochre : iron,
          true,
        );
    }
    for (let z of [6.1, 3.2, 4.5]) {
      for (let i = 0; i < 4; i++) box(2.74 * s, 0.31 + i * 0.16, z, 0.14, 0.087, 1.14, iron);
    }
  }
  for (let [x, y, z] of [
    [-2, 3.58, 4.3],
    [6.3, 3.6, -5],
    [10, 3.6, 1],
    [-6, 3.6, 8],
    [-3, 3.6, -8],
  ]) {
    for (let i = 0; i < 7; i++)
      pipe(
        [
          [x + i * 0.14, y, z],
          [x + 0.35, y - rand() * 1.32 - 0.25, z + 0.5 + rand()],
          [x + 1, y - 0.5, z + 0.78],
          [x + 1.3, y, z + 1.8],
        ],
        0.016,
        dark,
        true,
      );
  }
  // Some rooms deliberately have no overhead light. The amber glass and
  // recessed fluorescents are the only permanently powered sources.
  ceiling(0.32, 5.08, 0xc5d78e, 1.27, 7.2, true);
  lamps[lamps.length - 1].menuAxis = new V(0.59, -0.79, -0.66).normalize();
  ceiling(-5.16, 9.63, 0xbaca86, 1.39, 6.82);
  ceiling(8.67, 6.02, 0xc6d6aa, 1.56, 7.7, true);
  ceiling(-8.7, -3.72, 0xcad997, 1.39, 7.5, true);
  ceiling(0.05, -6.18, 0xdfe3ba, 1.44, 7.2);
  ceiling(8.55, -6.23, 0xb9cc8f, 1.35, 7.6);
  ceiling(-16.5, -8.6, 0x90bdce, 1.58, 7.85);
  ceiling(-18.25, 8.64, 0xd7db95, 1.22, 7.1, true);
  ceiling(18.23, 0.56, 0x9bd1bf, 1.59, 7.55, true);
  ceiling(21.08, -8.5, 0xd8ddad, 1.32, 7.55);
  ceiling(0, 15.3, 0xe5e6c5, 1.48, 6.3, false, 2.79);
  lamps[lamps.length - 1].cabinAxis = new V(0, -1, 0.27).normalize();
  lamps[lamps.length - 1].exitAxis = new V(-0.05, -0.68, -0.77).normalize();
  // A handful of working wall lights throw a narrow wash up onto the
  // recessed panels and leave the adjacent bays unpowered.
  function sconce(x, y, z, side, color, power) {
    box(x, y, z, 0.13, 0.42, 0.98, dark);
    box(x + side * 0.07, y - 0.14, z, 0.21, 0.1, 1.05, iron);
    emitter(
      x + side * 0.126,
      y + 0.045,
      z,
      [side, 0.42, 0],
      color,
      power,
      6.65,
      1.23,
      0.52,
      new T.BoxGeometry(0.084, 0.13, 0.77),
      diffuser,
      true,
    );
    for (let a of [-0.39, 0.39]) box(x + side * 0.151, y + 0.04, z + a, 0.09, 0.25, 0.047, edge);
  }
  sconce(-2.76, 2.39, 4.07, 1, 0x9aa969, 0.49);
  sconce(11.96, 2.08, 5.3, -1, 0xaab880, 0.52);
  sconce(-11.96, 1.84, -5.48, 1, 0x8d9c71, 0.41);
  sconce(23.96, 2.02, 1.27, -1, 0xc3754b, 0.46);
  ceiling(0, 12.08, 0xc1c590, 0.68, 5.55);
  // Side-lit door frames leave the body in shadow until the head clears the jamb.
  for (const [x, z] of [
    [12.2, 0],
    [-12.2, 9],
    [12.2, -9],
    [-12.2, -9],
  ]) {
    box(x, 2.22, z - 1.5, 0.32, 0.57, 0.087, iron);
    emitter(
      x,
      2.22,
      z - 1.43,
      [0, -0.18, 1],
      0xa6b580,
      0.54,
      4.86,
      1.31,
      0.38,
      new T.BoxGeometry(0.18, 0.41, 0.072),
      diffuser,
    );
  }
  // A worn floor grate under each arch.
  for (const z of [4.62, -6.36]) {
    box(0, 0.013, z, 0.78, 0.023, 2.98, dark, 'iron');
    for (let i = -8; i <= 8; i++) box(i * 0.044, 0.03, z, 0.02, 0.023, 2.9, edge);
    for (let t of [-1, 1]) box(0.4 * t, 0.024, z, 0.037, 0.036, 3.08, iron);
  }
  function trolley(x, z) {
    solid(x, z, 2.28, 1.12, 1.21);
    for (let y of [0.93, 0.29]) box(x, y, z, 2.26, 0.09, 1.08, iron);
    box(x, 0.62, z, 2.12, 0.57, 1, 0x77847c);
    box(x, 1.064, z, 2.21, 0.18, 1.05, 0xc0bfa4, 'wall');
    for (let s of [-1, 1]) {
      for (let t of [-1, 1]) {
        box(x + s * 1.09, 0.66, z + t * 0.51, 0.052, 1.14, 0.052, edge);
        box(x + s * 1.09, 0.11, z + t * 0.51, 0.15, 0.22, 0.113, dark);
      }
      box(x + s * 1.09, 1.21, z, 0.055, 0.065, 1.06, edge);
      for (let j = 0; j < 3; j++) box(x, 0.43 + j * 0.168, z + s * 0.511, 2.05, 0.018, 0.041, dark);
    }
  }
  // A low roof is solid to the creature and a standing player. The open space below
  // it is accessible from either end of a table, or from the mouth of a crate.
  function refuge(x, z, kind, front = 1) {
    const w = kind === 'table' ? 2.75 : 2.38,
      d = 1.68,
      top = solid(x, z, w, d, 1.19);
    top.bottom = 1.04;
    const cover = { x, z, w, d, kind, front, top };
    covers.push(cover);
    box(x, 1.12, z, w, 0.16, d, kind === 'table' ? edge : 0x796c51);
    for (let s of [-1, 1]) {
      let a = x + s * (w / 2 - 0.085);
      solid(a, z, 0.15, d, 1.07);
      if (kind === 'table') {
        for (let t of [-1, 1]) {
          box(a, 0.54, z + t * 0.72, 0.14, 1.08, 0.14, iron);
          box(a, 0.1, z + t * 0.72, 0.17, 0.18, 0.18, dark);
          box(x, 1.193, z + t * 0.8, w, 0.04, 0.06, iron);
        }
        box(a, 0.28, z, 0.095, 0.084, 1.42, iron);
      } else {
        box(a, 0.54, z, 0.15, 1.08, d, 0x8d775a);
        for (let j of [-0.67, 0.67]) box(a, 0.56, z + j, 0.19, 1.1, 0.1, dark);
        for (let y of [0.1, 0.38, 0.66, 0.94]) box(a, y, z, 0.17, 0.04, d, iron);
      }
    }
    if (kind !== 'table') {
      solid(x, z - front * 0.79, w, 0.1, 1.09);
      box(x, 0.53, z - front * 0.79, w, 1.06, 0.1, iron);
      for (let j of [-0.88, 0.88]) box(x + j, 1.2, z, 0.07, 0.05, d, dark);
      for (let j = 0; j < (kind === 'debris' ? 9 : 2); j++) {
        let w1 = rand(0.46, 1.22),
          h = rand(0.12, 0.46);
        box(
          x + rand(-0.55, 0.55),
          1.2 + h / 2 + Math.floor(j / 3) * 0.21,
          z + rand(-0.43, 0.43),
          w1,
          h,
          0.59,
          j % 2 ? 0x74684a : 0x515949,
          'wall',
        );
      }
      if (kind === 'debris')
        for (let j = 0; j < 8; j++)
          add(
            new T.BoxGeometry(0.11, 0.07, 1.7)
              .rotateY(rand(-1, 0.6))
              .rotateZ(rand(-0.31, 0.31))
              .translate(x, 1.77 + j * 0.036, z),
            'iron',
            edge,
          );
    }
  }
  refuge(-5.98, 8.34, 'table');
  refuge(6.18, 8.87, 'debris');
  refuge(-4.25, 0.72, 'table');
  refuge(4.6, -5.16, 'crate', -1);
  refuge(-4.14, -8.82, 'table');
  refuge(9.01, -1.34, 'crate');
  refuge(-9.36, -3.69, 'debris', -1);
  for (let s of [-1, 1]) {
    refuge(17 * s, -9.7, 'table');
    refuge(16.57 * s, 1.19, s > 0 ? 'debris' : 'crate', -1);
    refuge(18.88 * s, 9.84, 'table');
    refuge(21.84 * s, 7.11, 'crate');
    for (let z of [-8, 0, 8]) {
      for (let j = 0; j < 3; j++)
        pipe(
          [
            [s * (14 + j * 0.28), 3.44, z - 4],
            [s * (14 + j * 0.28), 3.44, z + 4],
          ],
          0.079,
          j === 1 ? ochre : iron,
        );
      box(s * 19, 0.005, z, 0.33, 0.01, 6.2, edge, 'vent', 1);
    }
    // Rows of drawers, instrument bays and cylindrical tanks distinguish the wings.
    for (let j = 0; j < 4; j++) {
      let x = s * 23.48,
        z = -11.6 + j * 1.8;
      solid(x, z, 0.98, 1.64, 2.98);
      if (s === 1) {
        box(x, 1.48, z, 1, 2.96, 1.68, iron);
        for (let i = 0; i < 5; i++) {
          box(x - 0.51, 0.36 + i * 0.56, z, 0.09, 0.51, 1.55, edge);
          box(x - 0.6, 0.41 + i * 0.56, z, 0.1, 0.07, 0.44, dark);
        }
      } else {
        add(new T.CylinderGeometry(0.66, 0.66, 2.86, 16).translate(x, 1.45, z), 'iron', 0x94a5a1);
        for (let y of [0.2, 1.9, 2.7])
          add(new T.CylinderGeometry(0.71, 0.71, 0.12, 16).translate(x, y, z), 'iron', iron);
        pipe(
          [
            [x, 2.86, z],
            [x, 3.25, z],
            [x + 0.7, 3.55, z],
          ],
          0.095,
          edge,
          true,
        );
      }
    }
    for (let z of [5.31, 12.85]) {
      for (let i = 0; i < 4; i++) box(s * 23.74, 1.57, z + i * 0.22, 0.4, 3.14, 0.11, i % 2 ? edge : iron);
    }
    for (let j = 0; j < 5; j++) {
      let x = s * (14.4 + j * 1.53);
      box(x, 1.34, 13.87, 1.45, 2.66, 0.14, iron);
      box(x, 1.92, 13.77, 1.24, 1.14, 0.11, dark, 'vent', 2);
      box(x, 0.86, 13.73, 1.08, 0.34, 0.14, edge);
      box(x - 0.32, 1.07, 13.64, 0.067, 0.064, 0.038, j === 2 ? 0xdb743e : 0x7fad89, null, 1, false);
    }
    for (let j = 0; j < 6; j++) {
      let x = s * (21.6 + j * 0.27);
      pipe(
        [
          [x, 3.65, -2.7],
          [x, 2.93, -1.8],
          [x, 2.4 + rand(-0.4, 0.4), -0.8],
          [x, 3.65, 1.4],
        ],
        0.033,
        dark,
        true,
      );
    }
    solid(22 * s, 0, 1.1, 3.25, 1.46);
    for (let i = 0; i < 4; i++) {
      box(s * 22, 0.72, -1.18 + i * 0.8, 1.08, 1.42, 0.75, 0x767e78);
      box(s * 21.4, 1.06, -1.18 + i * 0.8, 0.14, 0.66, 0.66, dark, 'vent', 1);
    }
  }
  box(0, -0.055, 0, 48, 0.11, 28, 0xaaa68d, 'floor', 3.3);
  box(0, H + 0.05, 0, 48, 0.1, 28, 0xadb298, 'ceil', 1.4);
  for (let s of [-1, 1]) {
    for (let z of [4.7, 10.6, -8.64]) {
      box(s * 1.82, 0.007, z, 0.27, 0.012, 5.08, iron, 'vent', 0.99);
      box(s * 1.55, 0.008, z, 0.061, 0.014, 5.08, ochre);
    }
    box(s * 10.32, 0.005, 0, 0.067, 0.009, 26, ochre);
    for (let j = 0; j < 17; j++) box(s * (0.08 + j * 0.14), 0.005, 12.87, 0.076, 0.009, 0.22, ochre);
    for (let z of [-12, -9, -6, -3, 0, 3, 6, 9, 12]) box(s * 8, 3.57, z, 7.76, 0.13, 0.18, dark);
  }
  // Cable bundles and the wet service plinth in the rear room.
  for (let i = 0; i < 35; i++) {
    const a = rand() * tau,
      x = Math.cos(a),
      z = Math.sin(a),
      len = 1.5 + rand() * 2.3,
      k = rand(),
      col = i % 5 === 1 ? 0xacc4a5 : i % 4 === 2 ? 0x72684a : 0x2a3932;
    pipe(
      [
        [x * 0.44, 3.64, -9.95 + z * 0.44],
        [x * 0.48, 3.1, -9.95 + z * 0.35],
        [x * (0.85 + k), 2.71 + k * 0.49, -9.95 + z * 0.59],
        [x * len, 3.25, -9.95 + z * len * 0.6],
        [x * len * 1.2, 3.69, -9.95 + z * len * 0.68],
      ],
      0.024 + k * 0.054,
      col,
      true,
    );
    pipe(
      [
        [x * 0.35, 3.52, -9.95 + z * 0.46],
        [x * 0.37, 2.68, -10 + z * 0.38],
        [x * (0.32 + k * 0.16), 1.21, -10 + z * 0.32],
        [x * 0.95, 0.47, -10 + z * 0.46],
        [x * 1.89, 0.21, -10 + z * 0.66],
      ],
      0.024 + rand() * 0.046,
      col,
      true,
    );
  }
  for (let y of [0.12, 0.35, 0.48]) box(0, y, -10, 4, 0.12, 1.32, edge);
  for (let j = 0; j < 3; j++) box(0, 0.574, -9.69 - j * 0.32, 3.67, 0.044, 0.037, 0x859983, null, 1, false);
  for (let i = 0; i < 13; i++) {
    const x = i % 2 === 0 ? 11.75 : -11.75,
      z = -11 + ((i * 3.64) % 21);
    if (Math.abs(z) < 2.5 || Math.abs(Math.abs(z) - 9) < 2.5) continue;
    box(x, 2.32, z, 0.14, 1.12, 1.47, iron);
    box(x * 0.992, 2.32, z, 0.08, 0.88, 1.25, dark, 'vent', 1.45);
  }
  // Loose conduit and flakes of broken surface finish along the service edges.
  for (let [x, z, side] of [
    [2.63, 6.32, 1],
    [-2.63, 3, -1],
    [7.99, 4.35, -1],
    [12.56, 1.38, 1],
    [-12.63, -7.68, -1],
  ]) {
    for (let i = 0; i < 3; i++) {
      pipe(
        [
          [x, 0.15, z],
          [x - 0.34 * side, 0.065, z + 0.2],
          [x - side * (0.44 + i * 0.123), 0.045, z + 0.51],
          [x - side * (0.22 + i * 0.14), 0.045, z + 1.18],
          [x + 0.25 * side, 0.036, z + 1.48],
        ],
        0.017 + i * 0.003,
        dark,
        true,
      );
    }
  }
  for (let i = 0; i < 38; i++) {
    const x = rand() * 44 - 22,
      z = rand() * 26 - 13;
    for (let j = 0; j < 12; j++)
      add(
        new T.BoxGeometry(0.014 + 0.09 * rand(), 0.006 + 0.014 * rand(), 0.012 + 0.043 * rand())
          .rotateY(rand() * 6.28)
          .translate(x + rand() * 0.66, 0.011, z + rand() * 0.45),
        'iron',
        rand() < 0.6 ? 0x535546 : 0xbebba1,
      );
  }
  // Gathered bin liners. Uneven rings crease toward the knot, with a
  // flared, crumpled top. Share the existing static shadow and material batches.
  function liner(x, z, h, c) {
    const rings = [
      [0.006, 0.22],
      [0.066, 0.44],
      [0.29, 0.51],
      [0.52, 0.47],
      [0.72, 0.324],
      [0.83, 0.142],
      [0.86, 0.051],
      [0.96, 0.112],
      [1, 0.131],
    ];
    const geo = new T.CylinderGeometry(1, 1, 1, 22, rings.length - 1, true);
    const p = geo.attributes.position,
      phase = rand() * tau;
    for (let i = 0; i < p.count; i++) {
      const row = rings.length - 1 - Math.floor(i / 23),
        [y, r] = rings[row],
        a = ((i % 23) * tau) / 22;
      const crease =
        Math.sin(7 * a + phase + y * 2) * 0.076 +
        Math.cos(4 * a + phase - y) * 0.096 +
        Math.cos(10 * a + phase) * 0.047;
      const w = h * r * (1 + crease);
      p.setXYZ(
        i,
        Math.sin(a) * w + h * y * y * 0.115,
        h * (y + crease * (row > 6 ? 0.19 : 0.067)),
        0.88 * w * Math.cos(a),
      );
    }
    geo.computeVertexNormals();
    add(geo.translate(x, 0, z), 'iron', c, 0.48);
    add(
      new T.CylinderGeometry(0.068 * h, 0.066 * h, 0.041 * h, 10).translate(x + 0.086 * h, 0.857 * h, z),
      'iron',
      ochre,
    );
  }
  // Against service walls, clear of table openings, seats and the central path.
  for (const [x, z, dx, dz] of [
    [-2.31, 4.88, 0, 0.674],
    [2.374, 3.705, 0, 0.622],
    [4.03, 6.665, 0.64, 0],
    [-4.89, 6.697, 0.66, 0],
    [3.324, 10.15, 0, 0.622],
    [-6.69, 13.49, 0.68, 0],
    [9.38, 2.09, 0.68, 0],
    [-10.03, -1.22, 0.64, 0],
    [2.93, -4.11, 0.67, 0],
    [7.81, -7.93, 0, 0.626],
    [-5.09, -9.52, 0, 0.636],
    [-2.27, -13.56, 0.67, 0],
    [15.56, 3.834, 0.68, 0],
    [-15.46, -5.235, 0.68, 0],
    [18.58, 13.18, 0.68, 0],
    [-18.61, 13.18, 0.66, 0],
    [20.85, -13.49, 0.672, 0],
    [-20.65, -13.47, 0.64, 0],
    [21.81, 2.246, 0.686, 0],
    [-21.82, 2.256, -0.68, 0],
  ]) {
    liner(x, z, 0.75 + rand() * 0.145, 0x363c39);
    liner(x + dx, z + dz, 0.525 + rand() * 0.168, rand() < 0.32 ? 0xb6b6a5 : 0x464c4b);
    solid(x + dx * 0.46, z + dz * 0.46, 0.615 + Math.abs(dx), 0.598 + Math.abs(dz), 0.65);
  }
  // Spilled folders, loose forms, inspection slips and discarded drink cans.
  for (const [x, z] of [
    [-1.06, 6.15],
    [1.81, 8.71],
    [-4.16, 8.01],
    [8.16, 6.76],
    [-7.23, 1.59],
    [4.83, -3.98],
    [-2.34, -8.36],
    [8.33, -7.34],
    [-9.02, 10.04],
    [14.48, 1.05],
    [-18, 10.96],
    [20.72, 8.69],
    [-16, -7.73],
    [19.89, -8.61],
    [-16.8, 1.29],
    [1.07, -0.53],
  ]) {
    for (let i = 0; i < 7; i++) {
      const a = rand() * tau,
        px = x + (rand() - 0.5) * 1.54,
        pz = z + (rand() - 0.5) * 1.43,
        y = 0.011 + i * 0.0023;
      const sheet = (w, h, d, oy, oz, c) =>
        add(new T.BoxGeometry(w, h, d).translate(0, oy, oz).rotateY(a).translate(px, y, pz), 'iron', c);
      if (i === 0) sheet(0.328, 0.026, 0.416, 0.01, 0, 0x985835);
      else {
        sheet(0.221, 0.002, 0.304, 0, 0, i === 1 ? 0xb9bc91 : 0xd4cfb8);
        sheet(0.195, 0.001, 0.028, 0.0017, -0.119, i % 2 ? 0x557566 : 0x775046);
        for (let j = 0; j < 4; j++)
          sheet(0.15 + 0.041 * rand(), 0.001, 0.004, 0.0018, -0.067 + 0.019 * j, iron);
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = rand() * tau,
        px = x + rand() * 0.82,
        pz = z + rand() * 0.87;
      add(
        new T.CylinderGeometry(0.049, 0.047, 0.166, 10)
          .rotateX(pi / 2)
          .rotateY(a)
          .translate(px, 0.055, pz),
        'iron',
        i ? edge : 0x8e4333,
      );
      add(
        new T.CylinderGeometry(0.05, 0.05, 0.051, 10)
          .rotateX(pi / 2)
          .rotateY(a)
          .translate(px, 0.055, pz),
        'iron',
        i ? 0x454838 : 0xcdb993,
      );
    }
  }
  // Dropped louvres and coiled leads left underneath stripped service bays.
  for (const [x, z] of [
    [-7.17, 7.36],
    [8.18, 4.38],
    [4.05, 1.41],
    [-14.06, 3.44],
    [15.24, -5.62],
    [19.58, 12.27],
    [-20, 2.6],
  ]) {
    for (const s of [-1, 1])
      add(
        new T.BoxGeometry(0.074, 0.058, 1.11)
          .translate(s * 0.327, 0, 0)
          .rotateY(0.34)
          .translate(x, 0.042, z),
        'iron',
        iron,
      );
    for (let j = 0; j < 12; j++)
      add(
        new T.BoxGeometry(0.633, 0.025, 0.074)
          .rotateX(-0.49)
          .translate(0, 0, j * 0.087 - 0.48)
          .rotateY(0.34)
          .translate(x, 0.055, z),
        'iron',
        edge,
      );
    for (let i = 0; i < 2; i++)
      pipe(
        [
          [x - 0.91, 0.02, z - 0.81],
          [x - 0.52, 0.11, z + 0.16],
          [x + 0.18, 0.13, z + 0.21],
          [x + 0.58, 0.033, z + 0.55],
          [x + 0.92, 0.031, z + 0.18],
          [x + 0.42, 0.037, z - 0.65 - i * 0.18],
        ],
        0.018,
        i ? dark : ochre,
        true,
      );
  }
  for (const b of Object.values(batches)) {
    const geo = new T.BufferGeometry();
    for (const [name, data, n] of [
      ['position', b.p, 3],
      ['color', b.c, 3],
      ['normal', b.normals, 3],
      ['uv', b.u, 2],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(data, n));
    geo.setIndex(b.idx);
    const tex = textures[b.mat],
      floor = b.mat === 'floor',
      wall = b.mat === 'wall';
    const material = new T.MeshPhongMaterial({
      map: tex || null,
      vertexColors: true,
      specular: floor ? 0x373623 : wall ? 0x171813 : 0x181912,
      shininess: floor ? 36 : 17,
      bumpMap: floor || wall || b.mat === 'ceil' ? tex : null,
      bumpScale: floor ? 0.004 : wall ? 0.003 : 0.011,
    });
    const piece = new T.Mesh(geo, material);
    piece.receiveShadow = true;
    piece.castShadow = !floor && b.mat !== 'ceil';
    piece.matrixAutoUpdate = false;
    scene.add(piece);
  }
  const positions = new T.Float32BufferAttribute(casterPositions, 3);
  const opaque = new T.MeshBasicMaterial();
  for (const lamp of lamps) {
    const indices = [];
    for (const { box, start, end } of ranges) {
      if (box.distanceToPoint(lamp.origin) > lamp.range + 0.12) continue;
      for (let i = start; i < end; i++) indices.push(casterIndices[i]);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', positions);
    geometry.setIndex(indices);
    lamp.caster = new T.Mesh(geometry, opaque);
    lamp.caster.castShadow = true;
    lamp.caster.frustumCulled = false;
  }
  const exposure = exposureMeter(T, lamps, occluders);
  function spot(x, z, angle, act) {
    spots.push({ x, z, angle, act });
  }
  spot(4.97, 2.352, 0, 'lick');
  spot(-7.97, -13.352, pi, 'lick');
  spot(-4.94, -4.248, 0, 'lick');
  spot(11.352, 7.6, pi / 2, 'lick');
  spot(1.26, -8.692, pi, 'lick');
  spot(-11.352, 9.5, -pi / 2, 'lick');
  spot(1.31, 1.34, -1.2, 'twitch');
  spot(-6.45, -0.8, 1.3, 'cry');
  spot(-9.95, 4.54, 0, 'idle');
  spot(7.84, -3.92, 2.63, 'kneel');
  spot(-2.84, 7.61, -0.92, 'sit');
  spot(4.83, -12.74, -0.62, 'sit');
  spot(-10.8, 12.3, 2.31, 'sit');
  spot(4.46, -0.64, -0.83, 'sit');
  spot(-3.8, -6.4, -1.2, 'twitch');
  spot(9.51, 10.9, -1.34, 'cry');
  spot(-1, -12.3, 0, 'idle');
  for (const s of [-1, 1]) {
    spot(10.86 * s, -12.95, -s * 0.88, 'sit');
    spot(10.88 * s, 12.94, -s * 2.38, 'sit');
    spot(13.55 * s, -12.9, s * 0.83, 'sit');
    spot(13.55 * s, 12.87, s * 2.44, 'sit');
    spot(22.88 * s, -3.55, -s * 0.77, 'sit');
    spot(13.55 * s, 3.42, s * 2.43, 'sit');
    spot(17.3 * s, -6.2, -s * 1.44, 'cry');
    spot(15 * s, 7, -s * 0.43, 'idle');
    spot(20.62 * s, 1.9, 2.66, 'kneel');
    spot(18 * s, -13.352, pi, 'lick');
  }
  // Narrow places beside the jambs and the service columns.
  for (let side of [-1, 1]) {
    spots.push({ x: side * 13.42, z: 2.56, angle: side * 1.04, act: 'sit', choke: true });
    spots.push({ x: side * 7.97, z: -11.96, angle: side * 0.52, act: 'sit', choke: true });
  }
  // The jamb conceals the body. The neck leans sideways past its edge.
  const peeks = [];
  for (let s of [-1, 1])
    for (let z of [-9, 0, 9])
      for (let end of [-1, 1])
        for (let dir of [-1, 1])
          peeks.push({
            x: 12.2 * s + dir * 0.87,
            z: z + end * 1.71,
            angle: (-dir * pi) / 2,
            side: -end,
            act: 'peek',
          });
  for (let s of [-1, 1])
    for (let z of [2.3, 6.9]) peeks.push({ x: 2.91 * s, z, angle: z < 3 ? 0 : pi, lateral: -s, act: 'peek' });
  return {
    lift,
    doors,
    get opening() {
      return opening;
    },
    solids,
    occluders,
    covers,
    peeks,
    lamps,
    spots,
    panel,
    exposure,
  };
}
