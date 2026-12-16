// Recurso de permisos de los mantenimientos de configuración
// (SucursalControlador#RECURSO).
export const RECURSO_CONFIGURACION = "configuracion-crud"

export const RUTA_SUCURSALES = "/configuracion/sucursales"
export const RUTA_NUEVA_SUCURSAL = `${RUTA_SUCURSALES}/nueva`

export const rutaSucursal = (sucursalId: number) =>
  `${RUTA_SUCURSALES}/${sucursalId}`

export const RUTA_PRECIOS = "/configuracion/precios"
export const RUTA_NUEVO_PRECIO = `${RUTA_PRECIOS}/nuevo`

export const rutaPrecio = (precioId: number) => `${RUTA_PRECIOS}/${precioId}`

export const RUTA_BODEGAS = "/configuracion/bodegas"
export const RUTA_NUEVA_BODEGA = `${RUTA_BODEGAS}/nueva`

export const rutaBodega = (bodegaId: number) => `${RUTA_BODEGAS}/${bodegaId}`

export const RUTA_PARAMETROS = "/configuracion/parametros"
export const RUTA_NUEVO_PARAMETRO = `${RUTA_PARAMETROS}/nuevo`

export const rutaParametro = (parametroId: number) =>
  `${RUTA_PARAMETROS}/${parametroId}`

export const RUTA_FORMAS_PAGO = "/configuracion/formas-pago"
export const RUTA_NUEVA_FORMA_PAGO = `${RUTA_FORMAS_PAGO}/nueva`

export const rutaFormaPago = (formPagoId: number) =>
  `${RUTA_FORMAS_PAGO}/${formPagoId}`

export const RUTA_DIMMS = "/configuracion/dimms"
export const RUTA_NUEVO_DIMM = `${RUTA_DIMMS}/nuevo`

export const rutaDimm = (dimmId: number) => `${RUTA_DIMMS}/${dimmId}`

export const RUTA_DOCUMENTOS = "/configuracion/documentos"
export const RUTA_NUEVO_DOCUMENTO = `${RUTA_DOCUMENTOS}/nuevo`

export const rutaDocumento = (documentoId: number) =>
  `${RUTA_DOCUMENTOS}/${documentoId}`

export const RUTA_CERTIFICADOS_EMISOR = "/configuracion/certificados-emisor"
export const RUTA_NUEVO_CERTIFICADO_EMISOR = `${RUTA_CERTIFICADOS_EMISOR}/nuevo`

export const rutaCertificadoEmisor = (certEmisId: number) =>
  `${RUTA_CERTIFICADOS_EMISOR}/${certEmisId}`
