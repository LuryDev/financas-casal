// Formulários (folhas que sobem de baixo).
import {
  h, folha, campo, campoDinheiro, fichas, selecionar, confirmar, aviso, icone,
} from './ui.js';
import {
  fmtBRL, fromCents, toCents, todayStr, parteDaOutra, situacaoRetirada, progressoMeta, saldoDivisao, dayLabel,
  dinheiroDasMetas, contasDoCofrinho, saldoDasContas,
} from './logic.js';
import { E, gravar, excluir, pessoa, outra, curto, conta } from './estado.js';

// ───────── utilidades dos formulários ─────────
const opcoesPessoas = () => E.membros.map((m) => ({ valor: m.user_id, rotulo: curto(m), cor: m.cor }));

function opcoesContas(incluirId) {
  return E.contas
    .filter((c) => !c.arquivada || c.id === incluirId)
    .map((c) => ({ valor: c.id, rotulo: c.nome }));
}

export function textoCurto(valor, placeholder, max = 80) {
  return h('input', { type: 'text', value: valor ?? '', placeholder, maxlength: String(max), autocomplete: 'off', enterkeyhint: 'done' });
}

/** Roda a gravação com o botão travado e mostra erro amigável. */
export async function comBotao(btn, fn) {
  btn.disabled = true;
  const rotulo = btn.textContent;
  btn.textContent = 'Salvando…';
  try { await fn(); }
  catch (e) {
    if (!(e instanceof Validacao)) { console.error(e); aviso('Não consegui salvar. Tente de novo.', 'erro'); }
    btn.disabled = false;
    btn.textContent = rotulo;
  }
}

export const rodape = (...botoes) => h('div', { class: 'acoes' }, ...botoes);
export const botaoSalvar = (texto, onclick) => h('button', { class: 'btn principal', type: 'button', onclick }, texto);

export class Validacao extends Error {}
export function invalido(msg) { aviso(msg, 'erro'); throw new Validacao(msg); }

// ═════════════ Novo lançamento (despesa / receita / retirada) ═════════════
export function folhaNovo(tipoInicial = 'despesa') {
  const corpo = h('div', { class: 'form' });
  const f = folha('Novo lançamento', corpo);
  const abas = [['despesa', 'Despesa'], ['receita', 'Receita'], ['retirada', 'Retirada']];
  const barra = h('div', { class: 'abas', role: 'tablist' });
  const area = h('div', {});
  corpo.append(barra, area);
  function trocar(tipo) {
    for (const b of barra.children) b.setAttribute('aria-selected', String(b.dataset.tipo === tipo));
    area.replaceChildren(tipo === 'retirada' ? formRetirada(null, f.fechar) : formLancamento(tipo, null, f.fechar));
    area.querySelector('input.dinheiro')?.focus({ preventScroll: true });
  }
  for (const [tipo, rotulo] of abas) {
    barra.append(h('button', { type: 'button', role: 'tab', 'data-tipo': tipo, onclick: () => trocar(tipo) }, rotulo));
  }
  trocar(tipoInicial);
  return f;
}

export function folhaEditarLancamento(item) {
  const f = folha(item.tipo === 'despesa' ? 'Editar despesa' : 'Editar receita', h('div', {}));
  f.painel.querySelector('.folha-corpo').replaceChildren(formLancamento(item.tipo, item, f.fechar));
  return f;
}

