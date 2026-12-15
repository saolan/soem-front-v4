import type { Path } from "react-hook-form"
import { z } from "zod"

import {
  esquemaComboDTO,
  esquemaComboTextoDTO,
} from "@/compartido/api/esquemas"

// Espejo de DocumentoDTO y sus bloques (../soem/.../configuracion/dto/
// DocumentoDTO.java, DocuCajaDTO, DocuEgreDTO, DocuIngrDTO, DocuMoviDTO).
// Un documento pertenece a un solo módulo (herencia JOINED, V18): solo llega
// el bloque de su módulo; JSON-B omite los demás (null). `moduloId` puede
// faltar en documentos heredados sin especialización.

/**
 * Parámetros `Parametro-Modulos` que clasifican un documento
 * (../soem/.../configuracion/modelo/ModuloDocumento.java). Los ids son fijos
 * en el back-end porque cada uno corresponde a una especialización; la
 * descripción y el estado se leen de PARAMETRO (`catalogos.modulos`).
 */
export const MODULO_DOCUMENTO = {
  CAJA: 6350,
  CONTABILIDAD: 6351,
  EGRESO_VENTAS: 6352,
  INGRESO_COMPRAS: 6353,
  CUENTAS_POR_COBRAR: 6354,
  CUENTAS_POR_PAGAR: 6355,
} as const

export type ModuloDocumento =
  (typeof MODULO_DOCUMENTO)[keyof typeof MODULO_DOCUMENTO]

const MODULOS_DOCUMENTO: readonly number[] = Object.values(MODULO_DOCUMENTO)

export const esModuloDocumento = (
  valor: number | null | undefined
): valor is ModuloDocumento =>
  typeof valor === "number" && MODULOS_DOCUMENTO.includes(valor)

const esquemaDocuCajaDTO = z.object({ abreCaja: z.boolean() })

const esquemaDocuEgreDTO = z.object({
  dimmId: z.number().int(),
  tipoComp: z.string(),
  maximoRegi: z.number().int(),
  generaAnex: z.boolean(),
  generaCxc: z.boolean(),
  generaImpu: z.boolean(),
  afectaCaja: z.boolean(),
  documeElec: z.string(),
  ambien: z.string(),
  tipoEmis: z.string(),
  forma2: z.string().nullish(),
  impresDesc: z.string().nullish(),
  imprimDire: z.boolean(),
})

const esquemaDocuIngrDTO = z.object({
  dimmId: z.number().int(),
  tipoComp: z.string(),
  afectaCost: z.boolean(),
  generaAnex: z.boolean(),
  generaCxp: z.boolean(),
  generaImpu: z.boolean(),
  documeElec: z.string(),
  ambien: z.string(),
  tipoEmis: z.string(),
  tipoRete: z.string(),
  codigoTipoCompRete: z.string(),
  forma2: z.string(),
})

const esquemaDocuMoviDTO = z.object({ tipo: z.string() })

export const esquemaDocumentoDTO = z.object({
  documentoId: z.number().int(),
  documentoSupeId: z.number().int().nullish(),
  descri: z.string(),
  numero: z.number().int(),
  contab: z.boolean(),
  format: z.string(),
  copias: z.number().int(),
  enviaCorreo: z.boolean(),
  factor: z.number().int(),
  estado: z.boolean(),
  moduloId: z.number().int().nullish(),
  moduloDescri: z.string().nullish(),
  docuCaja: esquemaDocuCajaDTO.nullish(),
  docuEgre: esquemaDocuEgreDTO.nullish(),
  docuIngr: esquemaDocuIngrDTO.nullish(),
  docuMoviEgre: esquemaDocuMoviDTO.nullish(),
  docuMoviIngr: esquemaDocuMoviDTO.nullish(),
})

export type DocumentoDTO = z.infer<typeof esquemaDocumentoDTO>

