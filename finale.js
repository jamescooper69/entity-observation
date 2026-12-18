// Successful extraction. The player enters facing the back of the car.
// The creature is staged behind the viewer and only revealed by the turn.
const pleaAt = 5.56,
  closeAt = 9.95,
  sealedAt = 11.54;
let exitShot;
function startDescent() {
  const start = cam.position.clone();
  const view = cam.getWorldDirection(new T.Vector3());
  exitShot = {
    start,
    last: 0,
    yaw: Math.atan2(view.x, view.z),
    pitch: Math.asin(view.y),
    roll: cam.rotation.z,
    fov: cam.fov,
  };
  for (const v of voices)
    if (!v.stopped) {
      v.stopped = true;
      v.gain.gain.setTargetAtTime(0, audio.currentTime, 0.11);
      v.src.stop(audio.currentTime + 0.58);
    }
  play('door', 0.51, false, 0.99);
  // A clean idle base keeps a previous chase, flash or seat from bleeding into this pose.
  Object.assign(mob, {
    x: 0,
    z: 10.48,
    ang: 0,
    mode: 'pleading',
    act: 'idle',
    invisible: false,
    entry: null,
    pivot: null,
    lean: 0,
    hunch: 0.43,
    huddle: 0,
    gaze: 0,
    time: 0,
    breakup: null,
  });
  mixer.stopAllAction();
  active = null;
  animate('Idle', 0.43);
  active.stopFading().setEffectiveWeight(1);
  play('rumble', 0.094, false, 0.84);
  mixer.update(0);
  skinGuard.fall.value = 0;
}
function descentShot(t) {
  const s = exitShot;
  const crossed = (at) => t >= at && s.last < at;
  const smooth = (a, b) => ease(t, a, b);
  const walk = smooth(0.89, 2.82),
    align = smooth(0, 1.06),
    turn = smooth(2.79, 4.11);
  const look = smooth(3.22, 4.35),
    descend = smooth(sealedAt + 0.19, sealedAt + 1.35);
  const downTime = Math.max(0, t - sealedAt - 0.2);
  room.lift(smooth(0.1, 1.21) - smooth(closeAt, sealedAt));
  liftDisplay(0, downTime);
  for (const [i, at] of [0.7, 1.29, 1.79, 2.24, 2.67].entries())
    if (crossed(at)) play('shoe' + (i + 1), 0.19, false, 0.94);
  if (crossed(closeAt - 0.08)) play('door', 0.42, false, 0.83);
  if (crossed(sealedAt - 0.05)) play('clank', 0.18, false, 0.92);
  if (crossed(sealedAt + 0.06)) play('piano', 0.94);
  if (crossed(sealedAt + 0.36)) play('door', 0.105, false, 0.48);
  if (crossed(pleaAt)) {
    s.voiceStart = audio.currentTime;
    play('plea', 0.68, true);
  }

  const nod = Math.sin(walk * 8 * pi) * Math.sin(walk * pi);
  const stride = Math.sin(walk * 4 * pi) * Math.sin(walk * pi);
  const shoulder = Math.sin(turn * pi);
  cam.position.set(
    s.start.x * (1 - align) + 0.033 * stride - 0.103 * shoulder + 0.035 * turn,
    s.start.y +
      (1.57 - s.start.y) * align +
      0.025 * nod -
      0.043 * shoulder +
      0.009 * Math.sin(2.34 * t) +
      0.004 * descend * Math.sin(t * 43) +
      0.023 * Math.sin(descend * pi),
    s.start.z + (12.83 - s.start.z) * align + 3.11 * walk + 0.043 * shoulder,
  );
  cam.rotation.set(
    s.pitch * (1 - align) -
      0.027 * align -
      0.106 * shoulder -
      0.056 * look +
      0.051 * smooth(4, 8.78) +
      0.32 * descend +
      0.007 * nod +
      0.003 * Math.sin(t * 1.7),
    pi + s.yaw * (1 - align) - pi * turn + 0.023 * Math.sin(look * pi) + 0.009 * look + 0.007 * stride,
    s.roll * (1 - align) + 0.013 * stride - 0.071 * shoulder + 0.009 * Math.sin(look * pi),
    'YXZ',
  );
  cam.fov =
    s.fov +
    (71 - s.fov) * align -
    18 * look -
    25 * smooth(4, 9.41) +
    33 * smooth(closeAt + 0.37, sealedAt + 0.9);
  cam.updateProjectionMatrix();
  if (t < sealedAt)
    pleadingPose(t, s.last, s.voiceStart === undefined ? -1 : audio.currentTime - s.voiceStart);
  else mob.invisible = true;

  s.last = t;
  $('#fade').style.opacity = smooth(sealedAt + 2.4, sealedAt + 5.68);
  if (t >= sealedAt + 6.05) {
    returnFade = 1.72;
    endScreen();
  }
}

