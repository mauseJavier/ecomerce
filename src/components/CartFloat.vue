<template>
  <Transition name="cart-float">
    <router-link v-if="visible" to="/carrito" class="cart-float" :aria-label="ariaLabel">
      <span class="cf-icono">
        <i class="pi pi-shopping-cart"></i>
        <b class="cf-badge">{{ totalArticulos }}</b>
      </span>
      <span class="cf-texto">{{ textoArticulos }}</span>
      <strong class="cf-total">{{ formatPrecio(cart.total) }}</strong>
      <i class="pi pi-chevron-right cf-chevron"></i>
    </router-link>
  </Transition>
</template>

<script setup>
import { useCartStore } from '@/store/cart'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const cart = useCartStore()
const route = useRoute()

const totalArticulos = computed(() => cart.items.reduce((sum, i) => sum + (i.cantidad || 1), 0))
const textoArticulos = computed(() => `${totalArticulos.value} ${totalArticulos.value === 1 ? 'artículo' : 'artículos'}`)

// La burbuja no aporta nada en el carrito ni en el checkout, donde ya está el total.
const visible = computed(() => totalArticulos.value > 0 && !['carrito', 'checkout'].includes(route.name))

const ariaLabel = computed(() => `Ver carrito: ${textoArticulos.value}, total ${formatPrecio(cart.total)}`)

function formatPrecio(valor) {
  const numero = Number(valor)
  if (isNaN(numero)) return ''
  return numero.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })
}
</script>

<style scoped>
.cart-float {
  position: fixed;
  left: 50%;
  bottom: calc(16px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 12px;
  width: calc(100% - 32px);
  max-width: 420px;
  padding: 10px 16px 10px 12px;
  background: #1a2a22;
  border: 1px solid #2a4034;
  border-radius: 999px;
  color: #e8eee9;
  text-decoration: none;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}
.cart-float:hover {
  border-color: #22c55e88;
}
.cart-float:focus-visible {
  outline: 2px solid #4ade80;
  outline-offset: 2px;
}
.cf-icono {
  position: relative;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #22c55e18;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4ade80;
  font-size: 1rem;
}
.cf-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 999px;
  background: #22c55e;
  color: #052e16;
  font-size: 11px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cf-texto {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 700;
  color: #9cb3a6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cf-total {
  font-size: 1rem;
  font-weight: 800;
  color: #4ade80;
  white-space: nowrap;
}
.cf-chevron {
  color: #4ade80;
  font-size: 0.8rem;
}
.cart-float-enter-active,
.cart-float-leave-active {
  transition: opacity 0.22s ease, translate 0.22s ease;
}
.cart-float-enter-from,
.cart-float-leave-to {
  opacity: 0;
  translate: 0 24px;
}
</style>