// Listas del formulario y del filtro (CatalogosDocumentoDTO,
// GET /documentos/catalogos). Las de DIMM traen solo activos.
export const esquemaCatalogosDocumentoDTO = z.object({
  /** Parámetros de módulo activos (valor = moduloId). */
  modulos: z.array(esquemaComboDTO),
  tiposComprobante: z.array(esquemaComboDTO),
  codigosComprobante: z.array(esquemaComboTextoDTO),
  ambientes: z.array(esquemaComboTextoDTO),
  tiposEmision: z.array(esquemaComboTextoDTO),
  documentosElectronicos: z.array(esquemaComboTextoDTO),
  tiposRetencion: z.array(esquemaComboTextoDTO),
  tiposMovimiento: z.array(esquemaComboTextoDTO),
})

export type CatalogosDocumentoDTO = z.infer<typeof esquemaCatalogosDocumentoDTO>

/**
 * Bloque anidado de DocumentoDTO de cada módulo (CONTABILIDAD no tiene;
 * DocumentoServicio#validarBloques).
 */
export const BLOQUE_DE_MODULO = {
  [MODULO_DOCUMENTO.CAJA]: "docuCaja",
  [MODULO_DOCUMENTO.CONTABILIDAD]: null,
  [MODULO_DOCUMENTO.EGRESO_VENTAS]: "docuEgre",
  [MODULO_DOCUMENTO.INGRESO_COMPRAS]: "docuIngr",
  [MODULO_DOCUMENTO.CUENTAS_POR_COBRAR]: "docuMoviEgre",
  [MODULO_DOCUMENTO.CUENTAS_POR_PAGAR]: "docuMoviIngr",
} as const satisfies Record<ModuloDocumento, string | null>

const BLOQUES = [
  "docuCaja",
  "docuEgre",
  "docuIngr",
  "docuMoviEgre",
  "docuMoviIngr",
] as const

// Valores de `factor` (@Min(-1) @Max(1)): efecto en inventario y caja.
export const ETIQUETAS_FACTOR_DOCUMENTO: Record<number, string> = {
  [-1]: "Resta",
  0: "No afecta",
  1: "Suma",
}

export const OPCIONES_FACTOR_DOCUMENTO = [-1, 0, 1].map((valor) => ({
  valor,
  etiqueta: ETIQUETAS_FACTOR_DOCUMENTO[valor] ?? String(valor),
}))

// Longitudes máximas (@Size) y de los enteros editados como texto
// (Integer: 10 dígitos; Short: 5).
export const LONGITUDES_DOCUMENTO = {
  descri: 100,
  numero: 10,
  format: 255,
  copias: 5,
  maximoRegi: 5,
  tipoComp: 4,
  forma2: 255,
  impresDesc: 100,
} as const

const ENTERO_MAXIMO = 2147483647
const CORTO_MAXIMO = 32767

const obligatorio = (mensaje: string, max: number, mensajeMax: string) =>
  z.string().trim().min(1, mensaje).max(max, mensajeMax)

const opcional = (max: number, mensajeMax: string) =>
  z.string().trim().max(max, mensajeMax)

/**
 * Entero editado como texto (sin decimales ni signo), con un solo mensaje
 * por campo. No usa `abort`: un corte explícito impediría la validación del
 * bloque del módulo (`superRefine` con `when`) y sus errores no se verían
 * hasta corregir los comunes.
 */
function entero({
  requerido,
  minimo,
  mensajeMinimo,
  maximo,
  nombre,
}: {
  requerido: string
  minimo: number
  mensajeMinimo: string
  maximo: number
  nombre: string
}) {
  const mensajeDe = (valor: string) => {
    if (valor === "") {
      return requerido
    }
    if (!/^\d+$/.test(valor)) {
      return `${nombre} debe ser un número entero`
    }
    if (Number(valor) < minimo) {
      return mensajeMinimo
    }
    if (Number(valor) > maximo) {
      return `${nombre} no puede superar ${maximo}`
    }
    return null
  }
  return z
    .string()
    .trim()
    .superRefine((valor, contexto) => {
      const mensaje = mensajeDe(valor)
      if (mensaje !== null) {
        contexto.addIssue({ code: "custom", message: mensaje })
      }
    })
}

