# Cómo proponer vocabulario o imágenes mediante GitHub Issues

La propuesta puede consistir **solo en texto, solo en una imagen de una ficha ya existente, o en ambos**. La imagen es opcional. No existe un editor público dentro de MnemoFlux: la puerta de entrada de las contribuciones es GitHub.

## Crear la issue

1. Entra en [Crear issue de MnemoFlux](https://github.com/alexvkcr/MnemoFlux/issues/new) (hace falta iniciar sesión en GitHub).
2. Usa un título que **empiece por `catalog:`**; por ejemplo, `catalog: mejorar la asociación de Gabán`.
3. Pega uno de los bloques JSON siguientes en el cuerpo de la issue, **entre tres acentos graves y la indicación `json`**. Utiliza `"schema": 2` para propuestas nuevas. Las issues anteriores con `"schema": 1` siguen siendo compatibles con las limitaciones indicadas al final.
4. Si deseas proponer una imagen, **adjúntala en el cuerpo de la issue, fuera del bloque JSON**. GitHub genera el enlace al adjunto.
5. Cambia el texto entre `![...]` para que sea exactamente el ID de la palabra. Solo se acepta **una imagen por palabra**.
6. Publica la issue. Si eres colaborador externo, **no se publica en la web hasta que el propietario la apruebe**.

### Ejemplo A: añadir una palabra SIN imagen

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-ejemplo",
      "language": "es",
      "operation": "upsert",
      "word": "Ejemplo",
      "meanings": ["Texto que explica un concepto.", "Hecho que sirve de modelo."],
      "bridge": "Eje + templo",
      "association": "Un eje gigantesco hace girar un templo entero.",
      "category": "Vocabulario español"
    }
  ]
}
```

La imagen se puede incorporar después. **No es obligatoria** para crear una ficha. `meanings` acepta de 1 a N textos; el publicador asigna los identificadores y la revisión inicial automáticamente. Se utiliza únicamente al crear una ficha. No hace falta separar sinónimos de un mismo significado.

### Ejemplo B: añadir una palabra CON imagen

En el JSON anterior, añade `"image": "set"` dentro del objeto de la entrada, separado por coma. Después, **fuera del bloque JSON**, añade el adjunto:

```markdown
![es-ejemplo](https://github.com/user-attachments/assets/UUID-GENERADO-POR-GITHUB)
```

No escribas una URL ficticia: **pega o arrastra una imagen real** y GitHub generará la dirección. Formatos admitidos: PNG, JPEG y WebP **estáticos**, hasta 10 MB antes de optimizar; la Action la convertirá a WebP.

Si la escena contiene dos o más situaciones, **compónlas dentro de una única imagen** (por ejemplo, un díptico). Nunca más de una imagen por palabra.

### Ejemplo C: corregir SOLO el texto de una palabra existente

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-gaban",
      "language": "es",
      "operation": "patch",
      "association": "Una nueva asociación mnemotécnica que no cambia la imagen actual."
    }
  ]
}
```

Los campos omitidos, incluida la imagen, **se conservan**.

### Ejemplo D: incorporar o SUSTITUIR únicamente la imagen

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

Adjunta **una** imagen fuera del JSON y asegúrate de que su Markdown empieza por `![es-gaban]`. La misma operación sirve para añadir la primera imagen y para sustituir una existente, sin dos pasos.

### Ejemplo E: retirar una imagen sin tocar el resto de la ficha

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-gaban",
      "language": "es",
      "operation": "patch",
      "image": "remove"
    }
  ]
}
```

No adjuntes archivos en esta solicitud.

### Ejemplo F: eliminar una palabra

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-ejemplo",
      "language": "es",
      "operation": "delete"
    }
  ]
}
```

La eliminación también retira la imagen que tenga asociada. Para las actualizaciones de texto se admite `upsert` (creación o actualización completa) o `patch` (solo campos indicados). Para las entradas nuevas, son obligatorios `word`, `meanings`, `bridge` y `association`, además de ID e idioma. El `id` no se cambia ni se reutiliza tras eliminar una ficha mediante issue.

