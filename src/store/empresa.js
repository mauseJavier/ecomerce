import config from '@/config'
import axios from 'axios'
import { defineStore } from 'pinia'

// La API devuelve el usuario de las redes (por ej. "DelfranPerfum") y no
// siempre una URL completa. Se normaliza para que el link funcione siempre.
function toSocialUrl(value, red) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  const handle = raw.replace(/^@/, '').replace(/\s+/g, '')
  if (!handle) return ''
  return `https://www.${red}.com/${handle}`
}

// Normaliza un teléfono al formato internacional de WhatsApp. En Argentina
// los móviles llevan un 9 después del 54 (54 9 <área> <número>): sin ese 9,
// wa.me responde "el número no es válido".
function toWhatsappPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (!digits.startsWith('54')) digits = `54${digits.replace(/^0/, '')}`
  const resto = digits.slice(2)
  return resto.startsWith('9') ? digits : `549${resto}`
}

function normalizeEmpresa(raw) {
  if (!raw) return null
  const redes = raw.redes && typeof raw.redes === 'object' ? raw.redes : {}
  const nombresPrecios = Array.isArray(raw.nombres_precios) ? raw.nombres_precios : []
  const logo = [raw.logo_url, raw.logo].find((url) => typeof url === 'string' && url.trim()) || ''
  return {
    ...raw,
    logo,
    precio1Nombre: raw.precio1Nombre || nombresPrecios[0] || '',
    precio2Nombre: raw.precio2Nombre || nombresPrecios[1] || '',
    precio3Nombre: raw.precio3Nombre || nombresPrecios[2] || '',
    delivery: Boolean(raw.delivery),
    importeDelivery: Number(raw.importeDelivery ?? raw['importe-delivery'] ?? 0) || 0,
    redes: {
      facebook: redes.facebook || '',
      instagram: redes.instagram || '',
      whatsapp: redes.whatsapp || ''
    },
    aliasTransferencia: raw.aliasTransferencia || raw.alias || raw.aliasCbu || raw.cbu || raw.cvu || ''
  }
}

export const useEmpresaStore = defineStore('empresa', {
  state: () => ({
    data: null,
    loaded: false
  }),
  getters: {
    empresa: (s) => s.data,
    nombre: (s) => s.data?.razonSocial || config.nombreNegocio,
    // El logo configurado por entorno tiene prioridad sobre el que devuelve la
    // API: permite reemplazar el logo de la empresa sin tocar el backend.
    logoSrc: (s) => config.logo || s.data?.logo_url || s.data?.logo || '/favicon.ico',
    precioLabels: (s) => ({
      precio1: s.data?.precio1Nombre || config.precioLabels.precio1,
      precio2: s.data?.precio2Nombre || config.precioLabels.precio2,
      precio3: s.data?.precio3Nombre || config.precioLabels.precio3
    }),
    instagram: (s) => toSocialUrl(s.data?.redes?.instagram || config.instagram, 'instagram'),
    facebook: (s) => toSocialUrl(s.data?.redes?.facebook || config.facebook, 'facebook'),
    whatsappUrl: (s) => {
      const fromRedes = String(s.data?.redes?.whatsapp || '').trim()
      if (/^https?:\/\//i.test(fromRedes)) return fromRedes
      const tel = fromRedes || s.data?.telefono || config.whatsapp.telefono
      const phone = toWhatsappPhone(tel)
      if (!phone) return ''
      return `https://wa.me/${phone}?text=${encodeURIComponent(config.whatsapp.mensaje)}`
    },
    // Link de WhatsApp al comercio con un texto libre
    whatsappTextoUrl: (s) => (texto) => {
      const fromRedes = String(s.data?.redes?.whatsapp || '').trim()
      const tel = /^https?:\/\//i.test(fromRedes) ? '' : fromRedes || s.data?.telefono || config.whatsapp.telefono
      const phone = toWhatsappPhone(tel || config.whatsapp.telefono)
      if (!phone) return ''
      return `https://wa.me/${phone}?text=${encodeURIComponent(texto)}`
    },
    // Link de WhatsApp para consultar por un artículo, con el detalle en el mensaje
    whatsappConsultaUrl: (s) => (articulo) => {
      const fromRedes = String(s.data?.redes?.whatsapp || '').trim()
      const tel = /^https?:\/\//i.test(fromRedes) ? '' : fromRedes || s.data?.telefono || config.whatsapp.telefono
      const phone = toWhatsappPhone(tel || config.whatsapp.telefono)
      if (!phone) return ''
      const lineas = ['Hola! Necesito consultar sobre este producto:', `*${articulo.detalle}*`]
      if (articulo.marca) lineas.push(`Marca: ${articulo.marca}`)
      if (articulo.codigo) lineas.push(`Código: ${articulo.codigo}`)
      if (Number(articulo.precio1) > 0) {
        lineas.push(`Precio: ${Number(articulo.precio1).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}`)
      }
      lineas.push(`${window.location.origin}/articulo/${articulo.id}`)
      return `https://wa.me/${phone}?text=${encodeURIComponent(lineas.join('\n'))}`
    },
    tieneDelivery: (s) => Boolean(s.data?.delivery),
    importeDelivery: (s) => Number(s.data?.importeDelivery || 0)
  },
  actions: {
    async fetchEmpresa() {
      if (this.loaded) return this.data
      try {
        const { data } = await axios.get(`${config.apiUrl}/empresa/${config.empresa_id}`)
        this.data = normalizeEmpresa(data.data || data)
      } catch {
        this.data = null
      } finally {
        this.loaded = true
      }
      return this.data
    }
  }
})
