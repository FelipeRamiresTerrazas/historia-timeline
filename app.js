// Linha do tempo da história. Os eventos ficam em dados/; aqui só há navegação e desenho.
{
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u) => (/^https:\/\//.test(u ?? "") ? esc(u) : "#");
const entre = (a, x, b) => Math.max(a, Math.min(x, b));
const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const TIPOS = { tradicional: "Data tradicional", disputada: "Data em debate", aproximada: "Data aproximada" };
const NATUREZAS = { "relato-religioso": "Relato religioso", "explicacao-cientifica": "Explicação científica" };
// Com quantos anos na tela cada peso começa a aparecer. Peso 1 aparece sempre.
const LIMITE = { 1: Infinity, 2: 620, 3: 170, 4: 50, 5: 6 };
const UNIDADES = [100, 10, 1, 1 / 12];
const calmo = matchMedia("(prefers-reduced-motion: reduce)");

const nos = new Map();        // id -> { no, pai }
let bib, era, vizinhas, eventos = [], INI, FIM, TOTAL;
let W = 0, H = 0, topo = 110, cor = {}, visao = { c: 0, s: 1 }, voo = null, inercia = 0, aceso = null, quadro = 0, aberta = null;

/* ---------- tempo ---------- */
// Não existe ano 0: 1 a.C. vira 0 e 44 a.C. vira -43 na régua contínua.
const pos = (d) => (d.ano < 0 ? d.ano + 1 : d.ano) + ((d.mes ?? 1) - 1) / 12 + ((d.dia ?? 1) - 1) / 372;
const largura = (d) => (d.dia ? 1 / 372 : d.mes ? 1 / 12 : 1);
const nomeAno = (p) => { const a = Math.floor(p + 1e-6); return a <= 0 ? `${1 - a} a.C.` : `${a} d.C.`; };
const nomeMes = (p) => { const a = Math.floor(p + 1e-6); return MESES[entre(0, Math.floor((p - a) * 12 + 1e-6), 11)]; };
const X = (p) => ((p - visao.c) / visao.s + 0.5) * W;
const P = (x) => visao.c + (x / W - 0.5) * visao.s;
// Limites de um arco: o século, a década, o ano ou o mês que contém p. Os séculos vão de 100 em 100 no calendário (200 a 100 a.C.).
function arco(p, u) {
  if (u < 1) { const a = Math.floor(p * 12 + 1e-6) / 12; return [a, a + u]; }
  const borda = (k) => { const ano = k * u; return ano < 0 ? ano + 1 : ano === 0 ? 1 : ano; };
  let k = Math.floor((p <= 0 ? p - 1 : p) / u); if (borda(k + 1) <= p) k++; if (borda(k) > p) k--;
  return [borda(k), borda(k + 1)];
}
const unidade = () => { let u = 100; for (const v of UNIDADES) if ((v / visao.s) * W >= 22) u = v; return u; };

/* ---------- visão ---------- */
function prender(v) {
  const s = entre(0.2, v.s, TOTAL * 1.16), e = INI - s * 0.05, d = FIM + s * 0.11;
  return { s, c: d - e <= s ? (e + d) / 2 : entre(e + s / 2, v.c, d - s / 2) };
}
const inteira = () => prender({ s: TOTAL * 1.16, c: (INI + FIM) / 2 });
function voar(alvo, ms = 700) {
  alvo = prender(alvo); inercia = 0;
  if (calmo.matches || !ms) { visao = alvo; voo = null; } else voo = { de: { ...visao }, alvo, t0: performance.now(), ms };
  pedir();
}
const mostrar = (a, b, folga = 0.06) => { const t = Math.max(b - a, 0.15), s = t * (1 + folga * 3); voar({ s, c: a - t * folga + s / 2 }); };
function zoomEm(f, x) { const p = P(x), s = entre(0.2, visao.s * f, TOTAL * 1.16); voo = null; inercia = 0; visao = prender({ s, c: p - (x / W - 0.5) * s }); pedir(); }
function passo(f) { const s = visao.s * f; voar({ s, c: visao.c }, 420); }

/* ---------- quadro a quadro ---------- */
function pedir() { quadro ||= requestAnimationFrame(pintar); }
function pintar(agora) {
  quadro = 0; if (!era || !W) return;
  let segue = false;
  if (voo) {
    const { de, alvo } = voo, t = entre(0, (agora - voo.t0) / voo.ms, 1), k = t < 0.5 ? 4 * t ** 3 : 1 - ((2 - 2 * t) ** 3) / 2;
    const s = de.s * (alvo.s / de.s) ** k, r = Math.abs(de.s - alvo.s) < alvo.s * 1e-3 ? 1 - k : (s - alvo.s) / (de.s - alvo.s);
    visao = { s, c: alvo.c + (de.c - alvo.c) * r };
    if (t >= 1) { visao = alvo; voo = null; } else segue = true;
  } else if (Math.abs(inercia) > 0.02) {
    visao = prender({ s: visao.s, c: visao.c - (inercia * 16 / W) * visao.s }); inercia *= 0.94; segue = true;
  }
  const g = geometria(); segue = bandeiras(g) || segue; desenhar(g); rotular();
  if (segue) pedir();
}
function geometria() {
  const y1 = H - (H < 480 ? 74 : 88), alto = entre(70, H * 0.19, 170), y0 = y1 - alto;
  return { y0, y1, faixas: Math.max(1, Math.floor((y0 - 16 - topo) / 35)) };
}

/* ---------- nomes dos eventos ---------- */
// Escolhe quais nomes cabem, do mais importante para o menos, e em que altura ficam.
// Quem está à esquerda fica mais alto que os vizinhos que ele cobriria: nenhum nome encosta em outro.
function escolher(faixas) {
  const s = visao.s * Math.min(1, Math.sqrt(420 / W)), a = P(0), b = P(W), pos1 = [];
  let dentro = [];
  for (const e of eventos) {
    if (s > LIMITE[e.peso]) continue;
    const corre = e.a < a && X(e.b) > 40;            // começou antes da tela e ainda está acontecendo
    if (!corre && (e.a < a - visao.s * 0.004 || e.a > b)) continue;
    pos1.push({ e, x: corre ? 6 : Math.max(2, X(e.a)) });
  }
  pos1.sort((p, q) => p.e.peso - q.e.peso || p.e.a - q.e.a);
  for (const cand of pos1) {
    const lista = [...dentro, cand].sort((p, q) => p.e.a - q.e.a || p.e.peso - q.e.peso || (p.e.id < q.e.id ? -1 : 1)).map((o) => ({ ...o }));
    for (let i = lista.length - 2; i >= 0; i--) lista[i].x = Math.max(2, Math.min(lista[i].x, lista[i + 1].x - 5));
    let topoFaixa = 0;
    for (let i = lista.length - 1; i >= 0; i--) {
      const o = lista[i]; o.l = Math.min(o.x - 1, W - o.e.w - 4); o.k = 0;
      for (let j = i + 1; j < lista.length; j++) if (lista[j].l < o.l + o.e.w + 6 && o.l < lista[j].l + lista[j].e.w + 6) o.k = Math.max(o.k, lista[j].k + 1);
      topoFaixa = Math.max(topoFaixa, o.k);
    }
    if (topoFaixa < faixas) dentro = lista;
  }
  return dentro;
}
function bandeiras(g) {
  const dentro = escolher(g.faixas), vistos = new Set(); let mexe = false;
  for (const o of dentro) { vistos.add(o.e); o.e.x = o.x; o.e.l = o.l; o.e.ty = g.y0 - 46 - o.k * 35; }
  for (const e of eventos) {
    const quer = vistos.has(e) ? 1 : 0;
    if (!quer && !e.op) continue;
    if (!quer) { e.x = X(e.a); e.l = Math.min(e.x - 1, e.x > W ? e.x : W - e.w - 4); }
    if (!e.op) e.y = e.ty;
    e.op += (quer - e.op) * (calmo.matches ? 1 : 0.22); e.y += (e.ty - e.y) * (calmo.matches ? 1 : 0.26);
    if (Math.abs(quer - e.op) < 0.03) e.op = quer; else mexe = true;
    if (Math.abs(e.ty - e.y) < 0.6) e.y = e.ty; else mexe = true;
    const st = e.el.style;
    st.visibility = e.op > 0.02 ? "visible" : "hidden"; st.opacity = e.op; st.pointerEvents = quer ? "auto" : "none";
    st.transform = `translate(${e.l.toFixed(1)}px,${e.y.toFixed(1)}px)`;
  }
  return mexe;
}

/* ---------- desenho ---------- */
function desenhar({ y0, y1 }) {
  const c = $("#tela").getContext("2d"), dpr = $("#tela").width / W, alto = y1 - y0, u = unidade();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = cor.campo; c.fillRect(0, 0, W, H);
  // Céu: um tom por período e o nome dele ao fundo.
  const tam = entre(44, W * 0.13, 150);
  c.textBaseline = "middle"; c.textAlign = "center"; c.font = `${tam}px Marcellus, Georgia, serif`;
  era.filhos.forEach((f, i) => {
    const a = Math.max(0, X(f.a)), b = Math.min(W, X(f.b)); if (b <= a) return;
    if (i % 2) { c.fillStyle = cor.campo2; c.fillRect(a, 0, b - a, y0); }
    const w = c.measureText(f.titulo).width; if (b - a < w * 1.04) return;
    c.save(); c.globalAlpha = 0.12; c.fillStyle = "#fff"; c.fillText(f.titulo, (a + b) / 2, topo + (y0 - topo) * 0.42); c.restore();
  });
  // Fora de Roma ainda não há nada.
  for (const [a, b, t] of [[0, X(INI), "Antes de Roma"], [X(FIM), W, vizinhas.depois]]) if (b - a > 1) {
    c.fillStyle = cor.terra; c.fillRect(a, 0, b - a, y0 + 4);
    if (b - a > 24 && t) { c.save(); c.translate(a < 1 ? b - 14 : a + 14, topo + (y0 - topo) * 0.5); c.rotate(-Math.PI / 2); c.font = "13px Mulish, sans-serif"; c.fillStyle = cor.pedra; c.fillText(`${t}: ainda por vir`, 0, 0); c.restore(); }
  }
  // Hastes
  for (const e of eventos) if (e.op > 0.02) { c.globalAlpha = e.op; c.fillStyle = "#fff"; c.fillRect(e.x - 1, e.y, 2, y0 + 6 - e.y); }
  c.globalAlpha = 1;
  // Aqueduto
  c.fillStyle = cor.pedra; c.fillRect(0, y0, W, alto);
  const cano = 12, ty = y0 + cano + 9, th = alto * 0.19, ay = ty + th + 8, px = (u / visao.s) * W;
  const vao = (a, b, y, fim, cr) => { const r = (b - a) / 2; if (r < 1) return; const ry = Math.min(r, (fim - y) * 0.6); c.beginPath(); c.moveTo(a, fim); c.lineTo(a, y + ry); c.ellipse(a + r, y + ry, r, ry, 0, Math.PI, 2 * Math.PI); c.lineTo(b, fim); c.closePath(); c.fillStyle = cr; c.fill(); };
  const fileira = (un, alfa) => {
    const pxu = (un / visao.s) * W; if (alfa <= 0 || pxu < 5) return;
    c.globalAlpha = alfa; const p = Math.min(16, pxu * 0.24);
    for (let [a, b] = arco(P(0), un), n = 0; X(a) < W && n < 400; [a, b] = arco(b + un * 0.5, un), n++) {
      const xa = X(a) + p / 2, xb = X(b) - p / 2, sel = aceso && aceso[0] === a && aceso[1] === b;
      vao(xa, xb, ay, y1, cor.sombra); c.save(); c.beginPath(); c.rect(xa + Math.min(6, pxu * 0.1), ay, xb - xa, y1 - ay); c.clip();
      vao(xa, xb, ay, y1, sel ? cor.agua : cor.terra); c.restore();
    }
  };
  // Ao aproximar, cada arco se abre em dez (ou em doze meses).
  const fina = UNIDADES[UNIDADES.indexOf(u) + 1], grossa = UNIDADES[UNIDADES.indexOf(u) - 1], f = entre(0, (px - 22) / 3, 1);
  if (grossa && f < 1) { fileira(grossa, 1); c.globalAlpha = f; c.fillStyle = cor.pedra; c.fillRect(0, ay - 1, W, y1 - ay + 1); fileira(u, f); } else fileira(u, 1);
  c.globalAlpha = 1;
  const n = 2 ** Math.max(0, Math.round(Math.log2(px / 22)));
  for (let [a, b] = arco(P(0), u), k = 0; X(a) < W && k < 400; [a, b] = arco(b + u * 0.5, u), k++) {
    const xa = X(a), q = (X(b) - xa) / n, m = Math.min(7, q * 0.34);
    for (let j = 0; j < n; j++) { const i = xa + j * q; if (i > W || i + q < 0) continue; vao(i + m / 2, i + q - m / 2, ty, ty + th, cor.sombra); vao(i + m / 2 + Math.min(3, q * 0.12), i + q - m / 2, ty + 1, ty + th, cor.terra); }
  }
  c.fillStyle = cor.sombra; c.fillRect(0, ay - 5, W, 3); c.fillRect(0, y0 + cano + 3, W, 3);
  // A água são os períodos que duram; os pontos são os eventos, e os menores avisam que há mais ali.
  c.fillStyle = cor.noite; c.fillRect(0, y0, W, cano);
  for (const e of eventos) if (e.op > 0.02 && e.dura) { const a = Math.max(0, X(e.a)), b = Math.min(W, X(e.b)); if (b - a > 2) { c.globalAlpha = e.op * 0.8; c.fillStyle = cor.agua; c.fillRect(a, y0 + 3, b - a, cano - 6); } }
  c.globalAlpha = 1;
  for (const e of eventos) { const x = X(e.a); if (x < -5 || x > W + 5) continue; if (e.op < 0.98) { c.fillStyle = cor.agua; c.beginPath(); c.arc(x, y0 + 6, 2, 0, 7); c.fill(); } if (e.op > 0.02) { c.fillStyle = "#fff"; c.beginPath(); c.arc(e.x, y0 + 6, 2 + 2.6 * e.op, 0, 7); c.fill(); } }
  // Chão e anos
  c.fillStyle = cor.terra; c.fillRect(0, y1, W, H - y1);
  c.font = "13px Mulish, system-ui, sans-serif"; c.fillStyle = "#fff"; c.textAlign = "center";
  const salto = [1, 2, 5, 10].find((k) => k * px >= 60) ?? 10;
  for (let [a, b] = arco(P(0) - u, u), k = 0; X(a) < W + 40 && k < 500; [a, b] = arco(b + u * 0.5, u), k++) {
    const mes = Math.round((a - Math.floor(a + 1e-6)) * 12), ano = a <= 0 ? Math.floor(a + 1e-6) - 1 : Math.floor(a + 1e-6), indice = u < 1 ? mes : Math.round(ano / u);
    if (u < 1 ? mes % (salto === 1 ? 1 : salto === 2 ? 2 : 6) : indice % salto) continue;
    const t = u < 1 && mes ? MESES[mes] : nomeAno(a), x = X(a), w = c.measureText(t).width / 2;
    if (x - w < 4 || x + w > W - 4) continue;
    c.fillRect(x - 0.5, y1, 1, 6); c.fillText(t, x, y1 + 17);
  }
}

/* ---------- onde estou ---------- */
const lugares = () => { const r = [era]; for (let n = era; ;) { const f = n.filhos?.find((k) => k.filhos?.length && k.a <= visao.c && k.b >= visao.c && k.b - k.a > visao.s * 0.45); if (!f) return r; r.push(f); n = f; } };
function rotular() {
  const l = lugares().at(-1), a = Math.max(INI, P(0)), b = Math.min(FIM - 1e-3, P(W));
  const t = visao.s > 3 ? `${nomeAno(a)} a ${nomeAno(b)}` : `${nomeMes(a)}${nomeAno(a) === nomeAno(b) ? "" : ` de ${nomeAno(a)}`} a ${nomeMes(b)} de ${nomeAno(b)}`;
  const o = $("#onde"); if (o.dataset.id !== l.id) { o.dataset.id = l.id; o.firstElementChild.textContent = l.titulo; }
  if (o.lastElementChild.textContent !== t) o.lastElementChild.textContent = t;
  const j = $("#janela").style, m = (p) => entre(0, (p - INI) / TOTAL, 1) * 100;
  j.left = m(P(0)) + "%"; j.width = m(P(W)) - m(P(0)) + "%";
  const cheia = visao.s >= inteira().s * 0.97;
  $("#menos").disabled = cheia; $("#mais").disabled = visao.s <= 0.21;
  $("#dica").hidden = !cheia; $("#tudo").hidden = cheia;
}

/* ---------- ficha do evento ---------- */
const IDIOMAS = { en: "em inglês", "pt-PT": "edição portuguesa", "pt-BR": "", pt: "" };
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
function livro(item) {
  const l = bib.livros[item.id ?? item]; if (!l) return "";
  const dados = [l.edicao, l.paginas && `${l.paginas} páginas`, `ISBN ${l.isbn}`, IDIOMAS[l.idioma]].filter(Boolean).join(" · ");
  return `<article class="livro"><div><h4>${esc(l.titulo)}</h4><p>${esc(l.autor)}</p><p><strong>${esc(maiuscula(l.nivel))}.</strong> ${esc(l.porque)}</p>
    <p class="miudo">${esc(dados)}<br><a href="${link(l.conferido)}" target="_blank" rel="noopener">${l.acesso_aberto ? "Ler de graça" : "Ver a edição"}</a></p></div></article>`;
}
function referencia(item) {
  const r = bib.referencias[item.id ?? item]; if (!r) return "";
  const obs = [r.antiga && "fonte antiga", IDIOMAS[r.idioma]].filter(Boolean).join(", ");
  return `<li>${esc(r.autor)}. <a href="${link(r.url)}" target="_blank" rel="noopener">${esc(r.titulo)}</a>. ${esc(r.obra)}, ${esc(r.ano)}${item.onde ? `, ${esc(item.onde)}` : ""}.${obs ? ` <small>${esc(maiuscula(obs))}.</small>` : ""}</li>`;
}
function abrir(id) {
  const no = nos.get(id)?.no; if (!no) return fechar(false);
  aberta = id; eventos.forEach((e) => e.el.classList.toggle("aberto", e.id === id));
  const d = no.data, rot = [NATUREZAS[no.natureza], TIPOS[d.tipo]].filter(Boolean).join(" · "), f = $("#ficha");
  f.innerHTML = `<header><div><h2 id="ficha-titulo" tabindex="-1">${esc(no.titulo)}</h2><time>${esc(d.texto)}</time></div><button id="fechar" type="button" aria-label="Fechar e voltar à linha">×</button></header>
    <p class="resumo">${esc(no.resumo)}</p>${(no.texto ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}
    ${d.nota || rot ? `<p class="nota"><b>${esc(rot || "Sobre a data")}</b>${esc(d.nota ?? "")}</p>` : ""}
    ${no.filhos?.length && no !== era ? `<button class="perto" type="button">Ver de perto na linha</button>` : ""}
    ${no.livros?.length ? `<h3>Livros</h3>${no.livros.map(livro).join("")}` : ""}
    <h3>Referências</h3><ol class="fontes">${no.referencias.map(referencia).join("")}</ol>`;
  f.hidden = true; void f.offsetWidth; f.hidden = false; f.scrollTop = 0;
  $("#fechar").onclick = () => fechar();
  const perto = f.querySelector(".perto"); if (perto) perto.onclick = () => { fechar(); mostrar(no.a, no.b); };
  $("#ficha-titulo").focus({ preventScroll: true });
}
function fechar(mudaEndereco = true) {
  if (!aberta) return;
  const e = nos.get(aberta)?.no.el; aberta = null; $("#ficha").hidden = true;
  eventos.forEach((k) => k.el.classList.remove("aberto")); e?.focus?.({ preventScroll: true });
  if (mudaEndereco && location.hash.length > 1) trocar("");
}
// O endereço guarda o evento aberto; o "voltar" do celular fecha a ficha. De um evento a outro, troca sem empilhar.
const trocar = (id) => location.replace(location.href.split("#")[0] + "#" + id);
function pedirFicha(id) { if (location.hash.slice(1) === id) abrir(id); else if (location.hash.length > 1) trocar(id); else location.hash = id; }
function endereco() {
  const id = decodeURIComponent(location.hash.slice(1)); if (!id) return fechar(false);
  if (id !== aberta) abrir(id);
}
function levarAte(no) {
  const nivel = { 1: 300, 2: 200, 3: 90, 4: 36, 5: 0.6 }[no.peso] ?? (no.b - no.a) * 1.3, x = (no.a >= visao.c - visao.s / 2 && no.a <= visao.c + visao.s / 2 && no.el?.style.visibility === "visible");
  if (!x) voar({ s: nivel, c: no.a + nivel * 0.12 });
}

/* ---------- toque, arrasto, pinça e roda ---------- */
function gestos() {
  const palco = $("#palco"), dedos = new Map(); let moveu = 0, ult = 0, vel = 0, pinca = null, alvo = null, mapa = false;
  const local = (e) => ({ x: e.clientX, y: e.clientY });
  const irMapa = (e) => { const r = $("#mapa").getBoundingClientRect(); voo = null; visao = prender({ s: visao.s, c: INI + entre(0, (e.clientX - r.left) / r.width, 1) * TOTAL }); pedir(); };
  const acender = (e) => { const { y0, y1 } = geometria(); const a = e && e.clientY > y0 && e.clientY < y1 ? arco(P(e.clientX), unidade()) : null; if (a?.[0] !== aceso?.[0] || a?.[1] !== aceso?.[1]) { aceso = a; pedir(); } };
  palco.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    if (e.target.closest("#mapa")) { mapa = true; irMapa(e); return; }
    if (e.target.closest("#topo button,#procura,#botoes button")) return;
    dedos.set(e.pointerId, local(e)); inercia = 0; voo = null;
    if (dedos.size === 1) { moveu = 0; vel = 0; ult = e.timeStamp; alvo = e.target.closest("#nomes button"); acender(e); }
    else { moveu = 99; acender(null); const [a, b] = [...dedos.values()]; pinca = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2 }; }
  });
  addEventListener("pointermove", (e) => {
    if (mapa) return irMapa(e);
    const antes = dedos.get(e.pointerId);
    if (!antes) { if (e.pointerType === "mouse" && e.target.id === "tela") acender(e); else if (aceso && !dedos.size) acender(null); return; }
    const agora = local(e); dedos.set(e.pointerId, agora);
    if (dedos.size === 1) {
      const dx = agora.x - antes.x; moveu += Math.abs(dx) + Math.abs(agora.y - antes.y);
      if (moveu < 8) return; acender(null); palco.classList.add("arrasta");
      const dt = Math.max(1, e.timeStamp - ult); ult = e.timeStamp; vel = vel * 0.6 + (dx / dt) * 0.4;
      visao = prender({ s: visao.s, c: visao.c - (dx / W) * visao.s }); pedir();
    } else if (dedos.size === 2) {
      const [a, b] = [...dedos.values()], d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x = (a.x + b.x) / 2;
      visao = prender({ s: visao.s, c: visao.c - ((x - pinca.x) / W) * visao.s }); zoomEm(pinca.d / d, x); pinca = { d, x };
    }
  });
  const soltar = (e) => {
    mapa = false; if (!dedos.delete(e.pointerId)) return;
    if (dedos.size) { moveu = 99; vel = 0; return; }
    palco.classList.remove("arrasta"); acender(null);
    if (e.type === "pointercancel") return;
    if (moveu >= 8) { if (e.timeStamp - ult < 60) inercia = entre(-4, vel, 4); pedir(); return; }
    if (alvo) { pedirFicha(alvo.dataset.id); return; }
    if (!$("#procura").hidden) { procurar(false); return; }
    if (aberta) { fechar(); return; }
    const u = unidade(), [a, b] = arco(P(e.clientX), u);
    if (e.clientY < topo) return;
    if ((b - a) * 1.2 < visao.s * 0.75 && b > INI && a < FIM) mostrar(Math.max(a, INI), Math.min(b, FIM)); else voar({ s: visao.s * 0.4, c: P(e.clientX) });
  };
  addEventListener("pointerup", soltar); addEventListener("pointercancel", soltar);
  // Teclado e leitor de tela chegam aqui sem ponteiro.
  $("#nomes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && e.detail === 0) pedirFicha(b.dataset.id); });
  palco.addEventListener("wheel", (e) => {
    if (e.target.closest("#achados")) return; e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { voo = null; visao = prender({ s: visao.s, c: visao.c + (e.deltaX / W) * visao.s }); pedir(); }
    else zoomEm(Math.exp(entre(-120, e.deltaY * (e.deltaMode ? 30 : 1), 120) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX);
  }, { passive: false });
  palco.addEventListener("gesturestart", (e) => e.preventDefault());
  $("#mais").onclick = () => passo(0.4); $("#menos").onclick = () => passo(2.5); $("#tudo").onclick = () => voar(inteira());
  $("#onde").onclick = (e) => pedirFicha(e.currentTarget.dataset.id);
  // No celular, puxar a ficha para baixo fecha.
  let puxa = null; const ficha = $("#ficha");
  ficha.addEventListener("pointerdown", (e) => { if (e.target.closest("header") && !e.target.closest("button")) puxa = e.clientY; });
  addEventListener("pointermove", (e) => { if (puxa !== null && innerWidth < 760) ficha.style.transform = `translateY(${Math.max(0, e.clientY - puxa)}px)`; });
  addEventListener("pointerup", (e) => { if (puxa === null) return; const d = e.clientY - puxa; puxa = null; ficha.style.transform = ""; if (d > 70 && innerWidth < 760) fechar(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!$("#procura").hidden) procurar(false); else if (aberta) fechar(); else passo(2.5); return; }
    if (e.target.matches("input") || e.altKey || e.ctrlKey || e.metaKey || aberta) return;
    const anda = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key];
    if (anda) voar({ s: visao.s, c: visao.c + anda * visao.s }, 260);
    else if (e.key === "+" || e.key === "=" || e.key === "ArrowUp") passo(0.5); else if (e.key === "-" || e.key === "ArrowDown") passo(2); else if (e.key === "Home" || e.key === "0") voar(inteira()); else return;
    e.preventDefault();
  });
}