function formLancamento(tipo, item, fechar) {
  const eDespesa = tipo === 'despesa';
  const dinheiro = campoDinheiro(item ? toCents(item.valor) : 0, () => atualizarDica());
  const desc = textoCurto(item?.descricao, eDespesa ? 'Ex.: mercado da semana' : 'Ex.: salário de dezembro');
  const cats = E.categorias.filter((c) => c.tipo === tipo);
  const catFichas = fichas(
    [...cats.map((c) => ({ valor: c.id, rotulo: c.nome, cor: c.cor })), { valor: '', rotulo: 'Sem categoria' }],
    item?.categoria_id ?? (cats[0]?.id ?? ''), null, { nome: 'Categoria' });
  const quem = fichas(opcoesPessoas(), item?.pessoa_id ?? E.eu.user_id, () => atualizarDica(), { nome: eDespesa ? 'Quem pagou' : 'Quem recebeu' });
  const parteIni = item ? Number(item.parte_pagador) : 50;
  const divisao = fichas([
    { valor: '50', rotulo: 'Meio a meio' },
    { valor: '100', rotulo: 'Só de quem pagou' },
    { valor: '0', rotulo: 'Só da outra pessoa' },
    { valor: 'x', rotulo: 'Outra divisão' },
  ], [0, 50, 100].includes(parteIni) ? String(parteIni) : 'x', () => { pctWrap.hidden = divisao.valor() !== 'x'; atualizarDica(); }, { nome: 'Divisão' });
  const pct = h('input', { type: 'number', inputmode: 'decimal', min: '0', max: '100', step: '0.01', value: [0, 50, 100].includes(parteIni) ? '60' : String(parteIni) });
  pct.addEventListener('input', atualizarDica);
  const pctWrap = h('div', { hidden: [0, 50, 100].includes(parteIni) }, campo('% da despesa que é de quem pagou', pct));
  const dica = h('p', { class: 'dica-divisao', 'aria-live': 'polite' });
  const sel = selecionar(opcoesContas(item?.conta_id), item?.conta_id ?? E.contas.find((c) => !c.arquivada)?.id);
  const data = h('input', { type: 'date', value: item?.data ?? todayStr() });

  function partePagador() {
    const v = divisao.valor();
    return v === 'x' ? Math.min(100, Math.max(0, Number(pct.value || 0))) : Number(v);
  }
  function atualizarDica() {
    if (!eDespesa) return;
    const pagador = pessoa(quem.valor());
    const outro = outra(quem.valor());
    const p = partePagador();
    const cents = dinheiro.valor();
    if (!cents) { dica.textContent = ''; return; }
    const deve = parteDaOutra({ valor: fromCents(cents), parte_pagador: p });
    dica.textContent = p >= 100
      ? `Gasto só de ${curto(pagador)}. Ninguém fica devendo.`
      : `${curto(outro)} fica devendo ${fmtBRL(deve)} a ${curto(pagador)}.`;
  }

  const salvar = botaoSalvar(item ? 'Salvar alterações' : eDespesa ? 'Salvar despesa' : 'Salvar receita', () => comBotao(salvar, async () => {
    if (!dinheiro.valor()) invalido('Digite o valor.');
    const d = desc.value.trim();
    if (!d) invalido('Diga do que se trata.');
    if (!data.value) invalido('Escolha a data.');
    const dados = {
      tipo, valor: fromCents(dinheiro.valor()), descricao: d,
      categoria_id: catFichas.valor() || null, conta_id: sel.value || null,
      pessoa_id: quem.valor(), parte_pagador: eDespesa ? partePagador() : 50, data: data.value,
    };
    await gravar('lancamentos', dados, item?.id ?? null);
    aviso(item ? 'Alterações salvas' : eDespesa ? 'Despesa registrada' : 'Receita registrada');
    fechar();
  }));
  const apagar = item ? h('button', {
    class: 'btn perigo', type: 'button',
    onclick: async () => {
      if (!(await confirmar('Excluir lançamento?', `“${item.descricao}” de ${fmtBRL(toCents(item.valor))} será removido.`))) return;
      await excluir('lancamentos', item.id); aviso('Lançamento excluído'); fechar();
    },
  }, icone('lixo', 18), 'Excluir') : null;

  const form = h('div', { class: 'form' },
    campo('Valor', dinheiro.el),
    campo('Descrição', desc),
    campo('Categoria', catFichas.el),
    campo(eDespesa ? 'Quem pagou' : 'Quem recebeu', quem.el),
    eDespesa ? campo('Dividir como', divisao.el) : null,
    eDespesa ? pctWrap : null,
    eDespesa ? dica : null,
    h('div', { class: 'duas' }, campo(eDespesa ? 'Saiu de' : 'Entrou em', sel), campo('Data', data)),
    rodape(apagar, salvar));
  atualizarDica();
  return form;
}

