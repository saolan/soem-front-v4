import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import type { CertEmisDTO } from "@/modulos/configuracion/esquemas/certificadoEmisor"

/** Presentación de un certificado emisor en el listado móvil. */
export function TarjetaCertificadoEmisor({
  certificado,
  acciones,
}: {
  certificado: CertEmisDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{certificado.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Nombre común (CN)</dt>
          <dd className="break-words">{certificado.certCn}</dd>
          <dt className="text-muted-foreground">Organización (O)</dt>
          <dd className="break-words">{certificado.certO}</dd>
          <dt className="text-muted-foreground">País (C)</dt>
          <dd>{certificado.certC}</dd>
        </dl>
        <div className="flex gap-2">
          <EtiquetaEstado activo={certificado.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
