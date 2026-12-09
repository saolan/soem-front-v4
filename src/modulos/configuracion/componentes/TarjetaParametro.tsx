import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import type { ParametroDTO } from "@/modulos/configuracion/esquemas/parametro"

/** Presentación de un parámetro en el listado móvil. */
export function TarjetaParametro({
  parametro,
  acciones,
}: {
  parametro: ParametroDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{parametro.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Código</dt>
          <dd className="tabular-nums">{parametro.codigo}</dd>
        </dl>
        <div className="flex gap-2">
          <EtiquetaEstado activo={parametro.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
