/*
 * Pingas em diálogo — Corpo de um encontro | AF3 | Rita Martins
 * p5.js 1.11.3. Pinceladas com geometria 3D projetada em Canvas 2D.
 * Paletas quentes escolhidas pelo humano; paletas frias escolhidas pela máquina.
 * Memória em arrays, bitmap externo e tipografia na composição.
 * Continuação autónoma suave em ecos transitórios; gestos originais preservados.
 * Código desenvolvido com apoio do ChatGPT; ver LEIA_ME.txt.
 */
/*
 * Pingas em diálogo — Corpo de um encontro
 * Núcleo de interação independente do desenho (JavaScript, sem bibliotecas).
 * A escolha de «calma», «energia» ou «tensão» é uma intenção artística declarada.
 * O programa não deteta emoções nem representa um modelo da memória humana.
 */
(function (root) {
  'use strict';

  const LIMITS = Object.freeze({
    pairs: 24, humanPointsPerGesture: 96, machinePointsPerGesture: 64,
    points: 4032, particles: 160, memories: 12, samples: 64, replies: 25,
    repliesPerGesture: 1, machinePointRatio: 0.70, autonomousEchoes: 4,
    echoes: 4, echoPoints: 48, echoLife: 33, echoVisibleLife: 20, echoMaxOpacity: 0.55, echoBrushScale: 0.60
  });
  const TONES = Object.freeze({
    calma:   { delay: 0.72, step: 0.065, jitter: 0.018, depth: 0.68, spread: 0.10, life: 2.7 },
    energia: { delay: 0.28, step: 0.038, jitter: 0.035, depth: 0.95, spread: 0.18, life: 2.0 },
    tensao:  { delay: 0.48, step: 0.052, jitter: 0.055, depth: 0.86, spread: 0.13, life: 2.3 }
  });
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  const copyPosition = point => ({ x: point.x, y: point.y, z: point.z });

  function seedNumber(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {return seed >>> 0;}
    let value = 2166136261;
    for (const char of String(seed)) { value ^= char.charCodeAt(0); value = Math.imul(value, 16777619); }
    return value >>> 0;
  }

  class EncounterModel {
    constructor(seed = 23112026) { this.reset(seed); }

    reset(seed = this.seed) {
      const selectedPalette = Number.isInteger(this.humanPaletteIndex) ? this.humanPaletteIndex : 0;
      const selectedAutonomy = typeof this.autonomyEnabled === 'boolean' ? this.autonomyEnabled : true;
      this.seed = seedNumber(seed);
      this._randomState = this.seed;
      this.time = 0;
      this.revision = 0;
      this.permanentRevision = 0;
      this.echoRevision = 0;
      this.humanPaletteIndex = selectedPalette;
      this.machinePaletteIndex = 0;
      this.autonomyEnabled = selectedAutonomy;
      this.echoes = [];
      this.echoTotal = 0;
      this._nextEchoAt = Infinity;
      this.tone = 'calma';
      this.points = [];
      this.links = [];
      this.particles = [];
      this.gestureCount = 0;
      this.responseCount = 0;
      this.recallCount = 0;
      this.totalHumanPoints = 0;
      this._pointId = 0;
      this._strokeId = 0;
      this._memoryId = 0;
      this._pairId = 0;
      this._pairs = [];
      this._memory = [];
      this._pending = [];
      this._active = null;
      this._lastByStroke = new Map();
      this._lastInput = -1;
      this._lastEmission = -Infinity;
      this._lastEmissionKind = null;
      return this;
    }

    get memoryCount() { return this._memory.length; }
    get pairCount() { return this._pairs.length; }
    get echoCount() { return this.echoes.length; }
    get autonomousActive() { return this._pending.some(reply => reply.kind === 'echo'); }
    get responding() { return this._pending.length > 0; }
    get isDrawing() { return !!this._active; }
    get status() {
      if (this._active) {return 'a receber o gesto';}
      if (this._pending.length) {return 'a completar a pincelada';}
      if (this.time - this._lastEmission < 1.0 && this._lastEmissionKind === 'reply') {return 'a responder';}
      return this.points.length ? 'o encontro permanece' : 'à espera de um gesto';
    }

    _random() {
      // Mulberry32: a mesma semente e a mesma sequência de gestos são reproduzíveis.
      let n = this._randomState += 0x6D2B79F5;
      n = Math.imul(n ^ n >>> 15, n | 1);
      n ^= n + Math.imul(n ^ n >>> 7, n | 61);
      return ((n ^ n >>> 14) >>> 0) / 4294967296;
    }

    setTone(tone) {
      // Aceita a grafia com acento na interface, mantendo a chave interna ASCII.
      if (tone === 'tensão') {tone = 'tensao';}
      if (!Object.prototype.hasOwnProperty.call(TONES, tone)) {return false;}
      this.tone = tone;
      return true;
    }

    setHumanPalette(index) {
      if (!Number.isInteger(index) || index < 0 || index > 2) {return false;}
      this.humanPaletteIndex = index;
      return true;
    }

    setAutonomy(enabled) {
      if (typeof enabled !== 'boolean') {return false;}
      if (enabled && !this.autonomyEnabled) {
        this._nextEchoAt = this.time + 3;
        for (const reply of this._pending) {
          if (reply.kind !== 'echo') {this._nextEchoAt = Math.max(this._nextEchoAt, reply.at + reply.duration + 3);}
        }
      }
      this.autonomyEnabled = enabled;
      return true;
    }

    _chooseMachinePalette(humanPalette) {
      this.machinePaletteIndex = (humanPalette + 1 + Math.floor(this._random() * 3)) % 3;
      return this.machinePaletteIndex;
    }

    _changed(kind) {
      this.revision++;
      if (kind === 'echo') {this.echoRevision++;}
      else {this.permanentRevision++;}
    }

    beginGesture() {
      if (this._active) {this.endGesture();}
      this._active = { id: ++this._strokeId, pairId: null, tone: this.tone, paletteIndex: this.humanPaletteIndex,
        points: [], samples: [], last: null, start: this.time };
      this._lastInput = this.time;
      this._nextEchoAt = this.time + 3;
      return this._active.id;
    }

    _beginPair(stroke) {
      // Só um novo gesto humano pode libertar espaço. A espera nunca apaga pinceladas.
      while (this._pairs.length >= LIMITS.pairs) {
        const oldest = this._pairs.shift();
        this.points = this.points.filter(point => point.pairId !== oldest.id);
        this.links = this.links.filter(link => link.pairId !== oldest.id);
        this.particles = this.particles.filter(particle => particle.pairId !== oldest.id);
        this._pending = this._pending.filter(reply => reply.pairId !== oldest.id);
        this._memory = this._memory.filter(memory => memory.pairId !== oldest.id);
        this._lastByStroke.delete(oldest.humanStrokeId);
        this._lastByStroke.delete(oldest.machineStrokeId);
        this._changed('gesture');
      }
      stroke.pairId = ++this._pairId;
      this._pairs.push({ id: stroke.pairId, humanStrokeId: stroke.id, machineStrokeId: null });
    }

    _shapeActiveStroke(stroke) {
      // Gestos muito longos são amostrados apenas enquanto a pessoa ainda desenha.
      // Depois de terminar, todos os seus pontos ficam estáveis até sair o par inteiro.
      if (stroke.points.length > LIMITS.humanPointsPerGesture) {
        const kept = stroke.points.filter((_, index) => index % 2 === 0 || index === stroke.points.length - 1);
        const keptIds = new Set(kept.map(point => point.id));
        this.points = this.points.filter(point => point.strokeId !== stroke.id || keptIds.has(point.id));
        this.links = this.links.filter(link => link.strokeId !== stroke.id);
        for (let index = 1; index < kept.length; index++) {
          const a = kept[index - 1], b = kept[index];
          if (distance(a, b) <= 0.38) {
            this.links.push({ a: a.id, b: b.id, source: 'human', strokeId: stroke.id,
              pairId: stroke.pairId, weight: Math.min(a.weight, b.weight) });
          }
        }
        stroke.points = kept;
      }
      const count = stroke.points.length;
      for (let index = 0; index < count; index++) {
        const point = stroke.points[index];
        point.u = count > 1 ? index / (count - 1) : 0.5;
        point.pressure = point.weight * (0.38 + 0.62 * Math.pow(Math.sin(Math.PI * point.u), 0.7));
      }
      stroke.samples = stroke.points.map(copyPosition);
    }

    addGesture(input) {
      if (!input || !Number.isFinite(input.x) || !Number.isFinite(input.y)) {return false;}
      if (!this._active) {this.beginGesture();}
      const stroke = this._active;
      const profile = TONES[stroke.tone];
      const x = clamp(input.x, -1, 1);
      const y = clamp(input.y, -1, 1);
      const inputTime = Number.isFinite(input.time) ? input.time : this.time;
      const previous = stroke.last;
      const gap = previous ? Math.hypot(x - previous.x, y - previous.y) : Infinity;
      const elapsed = previous ? clamp(inputTime - previous.inputTime, 1 / 240, 0.25) : 1 / 60;
      this._lastInput = this.time;
      if (previous && gap < 0.022) {return false;}
      if (stroke.pairId === null) {this._beginPair(stroke);}

      const speed = previous ? clamp(gap / elapsed, 0, 4) : 0;
      const phase = stroke.id * 0.61 + this.time * 0.78;
      const nearby = this._nearestMemory(x, y);
      const historyDepth = nearby ? nearby.z * 0.16 : 0;
      const z = clamp(
        profile.depth * (0.35 * Math.sin(x * 2.65 + phase) + 0.20 * Math.cos(y * 3.1 - phase * 0.7))
          + 0.065 * speed * Math.sin(phase + x - y) + historyDepth,
        -0.86, 0.86
      );
      const weight = clamp(0.68 + speed * 0.045 + (nearby ? 0.08 : 0), 0.6, 1);
      const point = this._addPoint({ x, y, z }, stroke.id, 'human', weight, this.time, 'gesture', stroke.tone, stroke.pairId,
        { paletteIndex: stroke.paletteIndex });
      stroke.points.push(point);
      this._shapeActiveStroke(stroke);
      stroke.last = { x, y, z, inputTime };
      this.totalHumanPoints++;
      this._spark(point, 'human', profile.life, this.time);
      return true;
    }

    endGesture() {
      if (!this._active) {return false;}
      const stroke = this._active;
      this._active = null;
      this._lastInput = this.time;
      this._nextEchoAt = this.time + 3;
      if (!stroke.samples.length) {return false;}
      this.gestureCount++;

      const sampleCount = Math.min(stroke.samples.length, LIMITS.samples);
      const samples = [];
      for (let i = 0; i < sampleCount; i++) {
        const index = sampleCount === 1 ? 0 : Math.round(i * (stroke.samples.length - 1) / (sampleCount - 1));
        samples.push(copyPosition(stroke.samples[index]));
      }
      const center = samples.reduce((sum, p) => ({ x: sum.x + p.x / samples.length, y: sum.y + p.y / samples.length }), { x: 0, y: 0 });
      for (const old of this._memory) {
        if (Math.hypot(center.x - old.center.x, center.y - old.center.y) < 0.32) {
          old.strength = Math.min(1.6, old.strength + 0.16);
        }
      }
      const memory = {
        id: ++this._memoryId, pairId: stroke.pairId, samples, center, tone: stroke.tone, paletteIndex: stroke.paletteIndex,
        humanCount: stroke.points.length, answered: false,
        createdAt: this.time, strength: 1, lastRecalled: -Infinity
      };
      this._memory.push(memory);
      if (this._memory.length > LIMITS.memories) {this._memory.shift();}
      this._scheduleReply(memory, this.time + TONES[stroke.tone].delay, false);
      return true;
    }

    _nearestMemory(x, y) {
      let best = null;
      let bestDistance = 0.28;
      for (const memory of this._memory) {
        // Amostras alternadas evitam trabalho excessivo em cada evento de rato.
        for (let index = 0; index < memory.samples.length; index += 3) {
          const sample = memory.samples[index];
          const d = Math.hypot(x - sample.x, y - sample.y);
          if (d < bestDistance) { best = sample; bestDistance = d; }
        }
      }
      return best;
    }

    _scheduleReply(memory, at, replay) {
      // Uma resposta por gesto. A memória só participa quando chega um novo gesto.
      if (replay || memory.answered) {return false;}
      memory.answered = true;
      const count = Math.min(LIMITS.machinePointsPerGesture, Math.floor(memory.humanCount * LIMITS.machinePointRatio));
      if (count < 1) {return false;}
      const profile = TONES[memory.tone];
      const previous = this._memory.filter(other => other.id !== memory.id);
      const partner = previous.length ? previous[previous.length - 1] : null;
      let turning = 0, totalTurning = 0;
      for (let index = 1; index < memory.samples.length - 1; index++) {
        const a = memory.samples[index - 1], b = memory.samples[index], c = memory.samples[index + 1];
        const ax = b.x - a.x, ay = b.y - a.y, bx = c.x - b.x, by = c.y - b.y;
        if (Math.hypot(ax, ay) < 1e-8 || Math.hypot(bx, by) < 1e-8) {continue;}
        const angle = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
        turning += angle;totalTurning += Math.abs(angle);
      }
      // Numa curva clara, a resposta abre para o exterior; um desvio interior
      // próximo do raio da curva faria uma pincelada curta colapsar no centro.
      const dominantCurve = Math.abs(turning) > 0.25 && Math.abs(turning) > totalTurning * 0.35;
      const side = dominantCurve ? -Math.sign(turning) : (memory.id % 2 === 0 ? -1 : 1);
      const samples = [];
      for (let index = 0; index < count; index++) {
        const u = count > 1 ? index / (count - 1) : 0.5;
        // A resposta ocupa cerca de 72% do percurso e cresce ao lado da pincelada.
        const position = (0.14 + u * 0.72) * (memory.samples.length - 1);
        const lower = Math.floor(position), upper = Math.min(memory.samples.length - 1, lower + 1), mix = position - lower;
        const a = memory.samples[lower], b = memory.samples[upper];
        const p = { x: a.x + (b.x - a.x) * mix, y: a.y + (b.y - a.y) * mix, z: a.z + (b.z - a.z) * mix };
        const before = memory.samples[Math.max(0, lower - 1)], after = memory.samples[Math.min(memory.samples.length - 1, upper + 1)];
        const dx = after.x - before.x, dy = after.y - before.y, length = Math.hypot(dx, dy);
        const nx = length > 1e-8 ? -dy / length : Math.cos(memory.id);
        const ny = length > 1e-8 ? dx / length : Math.sin(memory.id);
        const q = partner ? partner.samples[Math.round(u * (partner.samples.length - 1))] : null;
        const hx = q ? (q.x - partner.center.x) * 0.055 : 0;
        const hy = q ? (q.y - partner.center.y) * 0.055 : 0;
        const hz = q ? q.z * 0.045 : 0;
        const lateral = side * (0.15 + profile.spread * (0.30 + 0.25 * Math.sin(Math.PI * u)));
        const jiggle = () => (this._random() - 0.5) * profile.jitter * 0.24;
        samples.push({
          x: clamp(p.x + nx * lateral + hx + jiggle(), -1.30, 1.30),
          y: clamp(p.y + ny * lateral + hy + jiggle(), -1.30, 1.30),
          z: clamp(p.z + side * (0.14 + 0.055 * Math.sin(Math.PI * u)) + hz + jiggle(), -1.20, 1.20),
          u, pressure: 0.72 * (0.38 + 0.62 * Math.pow(Math.sin(Math.PI * u), 0.7))
        });
      }
      // Uma curva exterior pode alongar-se: limitar também o comprimento físico,
      // além do número de pontos, mantém a resposta visualmente complementar.
      const pathLength = path => {
        let total = 0;
        for (let i = 1; i < path.length; i++) {total += distance(path[i - 1], path[i]);}
        return total;
      };
      const budget = pathLength(memory.samples) * 0.82;
      const responseLength = pathLength(samples);
      if (responseLength > budget && budget > 0) {
        const centre = samples.reduce((sum, p) => ({x:sum.x+p.x/samples.length,y:sum.y+p.y/samples.length,z:sum.z+p.z/samples.length}), {x:0,y:0,z:0});
        const factor = budget / responseLength;
        for (const point of samples) {
          point.x=centre.x+(point.x-centre.x)*factor;
          point.y=centre.y+(point.y-centre.y)*factor;
          point.z=centre.z+(point.z-centre.z)*factor;
        }
      }
      const strokeId = ++this._strokeId;
      const paletteIndex = this._chooseMachinePalette(memory.paletteIndex);
      const duration = Math.max(0, (samples.length - 1) * profile.step);
      const pair = this._pairs.find(item => item.id === memory.pairId);
      if (pair) {pair.machineStrokeId = strokeId;}
      this._pending.push({
        strokeId, pairId: memory.pairId, samples, next: 0, at, step: profile.step, duration,
        kind: 'reply', head: null, paletteIndex, opacity: 1, brushScale: 1,
        replay: false, tone: memory.tone, memoryId: memory.id, weight: 0.72
      });
      this._nextEchoAt = Math.max(this._lastInput + 3, at + duration + 3);
      this.responseCount++;
      return true;
    }

    _echoOpacity(echo, now) {
      const age = Math.max(0, now - echo.born);
      const entry = clamp(age / 0.5, 0, 1);
      const visibleLife = Math.min(echo.life, LIMITS.echoVisibleLife);
      const fade = Math.pow(clamp((visibleLife - age) / (visibleLife - 5), 0, 1), 1.25);
      return LIMITS.echoMaxOpacity * entry * entry * (3 - 2 * entry) * fade;
    }

    _removeEcho(strokeId) {
      this.echoes = this.echoes.filter(echo => echo.strokeId !== strokeId);
      this.points = this.points.filter(point => point.strokeId !== strokeId);
      this.links = this.links.filter(link => link.strokeId !== strokeId);
      this.particles = this.particles.filter(particle => particle.strokeId !== strokeId);
      this._pending = this._pending.filter(reply => reply.strokeId !== strokeId);
      this._lastByStroke.delete(strokeId);
      this._changed('echo');
    }

    _scheduleEcho(at) {
      const candidates = this._memory.filter(memory => memory.humanCount >= 3);
      if (!candidates.length) {this._nextEchoAt = Infinity;return null;}
      const recent = Math.min(3, candidates.length);
      const memory = candidates[candidates.length - 1 - Math.floor(this._random() * recent)];
      const count = Math.min(LIMITS.echoPoints, Math.max(12, Math.ceil(memory.humanCount * 0.6)));
      const duration = 2.7 + this._random() * 0.6;
      const cadence = 5 + this._random() * 2;
      const span = 0.37 + this._random() * 0.07;
      const start = 0.08 + this._random() * (0.84 - span);
      const offset = 0.11 + this._random() * 0.065;
      const depth = 0.07 + this._random() * 0.07;
      const phase = this._random() * Math.PI * 2;
      let turning = 0;
      for (let index = 1; index < memory.samples.length - 1; index++) {
        const a = memory.samples[index - 1], b = memory.samples[index], c = memory.samples[index + 1];
        const ax = b.x - a.x, ay = b.y - a.y, bx = c.x - b.x, by = c.y - b.y;
        if (Math.hypot(ax, ay) > 1e-8 && Math.hypot(bx, by) > 1e-8) {
          turning += Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
        }
      }
      const side = Math.abs(turning) > 0.25 ? -Math.sign(turning) : (memory.id % 2 === 0 ? -1 : 1);
      const samples = [];
      for (let index = 0; index < count; index++) {
        const u = index / (count - 1), position = (start + span * u) * (memory.samples.length - 1);
        const lower = Math.floor(position), upper = Math.min(memory.samples.length - 1, lower + 1), mix = position - lower;
        const a = memory.samples[lower], b = memory.samples[upper];
        const before = memory.samples[Math.max(0, lower - 1)], after = memory.samples[Math.min(memory.samples.length - 1, upper + 1)];
        const dx = after.x - before.x, dy = after.y - before.y, magnitude = Math.hypot(dx, dy);
        const nx = magnitude > 1e-8 ? -dy / magnitude : Math.cos(phase);
        const ny = magnitude > 1e-8 ? dx / magnitude : Math.sin(phase);
        const lateral = side * (offset + 0.018 * Math.sin(Math.PI * u + phase));
        samples.push({
          x: clamp(a.x + (b.x - a.x) * mix + nx * lateral, -1.30, 1.30),
          y: clamp(a.y + (b.y - a.y) * mix + ny * lateral, -1.30, 1.30),
          z: clamp(a.z + (b.z - a.z) * mix + side * depth + 0.025 * Math.sin(Math.PI * u + phase), -1.20, 1.20),
          u, pressure: 0.68 * (0.38 + 0.62 * Math.pow(Math.sin(Math.PI * u), 0.7))
        });
      }
      const pathLength = path => {
        let result = 0;
        for (let index = 1; index < path.length; index++) {result += distance(path[index - 1], path[index]);}
        return result;
      };
      const sourceLength = pathLength(memory.samples), budget = sourceLength * 0.43, actualLength = pathLength(samples);
      if (actualLength > budget && budget > 0) {
        const centre = samples.reduce((sum, point) => ({x:sum.x+point.x/samples.length,y:sum.y+point.y/samples.length,z:sum.z+point.z/samples.length}), {x:0,y:0,z:0});
        const factor = budget / actualLength;
        for (const point of samples) {
          point.x = centre.x + (point.x - centre.x) * factor;
          point.y = centre.y + (point.y - centre.y) * factor;
          point.z = centre.z + (point.z - centre.z) * factor;
        }
      }
      // Apenas ecos substituem outros ecos; esta reserva não toca nos 24 pares.
      while (this.echoes.length >= LIMITS.echoes) {this._removeEcho(this.echoes[0].strokeId);}
      const strokeId = ++this._strokeId, paletteIndex = this._chooseMachinePalette(memory.paletteIndex);
      const echo = { strokeId, echoId: strokeId, memoryId: memory.id, paletteIndex,
        born: at, life: LIMITS.echoLife, visibleLife: LIMITS.echoVisibleLife, expiresAt: at + LIMITS.echoLife, opacity: 0,
        brushScale: LIMITS.echoBrushScale, duration, cadence, sourceLength, lengthBudget: budget };
      this.echoes.push(echo);this.echoTotal++;this._changed('echo');
      const reply = { strokeId, pairId: null, samples, next: 0, at, duration, step: duration / (count - 1),
        kind: 'echo', head: null, paletteIndex, opacity: 0, brushScale: LIMITS.echoBrushScale,
        replay: false, tone: memory.tone, memoryId: memory.id, weight: 0.68 };
      this._pending.push(reply);
      this._nextEchoAt = at + cadence;
      return reply;
    }

    _appendMachinePoint(reply, position, index, born) {
      const echo = reply.kind === 'echo' ? this.echoes.find(item => item.strokeId === reply.strokeId) : null;
      return this._addPoint(position, reply.strokeId, 'machine', reply.weight, born, reply.kind, reply.tone, reply.pairId, {
        paletteIndex: reply.paletteIndex, opacity: echo ? this._echoOpacity(echo, this.time) : 1,
        brushScale: reply.brushScale, echoId: echo ? reply.strokeId : null,
        connectToPrevious: index > 0 && distance(reply.samples[index - 1], reply.samples[index]) <= 0.38
      });
    }

    _moveMachineHead(point, position) {
      if (distance(point, position) < 1e-12 && Math.abs(point.u - position.u) < 1e-12) {return;}
      point.x = position.x;point.y = position.y;point.z = position.z;
      point.u = position.u;point.pressure = position.pressure;
      this._changed(point.kind);
    }

    _advanceReply(reply, now) {
      while (reply.next < reply.samples.length && now + 1e-9 >= reply.at + reply.next * reply.step) {
        const due = reply.at + reply.next * reply.step, position = reply.samples[reply.next];
        let point;
        if (reply.head) {
          point = reply.head;this._moveMachineHead(point, position);reply.head = null;
        } else {point = this._appendMachinePoint(reply, position, reply.next, due);}
        if (reply.kind !== 'echo') {this._spark(point, 'machine', TONES[reply.tone].life, due);}
        reply.next++;
      }
      // A última posição avança em cada update, mesmo entre duas amostras fixas.
      if (reply.next > 0 && reply.next < reply.samples.length) {
        const a = reply.samples[reply.next - 1], b = reply.samples[reply.next];
        const fraction = clamp((now - (reply.at + (reply.next - 1) * reply.step)) / reply.step, 0, 1);
        if (fraction > 1e-8) {
          const position = {x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction,z:a.z+(b.z-a.z)*fraction,
            u:a.u+(b.u-a.u)*fraction,pressure:a.pressure+(b.pressure-a.pressure)*fraction};
          if (reply.head) {this._moveMachineHead(reply.head, position);}
          else {reply.head = this._appendMachinePoint(reply, position, reply.next, reply.at + reply.next * reply.step);}
        }
      }
      if (reply.next === reply.samples.length && reply.kind !== 'echo') {
        this._nextEchoAt = Math.max(this._nextEchoAt, reply.at + reply.duration + 3, this._lastInput + 3);
      }
    }

    _addPoint(position, strokeId, source, weight, born, kind, tone, pairId, paint = {}) {
      const point = {
        id: ++this._pointId, strokeId, pairId, source, kind, tone,
        x: position.x, y: position.y, z: position.z,
        weight, pressure: Number.isFinite(position.pressure) ? position.pressure : weight,
        u: Number.isFinite(position.u) ? position.u : 0.5,
        paletteIndex: Number.isInteger(paint.paletteIndex) ? paint.paletteIndex : 0,
        opacity: Number.isFinite(paint.opacity) ? paint.opacity : 1,
        brushScale: Number.isFinite(paint.brushScale) ? paint.brushScale : 1,
        echoId: paint.echoId === undefined ? null : paint.echoId,
        born, age: Math.max(0, this.time - born)
      };
      this.points.push(point);
      this._changed(kind);
      const previous = this._lastByStroke.get(strokeId);
      if (previous && paint.connectToPrevious !== false && distance(previous, point) <= 0.38) {
        this.links.push({ a: previous.id, b: point.id, source, strokeId, pairId, weight: Math.min(previous.weight, weight) });
      }
      this._lastByStroke.set(strokeId, point);
      this._lastEmission = born;
      this._lastEmissionKind = kind;
      return point;
    }

    _spark(point, source, life, born) {
      // As partículas não consomem o gerador que escolhe as próximas pinceladas.
      const noise = offset => {
        const value = Math.sin(point.id * 17.719 + this.seed * 0.00013 + offset * 43.117) * 43758.5453;
        return value - Math.floor(value);
      };
      const angle = noise(1) * Math.PI * 2;
      const magnitude = 0.025 + noise(2) * 0.035;
      this.particles.push({
        id: point.id, strokeId: point.strokeId, pairId: point.pairId, source, tone: point.tone,
        x: point.x, y: point.y, z: point.z,
        origin: copyPosition(point),
        vx: Math.cos(angle) * magnitude, vy: Math.sin(angle) * magnitude,
        vz: (noise(3) - 0.5) * 0.07,
        born, age: Math.max(0, this.time - born), life, alpha: 1, weight: point.weight
      });
      if (this.particles.length > LIMITS.particles) {this.particles.splice(0, this.particles.length - LIMITS.particles);}
    }

    update(dt) {
      if (!Number.isFinite(dt) || dt <= 0) {return;}
      // Unidade: segundos. Os deslocamentos não dependem do número de frames.
      this.time += dt;
      const now = this.time;
      for (const point of this.points) {point.age = Math.max(0, now - point.born);}

      for (const reply of this._pending) {this._advanceReply(reply, now);}
      this._pending = this._pending.filter(reply => reply.next < reply.samples.length);

      if (this.autonomyEnabled && !this._active && this._memory.length && !this._pending.some(reply => reply.kind !== 'echo')) {
        while (now + 1e-9 >= this._nextEchoAt) {
          const echo = this._scheduleEcho(Math.max(this._nextEchoAt, this._lastInput + 3));
          if (!echo) {break;}
          this._advanceReply(echo, now);
        }
        this._pending = this._pending.filter(reply => reply.next < reply.samples.length);
      }
      const expired = this.echoes.filter(echo => now >= echo.expiresAt).map(echo => echo.strokeId);
      for (const strokeId of expired) {this._removeEcho(strokeId);}
      const opacityByStroke = new Map();
      for (const echo of this.echoes) {
        echo.opacity = this._echoOpacity(echo, now);opacityByStroke.set(echo.strokeId, echo.opacity);
      }
      // O compositor lê esta transparência; só posições/cores alteram as revisões de geometria.
      for (const point of this.points) {
        point.age = Math.max(0, now - point.born);
        if (point.kind === 'echo') {point.opacity = opacityByStroke.get(point.strokeId) || 0;}
      }

      // Movimento analítico: duas taxas de desenho mostram a mesma trajetória à mesma idade.
      this.particles = this.particles.filter(p => now - p.born < p.life);
      for (const particle of this.particles) {
        particle.age = Math.max(0, now - particle.born);
        const drift = 1 - Math.exp(-1.4 * particle.age);
        particle.x = particle.origin.x + particle.vx * drift;
        particle.y = particle.origin.y + particle.vy * drift;
        particle.z = particle.origin.z + particle.vz * drift;
        particle.alpha = Math.pow(Math.max(0, 1 - particle.age / particle.life), 1.4);
      }
    }

    clearMemory() {
      this._memory = [];
      this._pending = [];
      this._nextEchoAt = Infinity;
      return this;
    }

    snapshot() {
      return {
        seed: this.seed, time: this.time, revision: this.revision,
        permanentRevision: this.permanentRevision, echoRevision: this.echoRevision, tone: this.tone, status: this.status,
        humanPaletteIndex: this.humanPaletteIndex, machinePaletteIndex: this.machinePaletteIndex,
        autonomyEnabled: this.autonomyEnabled, autonomousActive: this.autonomousActive,
        echoCount: this.echoCount, echoTotal: this.echoTotal,
        memoryCount: this.memoryCount, pairCount: this.pairCount, gestureCount: this.gestureCount,
        responseCount: this.responseCount, recallCount: this.recallCount,
        totalHumanPoints: this.totalHumanPoints, responding: this.responding,
        isDrawing: this.isDrawing,
        points: this.points.map(p => ({ ...p })),
        links: this.links.map(link => ({ ...link })),
        particles: this.particles.map(p => ({ ...p, origin: { ...p.origin } })),
        pairs: this._pairs.map(pair => ({ ...pair })),
        echoes: this.echoes.map(echo => ({ ...echo })),
        limits: { ...LIMITS },
        retention: '24 pares permanentes; só novos gestos retiram pares antigos; até 4 ecos separados, efémeros, com vida de 33 s'
      };
    }
  }

  EncounterModel.LIMITS = LIMITS;
  EncounterModel.TONES = TONES;
  if (typeof module !== 'undefined' && module.exports) {module.exports = EncounterModel;}
  if (root) {root.EncounterModel = EncounterModel;}
})(typeof globalThis !== 'undefined' ? globalThis : this);


