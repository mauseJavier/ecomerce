<script setup>
function formatPrecio(valor) {
  if (typeof valor !== 'number') valor = Number(valor)
  if (isNaN(valor)) return ''
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}
import config from '@/config';
import { useCartStore } from '@/store/cart';
import axios from 'axios';
import Swal from 'sweetalert2';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const cart = useCartStore();
const articulo = ref(null);
const loading = ref(true);
const error = ref('');
const labels = config.precioLabels;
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
});

const imagenes = computed(() => {
  if (articulo.value && articulo.value.imagen && typeof articulo.value.imagen === 'object') {
    const urls = Object.values(articulo.value.imagen);
    if (urls.length > 0) return urls;
  }
  return [config.logo];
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
    text: `El producto fue agregado al carrito con ${labels[precioSeleccionado.value]}`,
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
          <img v-for="(img, idx) in imagenes" :key="idx" :src="img" :alt="articulo.detalle" class="rounded-lg w-full max-w-md shadow transition-transform hover:scale-105 border border-surface-300 bg-surface-200" />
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
  </div>
</template>

<style scoped>
/* Si usas DaisyUI/Tailwind, las clases ya aplican los colores dinámicos. Si tienes variables CSS personalizadas, puedes mapearlas aquí. */
</style>
