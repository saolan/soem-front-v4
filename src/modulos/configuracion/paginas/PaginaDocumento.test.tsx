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
  PaginaDocumento,
  PaginaNuevoDocumento,
} from "@/modulos/configuracion/paginas/PaginaDocumento"

// Altas con muchos campos y listas: superan los 5 s por defecto con la suite
// completa en paralelo.
const TIEMPO_ALTA = 15_000

const CATALOGOS = {
  modulos: [
    { valor: 6350, etiqueta: "CAJA" },
    { valor: 6351, etiqueta: "CONTABILIDAD" },
    { valor: 6352, etiqueta: "EGRESO VENTAS" },
    { valor: 6353, etiqueta: "INGRESO COMPRAS" },
    { valor: 6354, etiqueta: "CUENTAS POR COBRAR" },
    { valor: 6355, etiqueta: "CUENTAS POR PAGAR" },
  ],
  tiposComprobante: [
    { valor: 40, etiqueta: "01 - Factura" },
    { valor: 41, etiqueta: "04 - Nota de crédito" },
  ],
  codigosComprobante: [
    { valor: "01", etiqueta: "01 - Factura" },
    { valor: "04", etiqueta: "04 - Nota de crédito" },
    { valor: "07", etiqueta: "07 - Comprobante de retención" },
  ],
  ambientes: [
    { valor: "1", etiqueta: "1 - Pruebas" },
    { valor: "2", etiqueta: "2 - Producción" },
  ],
  tiposEmision: [{ valor: "1", etiqueta: "1 - Normal" }],
  documentosElectronicos: [
    { valor: "Ninguno", etiqueta: "No es electrónico" },
    { valor: "Factura", etiqueta: "Factura" },
  ],
  tiposRetencion: [
    { valor: "Ninguna", etiqueta: "Sin retención" },
    { valor: "Electronica", etiqueta: "Electrónica" },
  ],
  tiposMovimiento: [
    { valor: "PAGO-COBRO", etiqueta: "Pago / cobro" },
    { valor: "ANTICIPO", etiqueta: "Anticipo" },
  ],
}

const COMBO = [
  { valor: 5, etiqueta: "Factura" },
  { valor: 6, etiqueta: "Nota de crédito" },
]

// Factura de venta: solo llega el bloque de su módulo (JSON-B omite los null).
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

