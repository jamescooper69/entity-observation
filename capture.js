// Only route to a real mouth of the witnessed refuge. A table can be
// approached from either end. The other shelters have a solid back.
function investigation(h) {
  const m = mob;
  let best = null;
  for (const side of h.kind === 'table' ? [-1, 1] : [h.front]) {
    const goal = { x: h.x + clamp(player.x - h.x, -0.46, 0.46), z: h.z + side * (h.d / 2 + 0.84) };
    if (!clear(goal, goal, 0.37)) continue;
    const path = route(m, goal);
    let from = m,
      cost = 0;
    for (const to of path) {
      if (!clear(from, to, 0.364)) {
        cost = Infinity;
        break;
      }
      cost += dist(from, to);
      from = to;
    }
    if (Number.isFinite(cost) && (!best || best.cost > cost)) best = { cost, path, side, goal };
  }
  m.lastSeen = -10;
  m.pivot = null;
  if (!best) {
    lookAround();
    return;
  }
  Object.assign(m, {
    mode: 'inspect',
    time: 0,
    tracked: h,
    path: best.path,
    approach: best,
    entry: null,
    entryLock: null,
    step: 0.21,
    gaze: 0,
  });
}
function inspectionStep(dt, visible) {
  const m = mob,
    p = player;
  if (m.mode !== 'inspect') return false;
  if (p.hiding !== m.tracked || m.time > 45) {
    if (visible) chaseAt(p);
    else lookAround();
    return true;
  }
  if (!follow(dt)) return true;
  const { side, goal } = m.approach,
    h = m.tracked;
  // Check actual contact and a clear line below the lip. Never grab through a side wall.
  const atMouth = dist(m, goal) < 0.1 && (m.z - h.z) * side > h.d / 2;
  if (!atMouth || !clear(m, p, 0.045, 0.61, 0.59)) {
    lookAround();
    return true;
  }
  // Commit to the opening, so crawling sideways cannot make the creature
  // keep shuffling left and right to line up with the player's exact centre.
  const inward = side > 0 ? pi : 0;
  if (Math.abs(diff(inward, m.ang)) < 0.48 || faceOnFeet(inward, dt, true)) finish('caught');
  return true;
}

let attack,
  returnFade = 0;
