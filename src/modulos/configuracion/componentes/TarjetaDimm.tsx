import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import { Badge } from "@/compartido/componentes/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import { formatoDecimal } from "@/compartido/utilidades/numero"
import {
  ETIQUETAS_FACTOR,
  type DimmDTO,
} from "@/modulos/configuracion/esquemas/dimm"

/** Presentación de un registro DIMM en el listado móvil. */
export function TarjetaDimm({
  dimm,
  acciones,
}: {
  dimm: DimmDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{dimm.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Tabla</dt>
          <dd>{dimm.tablaRefe}</dd>
          <dt className="text-muted-foreground">Código</dt>
          <dd className="tabular-nums">{dimm.codigo}</dd>
          <dt className="text-muted-foreground">Porcentaje</dt>
          <dd className="tabular-nums">{formatoDecimal(dimm.porcen)}</dd>
        </dl>
        <div className="flex gap-2">
          <Badge variant="secondary">
            <span className="sr-only">Factor </span>
            {ETIQUETAS_FACTOR[dimm.factor] ?? dimm.factor}
          </Badge>
          <EtiquetaEstado activo={dimm.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