/* Duas vozes na composição. Cada frase conserva a posição da pincelada que a originou. */
(function(root){
  'use strict';
  class ImageMemoryState {
    constructor(){this.reset();}
    reset(){
      this.time=0;
      this.memoryWords=[];
      this._lastPointId=-1;
      this._lastStroke={human:null,machine:null};
      return this;
    }
    update(dt,points,imageWidth,imageHeight){
      if(Number.isFinite(dt)&&dt>0){this.time+=dt;}
      for(const word of this.memoryWords){
        word.age=this.time-word.born;
        word.alpha=.34+.56*Math.exp(-word.age/8);
      }
      if(!imageWidth||!imageHeight){return this;}
      for(const point of points){
        if(point.id<=this._lastPointId){continue;}
        this._lastPointId=point.id;
        if(point.kind!=='gesture'&&point.kind!=='reply'&&point.kind!=='echo'){continue;}
        if(this._lastStroke[point.source]===point.strokeId){continue;}
        this._lastStroke[point.source]=point.strokeId;
        this.memoryWords=this.memoryWords.filter(word=>word.source!==point.source);
        this.memoryWords.push({
          pointId:point.id,strokeId:point.strokeId,pairId:point.pairId,
          source:point.source,kind:point.kind,x:point.x,y:point.y,z:point.z,
          text:point.source==='human'?'deixo uma marca':point.kind==='echo'?'recordo o teu gesto':'respondo ao gesto',
          born:this.time,age:0,alpha:.9
        });
      }
      return this;
    }
  }
  root.ImageMemoryState=ImageMemoryState;
  if(typeof module!=='undefined'&&module.exports){module.exports=ImageMemoryState;}
})(globalThis);


