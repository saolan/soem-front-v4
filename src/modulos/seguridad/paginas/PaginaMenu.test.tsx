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
  PaginaMenu,
  PaginaNuevoMenu,
} from "@/modulos/seguridad/paginas/PaginaMenu"

// Seguridad › Mantenimientos › Menús, y Configuración › Bodegas.
const nodo = (
  menuId: number,
  descri: string,
  hijos: unknown[] = [],
  paginaRuta?: string
) => ({
  menuId,
  descri,
  detall: paginaRuta !== undefined,
  estado: true,
  ...(paginaRuta ? { paginaRuta } : {}),
  hijos,
})

const arbol = [
  nodo(1, "Seguridad", [
    nodo(2, "Mantenimientos", [nodo(3, "Menús", [], "/seguridad/menus")]),
  ]),
  nodo(10, "Configuración", [
    nodo(11, "Bodegas", [], "/configuracion/bodegas"),
  ]),
]

const bodegas = {
  menuId: 11,
  menuSupeId: 10,
  descri: "Bodegas",
  paginaRuta: "/configuracion/bodegas",
  detall: true,
  estado: true,
}

const TODOS = [
  "seguridad-crud:buscar",
  "seguridad-crud:crear",
  "seguridad-crud:modificar",
  "seguridad-crud:eliminar",
]

const RUTA = "/seguridad/menus"

// Edición abierta desde el listado filtrado (estadoRetorno del listado).
const DESDE_LISTADO = {
  pathname: `${RUTA}/11`,
  state: { retorno: "?pagina=2&descri=bod" },
}

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      { path: `${RUTA}/nuevo`, element: <PaginaNuevoMenu /> },
      { path: `${RUTA}/:menuId`, element: <PaginaMenu /> },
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

/** Escrituras hechas, en orden, como "MÉTODO /ruta" (sin los GET). */
const escrituras = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => (init?.method ?? "GET") !== "GET")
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

