import { describe, expect, it } from "vitest"

import {
  aCuerpoCertificadoEmisor,
  aFormularioCertificadoEmisor,
  esquemaCertEmisDTO,
  esquemaCertificadoEmisorFormulario,
  valoresCertificadoEmisorNuevo,
} from "@/modulos/configuracion/esquemas/certificadoEmisor"

const validos = {
  ...valoresCertificadoEmisorNuevo,
  descri: "Security Data",
  certCn: "AUTORIDAD DE CERTIFICACION SUBCA-2 SECURITY DATA",
  certOu: "ENTIDAD DE CERTIFICACION DE INFORMACION",
  certO: "SECURITY DATA S.A. 2",
  certC: "EC",
  certOid: "1.3.6.1.4.1.37746.3.11",
  certOrganiIden: "2.5.4.97",
}

function errores(valores: unknown) {
  const resultado = esquemaCertificadoEmisorFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaCertificadoEmisorFormulario", () => {
  it("acepta un certificado emisor válido", () => {
    expect(errores(validos)).toEqual({})
    expect(errores({ ...validos, certC: "x".repeat(100) })).toEqual({})
  })

  it("replica los obligatorios de CertEmisDTO con sus mensajes", () => {
    expect(errores(valoresCertificadoEmisorNuevo)).toEqual({
      descri: "La descripción es obligatoria",
      certCn: "El nombre común (CN) es obligatorio",
      certOu: "La unidad organizacional (OU) es obligatoria",
      certO: "La organización (O) es obligatoria",
      certC: "El país (C) es obligatorio",
      certOid: "El OID es obligatorio",
      certOrganiIden: "El OID del identificador de organización es obligatorio",
    })
  })

  it("replica las longitudes de CertEmisDTO", () => {
    expect(errores({ ...validos, certOu: "x".repeat(101) })).toEqual({
      certOu:
        "La unidad organizacional (OU) no puede superar los 100 caracteres",
    })
    expect(
      errores({ ...validos, certOrganiIden: `2.${"5".repeat(23)}` })
    ).toEqual({
      certOrganiIden:
        "El OID del identificador de organización no puede superar los 24 caracteres",
    })
  })

  it("exige el OID del identificador de organización en notación con puntos", () => {
    const mensaje =
      "El OID del identificador de organización no tiene un formato válido (ej. 2.5.4.97)"
    for (const certOrganiIden of ["2", "3.5.4", "2.5.", "2.a.4", "2..4"]) {
      expect(errores({ ...validos, certOrganiIden })).toEqual({
        certOrganiIden: mensaje,
      })
    }
    expect(errores({ ...validos, certOrganiIden: "0.9" })).toEqual({})
  })
})

describe("aCuerpoCertificadoEmisor", () => {
  it("envía el CertEmisDTO completo sin id, con estado y sin espacios en los extremos", () => {
    const valores = esquemaCertificadoEmisorFormulario.parse({
      ...validos,
      descri: " Security Data ",
      estado: false,
    })
    // El PUT reemplaza el registro: `estado` es obligatorio y se aplica.
    expect(aCuerpoCertificadoEmisor(valores)).toEqual({
      ...validos,
      estado: false,
    })
  })
})

describe("esquemaCertEmisDTO", () => {
  it("valida la respuesta y la pasa al formulario", () => {
    const dto = esquemaCertEmisDTO.parse({
      certEmisId: 3,
      ...validos,
      estado: false,
    })
    expect(aFormularioCertificadoEmisor(dto)).toEqual({
      ...validos,
      estado: false,
    })
  })

  it("rechaza una respuesta sin estado", () => {
    const sinEstado: Partial<typeof validos> = { ...validos }
    delete sinEstado.estado
    expect(
      esquemaCertEmisDTO.safeParse({ certEmisId: 3, ...sinEstado }).success
    ).toBe(false)
  })
})
