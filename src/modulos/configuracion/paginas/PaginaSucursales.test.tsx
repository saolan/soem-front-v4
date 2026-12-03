import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useRutaRetorno } from "@/compartido/hooks/useRutaRetorno"
import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaSucursales } from "@/modulos/configuracion/paginas/PaginaSucursales"

const sucursal = {
  sucursalId: 1,
  codigo: "001",
  matriz: true,
  descri: "Matriz Quito",
  ruc: "1790011223001",
  razonSoci: "SAOLAN S.A.",
  ciudad: "Quito",
  direcc: "Av. Amazonas",
  direccEsta: "Av. Amazonas N1",
  telef1: "022345678",
  correo: "info@saolan.ec",
  repres: "Ana Pérez",
  represCedu: "1712345678",
  represDire: "Quito",
  rucCont: "1712345678001",
  estado: true,
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

function renderizar(permisos: string[], url = "/configuracion/sucursales") {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/sucursales",
        element: (
          <>
            <PaginaSucursales />
            <Ubicacion />
          </>
        ),
      },
      {
        path: "/configuracion/sucursales/:sucursalId",
        element: <RutaRetorno />,
      },
    ],
  })
}

/** Muestra a qué ruta volvería el detalle (useRutaRetorno). */
function RutaRetorno() {
  const { ruta } = useRutaRetorno("/configuracion/sucursales")
  return <output aria-label="Ruta de retorno">{ruta}</output>
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

describe("PaginaSucursales", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 200, {
            mensaje: "Sucursal eliminada correctamente",
          })
        : respuestaApi([sucursal], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, "/configuracion/sucursales?pagina=2&descri=quito")

    expect(await screen.findAllByText("Matriz Quito")).toHaveLength(2)
    expect(urls()[0]).toBe(
      "/api/v1/sucursales?pagina=2&tamanio=20&ordenarPor=descri&direccion=asc&descri=quito"
    )
  })

  it("ordena por columna en el servidor y lo refleja en la URL", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de sucursales",
    })

    await usuario.click(within(tabla).getByRole("button", { name: /Código/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/sucursales?ordenarPor=codigo&direccion=asc"
    )
    await vi.waitFor(() =>
      expect(urls().at(-1)).toContain("ordenarPor=codigo&direccion=asc")
    )
    expect(
      within(tabla)
        .getByRole("columnheader", { name: /Código/ })
        .getAttribute("aria-sort")
    ).toBe("ascending")
  })

  it("permite ordenar por Matriz y Estado", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de sucursales",
    })

    await usuario.click(
      within(
        within(tabla).getByRole("columnheader", { name: /Estado/ })
      ).getByRole("button")
    )

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/sucursales?ordenarPor=estado&direccion=asc"
    )
    const cabeceraMatriz = within(tabla).getByRole("columnheader", {
      name: /Matriz/,
    })
    expect(within(cabeceraMatriz).getByRole("button")).toBeTruthy()
  })

  it("aplica los filtros al buscar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Descripción"), "Norte")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      "/configuracion/sucursales?descri=Norte"
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Matriz Quito")
    const tabla = screen.getByRole("table")

    await usuario.click(
      within(tabla).getByRole("button", { name: "Eliminar Matriz Quito" })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/sucursales/1" && init?.method === "DELETE"
        )
      ).toBe(true)
    )
  })

  it("al no poder desactivar la última matriz activa muestra el mensaje del API", async () => {
    const errorToast = vi.spyOn(toast, "error")
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 409, {
            mensaje: "No se puede desactivar la última sucursal matriz activa",
            errores: [],
          })
        : respuestaApi([sucursal], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Matriz Quito")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Matriz Quito",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith(
        "No se puede desactivar la última sucursal matriz activa"
      )
    )
    errorToast.mockRestore()
  })

  it("una sucursal inactiva ofrece Activar en lugar de Eliminar", async () => {
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "PUT"
        ? respuestaApi(sucursal, 200, {
            mensaje: "Sucursal activada correctamente",
          })
        : respuestaApi([{ ...sucursal, estado: false }], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Matriz Quito")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Matriz Quito" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Matriz Quito" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/sucursales/1/activar" &&
            init?.method === "PUT"
        )
      ).toBe(true)
    )
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText("Matriz Quito")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Matriz Quito" })
    ).toBeTruthy()
  })

  it("Modificar lleva el retorno al listado con sus filtros", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS, "/configuracion/sucursales?pagina=1&descri=matriz")
    await screen.findAllByText("Matriz Quito")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("link", {
        name: "Modificar Matriz Quito",
      })
    )

    expect((await screen.findByLabelText("Ruta de retorno")).textContent).toBe(
      "/configuracion/sucursales?pagina=1&descri=matriz"
    )
  })
})
