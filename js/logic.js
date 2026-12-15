// Regras de negócio puras (sem tela, sem banco). Tudo em CENTAVOS (inteiros)
// para nunca ter erro de arredondamento com dinheiro.

export const toCents = (v) => Math.round(Number(v || 0) * 100);
export const fromCents = (c) => Number((c / 100).toFixed(2));

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtBRL = (cents) => brl.format(cents / 100).replace(/ /g, ' ');

/** "12,50" / "1.250,5" -> 125000 ; só dígitos "1250" -> 1250 (modo máscara) */
export function parseMoney(text) {
  const t = String(text ?? '').trim();
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const norm = t.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = Number(norm);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

// ───────── datas (sempre texto AAAA-MM-DD, sem fuso) ─────────
const pad = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (dateStr) => String(dateStr).slice(0, 7);

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function monthLabel(key, withYear = true) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC',
  }).format(d);
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function dayLabel(dateStr, today = todayStr()) {
  if (dateStr === today) return 'Hoje';
  const [y, m, d] = today.split('-').map(Number);
  const ontem = new Date(y, m - 1, d - 1);
  if (dateStr === todayStr(ontem)) return 'Ontem';
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
  return `${DIAS[dow]}, ${dd} ${MESES[mm - 1]}`;
}

// ───────── contas ─────────
/** Saldo = inicial + receitas − despesas − retiradas + devoluções (da conta) */
export function saldoConta(conta, { lancamentos = [], retiradas = [], devolucoes = [] }) {
  let s = toCents(conta.saldo_inicial);
  for (const l of lancamentos) {
    if (l.conta_id !== conta.id) continue;
    s += l.tipo === 'receita' ? toCents(l.valor) : -toCents(l.valor);
  }
  for (const r of retiradas) if (r.conta_id === conta.id) s -= toCents(r.valor_retirado);
  for (const d of devolucoes) if (d.conta_id === conta.id) s += toCents(d.valor);
  return s;
}

// ───────── divisão entre os dois ─────────
/** Parte da despesa que a OUTRA pessoa deve a quem pagou (centavos). */
export function parteDaOutra(l) {
  const v = toCents(l.valor);
  const pagador = Number(l.parte_pagador ?? 50);
  return Math.round((v * (100 - pagador)) / 100);
}

/**
 * Saldo entre a e b. Positivo: b deve a `a`. Negativo: a deve a `b`.
 * Só despesas geram dívida; receitas não entram na divisão.
 */
export function saldoDivisao(lancamentos, acertos, aId, bId) {
  let net = 0;
  for (const l of lancamentos) {
    if (l.tipo !== 'despesa') continue;
    if (l.pessoa_id === aId) net += parteDaOutra(l);
    else if (l.pessoa_id === bId) net -= parteDaOutra(l);
  }
  for (const ac of acertos) {
    if (ac.de_id === bId && ac.para_id === aId) net -= toCents(ac.valor);
    else if (ac.de_id === aId && ac.para_id === bId) net += toCents(ac.valor);
  }
  return net;
}

// ───────── retiradas ─────────
export function situacaoRetirada(retirada, devolucoes) {
  const devolvido = devolucoes
    .filter((d) => d.retirada_id === retirada.id)
    .reduce((s, d) => s + toCents(d.valor), 0);
  const aDevolver = toCents(retirada.valor_a_devolver);
  const restante = Math.max(0, aDevolver - devolvido);
  const status = restante === 0 ? 'quitada' : devolvido > 0 ? 'parcial' : 'aberta';
  return { devolvido, aDevolver, restante, status, pct: aDevolver ? Math.min(100, (devolvido / aDevolver) * 100) : 100 };
}

/** Quanto cada pessoa ainda precisa devolver (centavos), por pessoa_id. */
export function pendenciasPorPessoa(retiradas, devolucoes) {
  const out = {};
  for (const r of retiradas) {
    const { restante } = situacaoRetirada(r, devolucoes);
    out[r.pessoa_id] = (out[r.pessoa_id] || 0) + restante;
  }
  return out;
}

// ───────── mês / categorias ─────────
export function resumoMes(lancamentos, key) {
  let receitas = 0, despesas = 0;
  for (const l of lancamentos) {
    if (monthKey(l.data) !== key) continue;
    if (l.tipo === 'receita') receitas += toCents(l.valor);
    else despesas += toCents(l.valor);
  }
  return { receitas, despesas, saldo: receitas - despesas };
}

export function gastosPorCategoria(lancamentos, categorias, key) {
  const mapa = new Map();
  for (const l of lancamentos) {
    if (l.tipo !== 'despesa' || monthKey(l.data) !== key) continue;
    mapa.set(l.categoria_id ?? null, (mapa.get(l.categoria_id ?? null) || 0) + toCents(l.valor));
  }
  const lista = [];
  for (const [id, total] of mapa) {
    const cat = categorias.find((c) => c.id === id);
    lista.push({
      id, total,
      nome: cat?.nome ?? 'Sem categoria',
      cor: cat?.cor ?? '#8A8F87',
      limite: cat?.limite_mensal ? toCents(cat.limite_mensal) : null,
    });
  }
  return lista.sort((a, b) => b.total - a.total);
}

/** variação em % do mês atual contra o anterior; null se não há base */
export function variacao(atual, anterior) {
  if (!anterior) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

// ───────── metas ─────────
export function progressoMeta(meta, aportes) {
  const juntado = aportes.filter((a) => a.meta_id === meta.id).reduce((s, a) => s + toCents(a.valor), 0);
  const alvo = toCents(meta.valor_alvo);
  return { juntado, alvo, falta: Math.max(0, alvo - juntado), pct: alvo ? Math.max(0, Math.min(100, (juntado / alvo) * 100)) : 0, completa: juntado >= alvo };
}

/** Agrupa lançamentos por dia, mais recente primeiro. */
export function agruparPorDia(itens) {
  const mapa = new Map();
  for (const it of [...itens].sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : String(b.criado_em).localeCompare(String(a.criado_em))))) {
    if (!mapa.has(it.data)) mapa.set(it.data, []);
    mapa.get(it.data).push(it);
  }
  return [...mapa.entries()].map(([data, lista]) => ({ data, lista }));
}