// ═════════════ Retirada do dinheiro comum ═════════════
function formRetirada(item, fechar) {
  let seguirValor = !item || toCents(item.valor_a_devolver) === toCents(item.valor_retirado);
  const valor = campoDinheiro(item ? toCents(item.valor_retirado) : 0, (c) => { if (seguirValor) devolver.definirSemAvisar(c); });
  const motivo = textoCurto(item?.motivo, 'Para que foi? Ex.: presente da minha mãe');
  const quem = fichas(opcoesPessoas(), item?.pessoa_id ?? E.eu.user_id, null, { nome: 'Quem retirou' });
  const devolver = campoDinheiro(item ? toCents(item.valor_a_devolver) : 0);
  devolver.definirSemAvisar = (c) => { devolver.definir(c); };
  devolver.el.addEventListener('input', () => { seguirValor = false; });
  const sel = selecionar(opcoesContas(item?.conta_id), item?.conta_id ?? E.contas.find((c) => !c.arquivada)?.id);
  const data = h('input', { type: 'date', value: item?.data ?? todayStr() });
  const obs = textoCurto(item?.observacao, 'Observação (opcional)', 140);

  const salvar = botaoSalvar(item ? 'Salvar alterações' : 'Registrar retirada', () => comBotao(salvar, async () => {
    if (!valor.valor()) invalido('Digite quanto foi retirado.');
    const m = motivo.value.trim();
    if (!m) invalido('Conte para que foi o dinheiro.');
    if (devolver.valor() > valor.valor()) invalido('Não dá para devolver mais do que foi retirado.');
    await gravar('retiradas', {
      pessoa_id: quem.valor(), conta_id: sel.value || null, motivo: m,
      valor_retirado: fromCents(valor.valor()), valor_a_devolver: fromCents(devolver.valor()),
      data: data.value || todayStr(), observacao: obs.value.trim() || null,
    }, item?.id ?? null);
    aviso(item ? 'Alterações salvas' : 'Retirada registrada');
    fechar();
  }));

  return h('div', { class: 'form' },
    h('p', { class: 'explica' }, 'Use quando alguém tira dinheiro do que é do casal para um gasto que precisa voltar.'),
    campo('Quanto foi retirado', valor.el),
    campo('Para que foi', motivo),
    campo('Quem retirou', quem.el),
    campo('Quanto precisa voltar', devolver.el, 'Já começa igual ao valor retirado. Mude se só uma parte voltar.'),
    h('div', { class: 'duas' }, campo('Saiu de', sel), campo('Data', data)),
    campo('Observação', obs),
    rodape(salvar));
}

export function folhaEditarRetirada(item) {
  const f = folha('Editar retirada', h('div', {}));
  f.painel.querySelector('.folha-corpo').replaceChildren(formRetirada(item, f.fechar));
  return f;
}

