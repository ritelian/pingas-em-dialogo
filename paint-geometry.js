/* Pinceladas tridimensionais: secção achatada, cristas e pigmentos por vértice.
 * JavaScript puro. A imagem influencia discretamente o relevo e a tonalidade.
 * As faces são fechadas e orientadas para fora; OBJ conserva o volume real.
 */
(function (root) {
  'use strict';

  const PAINT_PALETTES = {
    human: [
      { name: 'Solar', colours: [[255, 212, 89], [244, 170, 50], [238, 112, 43], [255, 185, 66]] },
      { name: 'Coral', colours: [[239, 97, 82], [250, 135, 100], [255, 180, 133], [220, 70, 69]] },
      { name: 'Terra', colours: [[184, 94, 52], [218, 130, 57], [240, 176, 84], [206, 108, 59]] }
    ],
    machine: [
      { name: 'Maré', colours: [[31, 123, 193], [28, 177, 194], [86, 210, 199], [67, 151, 213]] },
      { name: 'Crepúsculo', colours: [[58, 62, 160], [92, 97, 205], [148, 124, 226], [119, 162, 231]] },
      { name: 'Glaciar', colours: [[50, 99, 195], [104, 170, 231], [151, 215, 232], [79, 151, 220]] }
    ]
  };
  const PALETTES = {
    human: PAINT_PALETTES.human.map(palette => palette.colours),
    machine: PAINT_PALETTES.machine.map(palette => palette.colours)
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
  const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const multiply = (a, n) => ({ x: a.x * n, y: a.y * n, z: a.z * n });
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const length = a => Math.hypot(a.x, a.y, a.z);
  const normalise = (a, fallback) => {
    const magnitude = length(a);
    return magnitude > 1e-10 ? multiply(a, 1 / magnitude) : { ...fallback };
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const finitePoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

  function seedFor(value) {
    let seed = 2166136261;
    for (const character of String(value)) {
      seed ^= character.charCodeAt(0);
      seed = Math.imul(seed, 16777619);
    }
    return seed >>> 0;
  }

  function noise(seed, along, lane) {
    const value = Math.sin(seed * 0.00013 + along * 17.719 + lane * 43.117) * 43758.5453;
    return (value - Math.floor(value)) * 2 - 1;
  }

  function paletteAt(palette, t) {
    const position = clamp(t, 0, 1) * (palette.length - 1);
    const index = Math.min(palette.length - 2, Math.floor(position));
    const fraction = position - index;
    return palette[index].map((value, channel) => lerp(value, palette[index + 1][channel], fraction));
  }

  function catmull(p0, p1, p2, p3, t) {
    const result = {}, t2 = t * t, t3 = t2 * t;
    for (const axis of ['x', 'y', 'z']) {
      result[axis] = 0.5 * ((2 * p1[axis]) + (-p0[axis] + p2[axis]) * t +
        (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
        (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3);
    }
    result.pressure = lerp(Number.isFinite(p1.pressure) ? p1.pressure : 0.7,
      Number.isFinite(p2.pressure) ? p2.pressure : 0.7, t);
    return result;
  }

  function smoothPath(path) {
    if (path.length === 1) {
      const point = path[0];
      return [
        { ...point, x: point.x - 0.014, pressure: 0.4 },
        { ...point, pressure: 0.8 },
        { ...point, x: point.x + 0.014, pressure: 0.4 }
      ];
    }
    const dense = [];
    for (let index = 0; index < path.length - 1; index++) {
      const p0 = path[Math.max(0, index - 1)], p1 = path[index];
      const p2 = path[index + 1], p3 = path[Math.min(path.length - 1, index + 2)];
      for (let step = 0; step < 4; step++) {
        dense.push(catmull(p0, p1, p2, p3, step / 4));
      }
    }
    dense.push({ ...path[path.length - 1] });
    const distances = [0];
    for (let index = 1; index < dense.length; index++) {
      distances.push(distances[index - 1] + length(subtract(dense[index], dense[index - 1])));
    }
    const total = distances[distances.length - 1];
    if (total < 1e-7) {return smoothPath([path[0]]);}
    const count = Math.min(60, Math.max(4, Math.ceil(path.length * 1.4), Math.ceil(total / 0.045) + 1));
    const result = [];
    let segment = 1;
    for (let index = 0; index < count; index++) {
      const target = total * index / (count - 1);
      while (segment < distances.length - 1 && distances[segment] < target) {segment++;}
      const a = dense[segment - 1], b = dense[segment];
      const fraction = (target - distances[segment - 1]) / Math.max(1e-12, distances[segment] - distances[segment - 1]);
      result.push({ x: lerp(a.x, b.x, fraction), y: lerp(a.y, b.y, fraction), z: lerp(a.z, b.z, fraction),
        pressure: lerp(Number.isFinite(a.pressure) ? a.pressure : 0.7, Number.isFinite(b.pressure) ? b.pressure : 0.7, fraction) });
    }
    return result;
  }

  function pathsFor(source, points, links) {
    const connected = new Set();
    for (const link of links) {
      if (link.source === source || link.source === undefined) {connected.add(link.a + ':' + link.b);}
    }
    const strokes = new Map();
    for (const point of points) {
      if (point.source !== source || !finitePoint(point)) {continue;}
      const id = point.strokeId === undefined ? point.id : point.strokeId;
      if (!strokes.has(id)) {strokes.set(id, []);}
      strokes.get(id).push(point);
    }
    const paths = [];
    for (const stroke of strokes.values()) {
      let path = [];
      for (const point of stroke) {
        if (path.length && !connected.has(path[path.length - 1].id + ':' + point.id)) {
          paths.push(path);path = [];
        }
        path.push(point);
      }
      if (path.length) {paths.push(path);}
    }
    return paths;
  }

  function buildPaintGeometry(source, points, links, sampleBitmap) {
    const geometry = { gid: '', vertices: [], faces: [], paintFaces: [], vertexColors: [], vertexNormals: [], vertexStrokeIds: [] };
    const paths = pathsFor(source, Array.isArray(points) ? points : [], Array.isArray(links) ? links : []);
    const warm = source === 'human';
    let hash = seedFor(source), currentOpacity = 1, currentStroke = null;

    function appendVertex(position, colour) {
      geometry.vertices.push(position);
      for (let channel = 0; channel < 3; channel++) {
        const value = clamp(colour[channel] / 255, 0, 1);
        geometry.vertexColors.push(value);
        hash = Math.imul(hash ^ Math.round(value * 1023), 16777619);
      }
      geometry.vertexColors.push(currentOpacity);
      geometry.vertexStrokeIds.push(currentStroke);
      for (const axis of ['x', 'y', 'z']) {hash = Math.imul(hash ^ Math.round(position[axis] * 100000), 16777619);}
      return geometry.vertices.length - 1;
    }

    for (const path of paths) {
      const samples = smoothPath(path), metadata = path[0];
      const pair = metadata.pairId === undefined ? metadata.strokeId : metadata.pairId;
      const seed = seedFor(pair + ':' + metadata.strokeId + ':' + source), phase = seed % 6283 / 1000;
      const paletteIndex = Number.isFinite(metadata.paletteIndex) ? clamp(Math.floor(metadata.paletteIndex), 0, 2) : Math.abs(Number.isFinite(Number(pair)) ? Number(pair) : seed) % 3;
      currentOpacity = Number.isFinite(metadata.opacity) ? clamp(metadata.opacity, 0, 1) : 1;
      currentStroke = metadata.strokeId;
      const brushScale = Number.isFinite(metadata.brushScale) ? clamp(metadata.brushScale, 0.2, 1.5) : 1;
      const palette = PALETTES[warm ? 'human' : 'machine'][Math.floor(paletteIndex)];
      const baseWidth = warm ? 0.047 + (seed % 11) * 0.0011 : 0.035 + (seed % 10) * 0.0010;
      const firstVertex = geometry.vertices.length, sectionSize = 12;
      const frames = [];
      let previousNormal = null, previousTangent = { x: 1, y: 0, z: 0 };
      for (let index = 0; index < samples.length; index++) {
        const point = samples[index], before = samples[Math.max(0, index - 1)], after = samples[Math.min(samples.length - 1, index + 1)];
        const tangent = normalise(subtract(after, before), previousTangent);
        const reference = Math.abs(tangent.z) < 0.85 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
        let normal = previousNormal ? subtract(previousNormal, multiply(tangent, dot(previousNormal, tangent))) : cross(reference, tangent);
        normal = normalise(normal, normalise(cross(reference, tangent), { x: 1, y: 0, z: 0 }));
        const binormal = normalise(cross(tangent, normal), { x: 0, y: 0, z: 1 });
        previousNormal = normal;previousTangent = tangent;
        frames.push({ tangent, normal, binormal });
        const t = index / (samples.length - 1), sine = Math.max(0, Math.sin(Math.PI * t));
        const taper = 0.035 + 0.965 * Math.pow(sine, 0.48);
        const irregular = 0.94 + 0.045 * Math.sin(t * 13 + phase) + 0.025 * Math.sin(t * 31 + phase * 1.3);
        const pressure = clamp(Number.isFinite(point.pressure) ? point.pressure : 0.7, 0, 1);
        const halfWidth = baseWidth * brushScale * taper * irregular * (0.82 + pressure * 0.24);
        const thickness = 0.006 * brushScale * (0.18 + 0.82 * Math.pow(sine, 0.6));

        // Nove pontos no topo formam as cristas; três fecham a face inferior.
        for (let lane = 0; lane < sectionSize; lane++) {
          const top = lane < 9, u = top ? -1 + lane / 4 : 1 - (lane - 9);
          const edgeNoise = 1 + noise(seed, index, lane) * 0.018;
          const lateral = u * halfWidth * edgeNoise;
          const selectedPoint = add(point, multiply(normal, lateral));
          let luminance = 0.5;
          if (typeof sampleBitmap === 'function') {
            const sampled = sampleBitmap(selectedPoint.x, selectedPoint.y, t);
            if (Number.isFinite(sampled)) {luminance = clamp(sampled, 0, 1);}
          }
          const imageRelief = 1 + (luminance - 0.5) * 0.32;
          const rounded = Math.sqrt(Math.max(0, 1 - u * u));
          const ridge = Math.cos(4 * Math.PI * u + 0.18 * Math.sin(t * Math.PI * 2 + phase));
          const relief = top ? thickness * (0.65 + 0.50 * rounded + 0.22 * ridge + noise(seed, index, lane) * 0.035) * imageRelief :
            -thickness * (0.38 + 0.20 * rounded) * imageRelief;
          const position = add(selectedPoint, multiply(binormal, relief));
          const gradient = clamp(t + 0.055 * Math.sin(t * Math.PI * 2 + phase) + u * 0.065, 0, 1);
          const colour = paletteAt(palette, gradient);
          const bristle = 0.97 + 0.055 * Math.cos(u * Math.PI * 3 + phase * 0.23) + 0.025 * ridge;
          const tonal = (1 + (luminance - 0.5) * 0.28) * bristle * (top ? 1 : 0.82);
          appendVertex(position, colour.map(value => value * tonal));
        }
        if (index > 0) {
          const previous = firstVertex + (index - 1) * sectionSize, current = firstVertex + index * sectionSize;
          for (let lane = 0; lane < sectionSize; lane++) {
            const nextLane = (lane + 1) % sectionSize;
            const a = previous + lane, b = current + lane, c = current + nextLane, d = previous + nextLane;
            geometry.paintFaces.push([a, b, c, d]);
            geometry.faces.push([a, b, c], [a, c, d]);
          }
        }
      }

      // Uma única posição central fecha cada ponta, sem superfícies duplicadas.
      for (const end of [0, samples.length - 1]) {
        const point = samples[end], centre = appendVertex({ x: point.x, y: point.y, z: point.z }, paletteAt(palette, end === 0 ? 0 : 1));
        const ring = firstVertex + end * sectionSize;
        for (let lane = 0; lane < sectionSize; lane++) {
          const a = ring + lane, b = ring + (lane + 1) % sectionSize;
          const face = end === 0 ? [centre, a, b] : [centre, b, a];
          geometry.faces.push(face);geometry.paintFaces.push(face.slice());
        }
      }
    }

    // Normais por vértice para o desenho WebGL; Canvas2D pode usar a normal de cada face.
    geometry.vertexNormals = geometry.vertices.map(() => ({ x: 0, y: 0, z: 0 }));
    for (const face of geometry.faces) {
      const a = geometry.vertices[face[0]], b = geometry.vertices[face[1]], c = geometry.vertices[face[2]];
      const faceNormal = cross(subtract(b, a), subtract(c, a));
      for (const index of face) {
        const normal = geometry.vertexNormals[index];
        normal.x += faceNormal.x;normal.y += faceNormal.y;normal.z += faceNormal.z;
      }
    }
    geometry.vertexNormals = geometry.vertexNormals.map(normal => normalise(normal, { x: 0, y: 0, z: 1 }));
    geometry.gid = 'paint-' + source + '-' + (hash >>> 0).toString(36);
    return geometry;
  }

  root.PAINT_PALETTES = PAINT_PALETTES;
  root.buildPaintGeometry = buildPaintGeometry;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = buildPaintGeometry;
    module.exports.buildPaintGeometry = buildPaintGeometry;
    module.exports.PAINT_PALETTES = PAINT_PALETTES;
  }
})(globalThis);
