// Root yaw changes in short weight transfers. A leg is only allowed to
// change its heading when its foot is off the floor.
const ease = (t, a = 0, b = 1) => THREE.MathUtils.smoothstep(t, a, b);
const legs = {};
function faceOnFeet(target, dt, urgent = false, moving = false) {
  const m = mob,
    delta = diff(target, m.ang);
  let p = m.pivot;
  if (p && p.mode !== m.mode) p = m.pivot = null;
  if (!p) {
    if (Math.abs(delta) < 0.04) return true;
    if (moving && Math.abs(delta) < (urgent ? 1.12 : 0.8)) {
      const limit = urgent ? 5.6 : 2.75;
      m.yawRate += (clamp(delta * 9, -limit, limit) - m.yawRate) * (1 - Math.exp(-14 * dt));
      const step = Math.sign(delta) * clamp(Math.sign(delta) * m.yawRate * dt, 0, Math.abs(delta));
      m.ang += step;
      return true;
    }
    m.yawRate = 0;
    const count = Math.max(2, Math.ceil(Math.abs(delta) / 0.85));
    p = m.pivot = {
      mode: m.mode,
      start: m.ang,
      arc: delta,
      steps: count,
      elapsed: 0,
      stride: urgent ? 0.167 : 0.297,
      landed: 0,
    };
    animate('Idle', 0.65, 0, 0.16);
  }
  p.elapsed += dt;
  const progress = Math.min(p.steps, p.elapsed / p.stride);
  const k = Math.min(p.steps - 1, Math.floor(progress));
  const phase = progress - k;
  p.phase = phase;
  p.index = k;
  // The travelling foot leads the pelvis. End the turn with both feet parallel.
  m.ang = p.start + (p.arc * (k + 0.63 * phase + 0.37 * ease(phase))) / p.steps;
  if (progress > p.landed + 0.86) {
    p.landed++;
    play(p.landed % 2 ? 13 : 16, urgent ? 0.43 : 0.29, true, rand(0.93, 1.08));
  }
  if (progress < p.steps) return false;
  m.pivot = null;
  m.step = 0.29;
  return Math.abs(diff(target, m.ang)) < (moving ? 0.76 : 0.041);
}

function arrive(s, dt) {
  if (!faceOnFeet(s.angle, dt)) return;
  behavior(s);
}

// Solve two joints using the two actual bone lengths and a bend direction.
function directBone(bone, end, goal, weight) {
  const from = bone.getWorldPosition(new T.Vector3()),
    dir = end.getWorldPosition(new T.Vector3()).sub(from).normalize();
  const q = new T.Quaternion().setFromUnitVectors(dir, goal.clone().sub(from).normalize());
  q.multiply(bone.getWorldQuaternion(new T.Quaternion()));
  bone.parent.getWorldQuaternion(worldQ).invert().multiply(q);
  bone.quaternion.slerp(worldQ, weight);
  bone.updateMatrixWorld(true);
}
function bend(root, mid, end, goal, pole, weight) {
  const origin = root.getWorldPosition(new T.Vector3());
  const axis = goal.clone().sub(origin);
  const a = mid.position.length(),
    b = end.position.length();
  const length = clamp(axis.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
  axis.normalize();
  const along = (a * a - b * b + length * length) / (2 * length);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const joint = origin
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  directBone(root, mid, joint, weight);
  directBone(mid, end, goal, weight);
}
function turnPose() {
  const p = mob.pivot;
  if (!p || p.mode !== mob.mode) return;
  const phase = p.phase,
    arc = p.arc / p.steps;
  const lead = Math.sign(arc) * (p.index % 2 ? -1 : 1);
  const weight = ease(p.elapsed, 0, 0.16);
  const lift = Math.sin(phase * pi);
  const shift = lead * 0.044 * lift;
  const anticipate = clamp(diff(p.start + p.arc, mob.ang), -0.74, 0.74) * weight;
  bones.Spine.rotateY(anticipate * 0.26);
  bones.Chest.rotateY(anticipate * 0.29);
  bones.Neck.rotateY(anticipate * 0.4);
  model.position.x -= shift * Math.cos(mob.ang);
  model.position.z += shift * Math.sin(mob.ang);
  model.position.y -= 0.044 * lift;
  model.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const swing = sign === lead;
    const from = p.index <= 1 ? 0 : p.index - 0.42,
      to = p.index >= p.steps - 2 ? p.steps : p.index + 1.58;
    const placement = swing
      ? from + (to - from) * ease(phase, 0.06, 0.94)
      : p.index === 0
        ? 0
        : p.index === p.steps - 1
          ? p.steps
          : p.index + 0.58;
    const a = p.start + arc * placement;
    const knee = new T.Vector3(Math.sin(a), 0, Math.cos(a));
    const target = new T.Vector3(mob.x, 0.11 + (swing ? 0.093 * lift : 0), mob.z).addScaledVector(
      knee,
      (sign === 1 ? 0.09 : 0) + (swing ? 0.049 * lift : 0),
    );
    target.x += Math.cos(a) * sign * 0.18;
    target.z -= Math.sin(a) * sign * 0.18;
    const foot = legs['Foot' + side];
    bend(legs['Thigh' + side], legs['Shin' + side], foot, target, knee, weight);
    foot.parent
      .getWorldQuaternion(worldQ)
      .invert()
      .multiply(aimQ.setFromAxisAngle(new T.Vector3(0, 1, 0), a));
    foot.quaternion.slerp(worldQ, weight);
    foot.updateMatrixWorld(true);
  }
}

