import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import {
  CampoFiltroSeleccion,
  CampoFiltroTexto,
  OPCION_FILTRO_TODO,
} from "@/compartido/componentes/CampoFiltro"
import { OPCIONES_FILTRO_ESTADO } from "@/compartido/componentes/EtiquetaEstado"
import { PanelFiltros } from "@/compartido/componentes/PanelFiltros"
import { Button } from "@/compartido/componentes/ui/button"
import type {
  FiltroDimm,
  TablaDimmDTO,
} from "@/modulos/configuracion/esquemas/dimm"

type Filtros = Partial<Record<FiltroDimm, string>>

const CAMPOS_TEXTO: { nombre: FiltroDimm; etiqueta: string }[] = [
  { nombre: "codigo", etiqueta: "Código" },
  { nombre: "descri", etiqueta: "Descripción" },
]

// En xl los campos se reparten la línea y los botones van al final.
const CLASE_CAMPO = "xl:min-w-0 xl:flex-1"

/**
 * Filtros del listado DIMM. La tabla se elige de las existentes (el
 * back-end la compara por valor exacto). Se aplican al enviar el formulario;
 * el componente se monta de nuevo cuando cambian los filtros de la URL.
 */
export function FiltrosDimms({
  filtros,
  tablas,
  onAplicar,
}: {
  filtros: Filtros
  tablas: TablaDimmDTO[]
  onAplicar: (filtros: Filtros) => void
}) {
  const [valores, setValores] = useState<Filtros>(filtros)
  const cambiar = (nombre: FiltroDimm, valor: string) =>
    setValores((previos) => ({ ...previos, [nombre]: valor }))
  const opcionesTabla = [
    OPCION_FILTRO_TODO,
    ...tablas.map(({ tablaRefe, tablaDesc }) => ({
      value: tablaRefe,
      label: `${tablaRefe} · ${tablaDesc}`,
    })),
  ]

  return (
    <PanelFiltros
      etiqueta="Filtros de DIMM"
      activos={Object.values(filtros).filter(Boolean).length}
    >
      <form
        className="grid gap-4 pt-2 sm:grid-cols-2 xl:flex xl:items-end"
        onSubmit={(evento) => {
          evento.preventDefault()
          onAplicar(valores)
        }}
      >
        <CampoFiltroSeleccion
          className={CLASE_CAMPO}
          etiqueta="Tabla"
          opciones={opcionesTabla}
          valor={valores.tablaRefe ?? ""}
          onCambio={(valor) => cambiar("tablaRefe", valor)}
        />
        {CAMPOS_TEXTO.map(({ nombre, etiqueta }) => (
          <CampoFiltroTexto
            key={nombre}
            etiqueta={etiqueta}
            className={CLASE_CAMPO}
            valor={valores[nombre] ?? ""}
            onCambio={(valor) => cambiar(nombre, valor)}
          />
        ))}
        <CampoFiltroSeleccion
          className={CLASE_CAMPO}
          etiqueta="Estado"
          opciones={OPCIONES_FILTRO_ESTADO}
          valor={valores.estado ?? ""}
          onCambio={(valor) => cambiar("estado", valor)}
        />
        <div className="flex gap-2 sm:col-span-2 xl:shrink-0">
          {/* Mismo ancho que el botón Nuevo (w-24) */}
          <Button type="submit" className="w-24">
            <SearchIcon aria-hidden="true" />
            Buscar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-24"
            onClick={() => onAplicar({})}
          >
            <XIcon aria-hidden="true" />
            Limpiar
          </Button>
        </div>
      </form>
    </PanelFiltros>
  )
}
