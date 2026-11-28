<script setup>
function formatPrecio(valor) {
  if (typeof valor !== 'number') valor = Number(valor)
  if (isNaN(valor)) return ''
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}
import config from '@/config';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import axios from 'axios';
import Swal from 'sweetalert2';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const cart = useCartStore();
const empresaStore = useEmpresaStore();
const articulo = ref(null);
const loading = ref(true);
const error = ref('');
// Rótulos de precio: los del artículo (precio1Nombre/2/3), luego los de la
// empresa y por último el respaldo de configuración.
const labels = computed(() => ({
  precio1: articulo.value?.precio1Nombre || empresaStore.precioLabels.precio1,
  precio2: articulo.value?.precio2Nombre || empresaStore.precioLabels.precio2,
  precio3: articulo.value?.precio3Nombre || empresaStore.precioLabels.precio3
}));
const cantidad = ref(1);
const precioSeleccionado = ref('precio1'); // Por defecto selecciona el primer precio

const comentarios = ref([]);
const nuevoComentario = ref('');
const enviandoComentario = ref(false);

onMounted(async () => {
  loading.value = true;
  error.value = '';
  try {
    const id = route.params.id;
    const url = `${config.apiUrl}/inventarios/${config.empresa_id}/articulo/${id}`;
    const response = await axios.get(url);
    articulo.value = response.data.data || response.data;
    console.log('Artículo cargado:', articulo.value);
    await cargarComentarios();
  } catch (e) {
    error.value = 'No se pudo cargar el artículo';
  } finally {
    loading.value = false;
  }
});

async function cargarComentarios() {
  const id = route.params.id;
  try {
    const url = `${config.apiUrl}/inventarios/${config.empresa_id}/articulo/${id}/comentarios`;
    const response = await axios.get(url);
    comentarios.value = response.data.data || [];
  } catch (e) {
    comentarios.value = [];
  }
}

async function enviarComentario() {
  const texto = nuevoComentario.value.trim();
  if (!texto) return;
  enviandoComentario.value = true;
  try {
    const id = route.params.id;
    const url = `${config.apiUrl}/inventarios/${config.empresa_id}/articulo/${id}/comentarios`;
    const response = await axios.post(url, { comentario: texto });
    const creado = response.data.data;
    comentarios.value.unshift(creado);
    nuevoComentario.value = '';
    Swal.fire({
      title: 'Comentario enviado',
      icon: 'success',
      timer: 1500,
      showConfirmButton: false
    });
  } catch (e) {
    Swal.fire('Error', 'No se pudo enviar el comentario', 'error');
  } finally {
    enviandoComentario.value = false;
  }
}

function formatFecha(fecha) {
  if (!fecha) return '';
  return new Date(fecha).toLocaleString('es-AR');
}

onUnmounted(() => {
  articulo.value = null;
  error.value = '';
  loading.value = false;
  window.removeEventListener('keydown', onKeydown);
  bloquearScroll(false);
});

/* ---------- Galería / visor de imágenes ---------- */
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const PASO_ZOOM = 0.5;

const imagenActiva = ref(0);
const modalAbierto = ref(false);
const modalIndex = ref(0);
const zoom = ref(1);
const pan = ref({ x: 0, y: 0 });
const arrastrando = ref(false);
const imgRef = ref(null);
let touchX = null;
let panInicio = null;
let pinchInicio = null;

const estiloImagen = computed(() => ({
  transform: `translate(${pan.value.x}px, ${pan.value.y}px) scale(${zoom.value})`,
  cursor: zoom.value > 1 ? (arrastrando.value ? 'grabbing' : 'grab') : 'zoom-in'
}));

const imagenes = computed(() => {
  if (articulo.value && articulo.value.imagen && typeof articulo.value.imagen === 'object') {
    const urls = Object.values(articulo.value.imagen).filter((url) => typeof url === 'string' && url.trim());
    if (urls.length > 0) return urls;
  }
  return [empresaStore.logoSrc];
});