// Sitting in the GLB is a squat. The underside of the pelvis sits about
// 9 cm below Hips. Lower it through the blend and keep both ankles planted.
// Use the solved knee on each side as the moving support for the wrist.
function seatedPose() {
  const action = actions.Sitting;
  if (!action.isRunning()) return;
  const w = action.getEffectiveWeight();
  if (w <= 0) return;
  const m = mob;
  const forward = new T.Vector3(Math.sin(m.ang), 0, Math.cos(m.ang));
  const sideAxis = new T.Vector3(forward.z, 0, -forward.x);
  const drop = w * clamp(bones.Hips.position.y - 0.095, 0, 0.342);
  model.position.y -= drop;
  bones.Spine.rotateX(0.135 * w);
  bones.Chest.rotateX(0.087 * w);
  bones.Neck.rotateX(-0.16 * w);
  model.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const outer = sideAxis.clone().multiplyScalar(sign);
    const foot = legs['Foot' + side],
      knee = legs['Shin' + side],
      thigh = legs['Thigh' + side];
    const ankle = foot.getWorldPosition(new T.Vector3());
    const rotation = foot.getWorldQuaternion(new T.Quaternion());
    ankle.y = Math.max(0.108, ankle.y + drop);
    const pole = knee.getWorldPosition(new T.Vector3()).sub(thigh.getWorldPosition(new T.Vector3()));
    pole.lerp(outer.clone().multiplyScalar(0.76).setY(0.37), w);
    bend(thigh, knee, foot, ankle, pole, 1);
    foot.quaternion.copy(foot.parent.getWorldQuaternion(worldQ).invert().multiply(rotation));
    foot.updateMatrixWorld(true);

    const rest = w * (m.mode === 'rise' && !m.fromSeat ? 1 - ease(m.time, 0, 0.1) : 1);
    if (rest <= 0) continue;
    const hand = adjustments['Hand' + side];
    const target = knee
      .getWorldPosition(new T.Vector3())
      .addScaledVector(outer, -0.094)
      .addScaledVector(forward, 0.034);
    target.y += 0.117;
    const elbow = outer.clone().multiplyScalar(0.48).addScaledVector(forward, -1).setY(-0.56);
    bend(adjustments['Arm' + side], adjustments['Forearm' + side], hand, target, elbow, rest);
    const palm = new T.Quaternion().setFromEuler(new T.Euler(-0.78, m.ang, -sign * 0.64, 'YXZ'));
    hand.parent.getWorldQuaternion(worldQ).invert().multiply(palm);
    hand.quaternion.slerp(worldQ, rest);
    hand.updateMatrixWorld(true);
  }
}