/** Opción de texto de una lista (null = sin elegir). */
const seleccionObligatoria = (mensaje: string) =>
  z
    .string()
    .nullable()
    .refine((valor) => valor !== null && valor.trim() !== "", mensaje)

const idObligatorio = (mensaje: string) =>
  z
    .number({ error: mensaje })
    .int()
    .nullable()
    .refine((valor) => valor !== null, mensaje)

const tipoComprobante = "El tipo de comprobante del SRI es obligatorio"
const codigoComprobante = "El código de tipo de comprobante es obligatorio"

// Reglas de DocuCajaDTO, DocuEgreDTO, DocuIngrDTO y DocuMoviDTO; solo se
// aplica la del módulo elegido.
const esquemaDocuCajaFormulario = z.object({ abreCaja: z.boolean() })

const esquemaDocuEgreFormulario = z.object({
  dimmId: idObligatorio(tipoComprobante),
  tipoComp: obligatorio(
    codigoComprobante,
    LONGITUDES_DOCUMENTO.tipoComp,
    "El código de tipo de comprobante no puede superar los 4 caracteres"
  ),
  maximoRegi: entero({
    requerido: "El máximo de registros es obligatorio",
    minimo: 1,
    mensajeMinimo: "El máximo de registros debe ser mayor que cero",
    maximo: CORTO_MAXIMO,
    nombre: "El máximo de registros",
  }),
  generaAnex: z.boolean(),
  generaCxc: z.boolean(),
  generaImpu: z.boolean(),
  afectaCaja: z.boolean(),
  documeElec: seleccionObligatoria(
    "El tipo de documento electrónico es obligatorio"
  ),
  ambien: seleccionObligatoria("El ambiente es obligatorio"),
  tipoEmis: seleccionObligatoria("El tipo de emisión es obligatorio"),
  forma2: opcional(
    LONGITUDES_DOCUMENTO.forma2,
    "El formato alternativo no puede superar los 255 caracteres"
  ),
  impresDesc: opcional(
    LONGITUDES_DOCUMENTO.impresDesc,
    "La impresora no puede superar los 100 caracteres"
  ),
  imprimDire: z.boolean(),
})

const esquemaDocuIngrFormulario = z.object({
  dimmId: idObligatorio(tipoComprobante),
  tipoComp: obligatorio(
    codigoComprobante,
    LONGITUDES_DOCUMENTO.tipoComp,
    "El código de tipo de comprobante no puede superar los 4 caracteres"
  ),
  afectaCost: z.boolean(),
  generaAnex: z.boolean(),
  generaCxp: z.boolean(),
  generaImpu: z.boolean(),
  documeElec: seleccionObligatoria(
    "El tipo de documento electrónico es obligatorio"
  ),
  ambien: seleccionObligatoria("El ambiente es obligatorio"),
  tipoEmis: seleccionObligatoria("El tipo de emisión es obligatorio"),
  tipoRete: seleccionObligatoria("El tipo de retención es obligatorio"),
  codigoTipoCompRete: seleccionObligatoria(
    "El código de comprobante de retención es obligatorio"
  ),
  forma2: obligatorio(
    "El formato alternativo es obligatorio",
    LONGITUDES_DOCUMENTO.forma2,
    "El formato alternativo no puede superar los 255 caracteres"
  ),
})

const esquemaDocuMoviFormulario = z.object({
  tipo: seleccionObligatoria("El tipo de movimiento es obligatorio"),
})

const ESQUEMA_DE_BLOQUE = {
  docuCaja: esquemaDocuCajaFormulario,
  docuEgre: esquemaDocuEgreFormulario,
  docuIngr: esquemaDocuIngrFormulario,
  docuMoviEgre: esquemaDocuMoviFormulario,
  docuMoviIngr: esquemaDocuMoviFormulario,
} as const

