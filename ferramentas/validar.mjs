// Confere os arquivos de dados. Uso: node ferramentas/validar.mjs
import { readFileSync } from "node:fs";
const ler = (f) => JSON.parse(readFileSync(new URL("../" + f, import.meta.url)));
const erros = [];
const TIPOS = ["documentada", "aproximada", "tradicional", "disputada"];
const NATUREZAS = ["historia", "relato-religioso", "explicacao-cientifica"];
const indice = ler("dados/indice.json"), bib = ler("dados/bibliografia.json");
const vistos = new Map(), usados = new Set();
let nos = 0, fundo = 0, frenteAte;
const pos = (d) => (d.ano < 0 ? d.ano + 1 : d.ano) + ((d.mes ?? 1) - 1) / 12 + ((d.dia ?? 1) - 1) / 372;

function conferir(no, pai, nivel, arquivo) {
  const onde = `${arquivo} > ${no.id}`;
  nos++; fundo = Math.max(fundo, nivel);
  if (!/^[a-z0-9-]+$/.test(no.id ?? "")) erros.push(`${onde}: id deve ter só letras minúsculas, números e hífen`);
  if (vistos.has(no.id)) erros.push(`${onde}: id repetido`);
  vistos.set(no.id, 1);
  for (const c of ["titulo", "resumo"]) if (!no[c]) erros.push(`${onde}: falta ${c}`);
  if (!no.data?.inicio?.ano) erros.push(`${onde}: falta data.inicio.ano (não existe ano 0)`);
  else {
    if (!TIPOS.includes(no.data.tipo)) erros.push(`${onde}: data.tipo inválido`);
    if (["tradicional", "disputada"].includes(no.data.tipo) && !no.data.nota && !pai?.data.nota) erros.push(`${onde}: data ${no.data.tipo} precisa de nota`);
    const a = pos(no.data.inicio), b = no.data.fim ? pos(no.data.fim) : a;
    if (b < a) erros.push(`${onde}: termina antes de começar`);
    if (pai) {
      const pa = Math.floor(pos(pai.data.inicio)), pb = Math.ceil(pos(pai.data.fim ?? pai.data.inicio)) + 1;
      if (a < pa || b > pb) erros.push(`${onde}: fora do período de ${pai.id}`);
    }
  }
  if (no.peso !== undefined && ![1, 2, 3, 4, 5].includes(no.peso)) erros.push(`${onde}: peso vai de 1 a 5, ou fica de fora para um período`);
  if (no.marco !== undefined && !(no.peso && Number.isInteger(no.marco) && no.marco > 0)) erros.push(`${onde}: marco é um número a partir de 1, só em evento com peso`);
  if (no.peso && (no.curto ?? no.titulo).length > 24) erros.push(`${onde}: nome longo demais para a bandeira, use curto`);
  (no.filhos ?? []).forEach((f, i, l) => { if (i && f.data?.inicio && pos(f.data.inicio) < pos(l[i - 1].data.inicio)) erros.push(`${arquivo} > ${f.id}: fora da ordem de data`); });
  if (!no.referencias?.length) erros.push(`${onde}: sem referência`);
  for (const l of no.livros ?? []) { const id = l.id ?? l; usados.add(id); if (!bib.livros[id]) erros.push(`${onde}: livro ${id} não existe`); }
  for (const r of no.referencias ?? []) { const id = r.id ?? r; usados.add(id); if (!bib.referencias[id]) erros.push(`${onde}: referência ${id} não existe`); }
  for (const f of no.filhos ?? []) conferir(f, no, nivel + 1, arquivo);
}
for (const t of [...indice.eras, ...indice.inicios]) {
  if (t.estado !== "pronto") continue;
  const era = ler(t.arquivo);
  if (!NATUREZAS.includes(era.natureza)) erros.push(`${t.arquivo}: natureza inválida`);
  if (indice.eras.includes(t)) {
    for (const c of ["cor", "destaque"]) if (!/^#[0-9a-f]{6}$/.test(t[c] ?? "")) erros.push(`índice > ${t.id}: ${c} deve ser uma cor como #0f5788`);
    if (!["degrau", "lintel", "redondo", "ogiva", "abatido", "parabola"].includes(t.arco)) erros.push(`índice > ${t.id}: arco inválido`);
    if (t.frente?.length !== 2 || t.frente[0] < era.data.inicio.ano || t.frente[1] > era.data.fim.ano || t.frente[0] !== (frenteAte ?? t.frente[0])) erros.push(`índice > ${t.id}: frente deve caber na era e começar onde a anterior termina`);
    frenteAte = t.frente?.[1];
  }
  if (era.id !== t.id) erros.push(`${t.arquivo}: id diferente do índice`);
  conferir(era, null, 1, t.arquivo);
}
for (const t of indice.inicios) if (!["relato-religioso", "explicacao-cientifica"].includes(t.natureza)) erros.push(`início ${t.id}: diga se é relato-religioso ou explicacao-cientifica`);
for (const [id, l] of Object.entries(bib.livros)) {
  for (const c of ["titulo", "autor", "edicao", "isbn", "idioma", "porque", "conferido"]) if (!l[c]) erros.push(`livro ${id}: falta ${c}`);
  const s = l.isbn, d = [...s].map((c) => (c === "X" ? 10 : +c));
  const ok = s.length === 13 ? d.reduce((t, x, i) => t + x * (i % 2 ? 3 : 1), 0) % 10 === 0 : d.reduce((t, x, i) => t + x * (10 - i), 0) % 11 === 0;
  if (!ok) erros.push(`livro ${id}: ISBN ${s} não fecha a conta do dígito verificador`);
}
for (const id of [...Object.keys(bib.livros), ...Object.keys(bib.referencias)]) if (!usados.has(id)) erros.push(`bibliografia: ${id} não é usado`);
console.log(`${indice.eras.filter((e) => e.estado === "pronto").length} eras, ${nos} páginas, ${fundo} níveis, ${Object.keys(bib.livros).length} livros, ${Object.keys(bib.referencias).length} referências`);
if (erros.length) { console.error(erros.join("\n")); process.exit(1); }
console.log("Tudo certo.");
