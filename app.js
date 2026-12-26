// Linha do tempo da história. Os eventos ficam em dados/; aqui só há navegação e desenho.
{
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u) => (/^https:\/\//.test(u ?? "") ? esc(u) : "#");
const entre = (a, x, b) => Math.max(a, Math.min(x, b));
const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const TIPOS = { tradicional: "Data tradicional", disputada: "Data em debate", aproximada: "Data aproximada" };
const NATUREZAS = { "relato-religioso": "Relato religioso", "explicacao-cientifica": "Explicação científica" };
// Com quantos anos na tela cada peso começa a aparecer.
// "marco" (1, 2, 3...) é o que aparece quando a tela mostra mais que LIMITE[1], na vista de todas as eras juntas; o menor número vem antes.
const LIMITE = { 1: 1500, 2: 620, 3: 170, 4: 50, 5: 6 };
const UNIDADES = [1000, 100, 10, 1, 1 / 12];
const calmo = matchMedia("(prefers-reduced-motion: reduce)");

const nos = new Map();        // id -> { no, pai }
let bib, eras = [], anterior, eventos = [], INI, FIM, TOTAL;
let foco = null, daVista = null; // a era escolhida pela pessoa e a era que dá nome e cor à vista
let W = 0, H = 0, topo = 110, cabeca = 110, visao = { c: 0, s: 1 }, voo = null, inercia = 0, aceso = null, quadro = 0, aberta = null;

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
const unidade = () => { let u = 1000; for (const v of UNIDADES) if ((v / visao.s) * W >= 22) u = v; return u; };

/* ---------- visão ---------- */
function prender(v) {
  const s = entre(0.2, v.s, TOTAL * 1.1), e = INI - s * 0.05, d = FIM + s * 0.05;
  return { s, c: d - e <= s ? (e + d) / 2 : entre(e + s / 2, v.c, d - s / 2) };
}
const inteira = () => prender({ s: TOTAL * 1.1, c: (INI + FIM) / 2 });
function voar(alvo, ms = 700) {
  alvo = prender(alvo); inercia = 0;
  if (calmo.matches || !ms) { visao = alvo; voo = null; } else voo = { de: { ...visao }, alvo, t0: performance.now(), ms };
  pedir();
}
const mostrar = (a, b, folga = 0.06) => { const t = Math.max(b - a, 0.15), s = t * (1 + folga * 3); voar({ s, c: a - t * folga + s / 2 }); };
function zoomEm(f, x) { const p = P(x), s = entre(0.2, visao.s * f, TOTAL * 1.1); voo = null; inercia = 0; visao = prender({ s, c: p - (x / W - 0.5) * s }); pedir(); }
function passo(f) { const s = visao.s * f; voar({ s, c: visao.c }, 420); }

/* ---------- eras ---------- */
// Tocar numa era leva até ela. Se a pessoa já está dentro, só passa a era para a frente, sem sair do ano;
// um segundo toque mostra a era inteira.
function entrar(e) {
  const dentro = visao.c >= e.a && visao.c <= e.b && visao.s <= (e.b - e.a) * 1.1;
  if (dentro && foco !== e) { foco = e; pedir(); } else { foco = e; mostrar(e.a, e.b); }
}
function acharEra() {
  if (foco && !voo && (visao.c < foco.a || visao.c > foco.b || visao.s > (foco.b - foco.a) * 1.6)) foco = null;
  const e = foco ?? eras.find((k) => visao.c >= k.fa && visao.c < k.fb) ?? eras.at(visao.c < INI ? 0 : -1);
  return foco || visao.s < (e.b - e.a) * 2.2 ? e : null;
}
// Que era pinta cada trecho do fundo. Onde várias coincidem, vale a escolhida; sem escolha, a "frente" do índice.
function trechos() {
  const r = eras.map((e) => [e.fa, e.fb, e]);
  if (!foco) return r;
  return r.flatMap(([a, b, e]) => (e === foco ? [] : [[a, Math.min(b, foco.a), e], [Math.max(a, foco.b), b, e]])).filter(([a, b]) => b > a).concat([[foco.a, foco.b, foco]]);
}

/* ---------- quadro a quadro ---------- */
function pedir() { quadro ||= requestAnimationFrame(pintar); }
function pintar(agora) {
  quadro = 0; if (!eras.length || !W) return;
  let segue = false;
  if (voo) {
    const { de, alvo } = voo, t = entre(0, (agora - voo.t0) / voo.ms, 1), k = t < 0.5 ? 4 * t ** 3 : 1 - ((2 - 2 * t) ** 3) / 2;
    const s = de.s * (alvo.s / de.s) ** k, r = Math.abs(de.s - alvo.s) < alvo.s * 1e-3 ? 1 - k : (s - alvo.s) / (de.s - alvo.s);
    visao = { s, c: alvo.c + (de.c - alvo.c) * r };
    if (t >= 1) { visao = alvo; voo = null; } else segue = true;
  } else if (Math.abs(inercia) > 0.02) {
    visao = prender({ s: visao.s, c: visao.c - (inercia * 16 / W) * visao.s }); inercia *= 0.94; segue = true;
  }
  daVista = acharEra(); topo = cabeca - (visao.s > TOTAL ? 28 : 0); const g = geometria(); segue = g.mexe || segue; segue = bandeiras(g) || segue; desenhar(g); rotular();
  if (segue) pedir();
}
// As eras são faixas empilhadas sobre o aqueduto. Só ocupam lugar as que aparecem na tela; quando coincidem, ficam uma sobre a outra.
const FAIXA = 28;
function geometria() {
  const y1 = H - (H < 480 ? 74 : 88), alto = entre(56, H * (H < 480 ? 0.15 : 0.19), 170), y0 = y1 - alto, na = eras.filter((e) => X(e.b) > 3 && X(e.a) < W - 3);
  const h = na.length > 1 ? Math.min(FAIXA, (y0 - topo - 80) / na.length) : 14; let mexe = false, y = y0;
  for (const e of [...eras].reverse()) {
    const alvo = na.includes(e) ? h : 0;
    e.fh += (alvo - e.fh) * (calmo.matches || e.fh < 0 ? 1 : 0.24); if (Math.abs(alvo - e.fh) < 0.4) e.fh = alvo; else mexe = true;
    y -= e.fh; e.fy = y;
  }
  const base = y0 - h * na.length;
  return { y0, y1, base, ceu: y, mexe, faixas: Math.max(1, Math.floor((base - 16 - topo) / 35)) };
}

/* ---------- nomes dos eventos ---------- */
// Escolhe quais nomes cabem, do mais importante para o menos, e em que altura ficam.
// Quem está à esquerda fica mais alto que os vizinhos que ele cobriria: nenhum nome encosta em outro.
function escolher(faixas) {
  const s = visao.s * Math.min(1, Math.sqrt(420 / W)), a = P(0), b = P(W), pos1 = [];
  let dentro = [];
  for (const e of eventos) {
    if (s > LIMITE[e.peso] && !e.marco) continue;
    const corre = e.a < a && X(e.b) > 40;            // começou antes da tela e ainda está acontecendo
    if (!corre && (e.a < a - visao.s * 0.004 || e.a > b)) continue;
    pos1.push({ e, x: corre ? 6 : Math.max(2, X(e.a)) });
  }
  // Primeiro a era escolhida; depois o peso; no empate, uma ordem que espalha os nomes pela tela.
  pos1.sort((p, q) => (foco ? (q.e.era === foco) - (p.e.era === foco) : 0) || (visao.s > LIMITE[1] ? (p.e.marco || 9) - (q.e.marco || 9) : 0) || p.e.peso - q.e.peso || p.e.ordem - q.e.ordem);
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
  for (const o of dentro) { vistos.add(o.e); o.e.x = o.x; o.e.l = o.l; o.e.ty = g.base - 46 - o.k * 35; }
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
// O arco muda de forma com a era: degraus, viga, arco romano, ogiva, arco abatido e parábola.
function vao(c, forma, a, b, y, fim, cr) {
  const r = (b - a) / 2; if (r < 1) return; const h = fim - y, m = a + r;
  c.beginPath(); c.moveTo(a, fim);
  if (forma === "degrau") { const d = Math.min(r * 0.28, h * 0.12); for (let i = 3; i >= 0; i--) { c.lineTo(a + (3 - i) * d, y + i * d * 1.3); c.lineTo(a + Math.min(4 - i, 3) * d, y + i * d * 1.3); } for (let i = 0; i <= 3; i++) { c.lineTo(b - (3 - i) * d, y + i * d * 1.3); if (i < 3) c.lineTo(b - (3 - i) * d, y + (i + 1) * d * 1.3); } }
  else if (forma === "lintel") { const d = Math.min(r * 0.2, 7); c.lineTo(a, y + d); c.lineTo(a + d, y + d); c.lineTo(a + d, y); c.lineTo(b - d, y); c.lineTo(b - d, y + d); c.lineTo(b, y + d); }
  else if (forma === "ogiva") { const k = Math.min(r * 1.7, h * 0.72); c.lineTo(a, y + k); c.quadraticCurveTo(a + r * 0.1, y + k * 0.42, m, y); c.quadraticCurveTo(b - r * 0.1, y + k * 0.42, b, y + k); }
  else if (forma === "abatido") { const k = Math.min(r * 0.5, h * 0.3); c.lineTo(a, y + k); c.ellipse(m, y + k, r, k, 0, Math.PI, 2 * Math.PI); }
  else if (forma === "parabola") { c.bezierCurveTo(a + r * 0.18, y + h * 0.1, m - r * 0.45, y, m, y); c.bezierCurveTo(m + r * 0.45, y, b - r * 0.18, y + h * 0.1, b, fim); }
  else { const ry = Math.min(r, h * 0.6); c.lineTo(a, y + ry); c.ellipse(m, y + ry, r, ry, 0, Math.PI, 2 * Math.PI); }
  c.lineTo(b, fim); c.closePath(); c.fillStyle = cr; c.fill();
}
// Onde a haste toca a faixa: na borda de cima, para não cobrir o nome da era.
const pe = (e) => e.fy + Math.min(3, e.fh / 2);
function desenhar({ y0, y1, ceu }) {
  const c = $("#tela").getContext("2d"), dpr = $("#tela").width / W, u = unidade(), partes = trechos().filter(([a, b]) => X(b) > 0 && X(a) < W);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const primeira = eras[0].cor; c.fillStyle = visao.c < INI + TOTAL / 2 ? primeira.terra : eras.at(-1).cor.terra; c.fillRect(0, 0, W, H);
  // Céu: a cor da era, um tom por período e o nome dele ao fundo.
  const tam = entre(40, W * 0.12, 150), meio = topo + (Math.max(ceu, topo + 60) - topo) * 0.42;
  c.textBaseline = "middle"; c.textAlign = "center"; c.font = `${tam}px Marcellus, Georgia, serif`;
  for (const [pa, pb, e] of partes) {
    const xa = Math.max(0, X(pa)), xb = Math.min(W, X(pb));
    c.fillStyle = e.cor.campo; c.fillRect(xa, 0, xb - xa + 0.5, y0);
    e.filhos.forEach((f, i) => {
      const a = Math.max(xa, X(f.a)), b = Math.min(xb, X(f.b)); if (b <= a) return;
      if (i % 2 && visao.s < 2600) { c.fillStyle = e.cor.campo2; c.fillRect(a, 0, b - a, y0); }
      if (c.measureText(f.titulo).width * 1.04 > b - a) return;
      c.save(); c.globalAlpha = 0.12; c.fillStyle = "#fff"; c.fillText(f.titulo, (a + b) / 2, meio); c.restore();
    });
  }
  // Antes da primeira era e depois de hoje ainda não há nada.
  const x0 = X(INI), x1 = X(FIM); if (x0 > 0) { c.fillStyle = primeira.terra; c.fillRect(0, 0, x0, H); }
  if (x1 < W) { c.fillStyle = eras.at(-1).cor.terra; c.fillRect(x1, 0, W - x1, H); }
  if (x0 > 24 && anterior) { c.save(); c.translate(x0 - 14, topo + (y0 - topo) * 0.5); c.rotate(-Math.PI / 2); c.font = "13px Mulish, sans-serif"; c.fillStyle = primeira.pedra; c.fillText(`${anterior}: ainda por vir`, 0, 0); c.restore(); }
  // Faixas das eras
  c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(0, ceu, W, y0 - ceu);
  for (const e of eras) if (e.fh > 1) {
    const a = Math.max(0, X(e.a)), b = Math.min(W, X(e.b)), v = e.fh > 18 ? 2 : 1; if (b <= a) continue;
    c.globalAlpha = foco && foco !== e ? 0.8 : 1; c.fillStyle = e.destaque; c.fillRect(a, e.fy + v, Math.max(2, b - a), e.fh - v * 2);
  }
  c.globalAlpha = 1;
  // Hastes: cada bandeira fica fincada na faixa da sua era.
  for (const e of eventos) if (e.op > 0.02) { c.globalAlpha = e.op; c.fillStyle = "#fff"; c.fillRect(e.x - 1, e.y, 2, Math.max(0, pe(e.era) - e.y)); }
  c.globalAlpha = 1;
  // Dentro da faixa, o traço escuro é o que durou; os pontos são os eventos, e os menores avisam que há mais ali.
  for (const e of eventos) if (e.op > 0.02 && e.dura && e.era.fh > 6) { const a = Math.max(0, X(e.a)), b = Math.min(W, X(e.b)); if (b - a > 2) { c.globalAlpha = e.op * 0.55; c.fillStyle = e.era.cor.noite; c.fillRect(a, e.era.fy + e.era.fh - 5, b - a, 3); } }
  c.globalAlpha = 1;
  for (const e of eventos) {
    const x = X(e.a), y = pe(e.era); if (x < -5 || x > W + 5 || e.era.fh < 6) continue;
    if (e.op < 0.98 && visao.s < 1500) { c.fillStyle = e.era.cor.noite; c.globalAlpha = 0.6; c.beginPath(); c.arc(x, e.era.fy + e.era.fh - 5, 1.6, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (e.op > 0.02) { c.fillStyle = e.era.cor.noite; c.beginPath(); c.arc(e.x, y, 2 + 3.4 * e.op, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(e.x, y, 1 + 2.2 * e.op, 0, 7); c.fill(); }
  }
  // Aqueduto e chão, trecho por trecho
  for (const [pa, pb, e] of partes) {
    const xa = pa === INI ? 0 : Math.max(0, X(pa)), xb = pb === FIM ? W : Math.min(W, X(pb));
    c.save(); c.beginPath(); c.rect(xa, y0, xb - xa + 0.5, H - y0); c.clip(); aqueduto(c, e, y0, y1, u, P(xa), xb); c.restore();
  }
  // Anos
  const px = (u / visao.s) * W, salto = [1, 2, 5, 10].find((k) => k * px >= 60) ?? 10;
  c.font = "13px Mulish, system-ui, sans-serif"; c.fillStyle = "#fff"; c.textAlign = "center";
  for (let [a, b] = arco(P(0) - u, u), k = 0; X(a) < W + 40 && k < 500; [a, b] = arco(b + u * 0.5, u), k++) {
    const mes = Math.round((a - Math.floor(a + 1e-6)) * 12), ano = a <= 0 ? Math.floor(a + 1e-6) - 1 : Math.floor(a + 1e-6), indice = u < 1 ? mes : Math.round(ano / u);
    if (u < 1 ? mes % (salto === 1 ? 1 : salto === 2 ? 2 : 6) : indice % salto) continue;
    const t = u < 1 && mes ? MESES[mes] : nomeAno(a), x = X(a), w = c.measureText(t).width / 2;
    if (x - w < 4 || x + w > W - 4) continue;
    c.fillRect(x - 0.5, y1, 1, 6); c.fillText(t, x, y1 + 17);
  }
}
function aqueduto(c, e, y0, y1, u, p0, xfim) {
  const cor = e.cor, alto = y1 - y0, ty = y0 + 9, th = alto * 0.2, ay = ty + th + 9, px = (u / visao.s) * W, forma = e.arco;
  c.fillStyle = cor.pedra; c.fillRect(0, y0, W, alto);
  const fileira = (un, alfa) => {
    const pxu = (un / visao.s) * W; if (alfa <= 0 || pxu < 5) return;
    c.globalAlpha = alfa; const p = Math.min(16, pxu * 0.24);
    for (let [a, b] = arco(p0, un), n = 0; X(a) < xfim && n < 400; [a, b] = arco(b + un * 0.5, un), n++) {
      const xa = X(a) + p / 2, xb = X(b) - p / 2, sel = aceso && aceso[0] === a && aceso[1] === b;
      vao(c, forma, xa, xb, ay, y1, cor.sombra); c.save(); c.beginPath(); c.rect(xa + Math.min(6, pxu * 0.1), ay, xb - xa, y1 - ay); c.clip();
      vao(c, forma, xa, xb, ay, y1, sel ? e.destaque : cor.terra); c.restore();
    }
  };
  // Ao aproximar, cada arco se abre em dez (ou em doze meses).
  const grossa = UNIDADES[UNIDADES.indexOf(u) - 1], f = entre(0, (px - 22) / 3, 1);
  if (grossa && f < 1) { fileira(grossa, 1); c.globalAlpha = f; c.fillStyle = cor.pedra; c.fillRect(0, ay - 1, W, y1 - ay + 1); fileira(u, f); } else fileira(u, 1);
  c.globalAlpha = 1;
  const n = 2 ** Math.max(0, Math.round(Math.log2(px / 22)));
  for (let [a, b] = arco(p0, u), k = 0; X(a) < xfim && k < 400; [a, b] = arco(b + u * 0.5, u), k++) {
    const xa = X(a), q = (X(b) - xa) / n, m = Math.min(7, q * 0.34);
    for (let j = 0; j < n; j++) { const i = xa + j * q; if (i > xfim || i + q < 0) continue; vao(c, forma, i + m / 2, i + q - m / 2, ty, ty + th, cor.sombra); vao(c, forma, i + m / 2 + Math.min(3, q * 0.12), i + q - m / 2, ty + 1, ty + th, cor.terra); }
  }
  c.fillStyle = cor.sombra; c.fillRect(0, ay - 5, W, 3); c.fillRect(0, y0, W, 3);
  c.fillStyle = cor.terra; c.fillRect(0, y1, W, H - y1);
}

/* ---------- onde estou ---------- */
const lugares = () => { if (!daVista) return []; const r = [daVista]; for (let n = daVista; ;) { const f = n.filhos?.find((k) => k.filhos?.length && k.a <= visao.c && k.b >= visao.c && k.b - k.a > visao.s * 0.6); if (!f) return r; r.push(f); n = f; } };
function rotular() {
  const l = lugares().at(-1), a = Math.max(INI, P(0)), b = Math.min(FIM - 1e-3, P(W));
  const t = visao.s > 3 ? `${nomeAno(a)} a ${nomeAno(b)}` : `${nomeMes(a)}${nomeAno(a) === nomeAno(b) ? "" : ` de ${nomeAno(a)}`} a ${nomeMes(b)} de ${nomeAno(b)}`;
  const o = $("#onde"), id = l?.id ?? "tudo"; if (o.dataset.id !== id) { o.dataset.id = id; o.disabled = !l; o.firstElementChild.textContent = l?.titulo ?? "História"; vestir(document.documentElement, daVista ?? eras.at(-1)); }
  if (o.lastElementChild.textContent !== t) o.lastElementChild.textContent = t;
  const j = $("#janela").style, m = (p) => entre(0, (p - INI) / TOTAL, 1) * 100;
  j.left = m(P(0)) + "%"; j.width = m(P(W)) - m(P(0)) + "%";
  const cheia = visao.s >= inteira().s * 0.97, tudo = $("#tudo"), sobe = daVista && visao.s < (daVista.b - daVista.a) * 0.98;
  $("#menos").disabled = cheia; $("#mais").disabled = visao.s <= 0.21;
  $("#dica").hidden = !cheia; tudo.hidden = cheia; $("#mapa").style.visibility = cheia ? "hidden" : "visible";
  const tt = sobe ? "Ver a era toda" : "Ver todas as eras"; if (tudo.textContent !== tt) tudo.textContent = tt;
  // O nome fica dentro da faixa quando cabe; quando não cabe, ao lado dela.
  for (const e of eras) {
    const st = e.el.style, va = Math.max(0, X(e.a)), vb = Math.min(W, X(e.b)), v = vb - va, w = e.w, cabe = v >= w + 22;
    if (e.fh < 20 || vb <= va) { st.visibility = "hidden"; continue; }
    const esq = va - w - 9, x = cabe ? va + 9 : esq > 4 ? esq : vb + 9;
    e.el.className = cabe ? "" : "fora";
    st.visibility = x + w > W ? "hidden" : "visible"; st.transform = `translate(${x.toFixed(1)}px,${(e.fy + (e.fh - 20) / 2).toFixed(1)}px)`;
  }
}
// A era empresta suas cores aos botões e à ficha.
const vestir = (el, e) => { el.style.setProperty("--campo", e.claro); el.style.setProperty("--agua", e.destaque); };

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
  const no = nos.get(id)?.no; if (!no) return fechar(false); const era = no.era;
  aberta = id; eventos.forEach((e) => e.el.classList.toggle("aberto", e.id === id));
  const d = no.data, rot = [NATUREZAS[no.natureza], TIPOS[d.tipo]].filter(Boolean).join(" · "), f = $("#ficha"); vestir(f, era);
  f.innerHTML = `<header><div><h2 id="ficha-titulo" tabindex="-1">${esc(no.titulo)}</h2><time>${no === era ? "" : `<b>${esc(era.titulo)}</b> `}${esc(d.texto)}</time></div><button id="fechar" type="button" aria-label="Fechar e voltar à linha">×</button></header>
    <p class="resumo">${esc(no.resumo)}</p>${(no.texto ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}
    ${d.nota || rot ? `<p class="nota"><b>${esc(rot || "Sobre a data")}</b>${esc(d.nota ?? "")}</p>` : ""}
    ${no.filhos?.length ? `<button class="perto" type="button">Ver de perto na linha</button>` : ""}
    ${no.livros?.length ? `<h3>Livros</h3>${no.livros.map(livro).join("")}` : ""}
    <h3>Referências</h3><ol class="fontes">${no.referencias.map(referencia).join("")}</ol>`;
  f.hidden = true; void f.offsetWidth; f.hidden = false; f.scrollTop = 0;
  $("#fechar").onclick = () => fechar();
  const perto = f.querySelector(".perto"); if (perto) perto.onclick = () => { fechar(); foco = era; mostrar(no.a, no.b); };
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
  if (!x) { foco = no.era; voar({ s: nivel, c: no.a + nivel * 0.12 }); }
}

/* ---------- toque, arrasto, pinça e roda ---------- */
function gestos() {
  const palco = $("#palco"), dedos = new Map(); let moveu = 0, ult = 0, vel = 0, pinca = null, alvo = null, mapa = false;
  const local = (e) => ({ x: e.clientX, y: e.clientY });
  const irMapa = (e) => { const r = $("#mapa").getBoundingClientRect(); voo = null; foco = null; visao = prender({ s: visao.s, c: INI + entre(0, (e.clientX - r.left) / r.width, 1) * TOTAL }); pedir(); };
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
    const g = geometria(), linha = e.clientY >= g.ceu && e.clientY < g.y0 && eras.filter((k) => k.fh > 18).find((k) => e.clientY >= k.fy && e.clientY < k.fy + k.fh);
    if (linha) { entrar(linha); return; }
    if ((b - a) * 1.2 < visao.s * 0.75 && b > INI && a < FIM) mostrar(Math.max(a, INI), Math.min(b, FIM)); else voar({ s: visao.s * 0.4, c: P(e.clientX) });
  };
  addEventListener("pointerup", soltar); addEventListener("pointercancel", soltar);
  // Teclado e leitor de tela chegam aqui sem ponteiro.
  $("#nomes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && e.detail === 0) pedirFicha(b.dataset.id); });
  $("#eras").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && e.detail === 0) entrar(nos.get(b.dataset.id).no); });
  palco.addEventListener("wheel", (e) => {
    if (e.target.closest("#achados")) return; e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { voo = null; visao = prender({ s: visao.s, c: visao.c + (e.deltaX / W) * visao.s }); pedir(); }
    else zoomEm(Math.exp(entre(-120, e.deltaY * (e.deltaMode ? 30 : 1), 120) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX);
  }, { passive: false });
  palco.addEventListener("gesturestart", (e) => e.preventDefault());
  $("#mais").onclick = () => passo(0.4); $("#menos").onclick = () => passo(2.5); $("#tudo").onclick = () => { if (daVista && visao.s < (daVista.b - daVista.a) * 0.98) { const e = daVista; foco = e; mostrar(e.a, e.b); } else { foco = null; voar(inteira()); } };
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
    else if (e.key === "+" || e.key === "=" || e.key === "ArrowUp") passo(0.5); else if (e.key === "-" || e.key === "ArrowDown") passo(2); else if (e.key === "Home" || e.key === "0") { foco = null; voar(inteira()); } else return;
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
    if (t < 9) achou.push({ t, no, sub: t === 2 ? `Livro: ${l.titulo}` : no === no.era ? no.data.texto : `${no.era.titulo}, ${no.data.texto}` });
  }
  achou.sort((a, b) => a.t - b.t || (a.no.peso ?? 0) - (b.no.peso ?? 0));
  cx.innerHTML = achou.slice(0, 14).map((a) => `<button type="button" data-id="${esc(a.no.id)}">${esc(a.no.titulo)}<small>${esc(a.sub)}</small></button>`).join("") || "<p>Nada com essas palavras ainda.</p>";
}

/* ---------- começo ---------- */
function medir() {
  const t = $("#tela"), dpr = Math.min(2.5, devicePixelRatio || 1); W = $("#palco").clientWidth; H = $("#palco").clientHeight; if (!W) return;
  t.width = Math.round(W * dpr); t.height = Math.round(H * dpr); cabeca = $("#topo").offsetHeight + 12;
  [...eventos, ...eras].forEach((e) => (e.w = e.el.offsetWidth)); if (eras.length) visao = prender(visao); pedir();
}
function cores() {
  const p = document.createElement("i"); document.body.append(p);
  const ver = (claro, escuro) => { p.style.color = `light-dark(${claro},${escuro})`; return getComputedStyle(p).color; };
  const mix = (a, q, b) => `color-mix(in srgb,${a} ${q}%,${b})`;
  for (const e of eras) {
    const k = e.base, n = mix(k, 60, "#000");
    e.cor = { campo: ver(k, n), campo2: ver(mix(k, 93, "#fff"), mix(k, 68, "#000")), terra: ver(mix(k, 72, "#000"), mix(k, 41, "#000")), pedra: ver(mix(k, 17, "#fff"), mix(k, 34, "#e2dcd8")), sombra: ver(mix(k, 52, "#fff"), mix(k, 60, "#b9b0ab")), noite: ver(mix(k, 26, "#000"), mix(k, 26, "#000")) };
    e.claro = `light-dark(${k},${n})`;
  }
  p.remove(); if (daVista !== null || eras.length) vestir(document.documentElement, daVista ?? eras.at(-1)); pedir();
}
function registrar(no, pai, era) {
  no.a = pos(no.data.inicio); no.b = no.data.fim ? pos(no.data.fim) + largura(no.data.fim) : no.a + largura(no.data.inicio); no.dura = !!no.data.fim; no.era = era;
  nos.set(no.id, { no, pai }); if (no.peso) eventos.push(no); no.filhos?.forEach((f) => registrar(f, no, era));
}
// 0, 1/2, 1/4, 3/4, 1/8... espalha uma lista ordenada.
const espalhar = (i) => { let r = 0; for (let f = 0.5; i; i >>= 1, f /= 2) if (i & 1) r += f; return r; };
const ler = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
async function comecar() {
  const indice = await ler("dados/indice.json"), prontas = indice.eras.filter((e) => e.estado === "pronto");
  anterior = indice.eras[indice.eras.indexOf(prontas[0]) - 1]?.titulo;
  const [b, ...arvores] = await Promise.all([ler("dados/bibliografia.json"), ...prontas.map((e) => ler(e.arquivo))]); bib = b;
  arvores.forEach((e, i) => { const p = prontas[i]; registrar(e, null, e); Object.assign(e, { base: p.cor, destaque: p.destaque, arco: p.arco, fh: -1, fy: 0, fa: pos({ ano: p.frente[0] }), fb: pos({ ano: p.frente[1] }) }); });
  INI = Math.min(...arvores.map((e) => e.a)); FIM = Math.max(...arvores.map((e) => e.b)); TOTAL = FIM - INI;
  arvores[0].fa = INI; arvores.at(-1).fb = FIM; eras = arvores;
  eventos.sort((a, b) => a.a - b.a || a.peso - b.peso);
  for (const p of [1, 2, 3, 4, 5]) eventos.filter((e) => e.peso === p).forEach((e, i) => (e.ordem = espalhar(i)));
  $("#eras").innerHTML = eras.map((e) => `<button type="button" data-id="${esc(e.id)}">${esc(e.titulo)}</button>`).join(""); eras.forEach((e, k) => { e.el = $("#eras").children[k]; });
  $("#nomes").innerHTML = eventos.map((e) => `<button type="button" data-id="${esc(e.id)}" class="p${+e.peso}" style="--dela:${esc(e.era.destaque)}">${esc(e.curto ?? e.titulo)}</button>`).join("");
  eventos.forEach((e, k) => { e.el = $("#nomes").children[k]; e.op = 0; e.y = e.ty = 0; });
  $("#mapa").insertAdjacentHTML("beforeend", eras.map((e, i) => `<u style="left:${((e.a - INI) / TOTAL) * 100}%;width:${((e.b - e.a) / TOTAL) * 100}%;top:${3 + (i % 3) * 6}px;background:${esc(e.destaque)}"></u>`).join(""));
  visao = { s: TOTAL, c: (INI + FIM) / 2 }; cores(); medir(); visao = inteira(); geometria(); rotular(); medir(); gestos();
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