function startRise(target, surprise) {
  const m = mob;
  m.fromSeat = m.mode === 'act' && m.act === 'sit';
  m.gait = m.travel = 0;
  m.mode = surprise ? 'startle' : 'rise';
  m.last = { x: target.x, z: target.z };
  m.time = 0;
  m.gaze = 1;
  m.suspicion = 0;
  m.pivot = null;
  m.sign = diff(angle(m, target), m.ang) > 0 ? 1 : -1;
}
function seatedReaction(dt, visible) {
  const m = mob;
  if (m.mode !== 'rise' && m.mode !== 'startle') return false;
  if (visible) m.last = { x: player.x, z: player.z };
  if (m.mode === 'startle') {
    if (m.time >= 0.48 && m.time - dt < 0.48) call([24, 23], 0.91, 1.14);
    if (m.time < 1.23) return true;
    m.mode = 'rise';
    m.time = 0;
  }
  // Hold the grounded sitting clip until both hands have taken the load.
  if (!m.fromSeat && m.time >= 0.105 && active !== actions.Idle) animate('Idle', 0.7, 0, 0.323);
  if (m.time >= (m.fromSeat ? 0.4 : 0.49)) {
    if (player.safe) lookAround();
    else chaseAt(m.last, true);
  }
  return true;
}
function risingPose() {
  const m = mob,
    t = m.time;
  if (m.mode === 'startle') {
    const snap = ease(t, 0.46, 0.57);
    adjustments.Jaw.rotateX(0.31 * snap);
    bones.Chest.rotateZ(-m.sign * 0.16 * snap);
    bones.Spine.rotateX(0.16 * snap);
  } else if (m.mode === 'rise') {
    const coil = ease(t, 0, 0.12) * (1 - ease(t, 0.24, 0.49));
    bones.Spine.rotateX(0.47 * coil);
    bones.Chest.rotateX(0.22 * coil);
    bones.Neck.rotateX(-0.28 * coil);
    adjustments.Jaw.rotateX(0.31 * (1 - ease(t, 0, 0.34)));
    for (const side of ['L', 'R']) {
      const sideSign = side === 'L' ? 1 : -1;
      const down = 1 - ease(t, 0.14, 0.43);
      const hand = new T.Vector3(
        m.x + sideSign * 0.48 * Math.cos(m.ang),
        0.12,
        m.z - sideSign * 0.48 * Math.sin(m.ang),
      );
      const pole = new T.Vector3(
        sideSign * Math.cos(m.ang) - Math.sin(m.ang),
        0,
        -sideSign * Math.sin(m.ang) - Math.cos(m.ang),
      );
      bend(
        adjustments['Arm' + side],
        adjustments['Forearm' + side],
        adjustments['Hand' + side],
        hand,
        pole,
        ease(t, 0, 0.105) * down,
      );
    }
  }
}

// Close ambush only. Drive the ankles first, then brace each wrist on
// the solved knee. Keeping the targets in world space prevents sliding.
function huddlePose(w) {
  const m = mob,
    forward = new T.Vector3(Math.sin(m.ang), 0, Math.cos(m.ang));
  const breath = 0.009 * Math.sin(m.time * 3.7);
  const drop = (bones.Hips.position.y - 0.33) * w;
  model.position.y -= drop;
  adjustments.Lumbar.rotateX((0.32 + breath) * w);
  bones.Spine.rotateX(0.265 * w);
  bones.Chest.rotateX(0.16 * w);
  bones.Neck.rotateX(-0.33 * w);
  model.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const out = new T.Vector3(sign * forward.z, 0, -sign * forward.x);
    const thigh = legs['Thigh' + side],
      knee = legs['Shin' + side],
      foot = legs['Foot' + side];
    const ankle = foot.getWorldPosition(new T.Vector3());
    ankle.y += drop;
    const sole = new T.Vector3(m.x, 0.112, m.z).addScaledVector(out, 0.156).addScaledVector(forward, 0.38);
    const rotation = foot.getWorldQuaternion(new T.Quaternion());
    rotation.slerp(aimQ.setFromEuler(new T.Euler(0.025, m.ang + sign * 0.15, 0, 'YXZ')), w);
    bend(thigh, knee, foot, ankle.lerp(sole, w), forward.clone().addScaledVector(out, 0.09).setY(0.42), 1);
    foot.quaternion.copy(foot.parent.getWorldQuaternion(worldQ).invert().multiply(rotation));
    foot.updateMatrixWorld(true);

    const hand = adjustments['Hand' + side];
    const target = knee
      .getWorldPosition(new T.Vector3())
      .addScaledVector(forward, side === 'R' ? 0.148 : 0.128)
      .addScaledVector(out, 0.066);
    target.y += 0.044;
    const elbow = out.clone().multiplyScalar(0.5).addScaledVector(forward, -1).setY(-0.49);
    bend(adjustments['Arm' + side], adjustments['Forearm' + side], hand, target, elbow, w);
    aimQ.setFromEuler(new T.Euler(0.24, m.ang + sign * 0.55, -sign * 0.55, 'YXZ'));
    hand.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ);
    hand.quaternion.slerp(worldQ, w);
    hand.updateMatrixWorld(true);
  }
}