/*
 * Entradas determinísticas para a demonstração «Vento em seis gestos».
 * São seis gestos do participante simulado, não geometria pré-desenhada.
 * Cada curva Bézier cúbica usa quatro pontos normalizados entre -1 e 1.
 * O centro fica aberto; os gestos variam de comprimento e não fecham elipses.
 * Duração e pausa em segundos. O renderer decide espessura, cor e profundidade.
 */
(function (root) {
  'use strict';
  const PAINT_DEMO_SCENE = [
    {
      name: 'ascensão larga', duration: 1.30, pause: 0.35,
      controlPoints: [
        { x: -0.82, y: 0.57 }, { x: -0.72, y: -0.18 },
        { x: 0.06, y: -0.83 }, { x: 0.58, y: -0.53 }
      ]
    },
    {
      name: 'vento exterior', duration: 1.25, pause: 0.40,
      controlPoints: [
        { x: 0.17, y: -0.76 }, { x: 0.86, y: -0.80 },
        { x: 0.96, y: 0.20 }, { x: 0.46, y: 0.64 }
      ]
    },
    {
      name: 'retorno inferior', duration: 1.20, pause: 0.35,
      controlPoints: [
        { x: 0.69, y: 0.48 }, { x: 0.28, y: 0.95 },
        { x: -0.47, y: 0.77 }, { x: -0.60, y: 0.27 }
      ]
    },
    {
      name: 'curva interior', duration: 1.15, pause: 0.40,
      controlPoints: [
        { x: -0.47, y: 0.23 }, { x: -0.42, y: -0.43 },
        { x: 0.48, y: -0.49 }, { x: 0.36, y: 0.08 }
      ]
    },
    {
      name: 'contraponto breve', duration: 1.05, pause: 0.35,
      controlPoints: [
        { x: 0.23, y: 0.39 }, { x: -0.04, y: 0.61 },
        { x: -0.37, y: 0.41 }, { x: -0.27, y: 0.10 }
      ]
    },
    {
      name: 'sopro no alto', duration: 1.00, pause: 0.50,
      controlPoints: [
        { x: -0.58, y: -0.58 }, { x: -0.29, y: -0.79 },
        { x: 0.03, y: -0.68 }, { x: 0.12, y: -0.52 }
      ]
    }
  ];

  // Apenas interpola a entrada do rato; as respostas vêm do modelo real.
  function samplePaintDemoGesture(gesture, progress) {
    const t = Math.max(0, Math.min(1, progress)), u = 1 - t;
    const [a, b, c, d] = gesture.controlPoints;
    return {
      x: u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*d.x,
      y: u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*d.y
    };
  }

  root.PAINT_DEMO_SCENE = PAINT_DEMO_SCENE;
  root.samplePaintDemoGesture = samplePaintDemoGesture;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PAINT_DEMO_SCENE, samplePaintDemoGesture };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);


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


