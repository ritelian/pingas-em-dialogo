/*
 * Pingas em diálogo — Corpo de um encontro | Projeto final | Rita Martins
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
  const LAYER_SPACING = 0.065;
  const COUNTERPOINTS = Object.freeze(['contrario', 'canone', 'aumentacao', 'retrogrado']);
  const TONES = Object.freeze({
    calma:   { delay: 0.72, step: 0.065, jitter: 0.018, depth: 0.68, spread: 0.10, life: 2.7 },
    energia: { delay: 0.28, step: 0.038, jitter: 0.035, depth: 0.95, spread: 0.18, life: 2.0 },
    tensao:  { delay: 0.48, step: 0.052, jitter: 0.055, depth: 0.86, spread: 0.13, life: 2.3 }
  });
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  const copyPosition = point => ({ x: point.x, y: point.y, z: point.z });

  const add = (a, b) => ({x:a.x+b.x, y:a.y+b.y, z:a.z+b.z});
  const subtract = (a, b) => ({x:a.x-b.x, y:a.y-b.y, z:a.z-b.z});
  const scale = (v, n) => ({x:v.x*n, y:v.y*n, z:v.z*n});
  const dot = (a, b) => a.x*b.x+a.y*b.y+a.z*b.z;
  const finiteVector = v => v && ['x','y','z'].every(key => Number.isFinite(v[key]));
  const unit = (v, fallback) => {
    const length = finiteVector(v) ? Math.hypot(v.x,v.y,v.z) : 0;
    return length > 1e-8 ? scale(v,1/length) : {...fallback};
  };
  function gesturePlane(plane) {
    const u = unit(plane && plane.u,{x:1,y:0,z:0});
    const proposed = plane && finiteVector(plane.v) ? plane.v : {x:0,y:1,z:0};
    let v = subtract(proposed,scale(u,dot(proposed,u)));
    if (Math.hypot(v.x,v.y,v.z)<1e-8) {
      const fallback = Math.abs(u.y)<0.9 ? {x:0,y:1,z:0} : {x:0,y:0,z:1};
      v = subtract(fallback,scale(u,dot(fallback,u)));
    }
    v = unit(v,{x:0,y:1,z:0});
    return {u,v,normal:{x:u.y*v.z-u.z*v.y,y:u.z*v.x-u.x*v.z,z:u.x*v.y-u.y*v.x}};
  }
  const pathLength = path => path.slice(1).reduce((sum,p,i) => sum+distance(path[i],p),0);
  function samplePath(path, progress) {
    const position=clamp(progress,0,1)*(path.length-1), lower=Math.floor(position);
    const a=path[lower],b=path[Math.min(path.length-1,lower+1)],mix=position-lower;
    return {x:a.x+(b.x-a.x)*mix,y:a.y+(b.y-a.y)*mix,z:a.z+(b.z-a.z)*mix};
  }
  function localPoint(memory, point) {
    const delta=subtract(point,memory.center);
    return {x:dot(delta,memory.plane.u),y:dot(delta,memory.plane.v),z:dot(delta,memory.plane.normal)};
  }
  function worldPoint(memory, point) {
    return add(memory.center,add(scale(memory.plane.u,point.x),add(scale(memory.plane.v,point.y),scale(memory.plane.normal,point.z))));
  }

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
      const selectedCounterpoint = this._counterpoint || 'auto';
      this.seed = seedNumber(seed);
      this._randomState = this.seed;
      this.time = 0;
      this.revision = 0;
      this.permanentRevision = 0;
      this.echoRevision = 0;
      this.humanPaletteIndex = selectedPalette;
      this.machinePaletteIndex = 0;
      this.autonomyEnabled = selectedAutonomy;
      this._counterpoint = selectedCounterpoint;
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

    get pairs() {
      return this._pairs.map(({id,humanStrokeId,machineStrokeId,layerZ,createdAt,parentPairId,counterpoint,paletteIndex,tone}) =>
        ({id,humanStrokeId,machineStrokeId,layerZ,createdAt,parentPairId,counterpoint,paletteIndex,tone}));
    }
    get counterpoint() { return this._counterpoint; }
    get nextLayerDepth() { return (this._pairId+1)*LAYER_SPACING; }
    get depthCenter() {
      return this._pairs.length ? (this._pairs[0].layerZ+this._pairs[this._pairs.length-1].layerZ)/2 : 0;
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

    setCounterpoint(mode) {
      if (mode!=='auto' && !COUNTERPOINTS.includes(mode)) {return false;}
      this._counterpoint=mode;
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

    beginGesture(options = {}) {
      if (this._active) {this.endGesture();}
      this._active = { id: ++this._strokeId, pairId: null, tone: this.tone, paletteIndex: this.humanPaletteIndex,
        points: [], samples: [], last: null, start: this.time,
        plane:gesturePlane(options.plane), layerZ:this.nextLayerDepth,
        counterpoint:this._counterpoint, parentPairId:options.parentPairId || null };
      this._lastInput = this.time;
      this._nextEchoAt = this.time + 3;
      return this._active.id;
    }

    _beginPair(stroke) {
      // Só um novo gesto humano pode libertar espaço. A espera nunca apaga pinceladas.
      while (this._pairs.length >= LIMITS.pairs) {
        // Uma revisita preserva o par que a originou, retirando o seguinte se necessário.
        const index=this._pairs[0].id===stroke.parentPairId ? 1 : 0;
        const oldest=this._pairs.splice(index,1)[0];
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
      this._pairs.push({ id:stroke.pairId, humanStrokeId:stroke.id, machineStrokeId:null,
        layerZ:stroke.layerZ, createdAt:this.time, parentPairId:stroke.parentPairId,
        counterpoint:stroke.counterpoint, samples:[], plane:stroke.plane,
        paletteIndex:stroke.paletteIndex,tone:stroke.tone });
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
      if (input.z!==undefined && !Number.isFinite(input.z)) {return false;}
      if (!this._active) {this.beginGesture();}
      const stroke=this._active, profile=TONES[stroke.tone];
      const explicitZ=Number.isFinite(input.z);
      // O cursor já foi projetado para o plano escolhido. Não se deforma a sua posição.
      const x=explicitZ?input.x:clamp(input.x,-1.4,1.4), y=explicitZ?input.y:clamp(input.y,-1.4,1.4);
      const z=explicitZ?input.z:stroke.layerZ;
      if (Math.abs(x)>5 || Math.abs(y)>5 || Math.abs(z-stroke.layerZ)>5) {return false;}
      const position={x,y,z}, previous=stroke.last;
      const inputTime=Number.isFinite(input.time)?input.time:this.time;
      const gap=previous?distance(position,previous):Infinity;
      const elapsed=previous?clamp(inputTime-previous.inputTime,1/240,0.25):1/60;
      this._lastInput=this.time;
      if (previous && gap<0.022) {return false;}
      if (stroke.pairId===null) {this._beginPair(stroke);}
      const speed=previous?clamp(gap/elapsed,0,4):0;
      const weight=clamp(0.68+speed*0.045,0.6,1);
      const point=this._addPoint(position,stroke.id,'human',weight,this.time,'gesture',stroke.tone,stroke.pairId,
        {paletteIndex:stroke.paletteIndex});
      stroke.points.push(point);
      this._shapeActiveStroke(stroke);
      stroke.last={x,y,z,inputTime};
      this.totalHumanPoints++;
      this._spark(point,'human',profile.life,this.time);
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
      const center = samples.reduce((sum,p) => add(sum,scale(p,1/samples.length)),{x:0,y:0,z:0});
      for (const old of this._memory) {
        if (Math.hypot(center.x - old.center.x, center.y - old.center.y) < 0.32) {
          old.strength = Math.min(1.6, old.strength + 0.16);
        }
      }
      const memory = {
        id: ++this._memoryId, pairId: stroke.pairId, samples, center, tone: stroke.tone, paletteIndex: stroke.paletteIndex,
        humanCount: stroke.points.length, answered: false,
        createdAt:this.time,strength:1,lastRecalled:-Infinity,plane:stroke.plane,layerZ:stroke.layerZ,
        counterpoint:stroke.counterpoint==='auto'?COUNTERPOINTS[Math.floor(this._random()*COUNTERPOINTS.length)]:stroke.counterpoint
      };
      const pair=this._pairs.find(item=>item.id===stroke.pairId);
      if (pair) {pair.samples=samples.map(copyPosition);pair.counterpoint=memory.counterpoint;}
      this._memory.push(memory);
      if (this._memory.length > LIMITS.memories) {this._memory.shift();}
      this._scheduleReply(memory, this.time + TONES[stroke.tone].delay, false);
      return true;
    }

    _scheduleReply(memory, at, replay) {
      if (replay || memory.answered) {return false;}
      memory.answered=true;
      const count=Math.max(2,Math.min(LIMITS.machinePointsPerGesture,Math.floor(memory.humanCount*LIMITS.machinePointRatio)));
      const profile=TONES[memory.tone],mode=memory.counterpoint;
      const previous=this._memory.filter(other=>other.id!==memory.id),partner=previous[previous.length-1];
      const side=memory.id%2===0?-1:1,samples=[];
      for (let index=0;index<count;index++) {
        const u=count>1?index/(count-1):0.5;
        const p=localPoint(memory,samplePath(memory.samples,mode==='retrogrado'?1-u:u));
        if (mode==='contrario') {p.x=-p.x;}
        if (mode==='aumentacao') {p.x*=1.16;p.y*=1.16;p.z*=1.16;}
        // O cânone conserva o desenho e desloca-o no plano; o retrógrado inverte a leitura.
        p.x+=mode==='canone'?0.14:0.035*side;
        p.y+=side*(mode==='canone'?0.14:0.12);
        p.z+=0.012;
        if (partner && mode!=='canone') {
          const q=localPoint(partner,samplePath(partner.samples,u));
          p.x+=q.x*0.025;p.y+=q.y*0.025;
        }
        const world=worldPoint(memory,p);
        samples.push({...world,u,pressure:0.72*(0.38+0.62*Math.pow(Math.sin(Math.PI*u),0.7))});
      }
      const strokeId=++this._strokeId,paletteIndex=this._chooseMachinePalette(memory.paletteIndex);
      const step=profile.step*(mode==='aumentacao'?1.25:1),duration=(samples.length-1)*step;
      if (mode==='canone') {at+=0.22;}
      const pair=this._pairs.find(item=>item.id===memory.pairId);
      if (pair) {pair.machineStrokeId=strokeId;}
      this._pending.push({strokeId,pairId:memory.pairId,samples,next:0,at,step,duration,
        kind:'reply',head:null,paletteIndex,opacity:1,brushScale:1,replay:false,tone:memory.tone,
        memoryId:memory.id,weight:0.72,counterpoint:mode});
      this._nextEchoAt=Math.max(this._lastInput+3,at+duration+3);
      this.responseCount++;
      return true;
    }

    revisitPair(pairId) {
      const source=this._pairs.find(pair=>pair.id===Number(pairId));
      if (!source || !source.samples.length) {return false;}
      const samples=source.samples.map(copyPosition),shift=this.nextLayerDepth-source.layerZ;
      const palette=this.humanPaletteIndex,tone=this.tone;
      this.humanPaletteIndex=source.paletteIndex;this.tone=source.tone;
      this.beginGesture({plane:source.plane,parentPairId:source.id});
      for (let i=0;i<samples.length;i++) {
        const p=samples[i];this.addGesture({x:p.x,y:p.y,z:p.z+shift,time:this.time+i/60});
      }
      const created=this._active.pairId;
      this.endGesture();
      this.humanPaletteIndex=palette;this.tone=tone;
      if (created!==null) {this.recallCount++;}
      return created===null?false:created;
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
      const phase = this._random() * Math.PI * 2;
      const side=memory.id%2===0?-1:1,samples=[];
      for (let index=0;index<count;index++) {
        const u=index/(count-1),p=localPoint(memory,samplePath(memory.samples,start+span*u));
        p.y+=side*(offset+0.018*Math.sin(Math.PI*u+phase));
        p.z-=0.018;
        const world=worldPoint(memory,p);
        samples.push({...world,u,pressure:0.68*(0.38+0.62*Math.pow(Math.sin(Math.PI*u),0.7))});
      }
      const sourceLength=pathLength(memory.samples),budget=sourceLength*0.48,actualLength=pathLength(samples);
      if (actualLength>budget && budget>0) {
        const center=samples.reduce((sum,p)=>add(sum,scale(p,1/samples.length)),{x:0,y:0,z:0});
        for (const point of samples) {Object.assign(point,add(center,scale(subtract(point,center),budget/actualLength)));}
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
        seed:this.seed,time:this.time,revision:this.revision, counterpoint:this.counterpoint,
        layerSpacing:LAYER_SPACING,nextLayerDepth:this.nextLayerDepth,depthCenter:this.depthCenter,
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
        pairs:this._pairs.map(pair=>({...pair,samples:pair.samples.map(copyPosition),
          plane:{u:{...pair.plane.u},v:{...pair.plane.v},normal:{...pair.plane.normal}}})),
        echoes: this.echoes.map(echo => ({ ...echo })),
        limits: { ...LIMITS },
        retention: '24 pares permanentes; só novos gestos retiram pares antigos; até 4 ecos separados, efémeros, com vida de 33 s'
      };
    }
  }

  EncounterModel.LAYER_SPACING=LAYER_SPACING;
  EncounterModel.COUNTERPOINTS=COUNTERPOINTS;
  EncounterModel.LIMITS = LIMITS;
  EncounterModel.TONES = TONES;
  if (typeof module !== 'undefined' && module.exports) {module.exports = EncounterModel;}
  if (root) {root.EncounterModel = EncounterModel;}
})(typeof globalThis !== 'undefined' ? globalThis : this);
