import { z } from "zod"

// Espejo de DimmDTO (../soem/.../configuracion/dto/DimmDTO.java). JSON-B
// omite los null: `dimmSupeId`, `desde` y `hasta` pueden no venir. `porcen`
// es BigDecimal: viaja como string decimal y el front no opera con él.
export const esquemaDimmDTO = z.object({
  dimmId: z.number().int(),
  dimmSupeId: z.number().int().nullish(),
  tablaRefe: z.string(),
  tablaDesc: z.string(),
  codigo: z.string(),
  descri: z.string(),
  porcen: z.string(),
  factor: z.number().int(),
  desde: z.string().nullish(),
  hasta: z.string().nullish(),
  estado: z.boolean(),
})

export type DimmDTO = z.infer<typeof esquemaDimmDTO>

// Tablas de referencia distintas (TablaDimmDTO, GET /dimms/tablas).
export const esquemaTablaDimmDTO = z.object({
  tablaRefe: z.string(),
  tablaDesc: z.string(),
})

export type TablaDimmDTO = z.infer<typeof esquemaTablaDimmDTO>

// Valores de `factor` (@Min(-1) @Max(1)) y su texto legible.
export const FACTORES_DIMM = [-1, 0, 1] as const

export const ETIQUETAS_FACTOR: Record<number, string> = {
  [-1]: "Retención",
  0: "Ninguno",
  1: "Impuesto",
}

export const OPCIONES_FACTOR = FACTORES_DIMM.map((valor) => ({
  valor,
  etiqueta: ETIQUETAS_FACTOR[valor] ?? String(valor),
}))

// Longitudes máximas de DimmDTO (@Size). `dimmId` es un Integer positivo
// (hasta 10 dígitos) y `porcen` admite 3 enteros, punto y 4 decimales.
export const LONGITUDES_DIMM = {
  dimmId: 10,
  tablaRefe: 32,
  tablaDesc: 100,
  codigo: 32,
  descri: 255,
  porcen: 8,
} as const

// Mayor valor de un Integer de Java (INT4 de la columna).
const ENTERO_MAXIMO = "2147483647"
const ENTERO_POSITIVO = /^\d{1,10}$/

/** Compara enteros positivos como texto (sin convertir a número). */
const noSuperaEnteroMaximo = (valor: string) => {
  const sinCeros = valor.replace(/^0+/, "")
  return (
    sinCeros.length < ENTERO_MAXIMO.length ||
    (sinCeros.length === ENTERO_MAXIMO.length && sinCeros <= ENTERO_MAXIMO)
  )
}

/**
 * Porcentaje (ya con formato decimal) hasta 100, comparado como texto: menos
 * de 3 cifras enteras, o exactamente 100 con decimales en cero.
 */
const noSuperaCien = (valor: string) => {
  const [enteros = "", decimales = ""] = valor.split(".")
  const sinCeros = enteros.replace(/^0+/, "")
  return sinCeros.length < 3 || (sinCeros === "100" && /^0*$/.test(decimales))
}

const obligatorio = (mensaje: string, max: number, mensajeMax: string) =>
  z.string().trim().min(1, mensaje).max(max, mensajeMax)

/** Opción "Sin registro superior" de la lista de tablas del superior. */
export const SIN_SUPERIOR = ""

