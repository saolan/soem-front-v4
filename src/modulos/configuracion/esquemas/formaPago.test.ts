import { describe, expect, it } from "vitest"

import {
  aCuerpoFormaPago,
  aFormularioFormaPago,
  esquemaFormPagoDTO,
  esquemaFormPagoFormulario,
  valoresFormaPagoNueva,
} from "@/modulos/configuracion/esquemas/formaPago"

const validos = {
  ...valoresFormaPagoNueva,
  dimmId: 20,
  descri: "Contado",
  tipo: "FP",
  tipo2: "VN-CO",
  modulo: "Cajas-Ventas",
}

function errores(valores: unknown) {
  const resultado = esquemaFormPagoFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaFormPagoFormulario", () => {
  it("acepta una forma de pago válida, con o sin referencia", () => {
    expect(errores(validos)).toEqual({})
    expect(errores({ ...validos, refere: "x".repeat(32) })).toEqual({})
  })

  it("replica los obligatorios de FormPagoDTO", () => {
    expect(
      errores({
        ...valoresFormaPagoNueva,
        descri: " ",
      })
    ).toEqual({
      dimmId: "La forma de pago del SRI es obligatoria",
      descri: "La descripción es obligatoria",
      tipo: "El tipo es obligatorio",
      tipo2: "El tipo 2 es obligatorio",
      modulo: "El módulo es obligatorio",
    })
  })

  it("replica las longitudes de FormPagoDTO", () => {
    expect(
      errores({
        ...validos,
        descri: "x".repeat(101),
        refere: "x".repeat(33),
        tipo: "FPX",
        tipo2: "x".repeat(7),
        modulo: "x".repeat(16),
      })
    ).toEqual({
      descri: "La descripción no puede superar los 100 caracteres",
      refere: "La referencia no puede superar los 32 caracteres",
      tipo: "El tipo no puede superar los 2 caracteres",
      tipo2: "El tipo 2 no puede superar los 6 caracteres",
      modulo: "El módulo no puede superar los 15 caracteres",
    })
  })
})

describe("aCuerpoFormaPago", () => {
  it("envía el FormPagoDTO sin id ni estado, con los textos sin espacios", () => {
    const valores = esquemaFormPagoFormulario.parse({
      ...validos,
      descri: " Contado ",
      refere: " REF-1 ",
      estado: false,
    })
    expect(aCuerpoFormaPago(valores)).toEqual({
      dimmId: 20,
      descri: "Contado",
      refere: "REF-1",
      tipo: "FP",
      tipo2: "VN-CO",
      modulo: "Cajas-Ventas",
    })
  })

  it("una referencia vacía o en blanco viaja como null", () => {
    expect(
      aCuerpoFormaPago(esquemaFormPagoFormulario.parse({ ...validos })).refere
    ).toBeNull()
    expect(
      aCuerpoFormaPago(
        esquemaFormPagoFormulario.parse({ ...validos, refere: "   " })
      ).refere
    ).toBeNull()
  })
})

describe("esquemaFormPagoDTO", () => {
  it("acepta la respuesta sin referencia (JSON-B omite los null)", () => {
    const dto = esquemaFormPagoDTO.parse({
      formPagoId: 4,
      dimmId: 20,
      descri: "Contado",
      tipo: "FP",
      tipo2: "VN-CO",
      modulo: "Cajas-Ventas",
      estado: true,
    })
    expect(aFormularioFormaPago(dto)).toEqual({
      dimmId: 20,
      descri: "Contado",
      refere: "",
      tipo: "FP",
      tipo2: "VN-CO",
      modulo: "Cajas-Ventas",
      estado: true,
    })
  })
})
