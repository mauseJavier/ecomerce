<template>
  <div class="shop">
    <header class="shop-header">
      <div class="shop-header-inner">
        <span class="header-spacer" aria-hidden="true"></span>
        <router-link to="/" class="brand" aria-label="Ir al inicio">
          <img :src="logoSrc" :alt="nombre" class="logo" />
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
          <router-link to="/carrito" class="cart-btn" title="Carrito">
            <i class="pi pi-shopping-cart"></i>
            <span v-if="totalArticulos" class="cart-count">{{ totalArticulos }}</span>
          </router-link>
        </div>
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
const { nombre, logoSrc } = storeToRefs(empresaStore);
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
  background:
    radial-gradient(circle at 50% -12%, rgba(216, 174, 106, 0.12), transparent 30rem),
    #090909;
  color: #f7f2e9;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}
.shop-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(9, 9, 9, 0.9);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(216, 174, 106, 0.2);
}
.shop-header-inner {
  width: min(calc(100% - 32px), 1020px);
  margin: 0 auto;
  height: 104px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
}
.header-spacer {
  min-width: 0;
}
.brand {
  display: flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  color: inherit;
  min-width: 0;
  justify-self: center;
}
.logo {
  display: block;
  height: 82px;
  width: auto;
  max-width: 58vw;
  object-fit: contain;
  filter: drop-shadow(0 12px 26px rgba(0, 0, 0, 0.55));
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-self: end;
}
.social {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(216, 174, 106, 0.2);
  background: #151515;
  color: #f7f2e9;
  text-decoration: none;
  transition: border-color 0.16s ease, color 0.16s ease;
}
.social:hover {
  border-color: #d8ae6a;
  color: #f1d39c;
}
.social.wa:hover {
  color: #25d366;
}
.cart-btn {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.35);
  color: #f1d39c;
  text-decoration: none;
}
.cart-btn:hover {
  border-color: #d8ae6a;
}
.cart-btn i {
  font-size: 1.1rem;
}
.cart-count {
  position: absolute;
  top: -5px;
  right: -5px;
  background: #d8ae6a;
  color: #1a130a;
  border: 2px solid #090909;
  font-size: 11px;
  font-weight: 800;
  min-width: 20px;
  height: 20px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}
.shop-main {
  width: min(calc(100% - 32px), 1020px);
  margin: 0 auto;
  padding-bottom: 96px;
}
@media (max-width: 560px) {
  .social.fb {
    display: none;
  }
  .shop-header-inner {
    height: 84px;
    gap: 8px;
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .header-spacer {
    display: none;
  }
  .header-actions {
    gap: 6px;
  }
  .social {
    width: 36px;
    height: 36px;
    border-radius: 11px;
  }
  .logo {
    height: 60px;
    max-width: 54vw;
  }
}
</style>