// ═════════════ Detalhe da retirada + devoluções ═════════════
export function folhaDetalheRetirada(retiradaId) {
  const corpo = h('div', { class: 'form' });
  const f = folha('Retirada', corpo);
  function pintar() {
    const r = E.retiradas.find((x) => x.id === retiradaId);
    if (!r) { f.fechar(); return; }
    const s = situacaoRetirada(r, E.devolucoes);
    const quem = pessoa(r.pessoa_id);
    const devs = E.devolucoes.filter((d) => d.retirada_id === r.id).sort((a, b) => (a.data < b.data ? 1 : -1));
    corpo.replaceChildren(
      h('div', { class: 'retirada-topo' },
        h('strong', {}, r.motivo),
        h('span', { class: 'mudo' }, `${curto(quem)} · ${dayLabel(r.data)}`)),
      h('dl', { class: 'resumo' },
        h('div', {}, h('dt', {}, 'Retirado'), h('dd', {}, fmtBRL(toCents(r.valor_retirado)))),
        h('div', {}, h('dt', {}, 'Precisa voltar'), h('dd', {}, fmtBRL(s.aDevolver))),
        h('div', {}, h('dt', {}, 'Já voltou'), h('dd', {}, fmtBRL(s.devolvido))),
        h('div', { class: s.restante ? 'destaque' : 'ok' }, h('dt', {}, 'Falta voltar'), h('dd', {}, fmtBRL(s.restante)))),
      h('div', { class: 'barra' }, h('i', { style: { width: `${s.pct}%`, '--cor': quem?.cor } })),
      r.observacao ? h('p', { class: 'mudo' }, r.observacao) : null,
      h('h3', { class: 'sub' }, 'Devoluções'),
      devs.length
        ? h('ul', { class: 'linhas' }, devs.map((d) => h('li', {},
          h('span', {}, dayLabel(d.data), conta(d.conta_id) ? ` · ${conta(d.conta_id).nome}` : ''),
          h('b', {}, fmtBRL(toCents(d.valor))),
          h('button', {
            class: 'btn-icone', type: 'button', 'aria-label': 'Excluir devolução',
            onclick: async () => {
              if (!(await confirmar('Excluir devolução?', `${fmtBRL(toCents(d.valor))} voltará a ficar pendente.`))) return;
              await excluir('devolucoes', d.id); aviso('Devolução excluída'); pintar();
            },
          }, icone('lixo', 18)))))
        : h('p', { class: 'mudo' }, 'Nada devolvido ainda.'),
      rodape(
        h('button', {
          class: 'btn perigo', type: 'button',
          onclick: async () => {
            if (!(await confirmar('Excluir retirada?', 'A retirada e as devoluções dela serão removidas.'))) return;
            await excluir('retiradas', r.id, ['devolucoes']); aviso('Retirada excluída'); f.fechar();
          },
        }, icone('lixo', 18), 'Excluir'),
        h('button', { class: 'btn', type: 'button', onclick: () => { f.fechar(); folhaEditarRetirada(r); } }, 'Editar'),
        s.restante ? h('button', { class: 'btn principal', type: 'button', onclick: () => { f.fechar(); folhaDevolucao(r); } }, 'Registrar devolução') : null));
  }
  pintar();
  return f;
}

export function folhaDevolucao(r) {
  const s = situacaoRetirada(r, E.devolucoes);
  const valor = campoDinheiro(s.restante);
  const sel = selecionar(opcoesContas(r.conta_id), r.conta_id ?? E.contas.find((c) => !c.arquivada)?.id);
  const data = h('input', { type: 'date', value: todayStr() });
  const corpo = h('div', { class: 'form' });
  const f = folha('Registrar devolução', corpo);
  const salvar = botaoSalvar('Registrar devolução', () => comBotao(salvar, async () => {
    if (!valor.valor()) invalido('Digite quanto voltou.');
    if (valor.valor() > s.restante) invalido(`Falta voltar só ${fmtBRL(s.restante)}.`);
    await gravar('devolucoes', { retirada_id: r.id, conta_id: sel.value || null, valor: fromCents(valor.valor()), data: data.value || todayStr() });
    aviso(valor.valor() === s.restante ? 'Retirada quitada' : 'Devolução registrada');
    f.fechar();
  }));
  corpo.append(
    h('p', { class: 'explica' }, `${r.motivo} · falta voltar ${fmtBRL(s.restante)}`),
    campo('Quanto voltou', valor.el, 'Pode ser o valor todo ou só uma parte.'),
    h('div', { class: 'duas' }, campo('Voltou para', sel), campo('Data', data)),
    rodape(salvar));
  return f;
}

// ═════════════ Acerto da divisão ═════════════
export function folhaAcerto() {
  const [a, b] = E.membros;
  const net = saldoDivisao(E.lancamentos, E.acertos, a.user_id, b.user_id); // >0: b deve a a
  const devedor = net >= 0 ? b : a;
  const credor = net >= 0 ? a : b;
  const de = fichas(opcoesPessoas(), devedor.user_id, () => {}, { nome: 'Quem pagou' });
  const valor = campoDinheiro(Math.abs(net));
  const data = h('input', { type: 'date', value: todayStr() });
  const obs = textoCurto('', 'Observação (opcional)', 140);
  const corpo = h('div', { class: 'form' });
  const f = folha('Registrar acerto', corpo);
  const salvar = botaoSalvar('Registrar acerto', () => comBotao(salvar, async () => {
    if (!valor.valor()) invalido('Digite o valor do acerto.');
    const deId = de.valor();
    const paraId = deId === a.user_id ? b.user_id : a.user_id;
    await gravar('acertos', { de_id: deId, para_id: paraId, valor: fromCents(valor.valor()), data: data.value || todayStr(), observacao: obs.value.trim() || null });
    aviso('Acerto registrado');
    f.fechar();
  }));
  corpo.append(
    h('p', { class: 'explica' }, net === 0
      ? 'Vocês estão em dia. Registre um acerto só se um pagou algo ao outro por fora.'
      : `${curto(devedor)} deve ${fmtBRL(Math.abs(net))} a ${curto(credor)}. Aqui só fica o registro de que o pagamento aconteceu.`),
    campo('Quem pagou', de.el),
    campo('Valor', valor.el),
    h('div', { class: 'duas' }, campo('Data', data), campo('Observação', obs)),
    rodape(salvar));
  return f;
}

