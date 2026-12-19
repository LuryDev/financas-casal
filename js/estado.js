// Estado do app em memória + gravação no banco.
import * as db from './db.js';
import { monthKey, todayStr } from './logic.js';

export const E = {
  eu: null,          // membro logado
  casal: null,
  membros: [],
  contas: [], categorias: [], lancamentos: [], retiradas: [],
  devolucoes: [], acertos: [], metas: [], aportes: [], rendimentos: [], cofrinho_config: [],
  mes: monthKey(todayStr()),
  aoMudar: () => {},
};

export const TABELAS = ['contas', 'categorias', 'lancamentos', 'retiradas', 'devolucoes', 'acertos', 'metas', 'aportes', 'rendimentos', 'cofrinho_config'];

export const pessoa = (id) => E.membros.find((m) => m.user_id === id);
export const outra = (id) => E.membros.find((m) => m.user_id !== id);
export const curto = (m) => (m?.nome ?? '').split(' ')[0];
export const categoria = (id) => E.categorias.find((c) => c.id === id);
export const conta = (id) => E.contas.find((c) => c.id === id);

export async function carregarTudo(userId) {
  const [membros, casais, ...resto] = await Promise.all([
    db.lerTudo('membros', 'nome', true, 'user_id'),
    db.lerTudo('casais', 'criado_em'),
    ...TABELAS.map((t) => db.lerTudo(t, 'criado_em')),
  ]);
  E.membros = membros.sort((a, b) => (a.user_id === userId ? -1 : b.user_id === userId ? 1 : a.nome.localeCompare(b.nome)));
  E.eu = membros.find((m) => m.user_id === userId) ?? null;
  E.casal = casais[0] ?? null;
  TABELAS.forEach((t, i) => { E[t] = resto[i]; });
  if (!E.eu || !E.casal) throw new Error('Esta conta ainda não está ligada a um casal.');
}

export async function recarregar(...tabelas) {
  const lista = tabelas.length ? tabelas : TABELAS;
  const dados = await Promise.all(lista.map((t) => db.lerTudo(t, 'criado_em')));
  lista.forEach((t, i) => { E[t] = dados[i]; });
  E.aoMudar();
}

/** Cria (sem id) ou atualiza (com id) e atualiza a tela. */
export async function gravar(tabela, dados, id = null, tambem = []) {
  const linha = id ? await db.atualizar(tabela, id, dados) : await db.inserir(tabela, { ...dados, casal_id: E.casal.id });
  await recarregar(tabela, ...tambem);
  return linha;
}

export async function excluir(tabela, id, tambem = []) {
  await db.apagar(tabela, id);
  await recarregar(tabela, ...tambem);
}
