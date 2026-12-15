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
  max-width: 440px;
  padding: 10px 16px 10px 12px;
  background: rgba(21, 21, 21, 0.96);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(216, 174, 106, 0.5);
  border-radius: 999px;
  color: #f7f2e9;
  text-decoration: none;
  box-shadow: 0 14px 38px rgba(0, 0, 0, 0.6);
}
.cart-float:hover {
  border-color: #d8ae6a;
}
.cart-float:focus-visible {
  outline: 2px solid #f1d39c;
  outline-offset: 2px;
}
.cf-icono {
  position: relative;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(216, 174, 106, 0.14);
  border: 1px solid rgba(216, 174, 106, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #f1d39c;
  font-size: 1rem;
}
.cf-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 19px;
  height: 19px;
  padding: 0 4px;
  border-radius: 999px;
  background: #d8ae6a;
  color: #1a130a;
  border: 2px solid #151515;
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cf-texto {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #aaa49a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cf-total {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.05rem;
  font-weight: 600;
  color: #f1d39c;
  white-space: nowrap;
}
.cf-chevron {
  color: #d8ae6a;
  font-size: 0.78rem;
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