// ═════════════ Metas ═════════════
const CORES_META = ['#FFC62E', '#6B3FD0', '#E0782A', '#2B7A4B', '#2A8C8C', '#C23B7B'];

export function folhaMeta(item = null) {
  const nome = textoCurto(item?.nome, 'Ex.: viagem de fim de ano');
  const alvo = campoDinheiro(item ? toCents(item.valor_alvo) : 0);
  const prazo = h('input', { type: 'date', value: item?.prazo ?? '' });
  const cor = fichas(CORES_META.map((c) => ({ valor: c, rotulo: '', cor: c })), item?.cor ?? CORES_META[0], null, { nome: 'Cor' });
  const corpo = h('div', { class: 'form' });
  const f = folha(item ? 'Editar meta' : 'Nova meta', corpo);
  const salvar = botaoSalvar(item ? 'Salvar alterações' : 'Criar meta', () => comBotao(salvar, async () => {
    const n = nome.value.trim();
    if (!n) invalido('Dê um nome para a meta.');
    if (!alvo.valor()) invalido('Quanto vocês querem juntar?');
    await gravar('metas', { nome: n, valor_alvo: fromCents(alvo.valor()), prazo: prazo.value || null, cor: cor.valor() }, item?.id ?? null);
    aviso(item ? 'Meta atualizada' : 'Meta criada');
    f.fechar();
  }));
  corpo.append(campo('Nome da meta', nome), campo('Quanto querem juntar', alvo.el),
    h('div', { class: 'duas' }, campo('Prazo (opcional)', prazo), campo('Cor', cor.el)), rodape(salvar));
  return f;
}

/** Quanto o sistema tem guardado, quanto já tem dono (alguma meta) e quanto está livre. */
export function dinheiroLivre() {
  const saldo = saldoDasContas(contasDoCofrinho(E.contas, E.cofrinho_config[0]), E);
  return dinheiroDasMetas(saldo, E.aportes);
}

export function folhaAporte(meta) {
  const p0 = progressoMeta(meta, E.aportes);
  const din = dinheiroLivre();
  const valor = campoDinheiro(0);
  const quem = fichas(opcoesPessoas(), E.eu.user_id, null, { nome: 'Quem guardou' });
  const data = h('input', { type: 'date', value: todayStr() });
  const modo = fichas([{ valor: '1', rotulo: 'Guardar' }, { valor: '-1', rotulo: 'Retirar' }], '1', null, { nome: 'Tipo' });
  const corpo = h('div', { class: 'form' });
  const f = folha(`Meta: ${meta.nome}`, corpo);
  const salvar = botaoSalvar('Confirmar', () => comBotao(salvar, async () => {
    if (!valor.valor()) invalido('Digite o valor.');
    const sinal = Number(modo.valor());
    const cent = valor.valor();
    if (sinal > 0) {
      if (cent > p0.falta) invalido(`Esta meta só precisa de mais ${fmtBRL(p0.falta)}.`);
      if (cent > din.livre) invalido(din.livre > 0
        ? `Só tem ${fmtBRL(din.livre)} livre. O resto do dinheiro já é de outra meta.`
        : 'Não tem dinheiro livre: tudo que está guardado já pertence a alguma meta.');
    } else if (cent > p0.juntado) invalido(`Esta meta só tem ${fmtBRL(p0.juntado)} guardados.`);
    await gravar('aportes', { meta_id: meta.id, pessoa_id: quem.valor(), valor: fromCents(valor.valor()) * sinal, data: data.value || todayStr() });
    aviso(sinal > 0 ? 'Valor guardado na meta' : 'Valor retirado da meta');
    f.fechar();
  }));
  corpo.append(
    h('dl', { class: 'resumo dois' },
      h('div', {}, h('dt', {}, 'Desta meta'), h('dd', {}, fmtBRL(p0.juntado))),
      h('div', { class: din.livre > 0 ? 'ok' : '' }, h('dt', {}, 'Livre para metas'), h('dd', {}, fmtBRL(Math.max(0, din.livre))))),
    h('p', { class: 'mudo pequeno' }, 'O dinheiro de uma meta é só dela: o que já foi para outra meta não entra aqui.'),
    campo('Tipo', modo.el), campo('Valor', valor.el), campo('Quem', quem.el), campo('Data', data), rodape(salvar));
  return f;
}

