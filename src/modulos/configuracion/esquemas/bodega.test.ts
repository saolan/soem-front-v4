import { describe, expect, it } from "vitest"

import {
  aCuerpoBodega,
  aFormularioBodega,
  esquemaBodegaDTO,
  esquemaBodegaFormulario,
  valoresBodegaNueva,
} from "@/modulos/configuracion/esquemas/bodega"

const validos = { ...valoresBodegaNueva, descri: "Bodega central" }

function errores(valores: unknown) {
  const resultado = esquemaBodegaFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaBodegaFormulario", () => {
  it("acepta una bodega válida", () => {
    expect(errores(validos)).toEqual({})
    expect(errores({ ...validos, descri: "x".repeat(100) })).toEqual({})
  })

  it("replica el obligatorio y la longitud de BodegaDTO", () => {
    expect(errores({ ...validos, descri: "  " })).toEqual({
      descri: "La descripción es obligatoria",
    })
    expect(errores({ ...validos, descri: "x".repeat(101) })).toEqual({
      descri: "La descripción no puede superar los 100 caracteres",
    })
  })
})

describe("aCuerpoBodega", () => {
  it("envía el BodegaDTO sin id ni estado y sin espacios en los extremos", () => {
    const valores = esquemaBodegaFormulario.parse({
      descri: " Bodega central ",
      estado: false,
    })
    // `estado` es de solo lectura en la API (DELETE y PUT /activar).
    expect(aCuerpoBodega(valores)).toEqual({ descri: "Bodega central" })
  })
})

describe("esquemaBodegaDTO", () => {
  it("valida la respuesta y la pasa al formulario", () => {
    const dto = esquemaBodegaDTO.parse({
      bodegaId: 2,
      descri: "Bodega central",
      estado: false,
    })
    expect(aFormularioBodega(dto)).toEqual({
      descri: "Bodega central",
      estado: false,
    })
  })

  it("rechaza una respuesta sin estado", () => {
    expect(
      esquemaBodegaDTO.safeParse({ bodegaId: 2, descri: "Bodega central" })
        .success
    ).toBe(false)
  })
})
