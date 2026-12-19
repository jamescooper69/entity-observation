// Perception and movement use the same occluders as the camcorder.
// Only a confirmed sighting updates the running target.
function initStalker() {
  Object.assign(player, { safe: false, stay: 0, area: null, shelter: 0, rolled: false });
  Object.assign(mob, {
    entry: null,
    entryLock: null,
    invisible: false,
    breakup: null,
    vanishIn: rand(16, 35),
    filmLimit: rand(7.5, 13.5),
    sees: false,
    focus: { x: 0, z: 0, height: 1.6 },
    seenAt: null,
    filmed: 0,
    lastSeen: -10,
    tracked: null,
    darkTime: 0,
    trapCooldown: 0,
    huddle: 0,
    gaze: 0,
    lean: 0,
    hunch: 0,
    looked: false,
    stare: 0,

    call: 0.55,
    lastSound: -1,
    pivot: null,
    yawRate: 0,
    fromSeat: false,
    drive: 0,
    gait: 0,
    travel: 0,
    progress: null,
  });
  startBehindWall(mob);
}
function call(pool, volume = 0.74, rate = rand(0.91, 1.06)) {
  const choices = pool.filter((k) => k !== mob.lastSound);
  const id = choices.length ? choices[Math.floor(rand(0, choices.length))] : pool[0];
  play(id, volume, true, rate);
  mob.lastSound = id;
}
function follow(dt, chase = false, slow = false) {
  const m = mob,
    path = m.path;
  while (path.length && dist(m, path[0]) < 0.046) path.shift();
  if (!path.length) return true;
  m.following = true;
  const a = angle(m, path[0]),
    v = chase
      ? m.fromSeat
        ? 1.94 + 1.79 * ease(m.travel, 0.78, 2.95)
        : 3.73
      : m.mode === 'creep'
        ? dist(m, player) > 6
          ? 1.33
          : 0.62
        : slow
          ? 0.88
          : 0.98;
  if (!faceOnFeet(a, dt, chase, true)) return false;
  let speed = v * clamp(1 - Math.abs(diff(a, m.ang)) * 0.66, 0.05, 1),
    n = Math.min(dt * speed, dist(m, path[0]));
  const x0 = m.x,
    z0 = m.z;
  move(m, Math.sin(a) * n, Math.cos(a) * n, 0.365);
  if (chase && m.mode === 'chase') {
    n = Math.hypot(m.x - x0, m.z - z0);
    m.travel += n;
    const low = m.fromSeat ? 1 - ease(m.travel, 1.65, 3.18) : 0;
    m.gait = (m.gait + n / (2.04 - 0.5 * low)) % 1;
  }
  animate(chase ? 'Chase' : 'Walk', Math.max(0.28, speed / (chase ? 2.41 : 0.51)));
  if ((m.step -= n) <= 0) {
    play(
      (chase ? [14, 16, 17, 19] : [12, 13, 14, 15, 16, 17, 18, 19])[Math.floor(rand(0, chase ? 4 : 8))],
      chase ? 0.8 : 0.64,
      true,
      rand(0.9, 1.09),
    );
    m.step = chase ? 0.94 : 0.64;
  }
  return false;
}
function behavior(s) {
  const m = mob;
  Object.assign(m, {
    x: s.x,
    z: s.z,
    mode: 'act',
    act: s.act,
    time: 0,
    spot: s,
    call: s.act === 'lick' ? 3.74 : rand(0.25, 1.24),
    duration: { lick: 10.14, twitch: 6.5, idle: 6.32, cry: 7.48, kneel: 6.35, sit: rand(11, 16), peek: 6.4 }[
      s.act
    ],
  });
  animate(
    {
      lick: 'Kneel Down',
      twitch: 'Idle Disturbing',
      idle: 'Idle',
      cry: 'Crying',
      kneel: 'Kneel Down',
      sit: 'Sitting',
      peek: 'Idle Disturbing',
    }[s.act],
    1,
    0,
    s.act === 'sit' ? 0.73 : undefined,
  );
}
function flashEntity() {
  const m = mob;
  if (!recording || rig.raise < 0.86 || rig.flashTime > 0) return;
  rig.flashTime = 1.6;
  play('shutter', 0.48);
  if (!m.invisible || !inShot()) return;
  m.invisible = false;
  m.entry = m.entryLock = null;
  m.huddle = 0;
  m.vanishIn = rand(26, 48);
  m.filmLimit = rand(7.5, 13.5);
  m.pivot = null;
  m.filmed = 0;
  m.mode = 'scream';
  m.time = 0;
  m.last = { x: player.x, z: player.z };
  m.suspicion = 0;
  m.call = 2.25;
  animate('Idle Disturbing', 1.4, 0.55);
  play('scream', 0.94, true);
}
function chaseAt(pt, forced = false) {
  const m = mob;
  Object.assign(m, {
    mode: 'chase',
    time: 0,
    lost: 0,
    last: { x: pt.x, z: pt.z },
    thinking: 0,
    forced,
    call: 0.76,
    filmed: 0,
  });

  animate('Chase', 1.48);
}
function reachable(pt) {
  let e = { x: clamp(pt.x, -23.58, 23.58), z: clamp(pt.z, -13.58, 13.58) };
  for (let o of room.solids) {
    if (e.x <= o.x0 - 0.39 || e.x >= o.x1 + 0.39 || e.z <= o.z0 - 0.39 || e.z >= o.z1 + 0.39) continue;
    let faces = [
      [e.x - o.x0, 'x', o.x0 - 0.39],
      [o.x1 - e.x, 'x', o.x1 + 0.39],
      [e.z - o.z0, 'z', o.z0 - 0.39],
      [o.z1 - e.z, 'z', o.z1 + 0.39],
    ];
    let [, k, v] = faces.sort((a, b) => a[0] - b[0])[0];
    e[k] = v;
  }
  if (!clear(e, e, 0.365)) return nodes.reduce((a, b) => (dist(b, pt) < dist(a, pt) ? b : a));
  return e;
}
function noticedFace() {
  bones.Head.getWorldPosition(headPoint);
  if (!skinGuard.exposed(headPoint) || !clear(cam.position, headPoint, 0, cam.position.y, headPoint.y))
    return false;
  cam.updateMatrixWorld();
  headPoint.project(cam);
  return headPoint.z > 0 && headPoint.z < 1 && Math.abs(headPoint.x) < 0.94 && Math.abs(headPoint.y) < 0.98;
}
function lurk() {
  const p = player,
    m = mob;
  for (let radius of [1.48, 1.62, 1.38])
    for (let delta of [0, 0.49, -0.49, 0.98, -0.98, 1.27, -1.27]) {
      const a = p.yaw + pi + delta,
        s = { x: p.x + Math.sin(a) * radius, z: p.z + Math.cos(a) * radius };
      const face = { x: s.x - 0.78 * Math.sin(a), z: s.z - 0.78 * Math.cos(a) };
      if (
        dist(face, cam.position) < 0.58 ||
        Math.abs(diff(angle(cam.position, face), p.yaw)) <
          Math.max(1.49, Math.atan(cam.aspect * 0.75) + 0.51) ||
        !clear(s, s, 0.54) ||
        !clear(p, s, 0.24, 0.68, 1.16) ||
        !clear(face, cam.position, 0.14, 1, cam.position.y)
      )
        continue;
      Object.assign(m, s, {
        mode: 'watch',
        act: 'huddle',
        huddle: 1,
        pivot: null,
        entry: null,
        lean: 0,
        hunch: 0,
        focus: { x: p.x, z: p.z, height: p.height },
        gaze: 1,
        time: 0,
        stare: 0,
        looked: false,
        call: 1.92,
        trapCooldown: 42,
        darkTime: 0,
      });
      m.ang = angle(m, p);
      mixer.stopAllAction();
      active = null;
      animate('Idle', 0.52);
      active.stopFading().setEffectiveWeight(1);
      muteOldCalls(true);
      call([1, 2, 3, 24], 0.82, 0.91);
      return true;
    }
  return false;
}
// Ease between fixations with brief holds. The sight cone follows the same
// scan as the neck so looking to the side can uncover a hiding player.
function searchYaw(t) {
  const smooth = (a, b) => THREE.MathUtils.smoothstep(t, a, b);
  return (
    1.03 * smooth(0.24, 1.05) -
    2.13 * smooth(1.92, 3.28) +
    1.47 * smooth(4.31, 5.3) -
    0.37 * smooth(6.1, 7.13)
  );
}
function lookAround() {
  const m = mob;
  Object.assign(m, { mode: 'search', time: 0, suspicion: 0, call: 0.6 });
  animate('Idle');
  call([24, 7, 23], 0.73);
}
function ai(dt) {
  const m = mob;
  if (m.breakup) return advanceVanish(dt);
  m.following = false;
  think(dt);
  // Track displacement, not footsteps. Replanning or pushing back and
  // forth against a corner should not reset the clock. A normal pivot
  // takes at most 1.19 s. Waiting, sitting and looking never call follow.
  if (!m.following || state !== 'play' || m.breakup) {
    m.progress = null;
    return;
  }
  if (!m.progress || dist(m, m.progress) > 0.24) {
    m.progress = { x: m.x, z: m.z, time: 0 };
  }
  if ((m.progress.time += dt) >= 2.25) {
    m.progress = null;
    vanish(true);
  }
}
function think(dt) {
  const p = player,
    m = mob,
    d = dist(m, p),
    target = p.lean ? cam.position : p,
    bearing = angle(m, target);
  m.time += dt;
  m.call -= dt;
  m.thinking -= dt;
  m.trapCooldown -= dt;
  const seated = m.mode === 'act' && m.act === 'sit';
  const distracted = m.mode === 'act' && ['lick', 'cry', 'sit', 'kneel'].includes(m.act);
  const stalking = m.mode === 'search' || m.mode === 'chase';
  const peek = m.mode === 'doorPeek' || (m.mode === 'act' && m.act === 'peek');
  const pursuing = stalking || m.entry?.previous === 'chase' || m.mode === 'rise' || m.mode === 'startle';
  const eye = peek ? bones.Head.getWorldPosition(headPoint) : m;
  const height =
    m.mode === 'chase' && m.drive > 0.6
      ? Math.max(0.62, bones.Head.getWorldPosition(headPoint).y)
      : peek
        ? eye.y
        : seated || m.mode === 'watch'
          ? 1.15
          : distracted
            ? 1.36
            : 2.07;
  const visible =
    !p.safe &&
    !p.hiding &&
    d < (pursuing ? 20 : p.crouch ? 8.1 : 13.4) &&
    clear(eye, target, 0, height, p.height - 0.06);
  const looking = m.mode === 'search' ? m.ang + searchYaw(m.time) : m.ang;
  const fov =
    m.mode === 'search' ? 1.12 : pursuing ? 1.62 : peek ? 1.3 : seated ? 1.28 : distracted ? 0.66 : 1.06;
  const seen = visible && ((d < 1.58 && !seated) || Math.abs(diff(bearing, looking)) < fov);
  m.sees = seen;
  if (seen) {
    m.focus.x = target.x;
    m.focus.z = target.z;
    m.focus.height = p.height;
    if (grace <= 0) {
      m.lastSeen = elapsed;
      m.seenAt = { x: p.x, z: p.z };
    }
  }
  m.gaze += ((seen ? 1 : 0) - m.gaze) * Math.min(dt * 5, 1);
  // A sighting overrides any doorway detour, including an unscripted
  // patrol peek and the approach to the jamb. Keep the seated scare intact.
  if (seen && (m.entry || peek || (m.mode === 'walk' && (grace <= 0 || m.spot?.act === 'peek')))) {
    m.entry = null;
    m.entryLock = null;
    m.pivot = null;
    if (grace <= 0) chaseAt(p);
    else patrol();
    return;
  }
  if (m.mode === 'scream') {
    if (m.time >= 2) chaseAt(m.last, true);
    return;
  }
  if (cornerStep(dt)) return;
  if (doorStep(dt)) return;
  if (p.safe && ['inspect', 'watch'].includes(m.mode)) {
    lookAround();
    return;
  }
  if (m.mode === 'watch') {
    if (m.call <= 0) {
      call([1, 2, 3, 24], 0.78);
      m.call = 1.92;
    }
    // Looking down at the floor or away from the face shouldn't silently
    // use up the escape window. Standing or moving away also starts it.
    if (!m.looked && (noticedFace() || !p.crouch || d > 4.1)) {
      m.looked = true;
      m.stare = 3.65;
    }
    if (!m.looked && m.time > 16) {
      retreat();
      return;
    }
    if (m.looked && (m.stare -= dt) <= 0) {
      if (visible) startRise(p, false);
      else lookAround();
    }
    return;
  }
  if (inspectionStep(dt, visible)) return;
  if (seatedReaction(dt, seen)) return;
  if (m.mode === 'depart') {
    if (m.time >= 0.65) patrol();
    return;
  }
  // Remember entry only if the player was recently seen outside the same opening.
  if (p.hiding && elapsed - m.lastSeen < 0.65 && m.seenAt && dist(m.seenAt, p) < 2.15 && grace <= 0) {
    investigation(p.hiding);
    return;
  }
  if (
    stalking &&
    !p.safe &&
    p.crouch &&
    !p.hiding &&
    !seen &&
    p.bob < 0.14 &&
    m.trapCooldown <= 0 &&
    room.exposure(p.x, 0.77, p.z) < 0.12
  ) {
    m.darkTime += dt;
    if (m.darkTime > 1.12 && lurk()) return;
  } else m.darkTime = 0;
  if (!m.invisible && !stalking && footage < GOAL) {
    m.vanishIn -= dt;
    if (locked) m.filmed += dt;
    else m.filmed = Math.max(0, m.filmed - dt * 0.5);
    const canVanish =
      (m.mode === 'walk' && !m.pivot) || (m.mode === 'act' && m.act !== 'lick' && m.time > 1.1);
    if ((m.vanishIn <= 0 || m.filmed >= m.filmLimit) && canVanish && !seen) {
      vanish();
      return;
    }
  }
  if (m.mode === 'chase') {
    if (seen) {
      m.lost = 0;
      m.last = { x: p.x, z: p.z };
      m.forced = false;
    } else m.lost += dt;
    if (
      seen &&
      Math.abs(diff(bearing, m.ang)) < 0.87 &&
      d < (m.drive > 0.75 ? 1.38 : 1.14) &&
      clear(m, p, 0, 0.85, 0.85)
    ) {
      finish('caught');
      return;
    }
    if (m.thinking <= 0) {
      m.path = route(m, reachable(m.last));
      m.thinking = 0.28;
    }
    if (considerEntry(m, p)) return;
    let arrived = follow(dt, true);
    if ((arrived && m.lost > 0.46) || m.lost > (m.forced ? 13 : 6.2)) lookAround();
    return;
  }
  if (m.mode === 'search') {
    if (seen) {
      chaseAt(p);
      return;
    }
    if (m.call <= 0) {
      call([7, 8, 24, 21, 6]);
      m.call = 2.15;
    }
    if (m.time > 7.2) patrol();
    return;
  }
  const watching = peek || (m.mode === 'act' && m.act === 'sit');

  m.suspicion = clamp(
    m.suspicion +
      (seen && grace <= 0
        ? dt * (d < 2 ? 2.4 : watching ? 0.24 : distracted ? 0.55 : p.crouch ? 0.88 : 1.23)
        : -dt * 0.83),
    0,
    1,
  );
  if (m.suspicion >= 1) {
    if (m.mode === 'act' && m.act === 'sit') {
      const watchingUs = Math.abs(diff(angle(cam.position, m), p.yaw)) < 0.67 && Math.abs(p.pitch) < 0.88;
      startRise(p, watchingUs);
    } else chaseAt(p);
    return;
  }
  if (m.mode === 'walk') {
    if (considerEntry(m, p)) return;
    if (follow(dt)) arrive(m.spot, dt);
    else if (m.time > 50) patrol();
    return;
  }

  if (m.act === 'lick') {
    if (m.time >= 2.6 && m.time < 7.8) {
      animate('Kneel Down Wall Lick');
      if (m.call <= 0) {
        play(5, 0.96, true);
        m.call = 2.6;
      }
    } else if (m.time >= 7.8 && active !== actions['Kneel Down']) {
      animate('Kneel Down', 1, 4);
    }
  } else if (m.call <= 0) {
    call(
      {
        cry: [2, 11, 1, 9],
        sit: [1, 2, 3, 4, 6, 23, 24],
        peek: [3, 7, 24],
        twitch: [21, 22, 23, 24],
        idle: [3, 8, 23],
        kneel: [6, 24],
      }[m.act],
    );
    m.call = rand(1.29, 2.68);
  }
  if (m.time > m.duration && !(m.act === 'sit' && m.suspicion > 0.12)) {
    if (m.act === 'sit') {
      m.mode = 'depart';
      m.time = 0;
      animate('Idle', 0.72, 0, 0.62);
    } else patrol();
  }
}
// Add the hunch and gaze after the original animation has been sampled.
// Restore the animated pose before each sample, including when a clip is held still.
const adjustments = {},
  poseCache = new Map(),
  worldQ = new THREE.Quaternion(),
  aimQ = new THREE.Quaternion(),
  headPoint = new THREE.Vector3();
