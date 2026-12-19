import { PESSOAS_LOGIN } from './config.js';
import * as db from './db.js';
import { h, icone } from './ui.js';
import { E, carregarTudo, recarregar } from './estado.js';
import { verificarConquistas } from './conquista.js';
import { inicio } from './views/inicio.js';
import { lancamentos } from './views/lancamentos.js';
import { acerto } from './views/acerto.js';
import { metas } from './views/metas.js';
import { mais } from './views/mais.js';
import { folhaNovo, folhaMeta } from './folhas.js';
import { avatar } from './views/comum.js';
import { bicho, cenaNoite, marca, raposaDormindo } from './bichos.js';

const marcaLogo = () => h('span', { class: 'marca-logo', html: marca() });

const ROTAS = {
  inicio:      { rotulo: 'Início',      icone: 'inicio', ver: inicio,      fab: () => folhaNovo('despesa'), fabRotulo: 'Novo lançamento' },
  lancamentos: { rotulo: 'Lançamentos', icone: 'lista',  ver: lancamentos, fab: () => folhaNovo('despesa'), fabRotulo: 'Novo lançamento' },
  acerto:      { rotulo: 'Acerto',      icone: 'troca',  ver: acerto,      fab: () => folhaNovo('retirada'), fabRotulo: 'Nova retirada' },
  metas:       { rotulo: 'Metas',       icone: 'alvo',   ver: metas,       fab: () => folhaMeta(), fabRotulo: 'Nova meta' },
  mais:        { rotulo: 'Mais',        icone: 'mais',   ver: mais,        fab: null },
};
const ORDEM = Object.keys(ROTAS);

const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento: tudo bem */ } };
const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export async function iniciar(raiz) {
  db.sb.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') location.reload(); });
  const sessao = await db.getSessao();
  if (!sessao) return telaLogin(raiz);
  return abrirApp(raiz, sessao.user.id);
}

// ═════════════ login ═════════════
function telaLogin(raiz) {
  let escolhido = ler('ultimo-login');
  if (!PESSOAS_LOGIN.some((p) => p.apelido === escolhido)) escolhido = PESSOAS_LOGIN[0].apelido;

  const msg = h('p', { class: 'erro-login', role: 'alert' });
  const senha = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Sua senha', id: 'senha', required: true, enterkeyhint: 'go' });
  const olho = h('button', { class: 'btn-icone', type: 'button', 'aria-label': 'Mostrar senha', onclick: () => {
    senha.type = senha.type === 'password' ? 'text' : 'password';
    olho.setAttribute('aria-label', senha.type === 'password' ? 'Mostrar senha' : 'Esconder senha');
  } }, icone('olho', 20));
  const botoes = PESSOAS_LOGIN.map((p) => h('button', {
    type: 'button', class: 'pessoa-btn', 'aria-pressed': String(p.apelido === escolhido),
    onclick: () => { escolhido = p.apelido; botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(PESSOAS_LOGIN[i].apelido === escolhido))); senha.focus(); },
  }, avatar({ nome: p.nome, cor: p.cor }, 'g'), h('b', {}, p.nome)));
  const entrar = h('button', { class: 'btn principal grande', type: 'submit' }, 'Entrar');

  const form = h('form', { class: 'login', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    if (!senha.value) { msg.textContent = 'Digite a senha.'; return; }
    entrar.disabled = true; entrar.textContent = 'Entrando…'; msg.textContent = '';
    try {
      await db.entrar(escolhido, senha.value);
      guardar('ultimo-login', escolhido);
      const s = await db.getSessao();
      await abrirApp(raiz, s.user.id);
    } catch (err) {
      msg.textContent = err.message;
      senha.value = '';
      form.classList.remove('tremer'); void form.offsetWidth; form.classList.add('tremer');
      entrar.disabled = false; entrar.textContent = 'Entrar';
      senha.focus();
    }
  } },
  h('div', { class: 'login-cena', html: cenaNoite() }),
  h('div', { class: 'marca' }, marcaLogo(), 'Contas a Dois'),
  h('h1', {}, 'Quem está entrando?'),
  h('div', { class: 'login-pessoas', role: 'group', 'aria-label': 'Quem está entrando' }, botoes),
  h('label', { class: 'campo' }, h('span', { class: 'campo-rotulo' }, 'Senha'), h('div', { class: 'senha-wrap' }, senha, olho)),
  msg, entrar);
  raiz.replaceChildren(form);
}

// ═════════════ app ═════════════
async function abrirApp(raiz, userId) {
  raiz.replaceChildren(h('div', { class: 'carregando' }, marcaLogo()));
  try {
    await carregarTudo(userId);
  } catch (e) {
    console.error(e);
    raiz.replaceChildren(h('main', { class: 'setup' },
      h('h1', {}, 'Conta sem casal'),
      h('p', {}, e.message || 'Não consegui carregar seus dados.'),
      h('button', { class: 'btn', type: 'button', onclick: async () => { await db.sair(); location.reload(); } }, 'Sair')));
    return;
  }

  const vista = h('main', { class: 'vista', id: 'vista', tabindex: '-1' });
  const marcador = h('i', { class: 'marcador', 'aria-hidden': 'true' });
  const itens = ORDEM.map((k) => h('button', {
    class: 'nav-item', type: 'button', 'data-rota': k, onclick: () => { location.hash = `#/${k}`; },
  }, icone(ROTAS[k].icone, 22), h('span', {}, ROTAS[k].rotulo)));
  const nav = h('nav', { class: 'nav', 'aria-label': 'Principal' },
    h('div', { class: 'marca' }, marcaLogo(), 'Contas a Dois'), marcador, itens,
    h('div', { class: 'nav-rodape' }, bicho(raposaDormindo(), 'nav-fox'), h('span', { class: 'mudo pequeno' }, E.casal.nome)));
  const fab = h('button', { class: 'fab', type: 'button', onclick: () => ROTAS[rotaAtual()].fab?.() }, icone('plus', 28));
  raiz.replaceChildren(h('div', { class: 'shell' }, vista, nav, fab));

  const rotaAtual = () => {
    const r = location.hash.replace(/^#\/?/, '');
    return ROTAS[r] ? r : 'inicio';
  };

  function desenhar(animar) {
    const rota = rotaAtual();
    const def = ROTAS[rota];
    itens.forEach((b) => (b.dataset.rota === rota ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    nav.style.setProperty('--idx', String(ORDEM.indexOf(rota)));
    marcador.style.setProperty('--idx', String(ORDEM.indexOf(rota)));
    fab.hidden = !def.fab;
    fab.setAttribute('aria-label', def.fabRotulo ?? '');
    document.title = `${def.rotulo} · Contas a Dois`;
    const topo = vista.scrollTop; void topo;
    const y = window.scrollY;
    vista.classList.toggle('entrando', animar);
    vista.replaceChildren(def.ver());
    if (animar) window.scrollTo({ top: 0 }); else window.scrollTo({ top: y });
  }

  E.aoMudar = () => { desenhar(false); verificarConquistas(); };
  window.addEventListener('hashchange', () => desenhar(true));
  desenhar(true);
  verificarConquistas();

  // Quando voltar para o app, busca o que o outro lançou.
  let ultima = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < 20000) return;
    ultima = Date.now();
    try { await recarregar(); } catch { /* sem rede: mantém o que já está na tela */ }
  });
}
