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

const stockTotal = computed(() =>
  Array.isArray(articulo.value?.stocks)
    ? articulo.value.stocks.reduce((acc, s) => acc + (Number(s.stock) || 0), 0)
    : 0
);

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
  <div class="detalle">
    <button type="button" class="volver" @click="router.back()">
      <i class="pi pi-arrow-left"></i>
      Volver
    </button>

    <div v-if="loading" class="estado">
      <i class="pi pi-spin pi-spinner"></i>
      Cargando...
    </div>
    <div v-else-if="error" class="estado error">{{ error }}</div>

    <template v-else-if="articulo">
      <article class="card">
        <!-- Galería -->
        <div class="media-col">
          <div class="foto-wrap">
          <button
            type="button"
            class="foto"
            :aria-label="`Ampliar imagen de ${articulo.detalle}`"
            @click="abrirModal(imagenActiva)"
          >
            <img :src="imagenes[imagenActiva]" :alt="articulo.detalle" @error="onImagenError" />
            <span class="zoom-hint"><i class="pi pi-search-plus"></i> Ampliar</span>
            <span v-if="imagenes.length > 1" class="contador"><i class="pi pi-images"></i> {{ imagenActiva + 1 }}/{{ imagenes.length }}</span>
          </button>

          <span v-if="stockTotal > 0" class="stock-badge en-stock">En stock</span>
          <a
            v-else
            class="stock-badge consultar"
            :href="empresaStore.whatsappConsultaUrl(articulo)"
            target="_blank"
            rel="noopener noreferrer"
          >
            <i class="pi pi-whatsapp"></i> Consultar
          </a>
          </div>

          <div v-if="imagenes.length > 1" class="thumbs">
            <button
              v-for="(img, idx) in imagenes"
              :key="idx"
              type="button"
              class="thumb"
              :class="{ active: idx === imagenActiva }"
              :aria-label="`Ver imagen ${idx + 1}`"
              @click="imagenActiva = idx"
            >
              <img :src="img" :alt="`${articulo.detalle} ${idx + 1}`" @error="onImagenError" />
            </button>
          </div>
        </div>

        <!-- Información -->
        <div class="info-col">
          <span class="eyebrow">{{ articulo.rubro || 'Producto' }}</span>
          <h1>{{ articulo.detalle }}</h1>
          <p class="codigo">Código: <b>{{ articulo.codigo }}</b></p>

          <p class="desc">{{ articulo.comentarioTienda || 'Sin descripción' }}</p>

          <div class="tags">
            <span v-if="articulo.rubro"><i class="pi pi-tag"></i> {{ articulo.rubro }}</span>
            <span v-if="articulo.marca"><i class="pi pi-star"></i> {{ articulo.marca }}</span>
          </div>

          <div v-if="stockDisponible.length" class="stock">
            <h3><i class="pi pi-box"></i> Stock disponible</h3>
            <ul>
              <li v-for="s in stockDisponible" :key="s.deposito_id + '-' + (s.talle || '') + '-' + (s.color || '')">
                <span class="deposito">{{ s.deposito_nombre }}</span>
                <span v-if="s.talle" class="meta">Talle: <b>{{ s.talle }}</b></span>
                <span v-if="s.color" class="meta">Color: <b>{{ s.color }}</b></span>
                <span class="meta">Stock: <b>{{ s.stock }}</b></span>
              </li>
            </ul>
          </div>

          <div class="precios">
            <h3>Elegí tu lista de precios</h3>
            <div class="precio-grid">
              <button
                v-for="key in ['precio1', 'precio2', 'precio3']"
                :key="key"
                v-show="Number(articulo[key]) > 0"
                type="button"
                class="precio"
                :class="{ active: precioSeleccionado === key }"
                @click="seleccionarPrecio(key)"
              >
                <span class="precio-label">{{ labels[key] }}</span>
                <strong>{{ formatPrecio(articulo[key]) }}</strong>
                <i v-if="precioSeleccionado === key" class="pi pi-check-circle check"></i>
              </button>
            </div>
          </div>

          <div class="compra">
            <div class="qty">
              <button type="button" :disabled="cantidad <= 1" aria-label="Restar" @click="decrementarCantidad">
                <i class="pi pi-minus"></i>
              </button>
              <input
                type="number"
                v-model.number="cantidad"
                min="1"
                :max="stockDisponible.length ? stockDisponible[0].stock : 99"
                readonly
                aria-label="Cantidad"
              />
              <button
                type="button"
                :disabled="cantidad >= (stockDisponible.length ? stockDisponible[0].stock : 99)"
                aria-label="Sumar"
                @click="incrementarCantidad"
              >
                <i class="pi pi-plus"></i>
              </button>
            </div>
            <button type="button" class="btn-gold" @click="agregarAlCarrito">
              <i class="pi pi-shopping-cart"></i>
              Agregar al carrito
            </button>
          </div>
        </div>
      </article>

      <!-- Comentarios -->
      <section class="comentarios">
        <header>
          <span class="eyebrow">Opiniones</span>
          <h2>Comentarios</h2>
        </header>

        <div class="comentario-form">
          <textarea
            v-model="nuevoComentario"
            rows="3"
            placeholder="Escribí tu comentario..."
          ></textarea>
          <div class="form-actions">
            <button
              type="button"
              class="btn-gold"
              :disabled="enviandoComentario || !nuevoComentario.trim()"
              @click="enviarComentario"
            >
              <i class="pi pi-send"></i>
              Enviar comentario
            </button>
          </div>
        </div>

        <div v-if="comentarios.length" class="lista-comentarios">
          <article v-for="c in comentarios" :key="c.id" class="comentario">
            <p>{{ c.comentario }}</p>
            <span>{{ formatFecha(c.fecha) }}</span>
          </article>
        </div>
        <p v-else class="sin-comentarios">Aún no hay comentarios. ¡Sé el primero en comentar!</p>
      </section>
    </template>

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
.detalle {
  --accent: #d8ae6a;
  --accent2: #f1d39c;
  --text: #f7f2e9;
  --muted: #aaa49a;
  color: var(--text);
  padding: 20px 0 44px;
}
.volver {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 18px;
  padding: 9px 16px;
  border-radius: 999px;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.25);
  color: var(--accent2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.16s ease;
}
.volver:hover {
  border-color: var(--accent);
}
.volver i {
  font-size: 10px;
}
.estado {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 60px 16px;
  color: var(--muted);
  font-size: 14px;
}
.estado.error {
  color: #e9a2a2;
  font-weight: 600;
}
.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 30px;
  padding: 24px;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.16);
  border-radius: 22px;
}
.media-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.foto-wrap {
  position: relative;
}
.stock-badge {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}
.stock-badge.en-stock {
  background: rgba(34, 139, 80, 0.9);
  color: #fff;
}
.stock-badge.consultar {
  background: rgba(9, 9, 9, 0.8);
  border: 1px solid rgba(216, 174, 106, 0.5);
  color: #f1d39c;
}
.stock-badge.consultar:hover {
  background: #25d366;
  border-color: #25d366;
  color: #fff;
}
.foto {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  border: 1px solid rgba(216, 174, 106, 0.18);
  border-radius: 18px;
  background: radial-gradient(circle at 50% 42%, #23211d, #0e0e0e);
  padding: 14px;
  cursor: zoom-in;
  overflow: hidden;
}
.foto img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  transition: transform 0.3s ease;
}
.foto:hover img {
  transform: scale(1.04);
}
.zoom-hint,
.contador {
  position: absolute;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(9, 9, 9, 0.7);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(216, 174, 106, 0.28);
  color: var(--accent2);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.zoom-hint {
  bottom: 12px;
  right: 12px;
}
.contador {
  top: 12px;
  right: 12px;
}
.thumbs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.thumb {
  flex: 0 0 auto;
  width: 62px;
  height: 62px;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid rgba(216, 174, 106, 0.18);
  background: #101010;
  cursor: pointer;
  opacity: 0.7;
  transition: opacity 0.16s ease, border-color 0.16s ease;
}
.thumb.active,
.thumb:hover {
  opacity: 1;
  border-color: var(--accent);
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 7px;
}
.info-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--accent);
}
.info-col h1 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(24px, 3.2vw, 34px);
  font-weight: 500;
  line-height: 1.08;
  letter-spacing: -0.02em;
}
.codigo {
  margin: 0;
  font-size: 11.5px;
  color: var(--muted);
  letter-spacing: 0.03em;
}
.codigo b {
  color: var(--accent2);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.desc {
  margin: 0;
  color: #d8d2c6;
  font-size: 13.5px;
  line-height: 1.6;
  white-space: pre-line;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.tags span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid rgba(216, 174, 106, 0.25);
  background: rgba(216, 174, 106, 0.06);
  color: #e7dcc6;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
}
.tags i {
  color: var(--accent);
  font-size: 10px;
}
.stock {
  padding: 13px 15px;
  border: 1px solid rgba(159, 214, 168, 0.2);
  border-radius: 14px;
  background: rgba(159, 214, 168, 0.04);
}
.stock h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 8px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #9fd6a8;
}
.stock ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.stock li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: #d5d0c5;
}
.deposito {
  font-weight: 700;
  color: #e7dcc6;
}
.meta b {
  color: var(--accent2);
}
.precios h3 {
  margin: 0 0 9px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}
