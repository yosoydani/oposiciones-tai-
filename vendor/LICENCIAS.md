# Bibliotecas incluidas

Se sirven sin cambios salvo donde se indica, para que la web no dependa de CDNs.

| Carpeta / archivo | Paquete | Versión | Licencia |
| --- | --- | --- | --- |
| `vendor/piper/piper-tts-web.js` y módulos | @mintplex-labs/piper-tts-web | 1.0.5 | MIT. Parche: `speakerId` configurable (línea marcada «parche Test TAI») |
| `vendor/piper/piper_phonemize.*` | @diffusionstudio/piper-wasm | 1.0.0 | MIT (incluye espeak-ng, GPL-3.0, como datos del fonemizador) |
| `vendor/ort/` | onnxruntime-web | 1.18.0 | MIT |
| `vendor/lamejs.js` | @breezystack/lamejs | 1.2.7 | LGPL-3.0 (sin modificar, archivo independiente) |

La voz `es_ES-sharvard-medium` (Piper, dos hablantes) se descarga en el navegador desde huggingface.co/diffusionstudio/piper-voices la primera vez y se guarda en el almacenamiento del propio navegador.
