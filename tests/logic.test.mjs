// Rode com: node tests/logic.test.mjs
import assert from 'node:assert/strict';
import {
  toCents, fmtBRL, parseMoney, shiftMonth, monthLabel, saldoConta, parteDaOutra,
  saldoDivisao, situacaoRetirada, pendenciasPorPessoa, resumoMes, gastosPorCategoria,
  variacao, progressoMeta, agruparPorDia, dayLabel,
  estimarCofrinho, taxasPorCdiAnual, ganhoNoMes, ultimaLeitura, somarDias,
  contasDoCofrinho, movimentoPorDia, saldoDasContas, dinheiroDasMetas, conquistasNovas,
} from '../js/logic.js';

let n = 0;
const t = (nome, fn) => { fn(); n++; console.log('ok  ', nome); };

const L = 'luiz', M = 'manu';

t('toCents evita erro de ponto flutuante', () => {
  assert.equal(toCents(0.1 + 0.2), 30);
  assert.equal(toCents('19.99'), 1999);
  assert.equal(toCents(null), 0);
});

t('fmtBRL formata em reais', () => {
  assert.equal(fmtBRL(123456), 'R$ 1.234,56');
  assert.equal(fmtBRL(-5000), '-R$ 50,00');
});

t('parseMoney lê máscara de centavos e texto com vírgula', () => {
  assert.equal(parseMoney('1250'), 1250);
  assert.equal(parseMoney('12,50'), 1250);
  assert.equal(parseMoney('1.250,5'), 125050);
  assert.equal(parseMoney(''), 0);
});

t('meses', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(monthLabel('2026-12'), 'dezembro de 2026');
  assert.equal(dayLabel('2026-12-15', '2026-12-15'), 'Hoje');
  assert.equal(dayLabel('2026-12-14', '2026-12-15'), 'Ontem');
  assert.equal(dayLabel('2026-01-01', '2026-12-15'), 'qui, 1 jan');
});

t('divisão meio a meio: quem não pagou deve metade', () => {
  const lanc = [{ tipo: 'despesa', valor: 100, pessoa_id: L, parte_pagador: 50 }];
  assert.equal(parteDaOutra(lanc[0]), 5000);
  assert.equal(saldoDivisao(lanc, [], L, M), 5000); // Manuela deve 50 ao Luiz
  assert.equal(saldoDivisao(lanc, [], M, L), -5000);
});

t('divisão: 100% do pagador não gera dívida; 0% gera dívida total', () => {
  assert.equal(saldoDivisao([{ tipo: 'despesa', valor: 80, pessoa_id: L, parte_pagador: 100 }], [], L, M), 0);
  assert.equal(saldoDivisao([{ tipo: 'despesa', valor: 80, pessoa_id: L, parte_pagador: 0 }], [], L, M), 8000);
});

t('divisão: compensa despesas dos dois lados e ignora receitas', () => {
  const lanc = [
    { tipo: 'despesa', valor: 100, pessoa_id: L, parte_pagador: 50 }, // M deve 50
    { tipo: 'despesa', valor: 30, pessoa_id: M, parte_pagador: 50 },  // L deve 15
    { tipo: 'receita', valor: 5000, pessoa_id: L },
  ];
  assert.equal(saldoDivisao(lanc, [], L, M), 3500); // M deve 35 ao L
});

t('divisão: acertos abatem a dívida nos dois sentidos', () => {
  const lanc = [{ tipo: 'despesa', valor: 100, pessoa_id: L, parte_pagador: 50 }];
  assert.equal(saldoDivisao(lanc, [{ de_id: M, para_id: L, valor: 20 }], L, M), 3000);
  assert.equal(saldoDivisao(lanc, [{ de_id: M, para_id: L, valor: 50 }], L, M), 0);
  assert.equal(saldoDivisao(lanc, [{ de_id: M, para_id: L, valor: 60 }], L, M), -1000); // pagou a mais
  assert.equal(saldoDivisao(lanc, [{ de_id: L, para_id: M, valor: 10 }], L, M), 6000);
});

