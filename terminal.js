// The archive sits on the same desk that the player can crawl under later.
function makeTerminal(T) {
  const office = new T.Group(),
    eye = new T.PerspectiveCamera(43, 1, 0.01, 20);
  office.position.set(-3.52, 1.089, 0.5);
  office.rotation.y = pi / 2;
  quarters.scene.add(office);
  const archive = makeArchive(T),
    ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const materials = new Map();
  function plastic(color) {
    if (typeof color === 'object') return color;
    if (!materials.has(color))
      materials.set(color, new T.MeshPhongMaterial({ color, specular: 0x161613, shininess: 17 }));
    return materials.get(color);
  }
  function bright(c) {
    return new T.MeshBasicMaterial({ color: c, fog: false });
  }
  function mesh(g, mat, x, y, z) {
    const obj = new T.Mesh(g, plastic(mat));
    obj.position.set(x, y, z);
    office.add(obj);
    return obj;
  }
  function box(x, y, z, w, h, d, c) {
    return mesh(new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  function round(x, y, z, w, h, d, c, r = 0.004) {
    const shape = new T.Shape(),
      a = w / 2 - r,
      b = h / 2 - r;
    shape.moveTo(-a, -b);
    shape.lineTo(a, -b);
    shape.lineTo(a, b);
    shape.lineTo(-a, b);
    shape.closePath();
    return mesh(
      new T.ExtrudeGeometry(shape, { depth: d - r * 2, bevelThickness: r, bevelSize: r, bevelSegments: 3 }),
      c,
      x,
      y,
      z - d + r,
    );
  }
  function line(points, r, c) {
    return mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))), 28, r, 9, false),
      c,
      0,
      0,
      0,
    );
  }
  function painted(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }
  function sticker(x, y, z, w, h, text, back, fg) {
    const map = painted(512, 100, (g, a, b) => {
      g.fillStyle = back;
      g.fillRect(0, 0, a, b);
      g.fillStyle = fg;
      g.font = 'bold 69px Consolas';
      g.textAlign = 'center';
      g.fillText(text, 256, 74, 475);
    });
    return mesh(new T.PlaneGeometry(w, h), new T.MeshPhongMaterial({ map }), x, y, z);
  }
  const beige = 0xbcb399,
    edge = 0x726e5b,
    trim = 0x48473b,
    black = 0x141611,
    steel = 0x393833;
  const grain = painted(512, 512, (g, w, h) => {
    g.fillStyle = '#e3dece';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 62000; j++) {
      g.fillStyle = Math.random() > 0.25 ? '#20170027' : '#fff6bc3d';
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 2 + 1, 1);
    }
    for (let j = 0; j < 220; j++) {
      g.fillStyle = '#58381123';
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 19, 0.6);
    }
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(2.5, 2.5);
  const shell = new T.MeshPhongMaterial({
    map: grain,
    color: beige,
    bumpMap: grain,
    bumpScale: 0.00044,
    shininess: 12,
    specular: 0x11120f,
  });
  // CRT cabinet, rear bell, ventilation louvers, stepped inner bezel and swivel foot.
  round(0, 0.271, -0.079, 0.49, 0.41, 0.422, shell, 0.019);
  round(0, 0.278, -0.28, 0.397, 0.337, 0.31, edge, 0.023);
  round(0, 0.271, -0.048, 0.561, 0.46, 0.167, shell, 0.014);
  round(0, 0.271, -0.041, 0.557, 0.457, 0.018, trim, 0.006);
  round(0, 0.271, 0.008, 0.562, 0.461, 0.049, shell, 0.011);
  round(0, 0.295, 0.011, 0.501, 0.376, 0.022, edge, 0.009);
  round(0, 0.295, 0.014, 0.486, 0.361, 0.014, trim, 0.006);
  round(0, 0.295, 0.017, 0.471, 0.346, 0.01, black, 0.004);
  for (let i = -13; i <= 13; i++) box(i * 0.016, 0.4765, -0.265, 0.008, 0.002, 0.126, black);
  mesh(new T.CylinderGeometry(0.162, 0.181, 0.046, 36), trim, 0, 0.037, -0.15);
  round(0, 0.014, 0.019, 0.469, 0.026, 0.377, edge, 0.006);
  for (let i = 0; i < 19; i++) box(-0.103 + i * 0.009, 0.079, 0.009, 0.0038, 0.027, 0.002, trim);
  sticker(-0.184, 0.079, 0.0092, 0.119, 0.024, 'T.A.H  /  M14', '#252721', '#d4d1b4');
  sticker(0.123, 0.487, 0.0095, 0.113, 0.017, 'INV   03-7128', '#b8a77b', '#3e3120').rotation.z = -0.036;
  for (let i = 0; i < 3; i++) {
    const x = 0.111 + 0.026 * i;
    round(x, 0.079, 0.011, 0.021, 0.014, 0.009, trim, 0.002);
    box(x, 0.078, 0.014, 0.016, 0.01, 0.005, edge);
  }
  round(0.222, 0.078, 0.015, 0.043, 0.028, 0.025, trim, 0.004);
  round(0.222, 0.078, 0.019, 0.034, 0.021, 0.012, shell, 0.003);
  box(0.184, 0.077, 0.011, 0.009, 0.005, 0.006, bright(0x9fff95));
  const face = new T.PlaneGeometry(0.461, 0.335, 50, 40),
    pos = face.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / 0.2305,
      v = pos.getY(i) / 0.1675;
    pos.setXYZ(
      i,
      pos.getX(i) * (1 - 0.012 * v * v),
      pos.getY(i) * (1 - 0.016 * u * u),
      0.013 * (2 - u * u - v * v),
    );
  }
  face.computeVertexNormals();
  const screenMat = new T.ShaderMaterial({
    uniforms: { screenMap: { value: archive.map }, time: { value: 0 }, off: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D screenMap;uniform float time,off;
    void main(){
      vec2 p=v*2.-1.;
      float falloff=1.-.162*dot(p,p);
      vec3 c=texture2D(screenMap,v).rgb;
      float band=exp(-80.*pow(abs(fract(v.y-time*.108)-.5),2.));
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*24.),vec2(.06711,.00584))));
      c+=vec3(.01,.038,.025)*(band+noise);
      c*=falloff*(.955+.045*sin(v.y*1181.2));
      c+=vec3(.088,.1,.086)*pow(max(0.,dot(normalize(vec3(p,1.)),normalize(vec3(-1.,1.2,1.)))),28.);
      c*=1.-smoothstep(1.-off,1.024-off,abs(p.y));
      c+=vec3(.25,.76,.4)*smoothstep(.7,.98,off)*exp(-abs(p.y)*92.)*(1.-smoothstep(.97,1.,off));
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const glass = mesh(face, screenMat, 0, 0.295, 0.018);

  // Desk and the keyboard just below the player's line of sight.
  round(-0.03, 0.019, 0.413, 0.512, 0.037, 0.19, shell, 0.007);
  box(-0.03, 0.038, 0.318, 0.494, 0.003, 0.168, trim);
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < 19; i++) {
      if (row === 5 && i > 2 && i < 10) continue;
      const x = -0.26 + i * 0.0255,
        z = 0.249 + row * 0.026;
      const space = row === 5 && i === 2;
      const key = box(
        x + (space ? 0.089 : 0),
        0.048,
        z,
        space ? 0.201 : 0.022,
        0.018,
        0.022,
        row === 0 || i > 13 || i === 0 ? edge : beige,
      );
      if (i === 0 && row === 0) key.material = plastic(0x9e472b);
      box(x, 0.0575, z - 0.004, 0.006, 0.0004, 0.002, trim);
    }
  }
  line(
    [
      [0.167, 0.015, 0.22],
      [0.28, 0.014, 0.18],
      [0.334, 0.014, -0.02],
      [0.51, 0.086, -0.4],
    ],
    0.005,
    black,
  );
  box(0.38, 0.002, 0.31, 0.252, 0.005, 0.273, 0x1e2721);
  round(0.37, 0.029, 0.37, 0.084, 0.042, 0.131, shell, 0.014);
  box(0.37, 0.05, 0.275, 0.002, 0.003, 0.048, trim);
  line(
    [
      [0.37, 0.031, 0.24],
      [0.445, 0.01, 0.08],
      [0.33, 0.014, -0.071],
      [0.47, 0.027, -0.33],
    ],
    0.003,
    black,
  );

  // Disk drives and folders, a shaded desk light, and rows of old steel drawers.
  round(0.466, 0.262, -0.063, 0.224, 0.518, 0.497, shell, 0.009);
  round(0.466, 0.264, -0.046, 0.212, 0.5, 0.039, edge, 0.006);
  for (let i = 0; i < 3; i++) {
    const y = 0.445 - i * 0.058;
    round(0.466, y, -0.041, 0.192, 0.051, 0.02, beige, 0.003);
    if (i === 2) continue;
    box(0.466, y, -0.036, 0.147, 0.009, 0.011, black);
    box(0.531, y - 0.015, -0.03, 0.023, 0.009, 0.014, trim);
    box(0.4, y - 0.015, -0.035, 0.009, 0.003, 0.004, i ? trim : bright(0xffb758));
  }
  for (let j = 0; j < 14; j++) box(0.465, 0.04 + j * 0.009, -0.044, 0.143, 0.004, 0.005, trim);
  round(0.466, 0.237, -0.037, 0.061, 0.041, 0.018, trim, 0.005);
  sticker(0.466, 0.305, -0.039, 0.09, 0.017, 'T.A.H. 486', '#202320', '#dddeb9');
  for (let i = 0; i < 9; i++) {
    const x = -0.503 + Math.sin(i * 2.73) * 0.016;
    const sheet = box(x, 0.01 + i * 0.018, 0.062, 0.302, 0.017, 0.224, i % 3 === 0 ? 0x765638 : 0xa1997d);
    sheet.rotation.y = i * 0.047 - 0.18;
  }
  box(-0.505, 0.17, 0.08, 0.275, 0.006, 0.188, 0x876134).rotation.y = 0.18;
  const note = sticker(-0.496, 0.174, 0.055, 0.133, 0.025, 'RESTRICTED', '#c1a075', '#9d2e12');
  note.rotation.set(-pi / 2, 0, 0.21);
  for (let i = 0; i < 4; i++)
    line(
      [
        [-0.21, 0.07, -0.28],
        [-0.36, 0.053, -0.3 + i * 0.028],
        [-0.45, 0.011, -0.125],
        [-0.68, 0.005, -0.55 + i * 0.18],
      ],
      0.006,
      black,
    );
  mesh(new T.CylinderGeometry(0.124, 0.136, 0.034, 32), steel, -0.773, 0.017, -0.115);
  line(
    [
      [-0.773, 0.03, -0.115],
      [-0.84, 0.36, -0.13],
      [-0.78, 0.66, -0.11],
      [-0.615, 0.661, -0.094],
    ],
    0.014,
    steel,
  );
  const shade = mesh(
    new T.CylinderGeometry(0.058, 0.14, 0.144, 40, 1, true),
    0x384639,
    -0.611,
    0.586,
    -0.079,
  );
  shade.material.side = T.DoubleSide;
  shade.rotation.z = 0.27;
  mesh(new T.SphereGeometry(0.046, 20, 12), bright(0xffd48b), -0.593, 0.518, -0.079);
  const lamp = new T.SpotLight(0xffbc77, 1.57, 1.45, 0.984, 0.5, 1.53);
  lamp.position.set(-0.583, 0.49, -0.077);
  lamp.target.position.set(-0.432, 0, 0.085);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.camera.near = 0.018;
  lamp.shadow.bias = -0.0003;
  lamp.shadow.autoUpdate = false;
  lamp.shadow.needsUpdate = true;
  office.add(lamp, lamp.target);
  // Warm spill from the bare bulb catches the drawer pulls and the CRT rim.
  const spill = new T.PointLight(0xffc788, 0.63, 2.25, 1.7);
  spill.position.set(-0.56, 0.493, 0.115);
  office.add(spill);
  const glow = new T.PointLight(0x8dffbc, 0.73, 1.21, 2);
  glow.position.set(0, 0.295, 0.228);
  office.add(glow);
  for (const obj of office.children)
    if (obj.isMesh && obj.material.isMeshPhongMaterial) {
      obj.receiveShadow = true;
      obj.castShadow = true;
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }

  let moved = 0,
    looked = false;
  function begin() {
    page = hover = age = lastClick = finalTime = pitch = yaw = moved = 0;
    looked = false;
    pointer.set(0, 0);
    archive.paint(0, 0);
    quarters.screen();
    quarters.monitor.intensity = 0;
    quarters.camera.visible = true;
    quarters.plate.visible = false;
    quarters.shutter.position.y = 0;
    quarters.lift(0);
    $('#lesson').hidden = false;
    $('#ping').hidden = true;
    const guide = $('#guide');
    guide.hidden = false;
    guide.className = 'mouseHint';
    guide.style.opacity = 0;
    label('#tip', 'Move your mouse to the edge to look around.');
    $('#buttons').innerHTML = '<div class="mouseIcon"></div>';
    $('#lids').style.display = 'block';
  }
  let page = 0,
    hover = 0,
    age = 0,
    lastClick = -1,
    finalTime = 0;
  function aim(e) {
    if (age > 0.35 && !looked && page === 0) {
      moved += Math.hypot(e.movementX || 0, e.movementY || 0);
      if (moved > 31 && (Math.abs(e.clientX / innerWidth - .5) > .364 || Math.abs(e.clientY / innerHeight - .5) > .418)) looked = age;
    }
    const rect = view.getBoundingClientRect();
    pointer.set(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    );
  }
  function button() {
    ray.setFromCamera(pointer, eye);
    return archive.hit(page, ray.intersectObject(glass)[0]?.uv);
  }
  function click(e) {
    if (!looked || page >= logs.length || age < 0.5 || age - lastClick < 0.34) return;
    aim(e);
    const change = button();
    if (!change) return;
    lastClick = age;
    play('switch', 0.155, false, change > 0 ? 1.27 : 0.99);
    page += change;
    hover = 0;
    archive.paint(page, 0);
    if (page === logs.length) {
      view.style.cursor = '';
      requestLock();
    }
  }
  let pitch = 0,
    yaw = 0;
  function draw(dt) {
    age += dt;
    const ending = page === logs.length;
    if (ending) finalTime += dt;
    if (age >= 0.26 && age - dt < 0.26) play('switch', 0.16, false, 0.82);
    const focus = ease(age, 0.68, 2.36);
    const steer = (v, min) => Math.sign(v) * ease(Math.abs(v), min, 1);
    const side = ending ? 0 : steer(pointer.x, Math.max(0.605, Math.min(0.89, 0.93 / eye.aspect))),
      vert = ending ? 0 : steer(pointer.y, 0.755);
    yaw += (-side * 1.28 - yaw) * (1 - Math.exp(-dt * 6));
    pitch += (vert * 0.83 - pitch) * (1 - Math.exp(-dt * 6));
    const stand = ease(finalTime, 1.06, 2.62);
    const depth = 1.013 - 0.29 * focus + 0.436 * stand;
    eye.position.set(
      0.036 * (1 - focus) + 0.035 * Math.sin(-yaw),
      0.402 + 0.002 * Math.sin(age * 1.4),
      depth,
    );
    eye.aspect = innerWidth / innerHeight;
    eye.fov = Math.max(38.4, (2 * Math.atan(0.283 / (eye.aspect * 0.645)) * 180) / pi) + (1 - focus) * 9;
    eye.fov += (71 - eye.fov) * stand;
    eye.updateProjectionMatrix();
    eye.lookAt(0, 0.27 + 0.019 * focus, 0.012);
    eye.rotateY(yaw);
    eye.rotateX(pitch);
    eye.position.y += 0.119 * stand + 0.032 * Math.sin(stand * pi);
    eye.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(-0.106, 0, 0)), stand);
    eye.position.applyQuaternion(office.quaternion).add(office.position);
    eye.quaternion.premultiply(office.quaternion);
    eye.rotateY(-1.89 * ease(finalTime, 1.68, 2.92));
    eye.updateMatrixWorld();
    const active = ending ? 0 : button();
    if (hover !== active) {
      hover = active;
      archive.paint(page, hover);
    }
    view.style.cursor = ending ? 'none' : hover ? 'pointer' : 'default';
    screenMat.uniforms.time.value = age;
    const off = ease(finalTime, 0.86, 1.26);
    screenMat.uniforms.off.value = off;
    glow.intensity = 1.02 * (1 - off) * (1 + 0.013 * Math.sin(age * 52));
    $('#fade').style.opacity = 1 - ease(age, 0, 0.36);
    const open = ease(age, 0, 0.54);
    const lids = $('#lids');
    lids.style.clipPath =
      'polygon(0 0,100% 0,100% ' +
      (50 - 50 * open) +
      '%,0 ' +
      (50 - 50 * open) +
      '%,0 ' +
      (50 + 50 * open) +
      '%,100% ' +
      (50 + 50 * open) +
      '%,100% 100%,0 100%)';
    lids.style.display = open === 1 ? 'none' : 'block';
    const guide = $('#guide');
    if (looked) {
      const t = age - looked;
      if (t > 0.26 && t < 1.27) {
        label('#tip', 'Well done.');
        $('#buttons').replaceChildren();
      }
      if (t >= 1.27) label('#tip', 'Move back to the middle. Read each record and click NEXT.');
      guide.style.opacity = page ? 0 : t < 0.26 ? 0 : t < 1 ? 1 : t < 1.27 ? 0 : 1;
    } else guide.style.opacity = age > 0.4 ? 1 : 0;
    if (finalTime >= 1.1 && finalTime - dt < 1.1) play('shoe1', 0.17, false, 0.79);
    quarters.update(dt);
    render.setRenderTarget(null);
    render.render(quarters.scene, eye);
    if (finalTime >= 2.92) {
      view.style.cursor = '';
      document.body.className = 'game';
      return true;
    }
    return false;
  }
  return { begin, aim, click, draw, finished: () => page === logs.length };
}