/*
 * AF3 — Pingas em diálogo: Corpo de um encontro
 * Conceito e percurso: Rita Martins. Desenvolvimento com apoio de IA.
 * Pinceladas com geometria XYZ, projeção 3D e cor por vértice, desenhadas com p5.js.
 * A memória do gesto influencia a resposta seguinte; cada encontro pode repousar.
 */
let encounter,sculptureCanvas,sculptureUi,imageMemory;
let interactionMode='create',isPaused=false,dragging=false;
let viewYaw=0,viewPitch=0,viewZoom=1,lastViewYaw=.48,lastViewPitch=-.20;
let dragX=0,dragY=0,sceneScale=180,renderBackend='software';
let cachedRevision=-1,cachedEchoRevision='',meshHuman=null,meshMachine=null,meshEcho=null;
let geometryCache={human:'',machine:'',echo:''};
let softwareMeshCache={key:'',faces:[]},echoMeshCache={key:'',faces:[]};
let demo=null;
let memoryBitmap=null,memoryBitmapPreview=null,memoryBitmapSamples=null;
let memoryImageRequest=0,bitmapRevision=0,bitmapSampleCount=0;
let memoryLayer=null,paintScene=null,paperLayer=null,echoScene=null;

function setup(){
  pixelDensity(Math.min(window.devicePixelRatio||1,1.5));
  sculptureCanvas=createCanvas(windowWidth,windowHeight,P2D);
  sculptureCanvas.elt.setAttribute('aria-label','Pintura no espaço. Arrasta para pintar e larga o rato para receber uma resposta.');
  sculptureCanvas.elt.style.touchAction='none';
  encounter=new EncounterModel(23112026);
  imageMemory=new ImageMemoryState();
  createInterface();installPointerControls();createMemoryLayer();
  loadMemoryImage(window.ENCOUNTER_IMAGE||'memoria.png');
  frameRate(30);
}