/** Sin documento superior (los id del API empiezan en 1). */
export const SIN_SUPERIOR = 0

// El formulario guarda todos los bloques (al cambiar de módulo en el alta no
// se pierde lo escrito), pero solo valida y envía el del módulo elegido.
// Replica Bean Validation de DocumentoDTO; la validación definitiva
// (descripción única, superior sin ciclos, códigos SRI activos) la hace el
// back-end.
export const esquemaDocumentoFormulario = z
  .object({
    documentoSupeId: z.number().int(),
    descri: obligatorio(
      "La descripción es obligatoria",
      LONGITUDES_DOCUMENTO.descri,
      "La descripción no puede superar los 100 caracteres"
    ),
    numero: entero({
      requerido: "El número es obligatorio",
      minimo: 1,
      mensajeMinimo: "El número debe ser mayor que cero",
      maximo: ENTERO_MAXIMO,
      nombre: "El número",
    }),
    contab: z.boolean(),
    format: obligatorio(
      "El formato es obligatorio",
      LONGITUDES_DOCUMENTO.format,
      "El formato no puede superar los 255 caracteres"
    ),
    copias: entero({
      requerido: "El número de copias es obligatorio",
      minimo: 0,
      mensajeMinimo: "El número de copias no puede ser negativo",
      maximo: CORTO_MAXIMO,
      nombre: "El número de copias",
    }),
    enviaCorreo: z.boolean(),
    factor: idObligatorio("El factor es obligatorio"),
    estado: z.boolean(),
    // DocumentoDTO @NotNull y DocumentoServicio#obtenerModuloParaAlta.
    moduloId: z
      .number()
      .int()
      .nullable()
      .superRefine((valor, contexto) => {
        if (valor === null) {
          contexto.addIssue({
            code: "custom",
            message: "El módulo del documento es obligatorio",
          })
        } else if (!esModuloDocumento(valor)) {
          contexto.addIssue({
            code: "custom",
            message: "El módulo indicado no es válido para documentos",
          })
        }
      }),
    docuCaja: z.object({ abreCaja: z.boolean() }),
    docuEgre: z.object({
      dimmId: z.number().int().nullable(),
      tipoComp: z.string(),
      maximoRegi: z.string(),
      generaAnex: z.boolean(),
      generaCxc: z.boolean(),
      generaImpu: z.boolean(),
      afectaCaja: z.boolean(),
      documeElec: z.string().nullable(),
      ambien: z.string().nullable(),
      tipoEmis: z.string().nullable(),
      forma2: z.string(),
      impresDesc: z.string(),
      imprimDire: z.boolean(),
    }),
    docuIngr: z.object({
      dimmId: z.number().int().nullable(),
      tipoComp: z.string(),
      afectaCost: z.boolean(),
      generaAnex: z.boolean(),
      generaCxp: z.boolean(),
      generaImpu: z.boolean(),
      documeElec: z.string().nullable(),
      ambien: z.string().nullable(),
      tipoEmis: z.string().nullable(),
      tipoRete: z.string().nullable(),
      codigoTipoCompRete: z.string().nullable(),
      forma2: z.string(),
    }),
    docuMoviEgre: z.object({ tipo: z.string().nullable() }),
    docuMoviIngr: z.object({ tipo: z.string().nullable() }),
  })
  // Se ejecuta aunque fallen los campos comunes (`when`), para mostrar todos
  // los errores en el primer intento; el valor puede venir incompleto.
  .superRefine(
    (valores, contexto) => {
      if (!esModuloDocumento(valores.moduloId)) {
        return
      }
      const bloque = BLOQUE_DE_MODULO[valores.moduloId]
      if (bloque === null) {
        return
      }
      const resultado = ESQUEMA_DE_BLOQUE[bloque].safeParse(valores[bloque])
      if (!resultado.success) {
        for (const problema of resultado.error.issues) {
          contexto.addIssue({
            code: "custom",
            message: problema.message,
            path: [bloque, ...problema.path],
          })
        }
      }
    },
    { when: () => true }
  )

