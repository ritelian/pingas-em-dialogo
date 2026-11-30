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
