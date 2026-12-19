import { h, icone } from '../ui.js';
import { E } from '../estado.js';
import { animalDe, rostoAvatar } from '../bichos.js';
import { monthLabel, shiftMonth, todayStr, monthKey } from '../logic.js';

export function avatar(m, tam = 'm') {
  const cor = m?.cor ?? '#857A99';
  const arte = rostoAvatar(animalDe(m?.nome), cor); // Luiz = morcego, Manuela = raposa
  return h('span', { class: `avatar ${tam}`, style: { '--cor': cor }, 'aria-hidden': 'true', html: arte },
    arte ? null : (m?.nome ?? '?').charAt(0));
}

export function seletorMes() {
  const atual = monthKey(todayStr());
  const mudar = (d) => { E.mes = shiftMonth(E.mes, d); E.aoMudar(); };
  return h('div', { class: 'mes' },
    h('button', { class: 'btn-icone', type: 'button', 'aria-label': 'Mês anterior', onclick: () => mudar(-1) }, icone('esq', 20)),
    h('button', { class: 'mes-nome', type: 'button', 'aria-label': 'Voltar para o mês atual', onclick: () => { E.mes = atual; E.aoMudar(); } },
      (() => { const t = monthLabel(E.mes); return t.charAt(0).toUpperCase() + t.slice(1); })()),
    h('button', { class: 'btn-icone', type: 'button', 'aria-label': 'Próximo mês', onclick: () => mudar(1) }, icone('dir', 20)));
}

export const i = (n) => ({ '--i': String(n) });

export function irPara(rota) { location.hash = `#/${rota}`; }
