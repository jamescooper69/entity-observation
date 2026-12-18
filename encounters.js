// Doorways are finite segments. The normal points in the direction of travel.
// Crossing a boundary elsewhere (for example, behind a wall) doesn't count.
const thresholds = [];
function threshold(axis, plane, center, width) {
  thresholds.push({ axis, plane, center, width, across: axis === 'x' ? 'z' : 'x' });
}
for (const s of [-1, 1]) {
  for (const z of [-9, 0, 9]) threshold('x', s * 12.2, z, 1.6);
  for (const z of [-4.5, 4.5]) threshold('z', z, 20.05 * s, 1.55);
}
threshold('z', 3, 0, 2.8);
threshold('z', 6.2, 0, 2.8);
function areaOf(p) {
  if (Math.abs(p.x) > 12.2)
    return (p.x > 0 ? 'east' : 'west') + (p.z < -4.5 ? 'North' : p.z > 4.5 ? 'South' : 'Middle');
  if (p.z > 6.2) return 'lift';
  if (p.z > 3 && Math.abs(p.x) < 2.8) return 'passage';
  return p.z < -2.7 ? 'rear' : 'ward';
}
function crossing(a, b, gate) {
  const { axis, across, plane, center, width } = gate;
  const travel = b[axis] - a[axis];
  if (Math.abs(travel) < 0.001) return 0;
  const fraction = (plane - a[axis]) / travel;
  if (
    fraction <= 0 ||
    fraction > 1 ||
    Math.abs(a[across] + (b[across] - a[across]) * fraction - center) > width
  )
    return 0;
  return Math.sign(travel);
}
function considerEntry(m, p) {
  if (m.sees || m.invisible || !m.path.length || p.stay < 0.75 || areaOf(m) === p.area || m.entryLock)
    return false;
  let a = m,
    length = 0;
  for (const b of m.path) {
    const segment = dist(a, b);
    for (const gate of thresholds) {
      const dir = crossing(a, b, gate);
      if (!dir) continue;
      const { axis, across, plane, center, width } = gate;
      if (length + segment * Math.abs((plane - a[axis]) / (b[axis] - a[axis])) > 4.65) continue;
      const inner = { [axis]: plane + dir * 0.91, [across]: center };
      if (areaOf(inner) !== p.area) continue;
      // Choose the closer clear jamb, then roll once, even if the path is replanned.
      const edge = m[across] < center ? -1 : 1;
      const options = [edge, -edge]
        .map((side) => {
          const spot = {
            [axis]: plane - dir * 0.92,
            [across]: center + side * (width + 0.105),
            angle: axis === 'x' ? (dir * pi) / 2 : dir > 0 ? 0 : pi,
            act: 'peek',
          };
          if (axis === 'x') spot.side = -side;
          else spot.lateral = -side;
          return spot;
        })
        .filter((s) => clear(s, s, 0.394));
      if (!options.length) continue;
      const s = options[0];
      m.entryLock = { gate, dir, area: p.area };
      if (Math.random() >= 0.6) return false;
      m.entry = {
        spot: s,
        inside: inner,
        previous: m.mode,
        goal: m.path[m.path.length - 1],
        patrolSpot: m.spot,
        act: m.act,
      };
      m.path = route(m, s);
      m.mode = 'jamb';
      m.time = 0;
      return true;
    }
    length += segment;
    if (length > 4.65) break;
    a = b;
  }
  return false;
}
function doorStep(dt) {
  const m = mob,
    p = player,
    entry = m.entry;
  if (!entry) return false;
  const s = entry.spot;
  if (m.mode === 'jamb') {
    if (follow(dt, entry.previous === 'chase') || m.time > 10) {
      if (!faceOnFeet(s.angle, dt, entry.previous === 'chase')) return true;
      m.mode = 'doorPeek';
      m.spot = s;
      m.time = 0;
      m.act = 'peek';
      m.call = 0.7;
      animate('Idle Disturbing', 0.77);
    }
  } else if (m.mode === 'doorPeek') {
    if (m.call <= 0) {
      call([3, 7, 23], 0.52);
      m.call = 4;
    }
    if (m.time > 2.42) {
      m.mode = 'crossing';
      m.time = 0;
      m.path = route(m, entry.inside);
    }
  } else if (m.mode === 'crossing') {
    if (follow(dt, entry.previous === 'chase') || m.time > 6) {
      m.entry = null;
      m.entryLock = null;
      m.spot = entry.patrolSpot;
      m.act = entry.act;
      if (entry.previous === 'chase') chaseAt(m.last, true);
      else {
        m.mode = 'walk';
        m.path = route(m, entry.goal);
        m.time = 0;
      }
    }
  } else {
    m.entry = null;
    return false;
  }
  return true;
}

