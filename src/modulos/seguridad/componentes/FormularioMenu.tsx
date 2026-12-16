import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm, useWatch } from "react-hook-form"

import { aplicarErroresFormulario } from "@/compartido/api/aplicarErroresFormulario"
import { mensajeDeError } from "@/compartido/api/errores"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { BarraAccionesFormulario } from "@/compartido/componentes/BarraAccionesFormulario"
import { CampoEstado } from "@/compartido/componentes/CampoEstado"
import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import { CampoInterruptor } from "@/compartido/componentes/CampoInterruptor"
import { CampoSeleccion } from "@/compartido/componentes/CampoSeleccion"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import { Button } from "@/compartido/componentes/ui/button"
import { useArbolMenus } from "@/modulos/seguridad/api/menus"
import {
  CAMPOS_MENU,
  esquemaMenuFormulario,
  LONGITUDES_MENU,
  SIN_MENU_SUPERIOR,
  type MenuFormulario,
} from "@/modulos/seguridad/esquemas/menu"
import {
  buscarNodoMenu,
  etiquetaGrupoMenu,
  superioresPermitidos,
} from "@/modulos/seguridad/utilidades/jerarquiaMenu"

// Ayuda bajo el interruptor "Es una página" (`detall`).
const AYUDA_TIPO =
  "Una página abre una pantalla de la aplicación; un grupo solo contiene otras opciones."

interface PropsFormularioMenu {
  /** Menú que se edita; `null` en el alta. */
  menuId: number | null
  valoresIniciales: MenuFormulario
  /** Sin permiso de crear o modificar el formulario es de solo lectura. */
  soloLectura: boolean
  /**
   * Desactivar es un borrado lógico: el estado solo lo cambia quien tiene
   * permiso para eliminar.
   */
  puedeCambiarEstado?: boolean
  textoGuardar: string
  /**
   * Debe lanzar el error del API para reflejarlo en los campos. Si devuelve
   * `false` (p. ej. se canceló una confirmación) los cambios se conservan.
   */
  onGuardar: (valores: MenuFormulario) => Promise<boolean | void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

/** Datos de una opción del menú (MenuDTO). */
export function FormularioMenu({
  menuId,
  valoresIniciales,
  soloLectura,
  puedeCambiarEstado = false,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioMenu) {
  const esAlta = menuId === null
  const [aviso, setAviso] = useState<string | null>(null)
  const arbol = useArbolMenus()
  const formulario = useForm<MenuFormulario>({
    resolver: zodResolver(esquemaMenuFormulario),
    defaultValues: valoresIniciales,
  })
  const { control } = formulario
  const { isDirty, isSubmitting } = formulario.formState
  const esPagina = useWatch({ control, name: "detall" })

  useEffect(() => {
    onCambiosPendientes?.(isDirty)
  }, [isDirty, onCambiosPendientes])

  // Al abrir el alta o la edición se escribe directo en el primer campo, sin
  // tener que hacer clic. En consulta (sin permiso) no hay nada que editar.
  useEffect(() => {
    if (!soloLectura) {
      formulario.setFocus("descri")
    }
  }, [formulario, soloLectura])

  const enviar = formulario.handleSubmit(async (valores) => {
    setAviso(null)
    try {
      if ((await onGuardar(valores)) !== false) {
        formulario.reset(valores)
      }
    } catch (error) {
      setAviso(
        aplicarErroresFormulario(error, formulario.setError, CAMPOS_MENU)
      )
    }
  })

  const nodos = arbol.data ?? []
  const opcionesSuperior = [
    { valor: SIN_MENU_SUPERIOR, etiqueta: "Ninguno (menú principal)" },
    ...superioresPermitidos(nodos, menuId).map((grupo) => ({
      valor: grupo.menuId,
      etiqueta: etiquetaGrupoMenu(grupo),
    })),
  ]
  // Un menú con submenús no puede ser una página (MenuServicio).
  const tieneSubmenus =
    menuId !== null && (buscarNodoMenu(nodos, menuId)?.hijos.length ?? 0) > 0

  return (
    <form
      onSubmit={enviar}
      noValidate
      autoComplete="off"
      className="flex flex-col gap-6"
    >
      <AvisoError
        mensaje={arbol.isError ? mensajeDeError(arbol.error) : null}
      />
      <AvisoError mensaje={aviso} enfocar />
      <fieldset disabled={soloLectura} className="flex flex-col gap-6">
        <SeccionFormulario titulo="Datos del menú">
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_MENU.descri}
              etiqueta="Descripción"
              obligatorio={!soloLectura}
            />
            <CampoSeleccion
              control={control}
              name="menuSupeId"
              etiqueta="Menú superior"
              descripcion="Grupo que contiene a esta opción. El menú admite hasta 3 niveles."
              opciones={opcionesSuperior}
              cargando={!arbol.isSuccess}
              etiquetaNoDisponible="Menú no disponible, elija otro"
              disabled={soloLectura || arbol.isPending}
            />
            {/* El alta crea el registro en estado Activo. */}
            {!esAlta && (
              <CampoEstado
                control={control}
                name="estado"
                puedeCambiar={puedeCambiarEstado}
                soloLectura={soloLectura}
                etiquetaArriba
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Navegación">
          <GrillaCampos className="xl:grid-cols-2">
            <CampoInterruptor
              control={control}
              name="detall"
              etiqueta="Es una página"
              descripcion={
                tieneSubmenus
                  ? `${AYUDA_TIPO} Tiene submenús: no puede ser una página.`
                  : AYUDA_TIPO
              }
              disabled={soloLectura || (tieneSubmenus && !esPagina)}
              textoValor={(marcado) => (marcado ? "Página" : "Grupo")}
              etiquetaArriba
            />
            {/* Un grupo no tiene ruta: se envía null (MenuServicio). */}
            {esPagina && (
              <CampoFormulario
                control={control}
                name="paginaRuta"
                maxLength={LONGITUDES_MENU.paginaRuta}
                etiqueta="Ruta"
                descripcion="Ruta de la pantalla, ej. /configuracion/bodegas."
                obligatorio={!soloLectura}
                spellCheck={false}
                autoCapitalize="none"
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>
      </fieldset>

      {soloLectura ? (
        <div>
          <Button type="button" variant="outline" onClick={onCancelar}>
            Volver
          </Button>
        </div>
      ) : (
        <BarraAccionesFormulario pendiente={isDirty}>
          <Button type="button" variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || (!esAlta && !isDirty)}
          >
            {isSubmitting ? "Guardando…" : textoGuardar}
          </Button>
        </BarraAccionesFormulario>
      )}
    </form>
  )
}
