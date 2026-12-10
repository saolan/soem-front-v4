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
  PaginaFormaPago,
  PaginaNuevaFormaPago,
} from "@/modulos/configuracion/paginas/PaginaFormaPago"

// Sin `refere`: JSON-B omite las propiedades null.
const formaPago = {
  formPagoId: 4,
  dimmId: 20,
  descri: "Contado",
  tipo: "FP",
  tipo2: "VN-CO",
  modulo: "Cajas-Ventas",
  estado: true,
}

const COMBO_SRI = [
  { valor: 20, etiqueta: "Sin utilización del sistema financiero" },
  { valor: 21, etiqueta: "Tarjeta de crédito" },
]

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

// Edición abierta desde el listado filtrado (estadoRetorno del listado).
const DESDE_LISTADO = {
  pathname: "/configuracion/formas-pago/4",
  state: { retorno: "?pagina=2&modulo=Compras" },
}

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: "/configuracion/formas-pago/nueva",
        element: <PaginaNuevaFormaPago />,
      },
      {
        path: "/configuracion/formas-pago/:formPagoId",
        element: <PaginaFormaPago />,
      },
      { path: "/configuracion/formas-pago", element: <Ubicacion /> },
    ],
  })
}

const cuerpoEnviado = (metodo: string): unknown => {
  const llamada = vi
    .mocked(fetch)
    .mock.calls.find(([, init]) => init?.method === metodo)
  return JSON.parse(String(llamada?.[1]?.body))
}

/**
 * Peticiones hechas, en orden, como "MÉTODO /ruta", sin el combo del SRI
 * (se pide en paralelo con el detalle).
 */
