import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import { Badge } from "@/compartido/componentes/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import {
  ETIQUETAS_FACTOR_DOCUMENTO,
  type DocumentoDTO,
} from "@/modulos/configuracion/esquemas/documento"

/** Presentación de un documento en el listado móvil. */
export function TarjetaDocumento({
  documento,
  etiquetaModulo,
  acciones,
}: {
  documento: DocumentoDTO
  /** Texto del módulo (o "Sin módulo" en documentos heredados). */
  etiquetaModulo: string
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{documento.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Módulo</dt>
          <dd>{etiquetaModulo}</dd>
          <dt className="text-muted-foreground">Número</dt>
          <dd className="tabular-nums">{documento.numero}</dd>
        </dl>
        <div className="flex gap-2">
          <Badge variant="secondary">
            <span className="sr-only">Factor </span>
            {ETIQUETAS_FACTOR_DOCUMENTO[documento.factor] ?? documento.factor}
          </Badge>
          <EtiquetaEstado activo={documento.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
