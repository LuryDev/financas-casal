// Cofrinho do PagBank: o número de verdade é o que o app do banco mostra, e a
// pessoa registra uma "leitura" de vez em quando. Entre uma leitura e outra, o
// sistema estima o rendimento com a % do CDI (130% por padrão).
import {
  h, folha, campo, campoDinheiro, confirmar, aviso, icone,
} from './ui.js';
import {
  fmtBRL, fromCents, toCents, todayStr, dayLabel, monthKey, monthLabel,
  leiturasOrdenadas, ultimaLeitura, estimarCofrinho, taxasPorCdiAnual, ganhoNoMes, somarDias,
  contasDoCofrinho, movimentoPorDia, saldoDasContas,
} from './logic.js';
import { E, gravar, excluir, curto, pessoa } from './estado.js';
import { taxasCdi } from './cdi.js';
import {
  comBotao, rodape, botaoSalvar, invalido, textoCurto,
} from './folhas.js';

const minusculo = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const sinal = (c) => `${c < 0 ? '−' : '+'}${fmtBRL(Math.abs(c))}`;

/** Estimativa de hoje a partir da última leitura. Devolve null se não há leitura. */
export async function estimativaAtual() {
  const l = ultimaLeitura(E.rendimentos);
  if (!l) return null;
  const cfg = E.cofrinho_config[0];
  const pct = Number(cfg?.percentual_cdi ?? 130);
  const hoje = todayStr();
  const movimento = movimentoPorDia(contasDoCofrinho(E.contas, cfg), E);
  if (hoje <= somarDias(l.data, 1)) return { ...estimarCofrinho(l, [], pct, hoje, movimento), fonte: 'leitura' };
  let taxas = await taxasCdi(l.data, hoje);
  let fonte = 'bcb';
  if (!taxas) {
    if (!cfg?.cdi_anual) return { indisponivel: true };
    taxas = taxasPorCdiAnual(Number(cfg.cdi_anual), l.data, hoje);
    fonte = 'manual';
  }
  return { ...estimarCofrinho(l, taxas, pct, hoje, movimento), fonte };
}

// ═════════════ Quadro na tela do saldo do casal ═════════════
export function cartaoCofrinho() {
  const l = ultimaLeitura(E.rendimentos);
  if (!l) {
    return h('button', { class: 'hero-cofrinho vazio-c', type: 'button', onclick: () => folhaCofrinho() },
      icone('plus', 18), h('span', {}, 'Registrar o rendimento do cofrinho'));
  }
  const base = `Leitura de ${minusculo(dayLabel(l.data))}`;
  const est = h('small', { class: 'hc-est' }, base);
  const el = h('button', { class: 'hero-cofrinho', type: 'button', onclick: () => folhaCofrinho(), 'aria-label': 'Rendimento do cofrinho' },
    h('span', { class: 'hc-texto' },
      h('span', { class: 'hc-rotulo' }, 'Cofrinho rendeu'),
      h('b', { class: 'hc-valor' }, fmtBRL(toCents(l.rendido))),
      est),
    icone('seta', 18));
  estimativaAtual().then((r) => {
    if (!r || !el.isConnected) return;
    if (r.indisponivel) est.textContent = `${base} · estimativa indisponível`;
    else if (r.fonte !== 'leitura') est.textContent = `${base} · hoje ≈ ${fmtBRL(r.rendido)}`;
  });
  return el;
}

