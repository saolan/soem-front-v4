// Recurso de permisos de los mantenimientos de seguridad
// (MenuControlador#RECURSO).
export const RECURSO_SEGURIDAD = "seguridad-crud"

export const RUTA_MENUS = "/seguridad/menus"
export const RUTA_NUEVO_MENU = `${RUTA_MENUS}/nuevo`

export const rutaEdicionMenu = (menuId: number) => `${RUTA_MENUS}/${menuId}`

export const RUTA_PERMISOS = "/seguridad/permisos"
export const RUTA_NUEVO_PERMISO = `${RUTA_PERMISOS}/nuevo`

export const rutaEdicionPermiso = (permisoId: number) =>
  `${RUTA_PERMISOS}/${permisoId}`
