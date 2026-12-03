// Test TAI · podcast de los temas.
// Genera el audio en el propio dispositivo con Piper (voz es_ES-sharvard-medium, dos hablantes),
// lo codifica a MP3 y lo guarda en IndexedDB para escucharlo con la pantalla apagada.
// La voz (~77 MB) se descarga una sola vez desde huggingface.co y queda en el almacenamiento del navegador.

const VOZ = "es_ES-sharvard-medium";
const HABLANTES = { "LUCÍA": 1, "LUCIA": 1, "JAVIER": 0 }; // sharvard: F = 1, M = 0
const KBPS = 48;
const PAUSA_TURNO = 0.35, PAUSA_SECCION = 0.9; // segundos de silencio
const WASM = {
  onnxWasm: new URL("vendor/ort/", location.href).href,
  piperWasm: new URL("vendor/piper/piper_phonemize.wasm", location.href).href,
  piperData: new URL("vendor/piper/piper_phonemize.data", location.href).href,
};

// ---------- Guion ----------
export function parseGuion(texto) {
  const titulo = (texto.match(/^#\s*(.+)$/m) || [, ""])[1].trim();
  const segs = [];
  let seccion = null;
  for (const raw of texto.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || l.startsWith("#")) continue;
    if (l.startsWith("@seccion")) { seccion = l.replace(/^@seccion\s*/, "").trim(); continue; }
    const m = /^([A-ZÁÉÍÓÚÑ]+):\s*(.+)$/.exec(l);
    if (!m) continue;
    segs.push({ quien: m[1], hablante: HABLANTES[m[1]] ?? 0, texto: m[2], seccion: seccion });
    seccion = null; // la marca de sección va solo en el primer segmento
  }
  const palabras = segs.reduce((n, s) => n + s.texto.split(/\s+/).length, 0);
  return { titulo, segs, palabras, minutos: Math.round(palabras / 150) };
}

export function huella(texto) { // hash corto para saber si el guion cambió
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

// ---------- Almacén (IndexedDB) ----------
function db() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open("test-tai-podcast", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("audios");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
export async function leerAudio(clave) {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction("audios").objectStore("audios").get(clave); t.onsuccess = () => ok(t.result || null); t.onerror = () => ko(t.error); });
}
export async function guardarAudio(clave, valor) {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction("audios", "readwrite"); t.objectStore("audios").put(valor, clave); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); });
}
export async function borrarAudio(clave) {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction("audios", "readwrite"); t.objectStore("audios").delete(clave); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); });
}

// ---------- Motor de voz ----------
let sesion = null;
async function motor(onProgreso) {
  if (window.__ttsMock) return window.__ttsMock; // solo para pruebas locales
  if (sesion) return sesion;
  const { TtsSession } = await import("./vendor/piper/piper-tts-web.js");
  sesion = await TtsSession.create({
    voiceId: VOZ,
    wasmPaths: WASM,
    progress: (p) => { if (p.url && p.url.endsWith(".onnx") && p.total) onProgreso({ fase: "voz", hecho: p.loaded, total: p.total }); },
  });
  return sesion;
}

async function wavAPcm(blob) {
  const buf = await blob.arrayBuffer();
  const v = new DataView(buf);
  const sr = v.getUint32(24, true);
  // Busca el bloque «data» (normalmente en el byte 36).
  let off = 12;
  while (off < v.byteLength - 8) {
    const id = String.fromCharCode(v.getUint8(off), v.getUint8(off + 1), v.getUint8(off + 2), v.getUint8(off + 3));
    const size = v.getUint32(off + 4, true);
    if (id === "data") return { sr, pcm: new Int16Array(buf, off + 8, Math.floor(size / 2)) };
    off += 8 + size;
  }
  return { sr, pcm: new Int16Array(buf, 44) };
}

// Genera el MP3 de un guion. onProgreso({fase:"voz"|"habla", hecho, total}).
export async function generar(guion, onProgreso, cancelado) {
  const { Mp3Encoder } = await import("./vendor/lamejs.js");
  const s = await motor(onProgreso);
  let enc = null, sr = 22050, tiempo = 0;
  const trozos = [], capitulos = [];
  const meter = (pcm) => {
    for (let i = 0; i < pcm.length; i += 1152) {
      const b = enc.encodeBuffer(pcm.subarray(i, i + 1152));
      if (b.length) trozos.push(new Uint8Array(b));
    }
    tiempo += pcm.length / sr;
  };
  const silencio = (seg) => meter(new Int16Array(Math.round(sr * seg)));
  const t0 = performance.now();
  for (let i = 0; i < guion.segs.length; i++) {
    if (cancelado && cancelado()) throw new Error("cancelado");
    const g = guion.segs[i];
    s.speakerId = g.hablante;
    const { sr: r, pcm } = await wavAPcm(await s.predict(g.texto));
    if (!enc) { sr = r; enc = new Mp3Encoder(1, sr, KBPS); }
    if (g.seccion) { if (i > 0) silencio(PAUSA_SECCION); capitulos.push({ titulo: g.seccion, t: tiempo }); }
    meter(pcm);
    silencio(PAUSA_TURNO);
    const seg = (performance.now() - t0) / 1000;
    onProgreso({ fase: "habla", hecho: i + 1, total: guion.segs.length, restante: seg / (i + 1) * (guion.segs.length - i - 1) });
  }
  trozos.push(new Uint8Array(enc.flush()));
  return { mp3: new Blob(trozos, { type: "audio/mpeg" }), capitulos, duracion: tiempo };
}