// Replica las reglas de Bean Validation de DimmDTO y la vigencia de
// DimmServicio#validarVigencia. La validación definitiva la hace el back-end
// (id repetido, código activo único por tabla y registro superior sin ciclos).
export const esquemaDimmFormulario = z
  .object({
    // Se edita como texto (identificador manual del alta).
    dimmId: z
      .string()
      .trim()
      .min(1, { error: "El identificador es obligatorio", abort: true })
      .regex(ENTERO_POSITIVO, {
        error: "El identificador debe ser un número entero",
        abort: true,
      })
      .refine((valor) => /[1-9]/.test(valor), {
        error: "El identificador debe ser mayor que cero",
        abort: true,
      })
      .refine(
        noSuperaEnteroMaximo,
        "El identificador no puede superar 2147483647"
      ),
    // Solo de la pantalla: tabla en la que se busca el registro superior.
    tablaSupe: z.string(),
    dimmSupeId: z.number().int().nullable(),
    tablaRefe: obligatorio(
      "La tabla de referencia es obligatoria",
      LONGITUDES_DIMM.tablaRefe,
      "La tabla de referencia no puede superar los 32 caracteres"
    ),
    tablaDesc: obligatorio(
      "La descripción de la tabla es obligatoria",
      LONGITUDES_DIMM.tablaDesc,
      "La descripción de la tabla no puede superar los 100 caracteres"
    ),
    codigo: obligatorio(
      "El código es obligatorio",
      LONGITUDES_DIMM.codigo,
      "El código no puede superar los 32 caracteres"
    ),
    descri: obligatorio(
      "La descripción es obligatoria",
      LONGITUDES_DIMM.descri,
      "La descripción no puede superar los 255 caracteres"
    ),
    // Zod 4 ejecuta todas las validaciones aunque una falle: `abort` corta la
    // cadena para mostrar un único mensaje por campo.
    porcen: z
      .string()
      .trim()
      .min(1, { error: "El porcentaje es obligatorio", abort: true })
      .refine((valor) => !valor.startsWith("-"), {
        error: "El porcentaje no puede ser negativo",
        abort: true,
      })
      .regex(/^\d+(\.\d+)?$/, {
        error: "El porcentaje debe ser un número con punto decimal",
        abort: true,
      })
      .refine((valor) => !/\.\d{5,}$/.test(valor), {
        error: "El porcentaje admite hasta 4 decimales",
        abort: true,
      })
      .refine(noSuperaCien, "El porcentaje no puede superar 100"),
    factor: z
      .number({ error: "El factor es obligatorio" })
      .int()
      .nullable()
      .refine((valor) => valor !== null, "El factor es obligatorio"),
    // `<input type="date">`: "YYYY-MM-DD" o vacío (sin vigencia).
    desde: z.string(),
    hasta: z.string(),
    estado: z.boolean(),
  })
  // Fechas ISO: el orden de texto coincide con el cronológico.
  .refine(
    ({ desde, hasta }) => desde === "" || hasta === "" || hasta >= desde,
    {
      error: "La fecha hasta no puede ser anterior a la fecha desde",
      path: ["hasta"],
    }
  )

/** Valores del formulario (factor y superior pueden no estar elegidos). */
export type DimmFormulario = z.input<typeof esquemaDimmFormulario>
/** Valores ya validados que se envían al API. */
export type DimmValidado = z.output<typeof esquemaDimmFormulario>

export const CAMPOS_DIMM = [
  "dimmId",
  "tablaSupe",
  "dimmSupeId",
  "tablaRefe",
  "tablaDesc",
  "codigo",
  "descri",
  "porcen",
  "factor",
  "desde",
  "hasta",
  "estado",
] as const satisfies readonly (keyof DimmFormulario)[]

export const valoresDimmNuevo: DimmFormulario = {
  dimmId: "",
  tablaSupe: SIN_SUPERIOR,
  dimmSupeId: null,
  tablaRefe: "",
  tablaDesc: "",
  codigo: "",
  descri: "",
  porcen: "0",
  factor: null,
  desde: "",
  hasta: "",
  estado: true,
}

/**
 * Valores del formulario a partir del DTO. `tablaSupe` es la tabla del
 * registro superior (se consulta aparte: el DTO solo trae su id).
 */
export function aFormularioDimm(
  dto: DimmDTO,
  tablaSupe: string | null
): DimmFormulario {
  return {
    dimmId: String(dto.dimmId),
    tablaSupe: tablaSupe ?? SIN_SUPERIOR,
    dimmSupeId: dto.dimmSupeId ?? null,
    tablaRefe: dto.tablaRefe,
    tablaDesc: dto.tablaDesc,
    codigo: dto.codigo,
    descri: dto.descri,
    porcen: dto.porcen,
    factor: dto.factor,
    desde: dto.desde ?? "",
    hasta: dto.hasta ?? "",
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT (DimmDTO sin `estado`). El PUT ignora `dimmId` (lo toma
 * de la ruta) y `tablaRefe` (inmutable), pero ambos son obligatorios en el
 * DTO: se envían siempre. Sin vigencia, las fechas viajan como null.
 */
export function aCuerpoDimm(valores: DimmValidado) {
  return {
    dimmId: Number(valores.dimmId),
    dimmSupeId: valores.dimmSupeId,
    tablaRefe: valores.tablaRefe,
    tablaDesc: valores.tablaDesc,
    codigo: valores.codigo,
    descri: valores.descri,
    porcen: valores.porcen,
    factor: valores.factor,
    desde: valores.desde === "" ? null : valores.desde,
    hasta: valores.hasta === "" ? null : valores.hasta,
  }
}

// Campos que acepta `ordenarPor` (DimmRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_DIMM = [
  "dimmId",
  "tablaRefe",
  "codigo",
  "descri",
  "porcen",
  "factor",
  "desde",
  "hasta",
  "estado",
] as const

export type CampoOrdenDimm = (typeof CAMPOS_ORDEN_DIMM)[number]

// Query params de GET /dimms (DimmControlador#buscar). `tablaRefe` es valor
// exacto; `codigo` y `descri`, por contenido.
export const FILTROS_DIMM = ["tablaRefe", "codigo", "descri", "estado"] as const

export type FiltroDimm = (typeof FILTROS_DIMM)[number]
