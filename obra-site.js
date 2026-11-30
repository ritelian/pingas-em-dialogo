/* A documentação abre sem apagar a composição nem alterar o estado de pausa. */
'use strict';
(() => {
  let documentationOpen = false;
  let pausedBeforeDocumentation = false;
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin || event.data?.type !== 'encounter-site') return;
    if (event.data.action === 'pause-for-documentation' && !documentationOpen) {
      if (typeof encounter === 'undefined' || !encounter) return;
      documentationOpen = true;
      pausedBeforeDocumentation = isPaused;
      if (!isPaused) togglePause();
    } else if (event.data.action === 'resume-after-documentation' && documentationOpen) {
      documentationOpen = false;
      if (isPaused !== pausedBeforeDocumentation) togglePause();
    }
  });
  // Carregada depois do estilo criado pelo sketch, esta folha só adapta a interface.
  window.addEventListener('load', () => {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = 'obra-site.css?v=20261130-final';
    document.head.appendChild(style);
    window.parent.postMessage({ type: 'encounter-ready' }, location.origin);
  });
})();
