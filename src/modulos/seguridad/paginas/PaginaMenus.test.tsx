import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaMenus } from "@/modulos/seguridad/paginas/PaginaMenus"

const bodegas = {
  menuId: 11,
  menuSupeId: 10,
  descri: "Bodegas",
  paginaRuta: "/configuracion/bodegas",
  detall: true,
  estado: true,
}

// Grupo raíz: JSON-B omite menuSupeId y paginaRuta.
const configuracion = {
  menuId: 10,
  descri: "Configuración",
  detall: false,
  estado: true,
}

const arbol = [
  {
    ...configuracion,
    hijos: [{ ...bodegas, hijos: [] }],
  },
]

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 2,
  totalPaginas: 1,
}

const RUTA = "/seguridad/menus"

const TODOS = [
  "seguridad-crud:buscar",
  "seguridad-crud:crear",
  "seguridad-crud:modificar",
  "seguridad-crud:eliminar",
]

function renderizar(permisos: string[], url = RUTA) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: RUTA,
        element: (
          <>
            <PaginaMenus />
            <Ubicacion />
          </>
        ),
      },
      { path: `${RUTA}/:menuId`, element: <Ubicacion /> },
    ],
  })
}

describe("PaginaMenus", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /** Responde el árbol y el listado; `otras` atiende el resto. */
  const responder = (
    filas: unknown[],
    otras?: (init?: RequestInit) => Response
  ) =>
    fetchSimulado.mockImplementation(async (url, init) =>
      String(url) === "/api/v1/menus/arbol"
        ? respuestaApi(arbol)
        : (init?.method ?? "GET") === "GET"
          ? respuestaApi(filas, 200, { paginacion })
          : (otras?.(init) ?? respuestaApi(null))
    )

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    responder([configuracion, bodegas], () =>
      respuestaApi(null, 200, { mensaje: "Menú eliminado correctamente" })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, `${RUTA}?pagina=2&menuSupeId=10`)

    expect(await screen.findAllByText("Bodegas")).toHaveLength(2)
    expect(urls()).toContain(
      "/api/v1/menus?pagina=2&tamanio=20&ordenarPor=menuId&direccion=asc&menuSupeId=10"
    )
  })

  it("muestra el camino del menú superior, el tipo y la ruta", async () => {
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", { name: "Listado de menús" })
    const fila = (texto: string) =>
      within(tabla)
        .getAllByRole("row")
        .find((f) => f.textContent?.includes(texto))?.textContent ?? ""

    // El camino del superior llega con el árbol, después del listado.
    await vi.waitFor(() =>
      expect(fila("/configuracion/bodegas")).toContain("Configuración")
    )
    expect(fila("/configuracion/bodegas")).toContain("Página")
    expect(fila("Grupo")).toContain("Ninguno")
  })

  it("filtra por menú superior con los grupos del árbol", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.click(screen.getByLabelText("Menú superior"))
    await usuario.click(
      await screen.findByRole("option", { name: "Configuración" })
    )
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      `${RUTA}?menuSupeId=10`
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodegas")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Bodegas",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    expect(dialogo.textContent).toContain("también se ocultan sus submenús")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/menus/11" && init?.method === "DELETE"
        )
      ).toBe(true)
    )
  })

  it("al fallar la eliminación avisa el mensaje y el detalle del API", async () => {
    const errorToast = vi.spyOn(toast, "error")
    responder([bodegas], () =>
      respuestaApi(null, 404, {
        mensaje: "Recurso no encontrado",
        errores: [
          { campo: null, detalle: "No se encontró el menú solicitado" },
        ],
      })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodegas")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Bodegas",
      })
    )
    await usuario.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Eliminar",
      })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith("Recurso no encontrado", {
        description: "No se encontró el menú solicitado",
      })
    )
    errorToast.mockRestore()
  })

  it("uno inactivo se reactiva con el PUT del registro completo", async () => {
    responder([{ ...bodegas, estado: false }], () =>
      respuestaApi(bodegas, 200, { mensaje: "Menú modificado correctamente" })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodegas")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Bodegas" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Bodegas" })
    )

    await vi.waitFor(() => {
      const put = fetchSimulado.mock.calls.find(
        ([, init]) => init?.method === "PUT"
      )
      expect(String(put?.[0])).toBe("/api/v1/menus/11")
      expect(JSON.parse(String(put?.[1]?.body))).toEqual({
        menuSupeId: 10,
        descri: "Bodegas",
        paginaRuta: "/configuracion/bodegas",
        detall: true,
        estado: true,
      })
    })
  })

  it("sin permiso de modificar no ofrece reactivar", async () => {
    responder([{ ...bodegas, estado: false }])
    renderizar(["seguridad-crud:buscar", "seguridad-crud:eliminar"])
    await screen.findAllByText("Bodegas")

    expect(
      within(screen.getByRole("table")).queryByRole("button", {
        name: /Activar/,
      })
    ).toBeNull()
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["seguridad-crud:buscar"])
    await screen.findAllByText("Bodegas")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Bodegas" })
    ).toBeTruthy()
  })
})