function createInterface(){
  const paletteButtons=PAINT_PALETTES.human.map((palette,index)=>`<button type="button" class="palette-choice" id="encounter-palette-${index}" aria-pressed="${index===0}" aria-label="Paleta ${palette.name}"><i style="background:${paletteGradient(palette)}"></i>${palette.name}</button>`).join('');
  const style=document.createElement('style');
  style.textContent=`
    html,body{margin:0;padding:0;overflow:hidden;overscroll-behavior:none;background:#f2eee5;color:#2d3540;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    canvas{display:block}
    #encounter-ui{position:fixed;inset:0;pointer-events:none;z-index:10}
    #encounter-ui *{box-sizing:border-box}
    #encounter-ui header{position:absolute;top:27px;left:34px;right:34px;display:flex;justify-content:space-between;gap:24px;align-items:flex-start}
    #encounter-ui .overline{font-size:10px;letter-spacing:.23em;text-transform:uppercase;color:#7d817b;margin:0 0 10px}
    #encounter-ui h1{font-family:Georgia,"Times New Roman",serif;font-size:clamp(25px,3.5vw,42px);font-weight:400;letter-spacing:-.04em;line-height:1.12;margin:0;color:#28344a}
    #encounter-ui .subtitle{font-size:12px;line-height:1.6;color:#7e8079;margin:10px 0 0;max-width:420px}
    #encounter-ui .legend{display:flex;gap:18px;flex-wrap:wrap;font-size:10px;color:#777d80;margin-top:7px}
    #encounter-ui .legend span{display:flex;align-items:center;gap:7px;white-space:nowrap}
    #encounter-ui .swatch{width:29px;height:5px;border-radius:5px;background:linear-gradient(90deg,#d36338,#f2b54c,#ffdd7c);transform:rotate(-5deg)}
    #encounter-ui .swatch.machine{background:linear-gradient(90deg,#444cb4,#468ecb,#77c7c7)}
    #encounter-ui .palette-panel{pointer-events:auto;display:grid;justify-items:end;gap:12px;max-width:350px}
    #encounter-ui .palette-picker{display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end}
    #encounter-ui .palette-label{font-size:10px;color:#8a8376;margin-right:3px}
    #encounter-ui .palette-choice{display:flex;align-items:center;gap:6px;padding:6px 8px;min-height:31px;font-size:10px;background:#f8f5ed;border:1px solid #e2ddd2;color:#746c60}
    #encounter-ui .palette-choice i{display:block;width:28px;height:8px;border-radius:5px}
    #encounter-ui .palette-choice[aria-pressed=true]{background:#fffaf0;color:#674e32;border-color:#ae9270;box-shadow:0 0 0 1px #ae927022}
    #encounter-ui input[type=checkbox]{accent-color:#597b9d;width:15px;height:15px}

    #encounter-ui .toolbar{pointer-events:auto;position:absolute;left:24px;right:24px;bottom:23px;max-width:850px;margin:auto;padding:10px 12px;border:1px solid #ddd9cf;background:rgba(251,249,243,.94);border-radius:15px;box-shadow:0 8px 30px #4c403212;backdrop-filter:blur(12px)}
    #encounter-ui .controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    #encounter-ui .group{display:flex;align-items:center;gap:4px}
    #encounter-ui .modes{padding:3px;background:#eae7de;border-radius:10px}
    #encounter-ui button,#encounter-ui select,#encounter-ui summary{font:inherit;font-size:12px;min-height:37px;border:0;border-radius:7px;background:transparent;color:#606c75;padding:9px 13px;cursor:pointer;list-style:none;white-space:nowrap}
    #encounter-ui summary::-webkit-details-marker{display:none}
    #encounter-ui button:hover,#encounter-ui summary:hover{background:#e9e7de;color:#29374a}
    #encounter-ui button[aria-pressed=true]{background:#34485c;color:#fcfaf3}
    #encounter-ui button:focus-visible,#encounter-ui summary:focus-visible,#encounter-ui select:focus-visible{outline:2px solid #5a84aa;outline-offset:3px}
    #encounter-ui .actions{display:flex;align-items:center;gap:3px;flex-wrap:wrap}
    #encounter-ui details{position:relative}
    #encounter-ui .options{position:absolute;bottom:calc(100% + 16px);right:0;width:228px;padding:12px;background:#fcfaf5;border:1px solid #ddd9cf;border-radius:12px;box-shadow:0 10px 30px #352b2915;display:grid;gap:4px}
    #encounter-ui .options button{text-align:left}
    #encounter-ui .options label{font-size:11px;color:#7e827b;padding:5px;display:flex;align-items:center;justify-content:space-between}
    #encounter-ui select{background:#eeece4;font-size:11px;max-width:124px}
    #encounter-ui .help{font-size:10px;color:#8b8d85;text-align:center;margin:8px 0 1px;line-height:1.5}
    #encounter-ui .status{position:absolute;bottom:calc(100% + 14px);left:4px;font-size:10px;letter-spacing:.025em;color:#7f827c;line-height:1.5;max-width:65%}
    #encounter-ui .toast{position:absolute;bottom:calc(100% + 14px);right:4px;font-size:11px;text-align:right;color:#937246;line-height:1.5;max-width:45%}
    #encounter-ui .start-note{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);text-align:center;width:310px;max-width:80%;color:#8c918d;font-size:12px;line-height:1.9}
    #encounter-ui .start-note strong{font-family:Georgia,serif;font-style:italic;font-size:24px;font-weight:400;color:#6d7e89;display:block;margin-bottom:12px}
    #encounter-ui .demo-notice{position:absolute;top:140px;left:50%;transform:translateX(-50%);width:max-content;max-width:90%;padding:8px 13px;border:1px solid #ded9cb;border-radius:9px;background:#fbf8ef;font-size:11px;color:#797c72;text-align:center}
    #encounter-ui [hidden]{display:none!important}
    @media(max-width:660px){#encounter-ui header{top:20px;left:20px;right:20px;display:block}#encounter-ui .subtitle{display:none}#encounter-ui .legend{margin-top:12px}#encounter-ui .palette-panel{margin-top:4px;justify-items:start;gap:8px;max-width:100%}#encounter-ui .palette-picker{justify-content:flex-start}#encounter-ui .palette-choice{font-size:10px;min-height:29px;padding:4px 7px}#encounter-ui .palette-label{display:none}#encounter-ui .toolbar{left:12px;right:12px;bottom:12px;padding:9px}#encounter-ui .controls{gap:8px}#encounter-ui button,#encounter-ui summary{padding:8px 10px;font-size:11px}#encounter-ui .actions{margin-left:auto}#encounter-ui .help{font-size:9px}#encounter-ui .demo-notice{top:170px}}
  `;
  document.head.appendChild(style);
  sculptureUi=document.createElement('div');sculptureUi.id='encounter-ui';
  sculptureUi.innerHTML=`
    <header><div><p class="overline">Pingas em diálogo · AF3</p><h1>Corpo de um encontro</h1><p class="subtitle">Escolhe a tua paleta. O encontro continua em pinceladas.</p></div><div class="palette-panel"><div class="legend"><span><i class="swatch" id="encounter-human-swatch"></i><span id="encounter-human-palette">Tu · Solar</span></span><span><i class="swatch machine" id="encounter-machine-swatch"></i><span id="encounter-machine-palette">Máquina · escolha automática</span></span></div><div class="palette-picker" aria-label="Escolhe uma paleta quente"><span class="palette-label">A tua paleta</span>${paletteButtons}</div></div></header>
    <div class="start-note" id="encounter-start"><strong>Deixa uma marca.</strong>Escolhe uma paleta e arrasta para pintar.<br>A máquina responde e continua com leveza.</div>
    <div class="demo-notice" id="encounter-demo-notice" role="status" hidden>Exemplo com dois participantes simulados · escolhe Pintar para tomares a vez.</div>
    <div class="toolbar">
      <div class="status" id="encounter-status" role="status" aria-live="polite">À espera da tua pincelada</div><div class="toast" id="encounter-toast" role="status" aria-live="polite"></div>
      <div class="controls"><div class="group modes"><button id="encounter-create" type="button" aria-pressed="true">Pintar</button><button id="encounter-orbit" type="button" aria-pressed="false">Rodar</button></div>
      <div class="actions"><button id="encounter-example" type="button" aria-pressed="false">Ver exemplo</button><button id="encounter-image" type="button">Guardar PNG</button><button id="encounter-new" type="button">Recomeçar</button>
      <details><summary>Opções</summary><div class="options"><label>Gesto<select id="encounter-tone"><option value="calma">Suave</option><option value="energia">Expressivo</option><option value="tensao">Vibrante</option></select></label><label>Continuação suave<input id="encounter-autonomy" type="checkbox" checked></label><button id="encounter-pause" type="button">Pausar</button><button id="encounter-choose-image" type="button">Imagem de memória</button><button id="encounter-object" type="button">Exportar escultura · OBJ</button></div></details></div></div>
      <input type="file" id="encounter-image-file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" hidden>
      <p class="help" id="encounter-help">Arrasta para pintar. Ao largares, a máquina responde e continua com marcas suaves.</p>
    </div>`;
  document.body.appendChild(sculptureUi);
  const bind=(id,event,fn)=>document.getElementById(id).addEventListener(event,fn);
  bind('encounter-create','click',()=>setInteractionMode('create'));
  bind('encounter-orbit','click',()=>setInteractionMode('orbit'));
  bind('encounter-tone','change',e=>encounter.setTone(e.target.value));
  for(let index=0;index<PAINT_PALETTES.human.length;index++){bind('encounter-palette-'+index,'click',()=>selectHumanPalette(index));}
  bind('encounter-autonomy','change',e=>{encounter.setAutonomy(e.target.checked);announce(e.target.checked?'A máquina volta a prolongar o encontro.':'A continuação suave está desligada.');});
  bind('encounter-pause','click',togglePause);
  bind('encounter-new','click',newEncounter);
  bind('encounter-example','click',()=>{if(demo){stopExample();announce('O exemplo terminou. A próxima pincelada é tua.');}else{startExample();}});
  bind('encounter-image','click',()=>saveCanvas(sculptureCanvas,'corpo-de-um-encontro','png'));
  bind('encounter-choose-image','click',()=>document.getElementById('encounter-image-file').click());
  bind('encounter-image-file','change',chooseMemoryImage);
  bind('encounter-object','click',exportObject);
  updatePaletteInterface();
  window.addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A/.test(e.target.tagName)){return;}
    if(e.code==='Space'){e.preventDefault();togglePause();}
    if(e.key.toLowerCase()==='v'){setInteractionMode(interactionMode==='create'?'orbit':'create');}
    if(e.key.toLowerCase()==='s'){saveCanvas(sculptureCanvas,'corpo-de-um-encontro','png');}
  });
}

