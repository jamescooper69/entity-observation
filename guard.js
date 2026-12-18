// The depth buffer hides the near side of a wall but cannot hide a hand
// emerging out the far side. Reject skin that crosses a solid from the
// creature's side. This runs on the creature alone, including its shadow.
function makeSkinGuard(T, room) {
  const limit = 12;
  const bounds = room.solids.map(
    (o) => new T.Box3(new T.Vector3(o.x0, -0.05, o.z0), new T.Vector3(o.x1, o.bottom ? 1.21 : o.h, o.z1)),
  );
  // Keep the full footprint under a refuge off limits to the creature,
  // including the hollow the player crawls into. Include stacked debris,
  // door frames and other substantial props beyond the navigation boxes.
  for (const b of room.occluders) {
    const size = b.getSize(new T.Vector3());
    if (b.min.y >= 2.92 || size.y < 0.105 || Math.min(size.x, size.z) < 0.096) continue;
    if (bounds.some((o) => o.containsBox(b))) continue;
    bounds.push(b);
  }
  const origin = new T.Vector3(),
    ray = new T.Ray(origin),
    hit = new T.Vector3();
  const nearest = [],
    lo = new Float32Array(3 * limit),
    hi = new Float32Array(3 * limit);
  const count = { value: 0 };
  function update(m, chest) {
    chest.getWorldPosition(origin);
    origin.x = m.x;
    origin.z = m.z;
    nearest.length = 0;
    for (const box of bounds) {
      const { min, max } = box;
      const dx = Math.max(min.x - m.x, 0, m.x - max.x);
      const dz = Math.max(min.z - m.z, 0, m.z - max.z);
      const d = dx * dx + dz * dz;
      if (d > 1.75 * 1.75 || box.containsPoint(origin)) continue;
      box.distanceSq = d;
      nearest.push(box);
    }
    if (nearest.length > limit) nearest.sort((a, b) => a.distanceSq - b.distanceSq);
    count.value = Math.min(nearest.length, limit);
    for (let i = 0; i < count.value; i++) {
      nearest[i].min.toArray(lo, 3 * i);
      nearest[i].max.toArray(hi, 3 * i);
    }
  }
  // Use the same test for scoring footage of a visible head or torso.
  function exposed(point) {
    ray.direction.subVectors(point, origin).normalize();
    const d = origin.distanceToSquared(point);
    for (let i = 0; i < count.value; i++)
      if (ray.intersectBox(nearest[i], hit) && origin.distanceToSquared(hit) <= d) return false;
    return true;
  }
  // Move the actual skinned surface in both the colour and shadow passes.
  // Adjacent columns pull down at different speeds. Fine variation at the
  // vertices makes their edges tear into long thin points without flickering.
  const fall = { value: 0 };
  function patch(shader) {
    Object.assign(shader.uniforms, {
      skinOrigin: { value: origin },
      fallDistance: fall,
      blockCount: count,
      blockLo: { value: lo },
      blockHi: { value: hi },
    });
    shader.vertexShader =
      'varying vec3 skinPoint; uniform float fallDistance;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `if (fallDistance>0.) {
            vec3 p=transformed;
            float bands=sin(26.*p.x+19.*p.z+sin(28.*p.z))*cos(13.*p.x-22.*p.z);
            vec3 h=fract(p*vec3(123.34,81.63,157.71));
            h+=dot(h,h.yzx+19.19);
            float tear=fract((h.x+h.y)*h.z);
            float fringe=smoothstep(.39,.75,length(p.xz));
            float speed=.94+.30*(bands+1.)+tear*tear*1.16+.16*fringe;
            transformed.y-=fallDistance*speed;
          }
          #include <project_vertex>
          skinPoint=(modelMatrix*vec4(transformed,1.)).xyz;`,
      );
    shader.fragmentShader =
      `
      varying vec3 skinPoint;
      uniform vec3 skinOrigin;
      uniform int blockCount;
      uniform vec3 blockLo[${limit}];
      uniform vec3 blockHi[${limit}];
      bool obstructed(){
        vec3 d=skinPoint-skinOrigin;
        vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.00001));
        for(int i=0;i<${limit};i++){
          if(i>=blockCount)break;
          vec3 a=(blockLo[i]-skinOrigin)*inv, b=(blockHi[i]-skinOrigin)*inv;
          vec3 l=min(a,b),h=max(a,b);
          if(max(max(l.x,l.y),max(l.z,0.))<=min(min(h.x,h.y),min(h.z,1.)))return true;
        }
        return false;
      }
    ` +
      shader.fragmentShader.replace(
        /void main\s*\(\s*\)\s*\{/,
        '$&\n if(blockCount>0&&obstructed())discard;',
      );
  }
  function attach(mesh) {
    mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true });
    mesh.material.onBeforeCompile = mesh.customDepthMaterial.onBeforeCompile = patch;
  }
  return { attach, update, exposed, fall };
}
