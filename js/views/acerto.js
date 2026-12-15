import { h, icone, vazio, confirmar, aviso } from '../ui.js';
import { fmtBRL, toCents, saldoDivisao, situacaoRetirada, pendenciasPorPessoa, dayLabel } from '../logic.js';
import { E, curto, pessoa, excluir } from '../estado.js';
import { avatar, i } from './comum.js';
import { folhaAcerto, folhaNovo, folhaDetalheRetirada } from '../folhas.js';

let aba = 'abertas';

export function acerto() {
  const [a, b] = E.membros;
  const net = saldoDivisao(E.lancamentos, E.acertos, a.user_id, b.user_id);
  const devedor = net >= 0 ? b : a;
  const credor = net >= 0 ? a : b;

  // ── divisão: dois lados com uma seta no meio
  const versus = h('section', { class: 'versus', style: i(0) },
    h('div', { class: `lado ${net !== 0 && devedor === a ? 'deve' : ''}` }, avatar(a, 'g'), h('b', {}, curto(a))),
    h('div', { class: 'meio' },
      net === 0
        ? h('strong', { class: 'em-dia' }, 'Em dia')
        : [h('span', { class: 'mudo pequeno' }, `${curto(devedor)} deve`), h('strong', {}, fmtBRL(Math.abs(net))),
          h('span', { class: `seta ${devedor === a ? 'p-dir' : 'p-esq'}` }, icone('seta', 26))]),
    h('div', { class: `lado ${net !== 0 && devedor === b ? 'deve' : ''}` }, avatar(b, 'g'), h('b', {}, curto(b))));
  const divisao = h('section', { class: 'bloco', style: i(1) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Divisão dos gastos'),
      h('button', { class: 'btn pequeno', type: 'button', onclick: () => folhaAcerto() }, 'Registrar acerto')),
    versus,
    net !== 0 ? h('p', { class: 'mudo pequeno' }, `${curto(credor)} pagou a mais por vocês dois. Quando ${curto(devedor)} acertar, registre aqui.`) : null,
    E.acertos.length
      ? h('details', { class: 'historico' }, h('summary', {}, `Acertos já feitos (${E.acertos.length})`),
        h('ul', { class: 'linhas' }, [...E.acertos].sort((x, y) => (x.data < y.data ? 1 : -1)).map((ac) => h('li', {},
          h('span', {}, `${dayLabel(ac.data)} · ${curto(pessoa(ac.de_id))} pagou a ${curto(pessoa(ac.para_id))}`),
          h('b', {}, fmtBRL(toCents(ac.valor))),
          h('button', {
            class: 'btn-icone', type: 'button', 'aria-label': 'Excluir acerto',
            onclick: async () => { if (!(await confirmar('Excluir acerto?', 'A dívida volta a aparecer na divisão.'))) return; await excluir('acertos', ac.id); aviso('Acerto excluído'); },
          }, icone('lixo', 18))))))
      : null);

  // ── retiradas
  const pend = pendenciasPorPessoa(E.retiradas, E.devolucoes);
  const todas = E.retiradas.map((r) => ({ r, s: situacaoRetirada(r, E.devolucoes) }));
  const mostradas = todas.filter(({ s }) => (aba === 'abertas' ? s.status !== 'quitada' : s.status === 'quitada'))
    .sort((x, y) => (x.r.data < y.r.data ? 1 : -1));
  const resumoPessoas = h('div', { class: 'devolver' }, E.membros.map((m) => h('div', { class: 'devolver-item' },
    avatar(m, 's'), h('span', {}, curto(m)), h('b', { class: (pend[m.user_id] || 0) > 0 ? 'neg' : 'pos' }, fmtBRL(pend[m.user_id] || 0)))));

  const abas = h('div', { class: 'fichas pequenas', role: 'tablist' },
    [['abertas', 'Em aberto'], ['quitadas', 'Quitadas']].map(([v, rot]) => h('button', {
      type: 'button', class: 'ficha', role: 'tab', 'aria-selected': String(aba === v),
      onclick: () => { aba = v; E.aoMudar(); },
    }, rot)));

  const retiradas = h('section', { class: 'bloco', style: i(2) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Retiradas do caixa do casal'),
      h('button', { class: 'btn pequeno', type: 'button', onclick: () => folhaNovo('retirada') }, 'Nova retirada')),
    h('p', { class: 'mudo pequeno' }, 'O que cada um ainda precisa devolver para repor o dinheiro retirado.'),
    resumoPessoas, abas,
    mostradas.length
      ? h('ul', { class: 'bilhetes' }, mostradas.map(({ r, s }, n) => {
        const quem = pessoa(r.pessoa_id);
        return h('li', { style: i(n) }, h('button', { class: `bilhete ${s.status}`, type: 'button', onclick: () => folhaDetalheRetirada(r.id) },
          h('span', { class: 'bilhete-corpo' },
            h('b', {}, r.motivo),
            h('small', {}, `${curto(quem)} · ${dayLabel(r.data)}`),
            h('span', { class: 'barra' }, h('i', { style: { width: `${s.pct}%`, '--cor': quem?.cor } }))),
          h('span', { class: 'bilhete-valor' },
            h('b', {}, s.restante ? fmtBRL(s.restante) : 'Quitada'),
            h('small', {}, s.restante ? `de ${fmtBRL(s.aDevolver)}` : `${fmtBRL(s.aDevolver)} devolvidos`))));
      }))
      : vazio(aba === 'abertas' ? 'Nada pendente' : 'Nenhuma retirada quitada ainda',
        aba === 'abertas' ? 'Quando alguém retirar dinheiro do caixa, registre em Nova retirada.' : null));

  return h('div', { class: 'pagina' },
    h('header', { class: 'topo-pagina' }, h('h1', {}, 'Acerto de contas')),
    h('div', { class: 'colunas' }, h('div', { class: 'col' }, divisao), h('div', { class: 'col' }, retiradas)));
}
