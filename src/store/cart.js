import { defineStore } from 'pinia'

export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [] // Cada item: { producto, cantidad }
  }),
  actions: {
    addToCart(producto, cantidad = 1) {
      const existente = this.items.find(i => i.producto.id === producto.id)
      const vieneConLista = Boolean(producto.tipoListaSeleccionada)

      if (existente) {
        // Si viene desde el detalle con una lista elegida, actualiza el precio de la línea
        if (vieneConLista) {
          existente.producto.precio = producto.precio
          existente.producto.tipoListaSeleccionada = producto.tipoListaSeleccionada
        }
        existente.cantidad += cantidad
        return
      }

      this.items.push({
        producto: {
          ...producto,
          precio: producto.precio ?? producto.precio1,
          tipoListaSeleccionada: producto.tipoListaSeleccionada || 'precio1'
        },
        cantidad
      })
    },
    removeFromCart(productoId) {
      this.items = this.items.filter(i => i.producto.id !== productoId)
    },
    updateQuantity(productoId, cantidad) {
      const item = this.items.find(i => i.producto.id === productoId)
      if (item) item.cantidad = cantidad
    },
    clearCart() {
      this.items = []
    },
    restaurar(items) {
      this.items = Array.isArray(items) ? items : []
    }
  },
  getters: {
    total: (state) => state.items.reduce((sum, i) => sum + (i.producto.precio || i.producto.precio1) * i.cantidad, 0),
    cartForApi: (state) => state.items.map(i => ({
      codigo: i.producto.codigo,
      detalle: i.producto.detalle,
      porcentaje: i.producto.porcentaje,
      precioLista: i.producto.precio1,
      descuento: 0,
      precio: i.producto.precio || i.producto.precio1,
      listaPrecio: i.producto.tipoListaSeleccionada || 'precio1',
      iva: i.producto.iva,
      cantidad: i.cantidad,
      rubro: i.producto.rubro,
      proveedor: i.producto.proveedor,
      marca: i.producto.marca,
      controlStock: i.producto.controlStock === 'si' ? true : false
    }))
  }
})
