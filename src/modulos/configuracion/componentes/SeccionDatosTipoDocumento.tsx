import type { Control } from "react-hook-form"

import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import { CampoInterruptor } from "@/compartido/componentes/CampoInterruptor"
import { CampoSeleccion } from "@/compartido/componentes/CampoSeleccion"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import {
  LONGITUDES_DOCUMENTO,
  MODULO_DOCUMENTO,
  type CatalogosDocumentoDTO,
  type DocumentoFormulario,
  type ModuloDocumento,
} from "@/modulos/configuracion/esquemas/documento"

interface PropsSeccion {
  control: Control<DocumentoFormulario>
  catalogos: CatalogosDocumentoDTO | undefined
  /** Las listas aún no llegan (cargando o con error). */
  cargando: boolean
  soloLectura: boolean
}

const INACTIVO = "Código inactivo, elija otro"
const AYUDA_TIPO_COMP = "Se toma del tipo de comprobante del SRI elegido."

/** Campos comunes de egreso e ingreso: comprobante del SRI y emisión. */
function CamposComprobante({
  control,
  catalogos,
  cargando,
  soloLectura,
  bloque,
}: PropsSeccion & { bloque: "docuEgre" | "docuIngr" }) {
  return (
    <>
      <CampoSeleccion
        control={control}
        name={`${bloque}.dimmId`}
        etiqueta="Tipo de comprobante del SRI"
        opciones={catalogos?.tiposComprobante ?? []}
        cargando={cargando}
        etiquetaNoDisponible="Tipo de comprobante inactivo, elija otro"
        obligatorio={!soloLectura}
        disabled={soloLectura || cargando}
      />
      {/* Derivado del tipo elegido: solo lectura (el back-end lo exige). */}
      <CampoFormulario
        control={control}
        name={`${bloque}.tipoComp`}
        etiqueta="Código de comprobante"
        descripcion={AYUDA_TIPO_COMP}
        readOnly
        className="tabular-nums"
      />
      <CampoSeleccion
        control={control}
        name={`${bloque}.documeElec`}
        etiqueta="Documento electrónico"
        opciones={catalogos?.documentosElectronicos ?? []}
        cargando={cargando}
        obligatorio={!soloLectura}
        disabled={soloLectura || cargando}
      />
      <CampoSeleccion
        control={control}
        name={`${bloque}.ambien`}
        etiqueta="Ambiente"
        opciones={catalogos?.ambientes ?? []}
        cargando={cargando}
        etiquetaNoDisponible={INACTIVO}
        obligatorio={!soloLectura}
        disabled={soloLectura || cargando}
      />
      <CampoSeleccion
        control={control}
        name={`${bloque}.tipoEmis`}
        etiqueta="Tipo de emisión"
        opciones={catalogos?.tiposEmision ?? []}
        cargando={cargando}
        etiquetaNoDisponible={INACTIVO}
        obligatorio={!soloLectura}
        disabled={soloLectura || cargando}
      />
    </>
  )
}

function SeccionCaja({ control, soloLectura }: PropsSeccion) {
  return (
    <SeccionFormulario titulo="Datos de caja">
      <GrillaCampos>
        <CampoInterruptor
          control={control}
          name="docuCaja.abreCaja"
          etiqueta="Abre la caja"
          descripcion="El documento inicia la sesión de caja."
          disabled={soloLectura}
        />
      </GrillaCampos>
    </SeccionFormulario>
  )
}

function SeccionEgreso(props: PropsSeccion) {
  const { control, soloLectura } = props
  return (
    <SeccionFormulario
      titulo="Datos de egreso"
      descripcion="Ventas: comprobante del SRI, emisión e impresión."
    >
      <GrillaCampos>
        <CamposComprobante {...props} bloque="docuEgre" />
        <CampoFormulario
          control={control}
          name="docuEgre.maximoRegi"
          maxLength={LONGITUDES_DOCUMENTO.maximoRegi}
          etiqueta="Máximo de registros"
          descripcion="Líneas de detalle por comprobante."
          obligatorio={!soloLectura}
          inputMode="numeric"
          className="tabular-nums"
        />
        <CampoFormulario
          control={control}
          name="docuEgre.forma2"
          maxLength={LONGITUDES_DOCUMENTO.forma2}
          etiqueta="Formato alternativo"
        />
        <CampoFormulario
          control={control}
          name="docuEgre.impresDesc"
          maxLength={LONGITUDES_DOCUMENTO.impresDesc}
          etiqueta="Impresora"
        />
      </GrillaCampos>
      <GrillaCampos>
        <CampoInterruptor
          control={control}
          name="docuEgre.generaAnex"
          etiqueta="Genera anexo"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuEgre.generaCxc"
          etiqueta="Genera cuenta por cobrar"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuEgre.generaImpu"
          etiqueta="Genera impuestos"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuEgre.afectaCaja"
          etiqueta="Afecta la caja"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuEgre.imprimDire"
          etiqueta="Imprime directamente"
          disabled={soloLectura}
        />
      </GrillaCampos>
    </SeccionFormulario>
  )
}