## Quién decide qué se publica

- **Propuesta del propietario:** una issue `catalog:` creada por el propietario se procesa automáticamente y, si supera las validaciones, se cierra y publica.
- **Propuesta de cualquier otra persona:** la issue permanece abierta. El propietario la revisa, puede pedir cambios o rechazarla y, si la acepta, aplica la etiqueta exacta `catalog:approved`.
- **La Action valida que esa etiqueta la haya aplicado realmente el propietario.** El usuario que abrió la issue no puede aprobar su propia propuesta mediante una etiqueta.
- El procesamiento de adjuntos de terceros y la aprobación se someten a las mismas validaciones que las issues del propietario.
- **Preparación inicial:** el propietario debe crear una vez la etiqueta `catalog:approved` en GitHub → Issues → Labels. Después podrá utilizarla desde cada issue.
- Si la issue cambia después de aprobarla, se debe retirar y volver a aplicar la etiqueta tras una nueva revisión; nunca asumir que una edición posterior quedó aprobada.
- El resultado publicado será visible después del despliegue de GitHub Pages. Las contribuciones permanecen auditables en las issues y en el historial de commits.

## Reglas comunes

- Una sola imagen opcional por ID, almacenada públicamente como `public/images/<id>.webp`.
- Varias propuestas en una issue: `changes` acepta entre 1 y 20 entradas, cada una con ID único; los adjuntos se relacionan con sus respectivos IDs.
- No incluir datos privados, imágenes sin derechos para su uso ni código ejecutable.
- Las propuestas no cambian el historial de aprendizaje local del usuario.
- La aprobación editorial del propietario es necesaria incluso si una propuesta pasa todas las validaciones técnicas.

## Vía alternativa: commit autorizado

El propietario también puede publicar imágenes directamente por commit: `public/images/<id>.webp` + el campo `image` de la entrada correspondiente en `public/catalog/<language>.json`, en el **mismo commit**. Esto no sustituye ni deshabilita el sistema de issues. Al publicar un commit en `main`, `deploy.yml` vuelve a desplegar la web.

Para las invariantes y las decisiones de escalabilidad, consulta [las reglas del proyecto](../rules/PROJECT_RULES.md).

## Publicación de imagen desde un agente autorizado (sin adjunto nativo)

Cuando un agente conectado a GitHub no puede adjuntar archivos binarios a una issue, existe una **vía alternativa solo para issues creadas por el propietario**. Primero se crea un blob binario de Git mediante la API del repositorio; después se crea una issue `catalog:` normal con `"image":"set"` y el campo `"imageBlobSha":"<SHA de 40 caracteres>"` en la entrada. La Action recupera el blob de ese mismo repositorio, valida la imagen, la optimiza y crea **un único commit** con imagen y catálogo.

- Esta opción no deshabilita el método público de arrastrar imágenes a GitHub Issues; **para colaboradores, ese es el método recomendado**.
- Nunca usar `imageBlobSha` para propuestas creadas por terceros; la Action lo rechazará.
- El SHA del blob **no** se guarda en el catálogo final.
- Una prueba usando un blob de Git **verifica el procesamiento mediante una issue**, pero **no** verifica la subida de un adjunto nativo a GitHub Issues.

## Schema 2: edición integral de una ficha

El `id` identifica la ficha de forma permanente; `language` indica el catálogo donde está actualmente. Para cambiar de idioma, utiliza `newLanguage` y conserva el ID original (aunque su prefijo sea distinto). El traslado de los dos catálogos se publica en un solo commit y conserva imagen, acepciones y asociaciones salvo los cambios explícitos.

Todos los campos de contenido son editables: `word`, `variants` (array; `[]` elimina las variantes), `bridge`, `association`, `category` (cadena; `""` la vacía), `newLanguage`, `image` y las acepciones. Las variantes pertenecen a la ficha, no a las acepciones. Los IDs y revisiones no se pueden asignar ni editar mediante una propuesta.

