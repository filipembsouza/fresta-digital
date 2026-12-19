// Fresta Digital – aplicação. Estado só em memória; nada é armazenado nem enviado.
import { UI } from "./ui-text.js";
import { calcularDimensao, faixasTexto, itensAtencao, sugerirPrioridades, VALORES, FAIXAS } from "./calc.js";
import { baixar } from "./file.js";

{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** "Pergunta? Resposta" ou "Título. Texto" → [título, texto] */
const partir = (t) => { const m = /^(.+?[?.])\s+([\s\S]*)$/.exec(t); return m ? [m[1].replace(/\.$/, ""), m[2]] : ["", t]; };
const chave = (id) => "r-" + id.replace(".", "-");

let C; // conteúdo (Apêndices F e G)
const vazio = () => ({ ident: { unidade: "", escola: "", data: hoje(), responsaveis: "", quem: "", ativ: "" }, r: {}, plano: [], escolhidas: null, reflexao: "" });
let S = vazio();
let sujo = false;
const hot = window.claude?.hot;

// ---------- cálculo sobre o estado ----------
const resp = () => Object.fromEntries(Object.entries(S.r).map(([k, v]) => [k, v.v]));
const calc = (d) => calcularDimensao(d.itens.map((it) => S.r[it.id]?.v ?? null));
const marcados = () => Object.values(S.r).filter((x) => x.v).length;
const nsTotal = () => Object.values(S.r).filter((x) => x.v === "NS").length;
const itemPorId = (id) => { for (const d of C.dimensoes) for (const it of d.itens) if (it.id === id) return { d, it }; return null; };

function nivelChip(c, longo) {
  if (!c.completa) return `<span class="lv lv0">${esc(UI.emPreenchimento(c.marcados))}</span>`;
  if (!c.nivel) return `<span class="lv lv0">Sem nível: informação insuficiente</span>`;
  const n = C.niveis[c.nivel - 1];
  return `<span class="lv lv${c.nivel}${c.provisorio ? " lvp" : ""}">Nível ${c.nivel}${longo ? " – " + esc(n.nome) : ""}${c.provisorio ? " · " + UI.status.provisorio : ""}</span>`;
}
function statusDim(c) {
  if (!c.marcados) return { t: UI.status.nao, ok: false };
  if (!c.completa) return { t: UI.status.andamento(c.marcados), ok: false };
  if (!c.nivel) return { t: `${UI.status.completa} · ${UI.status.semNivel}`, ok: true };
  return { t: `${UI.status.completa} · Nível ${c.nivel}${c.provisorio ? " · " + UI.status.provisorio : ""}`, ok: true };
}

// ---------- moldura ----------
const ROTAS = ["inicio", "identificacao", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "resultado", "plano", "fundamentacao", "sobre", "acessibilidade"];
function rotaAtual() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("fundamentacao")) return { v: "fundamentacao", alvo: h.slice(14) };
  return { v: ROTAS.includes(h) ? h : "inicio", alvo: "" };
}
function primeiraPendente() {
  for (const d of C.dimensoes) if (!calc(d).completa) return "#" + d.id.toLowerCase();
  return "#resultado";
}
function fecharMenu() { $("nav").classList.remove("aberto"); $("menuBtn").setAttribute("aria-expanded", "false"); }
$("menuBtn").addEventListener("click", () => {
  const aberto = $("nav").classList.toggle("aberto");
  $("menuBtn").setAttribute("aria-expanded", String(aberto));
  if (aberto) $("nav").querySelector("a")?.focus();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("nav").classList.contains("aberto")) { fecharMenu(); $("menuBtn").focus(); } });
function desenharMoldura(v) {
  fecharMenu();
  const resp = marcados() ? primeiraPendente() : "#identificacao";
  const sec = /^d\d$/.test(v) || v === "identificacao" ? "responder" : v;
  const links = [["inicio", "#inicio"], ["responder", resp], ["resultado", "#resultado"], ["plano", "#plano"], ["fundamentacao", "#fundamentacao"], ["sobre", "#sobre"]];
  $("nav").innerHTML = links.map(([k, href]) => `<a href="${href}"${sec === k ? ' aria-current="page"' : ""}>${esc(UI.nav[k])}</a>`).join("");
  atualizarProgresso();
}
function atualizarProgresso() {
  const m = marcados();
  $("prog").hidden = m === 0;
  $("progTxt").textContent = UI.progresso(m);
  $("progBar").style.width = (m / 28) * 100 + "%";
}
function instituicaoHTML(claro) {
  return `<div class="inst${claro ? " claro" : ""}"><span class="logo"><img src="img/unb.svg" alt="" width="96" height="48"></span><span class="nomes">${UI.instituicao.map((x, i) => i === 0 ? `<strong>${esc(x)}</strong>` : esc(x)).join("<br>")}</span></div>`;
}
function autoriaHTML() {
  return `<p class="small" style="margin:0">${esc(UI.pesquisaRotulo)}: <em>${esc(UI.pesquisa)}</em></p>
  <p class="small" style="margin:0">${esc(UI.autorRotulo)}: ${esc(UI.autor)} (<a href="${UI.lattes}" rel="noopener" aria-label="${esc(UI.lattesRotulo + " de " + UI.autor)}">${esc(UI.lattesRotulo)}</a>)<br>${esc(UI.orientacaoRotulo)}: ${esc(UI.orientador)} (<a href="${UI.lattesOrientador}" rel="noopener" aria-label="${esc(UI.lattesRotulo + " de " + UI.orientador)}">${esc(UI.lattesRotulo)}</a>)</p>`;
}
// ---------- tema ----------
const SOL = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 1.2v2.2M10 16.6v2.2M1.2 10h2.2M16.6 10h2.2M3.9 3.9l1.6 1.6M14.5 14.5l1.6 1.6M16.1 3.9l-1.6 1.6M5.5 14.5l-1.6 1.6"/></g></svg>`;
const LUA = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M17.2 12.9A7.6 7.6 0 0 1 7.1 2.8a7.6 7.6 0 1 0 10.1 10.1z" fill="currentColor"/></svg>`;
// Limpa a preferência de tema gravada por versões anteriores: o site não guarda mais nada no navegador.
try { localStorage.removeItem("fresta-tema"); } catch { /* sem armazenamento */ }
function temaAtual() { return document.documentElement.dataset.theme === "dark" ? "escuro" : "claro"; }
function aplicarTema(t) {
  // O site abre sempre no tema claro. A escolha vale enquanto a página estiver aberta e nada é gravado.
  document.documentElement.dataset.theme = t === "escuro" ? "dark" : "light";
  desenharTema();
}
function desenharTema() {
  const b = $("temaBtn");
  if (!b) return;
  const escuro = temaAtual() === "escuro";
  const rotulo = escuro ? UI.temaParaClaro : UI.temaParaEscuro;
  b.innerHTML = escuro ? SOL : LUA;
  b.setAttribute("aria-label", rotulo);
  b.title = rotulo;
  document.querySelector('meta[name=theme-color]')?.setAttribute("content", escuro ? "#0A1428" : "#071A3D");
}
$("temaBtn").addEventListener("click", () => aplicarTema(temaAtual() === "escuro" ? "claro" : "escuro"));

