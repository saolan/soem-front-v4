import type { RouteObject } from "react-router"

import {
  RUTA_CAMBIO_CLAVE,
  RUTA_LOGIN,
  RUTA_SELECCION_SUCURSAL,
} from "@/compartido/sesion/GuardasRuta"
import {
  rutasPendientes,
  type HandleRutaMenu,
} from "@/compartido/utilidades/rutasMenu"
import {
  RUTA_MENUS,
  RUTA_NUEVO_MENU,
  RUTA_NUEVO_PERMISO,
  RUTA_PERMISOS,
} from "@/modulos/seguridad/constantes"

/** Rutas para usuarios sin sesión. */
export const rutasPublicasSeguridad: RouteObject[] = [
  {
    path: RUTA_LOGIN,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaLogin"))
        .PaginaLogin,
    }),
  },
]

/**
 * Rutas con sesión que se muestran fuera del layout principal (sin menú):
 * cambio de clave y selección de sucursal.
 */
export const rutasSesionSeguridad: RouteObject[] = [
  {
    path: RUTA_SELECCION_SUCURSAL,
    lazy: async () => ({
      Component: (
        await import("@/modulos/seguridad/paginas/PaginaSeleccionSucursal")
      ).PaginaSeleccionSucursal,
    }),
  },
  {
    path: RUTA_CAMBIO_CLAVE,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaCambioClave"))
        .PaginaCambioClave,
    }),
  },
]

// Las subrutas (nuevo, edición) se autorizan con la página del menú.
const menuMenus = { rutaMenu: RUTA_MENUS } satisfies HandleRutaMenu

const rutasMenus: RouteObject[] = [
  {
    path: RUTA_MENUS,
    handle: menuMenus,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaMenus"))
        .PaginaMenus,
    }),
  },
  {
    path: RUTA_NUEVO_MENU,
    handle: menuMenus,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaMenu"))
        .PaginaNuevoMenu,
    }),
  },
  {
    path: `${RUTA_MENUS}/:menuId`,
    handle: menuMenus,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaMenu"))
        .PaginaMenu,
    }),
  },
]

const menuPermisos = { rutaMenu: RUTA_PERMISOS } satisfies HandleRutaMenu

const rutasPermisos: RouteObject[] = [
  {
    path: RUTA_PERMISOS,
    handle: menuPermisos,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaPermisos"))
        .PaginaPermisos,
    }),
  },
  {
    path: RUTA_NUEVO_PERMISO,
    handle: menuPermisos,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaPermiso"))
        .PaginaNuevoPermiso,
    }),
  },
  {
    path: `${RUTA_PERMISOS}/:permisoId`,
    handle: menuPermisos,
    lazy: async () => ({
      Component: (await import("@/modulos/seguridad/paginas/PaginaPermiso"))
        .PaginaPermiso,
    }),
  },
]

/** Pantallas del menú del módulo de seguridad. */
export const rutasPaginasSeguridad: RouteObject[] = [
  ...rutasMenus,
  ...rutasPermisos,
  // Pantallas del menú registradas en el router (aún sin implementar).
  ...rutasPendientes([
    "/seguridad/usuarios",
    "/seguridad/roles",
    "/seguridad/roles-usuarios",
    "/seguridad/roles-permisos",
    "/seguridad/roles-menus",
    "/seguridad/roles-sucursales",
    "/seguridad/roles-bodegas",
    "/seguridad/roles-precios",
    "/seguridad/roles-documentos",
    "/seguridad/roles-formas-pago",
    "/seguridad/secuenciales",
    "/seguridad/auditorias",
    "/seguridad/respaldos",
  ]),
]
