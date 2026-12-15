import { h, vazio } from '../ui.js';
import { fmtBRL, toCents, resumoMes, monthKey, agruparPorDia, dayLabel } from '../logic.js';
import { E, curto, pessoa, categoria } from '../estado.js';
import { seletorMes, i } from './comum.js';
import { folhaEditarLancamento, folhaNovo } from '../folhas.js';

let filtro = 'todos';
let busca = '';

export function lancamentos() {
  const doMes = E.lancamentos.filter((l) => monthKey(l.data) === E.mes);
  const r = resumoMes(E.lancamentos, E.mes);

  const lista = doMes
    .filter((l) => filtro === 'todos' || l.tipo === filtro)
    .filter((l) => !busca || l.descricao.toLowerCase().includes(busca.toLowerCase()));
  const grupos = agruparPorDia(lista);

  const corpo = h('div', { class: 'dias' });
  const pintar = () => {
    const l2 = doMes
      .filter((l) => filtro === 'todos' || l.tipo === filtro)
      .filter((l) => !busca || l.descricao.toLowerCase().includes(busca.toLowerCase()));
    const g = agruparPorDia(l2);
    corpo.replaceChildren(...(g.length
      ? g.map(({ data, lista: itens }, n) => h('section', { class: 'dia', style: i(Math.min(n, 8)) },
        h('h3', {}, dayLabel(data)),
        h('ul', { class: 'razao' }, itens.map((l) => linha(l)))))
      : [vazio(doMes.length ? 'Nada com esse filtro' : 'Sem lançamentos neste mês', doMes.length ? 'Tente outra busca.' : 'Toque em + para registrar.')]));
  };

  const campoBusca = h('input', {
    type: 'search', placeholder: 'Buscar por descrição', value: busca, 'aria-label': 'Buscar lançamentos',
    oninput: (e) => { busca = e.target.value; pintar(); },
  });
  const chips = h('div', { class: 'fichas pequenas', role: 'tablist' },
    [['todos', 'Tudo'], ['despesa', 'Despesas'], ['receita', 'Receitas']].map(([v, rot]) =>
      h('button', {
        type: 'button', class: 'ficha', role: 'tab', 'aria-selected': String(filtro === v),
        onclick: (e) => { filtro = v; for (const b of chips.children) b.setAttribute('aria-selected', String(b === e.currentTarget)); pintar(); },
      }, rot)));

  pintar();
  void grupos;
  return h('div', { class: 'pagina' },
    h('header', { class: 'topo-pagina' }, h('h1', {}, 'Lançamentos')),
    seletorMes(),
    h('div', { class: 'faixa', style: i(1) },
      h('span', {}, 'Entrou ', h('b', { class: 'pos' }, fmtBRL(r.receitas))),
      h('span', {}, 'Saiu ', h('b', {}, fmtBRL(r.despesas))),
      h('span', {}, 'Resultado ', h('b', { class: r.saldo < 0 ? 'neg' : 'pos' }, fmtBRL(r.saldo)))),
    h('div', { class: 'filtros', style: i(2) }, chips, campoBusca),
    corpo,
    doMes.length ? null : h('button', { class: 'btn principal', type: 'button', onclick: () => folhaNovo('despesa') }, 'Registrar um gasto'));
}

function linha(l) {
  const cat = categoria(l.categoria_id);
  const quem = pessoa(l.pessoa_id);
  const eDesp = l.tipo === 'despesa';
  return h('li', {}, h('button', { class: 'linha', type: 'button', onclick: () => folhaEditarLancamento(l) },
    h('i', { class: 'ponto grande', style: { '--cor': cat?.cor ?? '#8A8F87' } }),
    h('span', { class: 'linha-texto' },
      h('b', {}, l.descricao),
      h('small', {}, `${cat?.nome ?? 'Sem categoria'} · ${eDesp ? 'pago por' : 'recebido por'} ${curto(quem)}`)),
    h('span', { class: `linha-valor ${eDesp ? '' : 'pos'}` }, `${eDesp ? '−' : '+'} ${fmtBRL(toCents(l.valor))}`)));
}