/** Valores del formulario. */
export type DocumentoFormulario = z.input<typeof esquemaDocumentoFormulario>
/** Valores ya validados que se envían al API. */
export type DocumentoValidado = z.output<typeof esquemaDocumentoFormulario>

// Campos que pueden recibir un error del back-end (`errores[].campo`). Los
// de los bloques llegan con su ruta (`docuEgre.tipoComp`).
export const CAMPOS_DOCUMENTO = [
  "documentoSupeId",
  "descri",
  "numero",
  "contab",
  "format",
  "copias",
  "enviaCorreo",
  "factor",
  "moduloId",
  "docuCaja.abreCaja",
  "docuEgre.dimmId",
  "docuEgre.tipoComp",
  "docuEgre.maximoRegi",
  "docuEgre.documeElec",
  "docuEgre.ambien",
  "docuEgre.tipoEmis",
  "docuEgre.forma2",
  "docuEgre.impresDesc",
  "docuIngr.dimmId",
  "docuIngr.tipoComp",
  "docuIngr.documeElec",
  "docuIngr.ambien",
  "docuIngr.tipoEmis",
  "docuIngr.tipoRete",
  "docuIngr.codigoTipoCompRete",
  "docuIngr.forma2",
  "docuMoviEgre.tipo",
  "docuMoviIngr.tipo",
] as const satisfies readonly Path<DocumentoFormulario>[]

// Un error sobre el bloque completo (falta o sobra, DocumentoServicio
// #validarBloques) se muestra en el selector de módulo.
export const ALIAS_ERRORES_DOCUMENTO = Object.fromEntries(
  BLOQUES.map((bloque) => [bloque, "moduloId"])
) as Record<(typeof BLOQUES)[number], Path<DocumentoFormulario>>

const bloquesVacios: Pick<DocumentoFormulario, (typeof BLOQUES)[number]> = {
  docuCaja: { abreCaja: false },
  docuEgre: {
    dimmId: null,
    tipoComp: "",
    maximoRegi: "",
    generaAnex: false,
    generaCxc: false,
    generaImpu: false,
    afectaCaja: false,
    documeElec: null,
    ambien: null,
    tipoEmis: null,
    forma2: "",
    impresDesc: "",
    imprimDire: false,
  },
  docuIngr: {
    dimmId: null,
    tipoComp: "",
    afectaCost: false,
    generaAnex: false,
    generaCxp: false,
    generaImpu: false,
    documeElec: null,
    ambien: null,
    tipoEmis: null,
    tipoRete: null,
    codigoTipoCompRete: null,
    forma2: "",
  },
  docuMoviEgre: { tipo: null },
  docuMoviIngr: { tipo: null },
}

export const valoresDocumentoNuevo: DocumentoFormulario = {
  documentoSupeId: SIN_SUPERIOR,
  descri: "",
  numero: "",
  contab: false,
  format: "",
  copias: "1",
  enviaCorreo: false,
  factor: null,
  estado: true,
  moduloId: null,
  ...bloquesVacios,
}

/** Valores del formulario a partir del DTO (los bloques ausentes, vacíos). */
export function aFormularioDocumento(dto: DocumentoDTO): DocumentoFormulario {
  const { docuCaja, docuEgre, docuIngr, docuMoviEgre, docuMoviIngr } = dto
  return {
    documentoSupeId: dto.documentoSupeId ?? SIN_SUPERIOR,
    descri: dto.descri,
    numero: String(dto.numero),
    contab: dto.contab,
    format: dto.format,
    copias: String(dto.copias),
    enviaCorreo: dto.enviaCorreo,
    factor: dto.factor,
    estado: dto.estado,
    moduloId: dto.moduloId ?? null,
    docuCaja: docuCaja ?? bloquesVacios.docuCaja,
    docuEgre: docuEgre
      ? {
          ...docuEgre,
          maximoRegi: String(docuEgre.maximoRegi),
          forma2: docuEgre.forma2 ?? "",
          impresDesc: docuEgre.impresDesc ?? "",
        }
      : bloquesVacios.docuEgre,
    docuIngr: docuIngr ?? bloquesVacios.docuIngr,
    docuMoviEgre: docuMoviEgre ?? bloquesVacios.docuMoviEgre,
    docuMoviIngr: docuMoviIngr ?? bloquesVacios.docuMoviIngr,
  }
}

