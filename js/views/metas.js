import { h, vazio } from '../ui.js';
import { fmtBRL, progressoMeta } from '../logic.js';
import { E } from '../estado.js';
import { i } from './comum.js';
import { folhaMeta, folhaDetalheMeta, dinheiroLivre } from '../folhas.js';

function anel(pct, cor) {
  const r = 38, c = 2 * Math.PI * r;
  const faixa = (pct / 100) * c;
  return h('span', {
    class: 'anel', 'aria-hidden': 'true',
    html: `<svg viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--linha)" stroke-width="9"/><circle class="anel-arco" cx="48" cy="48" r="${r}" fill="none" stroke="${cor}" stroke-width="9" stroke-linecap="butt" stroke-dasharray="${faixa} ${c}" transform="rotate(-90 48 48)" style="--c:${c};--f:${faixa}"/></svg><b>${Math.round(pct)}%</b>`,
  });
}

export function metas() {
  const lista = E.metas.map((m) => ({ m, p: progressoMeta(m, E.aportes) }));
  const din = dinheiroLivre();
  const resumo = din.livre < 0
    ? `${fmtBRL(din.atribuido)} nas metas, ${fmtBRL(-din.livre)} a mais do que o saldo guardado`
    : `${fmtBRL(din.atribuido)} nas metas · ${fmtBRL(din.livre)} livre`;
  return h('div', { class: 'pagina' },
    h('header', { class: 'topo-pagina' }, h('div', {}, h('h1', {}, 'Metas'),
      lista.length ? h('p', { class: 'mudo' }, resumo) : null),
    h('button', { class: 'btn pequeno', type: 'button', onclick: () => folhaMeta() }, 'Nova meta')),
    lista.length
      ? h('ul', { class: 'metas-grade' }, lista.map(({ m, p }, n) => h('li', { style: i(n) },
        h(p.completa ? 'div' : 'button', p.completa
          ? { class: 'meta completa', 'aria-label': `${m.nome}: meta batida`, 'aria-disabled': 'true' }
          : { class: 'meta', type: 'button', onclick: () => folhaDetalheMeta(m.id) },
          anel(p.pct, p.completa ? 'var(--pos)' : m.cor),
          h('span', { class: 'meta-texto' },
            h('b', {}, m.nome),
            h('small', {}, fmtBRL(p.juntado)),
            h('small', { class: 'mudo' }, `de ${fmtBRL(p.alvo)}`),
            h('small', { class: 'mudo' }, p.completa ? 'Meta batida' : m.prazo ? `até ${m.prazo.split('-').reverse().join('/')}` : `faltam ${fmtBRL(p.falta)}`))))))
      : h('div', { class: 'vazio-grande' },
        vazio('Nenhuma meta ainda', 'Viagem, reserva de emergência, entrada do carro: escolham algo para juntar em dupla.'),
        h('button', { class: 'btn principal', type: 'button', onclick: () => folhaMeta() }, 'Criar a primeira meta')));
}
