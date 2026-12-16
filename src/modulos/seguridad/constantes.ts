// Recurso de permisos de los mantenimientos de seguridad
// (MenuControlador#RECURSO).
export const RECURSO_SEGURIDAD = "seguridad-crud"

export const RUTA_MENUS = "/seguridad/menus"
export const RUTA_NUEVO_MENU = `${RUTA_MENUS}/nuevo`

export const rutaEdicionMenu = (menuId: number) => `${RUTA_MENUS}/${menuId}`
