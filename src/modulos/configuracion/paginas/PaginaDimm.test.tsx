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
  PaginaDimm,
  PaginaNuevoDimm,
} from "@/modulos/configuracion/paginas/PaginaDimm"

// Sin superior ni vigencia: JSON-B omite las propiedades null.
const dimm = {
  dimmId: 301,
  tablaRefe: "Tabla13",
  tablaDesc: "Formas de pago",
  codigo: "20",
  descri: "Otros con utilización del sistema financiero",
  porcen: "0",
  factor: 0,
  estado: true,
}

// Registro superior (de otra tabla) de `conSuperior`.
const superior = {
  dimmId: 40,
  tablaRefe: "Tabla4",
  tablaDesc: "Comprobantes",
  codigo: "01",
  descri: "Factura",
  porcen: "0",
  factor: 0,
  estado: true,
}

const conSuperior = {
  ...dimm,
  dimmSupeId: 40,
  desde: "2024-01-01",
}

const TABLAS = [
  { tablaRefe: "Tabla13", tablaDesc: "Formas de pago" },
  { tablaRefe: "Tabla4", tablaDesc: "Comprobantes" },
]

const COMBOS: Record<string, { valor: number; etiqueta: string }[]> = {
  Tabla13: [{ valor: 301, etiqueta: "Otros" }],
  Tabla4: [
    { valor: 40, etiqueta: "Factura" },
    { valor: 41, etiqueta: "Nota de venta" },
  ],
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      { path: "/configuracion/dimms/nuevo", element: <PaginaNuevoDimm /> },
      { path: "/configuracion/dimms/:dimmId", element: <PaginaDimm /> },
      { path: "/configuracion/dimms", element: <Ubicacion /> },
    ],
  })
}

const cuerpoEnviado = (metodo: string): unknown => {
  const llamada = vi
    .mocked(fetch)
    .mock.calls.find(([, init]) => init?.method === metodo)
  return JSON.parse(String(llamada?.[1]?.body))
}

// clienteHttp envía siempre el método (GET incluido).
const esLectura = (init?: RequestInit) => (init?.method ?? "GET") === "GET"

/** Peticiones de escritura hechas, en orden, como "MÉTODO /ruta". */
const escrituras = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => !esLectura(init))
    .map(([url, init]) => `${init?.method} ${String(url)}`)

type Usuario = ReturnType<typeof userEvent.setup>

async function elegir(usuario: Usuario, etiqueta: string, opcion: string) {
  const campo = await screen.findByLabelText(etiqueta)
  await vi.waitFor(() =>
    expect(campo.hasAttribute("disabled") || campo.ariaDisabled).toBeFalsy()
  )
  await usuario.click(campo)
  await usuario.click(await screen.findByRole("option", { name: opcion }))
}

