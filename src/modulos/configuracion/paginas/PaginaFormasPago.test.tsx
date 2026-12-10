import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaFormasPago } from "@/modulos/configuracion/paginas/PaginaFormasPago"

const formaPago = {
  formPagoId: 4,
  dimmId: 20,
  descri: "Contado",
  refere: "REF-1",
  tipo: "FP",
  tipo2: "VN-CO",
  modulo: "Cajas-Ventas",
  estado: true,
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

function renderizar(permisos: string[], url = "/configuracion/formas-pago") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/formas-pago",
        element: (
          <>
            <PaginaFormasPago />
            <Ubicacion />
          </>
        ),
      },
      {
        path: "/configuracion/formas-pago/:formPagoId",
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

describe("PaginaFormasPago", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 200, {
            mensaje: "Forma de pago eliminada correctamente",
          })
        : respuestaApi([formaPago], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/formas-pago?pagina=2&modulo=Compras")

    expect(await screen.findAllByText("Contado")).toHaveLength(2)
    expect(urls()[0]).toBe(
      "/api/v1/formas-pago?pagina=2&tamanio=20&ordenarPor=descri&direccion=asc&modulo=Compras"
    )
  })

  it("muestra módulo, tipos y referencia", async () => {
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de formas de pago",
    })

    expect(await within(tabla).findByText("Cajas-Ventas")).toBeTruthy()
    expect(within(tabla).getByText("FP")).toBeTruthy()
    expect(within(tabla).getByText("VN-CO")).toBeTruthy()
    expect(within(tabla).getByText("REF-1")).toBeTruthy()
  })

  it("ordena por Módulo en el servidor", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table")

    await usuario.click(within(tabla).getByRole("button", { name: /Módulo/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/formas-pago?ordenarPor=modulo&direccion=asc"
    )
    await vi.waitFor(() =>
      expect(urls().at(-1)).toContain("ordenarPor=modulo&direccion=asc")
    )
  })

  it("aplica los filtros al buscar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Módulo"), "Compras")
    await usuario.type(screen.getByLabelText("Tipo"), "FP")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/formas-pago?modulo=Compras&tipo=FP"
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Contado")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Contado",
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
            String(url) === "/api/v1/formas-pago/4" && init?.method === "DELETE"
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
                detalle: "No se encontró la forma de pago solicitada",
              },
            ],
          })
        : respuestaApi([formaPago], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Contado")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Contado",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith("Recurso no encontrado", {
        description: "No se encontró la forma de pago solicitada",
      })
    )
    errorToast.mockRestore()
  })

  it("una forma de pago inactiva se reactiva con PUT /activar, sin cuerpo", async () => {
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "PUT"
        ? respuestaApi(formaPago, 200, {
            mensaje: "Forma de pago activada correctamente",
          })
        : respuestaApi([{ ...formaPago, estado: false }], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Contado")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Contado" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Contado" })
    )

    await vi.waitFor(() => {
      const put = fetchSimulado.mock.calls.find(
        ([, init]) => init?.method === "PUT"
      )
      expect(String(put?.[0])).toBe("/api/v1/formas-pago/4/activar")
      expect(put?.[1]?.body).toBeUndefined()
    })
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText("Contado")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Contado" })
    ).toBeTruthy()
  })
})