const textoOpcional = (valor: string) => (valor === "" ? null : valor)

/**
 * Cuerpo de POST/PUT (DocumentoDTO sin `documentoId` ni `estado`, que el
 * back-end ignora, ni `moduloDescri`, de solo lectura): solo el bloque del
 * módulo elegido; los demás en null (DocumentoServicio#validarBloques
 * rechaza los que sobran).
 */
export function aCuerpoDocumento(valores: DocumentoValidado) {
  // El esquema ya garantizó que es un módulo de documentos.
  const moduloId = valores.moduloId as ModuloDocumento
  const bloque = BLOQUE_DE_MODULO[moduloId]
  const { docuEgre, docuIngr } = valores
  return {
    documentoSupeId:
      valores.documentoSupeId === SIN_SUPERIOR ? null : valores.documentoSupeId,
    descri: valores.descri,
    numero: Number(valores.numero),
    contab: valores.contab,
    format: valores.format,
    copias: Number(valores.copias),
    enviaCorreo: valores.enviaCorreo,
    factor: valores.factor,
    moduloId,
    docuCaja: bloque === "docuCaja" ? valores.docuCaja : null,
    docuEgre:
      bloque === "docuEgre"
        ? {
            ...docuEgre,
            tipoComp: docuEgre.tipoComp.trim(),
            maximoRegi: Number(docuEgre.maximoRegi),
            forma2: textoOpcional(docuEgre.forma2.trim()),
            impresDesc: textoOpcional(docuEgre.impresDesc.trim()),
          }
        : null,
    docuIngr:
      bloque === "docuIngr"
        ? {
            ...docuIngr,
            forma2: docuIngr.forma2.trim(),
          }
        : null,
    docuMoviEgre: bloque === "docuMoviEgre" ? valores.docuMoviEgre : null,
    docuMoviIngr: bloque === "docuMoviIngr" ? valores.docuMoviIngr : null,
  }
}

/**
 * Código de Tabla4 del tipo de comprobante elegido: `tiposComprobante`
 * (valor = dimmId) y `codigosComprobante` (valor = código) comparten la
 * etiqueta "código - descripción" (DimmRepositorio#buscarCombo y
 * #buscarComboCodigos), y el código es único entre los activos (V17).
 */
export function codigoDeTipoComprobante(
  catalogos: Pick<
    CatalogosDocumentoDTO,
    "tiposComprobante" | "codigosComprobante"
  >,
  dimmId: number | null
): string | null {
  const etiqueta = catalogos.tiposComprobante.find(
    ({ valor }) => valor === dimmId
  )?.etiqueta
  if (etiqueta === undefined) {
    return null
  }
  return (
    catalogos.codigosComprobante.find((opcion) => opcion.etiqueta === etiqueta)
      ?.valor ?? null
  )
}

// Campos que acepta `ordenarPor` (DocumentoRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_DOCUMENTO = [
  "documentoId",
  "descri",
  "numero",
  "factor",
  "estado",
] as const

export type CampoOrdenDocumento = (typeof CAMPOS_ORDEN_DOCUMENTO)[number]

// Query params de GET /documentos (DocumentoControlador#buscar): `descri`
// por contenido, `moduloId` por el parámetro del módulo.
export const FILTROS_DOCUMENTO = ["descri", "moduloId", "estado"] as const

export type FiltroDocumento = (typeof FILTROS_DOCUMENTO)[number]
