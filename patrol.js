// Choices depend on reachable space and recent visits. The same corner
// may be revisited later, but no run has a prescribed first destination.
function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}
function weighted(items, score) {
  let total = 0,
    result;
  for (const item of items) {
    const w = score(item);
    if (w > 0 && Math.random() * (total += w) < w) result = item;
  }
  return result;
}
// The designer's seat heading is preferred. Check it and adjacent headings
// once against the level, including the space either side of the creature.
function orientSeats() {
  for (const seat of room.spots) {
    if (seat.act !== 'sit') continue;
    const preferred = seat.angle;
    let best = -Infinity;
    for (let i = -12; i < 12; i++) {
      const yaw = preferred + (i * pi) / 12;
      let score = -Math.abs(i) * 0.18;
      for (const offset of [0, -0.46, 0.46]) {
        const a = yaw + offset;
        for (const reach of [1.45, 3.1, 4.8]) {
          const end = { x: seat.x + Math.sin(a) * reach, z: seat.z + Math.cos(a) * reach };
          if (!clear(seat, end, 0.16, 1, 1)) break;
          score += offset === 0 ? 3 : 1;
        }
      }
      if (score > best) {
        best = score;
        seat.angle = yaw;
      }
    }
  }
}
let lastStart;
function startBehindWall(m) {
  const options = [];
  for (const side of [-1, 1]) {
    for (const [offset, z] of [
      [5.18, 1.94],
      [6.87, 1.53],
      [8.64, 0.4],
      [9.75, 2.76],
      [4.36, -5.23],
      [7.35, -3.04],
      [10.42, -0.2],
    ]) {
      const s = { x: side * offset, z, ang: -side * rand(0.65, 2.42) };
      if (!clear(s, s, 0.68) || (lastStart && dist(s, lastStart) < 1.8)) continue;
      // Both shoulders and the leaning head must be occluded from the lift.
      if (
        [10.7, 13.3, 16.02].some((eyeZ) =>
          [-0.88, 0.88].some((dx) => clear({ x: 0, z: eyeZ }, { x: s.x + dx, z }, 0, 1.61, 2)),
        )
      )
        continue;
      options.push(s);
    }
  }
  lastStart = pick(options) || { x: 5.18, z: 1.94, ang: -1.2 };
  Object.assign(m, lastStart, { duration: rand(2.2, 7.8) });
}
function chooseSpot(list, origin, skip = [], scale = 9) {
  return weighted(
    list.filter((s) => !skip.includes(s) && clear(s, s, 0.371)),
    (s) => Math.exp(-dist(origin, s) / scale),
  );
}
function rememberVisit(s) {
  mob.prev = [s, ...mob.prev.filter((other) => other !== s)].slice(0, 5);
}
function walkTo(goal) {
  const m = mob;
  rememberVisit(goal);
  Object.assign(m, {
    spot: goal,
    mode: 'walk',
    path: route(m, goal),
    time: 0,
    call: rand(0.6, 1.3),
    pivot: null,
  });
  animate('Walk', 1.65);
}
function patrol() {
  const m = mob;
  const activities = ['sit', 'idle', 'twitch', 'cry', 'kneel', 'lick', 'peek'];
  const weights = { sit: 4.1, idle: 1.15, twitch: 1.1, cry: 1.1, kneel: 0.85, lick: 0.58, peek: 1.25 };
  const last = m.prev[0]?.act;
  const act = weighted(activities, (a) => {
    if (a === 'lick' && m.prev.some((s) => s.act === 'lick')) return 0;
    if (a === 'peek' && m.sees) return 0;
    return weights[a] * (a === last ? 0.13 : 1);
  });
  const seats = room.spots.filter((s) => s.act === 'sit' && dist(s, m) > 2.4);
  const group = act === 'peek' ? room.peeks : room.spots;
  let goal =
    act === 'sit'
      ? darkSeat(seats, m, m.prev)
      : chooseSpot(
          group.filter((s) => s.act === act && dist(s, m) > 1.7),
          m,
          m.prev,
        );
  if (!goal)
    goal = chooseSpot(
      room.spots.filter((s) => dist(s, m) > 2.5 && s.act !== 'lick'),
      m,
      m.prev,
    );
  walkTo(goal);
}