/* ---------- busca ---------- */
const limpo = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function procurar(abre) { $("#procura").hidden = !abre; $("#lupa").setAttribute("aria-expanded", abre); if (abre) { $("#busca").value = ""; $("#achados").innerHTML = ""; $("#busca").focus(); } }
function buscar() {
  const q = limpo($("#busca").value.trim()), cx = $("#achados"); if (q.length < 2) { cx.innerHTML = ""; return; }
  const achou = [];
  for (const { no } of nos.values()) {
    const l = (no.livros ?? []).map((i) => bib.livros[i.id ?? i]).find((k) => k && limpo(k.titulo + " " + k.autor).includes(q));
    const t = limpo(no.titulo + " " + (no.curto ?? "")).includes(q) ? 0 : limpo([no.resumo, no.data.texto, ...(no.texto ?? [])].join(" ")).includes(q) ? 1 : l ? 2 : 9;
    if (t < 9) achou.push({ t, no, sub: t === 2 ? `Livro: ${l.titulo}` : no.data.texto });
  }
  achou.sort((a, b) => a.t - b.t || (a.no.peso ?? 0) - (b.no.peso ?? 0));
  cx.innerHTML = achou.slice(0, 14).map((a) => `<button type="button" data-id="${esc(a.no.id)}">${esc(a.no.titulo)}<small>${esc(a.sub)}</small></button>`).join("") || "<p>Nada com essas palavras ainda.</p>";
}

