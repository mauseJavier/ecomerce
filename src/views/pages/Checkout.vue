<template>
  <div class="checkout">
    <header class="checkout-header">
      <router-link to="/carrito" class="back" title="Volver al carrito">
        <i class="pi pi-arrow-left"></i>
      </router-link>
      <h1>Tu pedido</h1>
    </header>

    <div v-if="cart.items.length === 0 && !mensaje" class="empty">
      <p>El carrito está vacío.</p>
      <router-link to="/productos" class="link-btn">Ver productos</router-link>
    </div>

    <form v-else-if="!mensaje" class="checkout-form" @submit.prevent="enviarPedido">
      <section class="block">
        <h2>Productos</h2>
        <div v-for="item in cart.items" :key="item.producto.id" class="item">
          <img :src="getProductImage(item.producto)" :alt="item.producto.detalle" />
          <div class="item-info">
            <strong>{{ item.producto.detalle }}</strong>
            <span>{{ item.cantidad }} x {{ formatPrecio(item.producto.precio || item.producto.precio1) }}</span>
          </div>
          <em>{{ formatPrecio((item.producto.precio || item.producto.precio1) * item.cantidad) }}</em>
        </div>
      </section>

      <section class="block">
        <h2>Tus datos</h2>
        <label>
          Nombre
          <input v-model.trim="form.razonSocial" type="text" placeholder="Nombre y apellido" required />
        </label>
        <label>
          Teléfono
          <input v-model.trim="form.telefonoCliente" type="tel" inputmode="tel" placeholder="Ej: 11 1234 5678" required />
        </label>
      </section>

      <section v-if="tieneDelivery" class="block">
        <h2>Dirección de entrega</h2>
        <label>
          Dirección
          <input v-model.trim="form.domicilio" type="text" placeholder="Calle, número, piso, depto" required />
        </label>
        <p v-if="importeDelivery > 0" class="delivery-note">
          Delivery: {{ formatPrecio(importeDelivery) }}
        </p>
      </section>

      <section class="block">
        <h2>Forma de pago</h2>
        <div class="pagos">
          <button
            type="button"
            class="pago"
            :class="{ active: form.formaPago === 'efectivo' }"
            @click="form.formaPago = 'efectivo'"
          >
            <i class="pi pi-wallet"></i>
            <span>Efectivo</span>
          </button>
          <button
            type="button"
            class="pago"
            :class="{ active: form.formaPago === 'transferencia' }"
            @click="form.formaPago = 'transferencia'"
          >
            <i class="pi pi-building"></i>
            <span>Transferencia</span>
          </button>
          <button
            type="button"
            class="pago"
            :class="{ active: form.formaPago === 'mercadopago' }"
            @click="form.formaPago = 'mercadopago'"
          >
            <i class="pi pi-credit-card"></i>
            <span>Mercado Pago</span>
          </button>
        </div>
        <div v-if="form.formaPago === 'transferencia'" class="alias">
          <span>Alias</span>
          <strong>{{ alias || 'Sin alias cargado' }}</strong>
          <button v-if="alias" type="button" class="copy" @click="copiarAlias">
            {{ aliasCopiado ? 'Copiado' : 'Copiar' }}
          </button>
          <template v-if="tieneDelivery">
            <span>Delivery</span>
            <strong>{{ formatPrecio(importeDelivery) }}</strong>
          </template>
        </div>
        <div v-if="form.formaPago === 'transferencia'" class="transfer-msg">
          <b>🏦 Datos para la transferencia</b>
          <p>• Alias: <strong>{{ alias || 'Sin alias cargado' }}</strong></p>
          <p>💰 Total a abonar: <strong>{{ formatPrecio(totalPedido) }}</strong></p>
          <p>📲 Una vez realizada la transferencia, envianos el comprobante por este mismo medio para confirmar el pago y preparar tu pedido.</p>
          <a v-if="comprobanteHref" :href="comprobanteHref" target="_blank" rel="noopener noreferrer" class="comprobante-link">
            <i class="pi pi-whatsapp"></i> Enviar comprobante por WhatsApp
          </a>
        </div>
      </section>

      <p v-if="error" class="error">{{ error }}</p>

      <div class="footer-space"></div>
      <div class="sticky-bar">
        <div v-if="importeDelivery > 0" class="total sub">
          <span>Productos</span>
          <strong>{{ formatPrecio(cart.total) }}</strong>
        </div>
        <div v-if="importeDelivery > 0" class="total sub">
          <span>Delivery</span>
          <strong>{{ formatPrecio(importeDelivery) }}</strong>
        </div>
        <div class="total">
          <span>Total</span>
          <strong>{{ formatPrecio(totalPedido) }}</strong>
        </div>
        <button type="submit" class="confirm" :disabled="enviando">
          {{ enviando ? 'Enviando...' : 'Confirmar pedido' }}
        </button>
      </div>
    </form>

    <div v-else class="ok">
      <i class="pi pi-check-circle"></i>
      <p>{{ mensaje }}</p>
      <a v-if="pagoLink" :href="pagoLink" target="_blank" rel="noopener" class="pagar-link">
        <i class="pi pi-external-link"></i>
        Pagar con Mercado Pago
      </a>
      <router-link to="/productos" class="link-btn">Seguir comprando</router-link>
    </div>
  </div>