// Try ordinary floor positions first. Validate clearance and keep a usable
// first leg of travel so a moving relocation never spawns inside a prop.
function randomFloor(center, near, far) {
  for (let i = 0; i < 48; i++) {
    const a = rand(-pi, pi),
      r = rand(near, far);
    const s = { x: center.x + Math.sin(a) * r, z: center.z + Math.cos(a) * r };
    if (Math.abs(s.x) > 23.2 || Math.abs(s.z) > 13.1 || !clear(s, s, 0.78)) continue;
    if (dist(s, player) < 4.4 || dist(s, mob) < 5.2 || mob.prev.some((prev) => dist(prev, s) < 2.2)) continue;
    return s;
  }
}
function walkInvisible() {
  const m = mob;
  const end = randomFloor(m, 5.5, 11.8);
  if (!end) return false;
  // All patrols share arrive(), including the first leg after relocation.
  end.act = 'idle';
  end.angle = angle(m, end);
  const path = route(m, end);
  if (!path.length || !clear(m, path[0], 0.364)) return false;
  Object.assign(m, { path, mode: 'walk', spot: end, time: 0, step: 0.14, pivot: null });
  animate('Walk', 1.55);
  return true;
}
function returnSpot() {
  const m = mob;
  const seats = room.spots.filter(
    (s) =>
      s.act === 'sit' &&
      dist(m, s) > 5 &&
      dist(player, s) > 4.4 &&
      dist(player, s) < 22 &&
      !m.prev.includes(s),
  );
  const moving = Math.random() < 0.62;
  const floor = moving && randomFloor(player, 6, 18);
  return floor || darkSeat(seats, m, m.prev) || randomFloor(player, 6, 20);
}
function poseHeight() {
  return Math.max(
    bones.Head.getWorldPosition(headPoint).y + 0.24,
    bones.Chest.getWorldPosition(point).y + 0.23,
  );
}
// A recovery needs open floor and a clear way out, even if the
// original destination was unreachable. Test again after the delay.
function recoverySpot() {
  const start = randomFloor(player, 7, 19);
  if (!start) return;
  const heading = rand(-pi, pi);
  for (let i = 0; i < 8; i++) {
    const a = heading + i * pi / 4;
    const end = { x: start.x + 3 * Math.sin(a), z: start.z + 3 * Math.cos(a), act: 'idle', angle: a };
    if (dist(end, player) > 4.4 && dist(end, mob) > 4 && clear(start, end, 0.55)) {
      start.exit = end;
      return start;
    }
  }
}
function vanish(recovery = false) {
  const m = mob;
  // Hold the exact pose at the point of disappearance. The source shot
  // spans frames 3461 through 3475 of Entity Video.mp4 (60 fps).
  m.breakup = { recovery, phase: 'sink', wait: rand(3, 6), elapsed: 0, height: poseHeight() };
  m.mode = 'vanishing';
  m.sees = false;
  muteOldCalls(true);
  play(25, 0.9, true);
}

const VANISH_DURATION = 15 / 60;
function advanceVanish(dt) {
  const m = mob,
    transition = m.breakup;
  transition.elapsed += dt;
  if (transition.phase === 'sink') {
    if (transition.elapsed + 1e-8 < VANISH_DURATION) return;
    transition.phase = 'absent';
    transition.elapsed = Math.max(0, transition.elapsed - VANISH_DURATION);
    m.invisible = true;
    return;
  }
  if (transition.phase === 'rise') {
    if (transition.elapsed + 1e-8 >= VANISH_DURATION) m.breakup = null;
    return;
  }
  if (transition.elapsed < transition.wait) return;
  // Sample relative to where the player is now. Never materialize inside
  // someone who crossed the ward during the delay.
  const s = transition.recovery ? recoverySpot() : returnSpot();
  if (!s) return;

  Object.assign(m, {
    breakup: null,
    invisible: true,
    filmed: 0,
    suspicion: 0,
    gaze: 0,
    focus: { x: 0, z: 0, height: 1.6 },
    sees: false,
    lastSeen: -10,
    seenAt: null,
    entry: null,
    entryLock: null,
    lean: 0,
    pivot: null,
    path: [],
    x: s.x,
    z: s.z,
    time: 0,
    call: 0.55,
  });
  rememberVisit(s);
  // Settle the new pose before pulling its surface up through the floor.
  mixer.stopAllAction();
  active = null;
  if (s.exit) {
    Object.assign(m, { tracked: null, approach: null, drive: 0, fromSeat: false, huddle: 0, yawRate: 0 });
    m.ang = s.exit.angle;
    m.step = 0.14;
    walkTo(s.exit);
  } else if (s.act === 'sit') {
    m.ang = s.angle;
    behavior(s);
    m.duration = rand(7, 15);
  } else if (walkInvisible()) {
    m.ang = angle(m, m.path[0]);
  } else {
    m.ang = rand(-pi, pi);
    behavior({ ...s, act: 'idle', angle: m.ang });
  }
  active.stopFading().setEffectiveWeight(1);
  m.call = 0.58;
  m.hunch = m.mode === 'act' && m.act === 'sit' ? 0 : 0.43;
  updateModel(0);
  m.breakup = {
    phase: 'rise',
    elapsed: Math.max(0, transition.elapsed - transition.wait),
    height: poseHeight(),
  };
}