describe("PaginaMenu", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /** Árbol, detalle y la respuesta de las escrituras. */
  const responder = (
    detalle: object,
    escritura: (init: RequestInit) => Response
  ) =>
    fetchSimulado.mockImplementation(async (url, init) =>
      String(url) === "/api/v1/menus/arbol"
        ? respuestaApi(arbol)
        : init?.method && init.method !== "GET"
          ? escritura(init)
          : respuestaApi(detalle)
    )

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  describe("alta", () => {
    beforeEach(() => {
      responder(bodegas, () =>
        respuestaApi(bodegas, 201, { mensaje: "Menú creado correctamente" })
      )
    })

    it("crea una página dentro de un grupo y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.type(await screen.findByLabelText("Descripción"), "Bodegas")
      await elegir(usuario, "Menú superior", "Configuración")
      await usuario.type(
        screen.getByLabelText("Ruta"),
        "/configuracion/bodegas"
      )
      await usuario.click(screen.getByRole("button", { name: "Crear menú" }))

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(RUTA)
      expect(escrituras()).toEqual(["POST /api/v1/menus"])
      expect(cuerpoEnviado("POST")).toEqual({
        menuSupeId: 10,
        descri: "Bodegas",
        paginaRuta: "/configuracion/bodegas",
        detall: true,
        estado: true,
      })
    })

    it("un grupo raíz no pide ruta y la envía null", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.type(
        await screen.findByLabelText("Descripción"),
        "Reportes"
      )
      await usuario.click(screen.getByRole("switch", { name: "Es una página" }))
      expect(screen.queryByLabelText("Ruta")).toBeNull()
      await usuario.click(screen.getByRole("button", { name: "Crear menú" }))

      await screen.findByLabelText("Ubicación")
      expect(cuerpoEnviado("POST")).toEqual({
        menuSupeId: null,
        descri: "Reportes",
        paginaRuta: null,
        detall: false,
        estado: true,
      })
    })

    it("valida en el front sin llamar al API", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.click(
        await screen.findByRole("button", { name: "Crear menú" })
      )

      expect(
        await screen.findByText("La descripción es obligatoria")
      ).toBeTruthy()
      const error = screen.getByText("La ruta es obligatoria en una página")
      expect(
        screen.getByLabelText("Ruta").getAttribute("aria-describedby")
      ).toContain(error.id)
      expect(escrituras()).toEqual([])
    })

    it("no ofrece grupos donde se pasaría de 3 niveles", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.click(await screen.findByLabelText("Menú superior"))
      expect(
        await screen.findByRole("option", {
          name: "Seguridad › Mantenimientos",
        })
      ).toBeTruthy()
      // Las páginas no pueden contener submenús.
      expect(screen.queryByRole("option", { name: /Bodegas/ })).toBeNull()
    })

    it("muestra en el campo el 409 de ruta repetida", async () => {
      responder(bodegas, () =>
        respuestaApi(null, 409, {
          mensaje: "El menú entra en conflicto con datos existentes",
          errores: [
            { campo: "paginaRuta", detalle: "Ya existe un menú con esta ruta" },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.type(await screen.findByLabelText("Descripción"), "Bodegas")
      await usuario.type(
        screen.getByLabelText("Ruta"),
        "/configuracion/bodegas"
      )
      await usuario.click(screen.getByRole("button", { name: "Crear menú" }))

      const error = await screen.findByText("Ya existe un menú con esta ruta")
      expect(
        screen.getByLabelText("Ruta").getAttribute("aria-describedby")
      ).toContain(error.id)
      expect(
        screen.getByText("El menú entra en conflicto con datos existentes")
      ).toBeTruthy()
    })

    it("muestra en el menú superior el 400 de jerarquía", async () => {
      responder(bodegas, () =>
        respuestaApi(null, 400, {
          mensaje: "El menú no puede tener más de 3 niveles",
          errores: [
            {
              campo: "menuSupeId",
              detalle: "El menú no puede tener más de 3 niveles",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.type(await screen.findByLabelText("Descripción"), "Nuevo")
      await usuario.type(screen.getByLabelText("Ruta"), "/nuevo")
      await usuario.click(screen.getByRole("button", { name: "Crear menú" }))

      const errores = await screen.findAllByText(
        "El menú no puede tener más de 3 niveles"
      )
      const campo = screen.getByLabelText("Menú superior")
      expect(
        errores.some((e) =>
          campo.getAttribute("aria-describedby")?.includes(e.id)
        )
      ).toBe(true)
    })

    it("enfoca la descripción y no muestra el estado", async () => {
      renderizar(`${RUTA}/nuevo`)

      const descri = await screen.findByLabelText("Descripción")
      expect(descri.getAttribute("maxlength")).toBe("100")
      expect(screen.getByLabelText("Ruta").getAttribute("maxlength")).toBe(
        "255"
      )
      await vi.waitFor(() => expect(document.activeElement).toBe(descri))
      expect(screen.queryByRole("switch", { name: "Estado" })).toBeNull()
    })

    it("explica bajo el interruptor la diferencia entre página y grupo", async () => {
      renderizar(`${RUTA}/nuevo`)

      const tipo = await screen.findByRole("switch", { name: "Es una página" })
      const ayuda = screen.getByText(
        "Una página abre una pantalla de la aplicación; un grupo solo contiene otras opciones."
      )
      expect(tipo.getAttribute("aria-describedby")).toContain(ayuda.id)
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar(`${RUTA}/nuevo`, ["seguridad-crud:buscar"])

      expect(
        await screen.findByText("No tiene permiso para crear menús.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      responder(bodegas, (init) =>
        init.method === "PUT"
          ? respuestaApi(
              { menuId: 11, ...(JSON.parse(String(init.body)) as object) },
              200,
              { mensaje: "Menú modificado correctamente" }
            )
          : respuestaApi(null, 200, { mensaje: "Menú eliminado correctamente" })
      )
    })

    it("muestra las migas de pan con el listado", async () => {
      renderizar(`${RUTA}/11`)

      expect(
        await screen.findByRole("heading", { name: "Bodegas" })
      ).toBeTruthy()
      const migas = screen.getByRole("navigation", {
        name: "Ruta de navegación",
      })
      expect(within(migas).getByRole("link", { name: "Menús" })).toBeTruthy()
    })

    it("al guardar hace PUT del registro completo y vuelve al listado con sus filtros", async () => {
      const usuario = userEvent.setup()
      renderizar(DESDE_LISTADO)

      const descri = await screen.findByLabelText("Descripción")
      await usuario.clear(descri)
      await usuario.type(descri, "Bodegas y almacenes")
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(
        `${RUTA}?pagina=2&descri=bod`
      )
      expect(escrituras()).toEqual(["PUT /api/v1/menus/11"])
      expect(cuerpoEnviado("PUT")).toEqual({
        ...bodegas,
        menuId: undefined,
        descri: "Bodegas y almacenes",
      })
    })

    it("desactivar pide confirmación y lo aplica en el mismo PUT", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/11`)

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      await usuario.click(
        within(
          await screen.findByRole("alertdialog", { name: "Desactivar menú" })
        ).getByRole("button", { name: "Desactivar" })
      )

      await screen.findByLabelText("Ubicación")
      expect(escrituras()).toEqual(["PUT /api/v1/menus/11"])
      expect(cuerpoEnviado("PUT")).toMatchObject({ estado: false })
    })

    it("cancelar la desactivación no envía nada", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/11`)

      await usuario.click(await screen.findByRole("switch", { name: "Estado" }))
      await usuario.click(
        screen.getByRole("button", { name: "Guardar cambios" })
      )
      await usuario.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", {
          name: "Cancelar",
        })
      )

      expect(escrituras()).toEqual([])
      expect(screen.queryByLabelText("Ubicación")).toBeNull()
    })

    it("un grupo con submenús no puede volverse página ni ubicarse dentro de sí", async () => {
      responder(
        {
          menuId: 2,
          menuSupeId: 1,
          descri: "Mantenimientos",
          detall: false,
          estado: true,
        },
        () => respuestaApi(null)
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/2`)

      const tipo = await screen.findByRole("switch", { name: "Es una página" })
      await vi.waitFor(() =>
        expect(tipo.hasAttribute("data-disabled")).toBe(true)
      )
      expect(
        screen.getByText(/Tiene submenús: no puede ser una página\.$/)
      ).toBeTruthy()

      await usuario.click(screen.getByLabelText("Menú superior"))
      expect(
        await screen.findByRole("option", { name: "Seguridad" })
      ).toBeTruthy()
      expect(
        screen.queryByRole("option", { name: "Seguridad › Mantenimientos" })
      ).toBeNull()
    })

    it("elimina desde su pantalla y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/11`)

      await usuario.click(
        await screen.findByRole("button", { name: "Eliminar" })
      )
      await usuario.click(
        within(
          await screen.findByRole("alertdialog", { name: "Eliminar menú" })
        ).getByRole("button", { name: "Eliminar" })
      )

      expect((await screen.findByLabelText("Ubicación")).textContent).toBe(RUTA)
      expect(escrituras()).toEqual(["DELETE /api/v1/menus/11"])
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar(`${RUTA}/11`, ["seguridad-crud:buscar"])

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