### Editar, añadir y eliminar acepciones

Consulta el catálogo publicado en [public/catalog](https://github.com/alexvkcr/MnemoFlux/tree/main/public/catalog) para conocer los IDs y revisiones. Si una ficha aún conserva el formato histórico, su definición íntegra se identifica provisionalmente como `<id-ficha>-1`, revisión 1. Ejemplo ilustrativo para una ficha que tiene dos acepciones:

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-ejemplo",
      "language": "es",
      "operation": "patch",
      "meaningChanges": [
        {"operation": "edit", "id": "es-ejemplo-1", "expectedRevision": 1, "text": "Definición revisada."},
        {"operation": "remove", "id": "es-ejemplo-2", "expectedRevision": 1},
        {"operation": "add", "text": "Una acepción adicional."}
      ]
    }
  ]
}
```

- `add`: asignación automática de un ID nuevo y revisión 1. Los IDs retirados no se reutilizan.
- `edit`: conserva el ID; aumenta la revisión cuando cambia el texto. `expectedRevision` es opcional, pero recomendado para rechazar una edición que haya quedado desactualizada.
- `remove`: retira explícitamente el ID indicado; no se permite dejar la ficha sin acepciones.
- No se puede editar un ID ni reemplazar el array completo de una ficha existente. No incluir `meaningChanges` conserva todas las acepciones. No se eliminan campos omitidos.

### Reordenar sin alterar los IDs ni las revisiones

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-ejemplo",
      "language": "es",
      "operation": "patch",
      "meaningOrder": ["es-ejemplo-2", "es-ejemplo-1"]
    }
  ]
}
```

`meaningOrder` debe enumerar exactamente todos los IDs activos, una vez cada uno. Puede combinarse con operaciones de edición; se aplica después de ellas. Para evitar depender de los IDs recién generados, reordena en una issue posterior cuando añadas acepciones.

### Cambiar de idioma sin modificar los identificadores

```json
{
  "schema": 2,
  "changes": [
    {
      "id": "es-ejemplo",
      "language": "es",
      "newLanguage": "de",
      "operation": "patch"
    }
  ]
}
```

Ejemplo técnico de traslado: en una propuesta real, revisa también que palabra, variantes, acepciones y asociación sean adecuadas para el idioma de destino. El historial local permanece asociado al ID de ficha y conserva las fechas e idiomas originales de los intentos.

## Revisión semántica y compatibilidad

- Antes de decidir qué acepciones incorporar o cómo dividirlas, consulta obligatoriamente el DLE de la RAE para español y contrasta con otras fuentes fiables de Internet. Para otros idiomas consulta diccionarios normativos o especializados equivalentes. Incluye las fuentes y la justificación en el cuerpo de la issue, fuera del bloque JSON.
- Separa conceptos distintos, no sinónimos o paráfrasis de uno solo. Presenta las acepciones nuevas por separado para aprobación del propietario. No amplíes ni modifiques automáticamente los significados ya estudiados.
- El esquema 1 se acepta para altas y parches antiguos, incluidas imágenes. Un `meaning` histórico se convierte en una única acepción. Si una ficha tiene varias acepciones, una issue schema 1 que intente modificar su `meaning` se rechaza; debe reformularse con schema 2. Un parche sin `meaning` no altera las acepciones. Este rechazo evita pérdidas accidentales.
- El catálogo leído puede ser un array histórico o el envoltorio nativo `{"version":1,"entries":[...]}`. Al publicar una issue, solo los catálogos afectados se serializan en formato nativo; las definiciones históricas se conservan íntegramente como una acepción provisional, sin división automática.
- El publicador guarda los IDs retirados para evitar reutilización. La app conserva el historial local; el motor reevalúa las ampliaciones y revisiones semánticas conservando el historial, según [MEANINGS_MODEL.md](MEANINGS_MODEL.md).
