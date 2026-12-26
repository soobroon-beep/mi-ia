# Mi IA · reglas para Claude

Lee este archivo antes de tocar nada. Si lo que él pide choca con una regla, dilo en una línea y espera su confirmación; si confirma, actualiza la regla aquí.

Su IA personal (PWA, JS puro). Usa la memoria de Neural Brain.

## Cómo trabajar (ahorro de límite)
- Responde siempre en español, corto y claro. No repitas estas reglas ni expliques cada paso.
- Lee solo lo que toca el cambio: usa el mapa de abajo y busca con grep antes de abrir archivos. Los archivos grandes se leen por tramos, nunca completos.
- No abras `vendor/`, imágenes, modelos, `node_modules/` ni JSON de datos.
- Haz solo lo que se pidió. No muevas, rediseñes ni «mejores» otra cosa; si ves una falla aparte, avísala en una línea.
- Arregla la causa, prueba lo que cambiaste y di con franqueza lo que no pudiste probar. No digas que algo funciona sin comprobarlo.
- Un cambio que se ve se revisa en celular y en PC.

## Reglas para todos los proyectos
- Nunca se pierden datos del usuario: nada de borrar, renombrar o migrar claves, colecciones o historial sin respaldo y sin que él lo apruebe.
- Este repositorio es PÚBLICO: ni llaves, ni correos, ni datos de personas en el código, en los registros o en los commits.
- La IA por defecto es gratis, sin cuentas ni ventanas; la IA propia del usuario solo se usa si él la configura, y si falla se regresa a la gratis.
- No inventar datos, resultados ni cifras. Lo simulado se marca como simulado.
- Rediseñar = identidad visual nueva y completa, sin tocar funciones. Si no pide rediseño, se respeta el aspecto actual.

## Reglas del proyecto
- Los cambios van directo a `main`. Al cambiar archivos, sube `CACHE` en `sw.js` y el `?v=` en `index.html`.
- Aspecto actual: app profesional de chat con IA. Mantenerlo.
- No tiene base propia: lee y escribe `users/{uid}/brains/_core` del proyecto de Neural Brain. No duplicar datos ni lógica.
- La lógica y los prompts viven en `neural-brain-claude` (`ai-core-lib.js`, `brain-learn.js`, `graphs.js`): se cambian allá.
- Las acciones (vigilar, recordar, enseñar, mejorar un bot) solo se hacen cuando él las confirma.

- Su agente se llama Zelda y es el mismo personaje 3D de Nova Hub, Neural Brain y Nova Agents. No cambiar personaje ni nombre.

## Mapa
- `zelda/` (personaje 3D, igual en las cuatro apps: si se cambia aquí, copiarlo a las demás)
- `shell.js` (cuenta, datos, navegación) · `app.js` (chat, vigilancias, bots, memoria) · `mis-llaves.js` (API Keys propias: Claude, ChatGPT, Gemini…; se guardan en `_core/llaves` y su consumo por mes en `_core/consumo`, nunca en `_core` ni en la descarga de memoria) · `base.css`, `app.css` · `voz-limpia.js` (dictado) · `widget-link.js` (conecta el widget «Zelda»; su servidor es `worker/widget-ia.mjs` de Nova-HUB)
- Color del chat: `MiTono` en `index.html` (lista de colores), estilos `html[data-tono]` al final de `app.css` (todo sale de `--cc`), se elige en Conexiones o en el menú de la cuenta y se guarda en `_core.chatColor`; «Original» no cambia nada
- `icons/` (icono = Zelda; originales en `icons/src/`, se regeneran con `scripts/generate_icons.py`): en PC va sin fondo, en celular con fondo