export function folhaDetalheMeta(metaId) {
  const corpo = h('div', { class: 'form' });
  const f = folha('Meta', corpo);
  function pintar() {
    const m = E.metas.find((x) => x.id === metaId);
    if (!m) { f.fechar(); return; }
    const p = progressoMeta(m, E.aportes);
    const lista = E.aportes.filter((a) => a.meta_id === m.id).sort((a, b) => (a.data < b.data ? 1 : -1));
    corpo.replaceChildren(
      h('div', { class: 'retirada-topo' }, h('strong', {}, m.nome),
        h('span', { class: 'mudo' }, m.prazo ? `Prazo: ${m.prazo.split('-').reverse().join('/')}` : 'Sem prazo')),
      h('dl', { class: 'resumo' },
        h('div', {}, h('dt', {}, 'Juntado'), h('dd', {}, fmtBRL(p.juntado))),
        h('div', {}, h('dt', {}, 'Objetivo'), h('dd', {}, fmtBRL(p.alvo))),
        h('div', { class: p.completa ? 'ok' : 'destaque' }, h('dt', {}, p.completa ? 'Conquistada' : 'Falta'), h('dd', {}, p.completa ? 'Meta batida' : fmtBRL(p.falta)))),
      h('div', { class: 'barra' }, h('i', { style: { width: `${p.pct}%`, '--cor': m.cor } })),
      h('h3', { class: 'sub' }, 'Movimentos'),
      lista.length
        ? h('ul', { class: 'linhas' }, lista.map((a) => h('li', {},
          h('span', {}, `${dayLabel(a.data)} · ${curto(pessoa(a.pessoa_id))}`),
          h('b', {}, `${toCents(a.valor) < 0 ? '−' : '+'} ${fmtBRL(Math.abs(toCents(a.valor)))}`),
          h('button', {
            class: 'btn-icone', type: 'button', 'aria-label': 'Excluir movimento',
            onclick: async () => { if (!(await confirmar('Excluir movimento?', 'O valor sai do total da meta.'))) return; await excluir('aportes', a.id); pintar(); },
          }, icone('lixo', 18)))))
        : h('p', { class: 'mudo' }, 'Ainda não guardaram nada aqui.'),
      rodape(
        h('button', {
          class: 'btn perigo', type: 'button',
          onclick: async () => {
            if (!(await confirmar('Excluir meta?', 'A meta e o histórico dela serão removidos.'))) return;
            await excluir('metas', m.id, ['aportes']); aviso('Meta excluída'); f.fechar();
          },
        }, icone('lixo', 18), 'Excluir'),
        h('button', { class: 'btn', type: 'button', onclick: () => { f.fechar(); folhaMeta(m); } }, 'Editar'),
        h('button', { class: 'btn principal', type: 'button', onclick: () => { f.fechar(); folhaAporte(m); } }, 'Guardar valor')));
  }
  pintar();
  return f;
}

