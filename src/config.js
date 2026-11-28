// Archivo de configuración central para multiempresa
const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:2222/api').replace(/\/$/, '');
const empresaId = import.meta.env.VITE_EMPRESA_ID || 12;

export default {
  empresa_id: empresaId, // Cambia este valor para cada negocio
  nombreNegocio: import.meta.env.VITE_NOMBRE_NEGOCIO || "Mi Negocio",
  // Respaldo del logo. La fuente principal es el logo de la empresa que
  // devuelve /api/empresa/{id} (logo_url), expuesto por el store como logoSrc.
  logo: import.meta.env.VITE_LOGO_URL,
  colores: {
    primario: "#1976d2",
    secundario: "#ff9800"
  },
  moneda: "USD",
  apiUrl,
  // Endpoint público del backend llfactura para pedidos con efectivo o transferencia
  pedidoUrl: import.meta.env.VITE_PEDIDO_URL || `${apiUrl}/tienda/${empresaId}/pedido`,
  // Endpoint público del backend llfactura: registra el pedido, genera el link de Mercado Pago y lo envía por WhatsApp
  mercadopagoUrl: import.meta.env.VITE_MERCADOPAGO_URL || `${apiUrl}/tienda/${empresaId}/pedido-mercadopago`,
  entorno: import.meta.env.VITE_MODE, // 'desarrollo' o 'produccion'
  rubrosUrl: import.meta.env.VITE_API_RUBROS_URL || `${apiUrl}/rubros`,
  slogan: import.meta.env.VITE_SLOGAN || '',
  instagram: import.meta.env.VITE_INSTAGRAM_URL || '',
  facebook: import.meta.env.VITE_FACEBOOK_URL || '',
  horario: {
    abierto24hs: import.meta.env.VITE_ABIERTO_24HS === 'true',
    apertura: import.meta.env.VITE_HORARIO_APERTURA || '08:00',
    cierre: import.meta.env.VITE_HORARIO_CIERRE || '20:00',
    texto: import.meta.env.VITE_HORARIO_TEXTO || ''
  },
  whatsapp: {
    telefono: import.meta.env.VITE_WHATSAPP_TELEFONO || '5491112345678',
    mensaje: import.meta.env.VITE_WHATSAPP_MENSAJE || 'Hola! Me interesa conocer más sobre sus productos.'
  },
  // Respaldo de los rótulos de precio. La fuente principal son los nombres
  // configurables que devuelve la API (precio1Nombre/2/3) vía el store.
  precioLabels: {
    precio1: import.meta.env.VITE_PRECIO1_LABEL || 'Precio 1',
    precio2: import.meta.env.VITE_PRECIO2_LABEL || 'Precio 2',
    precio3: import.meta.env.VITE_PRECIO3_LABEL || 'Precio 3',
  }
}
