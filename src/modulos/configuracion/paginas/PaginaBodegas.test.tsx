import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaBodegas } from "@/modulos/configuracion/paginas/PaginaBodegas"

const bodega = {
  bodegaId: 2,
  descri: "Bodega central",
  estado: true,
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

function renderizar(permisos: string[], url = "/configuracion/bodegas") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/bodegas",
        element: (
          <>
            <PaginaBodegas />
            <Ubicacion />
          </>
        ),
      },
      { path: "/configuracion/bodegas/:bodegaId", element: <Ubicacion /> },
    ],
  })
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

describe("PaginaBodegas", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 200, {
            mensaje: "Bodega eliminada correctamente",
          })
        : respuestaApi([bodega], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/bodegas?pagina=2&descri=cen")

    expect(await screen.findAllByText("Bodega central")).toHaveLength(2)
    expect(urls()[0]).toBe(
      "/api/v1/bodegas?pagina=2&tamanio=20&ordenarPor=descri&direccion=asc&descri=cen"
    )
  })

  it("ordena por Estado en el servidor", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de bodegas",
    })

    await usuario.click(within(tabla).getByRole("button", { name: /Estado/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/bodegas?ordenarPor=estado&direccion=asc"
    )
    await vi.waitFor(() =>
      expect(urls().at(-1)).toContain("ordenarPor=estado&direccion=asc")
    )
  })

  it("aplica los filtros al buscar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Descripción"), "central")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/bodegas?descri=central"
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodega central")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Bodega central",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    expect(dialogo.textContent).toContain(
      "quedará en estado Inactivo y los roles perderán el acceso a ella"
    )
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/bodegas/2" && init?.method === "DELETE"
        )
      ).toBe(true)
    )
  })

  it("al fallar la eliminación avisa el mensaje y el detalle del API", async () => {
    const errorToast = vi.spyOn(toast, "error")
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 404, {
            mensaje: "Recurso no encontrado",
            errores: [
              { campo: null, detalle: "No se encontró la bodega solicitada" },
            ],
          })
        : respuestaApi([bodega], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodega central")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Bodega central",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith("Recurso no encontrado", {
        description: "No se encontró la bodega solicitada",
      })
    )
    errorToast.mockRestore()
  })

  it("una bodega inactiva se reactiva con PUT /activar, sin cuerpo", async () => {
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "PUT"
        ? respuestaApi(bodega, 200, {
            mensaje: "Bodega activada correctamente",
          })
        : respuestaApi([{ ...bodega, estado: false }], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Bodega central")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Bodega central" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Bodega central" })
    )

    await vi.waitFor(() => {
      const put = fetchSimulado.mock.calls.find(
        ([, init]) => init?.method === "PUT"
      )
      expect(String(put?.[0])).toBe("/api/v1/bodegas/2/activar")
      expect(put?.[1]?.body).toBeUndefined()
    })
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText("Bodega central")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Bodega central" })
    ).toBeTruthy()
  })
})