function rodape() {
  $("foot").innerHTML = `<div class="wrap">
  <div class="stack" style="gap:10px">${instituicaoHTML(true)}</div>
  <div class="stack" style="gap:8px">${autoriaHTML()}</div>
  <div><strong>Fresta Digital</strong><br>${esc(UI.rodape)}<nav class="footnav" aria-label="${esc(UI.rodapeNav)}"><a href="#sobre">${esc(UI.nav.sobre)}</a><a href="#fundamentacao">${esc(UI.nav.fundamentacao)}</a><a href="#acessibilidade">${esc(UI.nav.acessibilidade)}</a></nav><strong>${esc(UI.contatoTitulo)}</strong><br>${esc(UI.contato)}</div></div>`;
}

// ---------- telas ----------
const ARTE = `<svg class="art" viewBox="0 0 480 440" role="img" aria-label="Parede de blocos com uma fresta vertical por onde passa luz azul, que se abre em pontos conectados no chão">
<defs><linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#6FE3FF" stop-opacity="0"/><stop offset=".5" stop-color="#6FE3FF" stop-opacity=".9"/><stop offset="1" stop-color="#6FE3FF" stop-opacity="0"/></linearGradient>
<linearGradient id="fl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6FE3FF" stop-opacity=".75"/><stop offset="1" stop-color="#1F5EFF" stop-opacity="0"/></linearGradient>
<linearGradient id="bk" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#17397A"/><stop offset="1" stop-color="#102B5E"/></linearGradient></defs>
<g fill="url(#bk)" stroke="#24427E" stroke-width="2">${[[8, 138], [150, 80], [250, 98], [352, 120]].map(([x, w]) => [8, 140, 272].map((y) => `<rect x="${x}" y="${y}" width="${w}" height="${y === 272 ? 20 : 62}" rx="3"/>`).join("")).join("")}${[[8, 80], [92, 138], [250, 140], [394, 78]].map(([x, w]) => [74, 206].map((y) => `<rect x="${x}" y="${y}" width="${w}" height="62" rx="3"/>`).join("")).join("")}</g>
<path d="M230 4 L250 4 L248 292 L232 292 Z" fill="#030B1C"/><rect x="206" y="4" width="68" height="288" fill="url(#gl)" opacity=".55"/><path d="M237 6 L243 6 L242 290 L238 290 Z" fill="#E6FBFF"/>
<rect x="0" y="292" width="480" height="148" fill="#0A2450"/><path d="M232 292 L248 292 L420 440 L60 440 Z" fill="url(#fl)"/>
<path d="M240 300 L190 340 L150 392 M240 300 L292 342 L340 396 M190 340 L292 342 M150 392 L240 410 L340 396 M240 410 L292 342" fill="none" stroke="#6FE3FF" stroke-width="1.5" opacity=".9"/>
<g fill="#E6FBFF"><circle cx="240" cy="300" r="4"/><circle cx="190" cy="340" r="5"/><circle cx="292" cy="342" r="5"/><circle cx="150" cy="392" r="6"/><circle cx="340" cy="396" r="6"/><circle cx="240" cy="410" r="7"/></g></svg>`;
const CADEADO = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="9" rx="2" fill="#6FE3FF"/><path d="M7 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="#6FE3FF" stroke-width="2"/></svg>`;

function escalaLista() {
  return `<ul class="scale-list">${C.escala.map((e) => `<li><span class="chipv${e.valor === "NS" ? " ns" : ""}">${esc(e.valor)}</span><span><strong>${esc(e.rotulo)}:</strong> ${esc(e.descricao)}</span></li>`).join("")}</ul>`;
}

function telaInicio() {
  const [, serve] = partir(C.textos.paraQueServe);
  const [qT, quem] = partir(C.textos.quemResponde);
  const sub = C.secao58.titulo.replace(/^5\.8 Fresta Digital: /, "");
  return `<section class="dark hero"><div class="wrap">
  <div class="stack" style="gap:22px">
    <span class="pill">${esc(UI.versaoPill)}</span>
    <h1 tabindex="-1">Fresta Digital</h1>
    <p class="sub">${esc(sub.charAt(0).toUpperCase() + sub.slice(1))}</p>
    <p class="measure">${esc(serve)}</p>
    <div class="row">
      <a class="btn main" href="${marcados() ? primeiraPendente() : "#identificacao"}">${esc(marcados() ? UI.continuar : UI.comecar)}</a>
    </div>
    <div class="priv">${CADEADO}<span>${esc(UI.privacidade)}</span></div>
  </div>${ARTE}</div></section>
<section class="band"><div class="wrap stack" style="gap:28px">
  <div class="stack" style="gap:10px"><h2>${esc(UI.nomeTitulo)}</h2><p class="measure">${esc(UI.nome)}</p></div>
  <h2>${esc(UI.passosTitulo)}</h2>
  <ol class="steps">${UI.passos.map(([k, t, d]) => `<li><span class="k">${esc(k)}</span><strong>${esc(t)}</strong><span class="small">${esc(d)}</span></li>`).join("")}</ol>
  <div class="two">
    <div class="stack"><h3>${esc(qT)}</h3><p>${esc(quem)}</p></div>
    <div class="stack"><h3>${esc(UI.escalaTitulo)}</h3>${escalaLista()}</div>
  </div>
  <div class="row"><button class="btn" type="button" data-act="branco">${esc(UI.emBranco)}</button></div>
</div></section>`;
}

function telaIdentificacao() {
  const modelo = C.textos.identificacaoModelo;
  const rot = (i) => modelo[i].split(":")[0];
  const quemOps = ["escola", "direção da unidade", "as duas"];
  const ativOps = ["sim", "não", "em planejamento"];
  const radios = (nome, ops, atual) => ops.map((o, i) => `<label><input type="radio" name="${nome}" id="${nome}-${i}" value="${esc(o)}" data-ident="${nome}"${atual === o ? " checked" : ""}> ${esc(o)}</label>`).join("");
  const [crT, cr] = partir(C.textos.comoResponder);
  return `<section class="band"><div class="wrap stack" style="gap:24px">
  <div class="stack" style="gap:8px"><h1 tabindex="-1">${esc(UI.identTitulo)}</h1><p class="muted" style="margin:0">${esc(UI.identNota)}</p></div>
  <div class="fields">
    <label class="f" for="f-unidade">${esc(rot(0))}<input type="text" id="f-unidade" data-ident="unidade" autocomplete="off" value="${esc(S.ident.unidade)}"></label>
    <label class="f" for="f-escola">${esc(rot(1))}<input type="text" id="f-escola" data-ident="escola" autocomplete="off" value="${esc(S.ident.escola)}"></label>
    <label class="f" for="f-data">${esc(rot(2))}<input type="date" id="f-data" data-ident="data" value="${esc(S.ident.data)}"></label>
    <label class="f" for="f-resp">${esc(rot(3))}<input type="text" id="f-resp" data-ident="responsaveis" autocomplete="off" value="${esc(S.ident.responsaveis)}"></label>
  </div>
  <fieldset class="opts"><legend>${esc(rot(4))}</legend><div class="pills">${radios("quem", quemOps, S.ident.quem)}</div></fieldset>
  <fieldset class="opts"><legend>${esc(modelo[5].split("?")[0] + "?")}</legend><div class="pills">${radios("ativ", ativOps, S.ident.ativ)}</div></fieldset>
  <h2 style="margin-top:12px">${esc(UI.antesTitulo)}</h2>
  <div class="two">
    <div class="stack"><p class="measure">${esc(cr)}</p>${escalaLista()}</div>
    <div class="stack"><p><strong>${esc(partir(C.textos.regrasIntro)[0])}.</strong> ${esc(partir(C.textos.regrasIntro)[1])}</p><ul style="list-style:none;padding:0;margin:0;display:grid;gap:8px">${C.textos.regras.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>
  </div>
  <div class="row"><a class="btn main" href="#d1">${esc(UI.irItens)}: D1</a></div>
</div></section>`;
}

