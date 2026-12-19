// Relatório: PDF (pdfmake, carregado só quando pedido), versão para impressão e resumo em texto.
import { calcularDimensao, faixasTexto, itensAtencao } from "./calc.js";
import { UI } from "./ui-text.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBR = (iso) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : iso || "");
const hoje = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };

function carregar(src) {
  return new Promise((ok, erro) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s);
  });
}
let pdfPronto;
async function pdfMake() {
  if (!pdfPronto) pdfPronto = (async () => {
    await carregar("js/vendor/pdfmake.min.js");
    await carregar("js/vendor/atkinson-vfs.js");
    const pm = window.pdfMake;
    pm.vfs = window.FRESTA_VFS;
    pm.fonts = { Atkinson: { normal: "AtkinsonHyperlegible-Regular.ttf", bold: "AtkinsonHyperlegible-Bold.ttf", italics: "AtkinsonHyperlegible-Regular.ttf", bolditalics: "AtkinsonHyperlegible-Bold.ttf" } };
    return pm;
  })();
  return pdfPronto;
}

/** Dados calculados usados por todas as saídas. */
export function compilar(C, S) {
  const resp = Object.fromEntries(Object.entries(S.r).map(([k, v]) => [k, v.v]));
  const dims = C.dimensoes.map((d) => {
    const c = calcularDimensao(d.itens.map((it) => resp[it.id] ?? null));
    const lv = c.completa && c.nivel ? C.niveis[c.nivel - 1] : null;
    const leitura = c.completa && c.nivel ? d.leituras[c.nivel - 1] : null;
    return { d, c, lv, leitura, atencao: itensAtencao(d.itens, resp) };
  });
  return { resp, dims };
}

function nivelTexto(x) {
  if (!x.c.completa) return UI.emPreenchimento(x.c.marcados);
  if (!x.c.nivel) return "Sem nível: informação insuficiente";
  return `Nível ${x.c.nivel} – ${x.lv.nome}${x.c.provisorio ? " (provisório)" : ""}`;
}
const quemTexto = (S) => S.ident.quem || "";

// ---------------- PDF ----------------
const AZ = "#1F5EFF", FUNDO = "#EAF1FF", TINTA = "#0B1B36", CINZA = "#3A4A66";

function cabecalho(C, titulo, exemplo) {
  return [
    { columns: [
      { width: "*", stack: [
        { text: "Fresta Digital", fontSize: 20, bold: true, color: TINTA },
        { text: titulo, fontSize: 11, color: CINZA, margin: [0, 2, 0, 0] },
      ] },
      { width: "auto", stack: [
        { text: `Versão ${C.versao}`, alignment: "right", fontSize: 9, color: CINZA },
        { text: UI.pdf.geradoEm(hoje()), alignment: "right", fontSize: 9, color: CINZA },
        exemplo ? { text: UI.pdf.exemplo, alignment: "right", bold: true, color: "#B00020", margin: [0, 4, 0, 0] } : "",
      ] },
    ] },
    { canvas: [{ type: "rect", x: 0, y: 6, w: 515, h: 3, color: AZ }], margin: [0, 0, 0, 10] },
  ];
}
const h2 = (t) => ({ text: t, fontSize: 13, bold: true, color: TINTA, margin: [0, 14, 0, 6], headlineLevel: 1 });
const tabela = (widths, body, header = 1) => ({
  table: { headerRows: header, widths, body, dontBreakRows: true },
  layout: { hLineColor: () => "#C9D8F5", vLineColor: () => "#C9D8F5", fillColor: (r) => (r < header ? FUNDO : null), paddingTop: () => 4, paddingBottom: () => 4 },
  fontSize: 9,
});
const th = (t) => ({ text: t, bold: true });
// Evita título sozinho no fim da página.
const quebra = (atual, seguintes) => atual.headlineLevel === 1 && (seguintes.length === 0 || seguintes[0].startPosition?.pageNumber !== atual.startPosition.pageNumber);

function rodape(C) {
  return (atual, total) => ({
    columns: [
      { text: `Fresta Digital ${C.versao} · conteúdo CC BY 4.0`, fontSize: 8, color: CINZA },
      { text: `${atual} / ${total}`, alignment: "right", fontSize: 8, color: CINZA },
    ], margin: [40, 10, 40, 0],
  });
}