const metodosLlamados = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${String(url)}`)
    .filter((llamada) => !llamada.endsWith("/combo-sri"))

/** Respuesta simulada: el combo del SRI o la que dé `resto`. */
function conComboSri(
  resto: (url: string, init?: RequestInit) => Promise<Response>
) {
  return async (url: RequestInfo | URL, init?: RequestInit) =>
    String(url).endsWith("/combo-sri")
      ? respuestaApi(COMBO_SRI)
      : resto(String(url), init)
}

async function elegirFormaPagoSri(
  usuario: ReturnType<typeof userEvent.setup>,
  etiqueta: string
) {
  const campo = await screen.findByLabelText("Forma de pago del SRI")
  await vi.waitFor(() =>
    expect(campo.hasAttribute("disabled") || campo.ariaDisabled).toBeFalsy()
  )
  await usuario.click(campo)
  await usuario.click(await screen.findByRole("option", { name: etiqueta }))
}

async function llenarAlta(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.type(await screen.findByLabelText("Descripción"), "Contado")
  await elegirFormaPagoSri(usuario, "Sin utilización del sistema financiero")
  await usuario.type(screen.getByLabelText("Módulo"), "Cajas-Ventas")
  await usuario.type(screen.getByLabelText("Tipo"), "FP")
  await usuario.type(screen.getByLabelText("Tipo 2"), "VN-CO")
}

describe("PaginaFormaPago", () => {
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
    it("crea la forma de pago con la referencia vacía como null y vuelve al listado", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async () =>
          respuestaApi(formaPago, 201, {
            mensaje: "Forma de pago creada correctamente",
          })
        )
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/nueva")

      await llenarAlta(usuario)
      await usuario.click(
        screen.getByRole("button", { name: "Crear forma de pago" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/formas-pago"
      )
      // Sin `estado`: el back-end crea toda forma de pago activa.
      expect(cuerpoEnviado("POST")).toEqual({
        dimmId: 20,
        descri: "Contado",
        refere: null,
        tipo: "FP",
        tipo2: "VN-CO",
        modulo: "Cajas-Ventas",
      })
    })

    it("presenta los campos en dos secciones", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async () => respuestaApi(null))
      )
      renderizar("/configuracion/formas-pago/nueva")

      const datos = await screen.findByRole("region", {
        name: "Datos de la forma de pago",
      })
      const clasificacion = screen.getByRole("region", {
        name: "Clasificación",
      })
      expect(within(datos).getByLabelText("Descripción")).toBeTruthy()
      expect(within(datos).getByLabelText("Referencia")).toBeTruthy()
      expect(within(datos).getByLabelText("Forma de pago del SRI")).toBeTruthy()
      expect(within(clasificacion).getByLabelText("Módulo")).toBeTruthy()
      expect(within(clasificacion).getByLabelText("Tipo")).toBeTruthy()
      expect(within(clasificacion).getByLabelText("Tipo 2")).toBeTruthy()
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("valida en el front sin llamar a guardar", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async () => respuestaApi(null))
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/nueva")

      await usuario.click(
        await screen.findByRole("button", { name: "Crear forma de pago" })
      )

      expect(
        await screen.findByText("La forma de pago del SRI es obligatoria")
      ).toBeTruthy()
      expect(screen.getByText("La descripción es obligatoria")).toBeTruthy()
      expect(screen.getByText("El módulo es obligatorio")).toBeTruthy()
      expect(screen.getByText("El tipo es obligatorio")).toBeTruthy()
      expect(screen.getByText("El tipo 2 es obligatorio")).toBeTruthy()
      expect(metodosLlamados()).toEqual([])
    })

    it("muestra en cada campo los errores del back-end (409 y 400)", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async () =>
          respuestaApi(null, 409, {
            mensaje: "La forma de pago entra en conflicto con datos existentes",
            errores: [
              {
                campo: "descri",
                detalle:
                  "Ya existe una forma de pago con esta descripción en el mismo módulo",
              },
              {
                campo: "dimmId",
                detalle: "La forma de pago del SRI indicada está inactiva",
              },
            ],
          })
        )
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/nueva")

      await llenarAlta(usuario)
      await usuario.click(
        screen.getByRole("button", { name: "Crear forma de pago" })
      )

      expect(
        await screen.findByText(
          "Ya existe una forma de pago con esta descripción en el mismo módulo"
        )
      ).toBeTruthy()
      expect(
        screen.getByText("La forma de pago del SRI indicada está inactiva")
      ).toBeTruthy()
      expect(
        screen.getByText(
          "La forma de pago entra en conflicto con datos existentes"
        )
      ).toBeTruthy()
    })

    it("enfoca la descripción y limita las longitudes según el DTO", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async () => respuestaApi(null))
      )
      renderizar("/configuracion/formas-pago/nueva")

      const descri = await screen.findByLabelText("Descripción")
      await vi.waitFor(() => expect(document.activeElement).toBe(descri))
      const longitud = (etiqueta: string) =>
        screen.getByLabelText(etiqueta).getAttribute("maxlength")
      expect(longitud("Descripción")).toBe("100")
      expect(longitud("Referencia")).toBe("32")
      expect(longitud("Módulo")).toBe("15")
      expect(longitud("Tipo")).toBe("2")
      expect(longitud("Tipo 2")).toBe("6")
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar("/configuracion/formas-pago/nueva", [
        "configuracion-crud:buscar",
      ])

      expect(
        await screen.findByText("No tiene permiso para crear formas de pago.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      fetchSimulado.mockImplementation(
        conComboSri(async (_url, init) =>
          init?.method === "PUT"
            ? respuestaApi(formaPago, 200, {
                mensaje: "Forma de pago modificada correctamente",
              })
            : init?.method === "DELETE"
              ? respuestaApi(null, 200, {
                  mensaje: "Forma de pago eliminada correctamente",
                })
              : respuestaApi(formaPago)
        )
      )
    })

    it("muestra las migas de pan y la forma de pago del SRI elegida", async () => {
      renderizar("/configuracion/formas-pago/4")

      expect(
        await screen.findByRole("heading", { name: "Contado" })
      ).toBeTruthy()
      const migas = screen.getByRole("navigation", {
        name: "Ruta de navegación",
      })
      expect(
        within(migas).getByRole("link", { name: "Formas de pago" })
      ).toBeTruthy()
      const sri = screen.getByLabelText("Forma de pago del SRI")
      await vi.waitFor(() =>
        expect(sri.textContent).toContain(
          "Sin utilización del sistema financiero"
        )
      )
    })

    it("al guardar hace PUT con el registro completo y vuelve al listado con sus filtros", async () => {
      const usuario = userEvent.setup()
      renderizar(DESDE_LISTADO)

      await usuario.type(await screen.findByLabelText("Referencia"), "REF-9")
      await elegirFormaPagoSri(usuario, "Tarjeta de crédito")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/formas-pago?pagina=2&modulo=Compras"
      )
      expect(cuerpoEnviado("PUT")).toEqual({
        dimmId: 21,
        descri: "Contado",
        refere: "REF-9",
        tipo: "FP",
        tipo2: "VN-CO",
        modulo: "Cajas-Ventas",
      })
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/formas-pago/4",
        "PUT /api/v1/formas-pago/4",
      ])
    })

    it("desactivar pide confirmación: PUT de los datos y luego DELETE", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/4")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Desactivar forma de pago",
      })
      expect(dialogo.textContent).toContain(
        "quedará en estado Inactivo y los roles perderán el acceso a ella"
      )
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).not.toHaveProperty("estado")
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/formas-pago/4",
        "PUT /api/v1/formas-pago/4",
        "DELETE /api/v1/formas-pago/4",
      ])
    })

    it("reactivar desde la edición: PUT de los datos y luego /activar", async () => {
      fetchSimulado.mockImplementation(
        conComboSri(async (url, init) =>
          url.endsWith("/activar")
            ? respuestaApi(formaPago, 200, {
                mensaje: "Forma de pago activada correctamente",
              })
            : init?.method === "PUT"
              ? respuestaApi({ ...formaPago, estado: false }, 200, {
                  mensaje: "Forma de pago modificada correctamente",
                })
              : respuestaApi({ ...formaPago, estado: false })
        )
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/4")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      // Reactivar no es destructivo: sin confirmación.
      await screen.findByLabelText("Ubicación")
      expect(screen.queryByRole("alertdialog")).toBeNull()
      expect(metodosLlamados()).toEqual([
        "GET /api/v1/formas-pago/4",
        "PUT /api/v1/formas-pago/4",
        "PUT /api/v1/formas-pago/4/activar",
      ])
    })

    it("elimina desde su pantalla y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar("/configuracion/formas-pago/4")

      await usuario.click(
        await screen.findByRole("button", { name: "Eliminar" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Eliminar forma de pago",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Eliminar" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/formas-pago"
      )
      expect(metodosLlamados()).toContain("DELETE /api/v1/formas-pago/4")
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar("/configuracion/formas-pago/4", ["configuracion-crud:buscar"])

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
      renderizar("/configuracion/formas-pago/abc")

      expect(
        await screen.findByText("El recurso solicitado no existe")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })
  })
})
