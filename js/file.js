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