function paletteGradient(palette){return 'linear-gradient(90deg,'+palette.colours.map(colour=>'rgb('+colour.join(',')+')').join(',')+')';}
function selectHumanPalette(index){
  encounter.setHumanPalette(index);updatePaletteInterface();
  announce(PAINT_PALETTES.human[index].name+' nas próximas pinceladas. A máquina escolhe as suas cores frias.');
}
function updatePaletteInterface(){
  const selected=encounter.humanPaletteIndex||0;
  for(let index=0;index<PAINT_PALETTES.human.length;index++){document.getElementById('encounter-palette-'+index).setAttribute('aria-pressed',String(index===selected));}
  const warm=PAINT_PALETTES.human[selected];
  document.getElementById('encounter-human-swatch').style.background=paletteGradient(warm);
  document.getElementById('encounter-human-palette').textContent='Tu · '+warm.name;
  const chosen=encounter.machinePaletteIndex;
  const cool=PAINT_PALETTES.machine[Number.isInteger(chosen)&&chosen>=0?chosen:0];
  document.getElementById('encounter-machine-swatch').style.background=paletteGradient(cool);
  document.getElementById('encounter-machine-palette').textContent=encounter.responseCount||encounter.echoTotal?'Máquina · '+cool.name:'Máquina · escolha automática';
}

function setInteractionMode(mode){
  stopExample();finishGesture();interactionMode=mode;
  if(mode==='orbit'){viewYaw=lastViewYaw;viewPitch=lastViewPitch;}
  else{lastViewYaw=viewYaw;lastViewPitch=viewPitch;viewYaw=0;viewPitch=0;viewZoom=1;}
  document.getElementById('encounter-create').setAttribute('aria-pressed',String(mode==='create'));
  document.getElementById('encounter-orbit').setAttribute('aria-pressed',String(mode==='orbit'));
  document.getElementById('encounter-help').textContent=mode==='create'?
    'Arrasta para pintar. Ao largares, a máquina responde e continua com marcas suaves.':
    'Arrasta para rodar a pintura. Usa a roda ou o trackpad para aproximar. As pinceladas mantêm-se.';
  sculptureCanvas.elt.style.cursor=mode==='orbit'?'grab':'crosshair';
}
function installPointerControls(){
  const canvas=sculptureCanvas.elt;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.pointerType!=='touch'){return;}
    e.preventDefault();stopExample();canvas.setPointerCapture(e.pointerId);
    dragging=true;dragX=e.clientX;dragY=e.clientY;
    if(interactionMode==='create'&&!isPaused){encounter.beginGesture();recordPointer(e);}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!dragging){return;}
    e.preventDefault();
    if(interactionMode==='orbit'){
      viewYaw+=(e.clientX-dragX)*.008;
      viewPitch=constrain(viewPitch+(e.clientY-dragY)*.006,-1.22,1.22);
      dragX=e.clientX;dragY=e.clientY;
    }else if(!isPaused){recordPointer(e);}
  });
  canvas.addEventListener('pointerup',finishGesture);
  canvas.addEventListener('pointercancel',finishGesture);
  canvas.addEventListener('lostpointercapture',finishGesture);
  canvas.addEventListener('wheel',e=>{
    if(interactionMode==='orbit'){e.preventDefault();viewZoom=constrain(viewZoom*Math.exp(-e.deltaY*.001),.55,1.8);}
  },{passive:false});
}
function recordPointer(e){
  const rect=sculptureCanvas.elt.getBoundingClientRect();
  encounter.addGesture({x:(e.clientX-rect.left-width/2)/sceneScale,y:(e.clientY-rect.top-height/2+8)/sceneScale,time:encounter.time});
}
function finishGesture(){if(encounter&&encounter.isDrawing){encounter.endGesture();}dragging=false;}
function togglePause(){finishGesture();isPaused=!isPaused;document.getElementById('encounter-pause').textContent=isPaused?'Continuar':'Pausar';}
function announce(message){const el=document.getElementById('encounter-toast');el.textContent=message;clearTimeout(announce.timer);announce.timer=setTimeout(()=>{el.textContent='';},3800);}
function newEncounter(){
  const palette=encounter.humanPaletteIndex||0;
  const autonomous=document.getElementById('encounter-autonomy').checked!==false;
  stopExample();finishGesture();encounter.reset(23112026);encounter.setTone(document.getElementById('encounter-tone').value);
  encounter.setHumanPalette(palette);encounter.setAutonomy(autonomous);updatePaletteInterface();
  imageMemory.reset();cachedRevision=-1;geometryCache={human:'',machine:'',echo:''};softwareMeshCache={key:'',faces:[]};echoMeshCache={key:'',faces:[]};isPaused=false;
  document.getElementById('encounter-pause').textContent='Pausar';setInteractionMode('create');
  announce('Uma nova superfície para o encontro.');
}
function startExample(){
  newEncounter();encounter.setTone('energia');document.getElementById('encounter-tone').value='energia';
  demo={time:0,lastStroke:-1,lastSample:-1};updateDemoInterface();
}
function updateDemoInterface(){
  const active=!!demo,button=document.getElementById('encounter-example');
  button.textContent=active?'Parar exemplo':'Ver exemplo';button.setAttribute('aria-pressed',String(active));
  document.getElementById('encounter-demo-notice').hidden=!active;
}
function stopExample(){if(!demo){return;}demo=null;finishGesture();updateDemoInterface();}
function updateExample(dt){
  if(!demo){return;}
  demo.time+=dt;
  let local=demo.time,index=0;
  while(index<PAINT_DEMO_SCENE.length&&local>=PAINT_DEMO_SCENE[index].duration+PAINT_DEMO_SCENE[index].pause){
    local-=PAINT_DEMO_SCENE[index].duration+PAINT_DEMO_SCENE[index].pause;index++;
  }
  if(index>=PAINT_DEMO_SCENE.length){stopExample();setInteractionMode('orbit');return;}
  const gesture=PAINT_DEMO_SCENE[index];
  if(local<=gesture.duration){
    if(demo.lastStroke!==index){finishGesture();encounter.beginGesture();demo.lastStroke=index;demo.lastSample=-1;}
    const sample=Math.floor(local*40);
    if(sample!==demo.lastSample){const p=samplePaintDemoGesture(gesture,local/gesture.duration);encounter.addGesture({...p,time:encounter.time});demo.lastSample=sample;}
  }else if(encounter.isDrawing){encounter.endGesture();}
}

