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
  PaginaNuevoParametro,
  PaginaParametro,
} from "@/modulos/configuracion/paginas/PaginaParametro"

const parametro = {
  parametroId: 5,
  codigo: "TIPO_CLIENTE",
  descri: "Mayorista",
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
  pathname: "/configuracion/parametros/5",
  state: { retorno: "?pagina=2&codigo=TIPO" },
}

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/parametros/nuevo",
        element: <PaginaNuevoParametro />,
      },
      {
        path: "/configuracion/parametros/:parametroId",
        element: <PaginaParametro />,
      },
      { path: "/configuracion/parametros", element: <Ubicacion /> },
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

describe("PaginaParametro", () => {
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
    it("crea el parámetro y vuelve al listado", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(parametro, 201, {
          mensaje: "Parámetro creado correctamente",
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/nuevo")

      await usuario.type(await screen.findByLabelText("Código"), "TIPO_CLIENTE")
      await usuario.type(screen.getByLabelText("Descripción"), "Mayorista")
      await usuario.click(
        screen.getByRole("button", { name: "Crear parámetro" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/parametros"
      )
      expect(String(fetchSimulado.mock.calls[0]?.[0])).toBe(
        "/api/v1/parametros"
      )
      // Sin `estado`: el back-end crea todo parámetro activo.
      expect(cuerpoEnviado("POST")).toEqual({
        codigo: "TIPO_CLIENTE",
        descri: "Mayorista",
      })
    })

    it("valida en el front sin llamar al API", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/nuevo")

      await usuario.click(
        await screen.findByRole("button", { name: "Crear parámetro" })
      )

      expect(await screen.findByText("El código es obligatorio")).toBeTruthy()
      expect(screen.getByText("La descripción es obligatoria")).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })

    it("muestra en la descripción el 409 del par código/descripción repetido", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(null, 409, {
          mensaje: "El parámetro entra en conflicto con datos existentes",
          errores: [
            {
              campo: "descri",
              detalle:
                "Ya existe un parámetro con esta descripción para el mismo código",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/nuevo")

      await usuario.type(await screen.findByLabelText("Código"), "TIPO_CLIENTE")
      await usuario.type(screen.getByLabelText("Descripción"), "Mayorista")
      await usuario.click(
        screen.getByRole("button", { name: "Crear parámetro" })
      )

      const errorDescri = await screen.findByText(
        "Ya existe un parámetro con esta descripción para el mismo código"
      )
      expect(
        screen.getByLabelText("Descripción").getAttribute("aria-describedby")
      ).toContain(errorDescri.id)
      expect(
        screen.getByText("El parámetro entra en conflicto con datos existentes")
      ).toBeTruthy()
    })

    it("enfoca el código, limita las longitudes y no muestra el estado", async () => {
      renderizar("/configuracion/parametros/nuevo")

      const codigo = await screen.findByLabelText("Código")
      expect(codigo.getAttribute("maxlength")).toBe("32")
      expect(
        screen.getByLabelText("Descripción").getAttribute("maxlength")
      ).toBe("100")
      await vi.waitFor(() => expect(document.activeElement).toBe(codigo))
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar("/configuracion/parametros/nuevo", [
        "configuracion-crud:buscar",
      ])

      expect(
        await screen.findByText("No tiene permiso para crear parámetros.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      fetchSimulado.mockImplementation(async (_url, init) =>
        init?.method === "PUT"
          ? respuestaApi(
              { ...parametro, ...(JSON.parse(String(init.body)) as object) },
              200,
              { mensaje: "Parámetro modificado correctamente" }
            )
          : init?.method === "DELETE"
            ? respuestaApi(null, 200, {
                mensaje: "Parámetro eliminado correctamente",
              })
            : respuestaApi(parametro)
      )
    })

    it("muestra las migas de pan y una sola sección de datos", async () => {
      renderizar("/configuracion/parametros/5")

      expect(
        await screen.findByRole("heading", { name: "Mayorista" })
      ).toBeTruthy()
      const migas = screen.getByRole("navigation", {
        name: "Ruta de navegación",
      })
      expect(
        within(migas).getByRole("link", { name: "Parámetros" })
      ).toBeTruthy()
      expect(
        screen.getByRole("region", { name: "Datos del parámetro" })
      ).toBeTruthy()
    })

    it("al guardar hace PUT con el registro completo y vuelve al listado con sus filtros", async () => {
      const usuario = userEvent.setup()
      renderizar(DESDE_LISTADO)

      const descri = await screen.findByLabelText("Descripción")
      await usuario.clear(descri)
      await usuario.type(descri, "Minorista")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/parametros?pagina=2&codigo=TIPO"
      )
      expect(cuerpoEnviado("PUT")).toEqual({
        codigo: "TIPO_CLIENTE",
        descri: "Minorista",
      })
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/parametros/5",
        "PUT /api/v1/parametros/5",
      ])
    })

    it("desactivar pide confirmación: PUT de los datos y luego DELETE", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/5")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Desactivar parámetro",
      })
      expect(dialogo.textContent).toContain(
        "quedará en estado Inactivo y dejará de ofrecerse para seleccionar"
      )
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).not.toHaveProperty("estado")
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/parametros/5",
        "PUT /api/v1/parametros/5",
        "DELETE /api/v1/parametros/5",
      ])
    })

    it("reactivar desde la edición: PUT de los datos y luego /activar", async () => {
      fetchSimulado.mockImplementation(async (url, init) =>
        String(url).endsWith("/activar")
          ? respuestaApi(parametro, 200, {
              mensaje: "Parámetro activado correctamente",
            })
          : init?.method === "PUT"
            ? respuestaApi({ ...parametro, estado: false }, 200, {
                mensaje: "Parámetro modificado correctamente",
              })
            : respuestaApi({ ...parametro, estado: false })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/5")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      // Reactivar no es destructivo: sin confirmación.
      await screen.findByLabelText("Ubicación")
      expect(screen.queryByRole("alertdialog")).toBeNull()
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/parametros/5",
        "PUT /api/v1/parametros/5",
        "PUT /api/v1/parametros/5/activar",
      ])
    })

    it("elimina desde su pantalla y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/parametros/5")

      await usuario.click(
        await screen.findByRole("button", { name: "Eliminar" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Eliminar parámetro",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Eliminar" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/parametros"
      )
      expect(metodosLlamados()).toContain("DELETE /api/v1/parametros/5")
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar("/configuracion/parametros/5", ["configuracion-crud:buscar"])

      const codigo = await screen.findByLabelText("Código")
      expect(codigo.closest("fieldset")?.disabled).toBe(true)
      expect(document.activeElement).not.toBe(codigo)
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
      expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull()
      expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy()
    })

    it("un id no numérico muestra que el recurso no existe", async () => {
      renderizar("/configuracion/parametros/abc")

      expect(
        await screen.findByText("El recurso solicitado no existe")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })
  })
})
