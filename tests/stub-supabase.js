// Banco de mentira em memória, só para testar a interface sem internet.
// Imita o pedaço da API do supabase-js que o app usa.
let seq = 0;
const id = (p) => `${p}-${++seq}`;
const hoje = new Date();
const pad = (n) => String(n).padStart(2, '0');
const dia = (menos) => { const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - menos); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const L = 'u-luiz', M = 'u-manu', C = 'casal-1';
const db = {
  casais: [{ id: C, nome: 'Luiz e Manuela', criado_em: '2026-12-01T00:00:00Z' }],
  membros: [
    { user_id: L, casal_id: C, nome: 'Luiz Miguel', cor: '#6B3FD0' },
    { user_id: M, casal_id: C, nome: 'Manuela de Britto', cor: '#E0782A' },
  ],
  contas: [
    { id: 'ct1', casal_id: C, nome: 'Conta conjunta', tipo: 'conta', saldo_inicial: 3000, arquivada: false, criado_em: '2026-12-01T00:00:01Z' },
    { id: 'ct2', casal_id: C, nome: 'Cartão de crédito', tipo: 'cartao', saldo_inicial: 0, arquivada: false, criado_em: '2026-12-01T00:00:02Z' },
    { id: 'ct3', casal_id: C, nome: 'Dinheiro', tipo: 'dinheiro', saldo_inicial: 150, arquivada: false, criado_em: '2026-12-01T00:00:03Z' },
  ],
  categorias: [
    ['cat-mercado', 'Mercado', 'despesa', '#2B7A4B', 600], ['cat-moradia', 'Moradia', 'despesa', '#4B2E91', null],
    ['cat-lazer', 'Lazer', 'despesa', '#C23B7B', 150], ['cat-rest', 'Restaurantes', 'despesa', '#E0782A', null],
    ['cat-outros', 'Outros', 'despesa', '#857A99', null], ['cat-sal', 'Salário', 'receita', '#2B7A4B', null],
  ].map(([i, nome, tipo, cor, lim], n) => ({ id: i, casal_id: C, nome, tipo, cor, limite_mensal: lim, criado_em: `2026-12-01T00:01:0${n}Z` })),
  lancamentos: [
    { id: 'l1', casal_id: C, tipo: 'receita', valor: 6200, descricao: 'Salário do Luiz', categoria_id: 'cat-sal', conta_id: 'ct1', pessoa_id: L, parte_pagador: 50, data: dia(10), criado_em: '2026-12-02T10:00:00Z' },
    { id: 'l2', casal_id: C, tipo: 'despesa', valor: 480.9, descricao: 'Mercado da semana', categoria_id: 'cat-mercado', conta_id: 'ct1', pessoa_id: L, parte_pagador: 50, data: dia(3), criado_em: '2026-12-03T10:00:00Z' },
    { id: 'l3', casal_id: C, tipo: 'despesa', valor: 162, descricao: 'Cinema e lanche', categoria_id: 'cat-lazer', conta_id: 'ct2', pessoa_id: M, parte_pagador: 50, data: dia(1), criado_em: '2026-12-04T10:00:00Z' },
    { id: 'l4', casal_id: C, tipo: 'despesa', valor: 1500, descricao: 'Aluguel', categoria_id: 'cat-moradia', conta_id: 'ct1', pessoa_id: M, parte_pagador: 50, data: dia(0), criado_em: '2026-12-05T10:00:00Z' },
  ],
  retiradas: [
    { id: 'r1', casal_id: C, pessoa_id: M, conta_id: 'ct1', motivo: 'Presente da minha mãe', valor_retirado: 250, valor_a_devolver: 250, data: dia(5), observacao: null, criado_em: '2026-12-06T10:00:00Z' },
  ],
  devolucoes: [{ id: 'd1', casal_id: C, retirada_id: 'r1', conta_id: 'ct1', valor: 100, data: dia(2), criado_em: '2026-12-07T10:00:00Z' }],
  acertos: [], metas: [
    { id: 'm1', casal_id: C, nome: 'Viagem de fim de ano', valor_alvo: 5000, prazo: '2027-11-30', cor: '#FFC62E', vistas_por: [], criado_em: '2026-12-08T10:00:00Z' },
    { id: 'm2', casal_id: C, nome: 'Reserva de emergência', valor_alvo: 300, prazo: null, cor: '#6B3FD0', vistas_por: [], criado_em: '2026-12-08T10:30:00Z' },
  ],
  rendimentos: [], cofrinho_config: [],
  aportes: [
    { id: 'a1', casal_id: C, meta_id: 'm1', pessoa_id: L, valor: 1250, data: dia(4), criado_em: '2026-12-08T11:00:00Z' },
    { id: 'a2', casal_id: C, meta_id: 'm2', pessoa_id: L, valor: 300, data: dia(4), criado_em: '2026-12-08T11:30:00Z' },
  ],
};

