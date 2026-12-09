import { describe, expect, it } from "vitest"

import {
  aCuerpoParametro,
  aFormularioParametro,
  esquemaParametroDTO,
  esquemaParametroFormulario,
  valoresParametroNuevo,
} from "@/modulos/configuracion/esquemas/parametro"

const validos = {
  ...valoresParametroNuevo,
  codigo: "TIPO_CLIENTE",
  descri: "Mayorista",
}

function errores(valores: unknown) {
  const resultado = esquemaParametroFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaParametroFormulario", () => {
  it("acepta un parámetro válido", () => {
    expect(errores(validos)).toEqual({})
  })

  it("replica los obligatorios y longitudes de ParametroDTO", () => {
    expect(errores({ ...validos, codigo: " ", descri: "" })).toEqual({
      codigo: "El código es obligatorio",
      descri: "La descripción es obligatoria",
    })
    expect(
      errores({ ...validos, codigo: "x".repeat(33), descri: "x".repeat(101) })
    ).toEqual({
      codigo: "El código no puede superar los 32 caracteres",
      descri: "La descripción no puede superar los 100 caracteres",
    })
  })
})

describe("aCuerpoParametro", () => {
  it("envía el ParametroDTO sin id ni estado y sin espacios en los extremos", () => {
    const valores = esquemaParametroFormulario.parse({
      codigo: " TIPO_CLIENTE ",
      descri: " Mayorista ",
      estado: false,
    })
    // `estado` es de solo lectura en la API (DELETE y PUT /activar).
    expect(aCuerpoParametro(valores)).toEqual({
      codigo: "TIPO_CLIENTE",
      descri: "Mayorista",
    })
  })
})

describe("esquemaParametroDTO", () => {
  it("valida la respuesta y la pasa al formulario", () => {
    const dto = esquemaParametroDTO.parse({
      parametroId: 5,
      codigo: "TIPO_CLIENTE",
      descri: "Mayorista",
      estado: false,
    })
    expect(aFormularioParametro(dto)).toEqual({
      codigo: "TIPO_CLIENTE",
      descri: "Mayorista",
      estado: false,
    })
  })
})
