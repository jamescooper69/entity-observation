// Physical camcorder and gloved right hand in their own near-field camera.
// The viewfinder is a second, independently aimed camera into the actual scene.
function buildCamcorder(T) {
  const handScene = new T.Scene(),
    eye = new T.PerspectiveCamera(54, 1, 0.012, 3);
  const sensor = new T.PerspectiveCamera(34, 1, 0.045, 48),
    feed = new T.WebGLRenderTarget(480, 480);
  const body = new T.Group(),
    rig = { raise: 0, flashTime: 0, sensor, body, feed };
  handScene.add(body);
  // Light from the active LCD falls on the glove and bezel only.
  const bounce = new T.PointLight(0xbbef91, 1.27, 0.55, 1.64);
  body.add(bounce);
  bounce.position.set(0.035, -0.053, 0.162);
  function painted(c, shine = 15) {
    return new T.MeshPhongMaterial({ color: c, shininess: shine, specular: 0x272f2a });
  }
  const rubber = painted(0x161b1a, 5),
    shell = painted(0x3b443e),
    black = painted(0x090e0c),
    trim = painted(0x798277, 37),
    glove = painted(0x252920, 6),
    seam = painted(0x242922),
    coat = painted(0x555448, 8);
  // A fine weave on the glove and sleeve keeps specular highlights broken up.
  const weave = document.createElement('canvas');
  weave.width = weave.height = 256;
  const w = weave.getContext('2d'),
    pixels = w.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const k = i / 4,
      x = k % 256,
      y = k >> 8;
    let gray =
      123 +
      Math.random() * 74 +
      Math.sin((x + y) * Math.PI * 0.5) * 24 +
      Math.sin((x - y) * Math.PI * 0.25) * 16;
    pixels.data.set([gray, gray, gray, 255], i);
  }
  w.putImageData(pixels, 0, 0);
  const cloth = new T.CanvasTexture(weave);
  cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
  glove.map = coat.map = seam.map = cloth;
  glove.bumpMap = coat.bumpMap = cloth;
  glove.bumpScale = coat.bumpScale = 0.0017;
  function mesh(g, m, x, y, z) {
    const b = new T.Mesh(g, m);
    b.position.set(x, y, z);
    body.add(b);
    return b;
  }
  function block(x, y, z, w, h, d, m) {
    return mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  function bevel(x, y, z, w, h, d, m, r = 0.013) {
    let s = new T.Shape(),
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
    return mesh(
      new T.ExtrudeGeometry(s, { depth: d, bevelSize: 0.0026, bevelThickness: 0.0026, bevelSegments: 2 }),
      m,
      x,
      y,
      z - d,
    );
  }
  function ball(x, y, z, w, h, d, m) {
    let b = mesh(new T.SphereGeometry(1, 18, 12), m, x, y, z);
    b.scale.set(w, h, d);
    return b;
  }
  function tube(pts, r, m) {
    return mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a))), 16, r, 10, false),
      m,
      0,
      0,
      0,
    );
  }
  function dial(x, y, z, r, d, m) {
    const b = mesh(new T.CylinderGeometry(r, r, d, 18), m, x, y, z);
    b.rotation.x = Math.PI / 2;
    return b;
  }
  bevel(0, 0, -0.036, 0.323, 0.325, 0.19, rubber);
  bevel(0, 0, -0.004, 0.348, 0.346, 0.073, shell, 0.023);
  bevel(0, 0, 0.005, 0.34, 0.338, 0.012, trim, 0.021);
  bevel(0, 0, 0.011, 0.335, 0.333, 0.009, rubber, 0.02);
  bevel(0, 0.004, 0.016, 0.307, 0.307, 0.009, black);
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      dial(i * 0.153, j * 0.152, 0.015, 0.0054, 0.005, black);
      dial(i * 0.153, j * 0.152, 0.018, 0.0038, 0.003, trim);
      block(i * 0.153, j * 0.152, 0.02, 0.006, 0.0016, 0.001, black).rotation.z = 0.65 * i;
    }
  for (let j = 0; j < 8; j++) {
    block(0.174, 0.08 - 0.011 * j, -0.039, 0.009, 0.005, 0.07, black);
    block(-0.174, -0.04 - 0.011 * j, -0.039, 0.009, 0.005, 0.07, black);
  }
  const led = new T.MeshBasicMaterial({ color: 0xff4128 });
  dial(0.113, -0.154, 0.016, 0.0042, 0.006, led);
  for (let x of [-0.063, -0.04, -0.017, 0.006, 0.029]) block(x, -0.155, 0.017, 0.014, 0.003, 0.004, shell);
  bevel(0.182, -0.014, -0.056, 0.035, 0.168, 0.135, black, 0.009);
  block(0.189, 0.042, -0.068, 0.023, 0.043, 0.03, painted(0x883a29));
  bevel(0.034, -0.23, -0.066, 0.13, 0.24, 0.12, rubber);
  // The palm and wrist follow the camera as a single grip, with curled finger joints.
  ball(0.105, -0.246, -0.084, 0.079, 0.104, 0.086, glove);
  const sleeve = tube(
    [
      [0.151, -0.324, -0.07],
      [0.215, -0.38, 0.004],
      [0.39, -0.51, 0.137],
      [0.59, -0.59, 0.24],
    ],
    0.099,
    coat,
  );
  for (let j = 0; j < 3; j++) {
    let b = ball(
      0.159 + j * 0.019,
      -0.341 - j * 0.017,
      -0.047 + j * 0.013,
      0.105,
      0.035,
      0.107,
      j === 0 ? seam : coat,
    );
    b.rotation.z = 0.81;
  }
  for (let j = 0; j < 4; j++) {
    let y = -0.195 - j * 0.039,
      x = 0.124 - j * 0.005;
    tube(
      [
        [x, y, -0.026],
        [0.063, y + 0.001, -0.006],
        [0.006, y + 0.003, -0.033],
        [-0.021, y + 0.003, -0.076],
      ],
      0.022,
      glove,
    );
    ball(0.008, y + 0.002, -0.036, 0.034, 0.022, 0.026, glove);
  }
  tube(
    [
      [0.149, -0.252, -0.018],
      [0.126, -0.218, 0.008],
      [0.071, -0.194, 0.015],
      [0.026, -0.19, 0.007],
    ],
    0.031,
    glove,
  );
  ball(0.03, -0.19, 0.006, 0.035, 0.032, 0.032, glove);
  for (let j = 0; j < 3; j++) {
    let k = 0.077 + j * 0.005;
    tube(
      [
        [k - 0.006, -0.178, 0.032],
        [k, -0.2, 0.044],
        [k - 0.005, -0.222, 0.034],
      ],
      0.0012,
      seam,
    );
  }
  for (let j = 1; j < 4; j++) {
    const y = -0.196 - j * 0.039;
    tube(
      [
        [0.001, y + 0.01, -0.011],
        [0.025, y + 0.013, 0.004],
        [0.066, y + 0.011, 0.014],
        [0.088, y + 0.008, 0.007],
      ],
      0.0015,
      seam,
    );
  }
  // The grip, screws and casing move together. Fold their local transforms
  // into the vertices once, and submit one draw per material. The LCD and
  // its light stay independent so the viewfinder still updates every frame.
  const batches = new Map();
  for (const part of body.children.slice()) {
    if (!part.isMesh) continue;
    let batch = batches.get(part.material);
    if (!batch) {
      batch = { position: [], normal: [], uv: [], indices: [] };
      batches.set(part.material, batch);
    }
    part.updateMatrix();
    const geom = part.geometry.applyMatrix4(part.matrix);
    const start = batch.position.length / 3;
    for (const attr of ['position', 'normal', 'uv'])
      for (const value of geom.attributes[attr].array) batch[attr].push(value);
    if (geom.index) for (const i of geom.index.array) batch.indices.push(start + i);
    else for (let i = 0; i < geom.attributes.position.count; i++) batch.indices.push(start + i);
    body.remove(part);
    geom.dispose();
  }
  for (const [material, batch] of batches) {
    const geom = new T.BufferGeometry();
    for (const name of ['position', 'normal', 'uv'])
      geom.setAttribute(name, new T.Float32BufferAttribute(batch[name], name === 'uv' ? 2 : 3));
    geom.setIndex(batch.indices);
    body.add(new T.Mesh(geom, material));
  }
  batches.clear();
  const overlay = document.createElement('canvas');
  overlay.width = overlay.height = 512;
  const g = overlay.getContext('2d'),
    tex = new T.CanvasTexture(overlay);
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  let last = '',
    lagX = 0,
    lagY = 0;
  const u = {
    frame: { value: feed.texture },
    marks: { value: tex },
    time: { value: 0 },
    showHUD: { value: 1 },
    burst: { value: 0 },
  };
  const video = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D frame,marks;uniform float time,showHUD,burst;
 void main(){
 vec2 q=v-.5;
 vec3 pixel=texture2D(frame,v).rgb;
 float y=dot(pixel,vec3(.235,.645,.12));
 float grain=fract(52.98*fract(dot(gl_FragCoord.xy+fract(time*8.73)*177.,vec2(.06711,.005837))));
 vec3 c=vec3(.75,1.,.57)*pow(y,.68)*1.39+vec3(.055,.102,.021);
 c*=1.-dot(q,q)*.58;
 c+=.024*sin(v.y*1180.)+.071*(grain-.5);
 c+=vec3(.65,.69,.53)*burst;
 vec4 txt=texture2D(marks,v);
 gl_FragColor=vec4(mix(c,txt.rgb,txt.a*showHUD),1.);
 }`,
  });
  mesh(new T.PlaneGeometry(0.293, 0.293), video, 0, 0.004, 0.02);
  const copyScene = new T.Scene(),
    copyCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  copyScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), video));
  function drawMarks() {
    const blink = clock % 1 < 0.61,
      found = mob.invisible && inShot(),
      c = found ? '#ffcd81' : locked ? '#bcff8b' : '#eef6d3';
    const line = mmss(footage) + ' / 02:00',
      charge = mmss(Math.ceil(battery)),
      code = [blink, c, line, charge, zoomed].join();
    if (code === last) return;
    last = code;
    g.clearRect(0, 0, 512, 512);
    g.shadowColor = '#001200';
    g.shadowBlur = 4;
    g.font = 'bold 21px Consolas';
    g.fillStyle = '#f3fee6';
    g.fillText('REC', 49, 42);
    g.fillText(line, 25, 484);
    g.fillText(charge, 366, 42);
    g.fillStyle = blink ? '#ff4c31' : '#77372c';
    g.beginPath();
    g.arc(32, 35, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e0ffcf';
    g.lineWidth = 3;
    g.strokeRect(441, 26, 39, 17);
    g.fillStyle = battery < 31 ? '#ff6540' : '#defac8';
    g.fillRect(444, 29, (33 * battery) / CAPACITY, 11);
    g.fillRect(482, 31, 3, 7);
    g.strokeStyle = c;
    g.lineWidth = 2.5;
    for (let x of [-1, 1])
      for (let y of [-1, 1]) {
        g.beginPath();
        g.moveTo(256 + 96 * x, 256 + 123 * y);
        g.lineTo(256 + 123 * x, 256 + 123 * y);
        g.lineTo(256 + 123 * x, 256 + 96 * y);
        g.stroke();
      }
    g.fillStyle = c;
    g.fillText(found ? '[F] FLASH' : zoomed ? '2.3x' : '1.3x', found ? 372 : 428, 484);
    tex.needsUpdate = true;
  }
  rig.drag = (x, y) => {
    lagX = clamp(lagX + x * 0.00012, -0.039, 0.039);
    lagY = clamp(lagY + y * 0.00012, -0.032, 0.032);
  };
  rig.update = (dt) => {
    const p = player;
    rig.raise = clamp(rig.raise + dt * (state === 'play' && recording ? 2.65 : -3.85), 0, 1);
    rig.flashTime = Math.max(0, rig.flashTime - dt);
    rig.burst = clamp((rig.flashTime - 1.34) / 0.26, 0, 1) ** 2;
    const down = 1 - rig.raise * rig.raise * (3 - 2 * rig.raise);
    lagX *= Math.exp(-dt * 7.4);
    lagY *= Math.exp(-dt * 7.4);
    let x = 0.005 * Math.sin(clock * 1.92) + p.bob * 0.009 * Math.cos(p.stride) - lagX;
    let y = 0.004 * Math.sin(clock * 2.3) + p.bob * 0.006 * Math.sin(p.stride * 2) + lagY;
    body.position.set(
      0.018 + x + 0.327 * down + p.lean * 0.011 - p.leanDelta * 0.0018,
      -0.005 + y - 0.626 * down,
      -0.57 + 0.105 * down,
    );
    body.rotation.set(
      -0.046 - y * 1.38 + 0.67 * down,
      -0.045 + x * 1.9 - 0.46 * down,
      -0.019 + x * 1.55 - 0.52 * down - p.lean * 0.05 + p.leanDelta * 0.012,
      'YXZ',
    );
    eye.aspect = cam.aspect;
    eye.updateProjectionMatrix();
    sensor.position.copy(cam.position);
    sensor.quaternion.copy(cam.quaternion);
    sensor.rotateX(y * 0.65);
    sensor.rotateY(-x * 0.63);
    sensor.fov = zoomed ? 20 : 34;
    sensor.updateProjectionMatrix();
    sensor.updateMatrixWorld();
    u.time.value = clock;
    u.burst.value = rig.burst;
  };
  rig.prepare = () => render.compile(handScene, eye);
  rig.draw = (now) => {
    if (!rig.raise || state !== 'play') return;
    model.visible = mob.breakup?.phase !== 'absent';
    lights.illuminate(sensor, 0.94 + rig.burst * 2);
    render.setRenderTarget(feed);
    render.render(scene, sensor);
    render.setRenderTarget(null);
    model.visible = !mob.invisible;
    lights.illuminate(sensor, 0);
    drawMarks();
    render.autoClear = false;
    render.clearDepth();
    render.render(handScene, eye);
    render.autoClear = true;
  };
  rig.save = (now) => {
    if (rec?.state !== 'recording' || now < copyTime || rig.raise < 0.87) return;
    // Draw a clean square feed before the main view overwrites the back buffer.
    u.showHUD.value = 0;
    render.render(copyScene, copyCam);
    u.showHUD.value = 1;
    copyCtx.drawImage(view, 0, 0, 480, 480);
    copyTime = now + 48;
  };
  return rig;
}
