/* Added to the valley's page by compare.py, in place of its first requestAnimationFrame(frame).
   __print() is a fingerprint of the 3D scene: a line for every object, with its place, shape, colours and material.
   __picture(look) draws a few frames at fixed times and returns the picture. The page's own frame loop stays off. */
window.__print = () => {
  const hash = (numbers) => {
    let h = 2166136261;
    for (const n of new Uint32Array(new Float32Array(numbers).buffer)) { h ^= n; h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };
  const lines = [];
  const walk = (o, path) => {
    const g = o.geometry, materials = o.material ? [].concat(o.material) : [];
    lines.push([path, o.type, o.visible ? "shown" : "hidden", o.userData.pick || o.userData.asset || "", hash(o.matrixWorld.elements),
      g ? Object.keys(g.attributes).sort().map((k) => `${k} ${g.attributes[k].count} ${hash(g.attributes[k].array)}`).join(", ") : "",
      materials.map((m) => m.type + (m.color ? ` ${m.color.getHexString()}` : "")).join(", ")].join(" | "));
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
window.__ready = true;
