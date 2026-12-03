// Genera data/manifest.json con todos los bancos de data/bancos/ y valida su formato.
// Uso: node scripts/build-manifest.mjs   (falla con código 1 si algún banco tiene errores)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = "data/bancos";
const errores = [];
const temario = JSON.parse(readFileSync("data/temario.json", "utf8"));
const temas = new Set(temario.temas.map((t) => t.n));
const bancos = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();

for (const f of bancos) {
  let b;
  try { b = JSON.parse(readFileSync(join(dir, f), "utf8")); }
  catch (e) { errores.push(`${f}: JSON no válido (${e.message})`); continue; }
  if (!b.titulo) errores.push(`${f}: falta "titulo"`);
  if (!["propio", "oficial"].includes(b.fuente)) errores.push(`${f}: "fuente" debe ser "propio" u "oficial"`);
  if (!Array.isArray(b.preguntas) || !b.preguntas.length) { errores.push(`${f}: no tiene preguntas`); continue; }
  const ids = new Set();
  b.preguntas.forEach((q, i) => {
    const at = `${f} pregunta ${q.id ?? i + 1}`;
    if (q.id == null) errores.push(`${at}: falta "id"`);
    else if (ids.has(String(q.id))) errores.push(`${at}: "id" repetido`);
    ids.add(String(q.id));
    const tema = q.tema ?? b.tema;
    const oficial = b.fuente === "oficial";
    // En los exámenes oficiales el tema puede faltar todavía (null).
    if (!(oficial && tema == null) && !temas.has(tema)) errores.push(`${at}: tema ${tema} no existe en temario.json`);
    if (!q.enunciado) errores.push(`${at}: falta "enunciado"`);
    if (!Array.isArray(q.opciones) || q.opciones.length < 2) errores.push(`${at}: "opciones" necesita al menos 2`);
    else if (q.anulada && q.correcta == null) { /* anulada sin respuesta */ }
    else if (!Number.isInteger(q.correcta) || q.correcta < 0 || q.correcta >= q.opciones.length) errores.push(`${at}: "correcta" debe ser un índice de 0 a ${q.opciones.length - 1}`);
    if (!q.explicacion && !q.anulada && !oficial) errores.push(`${at}: falta "explicacion"`);
  });
}

// Guiones de audio: data/podcast/tNN.txt -> data/podcast/index.json
const podcast = {};
try {
  for (const f of readdirSync("data/podcast").filter((x) => /^t\d{2}\.txt$/.test(x)).sort()) {
    const txt = readFileSync(join("data/podcast", f), "utf8");
    const n = Number(f.slice(1, 3));
    const titulo = (txt.match(/^#\s*(.+)$/m) || [, ""])[1].trim();
    const lineas = txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[A-ZÁÉÍÓÚÑ]+:\s/.test(l));
    const malas = lineas.filter((l) => !/^(LUCÍA|JAVIER):\s/.test(l));
    if (!titulo) errores.push(`${f}: falta el título en la primera línea («# Tema NN. …»)`);
    if (!lineas.length) errores.push(`${f}: no tiene intervenciones («LUCÍA: …» / «JAVIER: …»)`);
    malas.forEach((l) => errores.push(`${f}: hablante desconocido en «${l.slice(0, 40)}»`));
    if (!temas.has(n)) errores.push(`${f}: el tema ${n} no existe en temario.json`);
    const palabras = lineas.reduce((t, l) => t + l.split(/\s+/).length - 1, 0);
    podcast[n] = { titulo, palabras, minutos: Math.round(palabras / 150) };
  }
} catch (e) { if (e.code !== "ENOENT") throw e; }

if (errores.length) { console.error(errores.join("\n")); process.exit(1); }
writeFileSync("data/podcast/index.json", JSON.stringify(podcast, null, 1) + "\n");
writeFileSync("data/manifest.json", JSON.stringify({ temario: "temario.json", bancos }, null, 2) + "\n");
console.log(`manifest.json: ${bancos.length} bancos`);
