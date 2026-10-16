// Archivo de configuración central para multiempresa
export default {
  empresa_id: import.meta.env.VITE_EMPRESA_ID || 12, // Cambia este valor para cada negocio
  nombreNegocio: import.meta.env.VITE_NOMBRE_NEGOCIO || "Mi Negocio",
  logo: import.meta.env.VITE_LOGO_URL,
  colores: {
    primario: "#1976d2",
    secundario: "#ff9800"
  },
  moneda: "USD",
  apiUrl: import.meta.env.VITE_API_URL || "https://llfactura.com/api",
  // Endpoint público del backend llfactura para pedidos con efectivo o transferencia
  pedidoUrl: import.meta.env.VITE_PEDIDO_URL || `${import.meta.env.VITE_API_URL || "https://llfactura.com/api"}/tienda/${import.meta.env.VITE_EMPRESA_ID || 12}/pedido`,
  // Endpoint público del backend llfactura: registra el pedido, genera el link de Mercado Pago y lo envía por WhatsApp
  mercadopagoUrl: import.meta.env.VITE_MERCADOPAGO_URL || `${import.meta.env.VITE_API_URL || "https://llfactura.com/api"}/tienda/${import.meta.env.VITE_EMPRESA_ID || 12}/pedido-mercadopago`,
  entorno: import.meta.env.VITE_MODE, // 'desarrollo' o 'produccion'
  rubrosUrl: import.meta.env.VITE_API_RUBROS_URL || "https://llfactura.com/api/rubros",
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
  precioLabels: {
    precio1: import.meta.env.VITE_PRECIO1_LABEL || 'Precio de lista',
    precio2: import.meta.env.VITE_PRECIO2_LABEL || 'Promoción',
    precio3: import.meta.env.VITE_PRECIO3_LABEL || 'Pago tarjeta',
  }
}