// When a seated sighting turns into a pursuit, load the arms first.
// Advance the gait by actual distance so hands do not paddle during turns.
function chargePose(dt) {
  const m = mob;
  const planting = m.mode === 'rise' && m.fromSeat;
  const chasing = m.mode === 'chase';
  if (!chasing && !planting && m.mode !== 'startle') m.fromSeat = false;
  const low = planting ? ease(m.time, 0, 0.37) : chasing && m.fromSeat ? 1 - ease(m.travel, 1.65, 3.18) : 0;
  const wanted = planting ? low : chasing && !m.pivot ? 1 : 0;
  m.drive += clamp(wanted - m.drive, -dt * 6, dt * 7);
  const w = ease(m.drive);
  if (w < 0.001 || m.huddle || m.pivot || m.mode === 'grab') return;
  const f = new T.Vector3(Math.sin(m.ang), 0, Math.cos(m.ang));
  const across = new T.Vector3(f.z, 0, -f.x),
    phase = m.gait * tau;
  // A shallow loping arc. Keep the crown forward and the pelvis behind it.
  const load = Math.cos(phase * 2 + 0.38);
  const height = planting ? 0.472 : 1.038 - 0.527 * low - 0.042 * load;
  model.position.y += (height - (bones.Hips.position.y + model.position.y)) * w;
  const bank = 0.069 * Math.sin(phase) + 0.053 * low;
  for (const [joint, x, y, z] of [
    [bones.Hips, 0.22, 0.094 * Math.cos(phase), bank],
    [adjustments.Lumbar, 0.51 + low * 0.19, 0, -bank * 0.25],
    [bones.Spine, 0.413 + low * 0.08, -0.15 * Math.cos(phase), -bank * 0.5],
    [bones.Chest, 0.27 + low * 0.105 + 0.048 * load, -0.099 * Math.cos(phase), -bank],
    [bones.Neck, -0.58 - 0.196 * low, 0, 0],
  ])
    joint.quaternion.slerp(aimQ.setFromEuler(new T.Euler(x, y, z)), w);
  model.updateMatrixWorld(true);
  // Alternate a planted half-stride with a lifted recovery. On all fours
  // each hand lands at the same time as the opposite foot.
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1,
      outer = across.clone().multiplyScalar(sign);
    const foot = legs['Foot' + side],
      hand = adjustments['Hand' + side];
    for (const palm of [false, true]) {
      const u = (m.gait + (sign === 1 ? 0.5 : 0) + (palm ? 0.5 : 0)) % 1;
      const swing = clamp((u - 0.47) / 0.53, 0, 1),
        lift = Math.sin(swing * pi);
      const reach = (u < 0.47 ? 0.5 - u / 0.47 : ease(swing) - 0.5) * 0.47 * (2.04 - 0.5 * low);
      const center = palm ? 0.786 + 0.061 * low : -0.039 - 0.38 * low;
      const goal = new T.Vector3(m.x, 0, m.z)
        .addScaledVector(outer, palm ? 0.415 + low * 0.07 : 0.18 + low * 0.146)
        .addScaledVector(f, center + reach);
      goal.y = palm
        ? 0.093 + 0.178 * lift + (1 - low) * (0.44 + 0.21 * sign * Math.sin(phase + 0.48))
        : 0.115 + lift * (0.33 - 0.15 * low);
      if (palm && planting) goal.addScaledVector(f, -0.26 * (1 - low));
      if (!palm && planting) {
        // Tuck the feet back along the floor as the body comes forward.
        const slide = new T.Vector3(m.x,.112,m.z).addScaledVector(outer,.265).addScaledVector(f,.51);
        goal.copy(slide.lerp(goal,w));
      }
      const pole = palm
        ? outer.clone().addScaledVector(f, -0.78).setY(0.19)
        : f
            .clone()
            .addScaledVector(outer, 0.22 + low * 0.39)
            .setY(0.43);
      const end = palm ? hand : foot;
      if (palm) bend(adjustments['Arm' + side], adjustments['Forearm' + side], end, goal, pole, w);
      else bend(legs['Thigh' + side], legs['Shin' + side], end, goal, pole, planting?1:w);
      const rot = new T.Euler(
        palm ? -0.29 - low * 1.03 : 0.13 + 0.5 * lift + 0.24 * low,
        m.ang + sign * (palm ? 0.13 : 0.095),
        palm ? -sign * 0.16 : 0,
        'YXZ',
      );
      end.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ.setFromEuler(rot));
      end.quaternion.slerp(worldQ, w);
      end.updateMatrixWorld(true);
    }
  }
  // Stabilise the eyes even when the shoulders are rolling.
  const h = bones.Head;
  h.parent
    .getWorldQuaternion(worldQ)
    .invert()
    .multiply(aimQ.setFromEuler(new T.Euler(0.11 - 0.21 * low, m.ang, -0.08 + bank, 'YXZ')));
  h.quaternion.slerp(worldQ, w);
  h.updateMatrixWorld(true);
}
