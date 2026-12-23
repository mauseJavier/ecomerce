<script setup>
import config from '@/config';
import { ProductService } from '@/service/ProductService';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import axios from 'axios';
import Swal from 'sweetalert2';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

function formatPrecio(valor) {
  if (typeof valor !== 'number') valor = Number(valor);
  if (isNaN(valor)) return '';
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}

function nombreRubro(cat) {
  if (cat == null) return '';
  if (typeof cat === 'string') return cat;
  return cat.detalle || cat.rubro || cat.name || String(cat);
}

const products = ref([]);
const rubros = ref([]);
const cart = useCartStore();
const empresaStore = useEmpresaStore();
const searchTerm = ref('');
const loading = ref(false);
const currentPage = ref(1);
const lastPage = ref(1);
const route = useRoute();
const router = useRouter();
const categoriaActiva = ref(route.query.cat || null);
const FAVORITOS_KEY = 'productosFavoritos';
const favoritos = ref([]);
const rubrosSlider = ref(null);

// Velocidad de desplazamiento continuo (px por segundo), igual que en el inicio
const AUTOPLAY_SPEED = 78;
const AUTOPLAY_SPEED_HOVER = 30;
const hovered = ref(false);
const duplicar = ref(false);
let rafId = null;
let ultimoFrame = null;
let posicion = 0;
let pausaHasta = 0;
let resizeTimer = null;

// Se duplican los rubros para que el bucle sea continuo, sin saltos
const rubrosLista = computed(() => {
  const base = [null, ...rubros.value];
  return duplicar.value ? [...base, ...base] : base;
});

function gapRubros(el) {
  const estilos = getComputedStyle(el);
  return parseFloat(estilos.columnGap || estilos.gap) || 0;
}

// Ancho de una vuelta completa (un conjunto de rubros)
function anchoConjunto() {
  const el = rubrosSlider.value;
  if (!el) return 0;
  const gap = gapRubros(el);
  return duplicar.value ? (el.scrollWidth + gap) / 2 : el.scrollWidth + gap;
}

function medirRubros() {
  const el = rubrosSlider.value;
  if (!el) return;
  const necesita = anchoConjunto() > el.clientWidth + 8;
  if (necesita === duplicar.value) return;
  duplicar.value = necesita;
  posicion = 0;
  nextTick(() => {
    if (rubrosSlider.value) rubrosSlider.value.scrollLeft = 0;
    iniciarAutoplay();
  });
}

function tick(ts) {
  const el = rubrosSlider.value;
  if (!el) {
    rafId = null;
    return;
  }
  if (ultimoFrame == null) ultimoFrame = ts;
  const dt = Math.min(ts - ultimoFrame, 64);
  ultimoFrame = ts;

  const vuelta = anchoConjunto();
  if (!duplicar.value || !vuelta) {
    rafId = null;
    return;
  }

  if (Date.now() < pausaHasta) {
    posicion = el.scrollLeft;
    if (posicion >= vuelta) {
      posicion -= vuelta;
      el.scrollLeft = posicion;
    }
    rafId = requestAnimationFrame(tick);
    return;
  }

  const velocidad = hovered.value ? AUTOPLAY_SPEED_HOVER : AUTOPLAY_SPEED;
  posicion += (velocidad * dt) / 1000;
  if (posicion >= vuelta) posicion -= vuelta;
  if (posicion < 0) posicion += vuelta;

  el.scrollLeft = posicion;
  rafId = requestAnimationFrame(tick);
}