const senhas = { 'luiz@casal.app': ['senha-teste-1', L], 'manuela@casal.app': ['senha-teste-2', M] };
let sessao = null;
const ouvintes = [];

export function createClient() {
  function tabela(nome) {
    let op = 'select', payload = null; const filtros = []; const ord = []; let faixa = null, unico = false;
    const executar = async () => {
      if (!sessao) return { data: null, error: { message: 'JWT required' } };
      const linhas = db[nome];
      const casa = (r) => filtros.every(([c, v]) => r[c] === v);
      if (op === 'insert') {
        const novo = { id: id(nome), criado_em: new Date().toISOString(), ...payload };
        if (nome === 'lancamentos' && !novo.data) novo.data = dia(0);
        linhas.push(novo);
        return { data: unico ? novo : [novo], error: null };
      }
      if (op === 'update') {
        const r = linhas.find(casa);
        if (!r) return { data: null, error: { message: 'not found' } };
        Object.assign(r, payload);
        return { data: unico ? r : [r], error: null };
      }
      if (op === 'delete') {
        for (let i = linhas.length - 1; i >= 0; i--) if (casa(linhas[i])) {
          const apagado = linhas.splice(i, 1)[0];
          if (nome === 'retiradas') db.devolucoes = db.devolucoes.filter((d) => d.retirada_id !== apagado.id);
          if (nome === 'metas') db.aportes = db.aportes.filter((a) => a.meta_id !== apagado.id);
        }
        return { data: null, error: null };
      }
      // como o Postgres de verdade: ordenar por coluna que não existe é erro
      for (const [c] of ord) if (linhas.length && !(c in linhas[0])) return { data: null, error: { message: `column ${nome}.${c} does not exist` } };
      let r = linhas.filter(casa);
      for (const [c, asc] of [...ord].reverse()) r = [...r].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (asc ? 1 : -1));
      if (faixa) r = r.slice(faixa[0], faixa[1] + 1);
      return { data: r.map((x) => ({ ...x })), error: null };
    };
    const api = {
      select() { return api; },
      insert(p) { op = 'insert'; payload = p; return api; },
      update(p) { op = 'update'; payload = p; return api; },
      delete() { op = 'delete'; return api; },
      eq(c, v) { filtros.push([c, v]); return api; },
      order(c, o) { ord.push([c, o?.ascending !== false]); return api; },
      range(a, b) { faixa = [a, b]; return api; },
      single() { unico = true; return api; },
      then(res, rej) { return executar().then(res, rej); },
    };
    return api;
  }
  return {
    from: tabela,
    auth: {
      async getSession() { return { data: { session: sessao } }; },
      async signInWithPassword({ email, password }) {
        const s = senhas[email];
        if (!s || s[0] !== password) return { data: null, error: { message: 'Invalid login credentials' } };
        sessao = { user: { id: s[1], email } };
        return { data: { session: sessao }, error: null };
      },
      async signOut() { sessao = null; ouvintes.forEach((f) => f('SIGNED_OUT')); return { error: null }; },
      async updateUser() { return { data: {}, error: null }; },
      onAuthStateChange(f) { ouvintes.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
    },
  };
}
