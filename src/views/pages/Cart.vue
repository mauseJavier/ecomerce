<template>
  <div class="cart">
    <header class="cart-head">
      <router-link to="/productos" class="back" title="Seguir comprando">
        <i class="pi pi-arrow-left"></i>
      </router-link>
      <div class="head-copy">
        <span class="eyebrow">Resumen</span>
        <h1>Tu carrito</h1>
      </div>
      <button v-if="cart.items.length > 0" class="clear" type="button" @click="cart.clearCart()" title="Vaciar carrito">
        <i class="pi pi-trash"></i>
        <span>Vaciar</span>
      </button>
    </header>

    <div v-if="cart.items.length === 0" class="empty">
      <i class="pi pi-shopping-cart"></i>
      <p>Tu carrito está vacío.</p>
      <router-link to="/productos" class="btn-gold">Ver productos</router-link>
    </div>

    <template v-else>
      <div class="items">
        <article v-for="item in cart.items" :key="item.producto.id" class="item">
          <img :src="getProductImage(item.producto)" :alt="item.producto.detalle" />
          <div class="info">
            <span v-if="item.producto.marca" class="marca">{{ item.producto.marca }}</span>
            <h2>{{ item.producto.detalle }}</h2>
            <strong>{{ formatPrecio(item.producto.precio || item.producto.precio1) }}</strong>
            <div class="controls">
              <div class="qty">
                <button type="button" :disabled="item.cantidad <= 1" aria-label="Restar" @click="decrementarCantidad(item)">
                  <i class="pi pi-minus"></i>
                </button>
                <span>{{ item.cantidad }}</span>
                <button type="button" aria-label="Sumar" @click="incrementarCantidad(item)">
                  <i class="pi pi-plus"></i>
                </button>
              </div>
              <button type="button" class="remove" title="Eliminar producto" @click="removeFromCart(item.producto.id)">
                <i class="pi pi-trash"></i>
              </button>
            </div>
          </div>
        </article>
      </div>

      <div class="summary">
        <div class="row">
          <span>Total</span>
          <strong>{{ formatPrecio(cart.total) }}</strong>
        </div>
        <router-link to="/checkout" class="btn-gold confirm">
          Finalizar compra
          <i class="pi pi-arrow-right"></i>
        </router-link>
        <router-link to="/productos" class="link-btn">Seguir comprando</router-link>
      </div>
    </template>
  </div>
</template>

<script setup>
import { useCartStore } from '@/store/cart'
import { useEmpresaStore } from '@/store/empresa'
import { storeToRefs } from 'pinia'

const cart = useCartStore()
const empresaStore = useEmpresaStore()
const { items } = storeToRefs(cart)

function updateQuantity(id, cantidad) {
  cart.updateQuantity(id, cantidad)
}
function removeFromCart(id) {
  cart.removeFromCart(id)
}
function decrementarCantidad(item) {
  if (item.cantidad > 1) {
    const nuevaCantidad = item.cantidad - 1
    updateQuantity(item.producto.id, nuevaCantidad)
  }
}
function incrementarCantidad(item) {
  const nuevaCantidad = item.cantidad + 1
  updateQuantity(item.producto.id, nuevaCantidad)
}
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
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}
</script>

<style scoped>
.cart {
  --accent: #d8ae6a;
  --accent2: #f1d39c;
  --text: #f7f2e9;
  --muted: #aaa49a;
  color: var(--text);
  padding: 20px 0 40px;
}
.cart-head {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-bottom: 20px;
}
.back {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.25);
  color: var(--accent2);
  text-decoration: none;
}
.head-copy {
  flex: 1;
  min-width: 0;
}
.eyebrow {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
}
.head-copy h1 {
  margin: 4px 0 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 28px;
  font-weight: 500;
  letter-spacing: -0.02em;
}
.clear {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid rgba(216, 174, 106, 0.22);
  background: transparent;
  color: var(--muted);
  border-radius: 999px;
  padding: 8px 13px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.clear:hover {
  color: #e9a2a2;
  border-color: rgba(248, 113, 113, 0.4);
}
.empty {
  text-align: center;
  padding: 60px 16px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.empty i {
  font-size: 40px;
  color: var(--accent);
}
.empty p {
  margin: 0;
}
.btn-gold {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 13px 24px;
  border-radius: 999px;
  background: linear-gradient(110deg, var(--accent2), var(--accent));
  color: #17140e;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  border: 0;
  cursor: pointer;
}
.items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.item {
  display: flex;
  gap: 13px;
  padding: 12px;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.16);
  border-radius: 16px;
}
.item img {
  width: 82px;
  height: 82px;
  flex: 0 0 82px;
  object-fit: contain;
  border-radius: 12px;
  background: radial-gradient(circle at 50% 42%, #23211d, #0e0e0e);
  padding: 5px;
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.marca {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--accent);
}
.info h2 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.info strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 17px;
  font-weight: 600;
  color: var(--accent2);
}
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 4px;
}
.qty {
  display: flex;
  align-items: center;
  border: 1px solid rgba(216, 174, 106, 0.25);
  border-radius: 999px;
  overflow: hidden;
  background: #0f0f0f;
}
.qty button {
  width: 30px;
  height: 30px;
  border: 0;
  background: transparent;
  color: var(--accent2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
}
.qty button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.qty span {
  min-width: 26px;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
}
.remove {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #8a857c;
  cursor: pointer;
}
.remove:hover {
  color: #e07b7b;
  background: rgba(248, 113, 113, 0.08);
}
.summary {
  position: sticky;
  bottom: 0;
  margin-top: 18px;
  padding: 16px 0 8px;
  background: linear-gradient(180deg, transparent, #090909 32%);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.row span {
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.row strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 25px;
  font-weight: 600;
  color: var(--accent2);
}
.confirm {
  width: 100%;
  font-size: 15px;
  padding: 15px;
  box-shadow: 0 12px 28px rgba(216, 174, 106, 0.16);
}
.link-btn {
  text-align: center;
  color: var(--accent2);
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  padding: 4px;
}
@media (min-width: 720px) {
  .cart {
    max-width: 640px;
    margin: 0 auto;
  }
}
</style>
