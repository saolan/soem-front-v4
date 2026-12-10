import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaDimms } from "@/modulos/configuracion/paginas/PaginaDimms"

const dimm = {
  dimmId: 301,
  tablaRefe: "Tabla13",
  tablaDesc: "Formas de pago",
  codigo: "20",
  descri: "Otros con utilización del sistema financiero",
  porcen: "12.5",
  factor: -1,
  estado: true,
}

const TABLAS = [
  { tablaRefe: "Tabla13", tablaDesc: "Formas de pago" },
  { tablaRefe: "Tabla4", tablaDesc: "Comprobantes" },
]

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

function renderizar(permisos: string[], url = "/configuracion/dimms") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/dimms",
        element: (
          <>
            <PaginaDimms />
            <Ubicacion />
          </>
        ),
      },
      { path: "/configuracion/dimms/:dimmId", element: <Ubicacion /> },
    ],
  })
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

const DESCRI = "Otros con utilización del sistema financiero"

// clienteHttp envía siempre el método (GET incluido).
const esLectura = (init?: RequestInit) => (init?.method ?? "GET") === "GET"

describe("PaginaDimms", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /** El listado, las tablas del filtro o la respuesta de `otra`. */
  const simular = (
    otra: (url: string, init?: RequestInit) => Promise<Response>,
    registros = [dimm]
  ) =>
    fetchSimulado.mockImplementation(async (url, init) => {
      const ruta = String(url)
      if (ruta.endsWith("/dimms/tablas")) {
        return respuestaApi(TABLAS)
      }
      if (ruta.startsWith("/api/v1/dimms?") && esLectura(init)) {
        return respuestaApi(registros, 200, { paginacion })
      }
      return otra(ruta, init)
    })

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    simular(async () =>
      respuestaApi(null, 200, {
        mensaje: "Registro DIMM eliminado correctamente",
      })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urlsListado = () =>
    fetchSimulado.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.startsWith("/api/v1/dimms?"))

  it("pide la página con el orden por tabla y los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/dimms?pagina=2&tablaRefe=Tabla13")

    expect(await screen.findAllByText(DESCRI)).toHaveLength(2)
    expect(urlsListado()[0]).toBe(
      "/api/v1/dimms?pagina=2&tamanio=20&ordenarPor=tablaRefe&direccion=asc&tablaRefe=Tabla13"
    )
  })

  it("muestra el porcentaje con formato y el factor con su texto legible", async () => {
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de registros DIMM",
    })

    expect(await within(tabla).findByText("Retención")).toBeTruthy()
    expect(within(tabla).getByText("12,5")).toBeTruthy()
    expect(within(tabla).getByText("Tabla13")).toBeTruthy()
  })

  it("ordena por Código en el servidor", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table")

    await usuario.click(within(tabla).getByRole("button", { name: /Código/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/dimms?ordenarPor=codigo&direccion=asc"
    )
    await vi.waitFor(() =>
      expect(urlsListado().at(-1)).toContain("ordenarPor=codigo&direccion=asc")
    )
  })

  it("filtra por una tabla existente y por código", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.click(screen.getByLabelText("Tabla"))
    await usuario.click(
      await screen.findByRole("option", { name: "Tabla4 · Comprobantes" })
    )
    await usuario.type(screen.getByLabelText("Código"), "52")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/dimms?tablaRefe=Tabla4&codigo=52"
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText(DESCRI)

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: `Eliminar ${DESCRI}`,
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
            String(url) === "/api/v1/dimms/301" && init?.method === "DELETE"
        )
      ).toBe(true)
    )
  })

  it("al reactivar con el código ya usado avisa el 409 del API", async () => {
    const errorToast = vi.spyOn(toast, "error")
    simular(
      async () =>
        respuestaApi(null, 409, {
          mensaje: "El registro entra en conflicto con datos existentes",
          errores: [
            {
              campo: "codigo",
              detalle:
                "Ya existe un registro activo con este código en la tabla Tabla13",
            },
          ],
        }),
      [{ ...dimm, estado: false }]
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText(DESCRI)

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: `Activar ${DESCRI}`,
      })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith(
        "El registro entra en conflicto con datos existentes",
        {
          description:
            "Ya existe un registro activo con este código en la tabla Tabla13",
        }
      )
    )
    const put = fetchSimulado.mock.calls.find(
      ([, init]) => init?.method === "PUT"
    )
    expect(String(put?.[0])).toBe("/api/v1/dimms/301/activar")
    expect(put?.[1]?.body).toBeUndefined()
    errorToast.mockRestore()
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText(DESCRI)
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: `Ver ${DESCRI}` })
    ).toBeTruthy()
  })
})