function navDimensoes(atual) {
  const lista = (suf) => `<ol>${C.dimensoes.map((d) => {
    const st = statusDim(calc(d));
    return `<li><a href="#${d.id.toLowerCase()}"${d.id === atual ? ' aria-current="step"' : ""}><span class="nm">${esc(d.id + ". " + d.nome)}</span><span class="st${st.ok ? " done" : ""}" data-st="${d.id}">${esc(st.t)}</span></a></li>`;
  }).join("")}</ol>`;
  const i = C.dimensoes.findIndex((d) => d.id === atual);
  return `<nav class="dimnav dimnav-d" aria-label="${esc(UI.dimensoesNav)}">${lista()}</nav>
  <details class="dimsel"><summary><span>${esc(UI.dimensoesNav)}: <strong>${esc(atual)} de 7</strong></span><span class="muted small" data-st="${esc(atual)}">${esc(statusDim(calc(C.dimensoes[i])).t)}</span></summary><nav class="dimnav" aria-label="${esc(UI.dimensoesNav)}">${lista()}</nav></details>`;
}
function selDimCompleta(d) {
  const c = calc(d);
  if (!c.completa) return "";
  return c.nivel ? UI.dimCompleta(c.nivel, c.provisorio) : UI.dimCompletaSemNivel;
}

function dica(v, it) {
  if (v === "NS" && it) return UI.nsOrientacao(it.nivelDecisao);
  const e = C.escala.find((x) => x.valor === v);
  return e ? e.linha.replace(/[;.]$/, ".") : "";
}

function telaDimensao(i) {
  const d = C.dimensoes[i];
  const ant = i === 0 ? ["#identificacao", UI.voltarIdent] : ["#" + C.dimensoes[i - 1].id.toLowerCase(), UI.anterior(C.dimensoes[i - 1].id)];
  const prox = i === 6 ? ["#resultado", UI.verResultado] : ["#" + C.dimensoes[i + 1].id.toLowerCase(), UI.proxima(C.dimensoes[i + 1].id)];
  const [rT, rI] = partir(C.textos.regrasIntro);
  return `<section class="band"><div class="wrap answer">
  ${navDimensoes(d.id)}
  <div class="dimmain">
    <div class="stack" style="gap:6px"><div class="row" style="gap:8px 14px"><span class="muted small dimde">${esc(UI.dimensaoDe(i + 1))}</span><span class="dimok" id="dimok"${selDimCompleta(d) ? "" : " hidden"}>${esc(selDimCompleta(d))}</span></div><h1 tabindex="-1">${esc(d.nome)}</h1></div>
    <details class="help"><summary>${esc(UI.regrasBotao)}</summary><p>${esc(rI)}</p><ul style="list-style:none;padding:0;margin:0 0 10px;display:grid;gap:6px">${C.textos.regras.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>${escalaLista()}</details>
    ${d.itens.map((it) => {
      const k = chave(it.id), v = S.r[it.id]?.v ?? null;
      return `<fieldset class="item"><legend><span class="n">${esc(it.id)}</span>${esc(it.texto)}</legend>
      <div class="meta"><span>${esc(UI.nivelDecisao)}: <strong>${esc(it.nivelDecisao)}</strong></span></div>
      <div class="scale">${C.escala.map((e) => `<label class="${e.valor === "NS" ? "ns" : ""}"><input type="radio" name="${k}" id="${k}-${e.valor}" value="${e.valor}" data-item="${it.id}"${v === e.valor ? " checked" : ""} aria-describedby="${k}-dica"><span><b>${esc(e.valor)}</b><small aria-hidden="true">${esc(e.valor === "NS" ? "não sei" : e.rotulo)}</small><span class="sr">, ${esc(e.rotulo)}</span></span></label>`).join("")}</div>
      <p class="esc-mob" aria-hidden="true">${esc(UI.escalaCurta)}</p>
      <p class="stagehint" id="${k}-dica">${esc(dica(v, it))}</p>
      <div class="docf"><label for="${k}-doc">${esc(UI.ondeRegistrado)}</label><input type="text" id="${k}-doc" data-doc="${it.id}" autocomplete="off" value="${esc(S.r[it.id]?.doc || "")}"></div>
      <details class="orig"><summary>${esc(UI.origemBotao)}</summary><dl>
        <dt>${esc(UI.origemEncontrou)}</dt><dd>${esc(it.g2.encontrou)}</dd>
        <dt>${esc(UI.origemDocumentos)}</dt><dd>${esc(it.g2.documentos.join(", "))}</dd>
        <dt>${esc(UI.origemSecoes)}</dt><dd>${esc(it.g2.secoes.join(", "))}</dd>
      </dl><p class="tiny muted">${esc(C.textos.quadroG2Intro.split(". ").slice(1).join(". "))}</p></details>
    </fieldset>`;
    }).join("")}
    <div class="dimfoot"><div class="res" id="dimres" role="status" aria-live="polite">${rodapeDimensao(d)}</div></div>
    <div class="dimnavbtns"><a class="btn" href="${ant[0]}">${esc(ant[1])}</a><span id="dimpend">${pendenteOutra(d)}</span><a class="btn main" href="${prox[0]}">${esc(prox[1])}</a></div>
  </div></div></section>`;
}
function rodapeDimensao(d) {
  const c = calc(d);
  const falta = d.itens.filter((it) => !S.r[it.id]?.v).map((it) => it.id);
  // Em preenchimento: quantos itens já têm resposta e quais faltam
  if (!c.completa) {
    const pontos = d.itens.map((it) => `<i class="${S.r[it.id]?.v ? "on" : ""}"></i>`).join("");
    return `<div class="dr-top"><span class="dr-lbl">${esc(UI.dr.respondidos)}</span><strong class="dr-big">${c.marcados} de 4</strong><span class="dots" aria-hidden="true">${pontos}</span></div>
    <p class="dr-txt">${esc(UI.dr.falta)}: <strong>${esc(falta.join(", "))}</strong>. ${esc(UI.dr.podeSeguir)}</p>`;
  }
  // Completa, mas só com NS
  if (!c.nivel) return `<div class="dr-top"><span class="dr-lbl">${esc(UI.dr.resultado)}</span><span class="lv lv0">Sem nível: informação insuficiente</span></div><p class="dr-txt">${esc(UI.semNivelTexto)}</p>`;
  // Completa, com nível: o nível em destaque e as três faixas desenhadas
  const f = FAIXAS[c.respondidos], lo = [0, f[0] + 1, f[1] + 1];
  const faixas = C.niveis.map((n, i) => `<div class="seg${n.nivel === c.nivel ? " on" : ""}"><b>Nível ${n.nivel}</b><span>${lo[i] === f[i] ? f[i] : `${lo[i]} a ${f[i]}`}</span></div>`).join("");
  return `<div class="dr-top"><span class="dr-lbl">${esc(UI.dr.resultado)}</span><span class="lv lv${c.nivel}${c.provisorio ? " lvp" : ""}">Nível ${c.nivel} – ${esc(C.niveis[c.nivel - 1].nome)}${c.provisorio ? " · " + UI.status.provisorio : ""}</span></div>
  <p class="dr-txt">${esc(UI.dr.soma(c.soma, c.respondidos * 3, c.respondidos, c.ns))}</p>
  <div class="faixas" aria-hidden="true">${faixas}</div>
  <p class="sr">${esc(UI.calcLinha(c.soma, c.respondidos, c.ns, faixasTexto(c.respondidos)))}</p>
  ${c.provisorio ? `<p class="dr-txt tiny">${esc(UI.provisorioNota)}</p>` : ""}`;
}
function pendenteOutra(d) {
  if (!calc(d).completa) return "";
  const outra = C.dimensoes.find((x) => x.id !== d.id && !calc(x).completa);
  return outra ? `<a class="btn ghost2" href="#${outra.id.toLowerCase()}">${esc(UI.irPendente(outra.id, 4 - calc(outra).marcados))}</a>` : "";
}
function nivelTexto(c) {
  if (!c.nivel) return "Sem nível: informação insuficiente";
  return `Nível ${c.nivel} – ${C.niveis[c.nivel - 1].nome}${c.provisorio ? " (provisório)" : ""}`;
}

