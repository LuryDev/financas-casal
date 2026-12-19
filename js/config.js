// Configuração pública do app. A chave "anon" do Supabase é feita para ficar
// no navegador: quem protege os dados é a RLS do banco (supabase/schema.sql).
// NUNCA coloque aqui a chave "service_role".
export const SUPABASE_URL = 'https://vwhiwkhvjghbaumgwdkv.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ3aGl3a2h2amdoYmF1bWd3ZGt2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MzQwODUsImV4cCI6MjExMzIxMDA4NX0.NkpAYuxRRUF-ncEIU6b5wuZx07W8vqYEA6xjiJJ-63c';

// O login é por nome. Por trás, o app usa estes e-mails internos (sem envio de e-mail).
export const PESSOAS_LOGIN = [
  { apelido: 'luiz',    nome: 'Luiz',    nomeCompleto: 'Luiz Miguel',       email: 'luiz@casal.app',    cor: '#6B3FD0' },
  { apelido: 'manuela', nome: 'Manuela', nomeCompleto: 'Manuela de Britto', email: 'manuela@casal.app', cor: '#E0782A' },
];
