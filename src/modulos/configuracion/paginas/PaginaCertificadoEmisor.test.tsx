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
  PaginaCertificadoEmisor,
  PaginaNuevoCertificadoEmisor,
} from "@/modulos/configuracion/paginas/PaginaCertificadoEmisor"

// CertEmisDTO sin el id: cuerpo esperado de POST/PUT.
const datos = {
  descri: "Security Data",
  certCn: "AUTORIDAD DE CERTIFICACION SUBCA-2 SECURITY DATA",
  certOu: "ENTIDAD DE CERTIFICACION DE INFORMACION",
  certO: "SECURITY DATA S.A. 2",
  certC: "EC",
  certOid: "1.3.6.1.4.1.37746.3.11",
  certOrganiIden: "2.5.4.97",
  estado: true,
}

const certificado = { certEmisId: 3, ...datos }

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

const RUTA = "/configuracion/certificados-emisor"

// Edición abierta desde el listado filtrado (estadoRetorno del listado).
const DESDE_LISTADO = {
  pathname: `${RUTA}/3`,
  state: { retorno: "?pagina=2&descri=sec" },
}

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      { path: `${RUTA}/nuevo`, element: <PaginaNuevoCertificadoEmisor /> },
      { path: `${RUTA}/:certEmisId`, element: <PaginaCertificadoEmisor /> },
      { path: RUTA, element: <Ubicacion /> },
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

/** Llena los campos del alta con `datos`. */
async function llenarAlta(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.type(await screen.findByLabelText("Descripción"), datos.descri)
  await usuario.type(screen.getByLabelText("Nombre común (CN)"), datos.certCn)
  await usuario.type(
    screen.getByLabelText("Unidad organizacional (OU)"),
    datos.certOu
  )
  await usuario.type(screen.getByLabelText("Organización (O)"), datos.certO)
  await usuario.type(screen.getByLabelText("País (C)"), datos.certC)
  await usuario.type(screen.getByLabelText("OID de la política"), datos.certOid)
  await usuario.type(
    screen.getByLabelText("OID del identificador de organización"),
    datos.certOrganiIden
  )
}

