'use strict';

const frame = document.getElementById('art-frame');
const panel = document.getElementById('documentation');
const scrollArea = document.getElementById('panel-scroll');
const sourceSelect = document.getElementById('source-file');
const sourceCache = new Map();
const sourceFiles = new Set(Array.from(sourceSelect.options, option => option.value));
let previousFocus = null;
let sourceText = '';
let sourceVersion = 0;
let currentPanel = '';

function sendToArtwork(action) {
  frame.contentWindow.postMessage({ type: 'encounter-site', action }, location.origin);
}

// A versão do pedido impede que um ficheiro anterior substitua a escolha mais recente.
async function loadSource(file = sourceSelect.value) {
  if (!sourceFiles.has(file)) return;
  const version = ++sourceVersion;
  const code = document.getElementById('source-code');
  sourceText = '';
  code.textContent = 'A carregar o código…';
  code.setAttribute('aria-busy', 'true');
  document.getElementById('source-name').textContent = file;
  document.getElementById('download-source').href = file;
  document.getElementById('copy-status').textContent = '';
  try {
    if (!sourceCache.has(file)) {
      const request = fetch(file).then(response => {
        if (!response.ok) throw new Error('Não foi possível abrir o ficheiro.');
        return response.text();
      });
      sourceCache.set(file, request);
    }
    const text = await sourceCache.get(file);
    if (version !== sourceVersion) return;
    sourceText = text;
    code.textContent = text;
  } catch {
    sourceCache.delete(file);
    if (version !== sourceVersion) return;
    code.textContent = 'Não foi possível mostrar este ficheiro. Podes guardá-lo em «Descarregar este ficheiro».';
  } finally {
    if (version === sourceVersion) code.setAttribute('aria-busy', 'false');
  }
}

function displayView(view) {
  if (!['sobre', 'codigo'].includes(view)) {
    if (panel.open) panel.close();
    document.querySelectorAll('[data-view]').forEach(link => {
      if (link.dataset.view === 'obra') link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    return;
  }
  const changed = currentPanel !== view;
  currentPanel = view;
  document.getElementById('about-content').hidden = view !== 'sobre';
  document.getElementById('code-content').hidden = view !== 'codigo';
  panel.setAttribute('aria-labelledby', view === 'sobre' ? 'panel-title' : 'code-title');
  document.querySelectorAll('[data-panel]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.panel === view)));
  document.querySelectorAll('[data-view]').forEach(link => {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (!panel.open) {
    previousFocus = document.activeElement;
    sendToArtwork('pause-for-documentation');
    panel.showModal();
    document.getElementById('close-panel').focus();
  }
  if (changed) scrollArea.scrollTop = 0;
  if (view === 'codigo') loadSource();
}

function closeDocumentation() {
  if (panel.open) panel.close();
}

document.querySelectorAll('[data-view]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  history.replaceState(null, '', link.getAttribute('href'));
  displayView(link.dataset.view);
}));
document.querySelector('.identity').addEventListener('click', event => {
  event.preventDefault();
  history.replaceState(null, '', '#obra');
  displayView('obra');
});
document.querySelectorAll('[data-panel]').forEach(button => button.addEventListener('click', () => {
  history.replaceState(null, '', '#' + button.dataset.panel);
  displayView(button.dataset.panel);
}));
document.getElementById('close-panel').addEventListener('click', closeDocumentation);
document.getElementById('return-to-art').addEventListener('click', closeDocumentation);
panel.addEventListener('close', () => {
  sendToArtwork('resume-after-documentation');
  history.replaceState(null, '', '#obra');
  displayView('obra');
  if (previousFocus?.isConnected) previousFocus.focus();
});
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDocumentation();
});
window.addEventListener('hashchange', () => displayView(location.hash.slice(1)));
window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
  if (event.data?.type === 'encounter-ready' && panel.open) sendToArtwork('pause-for-documentation');
});
sourceSelect.addEventListener('change', () => loadSource());
document.getElementById('copy-code').addEventListener('click', async () => {
  if (!sourceText) await loadSource();
  const status = document.getElementById('copy-status');
  if (!sourceText) {
    status.textContent = 'Usa «Descarregar este ficheiro» para guardar o código.';
    return;
  }
  try {
    await navigator.clipboard.writeText(sourceText);
    status.textContent = 'Código copiado.';
  } catch {
    status.textContent = 'Podes selecionar o texto acima ou usar «Descarregar este ficheiro».';
  }
});
displayView(location.hash.slice(1));
