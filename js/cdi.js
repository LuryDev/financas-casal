// CDI diário vindo do nosso serviço /api/cdi (que lê a série 12 do Banco Central).
// Devolve [{ data, pct }] ou null se não conseguiu. Guarda o resultado do dia no
// navegador para não buscar de novo a cada tela.
const memoria = new Map();

export function taxasCdi(de, ate) {
  const chave = `${de}|${ate}`;
  if (!memoria.has(chave)) {
    const p = baixar(de, ate).catch(() => null);
    memoria.set(chave, p);
    p.then((r) => { if (r === null) memoria.delete(chave); });
  }
  return memoria.get(chave);
}

async function baixar(de, ate) {
  const guardado = `cdi:${de}:${ate}`;
  try { const c = JSON.parse(localStorage.getItem(guardado)); if (Array.isArray(c)) return c; } catch { /* sem cache: segue */ }
  const ctl = new AbortController();
  const limite = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`/api/cdi?de=${de}&ate=${ate}`, { signal: ctl.signal });
    if (!r.ok) throw new Error(`CDI ${r.status}`);
    const lista = await r.json();
    if (!Array.isArray(lista)) throw new Error('CDI inesperado');
    try { localStorage.setItem(guardado, JSON.stringify(lista)); } catch { /* sem armazenamento: tudo bem */ }
    return lista;
  } finally { clearTimeout(limite); }
}