function escolhidas(sug) {
  if (S.escolhidas) return S.escolhidas.filter((id) => sug.some((s) => s.id === id));
  return sug.slice(0, 3).map((s) => s.id);
}

function faltaLevantar() {
  const faltas = C.dimensoes.flatMap((d) => d.itens.filter((it) => S.r[it.id]?.v === "NS").map((it) => ({ d, it })));
  if (!faltas.length) return "";
  return `<div class="ex stack" style="gap:10px"><h2 style="font-size:22px">${esc(UI.faltaTitulo)}</h2><p style="margin:0">${esc(UI.faltaIntro)}</p>
  <ul style="list-style:none;padding:0;margin:0;display:grid;gap:10px">${faltas.map(({ d, it }) => `<li><strong>${esc(it.id)}</strong> ${esc(it.texto)}<br><span class="small muted">${esc(UI.nivelDecisao)}: ${esc(it.nivelDecisao)}</span></li>`).join("")}</ul></div>`;
}
function telaResultado() {
  const R = C.dimensoes.map((d) => ({ d, c: calc(d) }));
  const m = marcados();
  const pend = R.filter((x) => !x.c.completa);
  const sug = sugerirPrioridades(C.dimensoes, resp());
  const esc3 = escolhidas(sug);
  const [lT, lI] = partir(C.textos.comoLer);
  const [pT, pI] = partir(C.textos.porOndeComecar);
  const volta = m === 0 ? ["#identificacao", UI.comecar] : m < 28 ? [primeiraPendente(), UI.continuarPreenchimento] : ["#d1", UI.revisarRespostas];
  return `<section class="dark band"><div class="wrap stack" style="gap:18px">
  <div class="row" style="justify-content:space-between;align-items:baseline"><h1 tabindex="-1" style="color:#FFFFFF">${esc(UI.resultadoTitulo)}</h1><span class="muted small">${esc(UI.contagem(m, nsTotal()))}</span></div>
  <p class="measure muted">${esc(UI.resultadoIntro)}</p>
  <div class="profile">
    <div class="axis" aria-hidden="true"><span></span><div><span style="left:0">0</span><span style="left:33.33%">1</span><span style="left:66.67%">2</span><span style="left:100%">3</span></div><span></span></div>
    ${R.map(({ d, c }) => {
      const pct = c.completa && c.media !== null ? (c.media / 3) * 100 : 0;
      const rot = `${d.id}: ${c.completa ? (c.nivel ? `média ${c.media.toFixed(2).replace(".", ",")} de 3, nível ${c.nivel}${c.provisorio ? ", provisório" : ""}` : "sem nível") : "em preenchimento"}`;
      return `<div class="prow"><button type="button" class="linkbtn nm" data-act="ir" data-alvo="card-${d.id}" style="text-align:left;color:inherit;text-decoration:none">${esc(d.id + ". " + d.nome)}</button>
      <span class="track" role="img" aria-label="${esc(rot)}"><b style="left:33.33%"></b><b style="left:66.67%"></b><i style="width:${pct.toFixed(1)}%"></i></span>${nivelChip(c, false)}</div>`;
    }).join("")}
    <div class="legend">${C.niveis.map((n) => `<span><i class="lv${n.nivel}"></i>Nível ${n.nivel} – ${esc(n.nome)}</span>`).join("")}<span><i style="border:2px dashed currentColor"></i>${esc(UI.status.provisorio)} (há NS)</span></div>
  </div>
  ${m ? `<div class="proximo"><div><strong>${esc(UI.proximoTitulo)}</strong><p>${esc(UI.proximoTexto)}</p></div><button class="btn light sm" type="button" data-act="ir" data-alvo="porOndeComecar">${esc(UI.irPrioridades)}${SETA_BAIXO}</button></div>` : ""}
</div></section>
<section class="band"><div class="wrap stack" style="gap:18px">
  ${m === 0 ? `<div class="pend">${esc(UI.semRespostas)} <a href="#identificacao">${esc(UI.comecar)}</a></div>` : pend.length ? `<div class="pend"><strong>${esc(UI.pendTitulo)}.</strong> ${esc(UI.pendTexto)}<br>${pend.map(({ d }) => `<a href="#${d.id.toLowerCase()}">${esc(d.id)}: ${esc(d.itens.filter((it) => !S.r[it.id]?.v).map((it) => it.id).join(", "))}</a>`).join(" · ")}</div>` : ""}
  ${faltaLevantar()}
  <h2>${esc(UI.leituraTitulo)}</h2>
  <details class="help"><summary>${esc(lT)}</summary><p>${esc(lI)}</p><p>${esc(UI.leituraCartoes)}</p></details>
  <div class="cards">${R.map(({ d, c }) => cartao(d, c)).join("")}</div>
  ${m ? `<div class="ex stack" style="gap:10px"><h3>${esc(UI.guardarTitulo)}</h3><p style="margin:0">${esc(UI.guardarTexto)}</p><div class="row"><button class="btn main" type="button" data-act="pdf">${esc(UI.baixarPdf)}</button></div></div>` : ""}
</div></section>
<section class="dark band" id="porOndeComecar" tabindex="-1"><div class="wrap"><div class="etapa stack" style="gap:18px">
  <div class="stack" style="gap:6px"><span class="eyebrow">${esc(UI.prioEyebrow)}</span><h2 style="color:#FFFFFF">${esc(UI.prioTitulo)}</h2></div>
  <p style="margin:0;color:#DCE7FF">${esc(UI.prioIntro)}</p>
  <ol class="regras">${UI.prioRegras.map((r) => `<li><span><strong>${esc(r[0])}</strong> ${esc(r[1])}</span></li>`).join("")}</ol>
  ${sug.length ? `<fieldset class="opts" id="prio"><legend style="color:#DCE7FF" id="prioLeg">${esc(UI.prioLegenda(esc3.length))}</legend><div class="prio">${sug.map((s) => {
    const x = itemPorId(s.id);
    const mot = s.motivo === "zero" ? `${UI.prioMotivo.zero} na ${x.d.id}` : UI.prioMotivo[s.motivo];
    const on = esc3.includes(s.id);
    return `<label><input type="checkbox" value="${s.id}" data-prio${on ? " checked" : ""}${!on && esc3.length >= 3 ? " disabled" : ""}><span><b>${esc(s.id)}</b><span class="small">${esc(mot)}</span></span></label>`;
  }).join("")}</div></fieldset>` : `<p class="vazioPrio">${esc(m ? UI.prioVazio : UI.prioSemRespostas)}</p>`}
  <div class="row navfim"><a class="btn ghost" href="${volta[0]}">${m ? SETA_VOLTAR : ""}${esc(volta[1])}</a>${m ? `<button class="btn light" type="button" data-act="levar">${esc(UI.levarPlano)}${SETA_AVANCAR}</button>` : ""}</div>
</div></div></section>`;
}
function cartao(d, c) {
  let corpo = "";
  if (!c.completa) corpo = "";
  else if (!c.nivel) corpo = `<p style="margin-top:8px">${esc(UI.semNivelTexto)}</p>`;
  else {
    const l = d.leituras[c.nivel - 1];
    corpo = `<p class="calc">${esc(UI.calcLinha(c.soma, c.respondidos, c.ns, faixasTexto(c.respondidos)))}</p>
    <div class="cols"><div class="stack" style="gap:10px">${l.leitura.map(([k, v]) => `<div><h4>${esc(k)}</h4>${esc(v)}</div>`).join("")}</div>
    <div><h4>${esc(UI.orientacoes)}</h4><ul>${l.orientacoes.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></div></div>`;
  }
  const at = itensAtencao(d.itens, resp());
  if (c.completa && at.length) corpo += `<p class="att"><strong>${esc(UI.atencao)}:</strong> ${esc(at.map((a) => `${a.id} (${a.valor})`).join(", "))}.${c.provisorio ? " " + esc(UI.provisorioNota) : ""}</p>`;
  const acoes = `${!c.completa ? `<a class="btn sm main" href="#${d.id.toLowerCase()}">${esc(UI.completarDim)}${SETA_AVANCAR}</a>` : ""}<a class="btn sm ghost2" href="#fundamentacao-${d.id.toLowerCase()}" data-act="fund" data-dim="${d.id}" aria-haspopup="dialog">${LIVRO}${esc(UI.verFundamentacao)} da ${esc(d.id)}</a>`;
  return `<article class="card" id="card-${d.id}" tabindex="-1"><h3>${esc(d.id + ". " + d.nome)} ${nivelChip(c, true)}</h3>${corpo}
  <div class="row cardacoes">${acoes}</div></article>`;
}