// Set both ankle targets in world space. A hesitant step starts only
// after his weight has settled over the supporting foot.
const shuffles = [
  ['L', 4.04, 4.96, 0.4],
  ['R', 5.17, 6.16, 0.73],
  ['L', 6.61, 7.43, 1.04],
  ['R', 8.27, 9.17, 1.28],
  ['L', 9.64, 10.56, 1.35],
];
function pleadingPose(t, previous, speech) {
  const dt = t - previous;
  const m = mob;
  const step = (a, b) => ease(t, a, b);
  const pulse = (a, b, c) => step(a, b) * (1 - step(b, c));
  const syllable = (a, b, c) => ease(speech, a, b) * (1 - ease(speech, b, c));
  const cough = syllable(1.66, 1.97, 2.22) + 0.35 * syllable(2.09, 2.22, 2.43);
  const breath = Math.sin(t * 3.34) * 0.012 + 0.034 * syllable(0, 0.46, 0.85) - 0.068 * cough;
  const plead = step(4.42, 6.6) - step(9.04, 10.7);
  const feet = { L: 0, R: 0 },
    lift = { L: 0, R: 0 };
  let sway = 0;
  for (const [side, a, b, to] of shuffles) {
    const phase = step(a, b);
    feet[side] += (to - feet[side]) * phase;
    if (t >= a && t < b) lift[side] = Math.sin(pi * phase);
    sway += (side === 'L' ? -1 : 1) * 0.062 * pulse(a - 0.32, a + 0.27, b + 0.25);
    if (t >= b - 0.085 && previous < b - 0.085) play(side === 'L' ? 12 : 13, 0.21, true, 0.79);
  }
  m.time = t;
  m.z = 10.48 + (feet.L + feet.R) * 0.5;
  m.x = sway + 0.012 * Math.sin(2.3 * t);
  model.position.set(m.x, -0.101 + breath - 0.023 * (lift.L + lift.R), m.z);
  model.rotation.y = 0;
  pose(dt);
  adjustments.Lumbar.rotateX(0.072 + 0.12 * cough);
  bones.Spine.rotateX(0.074 - 0.042 * plead + 0.09 * cough);
  bones.Chest.rotateZ(0.035 + 0.017 * Math.sin(t * 2.65));
  bones.Neck.rotateX(-0.074);
  model.updateMatrixWorld(true);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1,
      foot = legs['Foot' + side];
    const sole = new T.Vector3(
      sign * (0.143 + 0.011 * lift[side]),
      0.11 + 0.04 * lift[side],
      10.57 + feet[side],
    );
    bend(legs['Thigh' + side], legs['Shin' + side], foot, sole, new T.Vector3(sign * 0.06, 0.12, 1), 1);
    aimQ.setFromEuler(new T.Euler(0.11 * lift[side], sign * 0.07, 0, 'YXZ'));
    foot.quaternion.copy(foot.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ));
    foot.updateMatrixWorld(true);
  }

  // Wrap the hands inward, wrists below the chin. The elbows remain low
  // while the shoulders and hands follow the same breath.
  bones.Chest.getWorldPosition(point);
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const tremor = 0.003 * Math.sin(32 * t + sign) + 0.002 * Math.sin(18 * t);
    const hand = adjustments['Hand' + side];
    const wrist = point
      .clone()
      .add(
        new T.Vector3(
          sign * (0.088 - 0.016 * plead) + tremor,
          -0.45 + 0.068 * plead + sign * 0.009 + 0.021 * cough,
          0.384 + 0.068 * plead + sign * 0.011 + tremor,
        ),
      );
    bend(
      adjustments['Arm' + side],
      adjustments['Forearm' + side],
      hand,
      wrist,
      new T.Vector3(sign * 0.14, -1, -0.42),
      1,
    );
    aimQ.setFromEuler(new T.Euler(-0.34, pi + sign * 0.1, sign * (pi - 0.12), 'YXZ'));
    hand.quaternion.copy(hand.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ));
    hand.updateMatrixWorld(true);
  }
  const head = bones.Head;
  head.getWorldPosition(headPoint);
  const gaze = step(4.62, 6.26) - 0.47 * pulse(7.21, 7.65, 8.15) - 0.71 * step(9.36, 10.76);
  const pitch = Math.atan2(headPoint.y + 0.06 - cam.position.y, dist(cam.position, headPoint));
  aimQ.setFromEuler(
    new T.Euler(
      pitch + 0.115 + 0.38 * (1 - gaze) + 0.126 * cough + 0.015 * Math.sin(3.3 * t),
      angle(headPoint, cam.position) - 0.17 * (1 - gaze) + 0.016 * Math.sin(t * 1.63),
      -0.095 - 0.058 * (1 - gaze) + 0.022 * Math.sin(t * 2.13),
      'YXZ',
    ),
  );
  head.quaternion.copy(head.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ));
  const jaw =
    0.06 * syllable(0.09, 0.39, 0.61) +
    0.23 * syllable(0.62, 0.93, 1.21) +
    0.13 * syllable(1.21, 1.44, 1.73) +
    0.23 * cough +
    0.17 * syllable(2.52, 2.84, 3.35) +
    0.042 * syllable(3.32, 3.53, 3.91);
  adjustments.Jaw.rotateX(0.016 + jaw);
  head.updateMatrixWorld(true);
  skinGuard.update(m, bones.Chest);
}
