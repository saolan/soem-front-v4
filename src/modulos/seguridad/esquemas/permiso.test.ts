import { describe, expect, it } from "vitest"

import {
  aCuerpoPermiso,
  aFormularioPermiso,
  esquemaPermisoDTO,
  esquemaPermisoFormulario,
  etiquetaAccion,
  valoresPermisoNuevo,
} from "@/modulos/seguridad/esquemas/permiso"

const valido = {
  ...valoresPermisoNuevo,
  descri: "Buscar en caja",
  recurso: "caja-crud",
  accion: "BUSCAR",
}

function errores(valores: unknown) {
  const resultado = esquemaPermisoFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaPermisoFormulario", () => {
  it("acepta un permiso válido", () => {
    expect(errores(valido)).toEqual({})
    expect(errores({ ...valido, recurso: "seguridad2-crud" })).toEqual({})
  })

  it("exige descripción, recurso y acción con los mensajes del DTO", () => {
    expect(errores(valoresPermisoNuevo)).toEqual({
      descri: "La descripción es obligatoria",
      recurso: "El recurso es obligatorio",
      accion: "La acción es obligatoria",
    })
  })

  it("valida el formato del recurso (@Pattern)", () => {
    const mensaje =
      "El recurso solo admite minúsculas y números separados por '-'"
    for (const recurso of ["Caja", "caja_crud", "caja--crud", "-caja", "a b"]) {
      expect(errores({ ...valido, recurso })).toEqual({ recurso: mensaje })
    }
  })

  it("limita las longitudes (@Size)", () => {
    expect(errores({ ...valido, descri: "a".repeat(101) })).toEqual({
      descri: "La descripción no puede superar los 100 caracteres",
    })
    expect(errores({ ...valido, recurso: "a".repeat(101) })).toEqual({
      recurso: "El recurso no puede superar los 100 caracteres",
    })
  })

  it("rechaza una acción fuera del enum", () => {
    expect(errores({ ...valido, accion: "BORRAR" })).toEqual({
      accion: "La acción es obligatoria",
    })
  })
})

describe("conversiones", () => {
  it("el DTO sin valor (omitido por JSON-B) es válido y el formulario no lo edita", () => {
    const dto = esquemaPermisoDTO.parse({
      permisoId: 7000,
      descri: "Buscar",
      recurso: "seguridad-crud",
      accion: "BUSCAR",
    })
    expect(aFormularioPermiso({ ...dto, valor: "12.5" })).toEqual({
      descri: "Buscar",
      recurso: "seguridad-crud",
      accion: "BUSCAR",
    })
  })

  it("el cuerpo envía el registro completo; sin valor guardado va null", () => {
    const validado = esquemaPermisoFormulario.parse({
      ...valido,
      descri: "  Buscar en caja ",
    })
    expect(aCuerpoPermiso(validado)).toEqual({
      descri: "Buscar en caja",
      recurso: "caja-crud",
      accion: "BUSCAR",
      valor: null,
    })
    // En la edición se reenvía el valor guardado.
    expect(aCuerpoPermiso(validado, "1.5").valor).toBe("1.5")
  })

  it("muestra la acción con mayúscula inicial", () => {
    expect(etiquetaAccion("DESPROCESAR")).toBe("Desprocesar")
  })
})
