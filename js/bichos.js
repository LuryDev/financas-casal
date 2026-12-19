// Morcegos e raposas do app. Todos desenhados à mão em SVG (nada de pacote de
// ilustrações), sem texto digitado pelo usuário: só formas fixas, por isso
// podem entrar via innerHTML. As cores vêm da paleta roxo + amarelo.
import { h } from './ui.js';

export const COR = {
  noite: '#1F1038',     // roxo quase preto (texto, fundos escuros)
  roxo: '#6B3FD0',      // roxo vivo (Luiz)
  profundo: '#4B2E91',
  amarelo: '#FFC62E',
  laranja: '#E0782A',   // raposa (Manuela)
  creme: '#FFF3D6',
};

const ASA = 'M54 20 Q60 9 73 8 Q87 8 95 21 Q89 18 86 25 Q83 20 77 28 Q73 24 68 32 Q63 27 56 33 Z';
const CORPO = 'M48 12 L51 11 L54 2 L57 14 Q58 20 55 26 Q53 33 50 38 L48 43 L46 38 Q43 33 41 26 Q38 20 39 14 L42 2 L45 11 Z';

// Morcego de asas abertas (96×48). As asas batem pela classe .asa no CSS.
export function morcego({ cor = COR.amarelo, olho = COR.noite, classe = '' } = {}) {
  return `<svg class="bicho morcego ${classe}" viewBox="0 0 96 48" aria-hidden="true" focusable="false">
<g fill="${cor}"><g class="asa"><path d="${ASA}"/></g><g class="asa"><path d="${ASA}" transform="matrix(-1 0 0 1 96 0)"/></g><path d="${CORPO}"/></g>
<circle cx="45" cy="17" r="1.3" fill="${olho}"/><circle cx="51" cy="17" r="1.3" fill="${olho}"/></svg>`;
}

// Morcego de cabeça para baixo, de asas fechadas (40×60).
export function morcegoPendurado({ asa = COR.profundo, barriga = COR.roxo, olho = COR.amarelo, corda = COR.noite } = {}) {
  return `<svg class="bicho pendurado" viewBox="0 0 40 60" aria-hidden="true" focusable="false">
<path fill="${corda}" d="M17 0H23V6H17Z"/>
<path fill="${asa}" d="M20 6Q5 16 7 32Q9 43 20 47Q31 43 33 32Q35 16 20 6Z"/>
<path fill="${barriga}" d="M20 8Q14 18 15 34Q16 42 20 45Q24 42 25 34Q26 18 20 8Z"/>
<path fill="${asa}" d="M12 44L11 55L18 49ZM28 44L29 55L22 49ZM13 40Q20 54 27 40Q27 50 20 54Q13 50 13 40Z"/>
<circle cx="17" cy="47" r="1" fill="${olho}"/><circle cx="23" cy="47" r="1" fill="${olho}"/></svg>`;
}

// Cara de raposa (64×64).
export function raposaCara({ corpo = COR.laranja, cara = COR.creme, escuro = COR.noite, classe = '' } = {}) {
  return `<svg class="bicho raposa ${classe}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
<path fill="${corpo}" d="M32 59L7 35L5 5L22 17Q32 14.5 42 17L59 5L57 35Z"/>
<path fill="${escuro}" d="M9 11L19 19L10 27ZM55 11L45 19L54 27Z"/>
<path fill="${cara}" d="M32 59L11 38Q22 38 32 47Q42 38 53 38Z"/>
<path fill="${escuro}" d="M16 32L26 29.5L23.5 34ZM48 32L38 29.5L40.5 34ZM28 53H36L32 59Z"/></svg>`;
}

// Raposa dormindo enrolada na própria cauda (120×64).
export function raposaDormindo() {
  return `<svg class="bicho dorme" viewBox="0 0 120 64" aria-hidden="true" focusable="false">
<path fill="${'#C96A1F'}" d="M20 50Q18 30 42 26Q74 20 92 34Q104 44 96 54Q60 60 20 50Z"/>
<path fill="${COR.laranja}" d="M92 36Q116 38 112 54Q106 62 70 60Q40 62 26 56Q60 58 84 52Q100 48 92 36Z"/>
<path fill="${COR.creme}" d="M112 54Q108 62 94 61Q104 58 106 50Q112 50 112 54Z"/>
<path fill="${COR.laranja}" d="M8 52Q4 40 14 34L12 20L24 28Q34 28 40 34Q46 44 36 54Q22 58 8 52Z"/>
<path fill="${COR.creme}" d="M8 52Q16 50 22 52Q16 57 8 52Z"/>
<path d="M14 43Q18 46 22 43" stroke="${COR.noite}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<circle cx="8.5" cy="51.5" r="1.6" fill="${COR.noite}"/>
<path fill="${COR.noite}" d="M14 23L19 27L14 30Z"/></svg>`;
}

