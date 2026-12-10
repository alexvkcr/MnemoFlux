# Revisión editorial del catálogo — fase 5

Decisiones aprobadas individualmente por el propietario durante la revisión semántica. Base del catálogo anterior: `1d8156f8b7616fcbb32f250498ac30a22032b707`.

## Resultado de la migración

- 55 fichas: 54 españolas y 1 alemana.
- 37 fichas de una acepción, 18 de varias, 82 acepciones en total.
- Se preservan todos los IDs de ficha, variantes, puentes, asociaciones, categorías, idiomas y 55 referencias a imágenes existentes. Ningún binario se modifica.
- Las fichas de una acepción conservan exactamente su definición original. La primera acepción mantiene el ID provisional y su revisión aumenta si el texto cambia. Los demás IDs se asignan con el mismo editor que las issues.
- La revisión contrastó el DLE y otros diccionarios; las dificultades de consulta directa del DLE (por ejemplo, Colipoterra, Hálito, Heptadáctil y Herboso) se señalaron en la revisión. Para Schamhaar se contrastó Duden. No se incorporan acepciones descartadas ni se pretende un inventario exhaustivo del diccionario.

## Fichas de varias acepciones

| Ficha | Acepciones aprobadas | IDs de acepciones realmente nuevas |
|---|---:|---|
| es-abaleo | 3 | — |
| es-abigarrar | 2 | — |
| es-acre | 2 | — |
| es-adminiculo | 2 | — |
| es-adocenar | 2 | — |
| es-adusto | 3 | — |
| es-fungible | 2 | — |
| es-galocho | 2 | — |
| es-gregario | 3 | `es-gregario-3` |
| es-halito | 3 | `es-halito-2`, `es-halito-3` |
| es-hender | 3 | `es-hender-3` |
| es-hirsuto | 3 | `es-hirsuto-3` |
| es-hisopo | 2 | — |
| es-hostigar | 4 | `es-hostigar-2`, `es-hostigar-3`, `es-hostigar-4` |
| es-impasse | 2 | — |
| es-impeler | 2 | — |
| es-inulto | 2 | — |
| es-rabiza | 3 | `es-rabiza-2`, `es-rabiza-3` |

Las acepciones adicionales identificadas aquí amplían el contenido histórico; las demás separan o reformulan significados existentes. Esta distinción sirve para la fase 6, sin escribir ni modificar el historial de los usuarios en la fase 5. En particular, los textos de Abaleo mantienen la marca de desuso aprobada; Adminicular se conserva como variante de Adminículo por decisión editorial, aunque su segunda acepción corresponde específicamente al sustantivo. No se introducen restricciones de variantes por acepción.

## Pendiente al final del refactor

- [ ] **Rabiza (`es-rabiza`)**: diseñar y aprobar una asociación mnemotécnica y una única imagen que representen conjuntamente las tres acepciones aprobadas (ramera, extremo de caña de pescar y cuerda corta de sujeción). Conservar la asociación, el puente y el archivo actuales hasta que se apruebe su sustitución. Publicar asociación e imagen juntas en un commit posterior; no ejecutar esta tarea en fase 5, por instrucción expresa del propietario.

