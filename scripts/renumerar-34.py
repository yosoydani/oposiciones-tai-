"""Paso único (2026-12-08): del programa de 33 temas (BOE-A-2025-26262) al de 34 (BOE-A-2026-24839).

El bloque II gana un tema (II.6, IA e inteligencia de negocio), que en numeración continua es el 15.
Los temas 15-33 pasan a 16-34. Este script:
  - renumera data/temario.json e inserta el tema 15;
  - renombra data/bancos/tNN-propio.json y data/temas/tNN.html (y su index.json);
  - cambia el campo «tema» de todas las preguntas (propias y oficiales);
  - lleva al tema 15 las preguntas oficiales de IA / inteligencia de negocio / OLAP.
No se vuelve a ejecutar: comprueba que temario.json aún tiene 33 temas.
"""
import json
import re
import unicodedata
from pathlib import Path

R = Path(__file__).resolve().parent.parent
D = R / "data"
nuevo = lambda n: n + 1 if n is not None and n >= 15 else n


def cargar(p):
    return json.loads(p.read_text(encoding="utf-8"))


def guardar(p, d, indent=2):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=indent) + "\n", encoding="utf-8")


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


tem = cargar(D / "temario.json")
assert len(tem["temas"]) == 33, "temario.json ya está renumerado"

# 1. Temario
TITULOS = {
    7: "Protección de datos personales, derechos digitales y Reglamento europeo de inteligencia artificial",
    8: "Acceso electrónico a servicios públicos, gestión electrónica del procedimiento, ENS, ENI y guías CCN-STIC 800",
    11: "Periféricos: conectividad, impresión, almacenamiento, visualización, digitalización y videoconferencia",
    15: "Fundamentos de inteligencia artificial, uso responsable, inteligencia de negocio, cuadros de mando, OLTP y OLAP",
    24: "Repositorios, documentación, metodologías clásicas y ágiles, integración continua, pruebas y control de versiones",
    28: "Servidores de correo, contenedores, microservicios y computación en la nube (IaaS, PaaS, SaaS)",
}
temas = []
for t in tem["temas"]:
    t = dict(t, n=nuevo(t["n"]))
    temas.append(t)
temas.append({"n": 15, "bloque": "II", "titulo": "", "doc": None})
temas.sort(key=lambda t: t["n"])
for t in temas:
    if t["n"] in TITULOS:
        t["titulo"] = TITULOS[t["n"]]
tem["temas"] = temas
tem["programa"] = "Anexo V de la Resolución de 24 de noviembre de 2026 (BOE-A-2026-24839), 34 temas"
tem["actualizado"] = "2026-12-08"
guardar(D / "temario.json", tem)

# 2. Bancos propios: renombrar de arriba abajo para no pisar archivos
for n in range(33, 14, -1):
    src = D / "bancos" / f"t{n:02d}-propio.json"
    if not src.exists():
        continue
    b = cargar(src)
    b["tema"] = n + 1
    b["titulo"] = f"Tema {n + 1:02d} · test"
    for q in b["preguntas"]:
        q["tema"] = nuevo(q.get("tema"))
    guardar(D / "bancos" / f"t{n + 1:02d}-propio.json", b, indent=1)
    src.unlink()

# 3. Bancos oficiales
IA = re.compile(r"inteligencia artificial|machine learning|aprendizaje automatico|aprendizaje profundo|deep learning|red(es)? neuronal|"
                r"inteligencia de negocio|business intelligence|\bbi\b|cuadro(s)? de mando|dashboard|olap|oltp|data warehouse|datawarehouse|"
                r"almacen de datos|data mart|kimball|inmon|mineria de datos|data mining|\betl\b|modelo dimensional|tabla de hechos|cubo")
movidas = []
for f in sorted((D / "bancos").glob("oficial-*.json")):
    b = cargar(f)
    for q in b["preguntas"]:
        q["tema"] = nuevo(q.get("tema"))
        texto = norm(q["enunciado"] + " " + " ".join(q["opciones"]))
        if q.get("tema") in (12, 13, 14, None) and IA.search(texto):
            movidas.append(f"{f.stem}:{q['id']} ({q.get('tema')} → 15)")
            q["tema"] = 15
    guardar(f, b, indent=1)

# 4. Temas importados
idx_p = D / "temas" / "index.json"
idx = cargar(idx_p)
for n in range(33, 14, -1):
    src = D / "temas" / f"t{n:02d}.html"
    if src.exists():
        src.rename(D / "temas" / f"t{n + 1:02d}.html")
idx = {str(nuevo(int(k))): v for k, v in idx.items()}
guardar(idx_p, dict(sorted(idx.items(), key=lambda kv: int(kv[0]))), indent=1)

print(f"Temario: {len(temas)} temas. Preguntas oficiales llevadas al tema 15: {len(movidas)}")
for m in movidas:
    print("  ", m)
