/*
 * Projeto final — Pingas em diálogo: Corpo de um encontro
 * Conceito e percurso: Rita Martins. Desenvolvimento com apoio de IA.
 * Pinceladas com geometria XYZ, projeção 3D e cor por vértice, desenhadas com p5.js.
 * A memória do gesto influencia a resposta seguinte; cada encontro pode repousar.
 */
let encounter,sculptureCanvas,sculptureUi,imageMemory,environment;
let environmentImages={};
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
let viewDepthCenter=0,gestureLayer=0,lastPairOptions=null;
const COUNTERPOINT_NAMES={auto:'À escolha da máquina',contrario:'Movimento contrário',canone:'Cânone',aumentacao:'Aumentação',retrogrado:'Retrógrado'};

function currentView(){
  return {width,height,yaw:viewYaw,pitch:viewPitch,zoom:viewZoom,scale:sceneScale,depthCenter:viewDepthCenter};
}

function setup(){
  pixelDensity(Math.min(window.devicePixelRatio||1,1.5));
  sculptureCanvas=createCanvas(windowWidth,windowHeight,P2D);
  sculptureCanvas.elt.setAttribute('aria-label','Pintura no espaço. Arrasta para pintar e larga o rato para receber uma resposta.');
  sculptureCanvas.elt.style.touchAction='none';
  encounter=new EncounterModel(23112026);
  imageMemory=new ImageMemoryState();
  environment=new EnvironmentModel();environment.setMode('auto');
  loadEnvironmentImages();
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
    #encounter-ui .options{position:absolute;bottom:calc(100% + 16px);right:0;width:248px;max-height:calc(100vh - 180px);overflow-y:auto;padding:12px;background:#fcfaf5;border:1px solid #ddd9cf;border-radius:12px;box-shadow:0 10px 30px #352b2915;display:grid;gap:4px}
    #encounter-ui .options button{text-align:left}
    #encounter-ui .options label{font-size:11px;color:#7e827b;padding:5px;display:flex;align-items:center;justify-content:space-between}
    #encounter-ui select{background:#eeece4;font-size:11px;max-width:124px}
    #encounter-ui .help{font-size:10px;color:#8b8d85;text-align:center;margin:8px 0 1px;line-height:1.5}
    #encounter-ui .status{position:absolute;bottom:calc(100% + 14px);left:4px;font-size:10px;letter-spacing:.025em;color:#7f827c;line-height:1.5;max-width:65%}
    #encounter-ui .toast{position:absolute;bottom:calc(100% + 14px);right:4px;font-size:11px;text-align:right;color:#937246;line-height:1.5;max-width:45%}
    #encounter-ui .start-note{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);text-align:center;width:310px;max-width:80%;color:#8c918d;font-size:12px;line-height:1.9}
    #encounter-ui .start-note strong{font-family:Georgia,serif;font-style:italic;font-size:24px;font-weight:400;color:#6d7e89;display:block;margin-bottom:12px}
    #encounter-ui .demo-notice{position:absolute;top:140px;left:50%;transform:translateX(-50%);width:max-content;max-width:90%;padding:8px 13px;border:1px solid #ded9cb;border-radius:9px;background:#fbf8ef;font-size:11px;color:#797c72;text-align:center}
    #encounter-ui.thermal header{background:rgba(251,249,243,.94);padding:14px 18px;border-radius:12px}
    #encounter-ui.thermal .status,#encounter-ui.thermal .toast{background:rgba(251,249,243,.94);padding:5px 8px;border-radius:6px}
    #encounter-ui [hidden]{display:none!important}
    @media(max-width:660px){#encounter-ui header{top:20px;left:20px;right:20px;display:block}#encounter-ui .subtitle{display:none}#encounter-ui .legend{margin-top:12px}#encounter-ui .palette-panel{margin-top:4px;justify-items:start;gap:8px;max-width:100%}#encounter-ui .palette-picker{justify-content:flex-start}#encounter-ui .palette-choice{font-size:10px;min-height:29px;padding:4px 7px}#encounter-ui .palette-label{display:none}#encounter-ui .toolbar{left:12px;right:12px;bottom:12px;padding:9px}#encounter-ui .controls{gap:8px}#encounter-ui button,#encounter-ui summary{padding:8px 10px;font-size:11px}#encounter-ui .actions{margin-left:auto}#encounter-ui .help{font-size:9px}#encounter-ui .demo-notice{top:170px}}
  `;
  document.head.appendChild(style);
  sculptureUi=document.createElement('div');sculptureUi.id='encounter-ui';
  sculptureUi.innerHTML=`
    <header><div><p class="overline">Pingas em diálogo</p><h1>Corpo de um encontro</h1><p class="subtitle">Podes continuar a pintar de qualquer lado.</p></div><div class="palette-panel"><div class="legend"><span><i class="swatch" id="encounter-human-swatch"></i><span id="encounter-human-palette">Tu · Solar</span></span><span><i class="swatch machine" id="encounter-machine-swatch"></i><span id="encounter-machine-palette">Máquina · escolha automática</span></span></div><div class="palette-picker" aria-label="Escolhe uma paleta quente"><span class="palette-label">A tua paleta</span>${paletteButtons}</div></div></header>
    <div class="start-note" id="encounter-start"><strong>Deixa uma marca.</strong>Arrasta para pintar. Ao largares, a máquina responde.</div>
    <div class="demo-notice" id="encounter-demo-notice" role="status" hidden>Exemplo com dois participantes simulados · escolhe Pintar para tomares a vez.</div>
    <div class="toolbar">
      <div class="status" id="encounter-status" role="status" aria-live="polite">À espera da tua pincelada</div><div class="toast" id="encounter-toast" role="status" aria-live="polite"></div>
      <div class="controls"><div class="group modes"><button id="encounter-create" type="button" aria-pressed="true">Pintar</button><button id="encounter-orbit" type="button" aria-pressed="false">Rodar</button></div>
      <div class="actions"><button id="encounter-example" type="button" aria-pressed="false">Ver exemplo</button><button id="encounter-revisit" type="button" disabled>Reencontrar</button><button id="encounter-image" type="button">Guardar PNG</button><button id="encounter-new" type="button">Recomeçar</button>
      <details id="encounter-options"><summary>Opções</summary><div class="options"><label>Gesto<select id="encounter-tone"><option value="calma">Suave</option><option value="energia">Expressivo</option><option value="tensao">Vibrante</option></select></label><label>Resposta<select id="encounter-counterpoint"><option value="auto">À escolha da máquina</option><option value="contrario">Movimento contrário</option><option value="canone">Cânone</option><option value="aumentacao">Aumentação</option><option value="retrogrado">Retrógrado</option></select></label><label for="encounter-environment">Ambiente</label><select aria-label="Ambiente" id="encounter-environment"><option value="auto">Em transformação</option><option value="papel">Papel</option><option value="agua">Água</option><option value="vento">Vento</option><option value="fogo">Fogo</option><option value="terra">Terra</option><option value="gelo">Gelo</option></select><label>Reencontrar<select id="encounter-memory"><option value="">Ainda sem gestos</option></select></label><button id="encounter-front" type="button">Ver de frente</button><button id="encounter-time" type="button">Ver as camadas</button><label>Continuação suave<input id="encounter-autonomy" type="checkbox" checked></label><button id="encounter-pause" type="button">Pausar</button><button id="encounter-choose-image" type="button">Imagem de memória</button><button id="encounter-object" type="button">Exportar escultura · OBJ</button></div></details></div></div>
      <input type="file" id="encounter-image-file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" hidden>
      <p class="help" id="encounter-help">Arrasta para pintar. Ao largares, a máquina responde e continua com marcas suaves.</p>
    </div>`;
  document.body.appendChild(sculptureUi);
  const bind=(id,event,fn)=>document.getElementById(id).addEventListener(event,fn);
  bind('encounter-create','click',()=>setInteractionMode('create'));
  bind('encounter-orbit','click',()=>setInteractionMode('orbit'));
  bind('encounter-tone','change',e=>encounter.setTone(e.target.value));
  bind('encounter-counterpoint','change',e=>encounter.setCounterpoint(e.target.value));
  bind('encounter-revisit','click',revisitMemory);
  bind('encounter-environment','change',e=>environment.setMode(e.target.value));
  bind('encounter-front','click',()=>setView(0,0));
  bind('encounter-time','click',()=>setView(1.30,-.10));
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
  document.getElementById('encounter-create').setAttribute('aria-pressed',String(mode==='create'));
  document.getElementById('encounter-orbit').setAttribute('aria-pressed',String(mode==='orbit'));
  document.getElementById('encounter-help').textContent=mode==='create'?
    'Arrasta para pintar nesta vista. Ao largares, a máquina responde.':
    'Arrasta para rodar. Volta a Pintar para continuar deste lado.';
  sculptureCanvas.elt.style.cursor=mode==='orbit'?'grab':'crosshair';
}
function setView(yaw,pitch){
  finishGesture();stopExample();viewYaw=yaw;viewPitch=pitch;
  document.getElementById('encounter-options').open=false;
}
function updateMemoryChoices(){
  const pairs=encounter.pairs||encounter.snapshot().pairs;
  const key=pairs.map(pair=>pair.id).join(',');
  if(key===lastPairOptions){return;}lastPairOptions=key;
  const select=document.getElementById('encounter-memory'),previous=select.value;
  select.replaceChildren();
  for(const pair of pairs){
    const option=document.createElement('option');option.value=pair.id;
    option.textContent='Gesto '+pair.id+(pair.parentPairId?' · reencontro':'');select.appendChild(option);
  }
  if(!pairs.length){const option=document.createElement('option');option.value='';option.textContent='Ainda sem gestos';select.appendChild(option);}
  if(pairs.some(pair=>String(pair.id)===previous)){select.value=previous;}
  document.getElementById('encounter-revisit').disabled=!pairs.length;
}
function revisitMemory(){
  stopExample();finishGesture();
  const id=Number(document.getElementById('encounter-memory').value);
  if(!id||!encounter.revisitPair(id)){announce('Escolhe primeiro um gesto em Opções.');return;}
  if(isPaused){togglePause();}
  document.getElementById('encounter-options').open=false;
  updateMemoryChoices();announce('O gesto '+id+' volta a encontrar a máquina.');
}
function installPointerControls(){
  const canvas=sculptureCanvas.elt;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.pointerType!=='touch'){return;}
    e.preventDefault();stopExample();canvas.setPointerCapture(e.pointerId);
    dragging=true;dragX=e.clientX;dragY=e.clientY;
    if(interactionMode==='create'&&!isPaused){gestureLayer=encounter.nextLayerDepth;encounter.beginGesture({plane:EncounterView.basis(currentView())});recordPointer(e);}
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
  const x=(e.clientX-rect.left)*width/rect.width,y=(e.clientY-rect.top)*height/rect.height;
  const point=EncounterView.unproject(x,y,gestureLayer,currentView());
  if(point){encounter.addGesture({...point,time:encounter.time});}
}
function finishGesture(){if(encounter&&encounter.isDrawing){encounter.endGesture();}dragging=false;}
function togglePause(){finishGesture();isPaused=!isPaused;document.getElementById('encounter-pause').textContent=isPaused?'Continuar':'Pausar';}
function announce(message){const el=document.getElementById('encounter-toast');el.textContent=message;clearTimeout(announce.timer);announce.timer=setTimeout(()=>{el.textContent='';},3800);}
function newEncounter(){
  const palette=encounter.humanPaletteIndex||0;
  const autonomous=document.getElementById('encounter-autonomy').checked!==false;
  stopExample();finishGesture();encounter.reset(23112026);encounter.setTone(document.getElementById('encounter-tone').value);
  encounter.setHumanPalette(palette);encounter.setAutonomy(autonomous);updatePaletteInterface();
  encounter.setCounterpoint(document.getElementById('encounter-counterpoint').value);
  environment.reset();environment.setImages(environmentImages);environment.setMode(document.getElementById('encounter-environment').value);
  imageMemory.reset();viewDepthCenter=0;lastPairOptions=null;cachedRevision=-1;geometryCache={human:'',machine:'',echo:''};softwareMeshCache={key:'',faces:[]};echoMeshCache={key:'',faces:[]};isPaused=false;
  document.getElementById('encounter-pause').textContent='Pausar';setInteractionMode('create');
  updateMemoryChoices();
  announce('Uma nova superfície para o encontro.');
}
function startExample(){
  newEncounter();encounter.setTone('energia');document.getElementById('encounter-tone').value='energia';
  viewYaw=0;viewPitch=0;viewZoom=1;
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
  if(index>=PAINT_DEMO_SCENE.length){stopExample();setView(1.05,-.16);setInteractionMode('orbit');return;}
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
  if(!isPaused){updateExample(dt);encounter.update(dt);imageMemory.update(dt,encounter.points,memoryBitmap?memoryBitmap.width:0,memoryBitmap?memoryBitmap.height:0);environment.update(dt,{pairCount:encounter.pairs.length,gestureCount:encounter.gestureCount,isDrawing:encounter.isDrawing});}
  if(!encounter.isDrawing&&!isPaused){const target=encounter.depthCenter||0;viewDepthCenter=Math.abs(target-viewDepthCenter)<.0001?target:viewDepthCenter+(target-viewDepthCenter)*.12;}
  sceneScale=Math.max(85,Math.min(width*.38,(height-200)*.56));
  refreshGeometry();drawMemoryLayer();draw3DSoftware();
  if(frameCount%12===0){
    document.getElementById('encounter-start').hidden=encounter.totalHumanPoints>0||!!demo;
    const text=isPaused?'A pintura está em pausa · podes rodá-la':demo?'Exemplo com dois participantes simulados':encounter.isDrawing?'A tua pincelada ganha corpo':encounter.autonomousActive?'A máquina recorda o teu gesto com leveza':encounter.responding?'Uma resposta à tua marca':encounter.gestureCount?(encounter.autonomyEnabled?'O encontro continua · pinta de novo ou roda a obra.':'O encontro fica. Pinta de novo ou roda a obra.'):'À espera da tua pincelada';
    const el=document.getElementById('encounter-status');if(el.textContent!==text){el.textContent=text;}
    updatePaletteInterface();
    updateMemoryChoices();
    sculptureUi.classList.toggle('thermal',environment.weights.fogo>.3);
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
  return EncounterView.project(environment.deform(point),currentView());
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
  const activeStroke=encounter.isDrawing?encounter.points.filter(p=>p.source==='human').at(-1)?.strokeId:null;
  const transform=(p,strokeId)=>EncounterView.transform(environment.deform(p,{active:strokeId===activeStroke}),currentView());
  const project=p=>{const factor=camZ/Math.max(camZ*.05,camZ-p.z);return{x:width/2+p.x*factor,y:height/2+p.y*factor,z:p.z};};
  const projectFaces=geometries=>{
    const faces=[];
    for(const geo of geometries){
      const world=geo.vertices.map((p,i)=>transform(p,geo.vertexStrokeIds[i])),screen=world.map(project);
      const pigment=geo.vertexNormals.map((normal,index)=>{
        const xx=normal.x*cy+normal.z*sy,zz=-normal.x*sy+normal.z*cy;
        const nx=xx,ny=normal.y*cx-zz*sx,nz=normal.y*sx+zz*cx;
        const light=.74+.20*Math.max(0,-nx*.40-ny*.52+nz*.75)+.09*Math.max(0,nx*.82+ny*.10+nz*.46);
        const shine=Math.pow(Math.max(0,-nx*.28-ny*.36+nz*.89),25)*3;
        const appearance=environment.styleAt(geo.vertices[index],{active:geo.vertexStrokeIds[index]===activeStroke});
        return[0,1,2].map(channel=>{const base=geo.vertexColors[index*4+channel]*255*light+shine;return Math.max(0,Math.min(255,appearance.tint?base*(1-appearance.tintAmount)+appearance.tint[channel]*appearance.tintAmount:base));});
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
        const appearance=environment.styleAt(geo.vertices[face[0]],{active:geo.vertexStrokeIds[face[0]]===activeStroke});
        faces.push({strokeId:geo.vertexStrokeIds[face[0]],alpha:appearance.alpha,depth:mz,points:face.map(index=>screen[index]),rgb:colour,colour:'rgb('+colour.join(',')+')',
          start:face.length===4?average([face[0],face[3]]):colour,end:face.length===4?average([face[1],face[2]]):colour});
      }
    }
    faces.sort((a,b)=>a.depth-b.depth);
    return faces;
  };
  const viewKey=[viewYaw,viewPitch,scale3D,width,height,viewDepthCenter,environment.renderKey,activeStroke].join('|');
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
  environment.renderBackground(ctx,currentView());
  // As recordações ficam atrás da pintura: nunca tapam os gestos já compostos.
  ctx.drawImage(echoScene.canvas,0,0,width,height);
  ctx.save();ctx.shadowColor='rgba(55,45,37,.17)';ctx.shadowBlur=12;ctx.shadowOffsetX=1;ctx.shadowOffsetY=10;
  ctx.globalAlpha=1-.25*environment.weights.fogo;ctx.drawImage(paintScene.canvas,0,0,width,height);ctx.restore();
  ctx.drawImage(memoryLayer.canvas,0,0,width,height);ctx.restore();
}

function loadEnvironmentImages(){
  for(const name of ['agua','vento','fogo','terra','gelo']){
    loadImage('ambiente-'+name+'.jpg',image=>{environmentImages[name]=image.canvas||image.elt||image;environment.setImages(environmentImages);},()=>{});
  }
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
