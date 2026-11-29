<template>
  <div class="shop">
    <header class="shop-header">
      <router-link to="/" class="brand">
        <img :src="logoSrc" :alt="nombre" class="logo" />
        <div class="brand-text">
          <strong>{{ nombre }}</strong>
          <span v-if="empresa?.domicilio">{{ empresa.domicilio }}</span>
        </div>
      </router-link>
      <div class="header-actions">
        <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="social wa" title="WhatsApp">
          <i class="pi pi-whatsapp"></i>
        </a>
        <a v-if="instagramHref" :href="instagramHref" target="_blank" rel="noopener noreferrer" class="social ig" title="Instagram">
          <i class="pi pi-instagram"></i>
        </a>
        <a v-if="facebookHref" :href="facebookHref" target="_blank" rel="noopener noreferrer" class="social fb" title="Facebook">
          <i class="pi pi-facebook"></i>
        </a>
        <router-link to="/carrito" class="cart-btn">
          <i class="pi pi-shopping-cart"></i>
          <span v-if="totalArticulos" class="cart-count">{{ totalArticulos }}</span>
        </router-link>
      </div>
    </header>
    <main class="shop-main">
      <router-view />
    </main>
    <CartFloat />
  </div>
</template>

<script setup>
import CartFloat from '@/components/CartFloat.vue';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import { storeToRefs } from 'pinia';
import { computed, onMounted } from 'vue';

const empresaStore = useEmpresaStore();
const { empresa, nombre, logoSrc } = storeToRefs(empresaStore);
const instagramHref = computed(() => empresaStore.instagram);
const facebookHref = computed(() => empresaStore.facebook);
const whatsappHref = computed(() => empresaStore.whatsappUrl);
const cart = useCartStore();
const { items } = storeToRefs(cart);
const totalArticulos = computed(() => items.value.reduce((sum, i) => sum + i.cantidad, 0));

onMounted(() => {
  empresaStore.fetchEmpresa();
});
</script>

<style scoped>
.shop {
  min-height: 100vh;
  background: #121a16;
  color: #e8eee9;
}
.shop-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: #0f1c16;
  box-shadow: 0 1px 8px rgba(0, 0, 0, 0.35);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: inherit;
  min-width: 0;
  flex: 1;
}
.logo {
  width: 44px;
  height: 44px;
  object-fit: contain;
  border-radius: 10px;
  background: #1a2a22;
}
.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand-text strong {
  color: #4ade80;
  font-size: 1rem;
  line-height: 1.2;
}
.brand-text span {
  font-size: 12px;
  color: #9cb3a6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.social {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  text-decoration: none;
}
.wa { background: #25d366; }
.ig { background: #e1306c; }
.fb { background: #1877f2; }
.cart-btn {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a2a22;
  color: #22c55e;
  text-decoration: none;
}
.cart-btn i {
  color: #22c55e;
  font-size: 1.15rem;
}
.cart-count {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #22c55e;
  color: #052e16;
  font-size: 11px;
  min-width: 18px;
  height: 18px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
}
.shop-main {
  max-width: 720px;
  margin: 0 auto;
  /* Deja lugar para la burbuja flotante del carrito */
  padding-bottom: 84px;
}
</style>