function SeccionIngreso(props: PropsSeccion) {
  const { control, catalogos, cargando, soloLectura } = props
  return (
    <SeccionFormulario
      titulo="Datos de ingreso"
      descripcion="Compras: comprobante del SRI, emisión y retención."
    >
      <GrillaCampos>
        <CamposComprobante {...props} bloque="docuIngr" />
        <CampoSeleccion
          control={control}
          name="docuIngr.tipoRete"
          etiqueta="Tipo de retención"
          opciones={catalogos?.tiposRetencion ?? []}
          cargando={cargando}
          obligatorio={!soloLectura}
          disabled={soloLectura || cargando}
        />
        <CampoSeleccion
          control={control}
          name="docuIngr.codigoTipoCompRete"
          etiqueta="Comprobante de retención"
          descripcion="Código de Tabla4 de la retención (p. ej. 07)."
          opciones={catalogos?.codigosComprobante ?? []}
          cargando={cargando}
          etiquetaNoDisponible={INACTIVO}
          obligatorio={!soloLectura}
          disabled={soloLectura || cargando}
        />
        <CampoFormulario
          control={control}
          name="docuIngr.forma2"
          maxLength={LONGITUDES_DOCUMENTO.forma2}
          etiqueta="Formato alternativo"
          obligatorio={!soloLectura}
        />
      </GrillaCampos>
      <GrillaCampos>
        <CampoInterruptor
          control={control}
          name="docuIngr.afectaCost"
          etiqueta="Afecta el costo"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuIngr.generaAnex"
          etiqueta="Genera anexo"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuIngr.generaCxp"
          etiqueta="Genera cuenta por pagar"
          disabled={soloLectura}
        />
        <CampoInterruptor
          control={control}
          name="docuIngr.generaImpu"
          etiqueta="Genera impuestos"
          disabled={soloLectura}
        />
      </GrillaCampos>
    </SeccionFormulario>
  )
}

function SeccionMovimiento({
  control,
  catalogos,
  cargando,
  soloLectura,
  bloque,
  titulo,
}: PropsSeccion & {
  bloque: "docuMoviEgre" | "docuMoviIngr"
  titulo: string
}) {
  return (
    <SeccionFormulario titulo={titulo}>
      <GrillaCampos>
        <CampoSeleccion
          control={control}
          name={`${bloque}.tipo`}
          etiqueta="Tipo de movimiento"
          opciones={catalogos?.tiposMovimiento ?? []}
          cargando={cargando}
          obligatorio={!soloLectura}
          disabled={soloLectura || cargando}
        />
      </GrillaCampos>
    </SeccionFormulario>
  )
}

/**
 * Datos propios del módulo elegido (DOCU_CAJA, DOCU_EGRE, DOCU_INGR,
 * DOCU_MOVI_EGRE, DOCU_MOVI_INGR). CONTABILIDAD (DOCU_TRAN) no tiene
 * columnas propias.
 */
export function SeccionDatosTipoDocumento({
  moduloId,
  ...props
}: PropsSeccion & { moduloId: ModuloDocumento | null }) {
  switch (moduloId) {
    case MODULO_DOCUMENTO.CAJA:
      return <SeccionCaja {...props} />
    case MODULO_DOCUMENTO.EGRESO_VENTAS:
      return <SeccionEgreso {...props} />
    case MODULO_DOCUMENTO.INGRESO_COMPRAS:
      return <SeccionIngreso {...props} />
    case MODULO_DOCUMENTO.CUENTAS_POR_COBRAR:
      return (
        <SeccionMovimiento
          {...props}
          bloque="docuMoviEgre"
          titulo="Datos de cuentas por cobrar"
        />
      )
    case MODULO_DOCUMENTO.CUENTAS_POR_PAGAR:
      return (
        <SeccionMovimiento
          {...props}
          bloque="docuMoviIngr"
          titulo="Datos de cuentas por pagar"
        />
      )
    case MODULO_DOCUMENTO.CONTABILIDAD:
      return (
        <SeccionFormulario
          titulo="Datos de contabilidad"
          descripcion="Los documentos de contabilidad no tienen datos adicionales."
        />
      )
    default:
      return null
  }
}
