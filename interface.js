// Front-end state belongs here. The operator name stays in memory for this session.
let operatorName = '',
  volume = 0.83,
  introTime = 0,
  menuTime = 0,
  smileMesh,
  activePanel = 'choices';
function showPanel(id) {
  activePanel = id;
  for (const node of document.querySelectorAll('#menu main > *')) node.hidden = node.id !== id;
  if (id === 'identity') {
    $('#operator').focus();
    $('#operator').select();
  }
  if (id === 'options') $('#volume').focus();
}
function setupInterface() {
  for (const btn of document.querySelectorAll('[data-open]')) btn.onclick = () => showPanel(btn.dataset.open);
  const name = $('#operator');
  name.oninput = () => {
    const clean = (s) =>
      s
        .replace(/[^a-zA-Z]/g, '')
        .toUpperCase()
        .slice(0, 15);
    const caret = clean(name.value.slice(0, name.selectionStart)).length;
    name.value = clean(name.value);
    name.setSelectionRange(caret, caret);
    $('#confirm').disabled = !name.value;
  };
  $('#identity').onsubmit = (e) => {
    e.preventDefault();
    if (!/^[A-Z]{1,15}$/.test(name.value) || !['title', 'end'].includes(state)) return;
    operatorName = name.value;
    label('#badge', operatorName);
    name.blur();
    audioStart();
    introTime = 0;
    state = 'intro';
    $('#identity').inert = true;
  };
  $('#volume').oninput = (e) => {
    volume = Number(e.target.value) / 100;
    $('#level').textContent = e.target.value + '%';
    if (master) master.gain.setTargetAtTime(volume, audio.currentTime, 0.016);
  };
  $('#signal').style.backgroundImage = 'url("' + signalSheet + '")';
}
function openingCard(dt) {
  const t = (introTime += dt);
  $('#fade').style.opacity = ease(t, 0, 0.79);
  $('#present').style.opacity = ease(t, 1.05, 2.86) * (1 - ease(t, 3.91, 5.22));
  if (t < 5.54) return;
  $('#identity').inert = false;
  showPanel('choices');
  reset();
  state = 'terminal';
  $('#hud').hidden = true;
  document.body.className = 'game reading';
  terminal ??= makeTerminal(T);
  terminal.begin();
  $('#fade').style.opacity = 1;
  play('wake', 0.58);
}
// Off-axis curtain wall in the ward. First reveal at two seconds, longer waits later.
let nextPeek = 2;
function resetPortrait() {
  menuTime = 0;
  nextPeek = 2;
  $('#play').textContent = state==='end' && !emptyMenu() ? 'Retry' : 'Play';
  showPanel('choices');
}
function portrait(dt) {
  menuTime += dt;
  const t = menuTime - nextPeek;
  if (t > 4.84) nextPeek = menuTime + rand(5.5, 9.4);
  const amount = ease(t, 0, 1.39) * (1 - ease(t, 3.52, 4.84));
  cam.fov = 35;
  cam.updateProjectionMatrix();
  cam.position.set(2.47 + 0.012 * Math.sin(menuTime * 0.41), 1.72, 5.04);
  cam.lookAt(2.48, 1.84, 2.68);
  cam.rotateY(Math.atan(0.145 * cam.aspect));
  if (!amount || emptyMenu()) {
    model.visible = false;
    return;
  }
  model.visible = true;
  const m = mob;
  Object.assign(m, {
    // The corner post extends back to z=2.845. Leave space for the
    // full forward arc of the hunched head even before the lean starts.
    x: 3.66 - 0.69 * amount,
    z: 1.63,
    ang: -0.2,
    mode: 'portrait',
    lean: -0.94 * amount,
    hunch: 0.43,
    invisible: false,
    breakup: null,
    huddle: 0,
    pivot: null,
  });
  animate('Idle', 0.12);
  updateModel(dt);
  const h = bones.Head;
  h.getWorldPosition(headPoint);
  aimQ.setFromEuler(
    new T.Euler(
      Math.atan2(headPoint.y - cam.position.y, dist(headPoint, cam.position)),
      angle(headPoint, cam.position),
      0.1 * amount,
      'YXZ',
    ),
  );
  h.parent.getWorldQuaternion(worldQ).invert().multiply(aimQ);
  h.quaternion.copy(worldQ);
  const grin = ease(t, 1.44, 2.62) * (1 - ease(t, 3.66, 4.66));
  adjustments.Jaw.rotateX(0.085 * grin);
  smileMesh.morphTargetInfluences[0] = grin;
  h.updateMatrixWorld(true);
}
// Pull the corners of the rig's lip seam up and outward in bind space.
// Keep this on the title mesh only by zeroing its influence on game reset.
function buildGrin(mesh) {
  const geo = mesh.geometry,
    p = geo.attributes.position,
    smile = p.clone();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const edge = ease(Math.abs(x), 0.006, 0.052) * (1 - ease(Math.abs(x), 0.056, 0.093));
    const weight = edge * ease(z, 0.096, 0.157) * (1 - ease(Math.abs(y - 2.434), 0.009, 0.058));
    smile.setXYZ(i, x + Math.sign(x) * 0.022 * weight, y + 0.031 * weight, z - 0.005 * weight);
  }
  geo.morphAttributes.position = [smile];
  mesh.updateMorphTargets();
  mesh.material.morphTargets = true;
  smileMesh = mesh;
}
