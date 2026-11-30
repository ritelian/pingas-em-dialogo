/* Câmara e plano de desenho. A mesma transformação serve para pintar e observar. */
(function (root) {
  'use strict';
  function rotate(p, view) {
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    const cx = Math.cos(view.pitch), sx = Math.sin(view.pitch);
    const x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy;
    return { x, y: p.y * cx - z * sx, z: p.y * sx + z * cx };
  }
  function inverse(p, view) {
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    const cx = Math.cos(view.pitch), sx = Math.sin(view.pitch);
    const y = p.y * cx + p.z * sx, z = -p.y * sx + p.z * cx;
    return { x: p.x * cy - z * sy, y, z: p.x * sy + z * cy };
  }
  function transform(point, view) {
    const q = rotate({ x: point.x, y: point.y, z: point.z - (view.depthCenter || 0) }, view);
    const s = view.scale * view.zoom;
    return { x: q.x * s, y: q.y * s - 8, z: q.z * s };
  }
  function cameraDistance(view) { return view.height / 2 / Math.tan(Math.PI / 6); }
  function project(point, view) {
    const q = transform(point, view), camera = cameraDistance(view);
    const factor = camera / Math.max(camera * 0.05, camera - q.z);
    return { x: view.width / 2 + q.x * factor, y: view.height / 2 + q.y * factor,
      z: q.z, factor, visible: q.z < camera * 0.95 };
  }
  function basis(view) {
    return { u: inverse({ x: 1, y: 0, z: 0 }, view),
      v: inverse({ x: 0, y: 1, z: 0 }, view),
      normal: inverse({ x: 0, y: 0, z: 1 }, view) };
  }
  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function unproject(x, y, layerDepth, view) {
    if (![x, y, layerDepth, view.scale, view.zoom].every(Number.isFinite)) return null;
    const s = view.scale * view.zoom;
    if (s <= 0) return null;
    const camera = cameraDistance(view), plane = basis(view);
    const origin = inverse({ x: 0, y: 8 / s, z: camera / s }, view);
    origin.z += view.depthCenter || 0;
    const direction = inverse({ x: (x - view.width / 2) / s, y: (y - view.height / 2) / s, z: -camera / s }, view);
    const anchor = { x: 0, y: 0, z: layerDepth };
    const denominator = dot(direction, plane.normal);
    if (Math.abs(denominator) < 1e-10) return null;
    const distance = dot({ x: anchor.x - origin.x, y: anchor.y - origin.y, z: anchor.z - origin.z }, plane.normal) / denominator;
    if (distance <= 0) return null;
    return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance,
      z: origin.z + direction.z * distance };
  }
  const api = { rotate, inverse, transform, project, basis, unproject, cameraDistance };
  root.EncounterView = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
