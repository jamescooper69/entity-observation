// The entrance owns the camera until the doors are closed. The gameplay
// collider across the elevator threshold stays in place throughout.
let arrivalTime = 0;
const menuCorner = { x: 2.99, z: 2.31, angle: -0.2, act: 'peek', lateral: -1 };
function emptyMenu() {
  return state === 'end' && ending === 'escaped';
}
function menuShot(dt) {
  const s = menuCorner;
  Object.assign(mob, {
    x: s.x,
    z: s.z,
    ang: s.angle,
    mode: 'act',
    act: 'peek',
    spot: s,
    lean: -0.94,
    hunch: 0.43,
    invisible: false,
  });
  animate('Idle Disturbing', 0.63);
  cam.fov = 36;
  cam.updateProjectionMatrix();
  cam.position.set(2.47 + 0.014 * Math.sin(clock * 0.39), 1.72 + 0.012 * Math.cos(clock * 0.4), 5.04);
  cam.lookAt(2.48, 1.84, 2.68);
  cam.rotateY(Math.atan((0.267 * cam.aspect) / (16 / 9)));
  if (!emptyMenu()) updateModel(dt);
}

function enterWard(dt) {
  const ascent = 3.65;
  const before = arrivalTime - ascent,
    t = (arrivalTime += dt) - ascent;
  $('#fade').style.opacity = 1 - ease(arrivalTime, 0, 1.12);
  liftDisplay(t);
  const smooth = (a, b) => T.MathUtils.smoothstep(t, a, b);
  const crossed = (at) => before < at && t >= at;
  if (crossed(-3.56)) play('door', 0.23, false, 0.52);
  if (crossed(-0.18)) play('clank', 0.32, false, 0.8);
  const door = smooth(0.48, 1.65) - smooth(3.94, 5.04);
  room.lift(door);
  if (crossed(0.42)) play('door', 0.52, false, 0.96);
  if (crossed(3.91)) play('door', 0.45, false, 0.86);
  if (crossed(5.02)) play('clank', 0.24, false, 0.92);

  const walk = smooth(1.39, 4.65);
  const amount = smooth(1.39, 2.06) * (1 - smooth(3.99, 4.65));
  const phase = walk * 5 * pi;
  if (Math.floor(walk * 5 + 0.48) > Math.floor(T.MathUtils.smoothstep(before, 1.39, 4.65) * 5 + 0.48))
    play('shoe' + Math.floor(walk * 5), 0.22, false, rand(0.94, 1.04));
  const glance = smooth(3.26, 4.13) * (1 - smooth(4.22, 5.32));
  const bob = Math.sin(phase) * amount;
  const nod = -Math.cos(2 * phase) * amount;
  cam.position.set(0.036 * bob, 1.61 + 0.032 * nod + 0.008 * Math.sin(clock * 2.26), 16.02 - 5.32 * walk);
  cam.position.y +=
    0.004 * Math.sin(40 * t) * (1 - smooth(-0.36, 0)) - 0.034 * smooth(-0.4, -0.1) * (1 - smooth(-0.1, 0.46));
  cam.rotation.set(
    0.31 * smooth(-3.61, -2.26) * (1 - smooth(-0.58, 0.64)) +
      0.006 * nod +
      0.002 * Math.sin(clock * 1.86) -
      0.06 * (1 - smooth(0.42, 2.9)),
    0.007 * bob - 0.19 * glance,
    0.012 * bob,
    'YXZ',
  );
  cam.fov = 71;
  cam.updateProjectionMatrix();
  updateModel(dt);
  if (t >= 5.36) {
    keys.clear();
    drag = false;
    state = 'play';
    $('#hud').hidden = false;
    if (!document.pointerLockElement) fallback = true;
    movePlayer(0);
    rig.update(0);
    hud(0);
  }
}
// Inside the lift, behind the sliding doors. Only redraw when a floor changes.
let floorCanvas, floorMap, lastFloor;
function liftDisplay(t, downTime = 0) {
  if (!floorMap) {
    floorCanvas = document.createElement('canvas');
    floorCanvas.width = 336;
    floorCanvas.height = 112;
    floorMap = new T.CanvasTexture(floorCanvas);
    const part = (w, h, d, z, material) => {
      const obj = new T.Mesh(new T.BoxGeometry(w, h, d), material);
      obj.position.set(0, 2.62, z);
      scene.add(obj);
    };
    part(3.11, 0.72, 0.08, 14.023, new T.MeshPhongMaterial({ color: 0x474439 }));
    part(0.68, 0.26, 0.04, 14.08, new T.MeshPhongMaterial({ color: 0x171612 }));
    part(0.57, 0.19, 0.012, 14.108, new T.MeshBasicMaterial({ map: floorMap }));
  }
  const floor =
    downTime > 0
      ? Math.max(1, 8 - Math.floor(downTime * 1.35))
      : t >= -0.24
        ? 8
        : Math.max(4, Math.floor(8 + (t + 0.24) * 1.32));
  const arrow = downTime > 0 ? -1 : t < -0.24 ? 1 : 0;
  const key = floor * 10 + arrow;
  if (lastFloor === key) return;
  lastFloor = key;
  const c = floorCanvas.getContext('2d');
  c.fillStyle = '#170f0a';
  c.fillRect(0, 0, 336, 112);
  c.fillStyle = '#ff9737';
  c.shadowBlur = 16;
  c.shadowColor = '#ff4d00';
  c.font = 'bold 106px Consolas,monospace';
  c.fillText('0' + floor, 147, 88);
  if (arrow) {
    c.beginPath();
    c.moveTo(39, 51 + arrow * 23);
    c.lineTo(78, 51 - arrow * 23);
    c.lineTo(117, 51 + arrow * 23);
    c.fill();
  }
  c.shadowBlur = 0;
  c.fillStyle = '#130b0477';
  for (let y = 0; y < 112; y += 4) c.fillRect(0, y, 336, 1);
  floorMap.needsUpdate = true;
}