describe("PaginaCertificadoEmisor", () => {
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
    it("crea el certificado emisor activo y vuelve al listado", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(certificado, 201, {
          mensaje: "Certificado emisor creado correctamente",
        })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await llenarAlta(usuario)
      await usuario.click(
        screen.getByRole("button", { name: "Crear certificado emisor" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(RUTA)
      expect(String(fetchSimulado.mock.calls[0]?.[0])).toBe(
        "/api/v1/certificados-emisor"
      )
      // `estado` es obligatorio en CertEmisDTO: el alta lo envía activo.
      expect(cuerpoEnviado("POST")).toEqual(datos)
    })

    it("valida en el front sin llamar al API", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.click(
        await screen.findByRole("button", { name: "Crear certificado emisor" })
      )

      expect(
        await screen.findByText("La descripción es obligatoria")
      ).toBeTruthy()
      expect(
        screen.getByText(
          "El OID del identificador de organización es obligatorio"
        )
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })

    it("rechaza un OID de organización mal formado", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await llenarAlta(usuario)
      const oid = screen.getByLabelText("OID del identificador de organización")
      await usuario.clear(oid)
      await usuario.type(oid, "2.5.4.")
      await usuario.click(
        screen.getByRole("button", { name: "Crear certificado emisor" })
      )

      const error = await screen.findByText(
        "El OID del identificador de organización no tiene un formato válido (ej. 2.5.4.97)"
      )
      expect(oid.getAttribute("aria-describedby")).toContain(error.id)
      expect(fetchSimulado).not.toHaveBeenCalled()
    })

    it("muestra en el campo el error 409 de descripción repetida", async () => {
      fetchSimulado.mockResolvedValue(
        respuestaApi(null, 409, {
          mensaje:
            "El certificado emisor entra en conflicto con datos existentes",
          errores: [
            {
              campo: "descri",
              detalle: "Ya existe un certificado emisor con esta descripción",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await llenarAlta(usuario)
      await usuario.click(
        screen.getByRole("button", { name: "Crear certificado emisor" })
      )

      const errorDescri = await screen.findByText(
        "Ya existe un certificado emisor con esta descripción"
      )
      expect(
        screen.getByLabelText("Descripción").getAttribute("aria-describedby")
      ).toBe(errorDescri.id)
      expect(
        screen.getByText(
          "El certificado emisor entra en conflicto con datos existentes"
        )
      ).toBeTruthy()
    })

    it("enfoca la descripción, limita las longitudes y no muestra el estado", async () => {
      renderizar(`${RUTA}/nuevo`)

      const descri = await screen.findByLabelText("Descripción")
      expect(descri.getAttribute("maxlength")).toBe("100")
      expect(
        screen
          .getByLabelText("OID del identificador de organización")
          .getAttribute("maxlength")
      ).toBe("24")
      await vi.waitFor(() => expect(document.activeElement).toBe(descri))
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar(`${RUTA}/nuevo`, ["configuracion-crud:buscar"])

      expect(
        await screen.findByText(
          "No tiene permiso para crear certificados emisores."
        )
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      fetchSimulado.mockImplementation(async (_url, init) =>
        init?.method === "PUT"
          ? respuestaApi(
              { certEmisId: 3, ...(JSON.parse(String(init.body)) as object) },
              200,
              { mensaje: "Certificado emisor modificado correctamente" }
            )
          : init?.method === "DELETE"
            ? respuestaApi(null, 200, {
                mensaje: "Certificado emisor eliminado correctamente",
              })
            : respuestaApi(certificado)
      )
    })

    it("muestra las migas de pan con el listado", async () => {
      renderizar(`${RUTA}/3`)

      expect(
        await screen.findByRole("heading", { name: "Security Data" })
      ).toBeTruthy()
      const migas = screen.getByRole("navigation", {
        name: "Ruta de navegación",
      })
      expect(
        within(migas).getByRole("link", { name: "Certificados emisores" })
      ).toBeTruthy()
    })

    it("al guardar hace PUT del registro completo y vuelve al listado con sus filtros", async () => {
      const usuario = userEvent.setup()
      renderizar(DESDE_LISTADO)

      const pais = await screen.findByLabelText("País (C)")
      await usuario.clear(pais)
      await usuario.type(pais, "CO")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        `${RUTA}?pagina=2&descri=sec`
      )
      expect(cuerpoEnviado("PUT")).toEqual({ ...datos, certC: "CO" })
      expect(metodosLlamados()).toEqual([
        `GET /api/v1/certificados-emisor/3`,
        `PUT /api/v1/certificados-emisor/3`,
      ])
    })

    it("desactivar pide confirmación y lo aplica en el mismo PUT", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/3`)

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Desactivar certificado emisor",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("PUT")).toEqual({ ...datos, estado: false })
      expect(metodosLlamados()).toEqual([
        `GET /api/v1/certificados-emisor/3`,
        `PUT /api/v1/certificados-emisor/3`,
      ])
    })

    it("cancelar la desactivación no envía nada", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/3`)

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog")
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Cancelar" })
      )

      expect(metodosLlamados()).toEqual([`GET /api/v1/certificados-emisor/3`])
      expect(screen.queryByLabelText("Ubicación")).toBeNull()
    })

    it("muestra en el estado el 409 por sucursales asignadas", async () => {
      const detalle =
        "El certificado emisor está asignado a 1 sucursal; reasígnelas antes de desactivarlo"
      fetchSimulado.mockImplementation(async (_url, init) =>
        init?.method === "PUT"
          ? respuestaApi(null, 409, {
              mensaje: "No se puede desactivar el certificado emisor",
              errores: [{ campo: "estado", detalle }],
            })
          : respuestaApi(certificado)
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/3`)

      const estado = await screen.findByRole("switch", { name: "Estado" })
      await usuario.click(estado)
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      await usuario.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", {
          name: "Desactivar",
        })
      )

      const error = await screen.findByText(detalle)
      expect(estado.getAttribute("aria-describedby")).toContain(error.id)
      expect(
        screen.getByText("No se puede desactivar el certificado emisor")
      ).toBeTruthy()
      expect(screen.queryByLabelText("Ubicación")).toBeNull()
    })

    it("reactivar desde la edición: PUT con estado activo, sin confirmación", async () => {
      fetchSimulado.mockImplementation(async (_url, init) =>
        init?.method === "PUT"
          ? respuestaApi(certificado, 200, {
              mensaje: "Certificado emisor modificado correctamente",
            })
          : respuestaApi({ ...certificado, estado: false })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/3`)

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      await screen.findByLabelText("Ubicación")
      expect(screen.queryByRole("alertdialog")).toBeNull()
      expect(cuerpoEnviado("PUT")).toEqual(datos)
      expect(metodosLlamados()).toEqual([
        `GET /api/v1/certificados-emisor/3`,
        `PUT /api/v1/certificados-emisor/3`,
      ])
    })

    it("elimina desde su pantalla y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/3`)

      await usuario.click(
        await screen.findByRole("button", { name: "Eliminar" })
      )
      const dialogo = await screen.findByRole("alertdialog", {
        name: "Eliminar certificado emisor",
      })
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Eliminar" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(RUTA)
      expect(metodosLlamados()).toContain(
        "DELETE /api/v1/certificados-emisor/3"
      )
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar(`${RUTA}/3`, ["configuracion-crud:buscar"])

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
      renderizar(`${RUTA}/abc`)

      expect(
        await screen.findByText("El recurso solicitado no existe")
      ).toBeTruthy()
      expect(fetchSimulado).not.toHaveBeenCalled()
    })
  })
})
