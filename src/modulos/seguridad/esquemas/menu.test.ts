import { describe, expect, it } from "vitest"

import {
  aCuerpoMenu,
  aFormularioMenu,
  esquemaMenuDTO,
  esquemaMenuFormulario,
  SIN_MENU_SUPERIOR,
  valoresMenuNuevo,
} from "@/modulos/seguridad/esquemas/menu"

const pagina = {
  ...valoresMenuNuevo,
  menuSupeId: 2,
  descri: "Bodegas",
  paginaRuta: "/configuracion/bodegas",
}

const grupo = {
  ...valoresMenuNuevo,
  descri: "Configuración",
  detall: false,
  paginaRuta: "",
}

function errores(valores: unknown) {
  const resultado = esquemaMenuFormulario.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(
        resultado.error.issues.map((i) => [i.path.join("."), i.message])
      )
}

describe("esquemaMenuFormulario", () => {
  it("acepta una página y un grupo válidos", () => {
    expect(errores(pagina)).toEqual({})
    expect(errores(grupo)).toEqual({})
    expect(errores({ ...pagina, paginaRuta: "/a/b-2/c" })).toEqual({})
  })

  it("replica el obligatorio y la longitud de la descripción", () => {
    expect(errores({ ...pagina, descri: " " })).toEqual({
      descri: "La descripción es obligatoria",
    })
    expect(errores({ ...pagina, descri: "x".repeat(101) })).toEqual({
      descri: "La descripción no puede superar los 100 caracteres",
    })
  })

  it("exige la ruta en una página, aunque falle otro campo", () => {
    expect(errores({ ...pagina, descri: "", paginaRuta: "  " })).toEqual({
      descri: "La descripción es obligatoria",
      paginaRuta: "La ruta es obligatoria en una página",
    })
  })

  it("replica el @Pattern y la longitud de la ruta", () => {
    const mensaje =
      "La ruta debe iniciar con '/' y contener solo minúsculas, números, '-' y '/'"
    for (const paginaRuta of ["configuracion", "/Bodegas", "/a_b", "/a b"]) {
      expect(errores({ ...pagina, paginaRuta })).toEqual({
        paginaRuta: mensaje,
      })
    }
    expect(errores({ ...pagina, paginaRuta: `/${"a".repeat(255)}` })).toEqual({
      paginaRuta: "La ruta no puede superar los 255 caracteres",
    })
  })

  it("en un grupo ignora la ruta", () => {
    expect(errores({ ...grupo, paginaRuta: "no valida" })).toEqual({})
  })
})

describe("aCuerpoMenu", () => {
  it("envía el MenuDTO completo sin id y con la ruta sin espacios", () => {
    const valores = esquemaMenuFormulario.parse({
      ...pagina,
      paginaRuta: " /configuracion/bodegas ",
      estado: false,
    })
    expect(aCuerpoMenu(valores)).toEqual({
      menuSupeId: 2,
      descri: "Bodegas",
      paginaRuta: "/configuracion/bodegas",
      detall: true,
      estado: false,
    })
  })

  it("un menú raíz envía menuSupeId null y un grupo paginaRuta null", () => {
    const valores = esquemaMenuFormulario.parse({
      ...grupo,
      paginaRuta: "/quedo/escrita",
    })
    expect(aCuerpoMenu(valores)).toEqual({
      menuSupeId: null,
      descri: "Configuración",
      paginaRuta: null,
      detall: false,
      estado: true,
    })
  })
})

describe("esquemaMenuDTO", () => {
  it("acepta un grupo raíz sin menuSupeId ni paginaRuta (JSON-B omite null)", () => {
    const dto = esquemaMenuDTO.parse({
      menuId: 10,
      descri: "Configuración",
      detall: false,
      estado: true,
    })
    expect(aFormularioMenu(dto)).toEqual({
      menuSupeId: SIN_MENU_SUPERIOR,
      descri: "Configuración",
      detall: false,
      paginaRuta: "",
      estado: true,
    })
  })

  it("rechaza una respuesta sin detall", () => {
    expect(
      esquemaMenuDTO.safeParse({ menuId: 10, descri: "X", estado: true })
        .success
    ).toBe(false)
  })
})
