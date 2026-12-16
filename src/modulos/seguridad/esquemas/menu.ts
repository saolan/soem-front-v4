import { z } from "zod"

// Espejo de MenuNodoDTO (../soem/.../seguridad/dto/MenuNodoDTO.java). Los
// grupos no traen paginaRuta: JSON-B omite las propiedades null.
export const esquemaMenuNodoDTO = z.object({
  menuId: z.number().int(),
  descri: z.string(),
  paginaRuta: z.string().nullish(),
  detall: z.boolean(),
  estado: z.boolean(),
  get hijos(): z.ZodArray<typeof esquemaMenuNodoDTO> {
    return z.array(esquemaMenuNodoDTO)
  },
})

export type MenuNodoDTO = z.infer<typeof esquemaMenuNodoDTO>

// Espejo de MenuDTO (../soem/.../seguridad/dto/MenuDTO.java). JSON-B omite
// los null: un menú raíz no trae `menuSupeId` y un grupo no trae `paginaRuta`.
export const esquemaMenuDTO = z.object({
  menuId: z.number().int(),
  menuSupeId: z.number().int().nullish(),
  descri: z.string(),
  paginaRuta: z.string().nullish(),
  detall: z.boolean(),
  estado: z.boolean(),
})

export type MenuDTO = z.infer<typeof esquemaMenuDTO>

// Longitudes máximas de MenuDTO (@Size).
export const LONGITUDES_MENU = {
  descri: 100,
  paginaRuta: 255,
} as const

/** Valor del combo "Menú superior" para un menú raíz (`menuSupeId` null). */
export const SIN_MENU_SUPERIOR = 0

// @Pattern de MenuDTO#paginaRuta.
const PATRON_RUTA = /^\/[a-z0-9/-]+$/

// Replica las reglas de Bean Validation de MenuDTO y la coherencia
// detall/paginaRuta de MenuServicio#validarRuta, con sus mismos mensajes. La
// jerarquía (ciclos, 3 niveles, superior que sea grupo) y la ruta única las
// valida el back-end.
export const esquemaMenuFormulario = z
  .object({
    menuSupeId: z.number().int(),
    descri: z
      .string()
      .trim()
      .min(1, "La descripción es obligatoria")
      .max(
        LONGITUDES_MENU.descri,
        "La descripción no puede superar los 100 caracteres"
      ),
    detall: z.boolean(),
    paginaRuta: z.string().trim(),
    estado: z.boolean(),
  })
  // Se ejecuta aunque falle la descripción (`when`), para mostrar todos los
  // errores en el primer intento. En un grupo la ruta se ignora (va null).
  .superRefine(
    (valores, contexto) => {
      if (valores.detall !== true || typeof valores.paginaRuta !== "string") {
        return
      }
      const ruta = valores.paginaRuta.trim()
      const mensaje =
        ruta === ""
          ? "La ruta es obligatoria en una página"
          : ruta.length > LONGITUDES_MENU.paginaRuta
            ? "La ruta no puede superar los 255 caracteres"
            : PATRON_RUTA.test(ruta)
              ? null
              : "La ruta debe iniciar con '/' y contener solo minúsculas, números, '-' y '/'"
      if (mensaje) {
        contexto.addIssue({
          code: "custom",
          message: mensaje,
          path: ["paginaRuta"],
        })
      }
    },
    { when: () => true }
  )

export type MenuFormulario = z.infer<typeof esquemaMenuFormulario>

export const CAMPOS_MENU: (keyof MenuFormulario)[] = [
  "menuSupeId",
  "descri",
  "detall",
  "paginaRuta",
  "estado",
]

export const valoresMenuNuevo: MenuFormulario = {
  menuSupeId: SIN_MENU_SUPERIOR,
  descri: "",
  detall: true,
  paginaRuta: "",
  estado: true,
}

/** Valores del formulario a partir del DTO. */
export function aFormularioMenu(dto: MenuDTO): MenuFormulario {
  return {
    menuSupeId: dto.menuSupeId ?? SIN_MENU_SUPERIOR,
    descri: dto.descri,
    detall: dto.detall,
    paginaRuta: dto.paginaRuta ?? "",
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT: MenuDTO completo sin `menuId` (lo ignora). El PUT
 * reemplaza el registro con su `estado` (no hay PUT /activar). Un menú raíz
 * envía `menuSupeId` null y un grupo `paginaRuta` null
 * (MenuServicio#aplicarJerarquiaYRuta).
 */
export function aCuerpoMenu(formulario: MenuFormulario) {
  return {
    menuSupeId:
      formulario.menuSupeId === SIN_MENU_SUPERIOR
        ? null
        : formulario.menuSupeId,
    descri: formulario.descri,
    paginaRuta: formulario.detall ? formulario.paginaRuta : null,
    detall: formulario.detall,
    estado: formulario.estado,
  }
}

// Campos que acepta `ordenarPor` (MenuRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_MENU = [
  "menuId",
  "descri",
  "detall",
  "estado",
] as const

export type CampoOrdenMenu = (typeof CAMPOS_ORDEN_MENU)[number]

// Query params de GET /menus (MenuControlador#buscar).
export const FILTROS_MENU = ["descri", "menuSupeId", "estado"] as const

export type FiltroMenu = (typeof FILTROS_MENU)[number]
