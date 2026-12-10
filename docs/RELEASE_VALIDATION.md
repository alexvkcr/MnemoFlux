# Validación integral — MnemoFlux 1.1.0

## Alcance e invariantes

Auditoría del refactor (base anterior a fase 1: `dbfb2436832980abcc1be90d732dafe5e33de301`; fase 7: `376522570cd3107625821f2db1b91a88eb5ae11c`).

- 55/55 fichas preservadas, incluidos IDs, idioma, palabra, variantes, puente, asociación, categoría y referencia a imagen. 55/55 blobs WebP idénticos al inicio. 37 definiciones de una acepción preservadas literalmente; 18 fichas múltiples, 82 acepciones vigentes con IDs únicos. Diez ampliaciones semánticas aprobadas. No se modifican los catálogos ni las imágenes durante la fase 8.
- Catálogo nativo v1 y progreso lógico v2; IndexedDB físico v1, almacén progress, clave v1. No se cambia el formato ni se crean nuevos resultados históricos.
- Corrección de consistencia: un resultado inverso sin indicador explícito de reconocimiento no es evidencia individual; el motor adaptativo y las estadísticas comparten esta regla. No se elimina el intento ni su calificación global.
- Las pruebas de integración cubren el lector y editor del catálogo, referencias de imágenes, exportación v1, recuerdo parcial y reintento, evidencia inversa, modalidades asistidas y una ampliación mediante schema 2.
- Los workflows de despliegue directo, validación de PR y despliegue de issues ejecutan pruebas unitarias, compilación y pruebas de navegador sobre el build antes de publicar. Chromium usa contextos aislados con viewport de escritorio y emulación móvil. El servidor de prueba reproduce la ruta base de Pages y respuestas 404 para idiomas ausentes. No accede a los datos del usuario.
- No se cambia la autorización editorial ni se crean issues de prueba que alteren el catálogo público. La integración con GitHub se prueba mediante dobles del cliente, no mediante publicación real de adjuntos.
- No se cambia el algoritmo de dominio acordado salvo la corrección de evidencia ausente indicada arriba.

## Comandos reproducibles

```sh
npm install --no-audit --no-fund
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:browser
```

Consultar el workflow del commit de lanzamiento para comprobar el resultado efectivo. El documento no presupone que una ejecución haya tenido éxito.

## Comprobación personal recomendada

1. Cerrar otras pestañas de MnemoFlux y exportar el progreso desde Ajustes antes de recargar.
2. Abrir la aplicación publicada, verificar descubrimientos, favoritas y una ficha previamente dominada.
3. Probar una ficha múltiple en ambas direcciones y un recuerdo parcial. Comprobar Revisar y Estadísticas.
4. Si aparece el bloqueo de protección, exportar el progreso guardado y la última copia v2; no borrar IndexedDB ni importar una copia antigua sin preservar los intentos recientes.

El navegador real de CI no equivale al navegador personal ni a una prueba en hardware Android/iOS físico. No se declara verificado el historial privado.

## Pendiente editorial independiente

Rabiza: mantener las tres acepciones aprobadas y la asociación e imagen existentes hasta aprobar y publicar la nueva composición. Véase [CATALOG_REVIEW.md](CATALOG_REVIEW.md).

## Visor ampliado

Se utiliza un diálogo nativo modal compartido por todas las secciones que muestran la imagen de asociación. Las pruebas de navegador comprueban apertura, resolución en escritorio, ocupación de pantalla en emulación móvil, cierre por X/Escape, foco, ficha de revisión subyacente y conservación del progreso. Se añade un nombre accesible explícito al selector Dirección para corregir el bloqueo de los escenarios anteriores; no cambia ninguna modalidad de aprendizaje.
