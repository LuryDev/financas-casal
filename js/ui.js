// Helpers de tela. Todo texto vai por nó de texto (nunca innerHTML), então
// nada digitado pelo usuário vira código. innerHTML só é usado nos ícones fixos.
import { fmtBRL, parseMoney } from './logic.js';
import { morcegoPendurado, raposaDormindo } from './bichos.js';

export const $ = (sel, el = document) => el.querySelector(sel);

export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      // variáveis CSS (--cor, --i) precisam de setProperty; Object.assign as ignora
      for (const [nome, valor] of Object.entries(v)) {
        if (nome.startsWith('--')) el.style.setProperty(nome, valor);
        else el.style[nome] = valor;
      }
    }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f == null || f === false) continue;
    el.append(f.nodeType ? f : document.createTextNode(String(f)));
  }
  return el;
}

// Ícones próprios: traço quadrado e grosso, nada de pacote de ícones padrão.
const ICONES = {
  inicio:  '<path d="M3.5 11 12 4l8.5 7M6 9.5V20h5v-5.5h2V20h5V9.5"/>',
  lista:   '<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h7"/>',
  troca:   '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  alvo:    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M22 12h-3"/>',
  mais:    '<path d="M4 7h16M4 12h16M4 17h10"/>',
  plus:    '<path d="M12 5v14M5 12h14"/>',
  esq:     '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  dir:     '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  x:       '<path d="M6 6l12 12M18 6 6 18"/>',
  ok:      '<path d="M5 12.5 10 17.5 19 7"/>',
  lixo:    '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/>',
  olho:    '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  seta:    '<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>',
  cofre:   '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M12 9v1.5M12 13.5V15M9 12h1.5M13.5 12H15"/>',
};
export function icone(nome, tam = 22) {
  return h('span', {
    class: 'ico', 'aria-hidden': 'true',
    html: `<svg viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">${ICONES[nome] || ''}</svg>`,
  });
}

// ───────── aviso rápido ─────────
let toastTimer;
export function aviso(texto, tipo = 'ok') {
  let el = $('#toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.className = `toast ${tipo}`;
  el.textContent = texto;
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

// ───────── folha de baixo (formulários) ─────────
export function folha(titulo, conteudo, { aoFechar } = {}) {
  const voltarFoco = document.activeElement;
  const fundo = h('div', { class: 'fundo' });
  const painel = h('div', { class: 'folha', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
    h('div', { class: 'folha-topo' },
      h('span', { class: 'folha-alca' }),
      h('h2', {}, titulo),
      h('button', { class: 'btn-icone', type: 'button', 'aria-label': 'Fechar', onclick: () => fechar() }, icone('x', 20))),
    h('div', { class: 'folha-corpo' }, conteudo));
  const raiz = h('div', { class: 'folha-raiz' }, fundo, painel);
  document.body.append(raiz);
  document.body.classList.add('travado');
  requestAnimationFrame(() => raiz.classList.add('on'));

  function tecla(e) { if (e.key === 'Escape') fechar(); }
  function fechar() {
    document.removeEventListener('keydown', tecla);
    raiz.classList.remove('on');
    document.body.classList.remove('travado');
    setTimeout(() => raiz.remove(), 260);
    voltarFoco?.focus?.();
    aoFechar?.();
  }
  fundo.addEventListener('click', fechar);
  document.addEventListener('keydown', tecla);
  setTimeout(() => painel.querySelector('input:not([type=hidden]),select,button.principal')?.focus({ preventScroll: true }), 60);
  return { fechar, painel };
}

// ───────── campos de formulário ─────────
export function campo(rotulo, controle, dica) {
  return h('label', { class: 'campo' }, h('span', { class: 'campo-rotulo' }, rotulo), controle, dica ? h('span', { class: 'campo-dica' }, dica) : null);
}

/** Campo de dinheiro com máscara de centavos: digitar 1250 vira R$ 12,50. */
export function campoDinheiro(centavosIniciais = 0, aoMudar) {
  let cents = centavosIniciais;
  const input = h('input', { class: 'dinheiro', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Valor' });
  const pintar = () => { input.value = fmtBRL(cents); };
  input.addEventListener('input', () => {
    const d = input.value.replace(/\D/g, '').slice(0, 11);
    cents = d ? parseMoney(d) : 0;
    pintar();
    aoMudar?.(cents);
  });
  // ao tocar, seleciona tudo: o próximo número digitado substitui o valor (fácil de corrigir no celular)
  input.addEventListener('focus', () => setTimeout(() => input.select(), 0));
  pintar();
  return { el: input, valor: () => cents, definir: (c) => { cents = c; pintar(); aoMudar?.(cents); } };
}

/** Grupo de fichas de escolha única. opcoes: [{valor, rotulo, cor?}] */
export function fichas(opcoes, valorInicial, aoMudar, { nome = '' } = {}) {
  let atual = valorInicial;
  const caixa = h('div', { class: 'fichas', role: 'radiogroup', 'aria-label': nome });
  const pintar = () => {
    for (const b of caixa.children) b.setAttribute('aria-checked', String(b.dataset.valor === String(atual)));
  };
  for (const o of opcoes) {
    caixa.append(h('button', {
      type: 'button', class: 'ficha', role: 'radio', 'data-valor': String(o.valor),
      style: o.cor ? { '--cor': o.cor } : null,
      onclick: () => { atual = o.valor; pintar(); aoMudar?.(atual); },
    }, o.cor ? h('i', { class: 'ponto' }) : null, o.rotulo));
  }
  pintar();
  return { el: caixa, valor: () => atual, definir: (v) => { atual = v; pintar(); aoMudar?.(atual); } };
}

export function selecionar(opcoes, valorInicial) {
  const s = h('select', {}, opcoes.map((o) => h('option', { value: o.valor }, o.rotulo)));
  if (valorInicial != null) s.value = valorInicial;
  return s;
}

export function confirmar(titulo, texto, rotuloOk = 'Excluir') {
  return new Promise((resolve) => {
    let respondeu = false;
    const resp = (v) => { respondeu = true; f.fechar(); resolve(v); };
    const f = folha(titulo, h('div', { class: 'confirma' },
      h('p', {}, texto),
      h('div', { class: 'acoes' },
        h('button', { class: 'btn', type: 'button', onclick: () => resp(false) }, 'Cancelar'),
        h('button', { class: 'btn perigo principal', type: 'button', onclick: () => resp(true) }, rotuloOk))),
    { aoFechar: () => { if (!respondeu) resolve(false); } });
  });
}

// ───────── animação de número ─────────
export function contar(el, de, para, ms = 900) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || de === para) { el.textContent = fmtBRL(para); return; }
  const ini = performance.now();
  const passo = (agora) => {
    const t = Math.min(1, (agora - ini) / ms);
    const e = 1 - Math.pow(1 - t, 4);
    el.textContent = fmtBRL(Math.round(de + (para - de) * e));
    if (t < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// Estado vazio: um bichinho ilustrado + o texto. "raposa" dorme, "morcego" fica pendurado.
export const vazio = (texto, sub, bicho = 'raposa') => h('div', { class: `vazio vazio-${bicho}` },
  h('span', { class: 'vazio-arte', 'aria-hidden': 'true', html: bicho === 'morcego' ? morcegoPendurado() : raposaDormindo() }),
  h('strong', {}, texto), sub ? h('span', {}, sub) : null);