// Documento heredado sin especialización.
const heredado = {
  documentoId: 9,
  descri: "Documento antiguo",
  numero: 3,
  contab: false,
  format: "antiguo.jasper",
  copias: 0,
  enviaCorreo: false,
  factor: 0,
  estado: true,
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
      {
        path: "/configuracion/documentos/nuevo",
        element: <PaginaNuevoDocumento />,
      },
      {
        path: "/configuracion/documentos/:documentoId",
        element: <PaginaDocumento />,
      },
      { path: "/configuracion/documentos", element: <Ubicacion /> },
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

describe("PaginaDocumento", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /**
   * Catálogos, combo y detalles (`registros` por id); el resto (POST, PUT,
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
      if (ruta.endsWith("/documentos/catalogos")) {
        return respuestaApi(CATALOGOS)
      }
      if (ruta.endsWith("/documentos/combo")) {
        return respuestaApi(COMBO)
      }
      const id = Number(/\/documentos\/(\d+)$/.exec(ruta)?.[1])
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
    async function llenarComunes(usuario: Usuario) {
      await usuario.type(await screen.findByLabelText("Descripción"), "Venta")
      await usuario.type(screen.getByLabelText("Número"), "1")
      await usuario.type(
        screen.getByLabelText("Formato de impresión"),
        "venta.jasper"
      )
      await elegir(usuario, "Factor", "Resta")
    }

    it(
      "crea un egreso: muestra su sección y deriva el código del comprobante",
      async () => {
        simular({}, async () =>
          respuestaApi(factura, 201, {
            mensaje: "Documento creado correctamente",
          })
        )
        const usuario = userEvent.setup()
        renderizar("/configuracion/documentos/nuevo")

        await llenarComunes(usuario)
        expect(
          screen.queryByRole("region", { name: "Datos de egreso" })
        ).toBeNull()
        await elegir(usuario, "Módulo", "EGRESO VENTAS")
        const seccion = await screen.findByRole("region", {
          name: "Datos de egreso",
        })
        await elegir(
          usuario,
          "Tipo de comprobante del SRI",
          "04 - Nota de crédito"
        )
        const codigo = within(seccion).getByLabelText("Código de comprobante")
        await vi.waitFor(() =>
          expect((codigo as HTMLInputElement).value).toBe("04")
        )
        expect(codigo.hasAttribute("readonly")).toBe(true)
        await elegir(usuario, "Documento electrónico", "Factura")
        await elegir(usuario, "Ambiente", "1 - Pruebas")
        await elegir(usuario, "Tipo de emisión", "1 - Normal")
        await usuario.type(screen.getByLabelText("Máximo de registros"), "30")
        await usuario.click(
          screen.getByRole("switch", { name: "Genera cuenta por cobrar" })
        )
        await usuario.click(
          screen.getByRole("button", { name: "Crear documento" })
        )

        expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
          "/configuracion/documentos"
        )
        expect(cuerpoEnviado("POST")).toEqual({
          documentoSupeId: null,
          descri: "Venta",
          numero: 1,
          contab: false,
          format: "venta.jasper",
          copias: 1,
          enviaCorreo: false,
          factor: -1,
          moduloId: 6352,
          docuCaja: null,
          docuEgre: {
            dimmId: 41,
            tipoComp: "04",
            maximoRegi: 30,
            generaAnex: false,
            generaCxc: true,
            generaImpu: false,
            afectaCaja: false,
            documeElec: "Factura",
            ambien: "1",
            tipoEmis: "1",
            forma2: null,
            impresDesc: null,
            imprimDire: false,
          },
          docuIngr: null,
          docuMoviEgre: null,
          docuMoviIngr: null,
        })
      },
      TIEMPO_ALTA
    )

    it(
      "al cambiar de módulo solo envía el bloque del último elegido",
      async () => {
        simular({}, async () =>
          respuestaApi(factura, 201, {
            mensaje: "Documento creado correctamente",
          })
        )
        const usuario = userEvent.setup()
        renderizar("/configuracion/documentos/nuevo")

        await llenarComunes(usuario)
        await elegir(usuario, "Módulo", "CAJA")
        await usuario.click(
          await screen.findByRole("switch", { name: "Abre la caja" })
        )
        await elegir(usuario, "Módulo", "CUENTAS POR PAGAR")
        expect(
          screen.queryByRole("region", { name: "Datos de caja" })
        ).toBeNull()
        await elegir(usuario, "Tipo de movimiento", "Anticipo")
        await elegir(usuario, "Documento superior", "Nota de crédito")
        await usuario.click(
          screen.getByRole("button", { name: "Crear documento" })
        )

        await screen.findByLabelText("Ubicación")
        expect(cuerpoEnviado("POST")).toMatchObject({
          moduloId: 6355,
          documentoSupeId: 6,
          docuCaja: null,
          docuMoviIngr: { tipo: "ANTICIPO" },
        })
      },
      TIEMPO_ALTA
    )

    it("muestra primero el módulo y lo enfoca al cargar los catálogos", async () => {
      simular({})
      renderizar("/configuracion/documentos/nuevo")

      const modulo = await screen.findByLabelText("Módulo")
      await vi.waitFor(() => expect(document.activeElement).toBe(modulo))
      const secciones = screen
        .getAllByRole("region")
        .map((region) => region.getAttribute("aria-labelledby"))
        .map((id) => (id ? document.getElementById(id)?.textContent : null))
      expect(secciones.slice(0, 2)).toEqual([
        "Módulo del documento",
        "Datos del documento",
      ])
    })

    it("valida en el front los comunes y el bloque a la vez sin llamar a guardar", async () => {
      simular({})
      const usuario = userEvent.setup()
      renderizar("/configuracion/documentos/nuevo")

      await elegir(usuario, "Módulo", "INGRESO COMPRAS")
      await usuario.click(
        screen.getByRole("button", { name: "Crear documento" })
      )

      expect(
        await screen.findByText("La descripción es obligatoria")
      ).toBeTruthy()
      expect(
        screen.getByText("El tipo de retención es obligatorio")
      ).toBeTruthy()
      expect(
        screen.getByText("El formato alternativo es obligatorio")
      ).toBeTruthy()
      expect(escrituras()).toEqual([])
    })

    it("muestra en cada campo los errores del back-end, también los anidados", async () => {
      simular({}, async () =>
        respuestaApi(null, 400, {
          mensaje: "El código 9 no existe o está inactivo en DocuElecT2",
          errores: [
            {
              campo: "docuMoviEgre.tipo",
              detalle:
                "El tipo de movimiento debe ser PAGO-COBRO, ANTICIPO o DEPOSITO",
            },
            {
              campo: "descri",
              detalle: "Ya existe un documento con esta descripción",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/documentos/nuevo")

      await llenarComunes(usuario)
      await elegir(usuario, "Módulo", "CUENTAS POR COBRAR")
      await elegir(usuario, "Tipo de movimiento", "Pago / cobro")
      await usuario.click(
        screen.getByRole("button", { name: "Crear documento" })
      )

      const error = await screen.findByText(
        "Ya existe un documento con esta descripción"
      )
      expect(
        screen.getByLabelText("Descripción").getAttribute("aria-describedby")
      ).toContain(error.id)
      const errorTipo = screen.getByText(
        "El tipo de movimiento debe ser PAGO-COBRO, ANTICIPO o DEPOSITO"
      )
      expect(
        screen
          .getByLabelText("Tipo de movimiento")
          .getAttribute("aria-describedby")
      ).toContain(errorTipo.id)
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar("/configuracion/documentos/nuevo", [
        "configuracion-crud:buscar",
      ])

      expect(
        await screen.findByText("No tiene permiso para crear documentos.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    it("al editar enfoca la descripción", async () => {
      simular({ 5: factura })
      renderizar("/configuracion/documentos/5")

      const descri = await screen.findByLabelText("Descripción")
      await vi.waitFor(() => expect(document.activeElement).toBe(descri))
    })

    it("carga el documento con su sección y el módulo bloqueado", async () => {
      simular({ 5: factura })
      renderizar("/configuracion/documentos/5")

      expect(
        await screen.findByRole("heading", { level: 1, name: "Factura" })
      ).toBeTruthy()
      const seccion = screen.getByRole("region", { name: "Datos de egreso" })
      expect(
        (
          within(seccion).getByLabelText(
            "Código de comprobante"
          ) as HTMLInputElement
        ).value
      ).toBe("01")
      const modulo = screen.getByLabelText("Módulo")
      expect(
        modulo.hasAttribute("disabled") || modulo.ariaDisabled
      ).toBeTruthy()
      // Con los catálogos, el módulo se muestra con su etiqueta.
      await vi.waitFor(() =>
        expect(modulo.textContent).toContain("EGRESO VENTAS")
      )
      // El documento no se ofrece como su propio superior.
      const usuario = userEvent.setup()
      await usuario.click(screen.getByLabelText("Documento superior"))
      expect(screen.queryByRole("option", { name: "Factura" })).toBeNull()
      expect(
        screen.getByRole("option", { name: "Nota de crédito" })
      ).toBeTruthy()
    })

    it("muestra el módulo guardado aunque ya esté inactivo", async () => {
      // CAJA desactivado: no llega en catálogos, pero el documento conserva
      // su módulo y se sigue modificando.
      const caja = {
        ...factura,
        documentoId: 7,
        descri: "Apertura",
        moduloId: 6350,
        moduloDescri: "CAJA",
        docuEgre: undefined,
        docuCaja: { abreCaja: true },
      }
      fetchSimulado.mockImplementation(async (url) => {
        const ruta = String(url)
        if (ruta.endsWith("/documentos/catalogos")) {
          return respuestaApi({
            ...CATALOGOS,
            modulos: CATALOGOS.modulos.filter(({ valor }) => valor !== 6350),
          })
        }
        if (ruta.endsWith("/documentos/combo")) {
          return respuestaApi(COMBO)
        }
        return respuestaApi(caja)
      })
      renderizar("/configuracion/documentos/7")

      expect(
        await screen.findByRole("region", { name: "Datos de caja" })
      ).toBeTruthy()
      const modulo = screen.getByLabelText("Módulo")
      await vi.waitFor(() => expect(modulo.textContent).toContain("CAJA"))
      expect(modulo.textContent).not.toContain("Módulo inactivo")
    })

    it("guarda los cambios con PUT y el bloque del módulo", async () => {
      simular({ 5: factura }, async () =>
        respuestaApi(factura, 200, {
          mensaje: "Documento modificado correctamente",
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/documentos/5")

      const guardar = await screen.findByRole("button", {
        name: "Guardar cambios",
      })
      expect(guardar.hasAttribute("disabled")).toBe(true)
      await usuario.clear(screen.getByLabelText("Copias"))
      await usuario.type(screen.getByLabelText("Copias"), "3")
      await usuario.click(guardar)

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        "/configuracion/documentos"
      )
      expect(escrituras()).toEqual(["PUT /api/v1/documentos/5"])
      expect(cuerpoEnviado("PUT")).toMatchObject({
        copias: 3,
        moduloId: 6352,
        docuEgre: { dimmId: 40, tipoComp: "01", maximoRegi: 30 },
        docuIngr: null,
      })
    })

    it("al desactivar pide confirmación y luego aplica el DELETE", async () => {
      simular({ 5: factura }, async (_url, init) =>
        respuestaApi(init?.method === "DELETE" ? null : factura, 200, {
          mensaje: "ok",
        })
      )
      const usuario = userEvent.setup()
      renderizar("/configuracion/documentos/5")

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      const dialogo = await screen.findByRole("alertdialog")
      await usuario.click(
        within(dialogo).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(escrituras()).toEqual([
        "PUT /api/v1/documentos/5",
        "DELETE /api/v1/documentos/5",
      ])
    })

    it("un documento sin módulo se muestra solo para consulta", async () => {
      simular({ 9: heredado })
      renderizar("/configuracion/documentos/9")

      expect(
        await screen.findByText(
          "El documento no tiene módulo asignado en la base de datos y no puede modificarse."
        )
      ).toBeTruthy()
      expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy()
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
    })

    it("sin permiso de modificar se muestra solo para consulta", async () => {
      simular({ 5: factura })
      renderizar("/configuracion/documentos/5", ["configuracion-crud:buscar"])

      expect(await screen.findByRole("button", { name: "Volver" })).toBeTruthy()
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
    })

    it("un id inexistente muestra el error del API", async () => {
      simular({})
      renderizar("/configuracion/documentos/77")

      expect(await screen.findByText("Recurso no encontrado")).toBeTruthy()
    })
  })
})