.precio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 9px;
}
.precio {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 13px;
  text-align: left;
  border-radius: 13px;
  border: 1px solid rgba(216, 174, 106, 0.2);
  background: #101010;
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease;
}
.precio:hover {
  border-color: rgba(216, 174, 106, 0.5);
}
.precio.active {
  border-color: var(--accent);
  background: linear-gradient(150deg, rgba(216, 174, 106, 0.16), rgba(216, 174, 106, 0.04));
  box-shadow: inset 0 0 0 1px rgba(216, 174, 106, 0.35);
}
.precio-label {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.precio strong {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 20px;
  font-weight: 600;
  color: var(--accent2);
}
.precio .check {
  position: absolute;
  top: 9px;
  right: 9px;
  font-size: 12px;
  color: var(--accent);
}
.compra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
  padding-top: 14px;
  border-top: 1px solid rgba(216, 174, 106, 0.14);
}
.qty {
  display: flex;
  align-items: center;
  border: 1px solid rgba(216, 174, 106, 0.28);
  border-radius: 999px;
  overflow: hidden;
  background: #0f0f0f;
}
.qty button {
  width: 38px;
  height: 42px;
  border: 0;
  background: transparent;
  color: var(--accent2);
  cursor: pointer;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.qty button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.qty input {
  width: 42px;
  border: 0;
  background: transparent;
  color: var(--text);
  text-align: center;
  font-size: 14px;
  font-weight: 700;
  outline: none;
  -moz-appearance: textfield;
}
.qty input::-webkit-outer-spin-button,
.qty input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
.btn-gold {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 22px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(110deg, var(--accent2), var(--accent));
  color: #17140e;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(216, 174, 106, 0.16);
  transition: filter 0.16s ease, transform 0.16s ease;
}
.btn-gold:hover:not(:disabled) {
  filter: brightness(1.05);
  transform: translateY(-1px);
}
.btn-gold:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

/* ---------- comentarios ---------- */
.comentarios {
  margin-top: 18px;
  padding: 22px 24px;
  background: #151515;
  border: 1px solid rgba(216, 174, 106, 0.14);
  border-radius: 20px;
}
.comentarios header {
  margin-bottom: 14px;
}
.comentarios h2 {
  margin: 7px 0 0;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -0.02em;
}
.comentario-form textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 13px 15px;
  border-radius: 13px;
  border: 1px solid rgba(170, 164, 154, 0.3);
  background: #1d1d1d;
  color: var(--text);
  font: inherit;
  font-size: 13.5px;
  resize: vertical;
  outline: none;
}
.comentario-form textarea:focus {
  border-color: var(--accent);
}
.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}
.lista-comentarios {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 16px;
}
.comentario {
  padding: 13px 15px;
  border-radius: 13px;
  background: #101010;
  border: 1px solid rgba(216, 174, 106, 0.12);
}
.comentario p {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #ddd7cb;
  white-space: pre-line;
}
.comentario span {
  display: block;
  margin-top: 7px;
  font-size: 10.5px;
  color: var(--muted);
}
.sin-comentarios {
  margin: 14px 0 0;
  text-align: center;
  color: var(--muted);
  font-size: 12.5px;
  padding: 12px;
}

