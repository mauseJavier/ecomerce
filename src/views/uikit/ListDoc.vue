<script setup>
import config from '@/config';
import { ProductService } from '@/service/ProductService';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import axios from 'axios';
import Swal from 'sweetalert2';
import { onMounted, onUnmounted, ref, watch } from 'vue';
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

function scrollRubros(dir) {
  const el = rubrosSlider.value;
  if (!el) return;
  el.scrollBy({ left: dir * 240, behavior: 'smooth' });
}

async function cargarRubros() {
  try {
    const url = `${config.rubrosUrl.replace(/\/$/, '')}/${config.empresa_id}`;
    const { data } = await axios.get(url);
    rubros.value = data.data || data || [];
  } catch {
    rubros.value = [];
  }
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

let busquedaSeq = 0;
let busquedaTimer = null;

async function buscarProductos() {
  const seq = ++busquedaSeq;
  loading.value = true;
  try {
    const resultado = await ProductService.searchProducts(searchTerm.value, categoriaActiva.value);
    if (seq !== busquedaSeq) return;
    products.value = resultado;
    currentPage.value = 1;
    lastPage.value = 1;
  } catch {
    if (seq !== busquedaSeq) return;
    products.value = [];
  } finally {
    if (seq === busquedaSeq) loading.value = false;
  }
}

// Filtra mientras se escribe: espera una pausa breve para no consultar en cada tecla
watch(searchTerm, (valor, anterior) => {
  if (valor.trim() === (anterior || '').trim()) return;
  clearTimeout(busquedaTimer);
  busquedaTimer = setTimeout(() => {
    if (!valor.trim() && !categoriaActiva.value) {
      busquedaSeq++;
      cargarProductos();
    } else {
      buscarProductos();
    }
  }, 350);
});

onUnmounted(() => clearTimeout(busquedaTimer));

function buscarAhora() {
  clearTimeout(busquedaTimer);
  buscarProductos();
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

// El listado no trae el stock: se consulta por artículo y se guarda en caché
const stockPorId = ref({});

function sumarStock(stocks) {
  if (!Array.isArray(stocks)) return 0;
  return stocks.reduce((acc, s) => acc + (Number(s.stock) || 0), 0);
}

async function cargarStocks(lista) {
  const pendientes = lista.filter((p) => stockPorId.value[p.id] === undefined);
  const cola = [...pendientes];
  const worker = async () => {
    while (cola.length) {
      const p = cola.shift();
      try {
        const { data } = await axios.get(`${config.apiUrl}/inventarios/${config.empresa_id}/articulo/${p.id}`);
        stockPorId.value[p.id] = sumarStock((data.data || data).stocks);
      } catch {
        stockPorId.value[p.id] = 0;
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

watch(products, (lista) => cargarStocks(lista));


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
</script>

<template>
  <div class="catalogo">
    <router-link to="/" class="volver">
      <i class="pi pi-arrow-left"></i>
      Volver al inicio
    </router-link>

    <header class="head">
      <span class="eyebrow">Catálogo</span>
      <h1>{{ categoriaActiva || 'Todos los productos' }}</h1>
      <p v-if="!loading && products.length">{{ products.length }} productos disponibles</p>
    </header>

    <form class="search" @submit.prevent="buscarAhora">
      <i class="pi pi-search"></i>
      <input v-model="searchTerm" type="search" placeholder="Buscar producto, marca o código..." />
      <button type="submit" aria-label="Buscar"><i class="pi pi-arrow-right"></i></button>
    </form>

    <div class="rubros-wrap">
      <button class="rubro-flecha" type="button" @click="scrollRubros(-1)" aria-label="Anterior">
        <i class="pi pi-chevron-left"></i>
      </button>
      <div ref="rubrosSlider" class="rubros">
        <button
          class="rubro"
          :class="{ active: !categoriaActiva }"
          type="button"
          @click="router.replace({ path: '/productos' })"
        >
          Todos
        </button>
        <button
          v-for="cat in rubros"
          :key="nombreRubro(cat)"
          class="rubro"
          :class="{ active: categoriaActiva === nombreRubro(cat) }"
          type="button"
          @click="seleccionarRubro(cat)"
        >
          {{ nombreRubro(cat) }}
        </button>
      </div>
      <button class="rubro-flecha" type="button" @click="scrollRubros(1)" aria-label="Siguiente">
        <i class="pi pi-chevron-right"></i>
      </button>
    </div>

    <div v-if="loading && !products.length" class="estado">
      <i class="pi pi-spin pi-spinner"></i>
      Cargando productos...
    </div>
    <div v-else-if="!products.length" class="estado">
      <i class="pi pi-search"></i>
      No se encontraron productos.
    </div>

    <div v-else class="grid">
      <article
        v-for="item in products"
        :key="item.id"
        class="card-prod"
        @click="mostrarDetalle(item)"
      >
        <div class="media">
          <img :src="getProductImage(item)" :alt="item.detalle" loading="lazy" @error="onProductImageError" />
          <template v-if="stockPorId[item.id] !== undefined">
            <span v-if="stockPorId[item.id] > 0" class="stock-badge en-stock">En stock</span>
            <a
              v-else
              class="stock-badge consultar"
              :href="empresaStore.whatsappConsultaUrl(item)"
              target="_blank"
              rel="noopener noreferrer"
              @click.stop
            >
              <i class="pi pi-whatsapp"></i> Consultar
            </a>
          </template>
          <button class="fav" type="button" :aria-label="esFavorito(item) ? 'Quitar de favoritos' : 'Agregar a favoritos'" @click.stop="toggleFavorito(item)">
            <i :class="esFavorito(item) ? 'pi pi-heart-fill' : 'pi pi-heart'"></i>
          </button>
          <button class="add" type="button" aria-label="Agregar al carrito" @click.stop="handleAddToCart(item)">
            <i class="pi pi-plus"></i>
          </button>
        </div>
        <div class="info">
          <span class="marca">{{ item.marca || item.rubro || 'Producto' }}</span>
          <h3>{{ item.detalle }}</h3>
          <p v-if="item.comentarioTienda">{{ item.comentarioTienda }}</p>
          <strong>{{ formatPrecio(item.precio1) }}</strong>
        </div>
      </article>
    </div>

    <div v-if="lastPage > 1 && !categoriaActiva && !searchTerm" class="pager">
      <button type="button" :disabled="currentPage === 1" @click="paginaAnterior">
        <i class="pi pi-chevron-left"></i> Anterior
      </button>
      <span>{{ currentPage }} / {{ lastPage }}</span>
      <button type="button" :disabled="currentPage === lastPage" @click="paginaSiguiente">
        Siguiente <i class="pi pi-chevron-right"></i>
      </button>
    </div>
  </div>
</template>

<style scoped>
.catalogo {
  --accent: #d8ae6a;
  --accent2: #f1d39c;
  --text: #f7f2e9;
  --muted: #aaa49a;
  padding-bottom: 40px;
  color: var(--text);
}
.volver {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 18px 0 0;
  padding: 8px 15px;
  border-radius: 999px;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.25);
  color: var(--accent2);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  transition: border-color 0.16s ease;
}
.volver:hover {
  border-color: var(--accent);
}
.volver i {
  font-size: 10px;
}
.head {
  padding: 26px 0 4px;
}
.eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
}
.head h1 {
  margin: 9px 0 6px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(26px, 4vw, 36px);
  font-weight: 500;
  letter-spacing: -0.02em;
  line-height: 1.05;
}
.head p {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
}
.search {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding: 4px 6px 4px 18px;
  background: #1d1d1d;
  border: 1px solid rgba(170, 164, 154, 0.35);
  border-radius: 15px;
}
.search > i {
  color: var(--muted);
  font-size: 15px;
}
.search input {
  flex: 1;
  min-width: 0;
  height: 46px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 15px;
  color: var(--text);
}
.search input::placeholder {
  color: #7d786f;
}
.search button {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border: 0;
  border-radius: 11px;
  background: var(--accent);
  color: #17140e;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.rubros-wrap {
  display: flex;
  align-items: stretch;
  margin-top: 14px;
  border-bottom: 1px solid rgba(216, 174, 106, 0.14);
}
.rubro-flecha {
  flex: 0 0 auto;
  width: 30px;
  border: 0;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.rubro-flecha:hover {
  color: var(--accent2);
}
.rubros {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  flex: 1;
  scrollbar-width: none;
  scroll-behavior: smooth;
}
.rubros::-webkit-scrollbar {
  display: none;
}
.rubro {
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  padding: 11px 12px 10px;
  font-weight: 600;
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--muted);
  text-transform: uppercase;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.16s ease, border-color 0.16s ease;
}
.rubro:hover {
  color: var(--accent2);
}
.rubro.active {
  color: var(--accent2);
  border-bottom-color: var(--accent);
}
.estado {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--muted);
  padding: 56px 16px;
  font-size: 14px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 14px;
  margin-top: 20px;
}
.card-prod {
  display: flex;
  flex-direction: column;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.16);
  border-radius: 16px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease;
}
.card-prod:hover {
  transform: translateY(-3px);
  border-color: rgba(216, 174, 106, 0.5);
}
.media {
  position: relative;
  aspect-ratio: 1 / 1;
  background: radial-gradient(circle at 50% 42%, #23211d, #0e0e0e);
}
.media img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 10px;
}
.stock-badge {
  position: absolute;
  left: 9px;
  bottom: 9px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  text-decoration: none;
  backdrop-filter: blur(4px);
}
.stock-badge.en-stock {
  background: rgba(34, 139, 80, 0.85);
  color: #fff;
}
.stock-badge.consultar {
  background: rgba(9, 9, 9, 0.8);
  border: 1px solid rgba(216, 174, 106, 0.5);
  color: var(--accent2, #f1d39c);
  cursor: pointer;
}
.stock-badge.consultar:hover {
  background: #25d366;
  border-color: #25d366;
  color: #fff;
}
.fav {
  position: absolute;
  top: 9px;
  left: 9px;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(216, 174, 106, 0.3);
  border-radius: 50%;
  background: rgba(9, 9, 9, 0.72);
  backdrop-filter: blur(4px);
  color: var(--accent2);
  cursor: pointer;
  font-size: 12px;
}
.add {
  position: absolute;
  right: 9px;
  bottom: 9px;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(110deg, var(--accent2), var(--accent));
  color: #17140e;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
}
.info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 12px 14px;
}
.marca {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.info h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 35px;
}
.info p {
  margin: 0;
  font-size: 11px;
  color: var(--muted);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.info strong {
  margin-top: auto;
  padding-top: 4px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 19px;
  font-weight: 600;
  color: var(--accent2);
}
.pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 26px 0 0;
}
.pager button {
  border: 1px solid rgba(216, 174, 106, 0.3);
  background: #151515;
  color: var(--text);
  padding: 9px 15px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.pager button:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent2);
}
.pager button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.pager span {
  font-size: 12px;
  color: var(--muted);
}
@media (max-width: 520px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .info h3 {
    font-size: 12px;
  }
  .info strong {
    font-size: 17px;
  }
}
</style>
