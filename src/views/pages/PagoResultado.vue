<template>
  <div class="resultado">
    <header class="resultado-header">
      <router-link to="/productos" class="back" title="Volver a productos">
        <i class="pi pi-arrow-left"></i>
      </router-link>
      <h1>Estado del pago</h1>
    </header>

    <section class="card" :class="estado">
      <i class="pi icon" :class="contenido.icono"></i>
      <h2>{{ contenido.titulo }}</h2>
      <p class="detalle">{{ contenido.detalle }}</p>

      <dl v-if="pedidoId || paymentId" class="datos">
        <div v-if="pedidoId">
          <dt>Pedido</dt>
          <dd>#{{ pedidoId }}</dd>
        </div>
        <div v-if="paymentId">
          <dt>Pago</dt>
          <dd>{{ paymentId }}</dd>
        </div>
      </dl>

      <div class="acciones">
        <button
          v-if="estado === 'rechazado' && reintentoDisponible"
          type="button"
          class="btn principal"
          @click="reintentar"
        >
          <i class="pi pi-refresh"></i>
          Reintentar pago
        </button>
        <router-link
          v-else-if="estado === 'rechazado'"
          to="/carrito"
          class="btn principal"
        >
          Volver al carrito
        </router-link>
        <router-link
          to="/productos"
          class="btn"
          :class="estado === 'rechazado' ? 'secundario' : 'principal'"
        >
          Seguir comprando
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup>
import { useCartStore } from '@/store/cart'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const cart = useCartStore()

const ESTADOS_APROBADO = ['approved']
const ESTADOS_RECHAZADO = ['rejected', 'cancelled', 'refunded', 'charged_back']

const ultimoPedido = ref(null)
const reintentoDisponible = ref(false)

function primerValor(valor) {
  return Array.isArray(valor) ? valor[0] : valor
}

// Mercado Pago agrega a la back_url: payment_id, status y external_reference.
const status = computed(() => {
  const valor = primerValor(route.query.status) ?? primerValor(route.query.collection_status) ?? ''
  return String(valor).toLowerCase().trim()
})

const paymentId = computed(() => {
  const valor = primerValor(route.query.payment_id) ?? primerValor(route.query.collection_id)
  return valor ? String(valor) : ''
})

const externalReference = computed(() => {
  const valor = primerValor(route.query.external_reference)
  return valor ? String(valor) : ''
})

// Solo mostramos el pedido cuando coincide con la referencia que mandó el backend.
const pedidoId = computed(() => {
  const pedido = ultimoPedido.value
  if (!pedido?.pedidoId) return null
  if (externalReference.value && pedido.externalReference && externalReference.value !== pedido.externalReference) {
    return null
  }
  return pedido.pedidoId
})

const estado = computed(() => {
  if (ESTADOS_APROBADO.includes(status.value)) return 'aprobado'
  if (ESTADOS_RECHAZADO.includes(status.value)) return 'rechazado'
  if (status.value) return 'pendiente'
  // Sin status: si hubo un pedido, todavía falta la confirmación del pago.
  return ultimoPedido.value ? 'pendiente' : 'sinDatos'
})

const contenido = computed(() => {
  switch (estado.value) {
    case 'aprobado':
      return {
        icono: 'pi-check-circle',
        titulo: '¡Pago aprobado!',
        detalle: 'Recibimos tu pago correctamente. Te enviamos la confirmación por WhatsApp.'
      }
    case 'rechazado':
      return {
        icono: 'pi-times-circle',
        titulo: 'No pudimos procesar el pago',
        detalle: 'El pago no se completó. Podés intentarlo de nuevo con otro medio.'
      }
    case 'pendiente':
      return {
        icono: 'pi-clock',
        titulo: 'Pago pendiente',
        detalle: status.value
          ? 'Tu pago está pendiente de acreditación. Apenas se acredite te avisamos por WhatsApp.'
          : 'Todavía no recibimos la confirmación de Mercado Pago. Apenas se acredite te avisamos por WhatsApp.'
      }
    default:
      return {
        icono: 'pi-info-circle',
        titulo: 'No encontramos información del pago',
        detalle: 'No recibimos datos de una operación. Si ya pagaste, contactanos por WhatsApp.'
      }
  }
})

onMounted(() => {
  try {
    const pedido = sessionStorage.getItem('ultimoPedido')
    if (pedido) ultimoPedido.value = JSON.parse(pedido)

    const snapshot = sessionStorage.getItem('carritoPendiente')
    if (snapshot) {
      const items = JSON.parse(snapshot)
      reintentoDisponible.value = Array.isArray(items) && items.length > 0
    }
  } catch (e) {}

  // Si el pago se aprobó, el snapshot del carrito ya no hace falta.
  if (estado.value === 'aprobado') sessionStorage.removeItem('carritoPendiente')
})

function reintentar() {
  try {
    const snapshot = sessionStorage.getItem('carritoPendiente')
    if (snapshot) {
      const items = JSON.parse(snapshot)
      if (Array.isArray(items) && items.length) {
        cart.restaurar(items)
        sessionStorage.removeItem('carritoPendiente')
        router.push('/checkout')
        return
      }
    }
  } catch (e) {}
  router.push('/carrito')
}
</script>

<style scoped>
.resultado {
  min-height: calc(100vh - 64px);
  padding-bottom: 24px;
}
.resultado-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}
.back {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #151515;
  color: #f7f2e9;
  text-decoration: none;
}
.resultado-header h1 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  color: #f7f2e9;
}
.card {
  margin: 8px 16px;
  background: #151515;
  border: 1px solid transparent;
  border-radius: 16px;
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}
.card .icon {
  font-size: 56px;
}
.card.aprobado {
  border-color: rgba(216, 174, 106, 0.35);
}
.card.aprobado .icon {
  color: #f1d39c;
}
.card.pendiente {
  border-color: #facc1555;
}
.card.pendiente .icon {
  color: #facc15;
}
.card.rechazado {
  border-color: #f8717155;
}
.card.rechazado .icon {
  color: #f87171;
}
.card.sinDatos {
  border-color: #aaa49a55;
}
.card.sinDatos .icon {
  color: #aaa49a;
}
.card h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  color: #f7f2e9;
}
.detalle {
  margin: 0;
  max-width: 380px;
  color: #aaa49a;
  line-height: 1.5;
}
.datos {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 24px;
  margin: 4px 0 0;
}
.datos div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.datos dt {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #aaa49a;
}
.datos dd {
  margin: 0;
  color: #f7f2e9;
  font-weight: 700;
}
.acciones {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 320px;
  margin-top: 12px;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 0;
  border-radius: 999px;
  padding: 13px 24px;
  font-size: 1rem;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
}
.btn.principal {
  background: #d8ae6a;
  color: #17140e;
}
.btn.secundario {
  background: transparent;
  border: 1px solid #3a332a;
  color: #aaa49a;
}
</style>
