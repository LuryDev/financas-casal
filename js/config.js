// Configuração pública do app. A chave "anon" do Supabase é feita para ficar
// no navegador: quem protege os dados é a RLS do banco (supabase/schema.sql).
// NUNCA coloque aqui a chave "service_role".
export const SUPABASE_URL = '__SUPABASE_URL__';
export const SUPABASE_ANON_KEY = '__SUPABASE_ANON_KEY__';

// O login é por nome. Por trás, o app usa estes e-mails internos (sem envio de e-mail).
export const PESSOAS_LOGIN = [
  { apelido: 'luiz',    nome: 'Luiz',    nomeCompleto: 'Luiz Miguel',       email: 'luiz@casal.app',    cor: '#2C4FA3' },
  { apelido: 'manuela', nome: 'Manuela', nomeCompleto: 'Manuela de Britto', email: 'manuela@casal.app', cor: '#D4742C' },
];
