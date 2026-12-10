import { describe, expect, it } from "vitest"

import {
  aCuerpoDimm,
  aFormularioDimm,
  esquemaDimmDTO,
  esquemaDimmFormulario,
  valoresDimmNuevo,
} from "@/modulos/configuracion/esquemas/dimm"

const validos = {
  ...valoresDimmNuevo,
  dimmId: "301",
  tablaRefe: "Tabla13",
  tablaDesc: "Formas de pago",
  codigo: "01",
  descri: "Sin utilización del sistema financiero",
  porcen: "0",
  factor: 0,
}

function errores(valores: unknown) {
  const resultado = esquemaDimmFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaDimmFormulario", () => {
  it("acepta un registro válido", () => {
    expect(errores(validos)).toEqual({})
  })

  it("replica los obligatorios de DimmDTO", () => {
    expect(errores({ ...valoresDimmNuevo, porcen: "" })).toEqual({
      dimmId: "El identificador es obligatorio",
      tablaRefe: "La tabla de referencia es obligatoria",
      tablaDesc: "La descripción de la tabla es obligatoria",
      codigo: "El código es obligatorio",
      descri: "La descripción es obligatoria",
      porcen: "El porcentaje es obligatorio",
      factor: "El factor es obligatorio",
    })
  })

  it("replica las longitudes de DimmDTO", () => {
    expect(
      errores({
        ...validos,
        tablaRefe: "x".repeat(33),
        tablaDesc: "x".repeat(101),
        codigo: "x".repeat(33),
        descri: "x".repeat(256),
      })
    ).toEqual({
      tablaRefe: "La tabla de referencia no puede superar los 32 caracteres",
      tablaDesc:
        "La descripción de la tabla no puede superar los 100 caracteres",
      codigo: "El código no puede superar los 32 caracteres",
      descri: "La descripción no puede superar los 255 caracteres",
    })
    expect(errores({ ...validos, descri: "x".repeat(255) })).toEqual({})
  })

  it("identificador: entero positivo dentro de un Integer", () => {
    expect(errores({ ...validos, dimmId: "2147483647" })).toEqual({})
    expect(errores({ ...validos, dimmId: "0" })).toEqual({
      dimmId: "El identificador debe ser mayor que cero",
    })
    for (const dimmId of ["-1", "1.5", "abc"]) {
      expect(errores({ ...validos, dimmId })).toEqual({
        dimmId: "El identificador debe ser un número entero",
      })
    }
    expect(errores({ ...validos, dimmId: "2147483648" })).toEqual({
      dimmId: "El identificador no puede superar 2147483647",
    })
  })

  it("porcentaje: entre 0 y 100 con hasta 4 decimales", () => {
    for (const porcen of ["0", "15", "12.5", "99.9999", "100", "100.0000"]) {
      expect(errores({ ...validos, porcen })).toEqual({})
    }
    expect(errores({ ...validos, porcen: "-1" })).toEqual({
      porcen: "El porcentaje no puede ser negativo",
    })
    expect(errores({ ...validos, porcen: "1.12345" })).toEqual({
      porcen: "El porcentaje admite hasta 4 decimales",
    })
    for (const porcen of ["100.0001", "101", "1000"]) {
      expect(errores({ ...validos, porcen })).toEqual({
        porcen: "El porcentaje no puede superar 100",
      })
    }
    for (const porcen of ["1,5", "abc", "1e2"]) {
      expect(errores({ ...validos, porcen })).toEqual({
        porcen: "El porcentaje debe ser un número con punto decimal",
      })
    }
  })

  it("vigencia: hasta no anterior a desde", () => {
    expect(
      errores({ ...validos, desde: "2024-01-01", hasta: "2024-01-01" })
    ).toEqual({})
    expect(errores({ ...validos, desde: "", hasta: "2020-01-01" })).toEqual({})
    expect(
      errores({ ...validos, desde: "2024-02-01", hasta: "2024-01-31" })
    ).toEqual({
      hasta: "La fecha hasta no puede ser anterior a la fecha desde",
    })
  })
})

describe("aCuerpoDimm", () => {
  it("envía el DimmDTO sin estado, con el id numérico y sin vigencia como null", () => {
    const valores = esquemaDimmFormulario.parse({
      ...validos,
      codigo: " 01 ",
      porcen: " 12.5 ",
      estado: false,
    })
    expect(aCuerpoDimm(valores)).toEqual({
      dimmId: 301,
      dimmSupeId: null,
      tablaRefe: "Tabla13",
      tablaDesc: "Formas de pago",
      codigo: "01",
      descri: "Sin utilización del sistema financiero",
      porcen: "12.5",
      factor: 0,
      desde: null,
      hasta: null,
    })
  })

  it("envía el superior y la vigencia elegidos", () => {
    const valores = esquemaDimmFormulario.parse({
      ...validos,
      tablaSupe: "Tabla4",
      dimmSupeId: 40,
      desde: "2024-01-01",
      hasta: "2024-12-31",
    })
    expect(aCuerpoDimm(valores)).toMatchObject({
      dimmSupeId: 40,
      desde: "2024-01-01",
      hasta: "2024-12-31",
    })
    // La tabla del superior es solo de la pantalla.
    expect(aCuerpoDimm(valores)).not.toHaveProperty("tablaSupe")
  })
})

describe("esquemaDimmDTO", () => {
  it("acepta la respuesta sin superior ni vigencia (JSON-B omite los null)", () => {
    const dto = esquemaDimmDTO.parse({
      dimmId: 301,
      tablaRefe: "Tabla13",
      tablaDesc: "Formas de pago",
      codigo: "01",
      descri: "Sin utilización del sistema financiero",
      porcen: "0",
      factor: 0,
      estado: true,
    })
    expect(aFormularioDimm(dto, null)).toEqual({
      ...validos,
      tablaSupe: "",
      dimmSupeId: null,
      desde: "",
      hasta: "",
      estado: true,
    })
  })

  it("rechaza el porcentaje como número JSON (BigDecimal viaja como string)", () => {
    expect(
      esquemaDimmDTO.safeParse({
        dimmId: 301,
        tablaRefe: "Tabla13",
        tablaDesc: "Formas de pago",
        codigo: "01",
        descri: "x",
        porcen: 15,
        factor: 1,
        estado: true,
      }).success
    ).toBe(false)
  })
})
