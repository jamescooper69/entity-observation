// A single sequence drives the wall display, contextual prompts and world marker.
function startLesson() {
  const q = quarters,
    p = player;
  const lens = [0.97, 1.36, -2.9],
    target = [2.83, 1.456, 3.68],
    lift = [-1.64, 1.46, 3.58];
  const steps = [
    ['Walk', 'Use W A S D to walk around the room.', 'W A S D'],
    ['Wall computer', 'Walk to the mark. Face the T.A.H OS screen.', '', [-2.31, 1.52, -3.1]],
    ['Crouch', 'Press C to crouch. You make less noise when you move low.', 'C'],
    ['Stand up', 'Press C again to stand up.', 'C'],
    ['Peek left', 'Hold Q to look around the left side of a wall.', 'Q'],
    ['Peek right', 'Hold E to peek to the right. Keep your body behind cover.', 'E'],
    ['Run', 'Turn toward the arrow. Hold Shift as you move to the mark.', 'Shift + W', [1.78, 0.24, 1.94]],
    ['Hide', 'Crouch and crawl under the desk. Hide before he sees you.', 'C', [-3.45, 0.44, 0.5]],
    ['Dark corners', 'Crawl out. Stay low in the marked dark corner.', 'C', [-3.69, 0.51, 3.22]],
    ['Stay low', 'You are safe here while you crouch. Stand up to leave.', 'C'],
    ['Camcorder', 'Take the camcorder from the open slot.', 'X', lens],
    [
      'Scan',
      'Face the mark. Start recording. The battery runs down only while you record.',
      'Left click',
      target,
    ],
    ['Zoom', 'Find the rings on the camera. Hold right click to zoom in.', 'Right click', target],
    [
      'Flash',
      'He sees you even when invisible. Flash him to reveal him. He will chase you. Try it on the rings.',
      'F',
      target,
    ],
    ['Record', 'Keep the rings in frame for 3 seconds. Green corners mean the shot counts.', '', target],
    ['Save power', 'Stop recording to save power. You can film in short clips.', 'Left click'],
    ['Go upstairs', 'Film him for 2 minutes in total. Return to the lift. Press X to go up.', 'X', lift],
  ];
  const guide = $('#guide'),
    ping = $('#ping'),
    buttons = $('#buttons');
  const lesson = { tick, action, allows, leaving: false, detected: false };
  let step = -1,
    time = 0,
    age = 0,
    hold = 0,
    run = 0,
    ride = 0,
    from,
    heading,
    pitch,
    previous = '',
    miss = 0;
  const pos = new T.Vector3();
  const mark = () => steps[step]?.[3];
  let walked = 0,
    feedback = 0;
  function allows(code) {
    if (step < 0 || lesson.leaving) return false;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) return true;
    if (feedback) return false;
    if (code === 'KeyC') return step >= 2;
    if (code === 'KeyQ') return step >= 4;
    if (code === 'KeyE') return step >= 5;
    if (code === 'ShiftLeft' || code === 'ShiftRight') return step >= 6;
    if (code === 'KeyX') return step >= 10;
    if (code === 'KeyR') return step >= 11;
    if (code === 'zoom') return step >= 12;
    if (code === 'KeyF') return step >= 13;
    return false;
  }
  function advance() {
    if (feedback) return;
    feedback = 1.43;
    for (const key of ['KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight']) keys.delete(key);
    guide.style.opacity = ping.style.opacity = 0;
    play('switch', 0.15, false, 1.33);
  }
  function introduce() {
    step++;
    age = hold = miss = 0;
    previous = '';
    guide.style.opacity = ping.style.opacity = 0;
    if (step === 0) return;
    const [title, tip] = steps[step];
    const lines = [''];
    for (const word of tip.split(' ')) {
      if (lines.at(-1).length + word.length > 25) lines.push('');
      lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
    }
    if (step === 1) {
      q.screen('boot');
      q.monitor.intensity = 0.44;
      return;
    }
    q.screen(title, lines, pad(step + 1) + ' / ' + steps.length);
    if (step === 10) play('door', 0.24, false, 1.22);
  }
  function aimAt(coords, camera, range, cone) {
    pos.fromArray(coords);
    if (pos.distanceTo(camera.position) > range) return false;
    camera.updateMatrixWorld();
    pos.project(camera);
    return pos.z > 0 && pos.z < 1 && Math.abs(pos.x) < cone && Math.abs(pos.y) < cone;
  }
  function near() {
    const a = mark();
    return a && aimAt(a, cam, 2.03, 0.73) && !p.crouch;
  }
  function rings() {
    return (
      aimAt(target, rig.sensor, 12, 0.82) &&
      cam.position.z < 3.22 &&
      !p.hiding &&
      clear(cam.position, { x: target[0], z: target[2] }, 0, cam.position.y, target[1])
    );
  }
  function action(code) {
    if (!allows(code)) return;
    if (code === 'KeyR' && step >= 11 && step <= 15) {
      setRec(!recording);
      if (step === 15 && !recording) advance();
    }
    if (code === 'KeyF' && step === 13 && recording && rig.raise > 0.87 && rig.flashTime <= 0) {
      rig.flashTime = 1.6;
      play('shutter', 0.47);
      if (rings()) {
        q.plate.visible = true;
        advance();
      } else miss = 1.55;
    }
    if (code !== 'KeyX' || ![10, 16].includes(step) || !near()) return;
    if (step === 10 && age > 0.91) {
      q.camera.visible = false;
      advance();
    } else if (step === 16) {
      lesson.leaving = true;
      $('#lesson').hidden = true;
      rig.raise = rig.burst = rig.flashTime = 0;
      from = cam.position.clone();
      heading = p.yaw;
      pitch = p.pitch;
      keys.clear();
      drag = false;
      play('door', 0.5);
    }
  }
  function prompt() {
    if (step < 0) return;
    let [, tip, key] = steps[step];
    if ((step === 4 || step === 5) && age > 4) tip += ' Step away from the wall if you need space.';
    if (step === 6 && run < 0.55 && Math.hypot(p.x - 1.78, p.z - 1.94) < 1.16)
      tip = 'Run a few steps with Shift held. Then come back to the mark.';
    if (step === 6 && p.crouch) {
      tip = 'Stand up first. Then run to the mark.';
      key = 'C';
    }
    if (step === 7 && p.crouch) {
      tip = 'Move under the desk. If he sees you hide, he can reach you.';
      key = 'W';
    }
    if (step === 8 && p.crouch) {
      tip = 'Stay low. Move to the dark corner.';
      key = 'W';
    }
    if (step === 9 && !p.crouch) tip = 'Standing up ends your cover.';
    if ([10, 16].includes(step)) {
      if (p.crouch) {
        tip = p.hiding ? 'Crawl out from under the desk.' : 'Stand up first.';
        key = p.hiding ? 'W' : 'C';
      } else if (!near()) {
        tip =
          step === 16
            ? 'Film him for 2 minutes. Then come back to the lift. Go to the mark to start.'
            : 'Move closer and look at the camcorder.';
      }
    }
    if (step === 10 && age < 0.91) {
      tip = 'The camera slot is opening.';
      key = '';
    }
    if (step >= 12 && step <= 14 && !recording) {
      tip = 'Raise the camera again and aim at the mark.';
      key = 'Left click';
    }
    if (step >= 11 && step <= 14 && cam.position.z >= 3.22) tip = 'Step back so you can see the rings.';
    if (step === 13 && miss > 0) {
      tip = 'You missed. Aim at the rings and flash again.';
    }
    if (step === 14 && recording && cam.position.z < 3.22 && !locked) {
      tip = 'Aim back at the rings. Only time in the frame counts.';
    }
    if (step === 16 && near()) tip = 'Press X to go up. Film him for 2 minutes. Come back here to leave.';
    if (fallback && key === 'Left click') key = 'R';
    if (p.hiding && step !== 7 && step !== 8) {
      tip = 'Crawl out from under the desk first.';
      key = 'W';
    }
    if (fallback && step < 1) tip += ' Drag to look around.';
    if (previous !== tip + key) {
      previous = tip + key;
      label('#tip', tip);
      buttons.replaceChildren();
      for (const k of step === 0 ? key.split(' ') : key ? key.split(' + ') : []) {
        if (step !== 0 && buttons.children.length) buttons.append(' + ');
        const el = document.createElement('kbd');
        el.textContent = k;
        buttons.append(el);
      }
    }
    const a = mark();
    ping.hidden = !a;
    if (!a) {
      guide.classList.remove('right');
      return;
    }
    cam.updateMatrixWorld();
    pos.fromArray(a).project(cam);
    const behind = pos.z > 1 || pos.z < 0;
    let x = pos.x,
      y = -pos.y;
    if (behind || !Number.isFinite(x + y)) {
      x = diff(p.yaw, angle(p, { x: a[0], z: a[2] })) > 0 ? 2 : -2;
      y = 0;
    }
    const edge = Math.max(1, Math.abs(x) / 0.86, Math.abs(y) / 0.76);
    ping.style.left = 50 + (50 * x) / edge + '%';
    ping.style.top = 50 + (50 * y) / edge + '%';
    ping.classList.toggle('away', edge > 1);
    ping.style.setProperty('--bearing', Math.atan2(y * innerHeight, x * innerWidth) + 'rad');
    const inView = step >= 11 && step <= 14 && recording && rings();
    ping.classList.toggle('quiet', !!inView || ([10, 16].includes(step) && near()));
    label('#ping span', Math.max(1, Math.round(Math.hypot(p.x - a[0], p.z - a[2]))) + ' m');
    guide.classList.toggle(
      'right',
      (x / edge < -0.35 && Math.abs(y / edge) < 0.5) || (step === 10 && near()),
    );
  }
  function inDark() {
    return p.x < -3.04 && p.z > 2.69;
  }
  function tick(dt) {
    if (lesson.leaving) return board(dt);
    time += dt;
    age += dt;
    miss -= dt;
    lesson.ready = true;
    if (step < 0) introduce();
    {
      const count = Math.ceil(dt / 0.04) || 1;
      for (let i = 0; i < count; i++) {
        const x = p.x,
          z = p.z;
        movePlayer(dt / count);
        if (step === 0) walked += Math.hypot(x - p.x, z - p.z);
        if (step === 6 && p.sprint) run += Math.hypot(x - p.x, z - p.z);
      }
    }
    if (step === 10) q.shutter.position.y = ease(age, 0.23, 0.91);
    rig.update(dt);
    lesson.showRings = step >= 11;
    lesson.revealed = step >= 14;
    lesson.detected = step === 13 && recording && rings();
    locked = step === 14 && recording && rig.raise > 0.9 && rings();
    if (feedback > 0) {
      feedback = Math.max(0, feedback - dt);
      if (feedback < 1.15 && feedback > 0.3) {
        guide.classList.add('done');
        label('#tip', 'Well done.');
        if (buttons.children.length) buttons.replaceChildren();
        guide.style.opacity = 1;
      } else if (feedback <= 0.3) guide.style.opacity = 0;
      if (feedback === 0) {
        guide.classList.remove('done');
        introduce();
        prompt();
      }
      return;
    }
    guide.style.opacity = 1;
    ping.style.opacity = age > 0.08 ? 1 : 0;
    if (recording) battery = Math.max(0, battery - dt);
    if (battery === 0) {
      battery = CAPACITY;
      setRec(false);
      if (step === 15) advance();
    }
    if (locked) footage = Math.min(3, footage + dt);
    let test = false,
      seconds = 0.28;
    switch (step) {
      case 0:
        test = walked > 0.95;
        seconds = 0;
        break;
      case 1:
        test = near() && age > 0.55;
        break;
      case 2:
        test = p.crouch && p.height < 0.81;
        break;
      case 3:
        test = !p.crouch && p.height > 1.5;
        break;
      case 4:
        test = p.lean < -0.54;
        break;
      case 5:
        test = p.lean > 0.54;
        break;
      case 6:
        test = run > 0.55 && Math.hypot(p.x - 1.78, p.z - 1.94) < 1.16;
        seconds = 0;
        break;
      case 7:
        test = !!p.hiding;
        break;
      case 8:
        test = p.crouch && inDark();
        seconds = 0.47;
        break;
      case 9:
        test = !p.crouch;
        break;
      case 11:
        test = recording && rig.raise > 0.91;
        seconds = 1;
        break;
      case 12:
        test = recording && zoomed && rings();
        seconds = 0.53;
        break;
      case 14:
        test = footage >= 3;
        seconds = 0;
        break;
    }
    hold = test ? hold + dt : 0;
    if (test && hold >= seconds) return advance();
    prompt();
  }
  function board(dt) {
    const old = ride;
    ride += dt;
    const smooth = (a, b) => ease(ride, a, b);
    const crossed = (t) => ride >= t && old < t;
    q.lift(smooth(0, 1.32) - smooth(4.15, 5.52));
    const walk = smooth(1.21, 4.2),
      turn = smooth(3.29, 4.94);
    const bob = Math.sin(walk * 6 * pi) * Math.sin(walk * pi);
    cam.position.set(
      from.x * (1 - smooth(0.32, 1.92)) + 0.027 * bob,
      1.61 + 0.03 * bob,
      from.z + (6.02 - from.z) * walk,
    );
    cam.rotation.set(
      pitch * (1 - smooth(0, 0.84)) - 0.039 * bob,
      pi + diff(heading, 0) * (1 - smooth(0, 1.03)) + pi * turn,
      0.017 * bob,
      'YXZ',
    );
    if (Math.floor(walk * 6) > Math.floor(ease(old, 1.21, 4.2) * 6))
      play('shoe' + Math.min(5, Math.floor(walk * 6) - 1), 0.21);
    if (crossed(4.15)) play('door', 0.47, false, 0.88);
    if (crossed(5.42)) play('clank', 0.27);
    $('#fade').style.opacity = smooth(5.35, 5.97);
    if (ride >= 6) {
      reset();
      state = 'arrival';
      arrivalTime = 0;

      $('#fade').style.opacity = 1;
      document.body.className = 'game';
    }
  }
  Object.assign(p, { x: -2.361, z: 0.5, pitch: -0.106, yaw: -pi / 2 - 1.89 });
  cam.fov = 71;
  cam.updateProjectionMatrix();
  movePlayer(0);
  $('#hud').hidden = true;
  $('#lesson').hidden = false;
  guide.hidden = false;
  guide.className = '';
  guide.style.opacity = 0;
  ping.hidden = true;
  ping.style.opacity = 0;
  $('#fade').style.opacity = 0;
  introduce();
  prompt();
  lesson.ready = true;
  return lesson;
}
