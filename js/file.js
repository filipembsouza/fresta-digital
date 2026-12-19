// Salvar e abrir arquivos no computador do usuário. Nada é enviado a servidor algum.

let downloads; // capacidade de download quando o site roda dentro do Claude (protótipo)
const pronto = (async () => {
  try { downloads = window.claude?.use ? await window.claude.use("downloads") : null; } catch { downloads = null; }
})();

/** Oferece um arquivo para baixar. Devolve "salvo", "recusado" ou "indisponivel". */
export async function baixar(nome, dados) {
  const blob = dados instanceof Blob ? dados : new Blob([dados], { type: "application/json" });
  if (window.claude?.use) {
    await Promise.race([pronto, new Promise((r) => setTimeout(r, 1500))]);
    if (downloads) {
      try { await downloads.save({ filename: nome, data: blob }); return "salvo"; }
      catch (e) { return e?.code === "declined" ? "recusado" : "indisponivel"; }
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return "salvo";
  } catch { return "indisponivel"; }
}

const IDS = /^[1-7]\.[1-4]$/;
const VAL = new Set(["0", "1", "2", "3", "NS"]);
const txt = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * Valida e normaliza uma aplicação salva. Tudo o que vem do arquivo é tratado como texto.
 * Devolve { estado, versao } ou lança Error.
 */
export function lerAplicacao(texto, estadoVazio) {
  let j;
  try { j = JSON.parse(texto); } catch { throw new Error("json"); }
  if (!j || j.app !== "fresta-digital" || typeof j.respostas !== "object") throw new Error("formato");
  const e = estadoVazio();
  const id = j.identificacao || {};
  for (const k of Object.keys(e.ident)) e.ident[k] = txt(id[k], 300);
  for (const [k, r] of Object.entries(j.respostas || {})) {
    if (!IDS.test(k) || !r || typeof r !== "object") continue;
    e.r[k] = { v: VAL.has(r.v) ? r.v : null, doc: txt(r.doc, 500) };
  }
  if (Array.isArray(j.plano)) {
    e.plano = j.plano.slice(0, 30).map((p) => ({
      item: IDS.test(p?.item) ? p.item : "",
      oque: txt(p?.oque, 3000), quem: txt(p?.quem, 500), com: txt(p?.com, 500), prazo: txt(p?.prazo, 300), registro: txt(p?.registro, 1000),
    }));
  }
  if (Array.isArray(j.escolhidas)) e.escolhidas = j.escolhidas.filter((x) => IDS.test(x)).slice(0, 3);
  e.reflexao = txt(j.reflexao, 5000);
  return { estado: e, versao: txt(j.versaoInstrumento, 20) || "?" };
}

export function serializar(estado) {
  return JSON.stringify({
    app: "fresta-digital",
    versaoInstrumento: "1.0",
    salvoEm: new Date().toISOString(),
    identificacao: estado.ident,
    respostas: estado.r,
    escolhidas: estado.escolhidas,
    plano: estado.plano,
    reflexao: estado.reflexao,
  }, null, 1);
}