// A transparência dos ecos muda sem reconstruir as pinceladas permanentes.
function pointGeometryKey(points){
  let hash=2166136261;
  for(const p of points){
    for(const value of [p.id,p.x*100000,p.y*100000,p.z*100000,(p.pressure||0)*10000,p.paletteIndex||0,(p.brushScale||1)*1000]){hash=Math.imul(hash^Math.round(value),16777619);}
  }
  return points.length+':'+(hash>>>0)+':'+bitmapRevision;
}
function geometryFor(source,points=encounter.points){return buildPaintGeometry(source,points,encounter.links,sampleBitmapTone);}
function refreshGeometry(){
  const human=encounter.points.filter(p=>p.source==='human');
  const machine=encounter.points.filter(p=>p.source==='machine'&&p.kind!=='echo');
  const echoes=encounter.points.filter(p=>p.kind==='echo');
  const hKey=pointGeometryKey(human),mKey=pointGeometryKey(machine),eKey=pointGeometryKey(echoes);
  if(geometryCache.human!==hKey){meshHuman=geometryFor('human',human);geometryCache.human=hKey;}
  if(geometryCache.machine!==mKey){meshMachine=geometryFor('machine',machine);geometryCache.machine=mKey;}
  if(geometryCache.echo!==eKey){meshEcho=geometryFor('machine',echoes);geometryCache.echo=eKey;}
  cachedRevision=hKey+'|'+mKey;cachedEchoRevision=eKey;
}
function draw(){
  const dt=Math.min(deltaTime/1000,.10);
  if(!isPaused){updateExample(dt);encounter.update(dt);imageMemory.update(dt,encounter.points,memoryBitmap?memoryBitmap.width:0,memoryBitmap?memoryBitmap.height:0);}
  sceneScale=Math.max(85,Math.min(width*.38,(height-200)*.56));
  refreshGeometry();drawMemoryLayer();draw3DSoftware();
  if(frameCount%12===0){
    document.getElementById('encounter-start').hidden=encounter.totalHumanPoints>0||!!demo;
    const text=isPaused?'A pintura está em pausa · podes rodá-la':demo?'Exemplo com dois participantes simulados':encounter.isDrawing?'A tua pincelada ganha corpo':encounter.autonomousActive?'A máquina recorda o teu gesto com leveza':encounter.responding?'Uma resposta à tua marca':encounter.gestureCount?(encounter.autonomyEnabled?'O encontro continua · pinta de novo ou roda a obra.':'O encontro fica. Pinta de novo ou roda a obra.'):'À espera da tua pincelada';
    const el=document.getElementById('encounter-status');if(el.textContent!==text){el.textContent=text;}
    updatePaletteInterface();
  }
}

function createMemoryLayer(){
  for(const layer of [memoryLayer,paintScene,paperLayer,echoScene]){if(layer){layer.remove();}}
  memoryLayer=createGraphics(width,height,P2D);memoryLayer.pixelDensity(1);
  paintScene=createGraphics(width,height,P2D);paintScene.pixelDensity(1);
  echoScene=createGraphics(width,height,P2D);echoScene.pixelDensity(1);
  paperLayer=createGraphics(width,height,P2D);paperLayer.pixelDensity(1);
  const ctx=paperLayer.drawingContext;
  const gradient=ctx.createRadialGradient(width*.47,height*.44,20,width*.5,height*.5,Math.max(width,height)*.72);
  gradient.addColorStop(0,'#faf7ef');gradient.addColorStop(1,'#e9e5db');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  let seed=298441;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  ctx.fillStyle='rgba(92,74,49,.05)';
  for(let i=0;i<Math.min(18000,width*height/90);i++){ctx.fillRect(random()*width,random()*height,.6,1.1);}
  softwareMeshCache={key:'',faces:[]};echoMeshCache={key:'',faces:[]};
}
function projectMemoryPoint(point){
  const cy=Math.cos(viewYaw),sy=Math.sin(viewYaw),cx=Math.cos(viewPitch),sx=Math.sin(viewPitch);
  const x=point.x*cy+point.z*sy,z=-point.x*sy+point.z*cy;
  const wx=x*sceneScale*viewZoom,wy=(point.y*cx-z*sx)*sceneScale*viewZoom-8,wz=(point.y*sx+z*cx)*sceneScale*viewZoom;
  const camZ=(height/2)/Math.tan(Math.PI/6),factor=camZ/Math.max(camZ*.05,camZ-wz);
  return{x:width/2+wx*factor,y:height/2+wy*factor,z:wz,factor,visible:wz<camZ*.95};
}
function drawMemoryLayer(){
  if(!memoryLayer){return;}
  const ctx=memoryLayer.drawingContext;ctx.clearRect(0,0,width,height);
  // A tipografia pertence à pintura, junto à origem dos dois últimos gestos.
  const labels=[];
  for(const word of imageMemory.memoryWords){
    const pos=projectMemoryPoint(word);if(!pos.visible){continue;}
    const human=word.source==='human';
    ctx.font='italic 14px Georgia, serif';
    const labelWidth=ctx.measureText(word.text).width;
    let x=Math.max(26,Math.min(width-labelWidth-26,pos.x<width/2?pos.x-labelWidth-20:pos.x+20));
    let y=Math.max(150,Math.min(height-150,pos.y+(human?-21:24)));
    for(const other of labels){
      if(x<other.x+other.width+12&&x+labelWidth+12>other.x&&Math.abs(y-other.y)<28){y=other.y+30;}
    }
    labels.push({x,y,width:labelWidth});
    ctx.save();ctx.globalAlpha=word.alpha;ctx.font='italic 14px Georgia, serif';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.strokeStyle='#f5f1e7';ctx.lineWidth=4;ctx.strokeText(word.text,x,y);
    ctx.fillStyle=human?'#995b37':'#426c8f';ctx.fillText(word.text,x,y);ctx.restore();
  }
}

function paintProjectedFaces(layer,faces,alphaByStroke=null){
    const paint=layer.drawingContext;paint.clearRect(0,0,width,height);
    for(let faceIndex=0;faceIndex<faces.length;faceIndex++){
      const face=faces[faceIndex],p=face.points;
      paint.globalAlpha=alphaByStroke?Math.max(0,Math.min(.55,alphaByStroke.get(face.strokeId)||0)):1;
      if(paint.globalAlpha<=.001){continue;}
      let fill=face.colour;
      if(p.length===4){
        fill=paint.createLinearGradient((p[0].x+p[3].x)/2,(p[0].y+p[3].y)/2,(p[1].x+p[2].x)/2,(p[1].y+p[2].y)/2);
        fill.addColorStop(0,'rgb('+face.start.join(',')+')');fill.addColorStop(1,'rgb('+face.end.join(',')+')');
      }
      paint.fillStyle=fill;paint.strokeStyle=fill;paint.lineWidth=.75;
      paint.beginPath();paint.moveTo(p[0].x,p[0].y);
      for(let i=1;i<p.length;i++){paint.lineTo(p[i].x,p[i].y);}paint.closePath();paint.fill();paint.stroke();
      // Marcas de cerda no sentido do gesto: finas, irregulares e integradas na tinta.
      if(p.length===4){
        for(let fibre=0;fibre<2;fibre++){
          const mix=fibre===0?.27:.73;
          const ax=p[0].x+(p[3].x-p[0].x)*mix,ay=p[0].y+(p[3].y-p[0].y)*mix;
          const bx=p[1].x+(p[2].x-p[1].x)*mix,by=p[1].y+(p[2].y-p[1].y)*mix;
          const shift=fibre===0?1.18:.76;
          paint.strokeStyle='rgba('+face.rgb.map(v=>Math.min(255,Math.round(v*shift))).join(',')+','+(fibre===0?.34:.15)+')';
          paint.lineWidth=fibre===0?.55:.45;paint.beginPath();paint.moveTo(ax,ay);paint.lineTo(bx,by);paint.stroke();
        }
      }
    }
  layer.drawingContext.globalAlpha=1;
}