function docRelatorio(C, S, exemplo) {
  const { dims } = compilar(C, S);
  const ident = [
    ["Unidade prisional", S.ident.unidade], ["Escola", S.ident.escola], ["Data", dataBR(S.ident.data)],
    ["Responsáveis pelo preenchimento", S.ident.responsaveis], ["Quem responde", quemTexto(S)],
    ["Há hoje atividade educacional com tecnologias digitais conectadas na unidade?", S.ident.ativ],
  ];
  const content = [...cabecalho(C, "Relatório do checklist diagnóstico", exemplo)];
  content.push(tabela([180, "*"], ident.map(([k, v]) => [th(k), v || "—"]), 0));

  content.push(h2(UI.pdf.perfil));
  content.push({ text: UI.resultadoIntro, fontSize: 9, color: CINZA, margin: [0, 0, 0, 6] });
  content.push(tabela([170, 130, "*"], [
    [th("Dimensão"), th("Média de 0 a 3"), th("Nível")],
    ...dims.map((x) => {
      const w = x.c.completa && x.c.media !== null ? (x.c.media / 3) * 120 : 0;
      return [`${x.d.id}. ${x.d.nome}`,
        { canvas: [{ type: "rect", x: 0, y: 2, w: 120, h: 8, color: FUNDO }, { type: "rect", x: 0, y: 2, w: Math.max(w, 0.01), h: 8, color: AZ }] },
        nivelTexto(x)];
    }),
  ]));

  content.push(h2(UI.pdf.itens));
  for (const x of dims) {
    content.push({ text: `${x.d.id}. ${x.d.nome}`, bold: true, fontSize: 10, margin: [0, 6, 0, 3], headlineLevel: 1 });
    content.push(tabela([26, "*", 40, 120], [
      [th("Item"), th("Condição examinada"), th("Estágio"), th(UI.ondeRegistrado)],
      ...x.d.itens.map((it) => [it.id, { stack: [it.texto, { text: `${UI.nivelDecisao}: ${it.nivelDecisao}`, color: CINZA, fontSize: 8, margin: [0, 2, 0, 0] }] },
        { text: S.r[it.id]?.v ?? UI.pdf.semResposta, alignment: "center", bold: true }, S.r[it.id]?.doc || ""]),
    ]));
    const c = x.c;
    content.push({ text: c.respondidos ? UI.calcLinha(c.soma, c.respondidos, c.ns, faixasTexto(c.respondidos)) + ` · ${nivelTexto(x)}` : nivelTexto(x), fontSize: 8.5, color: CINZA, margin: [0, 3, 0, 0] });
  }

  content.push(h2(UI.pdf.leituras));
  for (const x of dims) {
    const bloco = [{ text: `${x.d.id}. ${x.d.nome} · ${nivelTexto(x)}`, bold: true, fontSize: 10, margin: [0, 6, 0, 3] }];
    if (x.leitura) {
      for (const [k, v] of x.leitura.leitura) bloco.push({ text: [{ text: `${k}: `, bold: true }, v], fontSize: 9, margin: [0, 0, 0, 2] });
      bloco.push({ text: `${UI.orientacoes}:`, bold: true, fontSize: 9, margin: [0, 3, 0, 1] });
      bloco.push({ ul: x.leitura.orientacoes, fontSize: 9 });
    } else if (x.c.completa && !x.c.nivel) {
      bloco.push({ text: UI.semNivelTexto, fontSize: 9 });
    }
    if (x.atencao.length) bloco.push({ text: [{ text: `${UI.atencao}: `, bold: true }, x.atencao.map((a) => `${a.id} (${a.valor})`).join(", ") + "."], fontSize: 9, margin: [0, 3, 0, 0] });
    content.push({ stack: bloco, unbreakable: true });
  }

  content.push(h2(UI.planoTitulo));
  const linhas = S.plano.filter((p) => Object.values(p).some(Boolean));
  content.push(tabela([30, "*", 70, 80, 60, 90], [
    UI.colunas.map(th),
    ...(linhas.length ? linhas.map((p) => [p.item, p.oque, p.quem, p.com, p.prazo, p.registro]) : [[{ text: "—", colSpan: 6 }, "", "", "", "", ""]]),
  ]));
  content.push({ unbreakable: true, stack: [
    h2(UI.reflexaoTitulo),
    { text: C.textos.reflexaoFinal.replace(/^Reflexão final \(sem pontuação\)\.\s*/, ""), fontSize: 9, color: CINZA },
    { stack: C.textos.reflexaoPerguntas || [], fontSize: 9, color: CINZA, margin: [12, 2, 0, 0] },
    { text: S.reflexao || "—", fontSize: 10, margin: [0, 4, 0, 0] },
  ] });
  content.push({ text: C.textos.nota, fontSize: 8.5, color: CINZA, margin: [0, 18, 0, 6] });
  content.push({ text: [{ text: `${UI.citarTitulo}: `, bold: true }, UI.citar], fontSize: 8, color: CINZA });
  content.push(blocoInstitucional());
  return { content, pageBreakBefore: quebra, footer: rodape(C), pageSize: "A4", pageMargins: [40, 40, 40, 44], defaultStyle: { font: "Atkinson", fontSize: 10, color: TINTA, lineHeight: 1.2 }, info: { title: "Fresta Digital – relatório", author: "Fresta Digital" } };
}

