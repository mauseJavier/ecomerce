import config from '@/config'
import axios from 'axios'
import { defineStore } from 'pinia'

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
    logoSrc: (s) => s.data?.logo_url || s.data?.logo || config.logo || '/favicon.ico',
    precioLabels: (s) => ({
      precio1: s.data?.precio1Nombre || config.precioLabels.precio1,
      precio2: s.data?.precio2Nombre || config.precioLabels.precio2,
      precio3: s.data?.precio3Nombre || config.precioLabels.precio3
    }),
    instagram: (s) => s.data?.redes?.instagram || config.instagram || '',
    facebook: (s) => s.data?.redes?.facebook || config.facebook || '',
    whatsappUrl: (s) => {
      const fromRedes = s.data?.redes?.whatsapp
      if (fromRedes) return fromRedes
      const tel = s.data?.telefono || config.whatsapp.telefono
      if (!tel) return ''
      const digits = String(tel).replace(/\D/g, '')
      const phone = digits.startsWith('54') ? digits : `54${digits}`
      return `https://wa.me/${phone}?text=${encodeURIComponent(config.whatsapp.mensaje)}`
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