function draw3DSoftware(){
  const ctx=drawingContext,density=pixelDensity(),scale3D=sceneScale*viewZoom;
  const camZ=(height/2)/Math.tan(Math.PI/6),cy=Math.cos(viewYaw),sy=Math.sin(viewYaw),cx=Math.cos(viewPitch),sx=Math.sin(viewPitch);
  const transform=p=>{const x=p.x*cy+p.z*sy,z=-p.x*sy+p.z*cy;return{x:x*scale3D,y:(p.y*cx-z*sx)*scale3D-8,z:(p.y*sx+z*cx)*scale3D};};
  const project=p=>{const factor=camZ/Math.max(camZ*.05,camZ-p.z);return{x:width/2+p.x*factor,y:height/2+p.y*factor,z:p.z};};
  const projectFaces=geometries=>{
    const faces=[];
    for(const geo of geometries){
      const world=geo.vertices.map(transform),screen=world.map(project);
      const pigment=geo.vertexNormals.map((normal,index)=>{
        const xx=normal.x*cy+normal.z*sy,zz=-normal.x*sy+normal.z*cy;
        const nx=xx,ny=normal.y*cx-zz*sx,nz=normal.y*sx+zz*cx;
        const light=.74+.20*Math.max(0,-nx*.40-ny*.52+nz*.75)+.09*Math.max(0,nx*.82+ny*.10+nz*.46);
        const shine=Math.pow(Math.max(0,-nx*.28-ny*.36+nz*.89),25)*3;
        return[0,1,2].map(channel=>Math.max(0,Math.min(255,geo.vertexColors[index*4+channel]*255*light+shine)));
      });
      const average=indices=>[0,1,2].map(channel=>Math.round(indices.reduce((sum,index)=>sum+pigment[index][channel],0)/indices.length));
      for(const face of geo.paintFaces||geo.faces){
        const a=world[face[0]],b=world[face[1]],c=world[face[2]];
        if(face.some(index=>world[index].z>camZ*.95)){continue;}
        const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
        let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
        const length=Math.hypot(nx,ny,nz);if(length<1e-10){continue;}nx/=length;ny/=length;nz/=length;
        let mx=0,my=0,mz=0;
        for(const index of face){mx+=world[index].x;my+=world[index].y;mz+=world[index].z;}
        mx/=face.length;my/=face.length;mz/=face.length;
        if(nx*(-mx)+ny*(-my)+nz*(camZ-mz)<=0){continue;}
        const colour=average(face);
        faces.push({strokeId:geo.vertexStrokeIds[face[0]],depth:mz,points:face.map(index=>screen[index]),rgb:colour,colour:'rgb('+colour.join(',')+')',
          start:face.length===4?average([face[0],face[3]]):colour,end:face.length===4?average([face[1],face[2]]):colour});
      }
    }
    faces.sort((a,b)=>a.depth-b.depth);
    return faces;
  };
  const viewKey=[viewYaw,viewPitch,scale3D,width,height].join('|');
  const key=cachedRevision+'|'+viewKey;
  if(softwareMeshCache.key!==key){
    const faces=projectFaces([meshMachine,meshHuman]);
    paintProjectedFaces(paintScene,faces);softwareMeshCache={key,faces};
  }
  const echoKey=cachedEchoRevision+'|'+viewKey;
  if(echoMeshCache.key!==echoKey){echoMeshCache={key:echoKey,faces:projectFaces([meshEcho])};}
  const alphaByStroke=new Map();
  for(const point of encounter.points){if(point.kind==='echo'){alphaByStroke.set(point.strokeId,point.opacity);}}
  paintProjectedFaces(echoScene,echoMeshCache.faces,alphaByStroke);
  ctx.save();ctx.setTransform(density,0,0,density,0,0);
  ctx.drawImage(paperLayer.canvas,0,0,width,height);
  // As recordações ficam atrás da pintura: nunca tapam os gestos já compostos.
  ctx.drawImage(echoScene.canvas,0,0,width,height);
  ctx.save();ctx.shadowColor='rgba(55,45,37,.17)';ctx.shadowBlur=12;ctx.shadowOffsetX=1;ctx.shadowOffsetY=10;
  ctx.drawImage(paintScene.canvas,0,0,width,height);ctx.restore();
  ctx.drawImage(memoryLayer.canvas,0,0,width,height);ctx.restore();
}

function loadMemoryImage(source){
  const request=++memoryImageRequest;
  const success=loaded=>{
    if(request!==memoryImageRequest){return;}
    memoryBitmap=loaded;prepareMemoryBitmap();imageMemory.reset();bitmapRevision++;cachedRevision=-1;
    announce('A imagem passa a deixar textura e luz nas pinceladas.');
  };
  const failure=()=>{if(request===memoryImageRequest){announce('Não foi possível abrir a imagem. Escolhe um PNG ou JPEG em Opções.');}};
  if(/^data:image\//i.test(source)){const bitmap=new Image();bitmap.onload=()=>success(bitmap);bitmap.onerror=failure;bitmap.src=source;}
  else{loadImage(source,success,failure);}
}
function prepareMemoryBitmap(){
  if(memoryBitmapPreview){memoryBitmapPreview.remove();}
  const factor=Math.min(1,512/Math.max(memoryBitmap.width,memoryBitmap.height));
  const w=Math.max(1,Math.round(memoryBitmap.width*factor)),h=Math.max(1,Math.round(memoryBitmap.height*factor));
  memoryBitmapPreview=createGraphics(w,h,P2D);memoryBitmapPreview.pixelDensity(1);
  const ctx=memoryBitmapPreview.drawingContext;ctx.drawImage(memoryBitmap.canvas||memoryBitmap.elt||memoryBitmap,0,0,w,h);
  const frame=ctx.getImageData(0,0,w,h),values=new Uint8Array(w*h);
  for(let i=0;i<frame.data.length;i+=4){
    const v=Math.round(.2126*frame.data[i]+.7152*frame.data[i+1]+.0722*frame.data[i+2]);
    values[i/4]=v;frame.data[i]=v;frame.data[i+1]=v;frame.data[i+2]=v;
  }
  ctx.putImageData(frame,0,0);memoryBitmapSamples={width:w,height:h,values};
}
function sampleBitmapTone(x,y,across=0){
  if(!memoryBitmapSamples){return .5;}
  const b=memoryBitmapSamples;
  const px=Math.round(Math.max(0,Math.min(1,(x+1)*.5+across*.035))*(b.width-1));
  const py=Math.round(Math.max(0,Math.min(1,(y+1)*.5))*(b.height-1));
  bitmapSampleCount++;
  return b.values[py*b.width+px]/255;
}
function chooseMemoryImage(event){
  const file=event.target.files&&event.target.files[0];if(!file){return;}
  if(!/^image\/(png|jpeg)$/.test(file.type)&&!/\.(png|jpe?g)$/i.test(file.name)){announce('Escolhe uma imagem PNG ou JPEG.');return;}
  const reader=new FileReader();reader.onload=()=>loadMemoryImage(String(reader.result));reader.onerror=()=>announce('Não foi possível ler essa imagem.');
  reader.readAsDataURL(file);event.target.value='';
}
function exportObject(){
  refreshGeometry();if(!meshHuman.vertices.length&&!meshMachine.vertices.length){announce('Pinta primeiro uma marca para guardar a escultura.');return;}
  const rows=['# Corpo de um encontro — Rita Martins','# Pinceladas tridimensionais. OBJ sem cor ou textura.'];let offset=0;
  for(const [name,geo]of[['humano',meshHuman],['maquina',geometryFor('machine',encounter.points.filter(point=>point.kind!=='echo'||point.opacity>.01))]]){
    rows.push('o '+name);for(const v of geo.vertices){rows.push('v '+[v.x,v.y,v.z].map(n=>n.toFixed(6)).join(' '));}
    for(const f of geo.faces){rows.push('f '+f.map(i=>i+1+offset).join(' '));}offset+=geo.vertices.length;
  }
  downloadText(rows.join('\n'),'corpo-de-um-encontro.obj','text/plain');announce('Escultura guardada. O PNG conserva as cores e a textura.');
}
function downloadText(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function windowResized(){resizeCanvas(windowWidth,windowHeight);createMemoryLayer();}

