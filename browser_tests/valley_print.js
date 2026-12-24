/* Added to the valley's page by compare.py, in place of its first requestAnimationFrame(frame).
   __print() is a fingerprint of the 3D scene: a line for every object, with its place, shape, colours, material and light.
   __print(true) is the same for comparing two versions of three.js, which build the same shape with slightly different
   numbers: each shape is given as its size and its average colour, and only the settings both versions have are listed.
   __picture(look) draws a few frames at fixed times and returns the picture. The page's own frame loop stays off. */
window.__print = (across) => {
  const SHARED = "alphaTest blending clear color colorWrite combine depthTest depthWrite emissive emissiveIntensity envMap fog fragmentShader gradientMap groundColor intensity map opacity polygonOffset polygonOffsetFactor polygonOffsetUnits reflectivity shininess side size sizeAttenuation specular transparent uniforms vertexColors vertexShader visible".split(" ");
  const LIGHT = Number(THREE.REVISION) >= 155 ? Math.PI : 1; // newer versions count light in a unit π times smaller
  const hash = (numbers) => {
    let h = 2166136261;
    for (const n of new Uint32Array(new Float32Array(numbers).buffer)) { h ^= n; h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };
  /** Every setting that's a number, a yes or no, a word, a colour or a position. Not the ids, which change every time. */
  const settings = (thing, keys = across ? SHARED.filter((k) => thing[k] !== undefined) : Object.keys(thing).sort().filter((k) => !["uuid", "id", "version", "name"].includes(k))) => keys.map((k) => {
    const v = across && k === "intensity" ? thing[k] / LIGHT : thing[k];
    if (v?.isColor) return `${k} ${hash(v.toArray())}`;
    if (v?.isTexture) return `${k} picture ${v.image?.width}x${v.image?.height}`;
    if (v?.toArray) return `${k} ${v.toArray()}`;
    if (k === "uniforms") return `${k} (${((values) => settings(values, Object.keys(values).sort()))(Object.fromEntries(Object.entries(v).map(([name, u]) => [name, u.value])))})`;
    return ["number", "boolean", "string"].includes(typeof v) ? `${k} ${v}` : "";
  }).filter(Boolean).join(" ");
  /** A shape's size, and the average of its colours. */
  const summary = (g) => {
    g.computeBoundingBox();
    const colour = g.attributes.color, sum = [0, 0, 0];
    for (let i = 0; i < (colour?.count ?? 0); i += 1) sum.forEach((_, k) => (sum[k] += colour.array[i * colour.itemSize + k] / colour.count));
    return `size ${g.boundingBox.min.toArray().join(" ")} ${g.boundingBox.max.toArray().join(" ")} colour ${sum.join(" ")}`;
  };
  const lines = [];
  const walk = (o, path) => {
    const g = o.geometry, materials = o.material ? [].concat(o.material) : [];
    lines.push([path, o.type, o.visible ? "shown" : "hidden", o.userData.pick || o.userData.asset || "", hash(o.matrixWorld.elements),
      g && across ? summary(g) : g ? Object.keys(g.attributes).sort().map((k) => `${k} ${g.attributes[k].count} ${hash(g.attributes[k].array)}`)
        .concat(g.index ? `index ${hash(g.index.array)}` : [], `draws ${g.drawRange.start} ${g.drawRange.count}`).join(", ") : "",
      o.isInstancedMesh ? `copies ${o.count} ${hash(o.instanceMatrix.array)} ${o.instanceColor ? hash(o.instanceColor.array) : ""}` : "",
      o.isLight ? settings(o) : "", `shadow ${o.castShadow} ${o.receiveShadow} order ${o.renderOrder}`,
      materials.map((m) => `${m.type} ${settings(m)}`).join(", ")].join(" | "));
    o.children.forEach((c, i) => walk(c, `${path}.${i}`));
  };
  scene.updateMatrixWorld(true);
  walk(scene, "0");
  return lines;
};
window.__picture = (look) => {
  window.requestAnimationFrame = () => 0;
  setLook(look);
  for (let i = 0; i < 6; i += 1) frame(1e6 + i * 33); // far past the real clock, so each step takes the same time every run
  return renderer.domElement.toDataURL("image/png");
};
window.__three = THREE.REVISION;
window.__ready = true;
