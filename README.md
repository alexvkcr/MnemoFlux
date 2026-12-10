# MnemoFlux

Entrenador de vocabulario con asociaciones inverosímiles, repasos activos y seguimiento individualizado. Inspirado en las técnicas mnemotécnicas de Ramón Campayo, sin vinculación oficial.

**Aplicación:** https://alexvkcr.github.io/MnemoFlux/

## Funcionalidades

- **Descubrir:** estudia nuevas palabras visualizando la definición, la palabra puente y la asociación. No cuenta como acierto de memoria.
- **Repasar:** acepción → palabra, palabra → acepciones y asociación → palabra/definición. También existe claves → palabra/definición, que muestra solo la palabra puente al preguntar y la película al revelar. La dirección basada en asociación muestra la asociación (e imagen, si existe) desde el principio y utiliza respuesta exclusivamente mental/verbal, calificada como completa, parcial o fallo. Los intentos de ambas modalidades quedan registrados, pero no afectan al dominio ni al vencimiento de los repasos tradicionales.
- **Segundas oportunidades:** los fallos y recuerdos parciales tradicionales reaparecen durante la sesión sin borrar el intento fallido ni inflar la progresión.
- **Estados:** Nueva, Aprendiendo, Consolidando y Dominada. Umbrales configurables en `src/config/learning.ts`.
- **Órdenes:** aleatorio, alfabético, prioridad de falladas, solo pendientes y combinación de falladas y pendientes.
- **Direcciones:** definición → palabra (predeterminada), palabra → definición y asociación → palabra/definición y claves → palabra/definición (ambas solo mental/verbal; no afectan al dominio).
- **Respuestas:** autocalificación mental/verbal o escritura de la palabra; se reconocen variantes explícitas y locuciones con espacios repetidos, manteniendo las tildes.
- **Personalización:** sesiones de 10, 20, 30, 40 o todas; favoritos, búsqueda, estadísticas, filtros y selección multidioma.
- **Imágenes:** una ilustración opcional por palabra. Visible en Descubrir, al revelar la asociación en los repasos tradicionales y desde el inicio en el repaso basado en asociación y solo al revelar la respuesta en el repaso por claves.
- **Diseño:** tema oscuro adaptable a móvil y escritorio.
- **Datos privados:** historial, descubrimientos y favoritas en IndexedDB de cada navegador. Copias de seguridad JSON importables/exportables.

## Catálogo compartido

Las palabras y asociaciones están publicadas como JSON en `public/catalog/es.json`. El catálogo español se amplía mediante issues y se comparte entre dispositivos. Se pueden añadir archivos como `public/catalog/en.json` y `public/catalog/de.json` para activar otros idiomas sin cambiar el motor.

### Contribuir mediante Issues o commits autorizados