t('divisão com parte personalizada (33,33%) arredonda em centavos', () => {
  const l = { tipo: 'despesa', valor: 100, pessoa_id: L, parte_pagador: 33.33 };
  assert.equal(parteDaOutra(l), 6667);
});

t('saldo da conta soma tudo corretamente', () => {
  const conta = { id: 'c1', saldo_inicial: 1000 };
  const dados = {
    lancamentos: [
      { conta_id: 'c1', tipo: 'receita', valor: 500 },
      { conta_id: 'c1', tipo: 'despesa', valor: 120.5 },
      { conta_id: 'c2', tipo: 'despesa', valor: 999 },
    ],
    retiradas: [{ conta_id: 'c1', valor_retirado: 200 }],
    devolucoes: [{ conta_id: 'c1', valor: 50 }],
  };
  assert.equal(saldoConta(conta, dados), 100000 + 50000 - 12050 - 20000 + 5000);
});

t('retirada: situação aberta, parcial e quitada', () => {
  const r = { id: 'r1', pessoa_id: L, valor_retirado: 300, valor_a_devolver: 300 };
  assert.deepEqual(
    (({ status, restante, devolvido }) => ({ status, restante, devolvido }))(situacaoRetirada(r, [])),
    { status: 'aberta', restante: 30000, devolvido: 0 });
  const parcial = situacaoRetirada(r, [{ retirada_id: 'r1', valor: 100 }, { retirada_id: 'rX', valor: 999 }]);
  assert.equal(parcial.status, 'parcial');
  assert.equal(parcial.restante, 20000);
  assert.equal(Math.round(parcial.pct), 33);
  const quitada = situacaoRetirada(r, [{ retirada_id: 'r1', valor: 300 }]);
  assert.equal(quitada.status, 'quitada');
  assert.equal(quitada.restante, 0);
});

t('retirada: a devolver menor que o retirado (só parte volta)', () => {
  const r = { id: 'r2', pessoa_id: M, valor_retirado: 500, valor_a_devolver: 200 };
  assert.equal(situacaoRetirada(r, [{ retirada_id: 'r2', valor: 200 }]).status, 'quitada');
  // devolver a mais nunca deixa restante negativo
  assert.equal(situacaoRetirada(r, [{ retirada_id: 'r2', valor: 900 }]).restante, 0);
});

t('pendências por pessoa somam só o que falta', () => {
  const rets = [
    { id: 'a', pessoa_id: L, valor_retirado: 100, valor_a_devolver: 100 },
    { id: 'b', pessoa_id: L, valor_retirado: 50, valor_a_devolver: 50 },
    { id: 'c', pessoa_id: M, valor_retirado: 80, valor_a_devolver: 80 },
  ];
  const devs = [{ retirada_id: 'a', valor: 40 }, { retirada_id: 'c', valor: 80 }];
  assert.deepEqual(pendenciasPorPessoa(rets, devs), { [L]: 11000, [M]: 0 });
});

t('resumo do mês e variação', () => {
  const lanc = [
    { tipo: 'receita', valor: 3000, data: '2026-12-05' },
    { tipo: 'despesa', valor: 400, data: '2026-12-10' },
    { tipo: 'despesa', valor: 200, data: '2026-11-30' },
  ];
  assert.deepEqual(resumoMes(lanc, '2026-12'), { receitas: 300000, despesas: 40000, saldo: 260000 });
  assert.equal(variacao(40000, 20000), 100);
  assert.equal(variacao(10, 0), null);
});

t('gastos por categoria ordenados e com limite', () => {
  const cats = [{ id: 'm', nome: 'Mercado', cor: '#1', limite_mensal: 500 }, { id: 'l', nome: 'Lazer', cor: '#2', limite_mensal: null }];
  const lanc = [
    { tipo: 'despesa', valor: 100, categoria_id: 'l', data: '2026-12-01' },
    { tipo: 'despesa', valor: 350.5, categoria_id: 'm', data: '2026-12-02' },
    { tipo: 'despesa', valor: 20, categoria_id: null, data: '2026-12-03' },
    { tipo: 'despesa', valor: 999, categoria_id: 'm', data: '2026-11-03' },
  ];
  const r = gastosPorCategoria(lanc, cats, '2026-12');
  assert.deepEqual(r.map((x) => [x.nome, x.total, x.limite]), [['Mercado', 35050, 50000], ['Lazer', 10000, null], ['Sem categoria', 2000, null]]);
});

