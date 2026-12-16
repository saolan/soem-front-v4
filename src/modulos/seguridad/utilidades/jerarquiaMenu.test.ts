import { describe, expect, it } from "vitest"

import type { MenuNodoDTO } from "@/modulos/seguridad/esquemas/menu"
import {
  alturaNodoMenu,
  buscarNodoMenu,
  etiquetaGrupoMenu,
  gruposDelArbol,
  superioresPermitidos,
} from "@/modulos/seguridad/utilidades/jerarquiaMenu"

const nodo = (
  menuId: number,
  descri: string,
  hijos: MenuNodoDTO[] = [],
  extra: Partial<MenuNodoDTO> = {}
): MenuNodoDTO => ({
  menuId,
  descri,
  detall: false,
  estado: true,
  hijos,
  ...extra,
})

const pagina = (menuId: number, descri: string, paginaRuta: string) =>
  nodo(menuId, descri, [], { detall: true, paginaRuta })

// Seguridad › Mantenimientos › Menús (3 niveles), Configuración › Bodegas y
// un grupo raíz inactivo sin hijos.
const arbol: MenuNodoDTO[] = [
  nodo(1, "Seguridad", [
    nodo(2, "Mantenimientos", [pagina(3, "Menús", "/seguridad/menus")]),
  ]),
  nodo(10, "Configuración", [pagina(11, "Bodegas", "/configuracion/bodegas")]),
  nodo(20, "Reportes", [], { estado: false }),
]

const ids = (grupos: { menuId: number }[]) => grupos.map((g) => g.menuId)

describe("gruposDelArbol", () => {
  it("lista solo los grupos con su camino y nivel", () => {
    expect(gruposDelArbol(arbol)).toEqual([
      { menuId: 1, etiqueta: "Seguridad", estado: true, profundidad: 1 },
      {
        menuId: 2,
        etiqueta: "Seguridad › Mantenimientos",
        estado: true,
        profundidad: 2,
      },
      { menuId: 10, etiqueta: "Configuración", estado: true, profundidad: 1 },
      { menuId: 20, etiqueta: "Reportes", estado: false, profundidad: 1 },
    ])
  })
})

describe("buscarNodoMenu y alturaNodoMenu", () => {
  it("encuentra nodos anidados y mide su subárbol", () => {
    expect(buscarNodoMenu(arbol, 3)?.descri).toBe("Menús")
    expect(buscarNodoMenu(arbol, 99)).toBeNull()
    expect(alturaNodoMenu(arbol[0])).toBe(3)
    expect(alturaNodoMenu(arbol[2])).toBe(1)
  })
})

describe("superioresPermitidos", () => {
  it("en el alta ofrece todos los grupos (el nuevo menú queda en nivel 2 o 3)", () => {
    expect(ids(superioresPermitidos(arbol, null))).toEqual([1, 2, 10, 20])
  })

  it("excluye el propio menú y sus submenús", () => {
    expect(ids(superioresPermitidos(arbol, 10))).not.toContain(10)
  })

  it("no ofrece grupos donde el subárbol pasaría de 3 niveles", () => {
    // Mantenimientos tiene 2 niveles: solo cabe bajo un grupo raíz.
    expect(ids(superioresPermitidos(arbol, 2))).toEqual([1, 10, 20])
    // Seguridad tiene 3 niveles: solo puede ser raíz.
    expect(superioresPermitidos(arbol, 1)).toEqual([])
  })
})

describe("etiquetaGrupoMenu", () => {
  it("marca los grupos inactivos", () => {
    const [, , , reportes] = gruposDelArbol(arbol)
    expect(etiquetaGrupoMenu(reportes)).toBe("Reportes (inactivo)")
  })
})
