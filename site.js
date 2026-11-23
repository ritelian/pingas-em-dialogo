'use strict';
const frame = document.getElementById('art-frame');
const panel = document.getElementById('documentation');
const scrollArea = document.getElementById('panel-scroll');
let previousFocus = null;
let sourceText = '';
let sourceRequest = null;
let currentPanel = '';

function sendToArtwork(action) {
  frame.contentWindow.postMessage({ type: 'encounter-site', action }, location.origin);
}

async function loadSource() {
  if (sourceRequest) return sourceRequest;
  sourceRequest = fetch('sketch.js').then(response => {
    if (!response.ok) throw new Error('source');
    return response.text();
  }).then(text => {
    sourceText = text;
    document.getElementById('source-code').textContent = text;
  }).catch(() => {
    document.getElementById('source-code').textContent = 'O código não pôde ser carregado aqui. Usa «Descarregar sketch.js» para o consultar.';
    sourceRequest = null;
  });
  return sourceRequest;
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
document.getElementById('copy-code').addEventListener('click', async () => {
  await loadSource();
  const status = document.getElementById('copy-status');
  if (!sourceText) { status.textContent = 'Usa «Descarregar sketch.js» para guardar o código.'; return; }
  try {
    await navigator.clipboard.writeText(sourceText);
    status.textContent = 'Código copiado.';
  } catch {
    status.textContent = 'Usa «Descarregar sketch.js» para guardar o código, ou seleciona o texto acima.';
  }
});
displayView(location.hash.slice(1));
