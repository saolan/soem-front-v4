import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import {
  CampoFiltroSeleccion,
  CampoFiltroTexto,
} from "@/compartido/componentes/CampoFiltro"
import { OPCIONES_FILTRO_ESTADO } from "@/compartido/componentes/EtiquetaEstado"
import { PanelFiltros } from "@/compartido/componentes/PanelFiltros"
import { Button } from "@/compartido/componentes/ui/button"
import type { FiltroFormaPago } from "@/modulos/configuracion/esquemas/formaPago"

type Filtros = Partial<Record<FiltroFormaPago, string>>

// `modulo` y `tipo` se comparan por valor exacto en el back-end.
const CAMPOS_TEXTO: { nombre: FiltroFormaPago; etiqueta: string }[] = [
  { nombre: "descri", etiqueta: "Descripción" },
  { nombre: "modulo", etiqueta: "Módulo" },
  { nombre: "tipo", etiqueta: "Tipo" },
]

// En xl los campos se reparten la línea y los botones van al final.
const CLASE_CAMPO = "xl:min-w-0 xl:flex-1"

/**
 * Filtros del listado de formas de pago. Se aplican al enviar el formulario;
 * el componente se monta de nuevo cuando cambian los filtros de la URL.
 */
export function FiltrosFormasPago({
  filtros,
  onAplicar,
}: {
  filtros: Filtros
  onAplicar: (filtros: Filtros) => void
}) {
  const [valores, setValores] = useState<Filtros>(filtros)
  const cambiar = (nombre: FiltroFormaPago, valor: string) =>
    setValores((previos) => ({ ...previos, [nombre]: valor }))

  return (
    <PanelFiltros
      etiqueta="Filtros de formas de pago"
      activos={Object.values(filtros).filter(Boolean).length}
    >
      <form
        className="grid gap-4 pt-2 sm:grid-cols-2 xl:flex xl:items-end"
        onSubmit={(evento) => {
          evento.preventDefault()
          onAplicar(valores)
        }}
      >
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