// ═════════════ Detalhe do cofrinho ═════════════
export function folhaCofrinho() {
  const corpo = h('div', { class: 'form' });
  const f = folha('Cofrinho', corpo);

  function pintar() {
    const ls = leiturasOrdenadas(E.rendimentos);
    const ult = ls[ls.length - 1];
    const cfg = E.cofrinho_config[0];
    const pct = Number(cfg?.percentual_cdi ?? 130);
    const ajustes = h('button', { class: 'btn', type: 'button', onclick: () => folhaAjustes(pintar) }, 'Ajustes');

    if (!ult) {
      corpo.replaceChildren(
        h('p', { class: 'explica' }, 'Abra o cofrinho no app do PagBank e copie dois números: o dinheiro guardado e quanto já rendeu. Leva alguns segundos e dá para repetir quando quiserem.'),
        rodape(ajustes, botaoSalvar('Registrar a primeira leitura', () => folhaLeitura(null, pintar))));
      return;
    }

    const mesAtual = monthKey(todayStr());
    const mes = ganhoNoMes(ls, mesAtual);
    const nomeMes = monthLabel(mesAtual, false);
    const nomesContas = contasDoCofrinho(E.contas, cfg).map((c) => c.nome).join(' e ') || 'nenhuma conta';
    const estValor = h('dd', {}, '…');
    const estNota = h('p', { class: 'mudo pequeno' }, 'Calculando a estimativa…');

    const historico = [...ls].reverse().map((l) => {
      const i = ls.indexOf(l);
      const ant = i > 0 ? ls[i - 1] : null;
      const delta = ant ? toCents(l.rendido) - toCents(ant.rendido) : null;
      return h('li', {}, h('button', { class: 'linha', type: 'button', onclick: () => folhaLeitura(l, pintar) },
        h('i', { class: 'ponto grande', style: { '--cor': pessoa(l.pessoa_id)?.cor } }),
        h('span', { class: 'linha-texto' },
          h('b', {}, dayLabel(l.data)),
          h('small', {}, `Guardado ${fmtBRL(toCents(l.saldo))}${delta === null ? '' : ` · ${sinal(delta)} desde a anterior`}`)),
        h('span', { class: 'linha-valor' }, fmtBRL(toCents(l.rendido)))));
    });

    corpo.replaceChildren(
      h('dl', { class: 'resumo dois' },
        h('div', {}, h('dt', {}, 'Guardado'), h('dd', {}, fmtBRL(toCents(ult.saldo)))),
        h('div', { class: 'ok' }, h('dt', {}, 'Rendeu no total'), h('dd', {}, fmtBRL(toCents(ult.rendido)))),
        h('div', {}, h('dt', {}, `Rendeu em ${nomeMes}`), h('dd', {}, mes && mes.valor !== null ? fmtBRL(mes.valor) : '—')),
        h('div', {}, h('dt', {}, 'Estimado hoje'), estValor)),
      mes?.parcial ? h('p', { class: 'mudo pequeno' }, mes.valor === null
        ? 'Para calcular o rendimento do mês, registre mais uma leitura (ou uma do fim do mês passado).'
        : 'No mês, conta só a partir da primeira leitura dele: ainda não há leitura do mês anterior.') : null,
      estNota,
      h('p', { class: 'explica' }, `O número certo é o do app do PagBank (leitura de ${minusculo(dayLabel(ult.data))}). A estimativa aplica ${String(pct).replace('.', ',')}% do CDI desde essa leitura e acompanha sozinha o que entra e sai de ${nomesContas} no sistema. É só aproximada: feriados e imposto não entram. Só registre outra leitura para conferir.`),
      h('h3', { class: 'sub' }, 'Leituras'),
      h('ul', { class: 'razao' }, historico),
      rodape(ajustes, botaoSalvar('Registrar leitura', () => folhaLeitura(null, pintar))));

    estimativaAtual().then((r) => {
      if (!r || !estValor.isConnected) return;
      if (r.indisponivel) {
        estValor.textContent = '—';
        estNota.textContent = 'Não consegui buscar o CDI agora. Em Ajustes dá para informar o CDI anual e ainda ter uma estimativa.';
        return;
      }
      estValor.textContent = fmtBRL(r.rendido);
      const origem = { bcb: 'CDI do Banco Central', manual: 'CDI anual que vocês informaram (o Banco Central não respondeu)', leitura: 'a própria leitura de hoje' }[r.fonte];
      const mov = r.movimentado ? ` O que entrou e saiu das contas do cofrinho no sistema desde a leitura (${sinal(r.movimentado)}) já foi somado.` : '';
      estNota.textContent = r.fonte === 'leitura'
        ? `A leitura é de hoje, então ainda não há rendimento a estimar.${mov}`
        : `Estimativa: ${sinal(r.ganho)} de rendimento desde a leitura, usando ${origem}.${mov} Guardado estimado: ${fmtBRL(r.saldo)}.`;
    });
  }
  pintar();
  return f;
}

