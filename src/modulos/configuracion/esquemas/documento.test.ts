import { describe, expect, it } from "vitest"

import {
  aCuerpoDocumento,
  aFormularioDocumento,
  codigoDeTipoComprobante,
  esquemaDocumentoDTO,
  esquemaDocumentoFormulario,
  MODULO_DOCUMENTO,
  valoresDocumentoNuevo,
  type DocumentoFormulario,
  type DocumentoValidado,
} from "@/modulos/configuracion/esquemas/documento"

const comunes: DocumentoFormulario = {
  ...valoresDocumentoNuevo,
  descri: "Factura",
  numero: "1",
  format: "factura.jasper",
  copias: "1",
  factor: -1,
}

const egreso: DocumentoFormulario = {
  ...comunes,
  moduloId: MODULO_DOCUMENTO.EGRESO_VENTAS,
  docuEgre: {
    ...valoresDocumentoNuevo.docuEgre,
    dimmId: 40,
    tipoComp: "01",
    maximoRegi: "30",
    documeElec: "Factura",
    ambien: "1",
    tipoEmis: "1",
  },
}

function errores(valores: unknown) {
  const resultado = esquemaDocumentoFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

const validar = (valores: DocumentoFormulario): DocumentoValidado =>
  esquemaDocumentoFormulario.parse(valores)

describe("esquemaDocumentoFormulario", () => {
  it("acepta un documento de egreso válido", () => {
    expect(errores(egreso)).toEqual({})
  })

  it("replica los obligatorios de DocumentoDTO", () => {
    expect(errores({ ...valoresDocumentoNuevo, copias: "" })).toEqual({
      descri: "La descripción es obligatoria",
      numero: "El número es obligatorio",
      format: "El formato es obligatorio",
      copias: "El número de copias es obligatorio",
      factor: "El factor es obligatorio",
      moduloId: "El módulo del documento es obligatorio",
    })
  })

  it("replica longitudes y rangos de DocumentoDTO", () => {
    expect(
      errores({
        ...comunes,
        moduloId: MODULO_DOCUMENTO.CONTABILIDAD,
        descri: "x".repeat(101),
        numero: "0",
        format: "x".repeat(256),
        copias: "32768",
      })
    ).toEqual({
      descri: "La descripción no puede superar los 100 caracteres",
      numero: "El número debe ser mayor que cero",
      format: "El formato no puede superar los 255 caracteres",
      copias: "El número de copias no puede superar 32767",
    })
    expect(
      errores({
        ...comunes,
        moduloId: MODULO_DOCUMENTO.CONTABILIDAD,
        numero: "1.5",
      })
    ).toEqual({ numero: "El número debe ser un número entero" })
  })

  it("valida solo el bloque del módulo elegido, con su ruta", () => {
    expect(
      errores({
        ...comunes,
        moduloId: MODULO_DOCUMENTO.EGRESO_VENTAS,
        docuIngr: egreso.docuIngr,
      })
    ).toEqual({
      "docuEgre.dimmId": "El tipo de comprobante del SRI es obligatorio",
      "docuEgre.tipoComp": "El código de tipo de comprobante es obligatorio",
      "docuEgre.maximoRegi": "El máximo de registros es obligatorio",
      "docuEgre.documeElec": "El tipo de documento electrónico es obligatorio",
      "docuEgre.ambien": "El ambiente es obligatorio",
      "docuEgre.tipoEmis": "El tipo de emisión es obligatorio",
    })
    expect(
      errores({ ...comunes, moduloId: MODULO_DOCUMENTO.INGRESO_COMPRAS })
    ).toMatchObject({
      "docuIngr.tipoRete": "El tipo de retención es obligatorio",
      "docuIngr.codigoTipoCompRete":
        "El código de comprobante de retención es obligatorio",
      // Obligatorio en ingreso, opcional en egreso.
      "docuIngr.forma2": "El formato alternativo es obligatorio",
    })
    expect(
      errores({ ...comunes, moduloId: MODULO_DOCUMENTO.CUENTAS_POR_PAGAR })
    ).toEqual({
      "docuMoviIngr.tipo": "El tipo de movimiento es obligatorio",
    })
    // Los errores comunes no ocultan los del bloque (todos a la vez).
    expect(
      Object.keys(
        errores({
          ...valoresDocumentoNuevo,
          moduloId: MODULO_DOCUMENTO.CUENTAS_POR_COBRAR,
        })
      )
    ).toEqual(["descri", "numero", "format", "factor", "docuMoviEgre.tipo"])
    expect(errores({ ...comunes, moduloId: MODULO_DOCUMENTO.CAJA })).toEqual({})
    // Otro parámetro no tiene especialización (ModuloDocumento.TODOS).
    expect(errores({ ...comunes, moduloId: 6000 })).toEqual({
      moduloId: "El módulo indicado no es válido para documentos",
    })
    expect(
      errores({ ...comunes, moduloId: MODULO_DOCUMENTO.CONTABILIDAD })
    ).toEqual({})
  })
})

describe("aCuerpoDocumento", () => {
  it("envía solo el bloque del módulo, con enteros y opcionales en null", () => {
    expect(
      aCuerpoDocumento(
        validar({
          ...egreso,
          docuCaja: { abreCaja: true },
          docuEgre: { ...egreso.docuEgre, impresDesc: "  " },
        })
      )
    ).toEqual({
      documentoSupeId: null,
      descri: "Factura",
      numero: 1,
      contab: false,
      format: "factura.jasper",
      copias: 1,
      enviaCorreo: false,
      factor: -1,
      moduloId: MODULO_DOCUMENTO.EGRESO_VENTAS,
      docuCaja: null,
      docuEgre: {
        dimmId: 40,
        tipoComp: "01",
        maximoRegi: 30,
        generaAnex: false,
        generaCxc: false,
        generaImpu: false,
        afectaCaja: false,
        documeElec: "Factura",
        ambien: "1",
        tipoEmis: "1",
        forma2: null,
        impresDesc: null,
        imprimDire: false,
      },
      docuIngr: null,
      docuMoviEgre: null,
      docuMoviIngr: null,
    })
  })

  it("contabilidad no lleva bloque", () => {
    const cuerpo = aCuerpoDocumento(
      validar({
        ...comunes,
        moduloId: MODULO_DOCUMENTO.CONTABILIDAD,
        documentoSupeId: 7,
      })
    )
    expect(cuerpo).toMatchObject({
      moduloId: MODULO_DOCUMENTO.CONTABILIDAD,
      documentoSupeId: 7,
      docuCaja: null,
      docuEgre: null,
      docuIngr: null,
      docuMoviEgre: null,
      docuMoviIngr: null,
    })
  })
})

describe("aFormularioDocumento", () => {
  it("convierte el DTO y deja vacíos los bloques ausentes", () => {
    const dto = esquemaDocumentoDTO.parse({
      documentoId: 5,
      descri: "Factura",
      numero: 1,
      contab: true,
      format: "factura.jasper",
      copias: 2,
      enviaCorreo: true,
      factor: -1,
      estado: true,
      moduloId: 6352,
      moduloDescri: "EGRESO VENTAS",
      docuEgre: {
        dimmId: 40,
        tipoComp: "01",
        maximoRegi: 30,
        generaAnex: true,
        generaCxc: true,
        generaImpu: true,
        afectaCaja: true,
        documeElec: "Factura",
        ambien: "2",
        tipoEmis: "1",
        imprimDire: false,
      },
    })
    const valores = aFormularioDocumento(dto)
    expect(valores).toMatchObject({
      documentoSupeId: 0,
      numero: "1",
      copias: "2",
      moduloId: MODULO_DOCUMENTO.EGRESO_VENTAS,
      docuEgre: { maximoRegi: "30", forma2: "", impresDesc: "" },
      docuIngr: valoresDocumentoNuevo.docuIngr,
    })
    expect(errores(valores)).toEqual({})
  })

  it("un documento heredado sin módulo queda sin módulo", () => {
    const dto = esquemaDocumentoDTO.parse({
      documentoId: 9,
      descri: "Antiguo",
      numero: 1,
      contab: false,
      format: "x",
      copias: 0,
      enviaCorreo: false,
      factor: 0,
      estado: true,
    })
    expect(aFormularioDocumento(dto).moduloId).toBeNull()
  })
})

describe("codigoDeTipoComprobante", () => {
  const catalogos = {
    tiposComprobante: [
      { valor: 40, etiqueta: "01 - Factura" },
      { valor: 41, etiqueta: "04 - Nota de crédito" },
    ],
    codigosComprobante: [
      { valor: "01", etiqueta: "01 - Factura" },
      { valor: "04", etiqueta: "04 - Nota de crédito" },
    ],
  }

  it("devuelve el código del DIMM elegido", () => {
    expect(codigoDeTipoComprobante(catalogos, 41)).toBe("04")
  })

  it("sin elección o con un id desconocido devuelve null", () => {
    expect(codigoDeTipoComprobante(catalogos, null)).toBeNull()
    expect(codigoDeTipoComprobante(catalogos, 99)).toBeNull()
  })
})
