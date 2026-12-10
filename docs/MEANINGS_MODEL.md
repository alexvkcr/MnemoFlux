# Refactor de acepciones — fases 2–5

## Versiones y transición

- Catálogo nativo **1.0** (campo JSON numérico `version: 1`): envoltorio `{version:1, entries:[...]}`. Cada ficha contiene `meanings: [{id,text,revision}]`, con una o más acepciones. La aplicación acepta también el array histórico, convirtiendo cada definición íntegra en una única acepción en memoria. Desde la fase 3 el publicador acepta ambos formatos y convierte únicamente los catálogos afectados por cada issue al formato nativo, sin división semántica. Las issues schema 1 y 2 están documentadas en [ISSUES.md](ISSUES.md).
- Progreso y exportaciones **2.0** (campo JSON `version: 2`): se aceptan copias v1 y v2. Se preservan todos los campos históricos; no se inventan direcciones ni aciertos por acepción. Desde la fase 4, los nuevos intentos registran evidencia por acepción; se admite el grado `partial` sin cambiar la versión lógica 2. El motor actual excluye los parciales del éxito y los programa al día siguiente. El dominio adaptativo definitivo llegará en fase 6.
- IndexedDB sigue en versión física 1, base `mnemoflux`, almacén `progress`, clave activa `v1`. No se borra ni se renombra nada. La conversión lógica es diferida: leer o exportar no escribe; la primera modificación efectiva se guarda atómicamente como v2, preservando la copia original v1 en `v1-before-migration`.
- El guardado mantiene además `v2-last-good` en la misma transacción. Si una pestaña antigua sobrescribe el registro activo, la copia v2 sobrevive y se bloquean escrituras hasta que el usuario exporte ambas y decida cómo recuperar. Restaurar la última v2 requiere confirmación y conserva el registro desplazado. No hay fusión automática.

## Identidad y edición futura

- El ID de ficha y el ID de acepción son inmutables. La conversión provisional asigna `<id-ficha>-1` a la definición original. La fase editorial asignará identificadores nuevos a las acepciones añadidas, sin reutilizar identificadores eliminados. La separación no se decide por puntuación.
- `revision` empieza en 1; permitirá distinguir cambios semánticos sin cambiar el identificador. El publicador de fase 3 incrementa la revisión ante cambios de texto, conserva IDs y registra los retirados. La reevaluación del dominio queda para el motor posterior.
- `meaningRecall` es opcional: `tested` contiene pares ID/revisión evaluados, `recalledIds` identifica los recordados y `wordRecalled` permite evaluar la palabra en los modos asistidos. Los intentos históricos no tienen estos datos y no se reinterpretan.
- La interfaz usa `meanings` para mostrar y evaluar; `meaning` permanece temporalmente como proyección derivada para la búsqueda compatible. Los datos nativos y las exportaciones no duplican ese campo. Se rechazan versiones desconocidas, IDs duplicados, acepciones vacías y proyecciones inconsistentes.
- Las variantes siguen asociadas a la ficha completa. No se modifica la imagen, el puente, la asociación, el idioma ni la categoría.

## Seguridad y reversión

Antes de actualizar, exportar el progreso desde Ajustes y cerrar las demás pestañas. Las copias locales no sustituyen una copia externa. El código de fase 1 puede exportar un registro v2 en modo de error pero no interpretarlo; **no** revertir a un lector antiguo para continuar practicando sobre v2. Para revertir con progreso reciente, mantener el lector compatible o recuperar mediante exportación/importación; no restaurar ciegamente la copia de migración, pues excluiría repasos posteriores. Las pruebas utilizan un doble transaccional de IndexedDB; aún queda verificar la migración en navegadores reales.

## Pendiente

La fase 3 ha adaptado el procesador de issues y documentado su esquema 2. La fase 5 ha integrado las decisiones editoriales aprobadas por el propietario; los dos catálogos publicados usan el formato nativo v1. Véase [la revisión del catálogo](CATALOG_REVIEW.md). La fase 4 activa los recuadros individuales, el repaso inverso de una sola acepción y el selector de recuerdo parcial. No introduce nuevos significados. Las fases 6 y 7 completarán el algoritmo adaptativo y las estadísticas.

## Interfaz de fase 4

- Descubrir, Vocabulario y Revisar muestran cada acepción en su propio recuadro. En palabra → acepciones no se anuncia cuántas hay hasta revelar la respuesta. El repaso inverso selecciona una acepción al iniciar la sesión y la mantiene durante su revelación y segunda oportunidad; no muestra las demás. La elección uniforme es provisional hasta la selección adaptativa de fase 6.
- Palabra → acepciones con varias acepciones: cinco opciones (inmediato, asociación, pista, parcial y fallo). Las tres primeras exigen todas. El selector parcial requiere al menos una y menos que todas. Con una acepción o en sentido inverso, no se ofrece parcial.
- Los modos asistidos permiten recordar la palabra y todas las acepciones, parcialmente (se marca la palabra y las acepciones recordadas por separado) o nada. Se conservan las antiguas calificaciones parciales asistidas como `association`, sin reinterpretarlas. Ningún resultado asistido afecta al dominio, vencimiento o segundas oportunidades.
- El intento inverso conserva la única acepción evaluada en `tested` y registra `wordRecalled`; `recalledIds` se deja vacío porque la acepción se mostró, no se evocó. En el sentido directo y asistido se guardan los IDs recordados; en asistido también `wordRecalled`. La revisión de cada acepción queda registrada.
- Los parciales tradicionales se registran como `partial`, no como aciertos completos. El calendario y el tratamiento de fallos del motor previo se aplican de manera conservadora, con vencimiento al día siguiente y una segunda oportunidad que evalúa todas las acepciones de nuevo. La revisión de criterios de dominio y tolerancia a fallos, prioridad adaptativa y reevaluación por cambios semánticos queda para fase 6. Los indicadores ya existentes distinguen parciales para evitar inflar aciertos; las estadísticas por acepción quedan para fase 7.
- Un lector anterior a fase 4 no acepta el nuevo grado `partial`. Para revertir después de registrar intentos parciales, conservar el lector actualizado o exportar los datos; no importar una copia antigua para continuar sin comprobar los intentos posteriores.

## Migración editorial de fase 5

Se conserva la identidad provisional de la primera acepción y se incrementa su revisión cuando cambia su texto. Las otras acepciones reciben IDs nuevos y revisión 1. No se altera IndexedDB ni se fabrican evidencias históricas. Para distinguir una división de contenido conocido de una ampliación real, el registro de revisión identifica las diez acepciones nuevas aprobadas. La política de dominio se completará en fase 6. La actualización de la asociación y la imagen de Rabiza queda expresamente aplazada hasta el final del refactor.