/* ---------- começo ---------- */
function medir() {
  const t = $("#tela"), dpr = Math.min(2.5, devicePixelRatio || 1); W = $("#palco").clientWidth; H = $("#palco").clientHeight; if (!W) return;
  t.width = Math.round(W * dpr); t.height = Math.round(H * dpr); topo = $("#topo").offsetHeight + 12;
  eventos.forEach((e) => (e.w = e.el.offsetWidth)); if (era) visao = prender(visao); pedir();
}
function cores() {
  const p = document.createElement("i"); document.body.append(p);
  for (const n of ["campo", "campo2", "terra", "pedra", "sombra", "agua", "noite"]) { p.style.color = `var(--${n})`; cor[n] = getComputedStyle(p).color; }
  p.remove(); pedir();
}
function registrar(no, pai) {
  no.a = pos(no.data.inicio); no.b = no.data.fim ? pos(no.data.fim) + largura(no.data.fim) : no.a + largura(no.data.inicio); no.dura = !!no.data.fim;
  nos.set(no.id, { no, pai }); if (no.peso) eventos.push(no); no.filhos?.forEach((f) => registrar(f, no));
}
const ler = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
async function comecar() {
  const indice = await ler("dados/indice.json"), i = indice.eras.findIndex((e) => e.id === indice.era_inicial);
  vizinhas = { depois: indice.eras[i + 1]?.titulo };
  [bib, era] = await Promise.all([ler("dados/bibliografia.json"), ler(indice.eras[i].arquivo)]);
  registrar(era, null); INI = era.a; FIM = era.b; TOTAL = FIM - INI;
  eventos.sort((a, b) => a.a - b.a || a.peso - b.peso);
  $("#nomes").innerHTML = eventos.map((e) => `<button type="button" data-id="${esc(e.id)}" class="p${+e.peso}">${esc(e.curto ?? e.titulo)}</button>`).join("");
  eventos.forEach((e, k) => { e.el = $("#nomes").children[k]; e.op = 0; e.y = e.ty = 0; });
  $("#mapa").insertAdjacentHTML("beforeend", era.filhos.map((f) => `<u style="left:calc(${((f.a - INI) / TOTAL) * 100}% + 1px);width:calc(${((f.b - f.a) / TOTAL) * 100}% - 2px)"></u>`).join(""));
  visao = { s: TOTAL * 1.16, c: (INI + FIM) / 2 }; cores(); medir(); visao = inteira(); rotular(); medir(); gestos();
  new ResizeObserver(medir).observe($("#palco")); document.fonts?.ready.then(medir);
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", cores);
  new MutationObserver(cores).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  $("#lupa").onclick = () => procurar($("#procura").hidden); $("#busca").addEventListener("input", buscar);
  $("#achados").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; procurar(false); const no = nos.get(b.dataset.id).no; levarAte(no); pedirFicha(no.id); });
  addEventListener("hashchange", endereco);
  const id = decodeURIComponent(location.hash.slice(1)); if (nos.has(id)) { levarAte(nos.get(id).no); abrir(id); }
}
comecar().catch((erro) => { console.error(erro); $("#onde b").textContent = "Não consegui abrir os dados"; $("#onde span").textContent = "Recarregue a página."; });
}