</template>

<script setup>
import config from '@/config'
import { useCartStore } from '@/store/cart'
import { useEmpresaStore } from '@/store/empresa'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'

const cart = useCartStore()
const empresaStore = useEmpresaStore()
const { empresa } = storeToRefs(empresaStore)
const mensaje = ref('')
const error = ref('')
const enviando = ref(false)
const aliasCopiado = ref(false)
const comprobanteHref = computed(() => {
  const texto = `Hola! Soy ${form.value.razonSocial || 'cliente'}. Te envío el comprobante de la transferencia por ${formatPrecio(totalPedido.value)}.`
  return empresaStore.whatsappTextoUrl(texto)
})
const pagoLink = ref('')

const alias = computed(() => empresa.value?.aliasTransferencia || '')
const tieneDelivery = computed(() => empresaStore.tieneDelivery)
const importeDelivery = computed(() => tieneDelivery.value ? empresaStore.importeDelivery : 0)
const totalPedido = computed(() => cart.total + importeDelivery.value)

const totales = computed(() => {
  let iva = 0
  for (const item of cart.items) {
    const precio = item.producto.precio || item.producto.precio1
    const tasa = Number(item.producto.iva)
    if (tasa && tasa > 0) iva += precio - precio / (1 + tasa / 100)
  }
  return {
    total: totalPedido.value,
    iva: Math.round(iva * 100) / 100,
    neto: totalPedido.value - iva
  }
})

const form = ref({
  tipoComprobante: 'Presupuesto',
  tipoDocumento: '',
  cuit: '',
  razonSocial: '',
  domicilio: '',
  correoCliente: '',
  tipoContribuyente: '',
  telefonoCliente: '',
  formaPago: 'efectivo'
})

const STORAGE_KEY = 'checkoutFormData'

onMounted(async () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) {
    try {
      const parsed = JSON.parse(saved)
      Object.assign(form.value, parsed)
    } catch (e) {}
  }
  if (!form.value.formaPago) form.value.formaPago = 'efectivo'
  await empresaStore.fetchEmpresa()
})

watch(form, (val) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
}, { deep: true })

function getProductImage(producto) {
  if (producto.imagen && typeof producto.imagen === 'object') {
    const urls = Object.values(producto.imagen)
    if (urls.length > 0) return urls[0]
  }
  return empresaStore.logoSrc
}

function formatPrecio(valor) {
  if (typeof valor !== 'number') valor = Number(valor)
  if (isNaN(valor)) return ''
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })
}

async function copiarAlias() {
  if (!alias.value) return
  try {
    await navigator.clipboard.writeText(alias.value)
    aliasCopiado.value = true
    setTimeout(() => { aliasCopiado.value = false }, 1600)
  } catch {}
}

