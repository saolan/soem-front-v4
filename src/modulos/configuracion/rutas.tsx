import type { RouteObject } from "react-router"

import {
  rutasPendientes,
  type HandleRutaMenu,
} from "@/compartido/utilidades/rutasMenu"
import {
  RUTA_BODEGAS,
  RUTA_CERTIFICADOS_EMISOR,
  RUTA_DIMMS,
  RUTA_DOCUMENTOS,
  RUTA_FORMAS_PAGO,
  RUTA_NUEVA_BODEGA,
  RUTA_NUEVA_FORMA_PAGO,
  RUTA_NUEVA_SUCURSAL,
  RUTA_NUEVO_CERTIFICADO_EMISOR,
  RUTA_NUEVO_DIMM,
  RUTA_NUEVO_DOCUMENTO,
  RUTA_NUEVO_PARAMETRO,
  RUTA_NUEVO_PRECIO,
  RUTA_PARAMETROS,
  RUTA_PRECIOS,
  RUTA_SUCURSALES,
} from "@/modulos/configuracion/constantes"

// Las subrutas (nueva, edición) se autorizan con la página del menú.
const menuSucursales = {
  rutaMenu: RUTA_SUCURSALES,
} satisfies HandleRutaMenu

const rutasSucursales: RouteObject[] = [
  {
    path: RUTA_SUCURSALES,
    handle: menuSucursales,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaSucursales")
      ).PaginaSucursales,
    }),
  },
  {
    path: RUTA_NUEVA_SUCURSAL,
    handle: menuSucursales,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaSucursal")
      ).PaginaNuevaSucursal,
    }),
  },
  {
    path: `${RUTA_SUCURSALES}/:sucursalId`,
    handle: menuSucursales,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaSucursal")
      ).PaginaSucursal,
    }),
  },
]

const menuPrecios = {
  rutaMenu: RUTA_PRECIOS,
} satisfies HandleRutaMenu

const rutasPrecios: RouteObject[] = [
  {
    path: RUTA_PRECIOS,
    handle: menuPrecios,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaPrecios"))
        .PaginaPrecios,
    }),
  },
  {
    path: RUTA_NUEVO_PRECIO,
    handle: menuPrecios,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaPrecio"))
        .PaginaNuevoPrecio,
    }),
  },
  {
    path: `${RUTA_PRECIOS}/:precioId`,
    handle: menuPrecios,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaPrecio"))
        .PaginaPrecio,
    }),
  },
]

const menuBodegas = {
  rutaMenu: RUTA_BODEGAS,
} satisfies HandleRutaMenu

const rutasBodegas: RouteObject[] = [
  {
    path: RUTA_BODEGAS,
    handle: menuBodegas,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaBodegas"))
        .PaginaBodegas,
    }),
  },
  {
    path: RUTA_NUEVA_BODEGA,
    handle: menuBodegas,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaBodega"))
        .PaginaNuevaBodega,
    }),
  },
  {
    path: `${RUTA_BODEGAS}/:bodegaId`,
    handle: menuBodegas,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaBodega"))
        .PaginaBodega,
    }),
  },
]

const menuParametros = {
  rutaMenu: RUTA_PARAMETROS,
} satisfies HandleRutaMenu

const rutasParametros: RouteObject[] = [
  {
    path: RUTA_PARAMETROS,
    handle: menuParametros,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaParametros")
      ).PaginaParametros,
    }),
  },
  {
    path: RUTA_NUEVO_PARAMETRO,
    handle: menuParametros,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaParametro")
      ).PaginaNuevoParametro,
    }),
  },
  {
    path: `${RUTA_PARAMETROS}/:parametroId`,
    handle: menuParametros,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaParametro")
      ).PaginaParametro,
    }),
  },
]

const menuFormasPago = {
  rutaMenu: RUTA_FORMAS_PAGO,
} satisfies HandleRutaMenu

const rutasFormasPago: RouteObject[] = [
  {
    path: RUTA_FORMAS_PAGO,
    handle: menuFormasPago,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaFormasPago")
      ).PaginaFormasPago,
    }),
  },
  {
    path: RUTA_NUEVA_FORMA_PAGO,
    handle: menuFormasPago,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaFormaPago")
      ).PaginaNuevaFormaPago,
    }),
  },
  {
    path: `${RUTA_FORMAS_PAGO}/:formPagoId`,
    handle: menuFormasPago,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaFormaPago")
      ).PaginaFormaPago,
    }),
  },
]

const menuDimms = {
  rutaMenu: RUTA_DIMMS,
} satisfies HandleRutaMenu

const rutasDimms: RouteObject[] = [
  {
    path: RUTA_DIMMS,
    handle: menuDimms,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaDimms"))
        .PaginaDimms,
    }),
  },
  {
    path: RUTA_NUEVO_DIMM,
    handle: menuDimms,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaDimm"))
        .PaginaNuevoDimm,
    }),
  },
  {
    path: `${RUTA_DIMMS}/:dimmId`,
    handle: menuDimms,
    lazy: async () => ({
      Component: (await import("@/modulos/configuracion/paginas/PaginaDimm"))
        .PaginaDimm,
    }),
  },
]

const menuDocumentos = {
  rutaMenu: RUTA_DOCUMENTOS,
} satisfies HandleRutaMenu

const rutasDocumentos: RouteObject[] = [
  {
    path: RUTA_DOCUMENTOS,
    handle: menuDocumentos,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaDocumentos")
      ).PaginaDocumentos,
    }),
  },
  {
    path: RUTA_NUEVO_DOCUMENTO,
    handle: menuDocumentos,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaDocumento")
      ).PaginaNuevoDocumento,
    }),
  },
  {
    path: `${RUTA_DOCUMENTOS}/:documentoId`,
    handle: menuDocumentos,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaDocumento")
      ).PaginaDocumento,
    }),
  },
]

const menuCertificadosEmisor = {
  rutaMenu: RUTA_CERTIFICADOS_EMISOR,
} satisfies HandleRutaMenu

const rutasCertificadosEmisor: RouteObject[] = [
  {
    path: RUTA_CERTIFICADOS_EMISOR,
    handle: menuCertificadosEmisor,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaCertificadosEmisor")
      ).PaginaCertificadosEmisor,
    }),
  },
  {
    path: RUTA_NUEVO_CERTIFICADO_EMISOR,
    handle: menuCertificadosEmisor,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaCertificadoEmisor")
      ).PaginaNuevoCertificadoEmisor,
    }),
  },
  {
    path: `${RUTA_CERTIFICADOS_EMISOR}/:certEmisId`,
    handle: menuCertificadosEmisor,
    lazy: async () => ({
      Component: (
        await import("@/modulos/configuracion/paginas/PaginaCertificadoEmisor")
      ).PaginaCertificadoEmisor,
    }),
  },
]

export const rutasConfiguracion: RouteObject[] = [
  ...rutasSucursales,
  ...rutasPrecios,
  ...rutasBodegas,
  ...rutasParametros,
  ...rutasFormasPago,
  ...rutasDimms,
  ...rutasDocumentos,
  ...rutasCertificadosEmisor,
  // Pantallas del menú registradas en el router (aún sin implementar).
  ...rutasPendientes([
    "/configuracion/mesas",
    "/configuracion/sucursales-bodegas",
    "/configuracion/sucursales-precios",
    "/configuracion/sucursales-parametros",
    "/configuracion/personas-parametros",
    "/configuracion/personas",
    "/configuracion/mapas-niveles",
    "/configuracion/mapas",
    "/configuracion/dimms/modificar-iva",
    "/configuracion/parametros/registrar-licencia",
  ]),
]
