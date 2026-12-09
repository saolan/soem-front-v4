import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { InitialEntry } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import {
  PaginaBodega,
  PaginaNuevaBodega,
} from "@/modulos/configuracion/paginas/PaginaBodega"

const bodega = {
  bodegaId: 2,
  descri: "Bodega central",
  estado: true,
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

// Edición abierta desde el listado filtrado (estadoRetorno del listado).
const DESDE_LISTADO = {
  pathname: "/configuracion/bodegas/2",
  state: { retorno: "?pagina=2&descri=cen" },
}

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/bodegas/nueva",
        element: <PaginaNuevaBodega />,
      },
      {
        path: "/configuracion/bodegas/:bodegaId",
        element: <PaginaBodega />,
      },
      { path: "/configuracion/bodegas", element: <Ubicacion /> },
    ],
  })
}

const cuerpoEnviado = (metodo: string): unknown => {
  const llamada = vi
    .mocked(fetch)
    .mock.calls.find(([, init]) => init?.method === metodo)
  return JSON.parse(String(llamada?.[1]?.body))
}

/** Peticiones hechas, en orden, como "MÉTODO /ruta". */
const metodosLlamados = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${String(url)}`)

describe("PaginaBodega", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  describe("alta", () => {
    it("crea la bodega y vuelve al listado", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(bodega, 201, { mensaje: "Bodega creada correctamente" })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/nueva")

      await usuario.type(
        await screen.findByLabelText("Descripción"),
        "Bodega central"
      )
      await usuario.click(screen.getByRole("button", { name: "Crear bodega" }))

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/bodegas"
      )
      expect(String(fetchSimulado.mock.calls[0]?.[0])).toBe("/api/v1/bodegas")
      // Sin `estado`: el back-end crea toda bodega activa.
      expect(cuerpoEnviado("POST")).toEqual({ descri: "Bodega central" })
    })

    it("valida en el front sin llamar al API", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/nueva")

      await usuario.click(
        await screen.findByRole("button", { name: "Crear bodega" })
      )

      expect(
        await screen.findByText("La descripción es obligatoria")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })

    it("muestra en el campo el error 409 de descripción repetida", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(null, 409, {
          mensaje: "La bodega entra en conflicto con datos existentes",
          errores: [
            {
              campo: "descri",
              detalle: "Ya existe una bodega con esta descripción",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/nueva")

      await usuario.type(
        await screen.findByLabelText("Descripción"),
        "Bodega central"
      )
      await usuario.click(screen.getByRole("button", { name: "Crear bodega" }))

      const errorDescri = await screen.findByText(
        "Ya existe una bodega con esta descripción"
      )
      expect(
        screen.getByLabelText("Descripción").getAttribute("aria-describedby")
      ).toBe(errorDescri.id)
      expect(
        screen.getByText("La bodega entra en conflicto con datos existentes")
      ).toBeTruthy()
    })

    it("enfoca la descripción, limita su longitud y no muestra el estado", async () => {
      renderizar("/configuracion/bodegas/nueva")

      const descri = await screen.findByLabelText("Descripción")
      expect(descri.getAttribute("maxlength")).toBe("100")
      await vi.waitFor(() => expect(document.activeElement).toBe(descri))
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar("/configuracion/bodegas/nueva", ["configuracion-crud:buscar"])

      expect(
        await screen.findByText("No tiene permiso para crear bodegas.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      fetchSimulado.mockImplementation(async (_url, init) =>
        init?.method === "PUT"
          ? respuestaApi(
              { ...bodega, ...(JSON.parse(String(init.body)) as object) },
              200,
              { mensaje: "Bodega modificada correctamente" }
            )
          : init?.method === "DELETE"
            ? respuestaApi(null, 200, {
                mensaje: "Bodega eliminada correctamente",
              })
            : respuestaApi(bodega)
      )
    })

    it("muestra las migas de pan con el listado", async () => {
      renderizar("/configuracion/bodegas/2")

      expect(
        await screen.findByRole("heading", { name: "Bodega central" })
      ).toBeTruthy()
      const migas = screen.getByRole("navigation", {
        name: "Ruta de navegación",
      })
      expect(within(migas).getByRole("link", { name: "Bodegas" })).toBeTruthy()
    })

    it("al guardar hace PUT y vuelve al listado con sus filtros", async () => {
      const usuario = userEvent.setup()
      renderizar(DESDE_LISTADO)

      const descri = await screen.findByLabelText("Descripción")
      await usuario.clear(descri)
      await usuario.type(descri, "Bodega norte")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/bodegas?pagina=2&descri=cen"
      )
      expect(cuerpoEnviado("PUT")).toEqual({ descri: "Bodega norte" })
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/bodegas/2",
        "PUT /api/v1/bodegas/2",
      ])
    })

    it("desactivar pide confirmación: PUT de los datos y luego DELETE", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/2")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Desactivar bodega",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).not.toHaveProperty("estado")
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/bodegas/2",
        "PUT /api/v1/bodegas/2",
        "DELETE /api/v1/bodegas/2",
      ])
    })

    it("cancelar la desactivación no envía nada", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/2")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog")
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Cancelar" })
      )

      expect(metodosLlamados()).toEqual(["GET /api/v1/bodegas/2"])
      expect(screen.queryByLabelText("Ubicación")).toBeNull()
    })

    it("reactivar desde la edición: PUT de los datos y luego /activar", async () => {
      fetchSimulado.mockImplementation(async (url, init) =>
        String(url).endsWith("/activar")
          ? respuestaApi(bodega, 200, {
              mensaje: "Bodega activada correctamente",
            })
          : init?.method === "PUT"
            ? respuestaApi({ ...bodega, estado: false }, 200, {
                mensaje: "Bodega modificada correctamente",
              })
            : respuestaApi({ ...bodega, estado: false })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/2")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      // Reactivar no es destructivo: sin confirmación.
      await screen.findByLabelText("Ubicación")
      expect(screen.queryByRole("alertdialog")).toBeNull()
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/bodegas/2",
        "PUT /api/v1/bodegas/2",
        "PUT /api/v1/bodegas/2/activar",
      ])
    })

    it("elimina desde su pantalla y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/bodegas/2")

      await usuario.click(
        await screen.findByRole("button", { name: "Eliminar" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Eliminar bodega",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Eliminar" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/bodegas"
      )
      expect(metodosLlamados()).toContain("DELETE /api/v1/bodegas/2")
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar("/configuracion/bodegas/2", ["configuracion-crud:buscar"])

      const descri = await screen.findByLabelText("Descripción")
      expect(descri.closest("fieldset")?.disabled).toBe(true)
      expect(document.activeElement).not.toBe(descri)
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
      expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull()
      expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy()
    })

    it("un id no numérico muestra que el recurso no existe", async () => {
      renderizar("/configuracion/bodegas/abc")

      expect(
        await screen.findByText("El recurso solicitado no existe")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })
  })
})