async function enviarMercadoPago(cliente, carritoPedido, observaciones) {
  // El backend recalcula los precios desde el inventario; el total acá es solo informativo.
  const mpPayload = {
    razonSocial: cliente.razonSocial,
    telefonoCliente: cliente.telefonoCliente,
    domicilio: cliente.domicilio,
    correoCliente: cliente.correoCliente || null,
    cuit: cliente.cuit || null,
    observaciones,
    backUrl: `${window.location.origin}/pago/resultado`,
    carrito: carritoPedido.map(i => ({ codigo: i.codigo, cantidad: i.cantidad, precio: i.precio, listaPrecio: i.listaPrecio ?? null }))
  }

  enviando.value = true
  try {
    const response = await fetch(config.mercadopagoUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(mpPayload)
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const primerError = data?.errors ? Object.values(data.errors).flat()[0] : null
      throw new Error(primerError || data?.message || 'Error al generar el link de pago')
    }

    const link = data?.init_point
    if (!link) throw new Error('No se recibió el link de pago')

    pagoLink.value = link
    mensaje.value = data.whatsapp
      ? '¡Pedido registrado! Te enviamos el link de pago por WhatsApp. También podés pagar desde el botón.'
      : '¡Pedido registrado! Pagalo de forma segura con Mercado Pago.'

    // Guardamos la referencia del pedido y un snapshot del carrito para que la
    // pantalla de retorno (/pago/resultado) pueda mostrar el estado y reintentar
    // el pago si Mercado Pago lo rechaza.
    const pedidoId = data?.pedido_id ?? null
    try {
      sessionStorage.setItem('ultimoPedido', JSON.stringify({
        pedidoId,
        externalReference: pedidoId != null ? `presupuesto-${pedidoId}` : null,
        total: totalPedido.value,
        fecha: Date.now()
      }))
      sessionStorage.setItem('carritoPendiente', JSON.stringify(cart.items))
    } catch (e) {}

    cart.clearCart()
  } catch (e) {
    error.value = e.message || 'Error inesperado al generar el pago'
  } finally {
    enviando.value = false
  }
}

async function enviarPedido() {
  mensaje.value = ''
  error.value = ''
  pagoLink.value = ''

  if (!form.value.razonSocial) {
    error.value = 'Ingresá tu nombre.'
    return
  }
  const tel = String(form.value.telefonoCliente).replace(/\D/g, '')
  if (tel.length < 8) {
    error.value = 'Ingresá un teléfono válido.'
    return
  }
  if (tieneDelivery.value && !form.value.domicilio) {
    error.value = 'Ingresá la dirección de entrega.'
    return
  }
  if (!form.value.formaPago) {
    error.value = 'Elegí una forma de pago.'
    return
  }
  if (!cart.items.length) {
    error.value = 'El carrito está vacío.'
    return
  }

  const pagoLabel = form.value.formaPago === 'transferencia' ? 'Transferencia' : form.value.formaPago === 'mercadopago' ? 'Mercado Pago' : 'Efectivo'
  const deliveryObs = tieneDelivery.value
    ? ` | Delivery: ${importeDelivery.value > 0 ? formatPrecio(importeDelivery.value) : 'sin cargo'}`
    : ' | Retiro en local'
  const carritoPedido = [...cart.cartForApi]
  if (importeDelivery.value > 0) {
    carritoPedido.push({
      codigo: 'DELIVERY',
      detalle: 'Delivery',
      porcentaje: 0,
      precioLista: importeDelivery.value,
      descuento: 0,
      precio: importeDelivery.value,
      listaPrecio: null,
      iva: 0,
      cantidad: 1,
      rubro: 'Servicios',
      proveedor: '',
      marca: '',
      controlStock: false
    })
  }

  const cliente = {
    tipoDocumento: '99',
    cuit: form.value.cuit,
    razonSocial: form.value.razonSocial,
    domicilio: form.value.domicilio || (tieneDelivery.value ? '' : 'Retiro en local'),
    correoCliente: form.value.correoCliente,
    tipoContribuyente: '5',
    telefonoCliente: form.value.telefonoCliente
  }

  if (form.value.formaPago === 'mercadopago') {
    await enviarMercadoPago(cliente, carritoPedido, `Pago: ${pagoLabel}${deliveryObs}`)
    return
  }

  // Efectivo / transferencia: el backend recalcula los precios desde el inventario
  const payload = {
    razonSocial: cliente.razonSocial,
    telefonoCliente: cliente.telefonoCliente,
    domicilio: cliente.domicilio,
    correoCliente: cliente.correoCliente || null,
    cuit: cliente.cuit || null,
    formaPago: form.value.formaPago,
    observaciones: `Pago: ${pagoLabel}${deliveryObs}`,
    carrito: carritoPedido.map(i => ({ codigo: i.codigo, cantidad: i.cantidad, precio: i.precio, listaPrecio: i.listaPrecio ?? null }))
  }

  enviando.value = true
  try {
    const response = await fetch(config.pedidoUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const primerError = data?.errors ? Object.values(data.errors).flat()[0] : null
      throw new Error(primerError || data?.message || 'Error al enviar el pedido')
    }
    mensaje.value = data.whatsapp
      ? '¡Pedido enviado correctamente! Te enviamos la confirmación por WhatsApp.'
      : '¡Pedido enviado correctamente!'
    cart.clearCart()
  } catch (e) {
    error.value = e.message || 'Error inesperado al enviar el pedido'
  } finally {
    enviando.value = false
  }
}
</script>