/* ---------- visor de imágenes (lightbox) ---------- */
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
  background: rgba(6, 6, 6, 0.96);
  backdrop-filter: blur(6px);
  touch-action: pan-y;
  overflow: hidden;
}
.lb-img {
  max-width: min(1100px, 88vw);
  max-height: 70vh;
  object-fit: contain;
  border-radius: 12px;
  background: #0a0a0a;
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
  background: rgba(21, 21, 21, 0.9);
  border: 1px solid rgba(216, 174, 106, 0.35);
}
.lb-zoom-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #f1d39c;
  font-size: 0.85rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lb-zoom-btn:hover:not(:disabled) {
  background: rgba(216, 174, 106, 0.2);
}
.lb-zoom-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.lb-zoom-valor {
  min-width: 52px;
  border: 0;
  background: transparent;
  color: #ded8cc;
  font-size: 0.72rem;
  font-weight: 800;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.lb-zoom-valor:hover {
  color: #f1d39c;
}
.lb-btn {
  position: fixed;
  z-index: 2;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(216, 174, 106, 0.35);
  background: rgba(21, 21, 21, 0.9);
  color: #f1d39c;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.18s ease, transform 0.18s ease;
}
.lb-btn:hover {
  background: rgba(216, 174, 106, 0.25);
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
  color: #ded8cc;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lb-counter {
  flex: 0 0 auto;
  font-size: 0.72rem;
  font-weight: 800;
  color: #17140e;
  background: #f1d39c;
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
  border-color: #f1d39c;
}
.lb-thumb.active img,
.lb-thumb:hover img {
  opacity: 1;
}

@media (max-width: 820px) {
  .card {
    grid-template-columns: 1fr;
    gap: 20px;
    padding: 16px;
  }
  .foto {
    padding: 10px;
  }
  .comentarios {
    padding: 18px 16px;
  }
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
