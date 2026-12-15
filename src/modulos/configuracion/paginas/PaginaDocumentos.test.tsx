import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaDocumentos } from "@/modulos/configuracion/paginas/PaginaDocumentos"

const factura = {
  documentoId: 5,
  descri: "Factura",
  numero: 1,
  contab: true,
  format: "factura.jasper",
  copias: 1,
  enviaCorreo: true,
  factor: -1,
  estado: true,
  moduloId: 6352,
  moduloDescri: "EGRESO VENTAS",
  docuEgre: {
    dimmId: 40,
    tipoComp: "01",
    maximoRegi: 30,
    generaAnex: true,
    generaCxc: true,
    generaImpu: true,
    afectaCaja: true,
    documeElec: "Factura",
    ambien: "1",
    tipoEmis: "1",
    imprimDire: false,
  },
}

// Heredado sin especialización e inactivo.
const heredado = {
  documentoId: 9,
  descri: "Documento antiguo",
  numero: 3,
  contab: false,
  format: "antiguo.jasper",
  copias: 0,
  enviaCorreo: false,
  factor: 0,
  estado: false,
}

const CATALOGOS = {
  modulos: [
    { valor: 6350, etiqueta: "CAJA" },
    { valor: 6352, etiqueta: "EGRESO VENTAS" },
  ],
  tiposComprobante: [],
  codigosComprobante: [],
  ambientes: [],
  tiposEmision: [],
  documentosElectronicos: [],
  tiposRetencion: [],
  tiposMovimiento: [],
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 2,
  totalPaginas: 1,
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

function renderizar(permisos: string[], url = "/configuracion/documentos") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/documentos",
        element: (
          <>
            <PaginaDocumentos />
            <Ubicacion />
          </>
        ),
      },
      { path: "/configuracion/documentos/:id", element: <Ubicacion /> },
    ],
  })
}

// clienteHttp envía siempre el método (GET incluido).
const esLectura = (init?: RequestInit) => (init?.method ?? "GET") === "GET"

describe("PaginaDocumentos", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (url, init) => {
      const ruta = String(url)
      if (ruta.endsWith("/documentos/catalogos")) {
        return respuestaApi(CATALOGOS)
      }
      if (ruta.startsWith("/api/v1/documentos?") && esLectura(init)) {
        return respuestaApi([factura, heredado], 200, { paginacion })
      }
      if (ruta.endsWith("/activar")) {
        return respuestaApi({ ...heredado, estado: true }, 200, {
          mensaje: "Documento activado correctamente",
        })
      }
      return respuestaApi(null, 200, {
        mensaje: "Documento eliminado correctamente",
      })
    })
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urlsListado = () =>
    fetchSimulado.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.startsWith("/api/v1/documentos?"))

  it("pide la página ordenada por descripción con los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/documentos?moduloId=6352")

    await screen.findByRole("table", { name: "Listado de documentos" })
    expect(urlsListado()[0]).toBe(
      "/api/v1/documentos?pagina=1&tamanio=20&ordenarPor=descri&direccion=asc&moduloId=6352"
    )
  })

  it("muestra el módulo y el factor con su texto legible", async () => {
    renderizar(TODOS)
    await screen.findAllByText("Documento antiguo")
    const tabla = screen.getByRole("table", { name: "Listado de documentos" })

    const fila = within(tabla).getByText("Factura").closest("tr")
    const filaHeredado = within(tabla)
      .getByText("Documento antiguo")
      .closest("tr")
    expect(await within(fila!).findByText("EGRESO VENTAS")).toBeTruthy()
    expect(within(fila!).getByText("Resta")).toBeTruthy()
    expect(within(filaHeredado!).getByText("Sin módulo")).toBeTruthy()
    expect(within(filaHeredado!).getByText("No afecta")).toBeTruthy()
  })

  it("filtra por módulo y lo lleva a la URL", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Documento antiguo")

    await usuario.click(screen.getByLabelText("Módulo"))
    await usuario.click(await screen.findByRole("option", { name: "CAJA" }))
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/documentos?moduloId=6350"
    )
  })

  it("elimina previa confirmación y reactiva sin confirmación", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Documento antiguo")
    const tabla = screen.getByRole("table", { name: "Listado de documentos" })

    await usuario.click(
      within(tabla).getByRole("button", { name: "Eliminar Factura" })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Documento antiguo" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls
          .filter(([, init]) => !esLectura(init))
          .map(([url, init]) => `${init?.method} ${String(url)}`)
      ).toEqual([
        "DELETE /api/v1/documentos/5",
        "PUT /api/v1/documentos/9/activar",
      ])
    )
  })

  it("sin permiso de crear no muestra el botón Nuevo", async () => {
    renderizar(["configuracion-crud:buscar"])

    await screen.findByRole("table", { name: "Listado de documentos" })
    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
  })
})