function preencherLinha(id) {
  const x = itemPorId(id); if (!x) return { oque: "", com: "" };
  const v = S.r[id]?.v; const c = calc(x.d);
  const oque = v === "NS" ? UI.oQueFazerNS : c.completa && c.nivel ? x.d.leituras[c.nivel - 1].orientacoes.join("\n") : "";
  return { oque, com: x.it.nivelDecisao };
}

function telaPlano() {
  const ex = C.planoExemplo;
  const [rT, rQ] = partir(C.textos.reflexaoFinal);
  const ids = C.dimensoes.flatMap((d) => d.itens.map((it) => it.id));
  return `<section class="band"><div class="wrap stack" style="gap:18px">
  <h1 tabindex="-1">${esc(UI.planoTitulo)}</h1>
  <p class="measure">${esc(UI.planoIntro)}</p>
  <div class="ex"><strong>${esc(UI.exemploTitulo)}</strong><dl>${ex.colunas.map((col, i) => `<dt>${esc(col)}</dt><dd>${esc(ex.linha[i])}</dd>`).join("")}</dl><p class="tiny muted" style="margin:8px 0 0">${esc(C.textos.fonteF3.replace(/\s*A primeira linha[^.]*\.\s*$/, ""))}</p></div>
  <div class="tbl"><table class="plan"><caption class="sr">${esc(UI.planoTitulo)}</caption><thead><tr>${UI.colunas.map((c, i) => `<th scope="col" style="width:${[8, 28, 14, 16, 12, 18][i]}%">${esc(c)}</th>`).join("")}<th scope="col" style="width:4%"><span class="sr">Ações</span></th></tr></thead>
  <tbody id="planBody">${S.plano.length ? S.plano.map((p, i) => linhaPlano(p, i, ids)).join("") : `<tr><td colspan="7">${esc(UI.planoVazio)}</td></tr>`}</tbody></table></div>
  <div class="row"><button class="btn" type="button" data-act="add">${esc(UI.addLinha)}</button></div>
  <div class="stack" style="gap:8px;margin-top:12px">
    <h2 style="font-size:22px">${esc(UI.reflexaoTitulo)}</h2>
    <p class="muted" style="margin:0" id="reflexaoIntro">${esc(rQ)}</p>
    <ul style="list-style:none;padding:0;margin:0;display:grid;gap:6px" id="reflexaoLista">${(C.textos.reflexaoPerguntas || []).map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
    <label class="f" for="reflexao">${esc(UI.reflexaoCampo)}<textarea id="reflexao" data-reflexao aria-describedby="reflexaoIntro reflexaoLista">${esc(S.reflexao)}</textarea></label>
  </div>
</div></section>
<section class="report band"><div class="wrap">
  <div class="sheet" aria-hidden="true"><b>Fresta Digital – relatório</b><span style="font-size:9px;color:#55627D">Versão 1.0</span><i style="width:40%"></i><i style="width:62%"></i><i style="width:35%"></i><i style="width:20%"></i><i style="width:70%"></i><i style="width:85%"></i><i style="width:18%"></i><b>Itens e registros</b><u></u><b>Leituras e orientações</b><u></u><b>Plano de ação</b><u></u></div>
  <div class="stack" style="flex:1 1 420px">
    <h2>${esc(UI.relatorioTitulo)}</h2>
    <p class="measure">${esc(UI.relatorioTexto)}</p>
    <div class="row">
      <button class="btn main" type="button" data-act="pdf"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10m0 0-4-4m4 4 4-4M4 16h12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(UI.baixarPdf)}</button>
      <button class="btn" type="button" data-act="print"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8V3h10v5M5 14H3V8h14v6h-2M6 12h8v5H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${esc(UI.imprimir)}</button>
      <button class="btn" type="button" data-act="copiar">${esc(UI.copiar)}</button>
    </div>
    <p class="small muted">${esc(UI.nadaSai)}</p>
    <p class="small muted">${esc(C.textos.nota)}</p>
    <div class="row navfim"><a class="btn" href="#resultado">${SETA_VOLTAR}${esc(UI.voltarResultado)}</a></div>
    <div><button class="linkbtn" type="button" data-act="limpar">${esc(UI.limpar)}</button></div>
  </div>
</div></section>`;
}
function linhaPlano(p, i, ids) {
  const n = i + 1;
  const ta = (k, rot) => `<td><label class="sr" for="p${i}-${k}">${esc(rot)}, linha ${n}</label><textarea id="p${i}-${k}" data-plano="${i}" data-k="${k}">${esc(p[k])}</textarea></td>`;
  return `<tr><td><label class="sr" for="p${i}-item">Item, linha ${n}</label><select id="p${i}-item" data-plano="${i}" data-k="item"><option value=""></option>${ids.map((id) => `<option${p.item === id ? " selected" : ""}>${id}</option>`).join("")}</select></td>
  ${ta("oque", UI.colunas[1])}${ta("quem", UI.colunas[2])}${ta("com", UI.colunas[3])}${ta("prazo", UI.colunas[4])}${ta("registro", UI.colunas[5])}
  <td><button class="btn sm" type="button" data-act="rm" data-i="${i}" aria-label="${esc(UI.removerLinha(n))}">×</button></td></tr>`;
}