t('metas: progresso, falta e conclusão', () => {
  const meta = { id: 'm1', valor_alvo: 1000 };
  const p = progressoMeta(meta, [{ meta_id: 'm1', valor: 250 }, { meta_id: 'm1', valor: 100 }, { meta_id: 'x', valor: 9999 }]);
  assert.equal(p.juntado, 35000);
  assert.equal(p.falta, 65000);
  assert.equal(p.pct, 35);
  assert.equal(progressoMeta(meta, [{ meta_id: 'm1', valor: 1000 }]).completa, true);
  assert.equal(progressoMeta(meta, [{ meta_id: 'm1', valor: -5000 }]).pct, 0);
});

t('agrupar por dia ordena do mais novo para o mais antigo', () => {
  const g = agruparPorDia([{ data: '2026-12-01', id: 1 }, { data: '2026-12-03', id: 2 }, { data: '2026-12-03', id: 3 }]);
  assert.deepEqual(g.map((x) => x.data), ['2026-12-03', '2026-12-01']);
  assert.equal(g[0].lista.length, 2);
});

t('somarDias atravessa mês e ano', () => {
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(somarDias('2026-03-01', -1), '2026-02-28');
});

t('estimar cofrinho: 130% do CDI sobre o saldo da leitura, só dias entre a leitura e hoje', () => {
  const leitura = { data: '2026-12-14', saldo: 1000, rendido: 10 };
  const taxas = [
    { data: '2026-12-14', pct: 0.05 }, // dia da leitura: já está no saldo
    { data: '2026-12-15', pct: 0.05 }, { data: '2026-12-16', pct: 0.05 },
    { data: '2026-12-18', pct: 0.05 }, // hoje: ainda não saiu
  ];
  const e = estimarCofrinho(leitura, taxas, 130, '2026-12-18');
  const fator = (1 + 0.0005 * 1.3) ** 2;
  assert.equal(e.saldo, Math.round(100000 * fator));
  assert.equal(e.ganho, e.saldo - 100000);
  assert.equal(e.rendido, 1000 + e.ganho);
  // leitura de hoje: nada a estimar
  assert.equal(estimarCofrinho(leitura, taxas, 130, '2026-12-14').ganho, 0);
});

t('estimativa acompanha o que entra e sai das contas do cofrinho', () => {
  const leitura = { data: '2026-12-14', saldo: 1000, rendido: 10 };
  const taxas = [{ data: '2026-12-15', pct: 0.05 }, { data: '2026-12-16', pct: 0.05 }];
  const mov = new Map([['2026-12-14', 99999], ['2026-12-16', 50000], ['2026-12-17', -20000]]);
  const e = estimarCofrinho(leitura, taxas, 130, '2026-12-18', mov);
  // dia 14 já estava na leitura; dia 15 rende 1000; dia 16 rende o saldo e só depois soma o depósito
  assert.equal(e.movimentado, 30000);
  assert.equal(e.ganho, 130);
  assert.equal(e.saldo, 100000 + 30000 + 130);
  assert.equal(e.rendido, 1000 + 130);
  // saldo zerado não rende (nem rende negativo)
  const z = estimarCofrinho({ data: '2026-12-14', saldo: 0, rendido: 0 }, taxas, 130, '2026-12-18', new Map([['2026-12-15', -5000]]));
  assert.equal(z.ganho, 0);
});