No hay formularios de edición de vocabulario dentro de la aplicación. **Cualquier persona puede proponer** palabras, asociaciones e imágenes mediante [GitHub Issues](https://github.com/alexvkcr/MnemoFlux/issues/new); el propietario es quien decide qué se publica. También pueden utilizarse commits directos autorizados. Para los ejemplos y las aprobaciones consulta [la guía de Issues](docs/ISSUES.md) y las [reglas de arquitectura](rules/PROJECT_RULES.md).

La acción `.github/workflows/catalog-issue.yml` procesa issues `catalog:` del propietario o aprobadas por él. El esquema recomendado es `schema: 2` (entre 1 y 20 cambios); se conserva la compatibilidad con schema 1. `operation` admite `upsert`, `patch` o `delete`. Las altas usan `meanings`; las ediciones usan `meaningChanges` y opcionalmente `meaningOrder`. `newLanguage` permite trasladar una ficha conservando su ID. Los campos omitidos no se borran. Consulta [la guía de Issues](docs/ISSUES.md).

**Ejemplo de edición parcial y asignación de una imagen:**

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-gaban",
      "language": "es",
      "operation": "patch",
      "image": "set"
    }
  ]
}
```

Antes de publicar la issue, arrastra o pega una imagen en el cuerpo **fuera del bloque JSON** y ajusta el texto alternativo de Markdown para que coincida exactamente con el identificador. Ejemplo:

```markdown
![es-gaban](https://github.com/user-attachments/assets/UUID-DE-LA-IMAGEN)
```

**Una única imagen opcional por palabra.** Solo se admiten adjuntos estáticos PNG, JPEG o WebP de hasta 10 MB, transformados a WebP de máximo 1600 píxeles en cualquiera de sus dimensiones. Una issue con múltiples adjuntos para la misma entrada se rechaza.

Para eliminar la imagen sin modificar el texto, usa `"operation":"patch","image":"remove"` (sin adjuntar archivo). Para sustituirla, usa `"image":"set"` con otro adjunto; reemplaza a la anterior en una sola publicación. Si no se especifica `image`, conserva la actual. Un `delete` elimina la entrada y su imagen.

La automatización valida el lote y publica los cambios en un **solo commit**; también admite la ruta alternativa de commit directo autorizado. Los archivos se guardan como `public/images/<id>.webp`. No hacen falta tokens ni contraseñas en la aplicación.

## Reglas de repaso

Los parámetros se centralizan en `src/config/learning.ts`. Los criterios iniciales son 2 repasos correctos en días diferentes para Consolidando y al menos 4 repasos correctos durante 7 días, terminados con dos recuerdos inmediatos, para Dominada. Estos intervalos son una propuesta de la aplicación, no reglas literales atribuidas a Campayo.

## Desarrollo

```bash
npm install
npm test
npm run dev
npm run build
```

Tecnologías: React 19, TypeScript, Vite, Lucide y IndexedDB.

Cada push a `main` ejecuta las pruebas, compila y despliega a GitHub Pages mediante `.github/workflows/deploy.yml`. Las publicaciones desde issues conservan su despliegue explícito.

**Agentes y escalabilidad:** consulta [AGENTS.md](AGENTS.md) y [rules/PROJECT_RULES.md](rules/PROJECT_RULES.md) para las invariantes, las dos vías de publicación y el crecimiento previsto a 900–1.200 entradas.

## Privacidad y limitaciones

El catálogo es público y se comparte entre dispositivos tras cada despliegue. **El historial de aprendizaje no se sincroniza automáticamente entre navegadores**; hay que exportar e importar la copia JSON manualmente. Al cerrar una sesión no se guarda una posición de reanudación, pero sí se conservan los intentos ya realizados.

### Protección del progreso local

Una carga fallida o una versión de progreso desconocida bloquea las escrituras; nunca se inicializa un historial vacío sobre datos existentes. Las escrituras se comparan con el estado leído dentro de la misma transacción de IndexedDB: una pestaña desactualizada no puede reemplazar cambios de otra. Ante un conflicto, exporta el estado pendiente de la pestaña y el guardado antes de recargar. No se fusionan automáticamente.

Ajustes permite exportar la última copia anterior y la copia previa a la última importación o restablecimiento. Las dos se almacenan localmente, de forma atómica con el progreso, sin alterar `mnemoflux` / `progress` / `v1` ni la versión física 1. Se pueden recuperar importando el JSON. Las copias no sustituyen una exportación externa: borrar datos del navegador también las elimina. El restablecimiento borra el historial activo, no la copia local de recuperación. La validación rechaza archivos inválidos o versiones desconocidas sin borrar registros. No se cambia todavía el modelo de aprendizaje ni el catálogo.

### Modelo de acepciones y versiones

La fase 2 introduce el lector de catálogos con acepciones, la exportación de catálogo versionada y el progreso lógico v2 compatible con copias v1. Desde la fase 3, el publicador admite ambos formatos de catálogo y ambos esquemas de issue. Solo convierte los catálogos afectados al publicar; no realiza divisiones semánticas automáticas. La migración del progreso es diferida y conserva una copia v1 y la última copia v2. Consulta [el diseño y la recuperación](docs/MEANINGS_MODEL.md). Cierra otras pestañas y exporta una copia externa antes de actualizar.

### Interfaz de acepciones

Cada significado se presenta en su propio recuadro. En el repaso directo se recuerdan todas las acepciones sin anticipar su número; en el inverso solo se muestra una. El recuerdo parcial permite seleccionar lo recordado, también en los modos asistidos, sin contar como acierto completo. La fase 6 prioriza acepciones no evaluadas u olvidadas y exige una prueba conjunta inmediata para dominar fichas múltiples. Un parcial o fallo aislado adelanta el vencimiento; dos consecutivos hacen retroceder el dominio. Las ampliaciones reales requieren repaso conjunto, preservando todos los intentos históricos. Consulta [el modelo y la transición](docs/MEANINGS_MODEL.md).

### Estadísticas y seguimiento por acepción

Estadísticas distingue resultados tradicionales completos, parciales y fallos, cobertura del catálogo y precisión de reconocimiento y evocación. Los modos asistidos se contabilizan aparte. En Revisar, abre una ficha para consultar cada acepción, su última evaluación, el historial y los requisitos de repaso conjunto. Los intentos históricos sin evidencia individual no se convierten en aciertos o fallos por acepción. El progreso y las estadísticas permanecen locales.

### Validación de la versión 1.1.0

Además de `npm test` y `npm run build`, los workflows ejecutan `npx playwright install --with-deps chromium` y `npm run test:browser` antes de publicar. Los escenarios reproducen la ruta de GitHub Pages y utilizan IndexedDB real con datos aislados; no acceden al historial personal. Consulta [la validación integral](docs/RELEASE_VALIDATION.md).

### Visor de ilustraciones

Toca o pulsa una ilustración en Descubrir, Repasar, Vocabulario o Revisar para ampliarla sin salir de la aplicación. En móvil aprovecha la pantalla disponible sin recortar; en escritorio conserva su resolución original si cabe y reduce proporcionalmente las imágenes mayores. Cierra con la X, Escape o pulsando el fondo. El visor no registra intentos ni modifica el historial.