const SETA_VOLTAR = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SETA_AVANCAR = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SETA_BAIXO = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7.5 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const LIVRO = `<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 4.5c2.3-1.1 5.3-1.1 7.5.6 2.2-1.7 5.2-1.7 7.5-.6v11c-2.3-1.1-5.3-1.1-7.5.6-2.2-1.7-5.2-1.7-7.5-.6zM10 5.1v11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

/** Categoria, resultado e quadros G1 e G2 de uma dimensão. `atual` destaca o nível da aplicação. */
function fundBlocoHTML(d, atual = null) {
  return `
    <p><strong>${esc(UI.fundCategoria)}:</strong> ${esc(d.g1.categoria)}<br><strong>${esc(UI.fundResultado)}:</strong> ${esc(d.g1.resultado)}</p>
    <div class="tblwrap"><table class="g"><caption class="sr">Quadro G1 – ${esc(d.id)}</caption><thead><tr>${UI.fundColunasG1.map((c, i) => `<th scope="col" style="width:${[16, 50, 34][i]}%">${esc(c)}</th>`).join("")}</tr></thead><tbody>
    ${d.g1.niveis.map((l) => { const n = C.niveis[l.nivel - 1]; return `<tr${l.nivel === atual ? ' class="atual"' : ""}><th scope="row">Nível ${n.nivel}<br><span style="font-weight:400">${esc(n.nome)}<br>(${esc(n.faixa)})</span>${l.nivel === atual ? `<br><span class="tagAtual">${esc(UI.fundAtualMarca)}</span>` : ""}</th><td>${l.leitura.map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join("")}</td><td><ul>${l.orientacoes.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></td></tr>`; }).join("")}
    </tbody></table></div>
    <div class="tblwrap"><table class="g"><caption class="sr">Quadro G2 – ${esc(d.id)}</caption><thead><tr>${UI.fundColunasG2.map((c, i) => `<th scope="col" style="width:${[6, 32, 34, 14, 14][i]}%">${esc(c)}</th>`).join("")}</tr></thead><tbody>
    ${d.itens.map((it) => `<tr><th scope="row">${esc(it.id)}</th><td>${esc(it.texto)}</td><td>${esc(it.g2.encontrou)}</td><td>${esc(it.g2.documentos.join(", "))}</td><td>${esc(it.g2.secoes.join(", "))}</td></tr>`).join("")}
    </tbody></table></div>`;
}

function telaFundamentacao() {
  return `<section class="band"><div class="wrap stack" style="gap:20px">
  <h1 tabindex="-1">${esc(UI.fundTitulo)}</h1>
  <p class="measure">${esc(C.textos.apendiceGIntro)}</p>
  <nav class="toc" aria-label="Dimensões">${C.dimensoes.map((d) => `<a href="#fundamentacao-${d.id.toLowerCase()}">${esc(d.id)}</a>`).join("")}</nav>
  ${C.dimensoes.map((d) => `<section class="stack" id="fund-${d.id.toLowerCase()}" tabindex="-1" style="gap:12px;padding-top:12px">
    <h2>${esc(d.id + ". " + d.nome)}</h2>
    ${fundBlocoHTML(d)}
  </section>`).join("")}
  <p class="tiny muted">${esc(C.textos.fonteG1)}<br>${esc(C.textos.quadroG2Intro)}<br>${esc(C.textos.fonteG2)}</p>