function docEmBranco(C) {
  const T = C.textos;
  const linha = (rotulo) => ({ text: rotulo, margin: [0, 6, 0, 0] });
  const content = [...cabecalho(C, C.titulo.charAt(0) + C.titulo.slice(1).toLowerCase(), false)];
  content.push({ text: T.paraQueServe, margin: [0, 0, 0, 6] }, { text: T.quemResponde, margin: [0, 0, 0, 6] });
  content.push(h2("Identificação"));
  T.identificacaoModelo.forEach((l) => content.push(linha(l)));
  content.push(h2("Como responder"));
  content.push({ text: T.comoResponder });
  content.push({ ul: C.escala.map((e) => e.linha), margin: [0, 4, 0, 6] });
  content.push({ text: T.regrasIntro });
  content.push({ stack: T.regras, margin: [12, 4, 0, 0] });
  content.push({ text: "Quadro F1 – Itens do checklist", bold: true, margin: [0, 12, 0, 4], pageBreak: "before" });
  for (const d of C.dimensoes) {
    content.push(tabela([24, "*", 16, 16, 16, 16, 18, 90], [
      [th("Item"), th(`${d.id}. ${d.nome}`), th("0"), th("1"), th("2"), th("3"), th("NS"), th(UI.ondeRegistrado)],
      ...d.itens.map((it) => [it.id, { stack: [it.texto, { text: `${UI.nivelDecisao}: ${it.nivelDecisao}`, color: CINZA, fontSize: 8 }] }, "", "", "", "", "", ""]),
      [{ text: d.linhaSoma, colSpan: 8, fontSize: 8.5 }, "", "", "", "", "", "", ""],
    ]));
    content.push({ text: "", margin: [0, 0, 0, 6] });
  }
  content.push({ text: T.fonteF1, fontSize: 8, color: CINZA });
  content.push({ text: T.comoLer, margin: [0, 10, 0, 6], pageBreak: "before" }, { text: T.quadroF2Intro });
  content.push({ text: "Quadro F2 – Leitura e orientações por dimensão e nível", bold: true, margin: [0, 10, 0, 4] });
  for (const d of C.dimensoes) {
    content.push(tabela([80, "*", "*"], [
      [th(`${d.id}. ${d.nome}`), th("Leitura"), th("Orientações")],
      ...d.leituras.map((l) => {
        const n = C.niveis[l.nivel - 1];
        return [{ text: [{ text: `Nível ${n.nivel}\n`, bold: true }, `${n.nome}\n(${n.faixa})`] },
          { stack: l.leitura.map(([k, v]) => ({ text: [{ text: `${k}: `, bold: true }, v], margin: [0, 0, 0, 3] })) },
          { ul: l.orientacoes }];
      }),
    ]));
    content.push({ text: "", margin: [0, 0, 0, 6] });
  }
  content.push({ text: T.fonteF2, fontSize: 8, color: CINZA });
  content.push({ text: T.porOndeComecar, margin: [0, 10, 0, 6], pageBreak: "before" }, { text: T.comoUsarPlano, margin: [0, 0, 0, 6] });
  const ex = C.planoExemplo.linha;
  content.push({ text: "Quadro F3 – Plano de ação", bold: true, margin: [0, 6, 0, 4] });
  content.push(tabela([36, "*", 70, 80, 60, 90], [
    C.planoExemplo.colunas.map(th), ex.map((t) => ({ text: t, color: CINZA })),
    ...Array.from({ length: 4 }, () => [{ text: "\n\n\n" }, "", "", "", "", ""]),
  ]));
  content.push({ text: T.fonteF3, fontSize: 8, color: CINZA });
  content.push({ text: T.reflexaoFinal, margin: [0, 12, 0, 4] });
  content.push({ stack: T.reflexaoPerguntas || [], margin: [12, 0, 0, 4] });
  content.push({ canvas: [0, 1, 2, 3].map((i) => ({ type: "line", x1: 0, y1: 18 + i * 20, x2: 515, y2: 18 + i * 20, lineColor: "#C9D8F5" })) });
  content.push({ text: T.nota, fontSize: 8.5, color: CINZA, margin: [0, 14, 0, 6] });
  content.push({ text: [{ text: `${UI.citarTitulo}: `, bold: true }, UI.citar], fontSize: 8, color: CINZA });
  content.push(blocoInstitucional());
  return { content, footer: rodape(C), pageSize: "A4", pageMargins: [40, 40, 40, 44], defaultStyle: { font: "Atkinson", fontSize: 9.5, color: TINTA, lineHeight: 1.2 }, info: { title: "Fresta Digital – checklist em branco" } };
}