function bloquearScroll(bloquear) {
  document.body.style.overflow = bloquear ? 'hidden' : '';
}

watch(modalAbierto, (abierto) => bloquearScroll(abierto));

function abrirModal(index = 0) {
  resetZoom();
  modalIndex.value = index;
  modalAbierto.value = true;
}

function cerrarModal() {
  modalAbierto.value = false;
  resetZoom();
}

function imagenAnterior() {
  const total = imagenes.value.length;
  if (total < 2) return;
  resetZoom();
  modalIndex.value = (modalIndex.value - 1 + total) % total;
}

function imagenSiguiente() {
  const total = imagenes.value.length;
  if (total < 2) return;
  resetZoom();
  modalIndex.value = (modalIndex.value + 1) % total;
}

function irAImagen(index) {
  resetZoom();
  modalIndex.value = index;
  imagenActiva.value = index;
}

/* ---------- Zoom ---------- */
function limitarPan() {
  const el = imgRef.value;
  if (!el) return;
  const maxX = (el.clientWidth * (zoom.value - 1)) / 2;
  const maxY = (el.clientHeight * (zoom.value - 1)) / 2;
  pan.value = {
    x: Math.min(maxX, Math.max(-maxX, pan.value.x)),
    y: Math.min(maxY, Math.max(-maxY, pan.value.y))
  };
}

function aplicarZoom(valor) {
  zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(valor.toFixed(2))));
  if (zoom.value === MIN_ZOOM) pan.value = { x: 0, y: 0 };
  else limitarPan();
}

function acercar() {
  aplicarZoom(zoom.value + PASO_ZOOM);
}

function alejar() {
  aplicarZoom(zoom.value - PASO_ZOOM);
}

function resetZoom() {
  zoom.value = 1;
  pan.value = { x: 0, y: 0 };
  arrastrando.value = false;
  panInicio = null;
  pinchInicio = null;
}

function alternarZoom() {
  aplicarZoom(zoom.value > 1 ? 1 : 2.5);
}

function onWheelZoom(event) {
  if (!modalAbierto.value) return;
  aplicarZoom(zoom.value + (event.deltaY < 0 ? PASO_ZOOM : -PASO_ZOOM));
}

/* ---------- Arrastre (pan) con mouse o dedo ---------- */
function onPanStart(event) {
  if (zoom.value === 1 || event.button > 0) return;
  arrastrando.value = true;
  panInicio = {
    x: event.clientX - pan.value.x,
    y: event.clientY - pan.value.y
  };
  event.currentTarget.setPointerCapture?.(event.pointerId);
}

function onPanMove(event) {
  if (!arrastrando.value || !panInicio) return;
  pan.value = {
    x: event.clientX - panInicio.x,
    y: event.clientY - panInicio.y
  };
  limitarPan();
}

function onPanEnd(event) {
  arrastrando.value = false;
  panInicio = null;
  event.currentTarget.releasePointerCapture?.(event.pointerId);
}

