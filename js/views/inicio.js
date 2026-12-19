import { h, icone, contar, vazio } from '../ui.js';
import {
  fmtBRL, saldoConta, resumoMes, shiftMonth, monthLabel, variacao, gastosPorCategoria,
  saldoDivisao, pendenciasPorPessoa, progressoMeta,
} from '../logic.js';
import { E, curto, pessoa } from '../estado.js';
import { avatar, seletorMes, i, irPara } from './comum.js';
import { folhaNovo } from '../folhas.js';
import { morcego } from '../bichos.js';
import { cartaoCofrinho } from '../cofrinho.js';

let saldoAnterior = 0;

export function inicio() {
  const mes = E.mes;
  const r = resumoMes(E.lancamentos, mes);
  const ant = resumoMes(E.lancamentos, shiftMonth(mes, -1));
  const ativas = E.contas.filter((c) => !c.arquivada);
  const saldos = ativas.map((c) => ({ c, s: saldoConta(c, E) }));
  const total = saldos.reduce((s, x) => s + x.s, 0);

  const valorEl = h('p', { class: 'hero-valor', 'aria-label': `Saldo do casal ${fmtBRL(total)}` }, fmtBRL(saldoAnterior));
  queueMicrotask(() => { contar(valorEl, saldoAnterior, total); saldoAnterior = total; });

  const voo = (classe) => morcego({ cor: '#4A2D88', olho: '#1F1038', classe: `voa ${classe}` });
  const hero = h('section', { class: 'hero', style: i(0) },
    h('div', { class: 'hero-bichos', 'aria-hidden': 'true', html: voo('h1') + voo('h2') + voo('h3') }),
    h('div', { class: 'hero-topo' },
      h('p', { class: 'hero-rotulo' }, 'Saldo do casal'),
      h('div', { class: 'hero-pessoas' }, E.membros.map((m) => avatar(m, 's')))),
    valorEl,
    saldos.length
      ? h('ul', { class: 'hero-contas' }, saldos.map(({ c, s }) => h('li', {}, h('span', {}, c.nome), h('b', { class: s < 0 ? 'neg' : '' }, fmtBRL(s)))))
      : null,
    cartaoCofrinho());

  const nomeAnt = monthLabel(shiftMonth(mes, -1), false);
  const v = variacao(r.despesas, ant.despesas);
  const comparacao = v === null || !ant.despesas
    ? 'Sem mês anterior para comparar.'
    : v === 0 ? `Saiu o mesmo que em ${nomeAnt}.`
      : `Saiu ${Math.abs(v)}% ${v > 0 ? 'a mais' : 'a menos'} do que em ${nomeAnt}.`;

  const painelMes = h('section', { class: 'bloco', style: i(1) },
    seletorMes(),
    h('div', { class: 'fluxo' },
      h('div', {}, h('span', { class: 'mudo' }, 'Entrou'), h('strong', { class: 'pos' }, fmtBRL(r.receitas))),
      h('div', {}, h('span', { class: 'mudo' }, 'Saiu'), h('strong', {}, fmtBRL(r.despesas))),
      h('div', {}, h('span', { class: 'mudo' }, 'Sobrou'), h('strong', { class: r.saldo < 0 ? 'neg' : '' }, fmtBRL(r.saldo)))),
    h('p', { class: 'mudo pequeno' }, comparacao));

  // ── entre vocês
  const [a, b] = E.membros;
  const net = a && b ? saldoDivisao(E.lancamentos, E.acertos, a.user_id, b.user_id) : 0;
  const devedor = net >= 0 ? b : a;
  const credor = net >= 0 ? a : b;
  const pend = pendenciasPorPessoa(E.retiradas, E.devolucoes);
  const abertas = E.membros.filter((m) => (pend[m.user_id] || 0) > 0);
  const entre = h('section', { class: 'bloco acerto-resumo', style: i(2) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Entre vocês'),
      h('button', { class: 'link', type: 'button', onclick: () => irPara('acerto') }, 'Ver tudo', icone('seta', 16))),
    net === 0 && !abertas.length
      ? h('p', { class: 'em-dia' }, 'Tudo acertado. Ninguém deve nada.')
      : h('ul', { class: 'devem' },
        net !== 0 ? h('li', {}, avatar(devedor, 's'), h('span', {}, `${curto(devedor)} deve a ${curto(credor)} pela divisão`), h('b', {}, fmtBRL(Math.abs(net)))) : null,
        abertas.map((m) => h('li', {}, avatar(m, 's'), h('span', {}, `${curto(m)} ainda vai devolver ao caixa`), h('b', {}, fmtBRL(pend[m.user_id]))))));

  // ── categorias
  const cats = gastosPorCategoria(E.lancamentos, E.categorias, mes).slice(0, 7);
  const maior = Math.max(1, ...cats.map((c) => c.total));
  const blocoCats = h('section', { class: 'bloco', style: i(3) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Para onde foi')),
    cats.length
      ? h('ul', { class: 'cats' }, cats.map((c, n) => {
        const pct = c.limite ? Math.min(100, (c.total / c.limite) * 100) : (c.total / maior) * 100;
        const estado = !c.limite ? '' : c.total > c.limite ? 'estourou' : c.total >= c.limite * 0.8 ? 'perto' : '';
        return h('li', { class: estado },
          h('div', { class: 'cat-linha' },
            h('span', { class: 'cat-nome' }, h('i', { class: 'ponto', style: { '--cor': c.cor } }), c.nome),
            h('span', { class: 'cat-valor' }, fmtBRL(c.total), c.limite ? h('small', {}, ` de ${fmtBRL(c.limite)}`) : null)),
          h('div', { class: 'barra' }, h('i', { style: { width: `${pct}%`, '--cor': c.cor, ...i(n) } })),
          estado ? h('span', { class: 'cat-aviso' }, estado === 'estourou' ? `Passou ${fmtBRL(c.total - c.limite)} do limite` : 'Perto do limite') : null);
      }))
      : vazio('Nada gasto neste mês', 'Toque em + para lançar a primeira despesa.'));

  // ── metas
  const metas = E.metas.slice(0, 3);
  const blocoMetas = h('section', { class: 'bloco', style: i(4) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Metas'),
      h('button', { class: 'link', type: 'button', onclick: () => irPara('metas') }, 'Ver todas', icone('seta', 16))),
    metas.length
      ? h('ul', { class: 'mini-metas' }, metas.map((m, n) => {
        const p = progressoMeta(m, E.aportes);
        return h('li', { class: p.completa ? 'meta-ok' : '' },
          h('div', { class: 'cat-linha' }, h('span', {}, m.nome), h('span', { class: 'cat-valor' }, `${Math.round(p.pct)}%`)),
          h('div', { class: 'barra' }, h('i', { style: { width: `${p.pct}%`, '--cor': p.completa ? 'var(--pos)' : m.cor, ...i(n) } })));
      }))
      : h('p', { class: 'mudo' }, 'Sem metas ainda. Criem uma para juntar dinheiro juntos.'));

  const saudacao = h('header', { class: 'topo-pagina' },
    h('div', {}, h('p', { class: 'mudo' }, 'Oi,'), h('h1', {}, curto(E.eu))),
    avatar(E.eu, 'g'));

  const raiz = h('div', { class: 'pagina inicio' }, saudacao,
    h('div', { class: 'colunas' }, h('div', { class: 'col' }, hero, painelMes, blocoCats), h('div', { class: 'col' }, entre, blocoMetas)));
  if (!E.lancamentos.length && !E.retiradas.length) {
    raiz.querySelector('.col:first-child').append(h('button', { class: 'btn principal grande', type: 'button', onclick: () => folhaNovo('despesa') }, 'Registrar o primeiro gasto'));
  }
  return raiz;
}
