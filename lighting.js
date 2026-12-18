// One source per working fixture. Keep a bounded set of shadow maps around the
// observer; only render a map again if the caster or the fixture changed.
function installLights(T, scene, renderer, room) {
  // r128's Phong shader still filters a shadow map outside the light's range.
  // All our fixtures have a finite range, nonzero decay, and opaque Phong receivers.
  // Skip only contributions that are mathematically zero. Keep the original PCF taps.
  const chunks = T.ShaderChunk;
  chunks.lights_pars_begin = chunks.lights_pars_begin.replace(
    'if ( angleCos > spotLight.coneCos )',
    'if ( angleCos > spotLight.coneCos && (spotLight.distance == 0.0 || lightDistance < spotLight.distance) )',
  );
  chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(
    /(getSpotDirectLightIrradiance\( spotLight,[^;]+;)([\s\S]*?RE_Direct\( directLight,[^;]+;)/,
    '$1 if ( directLight.visible && dot(geometry.normal, directLight.direction) > 0.0 ) { $2 }',
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const pool = [];
  for (let n = 0; n < 8; n++) {
    const light = new T.SpotLight(0xffffff, 0);
    light.castShadow = true;
    light.shadow.mapSize.set(768, 768);
    light.shadow.camera.near = 0.09;
    light.shadow.normalBias = 0.013;
    light.shadow.bias = -0.00019;
    light.shadow.radius = 0.66;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    scene.add(light, light.target);
    pool.push({ light, source: null, wasCasting: false });
  }
  // The IR lamp is coaxial with the sensor. Its cone is used only for the
  // camcorder render and visible flash, with a short range for close encounters.
  const infrared = new T.SpotLight(0xe2f6cf, 0, 26, 0.51, 0.44, 1.18);
  scene.add(infrared, infrared.target);
  const dir = new T.Vector3();
  function illuminate(camera, intensity, range = 26) {
    infrared.distance = range;
    infrared.position.copy(camera.position);
    infrared.target.position.copy(camera.position).add(camera.getWorldDirection(dir));
    infrared.intensity = intensity;
  }
  // A conservative sphere includes the hands, the crouched poses and the leaning head.
  // Test against the finite cone, rather than a full cylinder around every lamp.
  const offset = new T.Vector3();
  function touchesCaster(src, pos) {
    offset.set(pos.x, pos.y + 1.21, pos.z).sub(src.origin);
    const axial = offset.dot(src.axis),
      r = 1.89;
    const sq = offset.lengthSq();
    if (sq > (src.range + r) ** 2 || axial < -r) return false;
    const radial = Math.sqrt(Math.max(0, sq - axial * axial));
    return radial * Math.cos(src.cone) - axial * Math.sin(src.cone) <= r;
  }
  // Three r128 accepts a separate scene for the shadow pass. Reference the
  // current world transforms without reparenting the animated rig or doors.
  const casters = new T.Scene();
  const nativeShadows = renderer.shadowMap.render.bind(renderer.shadowMap);
  let rig;
  renderer.shadowMap.render = (shadowLights, world, camera) => {
    if (world !== scene) return nativeShadows(shadowLights, world, camera);
    // Run within Three's render cycle, after skeleton and matrix updates.
    for (const { light, source, wasCasting } of pool) {
      if (!light.shadow.needsUpdate) continue;
      const list = casters.children;
      list.length = 0;
      list.push(source.caster);
      if (wasCasting) list.push(rig);
      if (source.origin.z + source.range >= 13.8) list.push(...room.doors);
      nativeShadows([light], casters, camera);
    }
  };
  let previousLift = -1;
  function update(camera, body, t, flash, menu = false, turn = null) {
    const movingDoors = previousLift !== room.opening;
    previousLift = room.opening;
    rig = body;
    for (const l of room.lamps) {
      l.d = camera.position.distanceTo(l.origin);
      const phase = (t + l.index * 2.315) % 10.7;
      l.mod = l.flaky && phase < 0.54 ? 1 - (0.38 + 0.32 * Math.cos(phase * 25)) * (1 - phase / 0.54) : 1;
      l.bulb.material.color.copy(l.tint).multiplyScalar(l.mod);
    }
    const nearest = room.lamps
      .slice()
      .sort((a, b) => a.d - b.d)
      .slice(0, pool.length);
    const fresh = nearest.filter((l) => !pool.some((slot) => slot.source === l));
    for (const slot of pool) {
      const light = slot.light;
      if (!nearest.includes(slot.source)) {
        const src = (slot.source = fresh.shift());
        light.position.copy(src.origin);
        slot.aim = null;
        light.color.copy(src.tint);
        light.distance = src.range;
        light.angle = src.cone;
        light.penumbra = src.soft;
        light.decay = src.decay;
        light.shadow.needsUpdate = true;
      }
      const src = slot.source;
      const portrait = menu && src.menuAxis;
      // Keep the back wall lit on the way in, then let the open
      // car's ceiling light catch the face as the viewer turns.
      const spill = turn !== null && src.exitAxis;
      let aim = portrait || spill || src.axis;
      if (spill && turn < 1)
        aim = turn === 0 ? src.cabinAxis : src.cabinAxis.clone().lerp(src.exitAxis, turn);
      if (aim !== slot.aim) {
        light.target.position.copy(src.origin).add(aim);
        slot.aim = aim;
        light.shadow.needsUpdate = true;
      }
      light.intensity =
        (portrait ? 2.16 : spill ? 1.48 + turn * room.opening * 0.72 : src.power * src.mod) *
        (1 - T.MathUtils.smoothstep(src.d, 10.2, 15.4));
      const casting = body.visible && (!!portrait || !!spill || touchesCaster(src, body.position));
      if (casting || slot.wasCasting || (movingDoors && src.origin.z + src.range >= 13.8))
        light.shadow.needsUpdate = true;
      slot.wasCasting = casting;
    }
    illuminate(camera, flash * 3.1);
  }
  return { illuminate, update, pool };
}

// Use the fixture cones and the actual room meshes' box bounds to test exposure.
// Sample in world space so visibility doesn't depend on which way the player looks.
function exposureMeter(T, lamps, obstacles) {
  const p = new T.Vector3(),
    v = new T.Vector3(),
    hit = new T.Vector3(),
    ray = new T.Ray();
  for (const l of lamps) l.blockers = obstacles.filter((o) => o.distanceToPoint(l.origin) < l.range);
  return (x, y, z) => {
    p.set(x, y, z);
    let flux = 0;
    for (const l of lamps) {
      const d = v.subVectors(p, l.origin).length();
      if (d >= l.range || d < 0.001) continue;
      v.divideScalar(d);
      const w = T.MathUtils.smoothstep(v.dot(l.axis), Math.cos(l.cone), Math.cos(l.cone * (1 - l.soft)));
      if (!w) continue;
      ray.set(l.origin, v);
      let blocked = false;
      for (const o of l.blockers) {
        if (ray.intersectBox(o, hit) && l.origin.distanceToSquared(hit) < (d - 0.018) ** 2) {
          blocked = true;
          break;
        }
      }
      if (!blocked) flux += w * l.power * (1 - d / l.range) ** l.decay;
    }
    return flux;
  };
}