// ═════════════ Ajustes: contas, categorias, senha ═════════════
export function folhaConta(item = null) {
  const nome = textoCurto(item?.nome, 'Ex.: Nubank conjunta', 40);
  const tipo = fichas([{ valor: 'conta', rotulo: 'Conta' }, { valor: 'cartao', rotulo: 'Cartão' }, { valor: 'dinheiro', rotulo: 'Dinheiro' }], item?.tipo ?? 'conta', null, { nome: 'Tipo' });
  const saldo = campoDinheiro(item ? Math.max(0, toCents(item.saldo_inicial)) : 0);
  const corpo = h('div', { class: 'form' });
  const f = folha(item ? 'Editar conta' : 'Nova conta', corpo);
  const salvar = botaoSalvar(item ? 'Salvar alterações' : 'Criar conta', () => comBotao(salvar, async () => {
    const n = nome.value.trim();
    if (!n) invalido('Dê um nome para a conta.');
    await gravar('contas', { nome: n, tipo: tipo.valor(), saldo_inicial: fromCents(saldo.valor()) }, item?.id ?? null);
    aviso(item ? 'Conta atualizada' : 'Conta criada');
    f.fechar();
  }));
  const arquivar = item ? h('button', {
    class: 'btn', type: 'button',
    onclick: async () => { await gravar('contas', { arquivada: !item.arquivada }, item.id); aviso(item.arquivada ? 'Conta reativada' : 'Conta arquivada'); f.fechar(); },
  }, item.arquivada ? 'Reativar' : 'Arquivar') : null;
  corpo.append(campo('Nome', nome), campo('Tipo', tipo.el), campo('Saldo inicial', saldo.el, 'Quanto havia nela quando vocês começaram a usar o app.'), rodape(arquivar, salvar));
  return f;
}

export function folhaCategoria(item) {
  const limite = campoDinheiro(item.limite_mensal ? toCents(item.limite_mensal) : 0);
  const corpo = h('div', { class: 'form' });
  const f = folha(item.nome, corpo);
  const salvar = botaoSalvar('Salvar', () => comBotao(salvar, async () => {
    await gravar('categorias', { limite_mensal: limite.valor() ? fromCents(limite.valor()) : null }, item.id);
    aviso('Limite atualizado');
    f.fechar();
  }));
  corpo.append(
    h('p', { class: 'explica' }, 'Defina quanto vocês querem gastar por mês nesta categoria. Deixe em R$ 0,00 para ficar sem limite.'),
    campo('Limite mensal', limite.el), rodape(salvar));
  return f;
}

export function folhaNovaCategoria() {
  const nome = textoCurto('', 'Ex.: Pets', 30);
  const tipo = fichas([{ valor: 'despesa', rotulo: 'Despesa' }, { valor: 'receita', rotulo: 'Receita' }], 'despesa', null, { nome: 'Tipo' });
  const corpo = h('div', { class: 'form' });
  const f = folha('Nova categoria', corpo);
  const salvar = botaoSalvar('Criar categoria', () => comBotao(salvar, async () => {
    const n = nome.value.trim();
    if (!n) invalido('Dê um nome para a categoria.');
    const cores = ['#2B7A4B', '#4B2E91', '#C98A12', '#E0782A', '#C23B7B', '#2A8C8C', '#8A6D4B', '#3F8FD2'];
    await gravar('categorias', { nome: n, tipo: tipo.valor(), cor: cores[E.categorias.length % cores.length] });
    aviso('Categoria criada');
    f.fechar();
  }));
  corpo.append(campo('Nome', nome), campo('Tipo', tipo.el), rodape(salvar));
  return f;
}

export function folhaSenha(trocar) {
  const nova = h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Mínimo de 8 caracteres' });
  const repete = h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Repita a nova senha' });
  const corpo = h('div', { class: 'form' });
  const f = folha('Trocar senha', corpo);
  const salvar = botaoSalvar('Trocar senha', () => comBotao(salvar, async () => {
    if (nova.value.length < 8) invalido('Use pelo menos 8 caracteres.');
    if (nova.value !== repete.value) invalido('As senhas não são iguais.');
    await trocar(nova.value);
    aviso('Senha trocada');
    f.fechar();
  }));
  corpo.append(
    h('p', { class: 'explica' }, 'Escolha uma senha que só você saiba. Use letras e números misturados.'),
    campo('Nova senha', nova), campo('Repita a senha', repete), rodape(salvar));
  return f;
}
