# Test TAI

**👉 Abrir la web: https://yosoydani.github.io/oposiciones-tai-/**

Web estática para preparar la oposición TAI (Técnico Auxiliar de Informática del Estado). Sirve para hacer tests por tema o exámenes oficiales, corregidos como en el examen (acierto +1, fallo −1/3, blanco 0), con la explicación de cada respuesta y el nivel por tema.

No necesita servidor ni base de datos. Es HTML, JavaScript y archivos JSON, y se publica en GitHub Pages con cada push a `main`.

## Estructura

```
index.html                 La aplicación entera
data/temario.json          Los 34 temas del programa de 2026 (BOE-A-2026-24839), sus bloques y el enlace a cada tema escrito
data/bancos/*.json         Un archivo por test: el de cada tema o cada examen oficial
data/manifest.json         Lista de bancos. Lo genera el script; no se edita a mano
scripts/build-manifest.mjs Valida los bancos y genera el manifiesto
.github/workflows/deploy.yml  Valida y publica en GitHub Pages
```

## Añadir contenido

**Un tema escrito:** en `data/temario.json`, pon el enlace del tema en su campo `doc`.

**Un test:** crea `data/bancos/<id>.json` y haz push. El nombre del archivo es el id del banco. Usa `t11-propio.json` para el test propio del tema 11, o `oficial-2024-libre.json` para un examen oficial. No cambies el id de un banco ya publicado: el historial guarda las respuestas por `banco:pregunta`.

```json
{
  "titulo": "Tema 11 · test de autoevaluación",
  "fuente": "propio",
  "tema": 11,
  "convocatoria": null,
  "minutos": 15,
  "preguntas": [
    {
      "id": "01",
      "tema": 11,
      "enunciado": "Texto de la pregunta",
      "opciones": ["a", "b", "c", "d"],
      "correcta": 1,
      "explicacion": "Por qué es la b y por qué no las demás. Admite **negrita**."
    }
  ]
}
```

- `fuente`: `"propio"` o `"oficial"`. Los oficiales aparecen como examen completo en «Hacer test».
- `correcta`: índice desde 0 (0 = a, 1 = b…).
- `tema` en cada pregunta: obligatorio en los exámenes oficiales, que mezclan temas. Así cuentan en el nivel de cada tema.
- `minutos`: tiempo del examen completo. Si falta, se dan 45 segundos por pregunta.
- `"anulada": true`: la pregunta se oculta (preguntas anuladas por el tribunal). Así no hace falta borrarla.
- `convocatoria`: texto libre, por ejemplo `"2024 · libre"`.

Antes de hacer push puedes validar con `node scripts/build-manifest.mjs`. El workflow ejecuta lo mismo y no publica si hay errores.

## Exámenes oficiales

`data/bancos/oficial-*.json` salen de los cuestionarios y plantillas definitivas del INAP (2019-2025, turno libre y promoción interna), vía `temario/tests-tai.json` del proyecto. Cada examen se divide en tres bancos: cuestionario (con sus 5 reservas al final), supuesto I y supuesto II.

- `scripts/convert.py` regenera los bancos oficiales desde ese JSON.
- `scripts/temas.py` asigna a cada pregunta su tema (`"tema_auto": true`): por palabras clave y aprovechando que el cuestionario sigue el orden del temario. Acierta en la gran mayoría, pero es automático: si ves una mal asignada, corrige su `tema` y borra `tema_auto`.
- Las preguntas oficiales aún no tienen `explicacion`: la web muestra la respuesta de la plantilla definitiva.

## Temario en audio (podcast)

`data/podcast/tNN.txt` es el guion hablado de cada tema: un diálogo entre LUCÍA (voz femenina) y JAVIER (voz masculina), con `@seccion` para los capítulos. Siglas y cifras se escriben como se pronuncian («ce pe u», «dos elevado a diez»). `build-manifest.mjs` valida los guiones y genera `data/podcast/index.json`.

El audio no se genera en el servidor: `podcast.js` usa Piper en el navegador (bibliotecas en `vendor/`, ver `vendor/LICENCIAS.md`), codifica a MP3 y lo guarda en IndexedDB. La primera vez descarga la voz (~77 MB).

## Probar en local

```
node scripts/build-manifest.mjs
python3 -m http.server 8000
```

y abre http://localhost:8000. Abrir `index.html` con doble clic no funciona, porque el navegador bloquea la lectura de los JSON.

## Progreso

Los resultados se guardan en el `localStorage` de cada navegador. Para pasarlos de un dispositivo a otro, usa Historial → Exportar progreso, y luego Importar progreso en el otro.