<style scoped>
.checkout {
  min-height: calc(100vh - 64px);
  padding-bottom: 24px;
}
.checkout-header {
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
.checkout-header h1 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  color: #f7f2e9;
}
.empty,
.ok {
  text-align: center;
  padding: 48px 16px;
  color: #aaa49a;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.ok i {
  font-size: 48px;
  color: #f1d39c;
}
.ok p {
  margin: 0;
  color: #f7f2e9;
  font-weight: 700;
  font-size: 1.1rem;
}
.transfer-msg {
  margin-top: 12px;
  padding: 14px;
  background: #0f0f0f;
  border: 1px solid #3a332a;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: #d6d0c4;
  font-size: 13px;
}
.transfer-msg b {
  color: #f1d39c;
}
.transfer-msg p {
  margin: 0;
}
.transfer-msg strong {
  color: #f7f2e9;
}
.comprobante-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #25d366;
  color: #fff;
  font-weight: 800;
  padding: 11px 18px;
  border-radius: 999px;
  text-decoration: none;
}
.link-btn {
  background: #d8ae6a;
  color: #17140e;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 999px;
  text-decoration: none;
}
.pagar-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #009ee3;
  color: #fff;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 999px;
  text-decoration: none;
}
.checkout-form {
  padding: 0 16px 16px;
}
.block {
  background: #151515;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 12px;
}
.block h2 {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 800;
  color: #f1d39c;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #262626;
}
.item:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.item img {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 10px;
  background: #0f0f0f;
}
.item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.item-info strong {
  color: #f7f2e9;
  font-size: 14px;
}
.item-info span,
.item em {
  color: #aaa49a;
  font-size: 13px;
  font-style: normal;
}
.item em {
  font-weight: 700;
  color: #f1d39c;
  white-space: nowrap;
}
label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  color: #aaa49a;
  font-size: 13px;
  font-weight: 600;
}
label:last-child {
  margin-bottom: 0;
}
input {
  border: 1px solid #3a332a;
  background: #0f0f0f;
  color: #f7f2e9;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 15px;
  outline: none;
}
input:focus {
  border-color: #d8ae6a;
}
.pagos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.pago {
  border: 1px solid #3a332a;
  background: #0f0f0f;
  color: #aaa49a;
  border-radius: 14px;
  padding: 16px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-weight: 700;
}
.pago i {
  font-size: 22px;
}
.pago.active {
  border-color: #d8ae6a;
  background: rgba(216, 174, 106, 0.12);
  color: #f1d39c;
}
.alias {
  margin-top: 12px;
  background: #0f0f0f;
  border: 1px dashed rgba(216, 174, 106, 0.35);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.delivery-note {
  margin: 8px 0 0;
  color: #f1d39c;
  font-size: 13px;
  font-weight: 700;
}
.alias span {
  color: #aaa49a;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}
.alias strong {
  color: #f1d39c;
  font-size: 16px;
  letter-spacing: 0.02em;
  flex: 1;
  word-break: break-all;
}
.copy {
  border: 0;
  background: #d8ae6a;
  color: #17140e;
  font-weight: 800;
  font-size: 12px;
  padding: 8px 12px;
  border-radius: 999px;
  cursor: pointer;
}
.error {
  color: #f87171;
  font-weight: 600;
  margin: 4px 0 12px;
}
.footer-space {
  height: 96px;
}
.sticky-bar {
  position: sticky;
  bottom: 0;
  margin: 0 -16px;
  padding: 12px 16px 16px;
  background: #090909;
  border-top: 1px solid rgba(216, 174, 106, 0.18);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #aaa49a;
  font-weight: 600;
}
.total.sub {
  font-size: 13px;
}
.total.sub strong {
  font-size: 14px;
  color: #aaa49a;
}
.total strong {
  color: #f1d39c;
  font-size: 1.25rem;
}
.confirm {
  width: 100%;
  border: 0;
  background: #d8ae6a;
  color: #17140e;
  font-weight: 800;
  font-size: 1.05rem;
  padding: 14px;
  border-radius: 999px;
  cursor: pointer;
}
.confirm:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