// ═════════════ Registrar (ou corrigir) uma leitura ═════════════
export function folhaLeitura(item = null, aoSalvar) {
  const doSistema = Math.max(0, saldoDasContas(contasDoCofrinho(E.contas, E.cofrinho_config[0]), E));
  const saldo = campoDinheiro(item ? toCents(item.saldo) : doSistema);
  const rendido = campoDinheiro(item ? toCents(item.rendido) : 0);
  const data = h('input', { type: 'date', value: item?.data ?? todayStr(), max: todayStr() });
  const corpo = h('div', { class: 'form' });
  const f = folha(item ? 'Editar leitura' : 'Nova leitura', corpo);
  const salvar = botaoSalvar(item ? 'Salvar alterações' : 'Registrar leitura', () => comBotao(salvar, async () => {
    if (!saldo.valor()) invalido('Digite o dinheiro guardado no cofrinho.');
    if (rendido.valor() > saldo.valor()) invalido('O que rendeu não pode ser maior que o guardado.');
    if (!data.value || data.value > todayStr()) invalido('Escolha uma data até hoje.');
    const dados = { data: data.value, saldo: fromCents(saldo.valor()), rendido: fromCents(rendido.valor()) };
    await gravar('rendimentos', item ? dados : { ...dados, pessoa_id: E.eu.user_id }, item?.id ?? null);
    aviso(item ? 'Leitura atualizada' : 'Leitura registrada');
    f.fechar();
    aoSalvar?.();
  }));
  const apagar = item ? h('button', {
    class: 'btn perigo', type: 'button',
    onclick: async () => {
      if (!(await confirmar('Excluir leitura?', 'Só some do histórico; o dinheiro no PagBank não muda.'))) return;
      await excluir('rendimentos', item.id);
      aviso('Leitura excluída');
      f.fechar();
      aoSalvar?.();
    },
  }, icone('lixo', 18), 'Excluir') : null;
  corpo.append(
    h('p', { class: 'explica' }, 'No app do PagBank, abra o objetivo do cofrinho e copie os dois valores da tela.'),
    campo('Dinheiro guardado', saldo.el, item ? 'O valor grande, em “Dinheiro guardado no objetivo”.' : `Já veio preenchido com o saldo que o sistema tem (${fmtBRL(doSistema)}). Se o app mostrar outro valor, corrija.`),
    campo('Rendeu até o momento', rendido.el, 'O valor em verde, em “rendeu + R$ …”.'),
    campo('Data da leitura', data),
    rodape(apagar, salvar));
  return f;
}

// ═════════════ Ajustes da estimativa ═════════════
export function folhaAjustes(aoSalvar) {
  const cfg = E.cofrinho_config[0];
  const numero = (v) => Number(String(v).trim().replace(',', '.'));
  const pct = textoCurto(String(cfg?.percentual_cdi ?? 130).replace('.', ','), '130', 6);
  pct.setAttribute('inputmode', 'decimal');
  const cdi = textoCurto(cfg?.cdi_anual != null ? String(cfg.cdi_anual).replace('.', ',') : '', 'Ex.: 14,9', 6);
  cdi.setAttribute('inputmode', 'decimal');
  const ativas = E.contas.filter((c) => !c.arquivada);
  const marcadas = new Set(contasDoCofrinho(E.contas, cfg).map((c) => c.id));
  const caixas = ativas.map((c) => h('label', { class: 'marcar' },
    h('input', { type: 'checkbox', value: c.id, checked: marcadas.has(c.id) }), h('span', {}, c.nome)));
  const corpo = h('div', { class: 'form' });
  const f = folha('Ajustes do cofrinho', corpo);
  const salvar = botaoSalvar('Salvar', () => comBotao(salvar, async () => {
    const p = numero(pct.value);
    if (!(p > 0 && p <= 500)) invalido('Digite a % do CDI, por exemplo 130.');
    const c = cdi.value.trim() === '' ? null : numero(cdi.value);
    if (c !== null && !(c > 0 && c <= 100)) invalido('O CDI anual precisa estar entre 0 e 100.');
    const ids = caixas.map((l) => l.querySelector('input')).filter((i) => i.checked).map((i) => i.value);
    if (!ids.length) invalido('Marque pelo menos uma conta que fica no cofrinho.');
    await gravar('cofrinho_config', { percentual_cdi: p, cdi_anual: c, contas_ids: ids }, cfg?.id ?? null);
    aviso('Ajustes salvos');
    f.fechar();
    aoSalvar?.();
  }));
  corpo.append(
    h('div', { class: 'campo' }, h('span', { class: 'campo-rotulo' }, 'Contas que ficam no cofrinho'),
      h('div', { class: 'marcas' }, caixas),
      h('span', { class: 'campo-dica' }, 'O que entra e sai dessas contas no sistema é somado sozinho na estimativa. Cartão de crédito e dinheiro vivo não costumam ficar no cofrinho.')),
    campo('Quanto o cofrinho rende do CDI (%)', pct, 'No seu app aparece “Rendendo 130% do CDI”.'),
    campo('CDI anual (opcional)', cdi, 'Plano B: só é usado se o Banco Central não responder. Em geral pode deixar em branco.'),
    rodape(salvar));
  return f;
}