</div></section>`;
}

function telaSobre() {
  const s = C.secao58;
  return `<section class="band"><div class="wrap stack" style="gap:22px">
  <h1 tabindex="-1">${esc(UI.sobreTitulo)}</h1>
  <figure style="margin:0" class="stack"><blockquote><p>${esc(s.fresta)}</p></blockquote><figcaption class="small muted">${esc(UI.daDissertacao)}</figcaption></figure>
  <div class="two">
    <div class="stack"><h2>${esc(UI.porQueSemNota)}</h2><blockquote><p>${esc(s.indiceUnico1)}</p><p>${esc(s.indiceUnico2)}</p></blockquote></div>
    <div class="stack"><h2>${esc(UI.limitesTitulo)}</h2><blockquote><p>${esc(s.limites)}</p></blockquote><p class="small">${esc(C.textos.nota)}</p></div>
  </div>
  <h2>${esc(UI.versoesTitulo)}</h2>
  <blockquote><p>${esc(s.versao)}</p></blockquote>
  <div class="tblwrap"><table class="g"><thead><tr>${UI.versoesColunas.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${UI.versoes.map((v) => `<tr>${v.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  <div class="two">
    <div class="stack"><h2>${esc(UI.creditosTitulo)}</h2>${instituicaoHTML(false)}<div class="stack" style="gap:6px">${autoriaHTML()}</div><h2>${esc(UI.licencaTitulo)}</h2><p>${esc(UI.licenca)} <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a></p></div>
    <div class="stack"><h2>${esc(UI.contatoTitulo)}</h2><p>${esc(UI.contato)}</p><h2>${esc(UI.citarTitulo)}</h2><p class="cite">${esc(UI.citar)}</p><div><button class="btn sm" type="button" data-act="copiarCitacao">Copiar referência</button></div></div>
  </div>
  <p><a href="#fundamentacao">${esc(UI.nav.fundamentacao)}</a> · <a href="#acessibilidade">${esc(UI.acessTitulo)}</a></p>
</div></section>`;
}

function telaAcessibilidade() {
  const A = UI.acess;
  return `<section class="band"><div class="wrap stack" style="gap:20px">
  <h1 tabindex="-1">${esc(UI.acessTitulo)}</h1>
  ${A.secoes.map(([t, itens]) => `<h2>${esc(t)}</h2><ul class="measure" style="display:grid;gap:6px">${itens.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}
  <h2>${esc(UI.temaTitulo)}</h2><p class="measure">${esc(UI.temaNota)}</p>
  <p class="small muted">${esc(A.data)}</p>
</div></section>`;
}

// ---------- render ----------
let primeira = true;
function render() {
  // Ao trocar de tela (inclusive pelo voltar do navegador), nenhuma janela fica aberta por cima.
  for (const id of ["dlgFund", "dlg"]) { const j = $(id); if (j?.open) j.close(); }
  const { v, alvo } = rotaAtual();
  desenharMoldura(v);
  let html, titulo;
  if (v === "inicio") { html = telaInicio(); titulo = "Fresta Digital"; }
  else if (v === "identificacao") { html = telaIdentificacao(); titulo = UI.identTitulo; }
  else if (/^d\d$/.test(v)) { const i = +v[1] - 1; html = telaDimensao(i); titulo = `${C.dimensoes[i].id}. ${C.dimensoes[i].nome}`; }
  else if (v === "resultado") { html = telaResultado(); titulo = UI.resultadoTitulo; }
  else if (v === "plano") { html = telaPlano(); titulo = UI.planoTitulo; }
  else if (v === "fundamentacao") { html = telaFundamentacao(); titulo = UI.fundTitulo; }
  else if (v === "sobre") { html = telaSobre(); titulo = UI.sobreTitulo; }
  else { html = telaAcessibilidade(); titulo = UI.acessTitulo; }
  $("conteudo").innerHTML = html;
  document.title = v === "inicio" ? "Fresta Digital" : `${titulo} · Fresta Digital`;
  if (alvo) { const el = $("fund-" + alvo.replace(/^-/, "")); if (el) { el.scrollIntoView(); el.focus({ preventScroll: true }); return; } }
  if (!primeira) { window.scrollTo(0, 0); $("conteudo").querySelector("h1")?.focus({ preventScroll: true }); }
  primeira = false;
}

// ---------- eventos ----------
function marcarSujo() { sujo = true; }
/** Aviso na base da tela. Erros e avisos com ação ficam até a pessoa fechar; os demais somem em 6 s. */
function toast(t, opc = {}) {
  const el = $("toast");
  clearTimeout(toast.t);
  $("toastTxt").textContent = t;
  $("toastAcoes").innerHTML = (opc.acao ? `<button class="btn sm light" type="button" data-act="${opc.acao[0]}">${esc(opc.acao[1])}</button>` : "") +
    `<button class="btn sm" type="button" data-act="fecharAviso" aria-label="${esc(UI.fechar)}">×</button>`;
  el.classList.toggle("erro", !!opc.erro);
  el.hidden = false;
  if (!opc.erro && !opc.fixo) toast.t = setTimeout(() => { el.hidden = true; }, 6000);
}
const erro = (t) => toast(t, { erro: true });
let removida = null;

function aoMarcar(id, v) {
  S.r[id] = { v, doc: S.r[id]?.doc || "" };
  marcarSujo();
  const x = itemPorId(id);
  $(chave(id) + "-dica").textContent = dica(v, x.it);
  $("dimres").innerHTML = rodapeDimensao(x.d);
  $("dimpend").innerHTML = pendenteOutra(x.d);
  for (const d of C.dimensoes) { const st = statusDim(calc(d)); document.querySelectorAll(`[data-st="${d.id}"]`).forEach((el) => { el.textContent = st.t; el.classList.toggle("done", st.ok); }); }
  const ok = $("dimok"); if (ok) { ok.textContent = selDimCompleta(x.d); ok.hidden = !ok.textContent; }
  atualizarProgresso();
}

document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.item) aoMarcar(t.dataset.item, t.value);
  else if (t.dataset.ident && t.type === "radio") { S.ident[t.dataset.ident] = t.value; marcarSujo(); }
  else if (t.hasAttribute("data-prio")) {
    const marc = [...document.querySelectorAll("[data-prio]:checked")].map((x) => x.value);
    S.escolhidas = marc;
    document.querySelectorAll("[data-prio]").forEach((x) => { x.disabled = !x.checked && marc.length >= 3; });
    $("prioLeg").textContent = UI.prioLegenda(marc.length);
  } else if (t.dataset.plano !== undefined && t.dataset.k === "item") {
    const p = S.plano[+t.dataset.plano]; p.item = t.value;
    const f = preencherLinha(t.value);
    const i = t.dataset.plano;
    if (!p.oque) { p.oque = f.oque; $(`p${i}-oque`).value = f.oque; }
    if (!p.com) { p.com = f.com; $(`p${i}-com`).value = f.com; }
    marcarSujo();
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.ident && t.type !== "radio") { S.ident[t.dataset.ident] = t.value; marcarSujo(); }
  else if (t.dataset.doc) { S.r[t.dataset.doc] = { v: S.r[t.dataset.doc]?.v ?? null, doc: t.value }; marcarSujo(); }
  else if (t.dataset.plano !== undefined && t.dataset.k !== "item") { S.plano[+t.dataset.plano][t.dataset.k] = t.value; marcarSujo(); }
  else if (t.hasAttribute("data-reflexao")) { S.reflexao = t.value; marcarSujo(); }
});

async function acao(a, el) {
  if (a === "fund") { abrirFund(el.dataset.dim, el); return; }
  if (a === "ir") { const c = $(el.dataset.alvo); c?.scrollIntoView({ block: "start" }); c?.focus({ preventScroll: true }); }
  else if (a === "levar") {
    const sug = sugerirPrioridades(C.dimensoes, resp());
    for (const id of escolhidas(sug)) if (!S.plano.some((p) => p.item === id)) {
      const f = preencherLinha(id);
      S.plano.push({ item: id, oque: f.oque, quem: "", com: f.com, prazo: "", registro: "" });
    }
    marcarSujo(); location.hash = "#plano";
  } else if (a === "add") {
    S.plano.push({ item: "", oque: "", quem: "", com: "", prazo: "", registro: "" }); marcarSujo(); render();
    $(`p${S.plano.length - 1}-item`)?.focus();
  } else if (a === "rm") {
    const i = +el.dataset.i;
    removida = { i, linha: S.plano.splice(i, 1)[0] };
    marcarSujo(); render(); document.querySelector("[data-act=add]")?.focus();
    toast(UI.linhaRemovida(i + 1), { acao: ["desfazer", UI.desfazer], fixo: true });
  } else if (a === "desfazer") {
    if (removida) { S.plano.splice(removida.i, 0, removida.linha); removida = null; render(); toast(UI.linhaRestaurada); }
  } else if (a === "fecharAviso") { $("toast").hidden = true; }
  else if (a === "pdf" || a === "branco") {
    toast(UI.msg.pdfGerando);
    try {
      const { gerarPDF } = await import("./report.js");
      const blob = await gerarPDF(C, S, a === "branco" ? "branco" : "relatorio");
      const nome = a === "branco" ? "fresta-digital-checklist-em-branco.pdf" : `fresta-digital-relatorio-${S.ident.data || hoje()}.pdf`;
      const r = await baixar(nome, blob);
      r === "salvo" ? toast(UI.msg.pdfPronto) : r === "recusado" ? toast(UI.msg.recusado) : erro(UI.msg.semDownload);
    } catch (err) { console.error(err); erro(UI.msg.pdfErro); }
  } else if (a === "print") { await prepararImpressao(); try { window.print(); } catch { /* bloqueado */ } toast(UI.msg.impressao); }
  else if (a === "copiar") {
    const { resumoTexto } = await import("./report.js");
    try { await navigator.clipboard.writeText(resumoTexto(C, S)); toast(UI.msg.copiado); } catch { erro(UI.msg.copiaErro); }
  } else if (a === "copiarCitacao") { try { await navigator.clipboard.writeText(UI.citar); toast(UI.msg.copiado); } catch { erro(UI.msg.copiaErro); } }
  else if (a === "limpar") confirmar(UI.limparTitulo, UI.limparTexto, UI.limparSim, () => { S = vazio(); sujo = false; render(); toast(UI.msg.limpo); });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) { e.preventDefault(); acao(b.dataset.act, b); }
});


// ---------- janela da fundamentação: carrossel entre dimensões, com abas ----------
let fundIdx = 0, fundAba = 0, toque = null;
function fundJanelaHTML(d, atual) {
  const niveis = d.g1.niveis.map((l) => {
    const n = C.niveis[l.nivel - 1], eAtual = l.nivel === atual;
    return `<details class="nivfund${eAtual ? " atual" : ""}"${eAtual || (!atual && l.nivel === 1) ? " open" : ""}>
      <summary><strong>Nível ${n.nivel} – ${esc(n.nome)}</strong> <span class="muted small">(${esc(n.faixa)})</span>${eAtual ? ` <span class="tagAtual">${esc(UI.fundAtualMarca)}</span>` : ""}</summary>
      <div class="cols"><div class="stack" style="gap:8px">${l.leitura.map(([k, v]) => `<p style="margin:0"><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join("")}</div>
      <div><h3>${esc(UI.orientacoes)}</h3><ul>${l.orientacoes.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></div></div></details>`;
  }).join("");
  const origem = `<div class="tblwrap"><table class="g"><caption class="sr">${esc(UI.fundAbaOrigem)} – ${esc(d.id)}</caption><thead><tr>${UI.fundColunasG2.map((c, i) => `<th scope="col" style="width:${[6, 32, 34, 14, 14][i]}%">${esc(c)}</th>`).join("")}</tr></thead><tbody>${d.itens.map((it) => `<tr><th scope="row">${esc(it.id)}</th><td>${esc(it.texto)}</td><td>${esc(it.g2.encontrou)}</td><td>${esc(it.g2.documentos.join(", "))}</td><td>${esc(it.g2.secoes.join(", "))}</td></tr>`).join("")}</tbody></table></div>`;
  const abas = [UI.fundAbaLeitura, UI.fundAbaOrigem];
  return `<p style="margin:0"><strong>${esc(UI.fundCategoria)}:</strong> ${esc(d.g1.categoria)}<br><strong>${esc(UI.fundResultado)}:</strong> ${esc(d.g1.resultado)}</p>
  <div class="abas" role="tablist" aria-label="${esc(UI.fundAbasRotulo)}">${abas.map((t, i) => `<button type="button" role="tab" id="fundAba${i}" aria-controls="fundPainel${i}" aria-selected="${fundAba === i}" tabindex="${fundAba === i ? 0 : -1}" data-aba="${i}">${esc(t)}</button>`).join("")}</div>
  <div role="tabpanel" id="fundPainel0" aria-labelledby="fundAba0" class="stack" style="gap:10px"${fundAba === 0 ? "" : " hidden"}>${niveis}<p class="tiny muted" style="margin:0">${esc(C.textos.fonteG1)}</p></div>
  <div role="tabpanel" id="fundPainel1" aria-labelledby="fundAba1"${fundAba === 1 ? "" : " hidden"}>${origem}<p class="tiny muted" style="margin:8px 0 0">${esc(C.textos.fonteG2)}</p></div>
  <p class="small" style="margin:0"><a href="#fundamentacao-${d.id.toLowerCase()}">${esc(UI.fundPaginaCompleta)}</a></p>`;
}
function desenharFund() {
  const d = C.dimensoes[fundIdx], total = C.dimensoes.length;
  const ant = $("dlgFundAnt"), prox = $("dlgFundProx"), focado = document.activeElement;
  $("dlgFundPos").textContent = UI.fundPosicao(fundIdx + 1, total);
  $("dlgFundT").textContent = `${d.id}. ${d.nome}`;
  ant.disabled = fundIdx === 0;
  prox.disabled = fundIdx === total - 1;
  if (focado === ant && ant.disabled) prox.focus();
  if (focado === prox && prox.disabled) ant.focus();
  $("dlgFundCorpo").innerHTML = fundJanelaHTML(d, calc(d).nivel);
  $("dlgFundCorpo").scrollTop = 0;
}
function irFund(i) {
  if (i < 0 || i >= C.dimensoes.length || i === fundIdx) return;
  fundIdx = i;
  desenharFund();
}
function trocarAba(i, focar) {
  fundAba = i;
  document.querySelectorAll('#dlgFund [role="tab"]').forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  document.querySelectorAll('#dlgFund [role="tabpanel"]').forEach((p, k) => { p.hidden = k !== i; });
  if (focar) $("fundAba" + i).focus();
}
function abrirFund(id, origem) {
  const i = C.dimensoes.findIndex((x) => x.id === id);
  if (i < 0) return;
  const dlg = $("dlgFund");
  if (!dlg.showModal) { location.hash = `#fundamentacao-${id.toLowerCase()}`; return; }
  fundIdx = i; fundAba = 0;
  desenharFund();
  dlg.onclose = () => { if (origem?.isConnected) origem.focus(); };
  dlg.showModal();
}
$("dlgFundFechar").textContent = UI.fecharJanela;
$("dlgFundAnt").innerHTML = SETA_VOLTAR; $("dlgFundAnt").setAttribute("aria-label", UI.fundAnterior);
$("dlgFundProx").innerHTML = SETA_AVANCAR; $("dlgFundProx").setAttribute("aria-label", UI.fundProxima);
$("dlgFundFechar").addEventListener("click", () => $("dlgFund").close());
$("dlgFundAnt").addEventListener("click", () => irFund(fundIdx - 1));
$("dlgFundProx").addEventListener("click", () => irFund(fundIdx + 1));
$("dlgFund").addEventListener("click", (e) => {
  if (e.target === e.currentTarget || e.target.closest('a[href^="#"]')) { $("dlgFund").close(); return; }
  const aba = e.target.closest("[data-aba]");
  if (aba) trocarAba(+aba.dataset.aba, true);
});
$("dlgFund").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (e.target.closest("input, textarea, select")) return;
  const passo = e.key === "ArrowRight" ? 1 : -1;
  e.preventDefault();
  if (e.target.closest('[role="tab"]')) trocarAba((fundAba + passo + 2) % 2, true);
  else irFund(fundIdx + passo);
});
// No celular, deslizar o dedo troca de dimensão (fora das tabelas, que rolam de lado).
$("dlgFundCorpo").addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  toque = e.target.closest(".tblwrap") ? null : { x: t.clientX, y: t.clientY };
}, { passive: true });
$("dlgFundCorpo").addEventListener("touchend", (e) => {
  if (!toque) return;
  const t = e.changedTouches[0], dx = t.clientX - toque.x, dy = t.clientY - toque.y;
  toque = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) irFund(fundIdx + (dx < 0 ? 1 : -1));
}, { passive: true });