t('contas do cofrinho: escolhidas, ou só as do tipo conta; movimento por dia', () => {
  const contas = [
    { id: 'a', tipo: 'conta', saldo_inicial: 100, arquivada: false },
    { id: 'b', tipo: 'cartao', saldo_inicial: 0, arquivada: false },
    { id: 'c', tipo: 'dinheiro', saldo_inicial: 50, arquivada: false },
    { id: 'd', tipo: 'conta', saldo_inicial: 0, arquivada: true },
  ];
  assert.deepEqual(contasDoCofrinho(contas, null).map((c) => c.id), ['a']);
  assert.deepEqual(contasDoCofrinho(contas, { contas_ids: ['a', 'c', 'd'] }).map((c) => c.id), ['a', 'c']);
  const dados = {
    lancamentos: [
      { conta_id: 'a', tipo: 'receita', valor: 10, data: '2026-12-15' },
      { conta_id: 'a', tipo: 'despesa', valor: 4, data: '2026-12-15' },
      { conta_id: 'b', tipo: 'despesa', valor: 99, data: '2026-12-15' },
    ],
    retiradas: [{ conta_id: 'a', valor_retirado: 20, data: '2026-12-16' }],
    devolucoes: [{ conta_id: 'a', valor: 5, data: '2026-12-17' }],
  };
  const m = movimentoPorDia([contas[0]], dados);
  assert.deepEqual([...m], [['2026-12-15', 600], ['2026-12-16', -2000], ['2026-12-17', 500]]);
  assert.equal(saldoDasContas([contas[0]], dados), 10000 + 600 - 2000 + 500);
});

t('dinheiro das metas: cada real tem uma meta só', () => {
  const aportes = [{ meta_id: 'a', valor: 1000 }, { meta_id: 'b', valor: 621.32 }];
  const d = dinheiroDasMetas(162132, aportes);
  assert.equal(d.atribuido, 162132);
  assert.equal(d.livre, 0);
  assert.equal(dinheiroDasMetas(100000, aportes).livre, -62132); // saldo caiu abaixo do que está nas metas
  assert.equal(dinheiroDasMetas(-500, []).saldo, 0);
});

t('conquistas novas: meta batida que a pessoa ainda não viu', () => {
  const metas = [
    { id: 'a', valor_alvo: 1000, vistas_por: [] },
    { id: 'b', valor_alvo: 2000, vistas_por: [] },
    { id: 'c', valor_alvo: 100, vistas_por: ['u1'] },
    { id: 'd', valor_alvo: 50 },
  ];
  const aportes = [{ meta_id: 'a', valor: 1000 }, { meta_id: 'b', valor: 621.32 }, { meta_id: 'c', valor: 100 }, { meta_id: 'd', valor: 50 }];
  assert.deepEqual(conquistasNovas(metas, aportes, 'u1').map((m) => m.id), ['a', 'd']);
  assert.deepEqual(conquistasNovas(metas, aportes, 'u2').map((m) => m.id), ['a', 'c', 'd']);
});

t('plano B pelo CDI anual pula fim de semana e não conta hoje', () => {
  // 2026-12-18 é sexta; de 14 (seg) até 18: conta 15, 16, 17
  const t4 = taxasPorCdiAnual(14.9, '2026-12-14', '2026-12-18');
  assert.deepEqual(t4.map((x) => x.data), ['2026-12-15', '2026-12-16', '2026-12-17']);
  const anual = (1 + t4[0].pct / 100) ** 252 - 1;
  assert.ok(Math.abs(anual - 0.149) < 1e-9);
  // de sexta 11 até segunda 14: só dias úteis (nenhum entre sáb e dom)
  assert.deepEqual(taxasPorCdiAnual(14.9, '2026-12-11', '2026-12-14').map((x) => x.data), []);
});

t('ganho no mês compara com a última leitura de antes do mês', () => {
  const ls = [
    { data: '2026-11-28', rendido: 40, criado_em: '1' },
    { data: '2026-12-05', rendido: 52.5, criado_em: '2' },
    { data: '2026-12-18', rendido: 61, criado_em: '3' },
  ];
  assert.deepEqual(ganhoNoMes(ls, '2026-12'), { valor: 2100, parcial: false });
  // sem leitura antes do mês: compara dentro do próprio mês e avisa que é parcial
  assert.deepEqual(ganhoNoMes(ls.slice(1), '2026-12'), { valor: 850, parcial: true });
  assert.deepEqual(ganhoNoMes(ls.slice(2), '2026-12'), { valor: null, parcial: true });
  assert.equal(ganhoNoMes(ls, '2027-01'), null);
  assert.equal(ultimaLeitura(ls).data, '2026-12-18');
});

console.log(`\n${n} testes passaram`);