describe("PaginaDimm", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /**
   * Tablas, combos y detalles (`registros` por id); el resto (POST, PUT,
   * DELETE) lo responde `escritura`.
   */
  const simular = (
    registros: Record<number, object>,
    escritura: (
      url: string,
      init?: RequestInit
    ) => Promise<Response> = async () => respuestaApi(null)
  ) =>
    fetchSimulado.mockImplementation(async (url, init) => {
      const ruta = String(url)
      if (!esLectura(init)) {
        return escritura(ruta, init)
      }
      if (ruta.endsWith("/dimms/tablas")) {
        return respuestaApi(TABLAS)
      }
      const combo = /\/dimms\/combo\?tablaRefe=(\w+)/.exec(ruta)
      if (combo) {
        return respuestaApi(COMBOS[combo[1] ?? ""] ?? [])
      }
      const id = Number(/\/dimms\/(\d+)$/.exec(ruta)?.[1])
      return registros[id]
        ? respuestaApi(registros[id])
        : respuestaApi(null, 404, { mensaje: "Recurso no encontrado" })
    })

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  describe("alta", () => {
    async function llenarAlta(usuario: Usuario) {
      await usuario.type(await screen.findByLabelText("Identificador"), "301")
      await usuario.type(screen.getByLabelText("Tabla"), "Tabla13")
      await usuario.type(
        screen.getByLabelText("Descripción de la tabla"),
        "Formas de pago"
      )
      await usuario.type(screen.getByLabelText("Código"), "20")
      await usuario.type(screen.getByLabelText("Descripción"), "Otros")
      await elegir(usuario, "Factor", "Impuesto")
    }

    it("crea el registro sin superior ni vigencia y vuelve al listado", async () => {
      simular({}, async () =>
        respuestaApi(dimm, 201, {
          mensaje: "Registro DIMM creado correctamente",
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/nuevo")

      await llenarAlta(usuario)
      await usuario.clear(screen.getByLabelText("Porcentaje"))
      await usuario.type(screen.getByLabelText("Porcentaje"), "12.5")
      await usuario.click(
        screen.getByRole("button", { name: "Crear registro" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/dimms"
      )
      expect(cuerpoEnviado("POST")).toEqual({
        dimmId: 301,
        dimmSupeId: null,
        tablaRefe: "Tabla13",
        tablaDesc: "Formas de pago",
        codigo: "20",
        descri: "Otros",
        porcen: "12.5",
        factor: 1,
        desde: null,
        hasta: null,
      })
    })

    it("elige el superior por tabla y luego por registro", async () => {
      simular({}, async () =>
        respuestaApi(dimm, 201, {
          mensaje: "Registro DIMM creado correctamente",
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/nuevo")

      await llenarAlta(usuario)
      // Sin tabla no hay registros que elegir.
      const registro = screen.getByLabelText("Registro superior")
      expect(
        registro.hasAttribute("disabled") || registro.ariaDisabled
      ).toBeTruthy()
      await elegir(
        usuario,
        "Tabla del registro superior",
        "Tabla4 · Comprobantes"
      )
      await elegir(usuario, "Registro superior", "Nota de venta")
      await usuario.click(
        screen.getByRole("button", { name: "Crear registro" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("POST")).toMatchObject({ dimmSupeId: 41 })
      expect(cuerpoEnviado("POST")).not.toHaveProperty("tablaSupe")
    })

    it("al cambiar la tabla del superior se descarta el registro elegido", async () => {
      simular({})
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/nuevo")

      await elegir(
        usuario,
        "Tabla del registro superior",
        "Tabla4 · Comprobantes"
      )
      await elegir(usuario, "Registro superior", "Factura")
      await elegir(
        usuario,
        "Tabla del registro superior",
        "Tabla13 · Formas de pago"
      )

      const registro = screen.getByLabelText("Registro superior")
      await vi.waitFor(() =>
        expect(registro.textContent).not.toContain("Factura")
      )
    })

    it("presenta los campos en tres secciones", async () => {
      simular({})
      renderizar("/configuracion/dimms/nuevo")

      const tabla = await screen.findByRole("region", {
        name: "Tabla de referencia",
      })
      const datos = screen.getByRole("region", { name: "Datos del registro" })
      const vigencia = screen.getByRole("region", { name: "Vigencia" })
      expect(within(tabla).getByLabelText("Identificador")).toBeTruthy()
      expect(within(tabla).getByLabelText("Registro superior")).toBeTruthy()
      expect(within(datos).getByLabelText("Porcentaje")).toBeTruthy()
      expect(within(datos).getByLabelText("Factor")).toBeTruthy()
      expect(
        within(vigencia).getByLabelText("Desde").getAttribute("type")
      ).toBe("date")
      expect(
        within(vigencia).getByLabelText("Hasta").getAttribute("type")
      ).toBe("date")
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("valida en el front sin llamar a guardar", async () => {
      simular({})
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/nuevo")

      await usuario.click(
        await screen.findByRole("button", { name: "Crear registro" })
      )

      expect(
        await screen.findByText("El identificador es obligatorio")
      ).toBeTruthy()
      expect(screen.getByText("El factor es obligatorio")).toBeTruthy()
      expect(escrituras()).toEqual([])
    })

    it("muestra en cada campo los errores del back-end", async () => {
      simular({}, async () =>
        respuestaApi(null, 409, {
          mensaje: "El registro entra en conflicto con datos existentes",
          errores: [
            {
              campo: "dimmId",
              detalle: "Ya existe un registro con este identificador",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/nuevo")

      await llenarAlta(usuario)
      await usuario.click(
        screen.getByRole("button", { name: "Crear registro" })
      )

      const error = await screen.findByText(
        "Ya existe un registro con este identificador"
      )
      expect(
        screen.getByLabelText("Identificador").getAttribute("aria-describedby")
      ).toContain(error.id)
    })

    it("enfoca el identificador al abrir", async () => {
      simular({})
      renderizar("/configuracion/dimms/nuevo")

      const id = await screen.findByLabelText("Identificador")
      await vi.waitFor(() => expect(document.activeElement).toBe(id))
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar("/configuracion/dimms/nuevo", ["configuracion-crud:buscar"])

      expect(
        await screen.findByText("No tiene permiso para crear registros DIMM.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    const escritura = async (url: string, init?: RequestInit) =>
      url.endsWith("/activar")
        ? respuestaApi(dimm, 200, {
            mensaje: "Registro DIMM activado correctamente",
          })
        : init?.method === "PUT"
          ? respuestaApi(dimm, 200, {
              mensaje: "Registro DIMM modificado correctamente",
            })
          : respuestaApi(null, 200, {
              mensaje: "Registro DIMM eliminado correctamente",
            })

    it("identificador y tabla son de solo lectura", async () => {
      simular({ 301: dimm }, escritura)
      renderizar("/configuracion/dimms/301")

      expect(
        await screen.findByRole("heading", { name: dimm.descri })
      ).toBeTruthy()
      expect(
        screen.getByLabelText("Identificador").hasAttribute("readonly")
      ).toBe(true)
      expect(screen.getByLabelText("Tabla").hasAttribute("readonly")).toBe(true)
      // Se enfoca el primer campo editable.
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByLabelText("Descripción de la tabla")
        )
      )
    })

    it("preselecciona la tabla del superior y conserva superior y vigencia en el PUT", async () => {
      simular({ 301: conSuperior, 40: superior }, escritura)
      const usuario = userEvent.setup()
      renderizar({
        pathname: "/configuracion/dimms/301",
        state: { retorno: "?tablaRefe=Tabla13" },
      })

      const tablaSupe = await screen.findByLabelText(
        "Tabla del registro superior"
      )
      await vi.waitFor(() =>
        expect(tablaSupe.textContent).toContain("Tabla4 · Comprobantes")
      )
      await vi.waitFor(() =>
        expect(
          screen.getByLabelText("Registro superior").textContent
        ).toContain("Factura")
      )
      await usuario.type(screen.getByLabelText("Código"), "1")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/dimms?tablaRefe=Tabla13"
      )
      expect(cuerpoEnviado("PUT")).toEqual({
        dimmId: 301,
        dimmSupeId: 40,
        tablaRefe: "Tabla13",
        tablaDesc: "Formas de pago",
        codigo: "201",
        descri: dimm.descri,
        porcen: "0",
        factor: 0,
        desde: "2024-01-01",
        hasta: null,
      })
    })

    it("quita el superior eligiendo «Sin registro superior»", async () => {
      simular({ 301: conSuperior, 40: superior }, escritura)
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/301")

      await elegir(
        usuario,
        "Tabla del registro superior",
        "Sin registro superior"
      )
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).toMatchObject({ dimmSupeId: null })
    })

    it("desactivar pide confirmación: PUT de los datos y luego DELETE", async () => {
      simular({ 301: dimm }, escritura)
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/301")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Desactivar registro DIMM",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).not.toHaveProperty("estado")
      expect(escrituras()).toEqual([
        "PUT /api/v1/dimms/301",
        "DELETE /api/v1/dimms/301",
      ])
    })

    it("reactivar desde la edición: PUT de los datos y luego /activar", async () => {
      simular({ 301: { ...dimm, estado: false } }, escritura)
      const usuario = userEvent.setup()
      renderizar("/configuracion/dimms/301")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      await screen.findByLabelText("Ubicación")
      expect(screen.queryByRole("alertdialog")).toBeNull()
      expect(escrituras()).toEqual([
        "PUT /api/v1/dimms/301",
        "PUT /api/v1/dimms/301/activar",
      ])
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      simular({ 301: dimm }, escritura)
      renderizar("/configuracion/dimms/301", ["configuracion-crud:buscar"])

      const codigo = await screen.findByLabelText("Código")
      expect(codigo.closest("fieldset")?.disabled).toBe(true)
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
      expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull()
      expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy()
    })

    it("un id no numérico muestra que el recurso no existe", async () => {
      renderizar("/configuracion/dimms/abc")

      expect(
        await screen.findByText("El recurso solicitado no existe")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })
  })
})