// Two nearby perpendicular faces define a corner. A long dark wall alone isn't one.
function inCorner(p) {
  let x = false,
    z = false;
  for (const b of room.solids) {
    if (b.h < 1.53 || b.bottom) continue;
    if (p.z > b.z0 - 0.12 && p.z < b.z1 + 0.12 && Math.min(Math.abs(p.x - b.x0), Math.abs(p.x - b.x1)) < 1.58)
      x = true;
    if (p.x > b.x0 - 0.12 && p.x < b.x1 + 0.12 && Math.min(Math.abs(p.z - b.z0), Math.abs(p.z - b.z1)) < 1.58)
      z = true;
    if (x && z) return true;
  }
  return false;
}
function checkCover(dt) {
  const p = player,
    m = mob;
  const area = areaOf(p);
  p.stay = p.area === area ? p.stay + dt : 0;
  p.area = area;
  if (m.entryLock && !m.entry) {
    const { gate, dir, area: target } = m.entryLock;
    const delta = (m[gate.axis] - gate.plane) * dir;
    if (
      delta > 0.23 ||
      delta < -5.4 ||
      target !== area ||
      Math.abs(m[gate.across] - gate.center) > gate.width + 4.8
    )
      m.entryLock = null;
  }
  // Use steady fixture output so a single flicker doesn't remove protection.
  p.safe = !!(p.crouch && !p.hiding && inCorner(p) && room.exposure(p.x, 0.72, p.z) < 0.082);
  if (m.breakup) return;
  if (!p.safe) {
    p.shelter = 0;
    p.rolled = false;
    return;
  }
  p.shelter += dt;
  m.suspicion = 0;
  m.lastSeen = -10;
  // Do not let pursuit continue through the hiding spot during the brief settle time.
  if (m.mode === 'chase' && dist(m, p) < 3) lookAround();
  if (
    !m.invisible &&
    (m.mode === 'walk' || m.mode === 'retreat') &&
    dist(p, m) < 1.6 &&
    m.spot &&
    dist(m.spot, p) < 2.3
  )
    retreat();
  if (p.shelter > 0.52 && !p.rolled && !m.invisible && m.mode !== 'scream' && m.mode !== 'retreat') {
    p.rolled = true;
    if (Math.random() < 0.5) {
      m.entry = null;
      m.entryLock = null;
      m.mode = 'creep';
      m.time = 0;
      m.path = route(m, reachable(p));
      m.hidePoint = { x: p.x, z: p.z };
      m.step = 0.21;
    } else if (['chase', 'watch', 'search', 'inspect', 'startle', 'rise'].includes(m.mode)) lookAround();
  }
}
function retreat() {
  const m = mob;
  const far = room.spots.filter((s) => s.act === 'sit' && dist(s, player) > 6 && dist(s, m) > 4);
  const goal = darkSeat(far, m);
  m.mode = 'retreat';
  m.spot = goal;
  m.path = route(m, goal);
  m.time = 0;
  animate('Chase', 1.52);
}
function cornerStep(dt) {
  const p = player,
    m = mob;
  if (m.mode === 'creep') {
    if (!p.safe) {
      lookAround();
      return true;
    }
    const near = dist(m, p) < 2.68 && clear(m, p, 0, 1.7, 0.68);
    if (near || follow(dt, false, true)) {
      m.time = 0;
      m.mode = 'bobHead';
      m.call = 0.52;
      animate('Idle Disturbing', 1.25);
    } else if (m.time > 55) retreat();
  } else if (m.mode === 'bobHead') {
    if (m.call <= 0) {
      call([3, 23, 24], 0.69);
      m.call = 4;
    }
    if (m.time > 2.42) retreat();
  } else if (m.mode === 'retreat') {
    if (follow(dt, true)) {
      arrive(m.spot, dt);
      m.vanishIn = Math.max(m.vanishIn, 10);
      m.filmed = 0;
    } else if (m.time > 22) patrol();
  } else return false;
  return true;
}
function darkSeat(pool, from, skip = []) {
  const dark = pool.filter((s) => room.exposure(s.x, 0.83, s.z) < 0.09);
  const throats = pool.filter((s) => s.choke);
  const priority =
    throats.length && Math.random() < 0.17 ? throats : dark.filter((s) => !s.choke && inCorner(s));
  return (
    chooseSpot(priority, from, skip, 8) || chooseSpot(dark, from, skip, 7) || chooseSpot(pool, from, [], 7)
  );
}
function soundAllowed(id) {
  const m = mob;
  if (m.mode === 'grab') return false;
  if (m.mode === 'vanishing') return id === 25 || typeof id === 'string';
  if (m.mode === 'act' && m.act === 'lick') return id === 5;
  if (['walk', 'jamb', 'crossing', 'creep', 'retreat', 'inspect', 'chase'].includes(m.mode))
    return id >= 12 && id <= 19;
  return id !== 5;
}
function muteOldCalls(relocating = false) {
  for (const v of voices)
    if (
      (v.spatial || v.mixed) &&
      !v.stopped &&
      ((relocating && v.spatial) || (!v.origin && !soundAllowed(v.id)))
    ) {
      v.stopped = true;
      v.gain.gain.setTargetAtTime(0, audio.currentTime, 0.008);
      v.src.stop(audio.currentTime + 0.035);
    }
}
