'use strict';
const $ = (s) => document.querySelector(s),
  T = THREE,
  pi = Math.PI,
  tau = pi * 2,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z),
  diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(71, 1, 0.045, 45),
  render = new T.WebGLRenderer({
    canvas: $('#view'),
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
scene.background = new T.Color(0x000000);
scene.fog = new T.FogExp2(0x000000, 0.052);
const room = facility(scene),
  lights = installLights(T, scene, render, room);
const rig = buildCamcorder(T);
const skinGuard = makeSkinGuard(T, room);
const target = new T.WebGLRenderTarget(1, 1),
  post = new T.Scene(),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
const uniforms = {
  frame: { value: target.texture },
  ratio: { value: new T.Vector2() },
  raised: { value: 0 },
  texel: { value: new T.Vector2() },
  clock: { value: 0 },
  flash: { value: 0 },
  danger: { value: 0 },
};
post.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
 uniform sampler2D frame;
 uniform vec2 ratio,texel; uniform float raised;
 uniform float clock,flash,danger;
 varying vec2 v;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
 vec2 p=v-.5, d=p*ratio;
 float radius=dot(p,p);
 vec2 q=p*(.964+.117*radius);
 vec2 at=.5+q;
 float n=hash(gl_FragCoord.xy+fract(clock*13.416)*491.);
 float shift=.001+.011*radius+danger*.011;
 vec3 a=texture2D(frame,at).rgb;
 a.r=texture2D(frame,at+q*shift).r;
 a.b=texture2D(frame,at-q*shift).b;
 // Focus moves to the glass of the viewfinder as the hand comes up.
 vec3 halo=vec3(0.);
 for(int i=0;i<6;i++){
 float phase=float(i)*1.0472;
 vec2 offset=vec2(cos(phase),sin(phase))*texel;
 halo+=texture2D(frame,at+offset*(3.+raised)).rgb;
 }
 halo/=6.;
 a=mix(a,halo,.09+raised*.72)+max(halo-.27,0.)*.23;
 float l=dot(a,vec3(.24,.65,.11));
 vec3 rgb=mix(a,vec3(l),.11);
 rgb=pow(max(vec3(0.),rgb),vec3(.81))*.88;
 // A raised sensor black point and edge falloff, applied after scene lighting.
 rgb+=vec3(.071,.068,.078);
 rgb*=1.-.57*smoothstep(.09,.57,radius);
 rgb+=(n-.5)*(.019+.064*danger)+flash*.55;
 float visor=abs(p.y)+p.x*p.x*.064;
 rgb*=1.-.66*smoothstep(.497,.505,visor);
 rgb+=vec3(.14,.165,.13)*smoothstep(.491,.502,visor)*(1.-smoothstep(.502,.508,visor));
 gl_FragColor=vec4(rgb,1.);
 }`,
    }),
  ),
);
function resize() {
  const w = innerWidth,
    h = innerHeight,
    s = Math.min(1, 1376 / w, 810 / h);
  render.setSize(Math.round(w * s), Math.round(h * s), false);
  target.setSize(render.domElement.width, render.domElement.height);
  uniforms.texel.value.set(1 / target.width, 1 / target.height);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  uniforms.ratio.value.set(w / Math.min(w, h), h / Math.min(w, h));
}
resize();
addEventListener('resize', resize);
// Segment against each rectangular solid, including the ray height at the crossing.
function clear(a, b, r = 0, y1 = 0, y2 = 0) {
  let dx = b.x - a.x,
    dz = b.z - a.z;
  for (let o of room.solids) {
    let lo = 0,
      hi = 1;
    if (Math.abs(dx) < 1e-7) {
      if (a.x < o.x0 - r || a.x > o.x1 + r) continue;
    } else {
      let p = (o.x0 - r - a.x) / dx,
        q = (o.x1 + r - a.x) / dx;
      lo = Math.max(lo, Math.min(p, q));
      hi = Math.min(hi, Math.max(p, q));
      if (hi < lo) continue;
    }
    if (Math.abs(dz) < 1e-7) {
      if (a.z < o.z0 - r || a.z > o.z1 + r) continue;
    } else {
      let p = (o.z0 - r - a.z) / dz,
        q = (o.z1 + r - a.z) / dz;
      lo = Math.max(lo, Math.min(p, q));
      hi = Math.min(hi, Math.max(p, q));
    }
    // Navigation at ground height still treats a roof as solid. Low sight and
    // reach tests can pass under it if the whole probe clears the underside.
    if (
      o.bottom &&
      (r === 0 || Math.min(y1, y2) > 0) &&
      Math.max(y1 + (y2 - y1) * lo, y1 + (y2 - y1) * hi) + r < o.bottom
    )
      continue;
    if (hi >= lo && Math.min(y1 + (y2 - y1) * lo, y1 + (y2 - y1) * hi) < o.h) return false;
  }
  return true;
}
function move(p, dx, dz, r) {
  for (let [axis, delta] of [
    ['x', dx],
    ['z', dz],
  ]) {
    let a = axis === 'x' ? 'z' : 'x';
    p[axis] += delta;
    for (let o of room.solids) {
      if (o.bottom && p === player && p.crouch) continue;
      if (p[a] <= o[a + '0'] - r || p[a] >= o[a + '1'] + r) continue;
      let l = o[axis + '0'] - r,
        h = o[axis + '1'] + r;
      if (p[axis] > l && p[axis] < h) p[axis] = delta > 0 ? l : h;
    }
  }
}
const nodes = [];
for (let o of room.solids)
  for (let x of [o.x0 - 0.45, o.x1 + 0.45])
    for (let z of [o.z0 - 0.45, o.z1 + 0.45]) {
      let pt = { x, z, links: [] };
      if (Math.abs(x) > 23.6 || Math.abs(z) > 13.6 || !clear(pt, pt, 0.394)) continue;
      for (let b of nodes)
        if (clear(pt, b, 0.383)) {
          pt.links.push(b);
          b.links.push(pt);
        }
      nodes.push(pt);
    }
function route(start, end) {
  if (clear(start, end, 0.364)) return [end];
  let open = new Set(nodes);
  for (let n of nodes) {
    n.cost = clear(start, n, 0.364) ? dist(start, n) : Infinity;
    n.prev = null;
  }
  let best = null,
    value = Infinity;
  while (open.size) {
    let n = null,
      cost = Infinity;
    for (let b of open)
      if (b.cost < cost) {
        n = b;
        cost = b.cost;
      }
    if (!n || cost >= value) break;
    open.delete(n);
    let v = cost + dist(n, end);
    if (v < value && clear(n, end, 0.364)) {
      best = n;
      value = v;
    }
    for (let b of n.links) {
      let next = cost + dist(n, b);
      if (next < b.cost) {
        b.cost = next;
        b.prev = n;
      }
    }
  }
  let path = [end];
  while (best) {
    path.unshift(best);
    best = best.prev;
  }
  return path;
}
// Recorded sounds only. Web Audio just handles playback, attenuation and stereo position.
const unbase = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0)).buffer;
let audio, master, streamOut, chamber, direct;
function reflections() {
  // Short early reflections and a diffuse decay, driven only by the recorded voices.
  const impulse = audio.createBuffer(2, Math.ceil(1.84 * audio.sampleRate), audio.sampleRate);
  for (let i = 0; i < 2; i++) {
    const channel = impulse.getChannelData(i);
    for (let n = 0; n < channel.length; n++) {
      const sec = n / audio.sampleRate;
      channel[n] = sec < 0.036 ? 0 : (Math.random() * 2 - 1) * Math.exp(-sec * 3.35) * 0.28;
    }
    for (let t of [0.042, 0.092, 0.157, 0.214]) channel[Math.floor((t + 0.009 * i) * audio.sampleRate)] = 1.7;
  }
  chamber = audio.createConvolver();
  chamber.buffer = impulse;
  const low = audio.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 4100;
  const wet = audio.createGain();
  wet.gain.value = 0.69;
  chamber.connect(low).connect(wet).connect(direct);
  const delay = audio.createDelay(),
    echo = audio.createGain();
  delay.delayTime.value = 0.143;
  echo.gain.value = 0.23;
  delay.connect(echo).connect(direct);
  echo.connect(delay);
  return delay;
}
let early;
const sounds = {},
  voices = new Set();
function audioStart() {
  if (audio) {
    audio.resume();
    return;
  }
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = 0.83;
  direct = audio.createDynamicsCompressor();
  direct.threshold.value = -10;
  direct.ratio.value = 5;
  direct.knee.value = 9;
  direct.connect(master);
  early = reflections();
  master.connect(audio.destination);
  for (const [id, str] of Object.entries(MEDIA.audio))
    audio.decodeAudioData(unbase(str)).then((buf) => (sounds[id] = buf));
}
function play(id, volume = 1, spatial = false, rate = 1) {
  const mixed = ['strings', 'rumble', 'air'].includes(id);
  if (!sounds[id] || ((spatial || mixed) && !soundAllowed(id))) return;
  let src = audio.createBufferSource(),
    gain = audio.createGain(),
    pan = audio.createStereoPanner();
  src.buffer = sounds[id];
  src.playbackRate.value = rate;
  src.connect(gain).connect(pan).connect(direct);
  if (spatial) {
    pan.connect(chamber);
    pan.connect(early);
  }
  let v = { id, src, gain, pan, volume, spatial, mixed };
  // Keep the recorded shriek at the old position after relocation.
  if (id === 25) v.origin = { x: mob.x, z: mob.z };
  voices.add(v);
  level(v);
  src.onended = () => {
    voices.delete(v);
    src.disconnect();
    gain.disconnect();
    pan.disconnect();
  };
  src.start();
}
function level(v) {
  if (v.stopped) return;
  let k = 1,
    pan = 0;
  if (v.spatial && !(state === 'outro' && ending === 'escaped')) {
    const source = v.origin || mob;
    let d = dist(player, source);
    k =
      Math.min(1, 7.2 / (3.5 + d * 0.81)) *
      (clear(player, source, 0, 1.45, 1.5) ? 1 : source.invisible ? 0.79 : 0.58) *
      1.19;
    pan = Math.sin(player.yaw - angle(player, source)) * 0.91;
  }
  v.gain.gain.value = v.volume * k;
  v.pan.pan.value = pan;
}
let rec,
  copyCanvas,
  copyCtx,
  videoURL,
  copyTime = 0;
function initVideo() {
  $('#save').hidden = true;
  if (videoURL) URL.revokeObjectURL(videoURL);
  if (!$('#capture').checked) return;
  try {
    copyCanvas = document.createElement('canvas');
    copyCanvas.width = copyCanvas.height = 480;
    copyCtx = copyCanvas.getContext('2d', { alpha: false });
    let stream = copyCanvas.captureStream(20);
    streamOut = audio.createMediaStreamDestination();
    master.connect(streamOut);
    stream.addTrack(streamOut.stream.getAudioTracks()[0]);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm';
    let chunks = [],
      session = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1250000 });
    rec = session;
    session.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    session.onstop = () => {
      for (let t of stream.getTracks()) t.stop();
      if (chunks.length && (state === 'outro' || state === 'end')) {
        videoURL = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
        $('#save').hidden = false;
      }
    };
  } catch (e) {
    console.warn(e);
    message('Video copy unavailable on this browser', 5);
  }
}
function syncVideo() {
  if (!rec) return;
  if (recording && state === 'play') {
    if (rec.state === 'inactive') rec.start(1000);
    else if (rec.state === 'paused') rec.resume();
  } else if (rec.state === 'recording') rec.pause();
}
function endVideo() {
  if (!rec) return;
  if (rec.state !== 'inactive') rec.stop();
  else for (let t of rec.stream.getTracks()) t.stop();
  master.disconnect(streamOut);
  rec = null;
}
$('#save').onclick = () => {
  let a = document.createElement('a');
  a.href = videoURL;
  a.download = 'Observation.webm';
  a.click();
};
$('#copy').hidden = !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream;
const player = {},
  mob = {},
  keys = new Set(),
  actions = {},
  bones = {};
let model,
  mixer,
  active,
  state = 'title',
  recording = false,
  zoomed = false,
  locked = false,
  elapsed = 0,
  clock = 0,
  footage = 0,
  battery = 270,
  grace = 0,
  notice = 0,
  atDoor = false,
  ending = '',
  endTime = 0,
  tension = 0;
const GOAL = 120,
  CAPACITY = 270;
function animate(name, speed = 1, start = 0, fade) {
  let next = actions[name];
  if (active === next) {
    next.timeScale = speed;
    return;
  }
  if (active) active.fadeOut(fade ?? (name === 'Chase' ? 0.14 : 0.42));
  active = next;
  next.reset();
  next.time = start;
  next.timeScale = speed;
  next.fadeIn(fade ?? (name === 'Chase' ? 0.12 : 0.43)).play();
}
function reset() {
  // Fade a still-playing coda promptly on replay.
  for (const v of voices)
    if (v.id === 'piano' && !v.stopped) {
      v.stopped = true;
      v.gain.gain.setTargetAtTime(0, audio.currentTime, 0.16);
      v.src.stop(audio.currentTime + 0.82);
    }
  returnFade = 0;
  $('#keys').hidden = false;
  $('#credit').hidden = true;
  Object.assign(player, {
    x: 0,
    z: 10.7,
    yaw: pi,
    lean: 0,
    leanDelta: 0,
    pitch: 0,
    height: 1.61,
    bob: 0,
    roll: 0,
    stride: 0,
    foot: 0,
    breath: 0,
    hiding: null,
    crouch: false,
    sprint: false,
  });
  Object.assign(mob, {
    mode: 'act',
    act: 'twitch',
    time: 0,

    step: 0,
    call: 1.75,

    path: [],
    spot: null,
    prev: [],
    suspicion: 0,
    lost: 0,
    thinking: 0,
  });
  footage = elapsed = notice = tension = 0;
  battery = CAPACITY;
  grace = 8;
  recording = zoomed = locked = false;
  initStalker();
  rig.raise = rig.flashTime = rig.burst = 0;
  poseCache.clear();
  atDoor = false;
  room.lift(0);
  room.panel.material.color.setHex(0xff6131);
  keys.clear();
  amb = music = cycle = 0;
  mixer.stopAllAction();
  active = null;
  animate('Idle Disturbing');
  mixer.update(0.45);
  $('#fade').style.opacity = 0;
  $('#hint').textContent = '';
  $('#prompt').textContent = '';
  document.body.className = '';
}
function message(t, d = 3) {
  $('#hint').textContent = t;
  notice = d;
}
function setRec(on) {
  if (on && footage >= GOAL) return;
  if (on === recording) return;
  recording = on;
  zoomed = false;
  locked = false;
  document.body.classList.toggle('cam', on);
  play('switch', 0.44, false, on ? 1 : 0.76);
  syncVideo();
}
// Sweep from the body's centre to a padded lens position. Clamp again
// during rotation so a held lean cannot be turned through a thin wall.
const leanProbe = new THREE.Vector3();
function peekPlayer(dt, axis) {
  const p = player;
  const old = p.lean;
  const wanted = old + (axis - old) * (1 - Math.exp(-11 * dt));
  const dx = -Math.cos(p.yaw) * 0.49 * wanted,
    dz = Math.sin(p.yaw) * 0.49 * wanted;
  const open = (f) => {
    leanProbe.set(p.x + dx * f, p.height, p.z + dz * f);
    return clear(p, leanProbe, 0.127, p.height, p.height - 0.055 * Math.abs(wanted * f));
  };
  let fraction = 1;
  if (Math.abs(wanted) > 0.001 && !open(1)) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) * 0.5;
      if (open(mid)) lo = mid;
      else hi = mid;
    }
    fraction = lo;
  }
  p.lean = Math.abs(wanted) < 0.001 ? 0 : wanted * fraction;
  p.leanDelta = clamp((p.lean - old) / Math.max(dt, 0.001), -6, 6);
}
function movePlayer(dt) {
  const p = player,
    held = (k) => Number(keys.has(k));
  let f = held('KeyW') - held('KeyS'),
    r = held('KeyD') - held('KeyA'),
    norm = Math.hypot(f, r) || 1;
  p.sprint = !p.crouch && !p.hiding && (held('ShiftLeft') || held('ShiftRight')) && (f || r);
  let speed = p.crouch ? 1.45 : p.sprint ? 4.62 : 2.48;
  let x = p.x,
    z = p.z;
  move(
    p,
    ((f * Math.sin(p.yaw) - r * Math.cos(p.yaw)) * speed * dt) / norm,
    ((f * Math.cos(p.yaw) + r * Math.sin(p.yaw)) * speed * dt) / norm,
    0.28,
  );
  p.hiding = p.crouch
    ? room.covers.find((h) => Math.abs(p.x - h.x) < h.w / 2 && Math.abs(p.z - h.z) < h.d / 2 - 0.03)
    : null;
  if (
    !p.safe &&
    !mob.invisible &&
    !mob.breakup &&
    !p.hiding &&
    dist(p, mob) < 0.66 &&
    clear(p, mob, 0, p.height, 1.2)
  ) {
    const a = angle(mob, p),
      d = 0.66 - dist(p, mob);
    move(p, Math.sin(a) * d, Math.cos(a) * d, 0.28);
  }
  let walk = Math.hypot(p.x - x, p.z - z);
  p.height += ((p.crouch ? 0.68 : 1.61) - p.height) * Math.min(1, dt * 10);
  p.bob += ((walk > 0.0001 ? (p.sprint ? 1.42 : p.crouch ? 0.5 : 1) : 0) - p.bob) * Math.min(1, dt * 10);
  p.roll += (-r * (p.sprint ? 0.032 : 0.017) - p.roll) * Math.min(1, dt * 7);
  p.stride += (walk * pi) / (p.sprint ? 1.37 : p.crouch ? 0.85 : 1.13);
  if ((p.foot -= walk) <= 0 && walk > 0.001) {
    play('shoe' + Math.floor(rand(0, 6)), p.crouch ? 0.085 : p.sprint ? 0.32 : 0.21, false, rand(0.9, 1.1));
    p.foot = p.sprint ? 1.37 : p.crouch ? 0.85 : 1.13;
  }
  p.breath -= dt;
  if (p.sprint && p.breath <= 0) {
    play('breath', 0.31);
    p.breath = 5.3;
  }
  atDoor = p.z > 11.77 && Math.abs(p.x) < 2.15 && Math.cos(p.yaw) > 0.36;
  peekPlayer(dt, held('KeyE') - held('KeyQ'));
  const sway = 0.49 * p.lean;
  const bob = Math.sin(p.stride),
    nod = -Math.cos(2 * p.stride),
    k = p.bob * (recording ? 0.57 : 1);
  cam.position.set(
    p.x - Math.cos(p.yaw) * (bob * k * 0.034 + sway),
    p.height - 0.055 * Math.abs(p.lean) + 0.032 * nod * k + 0.008 * Math.sin(clock * 2.26),
    p.z + Math.sin(p.yaw) * (bob * k * 0.034 + sway),
  );
  cam.rotation.set(
    p.pitch + 0.006 * nod * k + 0.002 * Math.sin(clock * 1.86),
    p.yaw + pi + 0.006 * bob * k,
    p.roll + 0.012 * bob * k - p.lean * 0.159,
    'YXZ',
  );
  cam.fov += ((p.sprint ? 77 : 71) - cam.fov) * Math.min(1, 7 * dt);
  cam.updateProjectionMatrix();
}
function interact() {
  if (atDoor && footage >= GOAL) finish('escaped');
  else if (atDoor) play('clank', 0.25);
}
function crouch() {
  if (
    player.crouch &&
    room.covers.some(
      (h) => Math.abs(player.x - h.x) < h.w / 2 + 0.285 && Math.abs(player.z - h.z) < h.d / 2 + 0.285,
    )
  )
    return;
  player.crouch = !player.crouch;
}
const point = new T.Vector3();
function inShot() {
  if (mob.breakup) return false;
  const sensor = rig.sensor;
  let count = 0,
    head = false;
  for (const bone of Object.values(bones)) {
    bone.getWorldPosition(point);
    if (!skinGuard.exposed(point) || !clear(sensor.position, point, 0, sensor.position.y, point.y)) continue;
    point.project(sensor);
    if (point.z > 0 && point.z < 1 && Math.abs(point.x) < 0.976 && Math.abs(point.y) < 0.976) {
      count++;
      if (bone === bones.Head) head = true;
    }
  }
  return (count >= 2 || head) && dist(player, mob) < 20;
}
const pad = (x) => String(Math.floor(x)).padStart(2, '0'),
  mmss = (t) => pad(t / 60) + ':' + pad(t % 60);
function label(selector, text) {
  const el = $(selector);
  if (el.textContent !== text) el.textContent = text;
}
function hud(dt) {
  if (notice > 0 && (notice -= dt) <= 0) label('#hint', '');
  locked = recording && rig.raise > 0.88 && !mob.invisible && inShot();
  if (recording) {
    const seconds = Math.min(dt, battery, locked ? GOAL - footage : Infinity);
    battery = Math.max(0, battery - seconds);
    if (locked) footage = Math.min(GOAL, footage + seconds);
    if (footage >= GOAL - 1e-8) {
      footage = GOAL;
      setRec(false);

      room.panel.material.color.setHex(0x9dff83);
      play('score', 0.6);
    } else if (battery < 1e-8) {
      battery = 0;
      finish('empty');
      return;
    }
  }
  const ready = footage >= GOAL;
  label('#mode', ready ? 'DONE' : 'STBY');
  label('#time', mmss(footage) + ' / 02:00');
  $('#line div').style.width = (100 * footage) / GOAL + '%';
  $('#battery em').style.width = (100 * battery) / CAPACITY + '%';
  label('#battery span', mmss(Math.ceil(battery)));
  $('#battery').style.color = battery < 30 ? '#ff754d' : '';
  label('#prompt', ready && atDoor ? '[X]' : '');
  label(
    '#controls',
    ready ? direction() + '  ' + Math.round(Math.hypot(player.x, player.z - 13.8)) + ' m' : '',
  );
}
function direction() {
  let rel = diff(player.yaw, angle(player, { x: 0, z: 13.82 }));
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((rel * 4) / pi) + 8) % 8];
}
function updateModel(dt) {
  const m = mob;
  if (m.breakup) {
    const { phase, elapsed, height } = m.breakup;
    // Play the same deformed poses in reverse on the rising pass.
    const fraction = phase === 'rise' ? 1 - elapsed / VANISH_DURATION : (elapsed + 1 / 60) / VANISH_DURATION;
    skinGuard.fall.value = height * clamp(fraction, 0, 1);
    return;
  }
  skinGuard.fall.value = 0;
  model.position.set(m.x, 0, m.z);
  model.rotation.y = m.ang;
  if (m.pivot && m.mode !== m.pivot.mode) m.pivot = null;
  pose(dt);
  skinGuard.update(m, bones.Chest);
}
function finish(reason) {
  if (mob.breakup) {
    mob.breakup = null;
    mob.invisible = true;
    skinGuard.fall.value = 0;
  }
  state = 'outro';
  ending = reason;
  endTime = 0;
  keys.clear();
  setRec(false);
  endVideo();
  document.body.className = 'game';
  $('#hud').hidden = true;
  if (reason === 'caught') {
    startGrab();
  } else if (reason === 'escaped') startDescent();
  else play('clank', 0.7);
  if (document.pointerLockElement) document.exitPointerLock();
}
function endScreen() {
  state = 'end';
  $('#keys').hidden = emptyMenu();
  $('#credit').hidden = !emptyMenu();
  document.body.className = '';
  $('#fade').style.opacity = returnFade ? 1 : 0;

  $('#title').innerHTML =
    ending === 'escaped' ? 'Entity<br>Observation' : ending === 'empty' ? 'Battery<br>depleted' : 'Caught';
  $('#objective').textContent = emptyMenu() ? 'Observation complete.' : mmss(footage) + ' / 02:00';
  $('#play').textContent = 'Play again';
  $('#copy').hidden = !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream;
  for (let v of voices) if (v.id !== 'piano' || !emptyMenu()) v.src.stop();
}
function cutscene(dt) {
  endTime += dt;
  let t = endTime;
  if (ending === 'caught') {
    return grabShot(t, dt);
  }
  if (ending === 'escaped') return descentShot(t);
  $('#fade').style.opacity = clamp((t - 0.72) * 1.55, 0, 1);
  if (t > 1.86) endScreen();
}
let pausedFrom,
  terminal,
  archiveRead = false;
function pause() {
  if (!['play', 'arrival', 'terminal'].includes(state)) return;
  $('#fade').style.opacity = 0;
  pausedFrom = state;
  state = 'pause';
  keys.clear();
  zoomed = false;
  syncVideo();
  audio.suspend();
  if (document.pointerLockElement) document.exitPointerLock();
  document.body.className = '';
  $('#copy').hidden = true;
  $('#title').textContent = 'Paused';

  $('#objective').textContent = mmss(footage) + ' / 02:00   •   ' + mmss(Math.ceil(battery)) + ' battery';
  $('#play').textContent = 'Resume';
}
const view = $('#view');
let drag = false,
  fallback = false;
function requestLock() {
  try {
    const p = view.requestPointerLock();
    if (p)
      p.catch(() => {
        fallback = true;
      });
  } catch {
    fallback = true;
  }
}
$('#play').onclick = () => {
  if (!model || !['title', 'end', 'pause'].includes(state)) return;
  const resume = state === 'pause';
  if (!resume) reset();
  $('#play').blur();
  state = resume ? pausedFrom : archiveRead ? 'arrival' : 'terminal';
  if (state === 'terminal') terminal ??= makeTerminal(T);
  if (!resume) arrivalTime = 0;
  $('#hud').hidden = state !== 'play';
  audioStart();
  if (state !== 'terminal' || terminal.finished()) requestLock();
  if (!resume) {
    initVideo();
  }
  document.body.className = 'game' + (recording ? ' cam' : '');
  syncVideo();
};
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === view) fallback = false;
  else if (state === 'play' || state === 'arrival') pause();
});
document.addEventListener('pointerlockerror', () => {
  fallback = true;
  message('Drag to look   /   R to record');
});
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (state === 'outro' && ending === 'escaped') {
    if (document.hidden) audio.suspend();
    else audio.resume();
  } else if (document.hidden) pause();
});
addEventListener('keydown', (e) => {
  if (
    e.code === 'Enter' &&
    ['title', 'end', 'pause'].includes(state) &&
    !e.repeat &&
    e.target !== $('#play')
  ) {
    $('#play').click();
    return;
  }
  if (['arrival', 'terminal'].includes(state) && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP'))
    pause();
  if (state !== 'play' || e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
  if (e.code === 'KeyR') setRec(!recording);
  if (e.code === 'KeyC') crouch();
  if (e.code === 'KeyF') flashEntity();
  if (e.code === 'KeyX') interact();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('mousedown', (e) => {
  if (state === 'terminal' && e.button === 0) return terminal.click(e);
  if (state !== 'play') return;
  if (e.button === 0) {
    if (fallback) drag = true;
    else setRec(!recording);
  }
  if (e.button === 2 && recording) zoomed = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 2) zoomed = false;
  drag = false;
});
addEventListener('mousemove', (e) => {
  if (state === 'terminal') return terminal.aim(e);
  if (state !== 'play' || (!document.pointerLockElement && !drag)) return;
  let p = player,
    k = zoomed ? 0.00093 : recording ? 0.00154 : 0.00225;
  p.yaw -= e.movementX * k;
  p.pitch = clamp(p.pitch - e.movementY * k, -1.43, 1.43);
  rig.drag(e.movementX, e.movementY);
});
let old = 0,
  amb = 0,
  music = 0,
  cycle = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.15, (now - old) * 0.001);
  old = now;
  if (state === 'pause' || (state === 'outro' && ending === 'escaped' && document.hidden)) return;
  clock += dt;
  if (state === 'terminal') {
    if (terminal.draw(dt)) {
      terminal.dispose();
      terminal = null;
      archiveRead = true;
      state = 'arrival';
      arrivalTime = 0;
    }
    return;
  }
  if (state === 'title' || state === 'end') {
    menuShot(dt);
    if (returnFade > 0) {
      returnFade = Math.max(0, returnFade - dt);
      $('#fade').style.opacity = ease(returnFade, 0, emptyMenu() ? 1.72 : 0.88);
    }
  } else if (state === 'arrival') {
    enterWard(dt);
  } else if (state === 'outro') {
    cutscene(dt);
  } else {
    elapsed += dt;
    grace -= dt;
    // Small steps keep collisions stable during slower frames.
    const steps = Math.ceil(dt / 0.04) || 1;
    for (let i = 0; i < steps && state === 'play'; i++) {
      movePlayer(dt / steps);
      checkCover(dt / steps);
      ai(dt / steps);
      muteOldCalls();
      updateModel(dt / steps);
    }
    if (state === 'play') {
      rig.update(dt);
      hud(dt);
    }
    if (state === 'play' && (amb -= dt) < 0 && sounds.air) {
      let id = cycle++ % 2 ? 'air' : 'rumble';
      let rate = rand(0.88, 1.07);
      play(id, id === 'air' ? 0.25 : 0.3, false, rate);
      amb = soundAllowed(id) ? sounds[id].duration / rate - 0.44 : 0.6;
    }
    if (state === 'play' && (music -= dt) < 0 && sounds.score) {
      play(
        (soundAllowed('strings') ? ['strings', 'swell', 'score'] : ['score', 'swell'])[
          Math.floor(rand(0, soundAllowed('strings') ? 3 : 2))
        ],
        0.22,
      );
      music = rand(12, 21);
    }

    tension += ((mob.mode === 'chase' ? 1 : 0) - tension) * Math.min(dt * 4, 1);
    for (let v of voices) if (v.spatial) level(v);
  }
  uniforms.clock.value = clock;
  uniforms.raised.value = state === 'play' ? rig.raise : 0;
  uniforms.flash.value = state === 'play' ? rig.burst : 0;
  uniforms.danger.value =
    state === 'outro' && ending === 'caught' ? 1 : state === 'play' ? tension * 0.33 : 0;
  model.visible = !emptyMenu() && (!mob.invisible || state === 'title' || state === 'end');
  lights.update(
    cam,
    model,
    clock,
    uniforms.flash.value,
    state === 'title' || state === 'end',
    state === 'outro' && ending === 'escaped' ? ease(endTime, 2.97, 3.84) : null,
  );
  // A little visible spill from the camcorder at very close range.
  // Reuse its existing cone and leave the facility's exposure meter alone.
  if (state === 'play' && mob.huddle && !rig.burst && dist(player, mob) < 2.4) {
    bones.Head.getWorldPosition(headPoint);
    const near = 1 - ease(cam.position.distanceTo(headPoint), 0.87, 1.42);
    if (near > 0 && clear(cam.position, headPoint, 0, cam.position.y, headPoint.y))
      lights.illuminate(cam, 0.245 * near * mob.huddle, 1.5);
  }
  // Keep the face readable against unlit walls with the camcorder lamp.
  if (state === 'outro' && ending === 'caught') lights.illuminate(cam, grabLight(endTime), 1.95);
  rig.save(now);
  render.setRenderTarget(target);
  render.render(scene, cam);
  render.setRenderTarget(null);
  render.render(post, ortho);
  rig.draw(now);
}
new T.GLTFLoader().parse(
  unbase(MEDIA.rig),
  '',
  (g) => {
    model = g.scene;
    mixer = new T.AnimationMixer(model);
    scene.add(model);
    model.traverse((b) => {
      if (b.isSkinnedMesh) {
        b.frustumCulled = false;
        b.castShadow = b.receiveShadow = true;
        b.material = new T.MeshPhongMaterial({
          map: b.material.map,
          vertexColors: true,
          color: 0xffffff,
          skinning: true,
          specular: 0x211b13,
          shininess: 19,
        });
        skinGuard.attach(b);
      }
      if (/^(Thigh|Shin|Foot)[LR]$/.test(b.name)) legs[b.name] = b;
      if (['Head', 'Chest', 'Spine', 'Hips', 'Neck'].includes(b.name)) bones[b.name] = b;
      if (['Lumbar', 'Jaw', 'ArmL', 'ArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR'].includes(b.name))
        adjustments[b.name] = b;
    });
    orientSeats();
    for (let clip of g.animations) actions[clip.name] = mixer.clipAction(clip);
    reset();
    // Compile even the materials behind the viewer before the first playthrough.
    // Otherwise a first glimpse of the lift can stall the frame during a chase.
    render.compile(scene, cam);
    rig.prepare();
    $('#play').disabled = false;
    $('#play').textContent = 'Start';
    requestAnimationFrame(loop);
  },
  (e) => {
    $('#objective').textContent = 'Unable to load the character. Keep the assets folder next to Play.html.';
    console.error(e);
  },
);