function detenerAutoplay() {
  if (rafId != null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function iniciarAutoplay() {
  detenerAutoplay();
  const el = rubrosSlider.value;
  if (!el || document.hidden || !duplicar.value) return;
  ultimoFrame = null;
  posicion = el.scrollLeft;
  rafId = requestAnimationFrame(tick);
}

function pausarPorInteraccion() {
  pausaHasta = Date.now() + 4000;
  ultimoFrame = null;
}

function onVisibilityChange() {
  if (document.hidden) detenerAutoplay();
  else iniciarAutoplay();
}

function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(medirRubros, 200);
}

function scrollRubros(dir) {
  const el = rubrosSlider.value;
  if (!el) return;
  const vuelta = anchoConjunto();
  let destino = el.scrollLeft + dir * 240;
  if (duplicar.value && vuelta > 0) destino = ((destino % vuelta) + vuelta) % vuelta;
  posicion = destino;
  pausaHasta = Date.now() + 500;
  ultimoFrame = null;
  el.scrollTo({ left: destino, behavior: 'smooth' });
}

async function cargarRubros() {
  try {
    const url = `${config.rubrosUrl.replace(/\/$/, '')}/${config.empresa_id}`;
    const { data } = await axios.get(url);
    rubros.value = data.data || data || [];
  } catch {
    rubros.value = [];
  }
  await nextTick();
  medirRubros();
  iniciarAutoplay();
}

async function cargarProductos(page = 1) {
  loading.value = true;
  try {
    const response = await ProductService.getProducts(page);
    products.value = response.data || response;
    currentPage.value = response.current_page || page;
    lastPage.value = response.pagination?.last_page || 1;
  } catch {
    products.value = [];
    currentPage.value = 1;
    lastPage.value = 1;
  } finally {
    loading.value = false;
  }
}

async function buscarProductos() {
  loading.value = true;
  try {
    products.value = await ProductService.searchProducts(searchTerm.value, categoriaActiva.value);
    currentPage.value = 1;
    lastPage.value = 1;
  } catch {
    products.value = [];
  } finally {
    loading.value = false;
  }
}

async function filtrarPorCategoria(cat) {
  categoriaActiva.value = cat;
  loading.value = true;
  try {
    products.value = await ProductService.searchProducts(searchTerm.value || '', cat);
    currentPage.value = 1;
    lastPage.value = 1;
  } catch {
    products.value = [];
  } finally {
    loading.value = false;
  }
}

function seleccionarRubro(cat) {
  const nombre = nombreRubro(cat);
  if (categoriaActiva.value === nombre) {
    router.replace({ path: '/productos' });
    return;
  }
  router.replace({ path: '/productos', query: { cat: nombre } });
}

function handleAddToCart(producto) {
  cart.addToCart(producto);
  Swal.fire({
    icon: 'success',
    title: '¡Producto agregado!',
    text: 'El producto fue añadido al carrito.',
    timer: 1200,
    showConfirmButton: false
  });
}

function paginaAnterior() {
  if (currentPage.value > 1) cargarProductos(currentPage.value - 1);
}

function paginaSiguiente() {
  if (currentPage.value < lastPage.value) cargarProductos(currentPage.value + 1);
}

function getProductImage(item) {
  if (item.imagen && typeof item.imagen === 'object') {
    const urls = Object.values(item.imagen);
    if (urls.length) return urls[0];
  }
  return empresaStore.logoSrc || '/favicon.ico';
}

// Si la URL de la foto está caída, mostrar el logo en lugar del ícono roto
function onProductImageError(event) {
  const img = event.target;
  if (img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.src = empresaStore.logoSrc || '/favicon.ico';
}

function mostrarDetalle(item) {
  router.push({ name: 'ArticuloDetalle', params: { id: item.id } });
}

function cargarFavoritos() {
  const saved = localStorage.getItem(FAVORITOS_KEY);
  favoritos.value = saved ? JSON.parse(saved) : [];
}

function guardarFavoritos() {
  localStorage.setItem(FAVORITOS_KEY, JSON.stringify(favoritos.value));
}

function toggleFavorito(producto) {
  let imagen = producto.imagen;
  if (!imagen || (typeof imagen === 'object' && Object.keys(imagen).length === 0)) {
    imagen = empresaStore.logoSrc;
  }
  const idx = favoritos.value.findIndex((f) => f.id === producto.id);
  if (idx !== -1) favoritos.value.splice(idx, 1);
  else favoritos.value.push({ id: producto.id, detalle: producto.detalle, marca: producto.marca, precio1: producto.precio1, imagen });
  guardarFavoritos();
}

function esFavorito(producto) {
  return favoritos.value.some((f) => f.id === producto.id);
}

watch(
  () => route.query.cat,
  (nuevoCat) => {
    if (nuevoCat) filtrarPorCategoria(nuevoCat);
    else {
      categoriaActiva.value = null;
      if (searchTerm.value) buscarProductos();
      else cargarProductos();
    }
  }
);

onMounted(() => {
  cargarRubros();
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);
  cargarFavoritos();
  if (route.query.q) {
    searchTerm.value = String(route.query.q);
    buscarProductos();
  } else if (route.query.cat) {
    filtrarPorCategoria(route.query.cat);
  } else {
    cargarProductos();
  }
});

onUnmounted(() => {
  detenerAutoplay();
  clearTimeout(resizeTimer);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('resize', onResize);
});
</script>

<template>
  <div class="catalogo">
    <router-link to="/" class="volver">
      <i class="pi pi-arrow-left"></i>
      Volver al inicio
    </router-link>

    <form class="search" @submit.prevent="buscarProductos">
      <i class="pi pi-search"></i>
      <input v-model="searchTerm" type="search" placeholder="Buscar producto..." />
    </form>

    <div class="rubros-wrap">
      <button class="rubro-flecha" type="button" @click="scrollRubros(-1)" aria-label="Anterior">
        <i class="pi pi-chevron-left"></i>
      </button>
      <div
        ref="rubrosSlider"
        class="rubros"
        @mouseenter="hovered = true"
        @mouseleave="hovered = false"
        @touchstart.passive="pausarPorInteraccion"
        @touchend.passive="pausarPorInteraccion"
      >
        <template v-for="(cat, i) in rubrosLista" :key="`${nombreRubro(cat) || 'todos'}-${i}`">
          <button
            v-if="cat === null"
            class="rubro"
            :class="{ active: !categoriaActiva }"
            type="button"
            @click="router.replace({ path: '/productos' })"
          >
            Todos
          </button>
          <button
            v-else
            class="rubro"
            :class="{ active: categoriaActiva === nombreRubro(cat) }"
            type="button"
            @click="seleccionarRubro(cat)"
          >
            {{ nombreRubro(cat) }}
          </button>
        </template>
      </div>
      <button class="rubro-flecha" type="button" @click="scrollRubros(1)" aria-label="Siguiente">
        <i class="pi pi-chevron-right"></i>
      </button>
    </div>

    <div v-if="loading" class="estado">Cargando productos...</div>
    <div v-else-if="!products.length" class="estado">No se encontraron productos.</div>

    <div v-else class="lista">
      <article
        v-for="item in products"
        :key="item.id"
        class="card-prod"
        @click="mostrarDetalle(item)"
      >
        <div class="info">
          <h3>{{ item.detalle }}</h3>
          <p>{{ item.comentarioTienda || item.marca || item.rubro }}</p>
          <strong>{{ formatPrecio(item.precio1) }}</strong>
        </div>
        <div class="media">
          <img :src="getProductImage(item)" :alt="item.detalle" @error="onProductImageError" />
          <button class="fav" type="button" @click.stop="toggleFavorito(item)">
            <i :class="esFavorito(item) ? 'pi pi-heart-fill' : 'pi pi-heart'"></i>
          </button>
          <button class="add" type="button" @click.stop="handleAddToCart(item)">+</button>
        </div>
      </article>
    </div>

    <div v-if="lastPage > 1 && !categoriaActiva && !searchTerm" class="pager">
      <button type="button" :disabled="currentPage === 1" @click="paginaAnterior">Anterior</button>
      <span>{{ currentPage }} / {{ lastPage }}</span>
      <button type="button" :disabled="currentPage === lastPage" @click="paginaSiguiente">Siguiente</button>
    </div>
  </div>
</template>

<style scoped>
.catalogo {
  padding-bottom: 32px;
}
.volver {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 12px 16px 0;
  padding: 7px 14px;
  border-radius: 999px;
  background: #1a2a22;
  border: 1px solid #22332a;
  color: #4ade80;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}
.volver i {
  font-size: 11px;
}
.volver:hover {
  border-color: #2f5a43;
  background: #1f3329;
}
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 16px 8px;
  background: #1a2a22;
  border-radius: 999px;
  padding: 10px 14px;
}
.search i { color: #9cb3a6; }
.search input {
  border: 0;
  outline: none;
  background: transparent;
  width: 100%;
  font-size: 15px;
  color: #e8eee9;
}
.rubros-wrap {
  display: flex;
  align-items: stretch;
  position: sticky;
  top: 64px;
  z-index: 15;
  background: #121a16;
  border-bottom: 1px solid #1f3329;
}
.rubro-flecha {
  flex: 0 0 auto;
  width: 36px;
  border: 0;
  background: #121a16;
  color: #7a9488;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 16;
}
.rubro-flecha:hover { color: #4ade80; }
.rubros {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  flex: 1;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.rubros::-webkit-scrollbar { display: none; }
.rubro {
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  padding: 12px 12px 10px;
  font-weight: 700;
  font-size: 13px;
  color: #7a9488;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  border-bottom: 3px solid transparent;
  cursor: pointer;
  white-space: nowrap;
}
.rubro.active {
  color: #4ade80;
  border-bottom-color: #22c55e;
}
.estado {
  text-align: center;
  color: #9cb3a6;
  padding: 40px 16px;
}
.lista {
  display: flex;
  flex-direction: column;
}
.card-prod {
  display: flex;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid #1f3329;
  cursor: pointer;
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.info h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #e8eee9;
}
.info p {
  margin: 0;
  font-size: 13px;
  color: #9cb3a6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.info strong {
  margin-top: auto;
  color: #4ade80;
  font-size: 16px;
}
.media {
  position: relative;
  width: 112px;
  height: 112px;
  flex: 0 0 112px;
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
  background: #1a2a22;
}
.fav {
  position: absolute;
  top: 6px;
  left: 6px;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: #0f1c16;
  color: #4ade80;
  cursor: pointer;
}
.add {
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: #22c55e;
  color: #052e16;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}
.pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 20px;
}
.pager button {
  border: 0;
  background: #1a2a22;
  color: #e8eee9;
  padding: 8px 14px;
  border-radius: 999px;
  cursor: pointer;
}
.pager button:disabled { opacity: 0.4; }
</style>
