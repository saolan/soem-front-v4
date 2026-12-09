import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaParametros } from "@/modulos/configuracion/paginas/PaginaParametros"

const parametro = {
  parametroId: 5,
  codigo: "TIPO_CLIENTE",
  descri: "Mayorista",
  estado: true,
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

function renderizar(permisos: string[], url = "/configuracion/parametros") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/parametros",
        element: (
          <>
            <PaginaParametros />
            <Ubicacion />
          </>
        ),
      },
      {
        path: "/configuracion/parametros/:parametroId",
        element: <Ubicacion />,
      },
    ],
  })
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

describe("PaginaParametros", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 200, {
            mensaje: "Parámetro eliminado correctamente",
          })
        : respuestaApi([parametro], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/parametros?pagina=2&descri=may")

    expect(await screen.findAllByText("Mayorista")).toHaveLength(2)
    expect(urls()[0]).toBe(
      "/api/v1/parametros?pagina=2&tamanio=20&ordenarPor=descri&direccion=asc&descri=may"
    )
  })

  it("muestra el código de cada parámetro", async () => {
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de parámetros",
    })

    expect(await within(tabla).findByText("TIPO_CLIENTE")).toBeTruthy()
  })

  it("ordena por Código en el servidor", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de parámetros",
    })

    await usuario.click(within(tabla).getByRole("button", { name: /Código/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/parametros?ordenarPor=codigo&direccion=asc"
    )
    await vi.waitFor(() =>
      expect(urls().at(-1)).toContain("ordenarPor=codigo&direccion=asc")
    )
  })

  it("aplica los filtros al buscar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Código"), "TIPO")
    await usuario.type(screen.getByLabelText("Descripción"), "Mayo")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/parametros?codigo=TIPO&descri=Mayo"
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Mayorista")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Mayorista",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    expect(dialogo.textContent).toContain(
      "quedará en estado Inactivo y dejará de ofrecerse para seleccionar"
    )
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/parametros/5" && init?.method === "DELETE"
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
              {
                campo: null,
                detalle: "No se encontró el parámetro solicitado",
              },
            ],
          })
        : respuestaApi([parametro], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Mayorista")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Mayorista",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith("Recurso no encontrado", {
        description: "No se encontró el parámetro solicitado",
      })
    )
    errorToast.mockRestore()
  })

  it("un parámetro inactivo se reactiva con PUT /activar, sin cuerpo", async () => {
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "PUT"
        ? respuestaApi(parametro, 200, {
            mensaje: "Parámetro activado correctamente",
          })
        : respuestaApi([{ ...parametro, estado: false }], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Mayorista")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Mayorista" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Mayorista" })
    )

    await vi.waitFor(() => {
      const put = fetchSimulado.mock.calls.find(
        ([, init]) => init?.method === "PUT"
      )
      expect(String(put?.[0])).toBe("/api/v1/parametros/5/activar")
      expect(put?.[1]?.body).toBeUndefined()
    })
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText("Mayorista")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Mayorista" })
    ).toBeTruthy()
  })
})