let LOGO = "";
function blocoInstitucional() {
  return { margin: [0, 14, 0, 0], unbreakable: true, columns: [
    LOGO ? { svg: LOGO, width: 64 } : { text: "", width: 0 },
    { width: "*", margin: [10, 0, 0, 0], fontSize: 8, color: CINZA, stack: [
      { text: UI.instituicao.join(" · "), bold: true, color: TINTA },
      { text: [`${UI.pesquisaRotulo}: `, { text: UI.pesquisa, italics: true }] },
      `${UI.autorRotulo}: ${UI.autor} · ${UI.lattesRotulo}: ${UI.lattes}`,
      `${UI.orientacaoRotulo}: ${UI.orientador} · ${UI.lattesRotulo}: ${UI.lattesOrientador}`,
    ] },
  ] };
}

/** Gera o PDF e devolve um Blob. modo: "relatorio" | "branco". */
export async function gerarPDF(C, S, modo, exemplo = false) {
  const pm = await pdfMake();
  if (!LOGO) { try { LOGO = await (await fetch("img/unb.svg")).text(); } catch { LOGO = ""; } }
  const dd = modo === "branco" ? docEmBranco(C) : docRelatorio(C, S, exemplo);
  return new Promise((ok, erro) => {
    try { pm.createPdf(dd).getBlob((b) => ok(b)); } catch (e) { erro(e); }
  });
}

