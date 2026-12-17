import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { InitialEntry } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import {
  PaginaNuevoPermiso,
  PaginaPermiso,
} from "@/modulos/seguridad/paginas/PaginaPermiso"

// `valor` es un campo heredado: no se edita, pero el PUT lo conserva.
const buscarCaja = {
  permisoId: 1000,
  descri: "Buscar en caja",
  recurso: "caja-crud",
  accion: "BUSCAR",
  valor: "12.5",
}

const TODOS = [
  "seguridad-crud:buscar",
  "seguridad-crud:crear",
  "seguridad-crud:modificar",
]

const RUTA = "/seguridad/permisos"

function renderizar(url: InitialEntry, permisos = TODOS) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      { path: `${RUTA}/nuevo`, element: <PaginaNuevoPermiso /> },
      { path: `${RUTA}/:permisoId`, element: <PaginaPermiso /> },
      { path: RUTA, element: <Ubicacion /> },
    ],
  })
}

type Usuario = ReturnType<typeof userEvent.setup>

describe("PaginaPermiso", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  /** Detalle en los GET y `escritura` en el resto. */
  const responder = (escritura: (init: RequestInit) => Response) =>
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method && init.method !== "GET"
        ? escritura(init)
        : respuestaApi(buscarCaja)
    )

  const cuerpoEnviado = (metodo: string): unknown => {
    const llamada = fetchSimulado.mock.calls.find(
      ([, init]) => init?.method === metodo
    )
    return JSON.parse(String(llamada?.[1]?.body))
  }

  const escrituras = () =>
    fetchSimulado.mock.calls
      .filter(([, init]) => (init?.method ?? "GET") !== "GET")
      .map(([url, init]) => `${init?.method} ${String(url)}`)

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
      responder(() =>
        respuestaApi(buscarCaja, 201, {
          mensaje: "Permiso creado correctamente",
        })
      )
    })

    async function llenar(usuario: Usuario) {
      await usuario.type(await screen.findByLabelText("Recurso"), "caja-crud")
      await usuario.click(screen.getByLabelText("Acción"))
      await usuario.click(await screen.findByRole("option", { name: "Buscar" }))
      await usuario.type(screen.getByLabelText("Descripción"), "Buscar en caja")
    }

    it("crea el permiso con valor null y vuelve al listado", async () => {
      const usuario = userEvent.setup()
      renderizar({
        pathname: `${RUTA}/nuevo`,
        state: { retorno: "?recurso=caja" },
      })

      await llenar(usuario)
      await usuario.click(screen.getByRole("button", { name: "Crear permiso" }))

      await vi.waitFor(() =>
        expect(screen.getByLabelText("Ubicación").textContent).toBe(
          `${RUTA}?recurso=caja`
        )
      )
      expect(escrituras()).toEqual(["POST /api/v1/permisos"])
      expect(cuerpoEnviado("POST")).toEqual({
        descri: "Buscar en caja",
        recurso: "caja-crud",
        accion: "BUSCAR",
        valor: null,
      })
    })

    it("enfoca el recurso al abrir", async () => {
      renderizar(`${RUTA}/nuevo`)

      const recurso = await screen.findByLabelText("Recurso")
      await vi.waitFor(() => expect(document.activeElement).toBe(recurso))
    })

    it("valida en el front sin llamar a guardar", async () => {
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await usuario.type(await screen.findByLabelText("Recurso"), "Caja")
      await usuario.click(screen.getByRole("button", { name: "Crear permiso" }))

      expect(
        await screen.findByText(
          "El recurso solo admite minúsculas y números separados por '-'"
        )
      ).toBeTruthy()
      expect(screen.getByText("La acción es obligatoria")).toBeTruthy()
      expect(screen.getByText("La descripción es obligatoria")).toBeTruthy()
      expect(escrituras()).toEqual([])
    })

    it("muestra en el recurso el conflicto de recurso y acción repetidos", async () => {
      responder(() =>
        respuestaApi(null, 409, {
          mensaje: "Ya existe un permiso para este recurso y acción",
          errores: [
            {
              campo: "recurso",
              detalle: "Ya existe un permiso para este recurso y acción",
            },
          ],
        })
      )
      const usuario = userEvent.setup()
      renderizar(`${RUTA}/nuevo`)

      await llenar(usuario)
      await usuario.click(screen.getByRole("button", { name: "Crear permiso" }))

      const errores = await screen.findAllByText(
        "Ya existe un permiso para este recurso y acción"
      )
      const idsError = errores.map((error) => error.id).filter(Boolean)
      expect(
        screen.getByLabelText("Recurso").getAttribute("aria-describedby")
      ).toContain(idsError[0])
    })

    it("sin permiso de crear muestra un aviso", async () => {
      renderizar(`${RUTA}/nuevo`, ["seguridad-crud:buscar"])

      expect(
        await screen.findByText("No tiene permiso para crear permisos.")
      ).toBeTruthy()
    })
  })

  describe("edición", () => {
    beforeEach(() => {
      responder(() =>
        respuestaApi({ ...buscarCaja, descri: "Consultar caja" }, 200, {
          mensaje: "Permiso modificado correctamente",
        })
      )
    })

    it("recurso y acción no se editan; se enfoca la descripción", async () => {
      renderizar(`${RUTA}/1000`)

      expect(
        await screen.findByRole("heading", { name: "Buscar en caja" })
      ).toBeTruthy()
      expect(screen.getByLabelText("Recurso").hasAttribute("readonly")).toBe(
        true
      )
      const accion = screen.getByLabelText("Acción")
      expect(
        accion.hasAttribute("disabled") || accion.ariaDisabled === "true"
      ).toBe(true)
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByLabelText("Descripción")
        )
      )
      expect(screen.queryByLabelText("Valor")).toBeNull()
      // Sin DELETE en el recurso.
      expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull()
    })

    it("envía el registro completo en el PUT y conserva el valor guardado", async () => {
      const usuario = userEvent.setup()
      renderizar({ pathname: `${RUTA}/1000`, state: { retorno: "?pagina=2" } })

      const descri = await screen.findByLabelText("Descripción")
      const guardar = screen.getByRole("button", { name: "Guardar cambios" })
      expect(guardar.hasAttribute("disabled")).toBe(true)

      await usuario.clear(descri)
      await usuario.type(descri, "Consultar caja")
      await usuario.click(guardar)

      await vi.waitFor(() =>
        expect(screen.getByLabelText("Ubicación").textContent).toBe(
          `${RUTA}?pagina=2`
        )
      )
      expect(escrituras()).toEqual(["PUT /api/v1/permisos/1000"])
      expect(cuerpoEnviado("PUT")).toEqual({
        descri: "Consultar caja",
        recurso: "caja-crud",
        accion: "BUSCAR",
        valor: "12.5",
      })
    })

    it("sin permiso de modificar es de solo lectura", async () => {
      renderizar(`${RUTA}/1000`, ["seguridad-crud:buscar"])

      const descri = await screen.findByLabelText("Descripción")
      expect(descri.closest("fieldset")?.disabled).toBe(true)
      expect(
        screen.queryByRole("button", { name: "Guardar cambios" })
      ).toBeNull()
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
