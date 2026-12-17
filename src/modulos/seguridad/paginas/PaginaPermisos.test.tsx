import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaPermisos } from "@/modulos/seguridad/paginas/PaginaPermisos"

const buscarCaja = {
  permisoId: 1000,
  descri: "Buscar en caja",
  recurso: "caja-crud",
  accion: "BUSCAR",
  valor: "12.5",
}

// JSON-B omite `valor` null.
const crearCaja = {
  permisoId: 1001,
  descri: "Crear en caja",
  recurso: "caja-crud",
  accion: "CREAR",
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 2,
  totalPaginas: 1,
}

const RUTA = "/seguridad/permisos"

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
            <PaginaPermisos />
            <Ubicacion />
          </>
        ),
      },
      { path: `${RUTA}/:permisoId`, element: <Ubicacion /> },
    ],
  })
}

describe("PaginaPermisos", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async () =>
      respuestaApi([buscarCaja, crearCaja], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden del back-end y los filtros de la URL", async () => {
    renderizar(TODOS, `${RUTA}?pagina=2&accion=CREAR`)

    expect(await screen.findAllByText("Crear en caja")).toHaveLength(2)
    expect(urls()).toContain(
      "/api/v1/permisos?pagina=2&tamanio=20&ordenarPor=recurso&direccion=asc&accion=CREAR"
    )
  })

  it("muestra la acción legible y no muestra el valor heredado", async () => {
    renderizar(TODOS)
    await screen.findAllByText("Buscar en caja")
    const tabla = screen.getByRole("table", { name: "Listado de permisos" })
    const fila = (texto: string) =>
      within(tabla)
        .getAllByRole("row")
        .find((f) => f.textContent?.includes(texto))?.textContent ?? ""

    expect(fila("Buscar en caja")).toContain("Buscar")
    expect(fila("Buscar en caja")).not.toContain("12,5")
    expect(within(tabla).queryByRole("columnheader", { name: /Valor/ })).toBe(
      null
    )
    expect(fila("Crear en caja")).toContain("Crear")
  })

  it("filtra por acción con los valores del enum", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Recurso"), "caja")
    await usuario.click(screen.getByLabelText("Acción"))
    await usuario.click(
      await screen.findByRole("option", { name: "Desprocesar" })
    )
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      `${RUTA}?recurso=caja&accion=DESPROCESAR`
    )
  })

  it("solo ofrece modificar: sin eliminar ni activar", async () => {
    renderizar(TODOS)
    await screen.findAllByText("Buscar en caja")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).getByRole("link", { name: "Modificar Buscar en caja" })
    ).toBeTruthy()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Activar/ })).toBeNull()
  })

  it("sin permisos de escritura solo permite ver", async () => {
    renderizar(["seguridad-crud:buscar"])
    await screen.findAllByText("Buscar en caja")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(
      within(screen.getByRole("table")).getByRole("link", {
        name: "Ver Buscar en caja",
      })
    ).toBeTruthy()
  })
})