// ---------------- Impressão ----------------
export function htmlImpressao(C, S) {
  const { dims } = compilar(C, S);
  const linhas = S.plano.filter((p) => Object.values(p).some(Boolean));
  return `<h1>Fresta Digital – relatório do checklist diagnóstico</h1>
<p>Versão ${esc(C.versao)} · ${esc(UI.pdf.geradoEm(hoje()))}</p>
<table><tbody>
<tr><th>Unidade prisional</th><td>${esc(S.ident.unidade)}</td></tr><tr><th>Escola</th><td>${esc(S.ident.escola)}</td></tr>
<tr><th>Data</th><td>${esc(dataBR(S.ident.data))}</td></tr><tr><th>Responsáveis pelo preenchimento</th><td>${esc(S.ident.responsaveis)}</td></tr>
<tr><th>Quem responde</th><td>${esc(quemTexto(S))}</td></tr><tr><th>Atividade educacional com tecnologias digitais conectadas</th><td>${esc(S.ident.ativ)}</td></tr>
</tbody></table>
<h2>${esc(UI.pdf.perfil)}</h2>
<table><thead><tr><th>Dimensão</th><th>Média de 0 a 3</th><th>Nível</th></tr></thead><tbody>
${dims.map((x) => `<tr><td>${esc(x.d.id + ". " + x.d.nome)}</td><td><span class="bar" style="width:${x.c.completa && x.c.media !== null ? (x.c.media / 3) * 100 : 0}px"></span></td><td>${esc(nivelTexto(x))}</td></tr>`).join("")}
</tbody></table>
<h2>${esc(UI.pdf.itens)}</h2>
${dims.map((x) => `<table><thead><tr><th>Item</th><th>${esc(x.d.id + ". " + x.d.nome)}</th><th>Estágio</th><th>${esc(UI.ondeRegistrado)}</th></tr></thead><tbody>
${x.d.itens.map((it) => `<tr><td>${it.id}</td><td>${esc(it.texto)}<br><small>${esc(UI.nivelDecisao)}: ${esc(it.nivelDecisao)}</small></td><td>${esc(S.r[it.id]?.v ?? "–")}</td><td>${esc(S.r[it.id]?.doc || "")}</td></tr>`).join("")}
</tbody></table>`).join("<br>")}
<h2>${esc(UI.pdf.leituras)}</h2>
${dims.map((x) => `<h3>${esc(x.d.id + ". " + x.d.nome)} · ${esc(nivelTexto(x))}</h3>${x.leitura ? x.leitura.leitura.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("") + `<p><b>${esc(UI.orientacoes)}:</b></p><ul>${x.leitura.orientacoes.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}${x.atencao.length ? `<p><b>${esc(UI.atencao)}:</b> ${esc(x.atencao.map((a) => `${a.id} (${a.valor})`).join(", "))}.</p>` : ""}`).join("")}
<h2>${esc(UI.planoTitulo)}</h2>
<table><thead><tr>${UI.colunas.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>
${linhas.length ? linhas.map((p) => `<tr>${["item", "oque", "quem", "com", "prazo", "registro"].map((k) => `<td>${esc(p[k]).replace(/\n/g, "<br>")}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="6">—</td></tr>`}
</tbody></table>
<h2>${esc(UI.reflexaoTitulo)}</h2><p>${esc(C.textos.reflexaoFinal.replace(/^Reflexão final \(sem pontuação\)\.\s*/, ""))}</p><ul style="list-style:none;padding-left:12px">${(C.textos.reflexaoPerguntas || []).map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p>${esc(S.reflexao || "—")}</p>
<p><small>${esc(C.textos.nota)}</small></p><p><small>${esc(UI.citarTitulo)}: ${esc(UI.citar)}</small></p>
<p><img src="img/unb.svg" alt="Universidade de Brasília" style="width:60px;vertical-align:middle"> <small>${esc(UI.instituicao.join(" · "))}<br>${esc(UI.pesquisaRotulo)}: ${esc(UI.pesquisa)}<br>${esc(UI.autorRotulo)}: ${esc(UI.autor)} · ${esc(UI.orientacaoRotulo)}: ${esc(UI.orientador)}</small></p>`;
}

// ---------------- Resumo em texto ----------------
export function resumoTexto(C, S) {
  const { dims } = compilar(C, S);
  const L = [`Fresta Digital ${C.versao} – resumo do diagnóstico`, `Unidade: ${S.ident.unidade} | Escola: ${S.ident.escola} | Data: ${dataBR(S.ident.data)}`, ""];
  for (const x of dims) {
    L.push(`${x.d.id}. ${x.d.nome}: ${nivelTexto(x)}`);
    if (x.atencao.length) L.push(`   ${UI.atencao}: ${x.atencao.map((a) => `${a.id} (${a.valor})`).join(", ")}`);
  }
  const linhas = S.plano.filter((p) => Object.values(p).some(Boolean));
  if (linhas.length) { L.push("", UI.planoTitulo + ":"); for (const p of linhas) L.push(`- ${p.item}: ${p.oque.replace(/\n/g, " ")} | ${p.quem} | ${p.com} | ${p.prazo} | ${p.registro}`); }
  L.push("", C.textos.nota);
  return L.join("\n");
}
