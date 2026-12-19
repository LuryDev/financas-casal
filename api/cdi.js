// Proxy mínimo do CDI diário (série 12 do Banco Central), para o app não depender
// do CORS do BCB. Só aceita duas datas (AAAA-MM-DD) e devolve [{ data, pct }],
// com pct = taxa do dia em % ao dia. Dado público, sem login.
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const br = (iso) => iso.split('-').reverse().join('/');
const iso = (d) => d.split('/').reverse().join('-');

module.exports = async function handler(req, res) {
  const { de, ate } = req.query || {};
  if (!DATA.test(de || '') || !DATA.test(ate || '')) return res.status(400).json({ erro: 'Use de e ate no formato AAAA-MM-DD.' });
  const dias = (Date.parse(ate) - Date.parse(de)) / 86400000;
  if (!(dias >= 0 && dias <= 400)) return res.status(400).json({ erro: 'Intervalo inválido (máximo 400 dias).' });
  try {
    const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial=${br(de)}&dataFinal=${br(ate)}`;
    const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    // O BCB responde 404 quando não há dia útil no intervalo: para o app, isso é lista vazia.
    if (r.status === 404) return res.status(200).json([]);
    if (!r.ok) return res.status(502).json({ erro: 'Banco Central indisponível.' });
    const linhas = await r.json();
    const out = linhas
      .map((x) => ({ data: iso(String(x.data)), pct: Number(x.valor) }))
      .filter((x) => DATA.test(x.data) && Number.isFinite(x.pct));
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(out);
  } catch {
    return res.status(502).json({ erro: 'Banco Central indisponível.' });
  }
};
