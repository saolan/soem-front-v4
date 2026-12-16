import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  renderizarPagina,
  respuestaApi,
  Ubicacion,
} from "@/compartido/pruebas/renderizarPagina"
import { PaginaCertificadosEmisor } from "@/modulos/configuracion/paginas/PaginaCertificadosEmisor"

const certificado = {
  certEmisId: 3,
  descri: "Security Data",
  certCn: "AUTORIDAD DE CERTIFICACION SUBCA-2 SECURITY DATA",
  certOu: "ENTIDAD DE CERTIFICACION DE INFORMACION",
  certO: "SECURITY DATA S.A. 2",
  certC: "EC",
  certOid: "1.3.6.1.4.1.37746.3.11",
  certOrganiIden: "2.5.4.97",
  estado: true,
}

const paginacion = {
  pagina: 1,
  tamanio: 20,
  totalRegistros: 1,
  totalPaginas: 1,
}

const RUTA = "/configuracion/certificados-emisor"

function renderizar(permisos: string[], url = RUTA) {
  return renderizarPagina({
    url,
    permisos,
    rutas: [
      {
        path: RUTA,
        element: (
          <>
            <PaginaCertificadosEmisor />
            <Ubicacion />
          </>
        ),
      },
      { path: `${RUTA}/:certEmisId`, element: <Ubicacion /> },
    ],
  })
}

const TODOS = [
  "configuracion-crud:buscar",
  "configuracion-crud:crear",
  "configuracion-crud:modificar",
  "configuracion-crud:eliminar",
]

describe("PaginaCertificadosEmisor", () => {
  const fetchSimulado = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSimulado)
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 200, {
            mensaje: "Certificado emisor eliminado correctamente",
          })
        : respuestaApi([certificado], 200, { paginacion })
    )
  })

  afterEach(() => {
    cleanup()
    fetchSimulado.mockReset()
    vi.unstubAllGlobals()
  })

  const urls = () => fetchSimulado.mock.calls.map(([url]) => String(url))

  it("pide la página con el orden y los filtros de la URL", async () => {
    renderizar(TODOS, `${RUTA}?pagina=2&certCn=subca&certO=security`)

    expect(await screen.findAllByText("Security Data")).toHaveLength(2)
    expect(urls()[0]).toBe(
      "/api/v1/certificados-emisor?pagina=2&tamanio=20&ordenarPor=descri&direccion=asc&certCn=subca&certO=security"
    )
  })

  it("ordena por País en el servidor", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    const tabla = await screen.findByRole("table", {
      name: "Listado de certificados emisores",
    })

    await usuario.click(within(tabla).getByRole("button", { name: /País/ }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      `${RUTA}?ordenarPor=certC&direccion=asc`
    )
    await vi.waitFor(() =>
      expect(urls().at(-1)).toContain("ordenarPor=certC&direccion=asc")
    )
  })

  it("aplica los filtros al buscar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findByRole("table")

    await usuario.type(screen.getByLabelText("Nombre común (CN)"), "subca")
    await usuario.type(screen.getByLabelText("Organización (O)"), "security")
    await usuario.click(screen.getByRole("button", { name: "Buscar" }))

    expect(screen.getByLabelText("Ubicación").textContent).toBe(
      `${RUTA}?certCn=subca&certO=security`
    )
  })

  it("elimina tras confirmar", async () => {
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Security Data")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Security Data",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    expect(dialogo.textContent).toContain(
      "No se puede desactivar si alguna sucursal lo tiene asignado"
    )
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(
        fetchSimulado.mock.calls.some(
          ([url, init]) =>
            String(url) === "/api/v1/certificados-emisor/3" &&
            init?.method === "DELETE"
        )
      ).toBe(true)
    )
  })

  it("si está asignado a sucursales avisa el 409 con su detalle", async () => {
    const errorToast = vi.spyOn(toast, "error")
    const detalle =
      "El certificado emisor está asignado a 2 sucursales; reasígnelas antes de desactivarlo"
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? respuestaApi(null, 409, {
            mensaje: "No se puede desactivar el certificado emisor",
            errores: [{ campo: "estado", detalle }],
          })
        : respuestaApi([certificado], 200, { paginacion })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Security Data")

    await usuario.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Eliminar Security Data",
      })
    )
    const dialogo = await screen.findByRole("alertdialog")
    await usuario.click(
      within(dialogo).getByRole("button", { name: "Eliminar" })
    )

    await vi.waitFor(() =>
      expect(errorToast).toHaveBeenCalledWith(
        "No se puede desactivar el certificado emisor",
        { description: detalle }
      )
    )
    errorToast.mockRestore()
  })

  it("uno inactivo se reactiva con el PUT del registro completo", async () => {
    fetchSimulado.mockImplementation(async (_url, init) =>
      init?.method === "PUT"
        ? respuestaApi(certificado, 200, {
            mensaje: "Certificado emisor modificado correctamente",
          })
        : respuestaApi([{ ...certificado, estado: false }], 200, {
            paginacion,
          })
    )
    const usuario = userEvent.setup()
    renderizar(TODOS)
    await screen.findAllByText("Security Data")
    const tabla = screen.getByRole("table")

    expect(
      within(tabla).queryByRole("button", { name: "Eliminar Security Data" })
    ).toBeNull()
    await usuario.click(
      within(tabla).getByRole("button", { name: "Activar Security Data" })
    )

    await vi.waitFor(() => {
      const put = fetchSimulado.mock.calls.find(
        ([, init]) => init?.method === "PUT"
      )
      expect(String(put?.[0])).toBe("/api/v1/certificados-emisor/3")
      // CertEmisDTO completo (sin el id, que va en la ruta) y activo.
      const cuerpo: Partial<typeof certificado> = { ...certificado }
      delete cuerpo.certEmisId
      expect(JSON.parse(String(put?.[1]?.body))).toEqual(cuerpo)
    })
  })

  it("sin permiso de modificar no ofrece reactivar", async () => {
    fetchSimulado.mockResolvedValue(
      respuestaApi([{ ...certificado, estado: false }], 200, { paginacion })
    )
    renderizar(["configuracion-crud:buscar", "configuracion-crud:eliminar"])
    await screen.findAllByText("Security Data")

    expect(
      within(screen.getByRole("table")).queryByRole("button", {
        name: /Activar/,
      })
    ).toBeNull()
  })

  it("oculta las acciones sin permiso", async () => {
    renderizar(["configuracion-crud:buscar"])
    await screen.findAllByText("Security Data")
    const tabla = screen.getByRole("table")

    expect(screen.queryByRole("link", { name: "Nuevo" })).toBeNull()
    expect(within(tabla).queryByRole("button", { name: /Eliminar/ })).toBeNull()
    expect(
      within(tabla).getByRole("link", { name: "Ver Security Data" })
    ).toBeTruthy()
  })
})