// Marca do app: morcego amarelo num quadrado roxo.
export function marca() {
  return `<svg class="marca-svg" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
<rect width="44" height="44" rx="12" fill="${COR.noite}"/>
<svg x="4" y="12" width="36" height="18" viewBox="0 0 96 48"><g fill="${COR.amarelo}"><g class="asa"><path d="${ASA}"/></g><g class="asa"><path d="${ASA}" transform="matrix(-1 0 0 1 96 0)"/></g><path d="${CORPO}"/></g></svg></svg>`;
}

// Cena da tela de entrada: lua, morcegos e duas raposas espiando da colina.
export function cenaNoite() {
  const m = (x, y, w, cor, classe) =>
    `<svg x="${x}" y="${y}" width="${w}" height="${w / 2}" viewBox="0 0 96 48" class="voa ${classe}"><g fill="${cor}"><g class="asa"><path d="${ASA}"/></g><g class="asa"><path d="${ASA}" transform="matrix(-1 0 0 1 96 0)"/></g><path d="${CORPO}"/></g></svg>`;
  const raposa = (x, y, w, corpo, classe) =>
    `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 64 64" class="${classe}"><path fill="${corpo}" d="M32 59L7 35L5 5L22 17Q32 14.5 42 17L59 5L57 35Z"/><path fill="${COR.noite}" d="M9 11L19 19L10 27ZM55 11L45 19L54 27Z"/><path fill="${COR.creme}" d="M32 59L11 38Q22 38 32 47Q42 38 53 38Z"/><path fill="${COR.noite}" d="M16 32L26 29.5L23.5 34ZM48 32L38 29.5L40.5 34ZM28 53H36L32 59Z"/></svg>`;
  const estrela = (x, y, n) => `<rect class="estrela e${n}" x="${x}" y="${y}" width="3" height="3"/>`;
  return `<svg class="cena" viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<rect width="320" height="170" fill="${COR.noite}"/>
<g fill="${COR.amarelo}">${estrela(24, 22, 1)}${estrela(86, 14, 2)}${estrela(150, 36, 3)}${estrela(196, 12, 1)}${estrela(302, 24, 2)}${estrela(284, 96, 3)}${estrela(14, 76, 2)}</g>
<circle cx="246" cy="58" r="32" fill="${COR.amarelo}"/>
<circle cx="234" cy="48" r="6" fill="#F0B016"/><circle cx="258" cy="72" r="8" fill="#F0B016"/><circle cx="262" cy="44" r="3.5" fill="#F0B016"/>
${m(212, 38, 68, COR.noite, 'b1')}
${m(36, 30, 40, COR.amarelo, 'b2')}${m(116, 58, 28, COR.amarelo, 'b3')}${m(168, 20, 24, COR.amarelo, 'b4')}
${raposa(58, 62, 62, COR.laranja, 'fx1')}${raposa(196, 82, 50, '#C9561A', 'fx2')}
<path d="M0 170V132Q60 106 120 124Q180 140 230 122Q280 108 320 126V170Z" fill="${COR.profundo}"/>
<path d="M0 170V150Q70 134 140 150Q220 166 320 144V170Z" fill="#35207A"/></svg>`;
}

// Elemento pronto para usar nas telas.
export function bicho(svg, classe = '') {
  return h('span', { class: `bicho-wrap ${classe}`.trim(), 'aria-hidden': 'true', html: svg });
}

// Avatar das pessoas: Luiz é o morcego, Manuela é a raposa. Outros nomes ficam com a inicial.
const ANIMAL = { luiz: 'morcego', manuela: 'raposa' };
export function animalDe(nome) {
  return ANIMAL[String(nome || '').trim().split(/\s+/)[0].toLowerCase()] || null;
}
export function rostoAvatar(animal, corFundo) {
  if (animal === 'morcego') return morcego({ cor: COR.amarelo, olho: corFundo });
  if (animal === 'raposa') return raposaCara({ corpo: COR.creme, cara: '#FFFFFF', escuro: corFundo });
  return null;
}