/* ---------- Gestos táctiles: pinch para zoom, swipe solo sin zoom ---------- */
function distanciaTouches(touches) {
  const [a, b] = touches;
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

function onTouchStart(event) {
  if (event.touches.length === 2) {
    pinchInicio = { distancia: distanciaTouches(event.touches), zoom: zoom.value };
    touchX = null;
    return;
  }
  touchX = event.changedTouches[0]?.clientX ?? null;
}

function onTouchMove(event) {
  if (event.touches.length === 2 && pinchInicio) {
    event.preventDefault();
    aplicarZoom(pinchInicio.zoom * (distanciaTouches(event.touches) / pinchInicio.distancia));
  }
}

function onTouchEnd(event) {
  if (event.touches.length < 2) pinchInicio = null;
  if (touchX === null || zoom.value > 1) {
    touchX = null;
    return;
  }
  const delta = (event.changedTouches[0]?.clientX ?? touchX) - touchX;
  if (Math.abs(delta) > 50) {
    if (delta < 0) imagenSiguiente();
    else imagenAnterior();
  }
  touchX = null;
}

function onKeydown(event) {
  if (!modalAbierto.value) return;
  if (event.key === 'Escape') cerrarModal();
  else if (event.key === 'ArrowLeft') imagenAnterior();
  else if (event.key === 'ArrowRight') imagenSiguiente();
  else if (event.key === '+' || event.key === '=') acercar();
  else if (event.key === '-' || event.key === '_') alejar();
  else if (event.key === '0') resetZoom();
}

// Si una foto está caída, mostrar el logo en lugar del ícono roto
function onImagenError(event) {
  const img = event.target;
  if (img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.src = empresaStore.logoSrc;
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});

const stockDisponible = computed(() => {
  if (!articulo.value || !Array.isArray(articulo.value.stocks)) return [];
  // Sumar stock por depósito, talle y color si existen
  const porDepositoTalleColor = {};
  for (const s of articulo.value.stocks) {
    // Clave única por depósito + talle + color (si existen)
    const key = [
      s.deposito_id,
      s.talle !== undefined ? s.talle : '',
      s.color !== undefined ? s.color : ''
    ].join('-');
    if (!porDepositoTalleColor[key]) {
      porDepositoTalleColor[key] = { ...s };
    } else {
      porDepositoTalleColor[key].stock += s.stock;
    }
  }
  // Solo mostrar los que tienen stock > 0
  return Object.values(porDepositoTalleColor).filter(s => s.stock > 0);
});

function agregarAlCarrito() {
  if (!articulo.value) return;
  if (cantidad.value < 1) {
    Swal.fire('Cantidad inválida', 'Debes seleccionar al menos 1 unidad.', 'warning');
    return;
  }
  const item = { 
    ...articulo.value,
    precio: articulo.value[precioSeleccionado.value], // Usar el precio seleccionado
    tipoListaSeleccionada: precioSeleccionado.value // Guardar qué lista fue seleccionada
  };
  cart.addToCart(item, cantidad.value);
  Swal.fire({
    title: 'Agregado',
    text: `El producto fue agregado al carrito con ${labels.value[precioSeleccionado.value]}`,
    icon: 'success',
    timer: 1500,
    showConfirmButton: false
  });
  cantidad.value = 1; // Resetea el input de cantidad
}

function decrementarCantidad() {
  if (cantidad.value > 1) {
    cantidad.value--;
  }
}

function incrementarCantidad() {
  const maxStock = stockDisponible.value.length ? stockDisponible.value[0].stock : 99;
  if (cantidad.value < maxStock) {
    cantidad.value++;
  }
}

function seleccionarPrecio(tipoPrecio) {
  precioSeleccionado.value = tipoPrecio;
}

console.log('stocks', stockDisponible.value);

</script>

<template>
  <div class="py-8 px-4 bg-surface text-surface-content">
    <button @click="router.back()" class="mb-4 flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-full shadow hover:bg-primary/80 transition">
      <i class="pi pi-arrow-left"></i>
      Volver
    </button>
    <div v-if="loading" class="text-center py-8 text-primary">Cargando...</div>
    <div v-else-if="error" class="text-center text-error py-8 font-bold">{{ error }}</div>
    <div v-else-if="articulo" class="rounded-lg shadow-lg p-6 card bg-surface-card">
      <div class="flex flex-col md:flex-row gap-8 mb-8">
        <!-- Galería de imágenes -->
        <div class="flex-1 flex flex-col gap-3 items-center">
          <button
            type="button"
            class="group relative w-full max-w-md rounded-lg overflow-hidden border border-surface-300 bg-surface-200 shadow cursor-zoom-in"
            :aria-label="`Ampliar imagen de ${articulo.detalle}`"
            @click="abrirModal(imagenActiva)"
          >
            <img
              :src="imagenes[imagenActiva]"
              :alt="articulo.detalle"
              class="w-full h-auto transition-transform duration-300 group-hover:scale-105"
              @error="onImagenError"
            />
            <span class="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white transition-opacity group-hover:bg-black/80">
              <i class="pi pi-search-plus"></i> Ampliar
            </span>
            <span
              v-if="imagenes.length > 1"
              class="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white"
            >
              <i class="pi pi-images"></i> {{ imagenActiva + 1 }}/{{ imagenes.length }}
            </span>
          </button>

          <div v-if="imagenes.length > 1" class="flex gap-2 max-w-full overflow-x-auto pb-1">
            <button
              v-for="(img, idx) in imagenes"
              :key="idx"
              type="button"
              class="shrink-0 rounded-md overflow-hidden border-2 transition"
              :class="idx === imagenActiva ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'"
              :aria-label="`Ver imagen ${idx + 1}`"
              @click="imagenActiva = idx"
            >
              <img :src="img" :alt="`${articulo.detalle} ${idx + 1}`" class="h-16 w-16 object-cover" @error="onImagenError" />
            </button>
          </div>
        </div>
        <!-- Detalles del producto -->
        <div class="flex-1 flex flex-col gap-4">
          <h2 class="text-3xl font-extrabold mb-2 text-primary flex items-center gap-2">
            {{ articulo.detalle }}
            <span class="ml-2 text-primary text-xs font-semibold">CODIGO: {{ articulo.codigo }}</span>
          </h2>
          <div class="mb-2 text-primary/80 whitespace-pre-line text-lg">
            <span class="font-semibold">Descripción:</span>
            <span class="ml-1">{{ articulo.comentarioTienda || 'Sin descripción' }}</span>
          </div>
          <div class="flex flex-wrap gap-2 mb-2">
            <span class="inline-flex items-center px-2 py-1 rounded bg-success/10 text-success text-xs font-semibold">
              <i class="pi pi-tag mr-1"></i> {{ articulo.rubro }}
            </span>
            <span class="inline-flex items-center px-2 py-1 rounded bg-warning/10 text-warning text-xs font-semibold">
              <i class="pi pi-truck mr-1"></i> {{ articulo.proveedor }}
            </span>
            <span class="inline-flex items-center px-2 py-1 rounded bg-accent/10 text-accent text-xs font-semibold">
              <i class="pi pi-star mr-1"></i> {{ articulo.marca }}
            </span>
          </div>

          <!-- Mostrar stock disponible por depósito, talle y color si existen -->
          <div v-if="stockDisponible.length" class="mb-2">
            <h3 class="text-base font-bold text-success mb-1 flex items-center gap-1">
              <i class="pi pi-box"></i> Stock disponible:
            </h3>
            <ul class="pl-4 text-success/80 text-sm space-y-1">
              <li v-for="s in stockDisponible" :key="s.deposito_id + '-' + (s.talle || '') + '-' + (s.color || '')">
                <span class="font-semibold">{{ s.deposito_nombre }}:</span>
                <span v-if="s.talle" class="ml-2 text-xs text-primary px-2 py-0.5 rounded">Talle: </span>{{ s.talle }}
                <span v-if="s.color" class="ml-2 text-xs text-primary px-2 py-0.5 rounded">Color: </span>{{ s.color }}
                <span class="ml-2 text-xs text-primary px-2 py-0.5 rounded"> Stock: </span><strong>{{ s.stock }}</strong>
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-center gap-2">
              <span class="font-semibold text-primary">Código:</span>
              <span class="text-primary text-sm font-mono">{{ articulo.codigo }}</span>
            </div>
            <div class="flex items-center gap-3 mt-2">
              <!-- Control de cantidad con botones laterales -->
              <div class="flex items-center border border-primary/30 rounded-lg overflow-hidden bg-surface-0 dark:bg-surface-900">
                <button 
                  @click="decrementarCantidad" 
                  :disabled="cantidad <= 1"
                  class="px-3 py-2 bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  <i class="pi pi-minus text-sm"></i>
                </button>
                <input 
                  type="number" 
                  v-model.number="cantidad" 
                  min="1" 
                  :max="stockDisponible.length ? stockDisponible[0].stock : 99" 
                  class="w-16 px-3 py-2 text-center text-surface-900 dark:text-surface-0 border-none focus:outline-none bg-primary/10" 
                  readonly
                />
                <button 
                  @click="incrementarCantidad" 
                  :disabled="cantidad >= (stockDisponible.length ? stockDisponible[0].stock : 99)"
                  class="px-3 py-2 bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  <i class="pi pi-plus text-sm"></i>
                </button>
              </div>
              <button @click="agregarAlCarrito" class="px-4 py-2 rounded-full shadow-lg bg-primary text-white   hover:bg-success/80 hover:scale-105 transition-transform flex items-center gap-2">
                <i class="pi pi-shopping-cart"></i> Agregar al carrito
              </button>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Separador visual -->
      <hr class="border-t-2 border-primary/20 my-6" />
      
      <!-- Sección de precios al final de la tarjeta -->
      <div class="mt-8">
        <h3 class="text-2xl font-bold text-primary mb-6 text-center">
          <i class="pi pi-dollar mr-2"></i>Precios Disponibles
        </h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-4xl mx-auto">
          <div 
            @click="seleccionarPrecio('precio1')"
            :class="[
              'rounded-xl shadow-lg p-6 border-l-4 flex flex-col items-center transform hover:scale-105 transition-all duration-300 cursor-pointer',
              precioSeleccionado === 'precio1' 
                ? 'bg-gradient-to-br from-success/20 to-success/30 border-success ring-2 ring-success/50' 
                : 'bg-gradient-to-br from-primary/5 to-primary/15 border-primary hover:from-primary/10 hover:to-primary/20'
            ]"
          >
            <span class="text-sm font-semibold mb-2 uppercase tracking-wide" :class="precioSeleccionado === 'precio1' ? 'text-success' : 'text-primary'">{{ labels.precio1 }}</span>
            <span class="text-3xl font-bold" :class="precioSeleccionado === 'precio1' ? 'text-success' : 'text-primary'">{{ formatPrecio(articulo.precio1) }}</span>
          </div>
          <div 
            @click="seleccionarPrecio('precio2')"
            :class="[
              'rounded-xl shadow-lg p-6 border-l-4 flex flex-col items-center transform hover:scale-105 transition-all duration-300 cursor-pointer',
              precioSeleccionado === 'precio2' 
                ? 'bg-gradient-to-br from-success/20 to-success/30 border-success ring-2 ring-success/50' 
                : 'bg-gradient-to-br from-primary/5 to-primary/15 border-primary hover:from-primary/10 hover:to-primary/20'
            ]"
          >
            <span class="text-sm font-semibold mb-2 uppercase tracking-wide" :class="precioSeleccionado === 'precio2' ? 'text-success' : 'text-primary'">{{ labels.precio2 }}</span>
            <span class="text-3xl font-bold" :class="precioSeleccionado === 'precio2' ? 'text-success' : 'text-primary'">{{ formatPrecio(articulo.precio2) }}</span>
          </div>
          <div 
            @click="seleccionarPrecio('precio3')"
            :class="[
              'rounded-xl shadow-lg p-6 border-l-4 flex flex-col items-center transform hover:scale-105 transition-all duration-300 cursor-pointer',
              precioSeleccionado === 'precio3' 
                ? 'bg-gradient-to-br from-success/20 to-success/30 border-success ring-2 ring-success/50' 
                : 'bg-gradient-to-br from-primary/5 to-primary/15 border-primary hover:from-primary/10 hover:to-primary/20'
            ]"
          >
            <span class="text-sm font-semibold mb-2 uppercase tracking-wide" :class="precioSeleccionado === 'precio3' ? 'text-success' : 'text-primary'">{{ labels.precio3 }}</span>
            <span class="text-3xl font-bold" :class="precioSeleccionado === 'precio3' ? 'text-success' : 'text-primary'">{{ formatPrecio(articulo.precio3) }}</span>
          </div>
        </div>
      </div>

      <!-- Separador visual -->
      <hr class="border-t-2 border-primary/20 my-6" />

      <!-- Sección de comentarios -->
      <div class="mt-8 max-w-2xl mx-auto">
        <h3 class="text-2xl font-bold text-primary mb-6 flex items-center gap-2">
          <i class="pi pi-comments"></i> Comentarios
        </h3>

        <div class="flex flex-col gap-2 mb-6">
          <textarea
            v-model="nuevoComentario"
            rows="3"
            placeholder="Escribe tu comentario..."
            class="w-full px-4 py-3 rounded-lg border border-surface-300 bg-surface-0 dark:bg-surface-900 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          ></textarea>
          <div class="flex justify-end">
            <button
              @click="enviarComentario"
              :disabled="enviandoComentario || !nuevoComentario.trim()"
              class="px-4 py-2 rounded-full bg-primary text-white font-semibold hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <i class="pi pi-send"></i> Enviar comentario
            </button>
          </div>
        </div>

        <div v-if="comentarios.length" class="flex flex-col gap-4">
          <div v-for="c in comentarios" :key="c.id" class="rounded-lg shadow p-4 bg-surface-card border border-surface-300/50">
            <p class="text-surface-content whitespace-pre-line">{{ c.comentario }}</p>
            <span class="text-xs text-muted-color mt-2 block">{{ formatFecha(c.fecha) }}</span>
          </div>
        </div>
        <p v-else class="text-center text-muted-color py-4">Aún no hay comentarios. ¡Sé el primero en comentar!</p>
      </div>
    </div>

    <!-- Visor de imágenes ampliadas -->
    <Teleport to="body">
      <div
        v-if="modalAbierto"
        class="lightbox"
        role="dialog"
        aria-modal="true"
        :aria-label="`Imagen ampliada de ${articulo.detalle}`"
        @click.self="cerrarModal"
        @wheel.prevent="onWheelZoom"
        @touchstart="onTouchStart"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
        @touchcancel="onTouchEnd"
      >
        <button type="button" class="lb-btn lb-close" aria-label="Cerrar" @click="cerrarModal">
          <i class="pi pi-times"></i>
        </button>

        <div class="lb-zoom">
          <button type="button" class="lb-zoom-btn" aria-label="Alejar" :disabled="zoom <= MIN_ZOOM" @click="alejar">
            <i class="pi pi-minus"></i>
          </button>
          <button type="button" class="lb-zoom-valor" aria-label="Restablecer zoom" title="Restablecer zoom" @click="resetZoom">
            {{ Math.round(zoom * 100) }}%
          </button>
          <button type="button" class="lb-zoom-btn" aria-label="Acercar" :disabled="zoom >= MAX_ZOOM" @click="acercar">
            <i class="pi pi-plus"></i>
          </button>
        </div>

        <button
          v-if="imagenes.length > 1"
          type="button"
          class="lb-btn lb-prev"
          aria-label="Imagen anterior"
          @click="imagenAnterior"
        >
          <i class="pi pi-chevron-left"></i>
        </button>

        <img
          ref="imgRef"
          class="lb-img"
          :class="{ 'is-dragging': arrastrando }"
          :style="estiloImagen"
          :src="imagenes[modalIndex]"
          :alt="articulo.detalle"
          draggable="false"
          @error="onImagenError"
          @dblclick="alternarZoom"
          @pointerdown="onPanStart"
          @pointermove="onPanMove"
          @pointerup="onPanEnd"
          @pointercancel="onPanEnd"
        />

        <button
          v-if="imagenes.length > 1"
          type="button"
          class="lb-btn lb-next"
          aria-label="Imagen siguiente"
          @click="imagenSiguiente"
        >
          <i class="pi pi-chevron-right"></i>
        </button>

        <div class="lb-bottom">
          <div class="lb-meta">
            <span class="lb-caption">{{ articulo.detalle }}</span>
            <span v-if="imagenes.length > 1" class="lb-counter">{{ modalIndex + 1 }} / {{ imagenes.length }}</span>
          </div>
          <div v-if="imagenes.length > 1" class="lb-thumbs">
            <button
              v-for="(img, idx) in imagenes"
              :key="idx"
              type="button"
              class="lb-thumb"
              :class="{ active: idx === modalIndex }"
              :aria-label="`Ver imagen ${idx + 1}`"
              @click="irAImagen(idx)"
            >
              <img :src="img" :alt="`${articulo.detalle} ${idx + 1}`" @error="onImagenError" />
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* Si usas DaisyUI/Tailwind, las clases ya aplican los colores dinámicos. Si tienes variables CSS personalizadas, puedes mapearlas aquí. */

