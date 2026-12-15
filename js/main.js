// Porta de entrada. Só carrega o app se o Supabase já estiver configurado.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const raiz = document.getElementById('app');

if (SUPABASE_URL.startsWith('__') || SUPABASE_ANON_KEY.startsWith('__')) {
  const el = (t, txt) => Object.assign(document.createElement(t), { textContent: txt });
  const box = Object.assign(document.createElement('main'), { className: 'setup' });
  box.append(el('h1', 'Falta ligar o banco'), el('p', 'Preencha SUPABASE_URL e SUPABASE_ANON_KEY em js/config.js. O passo a passo está no LEIA-ME.md.'));
  raiz.replaceChildren(box);
} else {
  try {
    const { iniciar } = await import('./app.js');
    await iniciar(raiz);
  } catch (e) {
    console.error(e);
    const box = Object.assign(document.createElement('main'), { className: 'setup' });
    box.append(
      Object.assign(document.createElement('h1'), { textContent: 'Não consegui abrir o app' }),
      Object.assign(document.createElement('p'), { textContent: 'Verifique a internet e recarregue a página.' }));
    raiz.replaceChildren(box);
  }
}
