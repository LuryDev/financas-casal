import { h, icone } from '../ui.js';
import { fmtBRL, saldoConta } from '../logic.js';
import { E } from '../estado.js';
import { avatar, i } from './comum.js';
import { folhaConta, folhaCategoria, folhaNovaCategoria, folhaSenha } from '../folhas.js';
import { trocarSenha, sair } from '../db.js';

const TIPO = { conta: 'Conta', cartao: 'Cartão', dinheiro: 'Dinheiro' };

export function mais() {
  const contas = h('section', { class: 'bloco', style: i(1) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Contas e cartões'),
      h('button', { class: 'btn pequeno', type: 'button', onclick: () => folhaConta() }, 'Nova conta')),
    h('ul', { class: 'razao' }, E.contas.map((c) => h('li', {}, h('button', { class: `linha ${c.arquivada ? 'apagada' : ''}`, type: 'button', onclick: () => folhaConta(c) },
      h('span', { class: 'linha-texto' }, h('b', {}, c.nome), h('small', {}, c.arquivada ? 'Arquivada' : TIPO[c.tipo])),
      h('span', { class: 'linha-valor' }, fmtBRL(saldoConta(c, E))))))));

  const despesas = E.categorias.filter((c) => c.tipo === 'despesa');
  const categorias = h('section', { class: 'bloco', style: i(2) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Categorias e limites'),
      h('button', { class: 'btn pequeno', type: 'button', onclick: () => folhaNovaCategoria() }, 'Nova')),
    h('p', { class: 'mudo pequeno' }, 'Toque em uma categoria de despesa para definir quanto querem gastar por mês.'),
    h('ul', { class: 'razao' }, despesas.map((c) => h('li', {}, h('button', { class: 'linha', type: 'button', onclick: () => folhaCategoria(c) },
      h('i', { class: 'ponto grande', style: { '--cor': c.cor } }),
      h('span', { class: 'linha-texto' }, h('b', {}, c.nome)),
      h('span', { class: 'linha-valor mudo' }, c.limite_mensal ? fmtBRL(Math.round(Number(c.limite_mensal) * 100)) : 'sem limite'))))));

  const conta = h('section', { class: 'bloco', style: i(3) },
    h('div', { class: 'bloco-topo' }, h('h2', {}, 'Sua conta')),
    h('div', { class: 'eu' }, avatar(E.eu, 'g'), h('div', {}, h('b', {}, E.eu.nome), h('span', { class: 'mudo' }, `Casal: ${E.casal.nome}`))),
    h('div', { class: 'acoes empilha' },
      h('button', { class: 'btn', type: 'button', onclick: () => folhaSenha(trocarSenha) }, 'Trocar senha'),
      h('button', { class: 'btn perigo', type: 'button', onclick: async () => { await sair(); location.hash = ''; location.reload(); } }, icone('x', 18), 'Sair')),
    h('p', { class: 'mudo pequeno' }, 'Dica: no celular, abra o menu do navegador e escolha “Adicionar à tela inicial” para usar como app.'));

  return h('div', { class: 'pagina' }, h('header', { class: 'topo-pagina' }, h('h1', {}, 'Mais')),
    h('div', { class: 'colunas' }, h('div', { class: 'col' }, contas, categorias), h('div', { class: 'col' }, conta)));
}