function startGrab() {
  const m = mob,
    covered = m.mode === 'inspect';
  const duration = sounds.impact?.duration || 5.74;
  attack = {
    from: cam.position.clone(),
    view: cam.quaternion.clone(),
    fov: cam.fov,
    covered,
    length: Math.max(duration, 2.425),
    mouth: covered ? m.approach : null,
  };
  for (const v of voices)
    if (!v.stopped) {
      v.gain.gain.setTargetAtTime(0, audio.currentTime, 0.035);
      v.src.stop(audio.currentTime + 0.19);
      v.stopped = true;
    }
  m.mode = 'grab';
  m.pivot = null;
  m.gaze = 1;
  play('impact', 0.72);
  animate('Idle Disturbing', 0.36, 0.4, 0.19);
}
function grabLight(t) {
  return ease(t, 0.08, 0.32) * (0.56 + 0.23 * ease(t, 1.1, 1.41)) * (1 - ease(t, 2.35, 2.54));
}
function grabShot(t, dt) {
  const m = mob,
    a = attack;
  const pull = ease(t, 0, 0.36),
    strike = ease(t, 1.23, 1.61),
    twist = ease(t, 2.06, 2.41);
  // Pull the eye out below the tabletop before looking up. The last part of
  // the attack follows the hand, then rolls sideways on the recorded impact.
  const dir = new T.Vector3(Math.sin(m.ang), 0, Math.cos(m.ang));
  const across = new T.Vector3(dir.z, 0, -dir.x);
  updateModel(dt);
  bones.Head.getWorldPosition(headPoint);
  const d = 0.79 - 0.18 * ease(t, 0.34, 0.94) + 0.15 * ease(t, 0.95, 1.21) - 0.238 * strike - 0.054 * twist;
  const eye = headPoint
    .clone()
    .addScaledVector(dir, d)
    .addScaledVector(across, -0.1 * Math.sin(t * 8) * (1 - strike) + 0.052 * twist);
  eye.y -= 0.55 - 0.24 * ease(t, 0.29, 0.9) + 0.14 * ease(t, 0.93, 1.19) - 0.3 * strike;
  // Keep the close-up on this side of a wall when caught in a dead end.
  if (!clear(headPoint, eye, 0.08, headPoint.y, eye.y)) {
    const hit = new T.Vector3();
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 7; i++) {
      const f = (lo + hi) / 2;
      hit.lerpVectors(headPoint, eye, f);
      if (clear(headPoint, hit, 0.08, headPoint.y, hit.y)) lo = f;
      else hi = f;
    }
    eye.lerp(headPoint, 1 - lo);
  }
  if (a.covered) {
    const edge = new T.Vector3(a.mouth.goal.x, 0.53, m.z - a.mouth.side * 0.49);
    cam.position
      .copy(a.from)
      .lerp(edge, pull)
      .lerp(eye, ease(t, 0.36, 0.72));
  } else cam.position.copy(a.from).lerp(eye, pull);
  const focus = headPoint.clone();
  focus.y += 0.073 - 0.23 * (1 - ease(t, 0.28, 0.86));
  cam.lookAt(focus);
  cam.rotateZ(0.24 * Math.sin(t * 8.6) * (1 - strike) + 0.052 * Math.sin(t * 24) + 1.48 * twist);
  cam.quaternion.slerp(a.view, 1 - ease(t, 0, 0.24));
  cam.fov = a.fov + (78 - a.fov) * pull + 8 * twist;
  cam.updateProjectionMatrix();
  // Track the lens and raise one hand into the frame just before the twist.
  aimQ.setFromEuler(
    new T.Euler(Math.atan2(headPoint.y - eye.y, d), angle(headPoint, eye), -0.14 * Math.sin(5 * t), 'YXZ'),
  );
  bones.Head.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ);
  bones.Head.quaternion.slerp(worldQ, 0.95);
  adjustments.Jaw.rotateX(0.31 * ease(t, 0.78, 1.16) * (1 - ease(t, 1.27, 1.53)));
  for (const side of ['R', 'L']) {
    const sign = side === 'L' ? 1 : -1,
      raise = side === 'R' ? ease(t, 1.04, 1.41) : ease(t, 0.06, 0.42);
    const palm = eye
      .clone()
      .addScaledVector(
        across,
        sign * (0.34 + 0.045 * twist - (side === 'R' ? 0.19 * Math.sin(strike * pi) : 0)),
      )
      .addScaledVector(dir, -0.24);
    palm.y += side === 'R' ? 0.17 + 0.12 * Math.sin(strike * pi) - 0.15 * twist : -0.235;
    const pole = across.clone().multiplyScalar(sign);
    pole.y = -0.46;
    bend(
      adjustments['Arm' + side],
      adjustments['Forearm' + side],
      adjustments['Hand' + side],
      palm,
      pole,
      raise,
    );
  }
  // The final grab cuts to the extracted tape damage at video frame 15636.
  const index = Math.floor(((t - 2.65) * 60000) / 3003);
  const noise = $('#signal');
  noise.hidden = index < 0 || index >= 42;
  if (!noise.hidden) {
    noise.style.backgroundPosition = (index % 6) * 20 + '% ' + (Math.floor(index / 6) * 100) / 6 + '%';
    noise.style.opacity = ease(t, 2.65, 2.72);
  }
  $('#fade').style.opacity = ease(t, 4.44, 4.74);
  if (
    t > a.length + 0.18 &&
    ![...voices].some((v) => v.id === 'impact' && !v.stopped && audio.state === 'running')
  ) {
    returnFade = 0.88;
    endScreen();
  }
}
