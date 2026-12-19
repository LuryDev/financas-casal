// Comemoração de meta batida: aparece uma vez para cada pessoa do casal,
// no primeiro acesso depois da conquista, ou na hora se o app já estiver aberto.
import { h } from './ui.js';
import { E } from './estado.js';
import * as db from './db.js';
import { conquistasNovas, progressoMeta, fmtBRL } from './logic.js';
import { COR, bicho, morcego, raposaCara } from './bichos.js';

const tratadas = new Set();
const fila = [];
let tocando = false;

export function verificarConquistas() {
  if (!E.eu) return;
  for (const m of conquistasNovas(E.metas, E.aportes, E.eu.user_id)) {
    if (tratadas.has(m.id)) continue;
    tratadas.add(m.id);
    fila.push(m.id);
  }
  proxima();
}

async function proxima() {
  if (tocando || !fila.length) return;
  tocando = true;
  const id = fila.shift();
  const m = E.metas.find((x) => x.id === id);
  if (m) {
    marcarComoVista(m);
    await mostrar(m);
  }
  tocando = false;
  proxima();
}

function marcarComoVista(m) {
  const vistas = [...(m.vistas_por ?? []), E.eu.user_id];
  m.vistas_por = vistas;
  db.atualizar('metas', m.id, { vistas_por: vistas }).catch((e) => console.error(e));
}

const CONFETES = [COR.amarelo, COR.roxo, COR.laranja, '#2b7a4b', '#f1ecfa'];

function confete(n) {
  return Array.from({ length: n }, (_, k) => h('i', {
    class: 'confete',
    style: {
      '--x': `${Math.round(Math.random() * 100)}%`,
      '--atraso': `${(Math.random() * 1.4).toFixed(2)}s`,
      '--dur': `${(2.6 + Math.random() * 2.2).toFixed(2)}s`,
      '--giro': `${Math.round(240 + Math.random() * 600)}deg`,
      '--lado': `${Math.round(-60 + Math.random() * 120)}px`,
      '--cor': CONFETES[k % CONFETES.length],
      '--larg': `${6 + Math.round(Math.random() * 6)}px`,
    },
  }));
}

function mostrar(m) {
  return new Promise((resolve) => {
    const p = progressoMeta(m, E.aportes);
    const titulo = h('h2', { id: 'conq-titulo' }, 'Parabéns pela conquista!');
    const botao = h('button', { class: 'btn principal', type: 'button' }, 'Continuar');
    const selo = h('span', {
      class: 'conq-selo', 'aria-hidden': 'true',
      html: '<svg viewBox="0 0 120 120" width="132" height="132"><circle class="conq-aro" cx="60" cy="60" r="52" fill="none" stroke="#ffc62e" stroke-width="9" transform="rotate(-90 60 60)"/><path class="conq-ok" d="M36 62l16 16 33-36" fill="none" stroke="#ffc62e" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter"/></svg>',
    });
    const raiz = h('div', { class: 'conquista', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'conq-titulo' },
      h('div', { class: 'conq-confetes', 'aria-hidden': 'true' }, confete(46)),
      h('div', { class: 'conq-miolo' },
        h('div', { class: 'conq-bichos', 'aria-hidden': 'true' },
          bicho(morcego(), 'conq-bicho conq-esq'), selo, bicho(raposaCara(), 'conq-bicho conq-dir')),
        titulo,
        h('p', { class: 'conq-meta' }, m.nome),
        h('p', { class: 'conq-valor' }, `${fmtBRL(p.alvo)} guardados juntos`),
        botao));
    const anterior = document.activeElement;
    function fechar() {
      document.removeEventListener('keydown', tecla);
      raiz.classList.add('saindo');
      setTimeout(() => { raiz.remove(); anterior?.focus?.(); resolve(); }, 220);
    }
    function tecla(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); fechar(); } }
    botao.addEventListener('click', fechar);
    document.addEventListener('keydown', tecla);
    document.body.append(raiz);
    botao.focus({ preventScroll: true });
  });
}