/* ---------- Visor de imágenes (lightbox) ---------- */
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 56px 16px 20px;
  background: rgba(4, 10, 7, 0.95);
  backdrop-filter: blur(6px);
  touch-action: pan-y;
  overflow: hidden;
}
.lb-img {
  max-width: min(1100px, 88vw);
  max-height: 70vh;
  object-fit: contain;
  border-radius: 12px;
  background: #101a15;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
  transform-origin: center center;
  transition: transform 0.18s ease;
  user-select: none;
  -webkit-user-drag: none;
  touch-action: none;
  will-change: transform;
}
.lb-img.is-dragging {
  transition: none;
}
.lb-zoom {
  position: fixed;
  z-index: 2;
  top: 14px;
  left: 14px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(15, 28, 22, 0.88);
  border: 1px solid rgba(74, 222, 128, 0.35);
}
.lb-zoom-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #4ade80;
  font-size: 0.85rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lb-zoom-btn:hover:not(:disabled) {
  background: rgba(34, 197, 94, 0.2);
}
.lb-zoom-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.lb-zoom-valor {
  min-width: 52px;
  border: 0;
  background: transparent;
  color: #cbd8d0;
  font-size: 0.72rem;
  font-weight: 800;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.lb-zoom-valor:hover {
  color: #4ade80;
}
.lb-btn {
  position: fixed;
  z-index: 2;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(74, 222, 128, 0.35);
  background: rgba(15, 28, 22, 0.88);
  color: #4ade80;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.18s ease, transform 0.18s ease;
}
.lb-btn:hover {
  background: rgba(34, 197, 94, 0.25);
  transform: scale(1.06);
}
.lb-close {
  top: 14px;
  right: 14px;
}
.lb-prev {
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
}
.lb-next {
  top: 50%;
  right: 12px;
  transform: translateY(-50%);
}
.lb-prev:hover,
.lb-next:hover {
  transform: translateY(-50%) scale(1.06);
}
.lb-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 92vw;
}
.lb-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
}
.lb-caption {
  font-size: 0.8rem;
  color: #cbd8d0;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lb-counter {
  flex: 0 0 auto;
  font-size: 0.72rem;
  font-weight: 800;
  color: #052e16;
  background: #4ade80;
  padding: 2px 10px;
  border-radius: 999px;
}
.lb-thumbs {
  display: flex;
  gap: 8px;
  max-width: 92vw;
  overflow-x: auto;
  padding: 2px;
}
.lb-thumb {
  flex: 0 0 auto;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: none;
  cursor: pointer;
}
.lb-thumb img {
  display: block;
  width: 58px;
  height: 58px;
  object-fit: cover;
  opacity: 0.6;
  transition: opacity 0.18s ease;
}
.lb-thumb.active {
  border-color: #4ade80;
}
.lb-thumb.active img,
.lb-thumb:hover img {
  opacity: 1;
}
@media (max-height: 620px) {
  .lb-thumbs {
    display: none;
  }
  .lb-img {
    max-height: 62vh;
  }
}
</style>