function confirmar(titulo, texto, sim, aoSim) {
  const d = $("dlg");
  $("dlgT").textContent = titulo; $("dlgD").textContent = texto; $("dlgSim").textContent = sim; $("dlgNao").textContent = UI.cancelar;
  $("dlgSim").onclick = () => { d.close(); aoSim(); };
  $("dlgNao").onclick = () => d.close();
  if (d.showModal) d.showModal(); else aoSim();
}

async function prepararImpressao() {
  const { htmlImpressao } = await import("./report.js");
  $("print").innerHTML = htmlImpressao(C, S);
}
window.addEventListener("beforeprint", () => { if (C) import("./report.js").then(({ htmlImpressao }) => { $("print").innerHTML = htmlImpressao(C, S); }); });
window.addEventListener("beforeunload", (e) => { if (sujo) { e.preventDefault(); e.returnValue = UI.msg.sairAviso; } });
window.addEventListener("hashchange", render);
$("skip").addEventListener("click", (e) => { e.preventDefault(); const h = $("conteudo").querySelector("h1") || $("conteudo"); h.focus(); h.scrollIntoView(); });

// ---------- início ----------
async function iniciar(dados) {
  C = await (await fetch("content/checklist-v1.0.json")).json();
  if (dados && dados.ident && dados.r) S = { ...vazio(), ...dados };
  $("skip").textContent = UI.pular;
  desenharTema();
  rodape();
  render();
}
hot?.snapshot?.(() => S);
if (hot?.ready) hot.ready(iniciar); else iniciar(hot?.data ?? null);
}
