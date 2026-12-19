import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, PESSOAS_LOGIN } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

const PAGINA = 1000; // limite padrão do Supabase por requisição

export async function getSessao() {
  const { data } = await sb.auth.getSession();
  return data?.session ?? null;
}

export async function entrar(apelido, senha) {
  const p = PESSOAS_LOGIN.find((x) => x.apelido === apelido);
  if (!p) throw new Error('Pessoa desconhecida.');
  const { error } = await sb.auth.signInWithPassword({ email: p.email, password: senha });
  if (error) {
    throw new Error(/invalid login/i.test(error.message) ? 'Senha incorreta.' : 'Não consegui entrar. Tente de novo.');
  }
}

export const sair = () => sb.auth.signOut();

export async function trocarSenha(nova) {
  const { error } = await sb.auth.updateUser({ password: nova });
  if (error) throw new Error(error.message);
}

/** Lê uma tabela inteira, paginando de 1000 em 1000. */
export async function lerTudo(tabela, colunaOrdem = 'criado_em', crescente = true, desempate = 'id') {
  const linhas = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await sb
      .from(tabela).select('*')
      .order(colunaOrdem, { ascending: crescente })
      .order(desempate)
      .range(de, de + PAGINA - 1);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < PAGINA) break;
  }
  return linhas;
}

export async function inserir(tabela, linha) {
  const { data, error } = await sb.from(tabela).insert(linha).select().single();
  if (error) throw error;
  return data;
}

export async function atualizar(tabela, id, mudancas) {
  const { data, error } = await sb.from(tabela).update(mudancas).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function apagar(tabela, id) {
  const { error } = await sb.from(tabela).delete().eq('id', id);
  if (error) throw error;
}
