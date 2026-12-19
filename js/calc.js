// Regras de cálculo do Fresta Digital (Apêndice F, "Como ler o resultado" e "Por onde começar?").
// Funções puras: recebem respostas, devolvem resultados. Nada aqui lê ou grava estado.

export const VALORES = ["0", "1", "2", "3", "NS"];

/** Faixas por número de itens respondidos: [máximo do Nível 1, máximo do Nível 2, máximo do Nível 3]. */
export const FAIXAS = { 4: [4, 8, 12], 3: [3, 6, 9], 2: [2, 4, 6], 1: [1, 2, 3] };

/**
 * Resultado de uma dimensão.
 * @param {(string|null)[]} respostas valores "0".."3", "NS" ou null (sem resposta), um por item
 */
export function calcularDimensao(respostas) {
  const marcados = respostas.filter((v) => v !== null && v !== undefined);
  const ns = marcados.filter((v) => v === "NS").length;
  const numeros = marcados.filter((v) => v !== "NS").map(Number);
  const respondidos = numeros.length;
  const soma = numeros.reduce((a, b) => a + b, 0);
  const completa = marcados.length === respostas.length;
  let nivel = null;
  if (respondidos > 0) {
    const [n1, n2] = FAIXAS[respondidos];
    nivel = soma <= n1 ? 1 : soma <= n2 ? 2 : 3;
  }
  return {
    soma,
    respondidos,
    ns,
    marcados: marcados.length,
    total: respostas.length,
    completa,
    nivel, // null = sem nível (informação insuficiente)
    provisorio: ns > 0 && respondidos > 0,
    media: respondidos ? soma / respondidos : null,
    faixas: respondidos ? FAIXAS[respondidos] : null,
  };
}

/** Faixas em texto, como no apêndice: "0 a 3, 4 a 6 e 7 a 9". */
export function faixasTexto(respondidos) {
  const f = FAIXAS[respondidos];
  if (!f) return "";
  const lo = [0, f[0] + 1, f[1] + 1];
  // Com um item, o apêndice escreve "0 ou 1, 2 e 3".
  const p = f.map((hi, i) => (lo[i] === hi ? `${hi}` : respondidos === 1 ? `${lo[i]} ou ${hi}` : `${lo[i]} a ${hi}`));
  return `${p[0]}, ${p[1]} e ${p[2]}`;
}

/** Itens que pedem atenção: todo item marcado com 0 ou NS. */
export function itensAtencao(itens, respostas) {
  return itens.filter((it) => respostas[it.id] === "0" || respostas[it.id] === "NS")
    .map((it) => ({ id: it.id, valor: respostas[it.id] }));
}

/**
 * Prioridades sugeridas, na ordem do apêndice:
 * (1) itens com NS; (2) itens com 0 em D3 e D4; (3) o item 7.4, antes de qualquer expansão da oferta
 * (sugerido quando marcado com 0, 1 ou 2).
 */
export function sugerirPrioridades(dimensoes, respostas) {
  const out = [];
  for (const d of dimensoes) for (const it of d.itens)
    if (respostas[it.id] === "NS") out.push({ id: it.id, motivo: "ns" });
  for (const d of dimensoes) if (d.id === "D3" || d.id === "D4") for (const it of d.itens)
    if (respostas[it.id] === "0") out.push({ id: it.id, motivo: "zero" });
  const v = respostas["7.4"];
  if ((v === "0" || v === "1" || v === "2") && !out.some((x) => x.id === "7.4"))
    out.push({ id: "7.4", motivo: "expansao" });
  return out;
}