function pose(dt) {
  for (const [b, q] of poseCache) b.quaternion.copy(q);
  mixer.update(dt);
  for (const b of [
    bones.Spine,
    bones.Chest,
    bones.Neck,
    bones.Head,
    ...Object.values(adjustments),
    ...Object.values(legs),
  ]) {
    if (!poseCache.has(b)) poseCache.set(b, new THREE.Quaternion());
    poseCache.get(b).copy(b.quaternion);
  }
  const m = mob,
    peek = m.mode === 'doorPeek' || (m.mode === 'act' && m.act === 'peek'),
    upright = ['Walk', 'Idle', 'Idle Disturbing', 'Chase'].includes(active.getClip().name);
  const s = m.spot,
    side = peek ? (s.lateral !== undefined ? s.lateral * Math.cos(s.angle) : -s.side * Math.sin(s.angle)) : 0;
  m.lean += ((peek ? side * 0.73 : 0) - m.lean) * Math.min(dt * 4.3, 1);
  if (m.mode !== 'watch') m.huddle = Math.max(0, m.huddle - dt * 2.26);
  m.hunch +=
    ((upright && !m.huddle ? (m.mode === 'chase' ? 0.27 : 0.43) : 0) - m.hunch) * Math.min(dt * 6, 1);
  // Bend from the lower back, then let gravity pull the upper arms down.
  adjustments.Lumbar.rotateX(m.hunch * 0.52);
  bones.Spine.rotateX(m.hunch * 0.48);
  bones.Chest.rotateX(m.hunch * 0.28);
  for (let side of ['L', 'R']) {
    adjustments['Arm' + side].rotateX(-m.hunch * 1.23);
    adjustments['Forearm' + side].rotateX(-0.07 * m.hunch);
  }
  bones.Neck.rotateX(-m.hunch * 0.17);
  bones.Neck.rotateX(-m.hunch * 0.65);
  bones.Head.rotateX(-m.hunch * 0.34);
  if (state === 'play') {
    turnPose();
    seatedPose();
    if (m.huddle > 0) huddlePose(ease(m.huddle));
    else if (!m.fromSeat || m.mode === 'startle') risingPose();
    chargePose(dt);
  }
  if (m.mode === 'scream') adjustments.Jaw.rotateX(0.21 + 0.055 * Math.sin(m.time * 19));
  bones.Spine.rotateZ(-m.lean * 0.75);
  bones.Chest.rotateZ(-m.lean * 0.41);
  bones.Neck.rotateZ(m.lean * 0.42);
  const searching = state === 'play' && m.mode === 'search';
  const scan = searching ? searchYaw(m.time) : 0;
  if (searching) bones.Neck.rotateY(scan * 0.38);
  model.updateMatrixWorld(true);
  if (searching) {
    const h = bones.Head;
    h.getWorldPosition(headPoint);
    aimQ.setFromEuler(new T.Euler(0.085 + 0.09 * Math.sin(m.time * 1.83), m.ang + scan, -0.1 * scan, 'YXZ'));
    h.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ);
    const weight = ease(m.time, 0, 0.4) * (1 - ease(m.time, 6.68, 7.2));
    h.quaternion.slerp(worldQ, weight);
    h.updateMatrixWorld(true);
    return;
  }

  const attention =
    m.mode === 'watch' ||
    m.mode === 'bobHead' ||
    m.mode === 'startle' ||
    m.mode === 'rise' ||
    m.mode === 'scream';
  if (state === 'play' && (attention || m.gaze > 0.015) && !(m.mode === 'act' && m.act === 'lick')) {
    const h = bones.Head;
    h.getWorldPosition(headPoint);
    // Once sight breaks, fade toward the last seen point, never the live player.
    const gazeTarget = m.mode === 'bobHead' ? player : m.mode === 'scream' ? m.last : m.focus;
    const yaw = clamp(diff(angle(headPoint, gazeTarget), m.ang), -1.19, 1.19);
    const pitch = clamp(
      Math.atan2(headPoint.y - (gazeTarget.height ?? 1.6), Math.max(0.14, dist(headPoint, gazeTarget))),
      -0.72,
      0.88,
    );
    aimQ.setFromEuler(
      new THREE.Euler(
        pitch + (m.mode === 'watch' ? 0.13 : 0),
        m.ang + yaw,
        m.mode === 'scream' ? 0.25 * Math.sin(m.time * 24) : -0.09 - m.lean * 0.42,
        'YXZ',
      ),
    );
    h.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ);
    h.quaternion.slerp(worldQ, attention ? 0.98 : m.gaze * 0.92);
    if (m.mode === 'startle' || (m.mode === 'rise' && !m.huddle)) {
      const t = m.time;
      const snap = m.mode === 'rise' ? 1 - ease(t, 0, 0.13) : ease(t, 0.46, 0.57);
      h.rotateZ(m.sign * snap * (1.03 + 0.052 * Math.sin(44 * t)));
      h.rotateX(m.mode === 'rise' ? 0 : 0.2 * ease(t, 0, 0.37) - 0.28 * snap);
    }
    if (m.mode === 'bobHead') {
      const t = m.time;
      const envelope = T.MathUtils.smoothstep(t, 0.27, 0.55) * (1 - T.MathUtils.smoothstep(t, 2.05, 2.37));
      h.rotateX(envelope * (0.47 * Math.sin(t * 32.5) + 0.115 * Math.sin(t * 53)));
      h.rotateZ(0.089 * envelope * Math.sin(t * 19));
    }
    h.updateMatrixWorld(true);
  }
}
