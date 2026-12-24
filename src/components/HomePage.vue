<script setup>
import config from '@/config';
import CartFloat from '@/components/CartFloat.vue';
import { RubrosService } from '@/service/RubrosService';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import { storeToRefs } from 'pinia';
import Swal from 'sweetalert2';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();
const cart = useCartStore();
const empresaStore = useEmpresaStore();
const { empresa, nombre, logoSrc } = storeToRefs(empresaStore);
const { items } = storeToRefs(cart);

// Velocidad de desplazamiento continuo (px por segundo)
const AUTOPLAY_SPEED = 78;
const AUTOPLAY_SPEED_HOVER = 30;

const loading = ref(true);
const error = ref('');
const rubros = ref([]);
const destacados = ref([]);
const totalProductos = ref(0);
const searchTerm = ref('');
const stripRef = ref(null);
const hovered = ref(false);
const duplicar = ref(false);
let rafId = null;
let ultimoFrame = null;
let posicion = 0;
let pausaHasta = 0;

// Se duplican las tarjetas para que el bucle sea continuo, sin saltos
const stripItems = computed(() => (duplicar.value ? [...destacados.value, ...destacados.value] : destacados.value));

const totalArticulos = computed(() => items.value.reduce((sum, i) => sum + (i.cantidad || 1), 0));
const whatsappHref = computed(() => empresaStore.whatsappUrl);
const tieneDelivery = computed(() => empresaStore.tieneDelivery);
// El banner promocional solo se muestra en la empresa LLFactura
const mostrarPromo = computed(() => Number(config.empresa_id) === 66);

const subtitulo = computed(() => {
    const slogan = config.slogan || empresa.value?.paginaEmpresa || '';
    if (slogan) return slogan;
    if (totalProductos.value) return `${totalProductos.value} productos disponibles en ${rubros.value.length} rubros.`;
    return 'Explorá nuestros rubros y comprá en minutos.';
});

const mapsSearchUrl = computed(() => {
    if (!empresa.value?.domicilio) return '';
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(empresa.value.domicilio)}`;
});

const horarioTexto = computed(() => {
    if (config.horario.texto) return config.horario.texto;
    if (config.horario.abierto24hs) return 'Abierto las 24 hs';
    return `${config.horario.apertura} a ${config.horario.cierre}`;
});

function parseHora(str) {
    const [h, m] = String(str || '0:0')
        .split(':')
        .map(Number);
    return (h || 0) * 60 + (m || 0);
}

const abierto = computed(() => {
    if (config.horario.abierto24hs) return true;
    const ahora = new Date();
    const mins = ahora.getHours() * 60 + ahora.getMinutes();
    const desde = parseHora(config.horario.apertura);
    const hasta = parseHora(config.horario.cierre);
    if (hasta <= desde) return mins >= desde || mins < hasta;
    return mins >= desde && mins < hasta;
});

function formatPrecio(valor) {
    const numero = Number(valor);
    if (isNaN(numero)) return '';
    return numero.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}

function rubroLink(nombreRubro) {
    return { path: '/productos', query: { cat: nombreRubro } };
}

function onImageError(event) {
    event.target.style.display = 'none';
}

function buscar() {
    const q = searchTerm.value.trim();
    router.push({ path: '/productos', query: q ? { q } : {} });
}

function verDetalle(producto) {
    router.push({ name: 'ArticuloDetalle', params: { id: producto.id } });
}

function agregar(producto, event) {
    event?.stopPropagation();
    cart.addToCart(producto);
    Swal.fire({
        icon: 'success',
        title: '¡Producto agregado!',
        text: 'El producto fue añadido al carrito.',
        timer: 1200,
        showConfirmButton: false
    });
}

async function cargar() {
    loading.value = true;
    error.value = '';
    try {
        const data = await RubrosService.getHome(10);
        rubros.value = data.rubros;
        destacados.value = data.destacados;
        totalProductos.value = data.totalProductos;
        if (!data.rubros.length && !data.destacados.length) {
            error.value = 'Todavía no hay productos publicados.';
        }
    } catch {
        error.value = 'No pudimos cargar el catálogo. Probá de nuevo en unos minutos.';
    } finally {
        loading.value = false;
    }
    await nextTick();
    medirCarrusel();
    iniciarAutoplay();
    medirRubros();
    iniciarRubros();
}

/* ---------- carrusel de destacados ---------- */
function pasoDelCarrusel() {
    const el = stripRef.value;
    if (!el) return 240;
    const tarjeta = el.querySelector('.prod');
    const estilos = getComputedStyle(el);
    const gap = parseFloat(estilos.columnGap || estilos.gap) || 12;
    return (tarjeta ? tarjeta.getBoundingClientRect().width : 220) + gap;
}

// Ancho de una vuelta completa del carrusel (todas las tarjetas)
function anchoConjunto() {
    return pasoDelCarrusel() * destacados.value.length;
}

// Si el contenido no supera el ancho visible, se duplica para poder girar en bucle
function medirCarrusel() {
    const el = stripRef.value;
    if (!el || !destacados.value.length) return;
    const necesita = anchoConjunto() > el.clientWidth + 8;
    if (necesita === duplicar.value) return;
    duplicar.value = necesita;
    posicion = 0;
    nextTick(() => {
        if (stripRef.value) stripRef.value.scrollLeft = 0;
        iniciarAutoplay();
    });
}

function tick(ts) {
    const el = stripRef.value;
    if (!el) {
        rafId = null;
        return;
    }
    if (ultimoFrame == null) ultimoFrame = ts;
    // Se limita el salto para que un frame perdido no acelere el desplazamiento
    const dt = Math.min(ts - ultimoFrame, 64);
    ultimoFrame = ts;

    if (Date.now() < pausaHasta) {
        // Durante una pausa (arrastre o flechas) se sigue la posición real
        posicion = el.scrollLeft;
        rafId = requestAnimationFrame(tick);
        return;
    }

    const vuelta = anchoConjunto();
    if (!vuelta) {
        rafId = null;
        return;
    }

    const velocidad = hovered.value ? AUTOPLAY_SPEED_HOVER : AUTOPLAY_SPEED;
    posicion += (velocidad * dt) / 1000;

    // Al completar una vuelta se reinicia sin salto visible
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
    const el = stripRef.value;
    if (!el || document.hidden) return;
    if (el.scrollWidth <= el.clientWidth + 1) return;
    ultimoFrame = null;
    posicion = el.scrollLeft;
    rafId = requestAnimationFrame(tick);
}

function pausarPorInteraccion() {
    pausaHasta = Date.now() + 4000;
    ultimoFrame = null;
}

// Al volver a la pestaña, el carrusel retoma solo
function onVisibilityChange() {
    if (document.hidden) {
        detenerAutoplay();
        detenerRubros();
    } else {
        iniciarAutoplay();
        iniciarRubros();
    }
}

function scrollDestacados(dir) {
    const el = stripRef.value;
    if (!el) return;
    const vuelta = anchoConjunto();
    let destino = el.scrollLeft + dir * pasoDelCarrusel();
    if (vuelta > 0) destino = ((destino % vuelta) + vuelta) % vuelta;
    posicion = destino;
    pausaHasta = Date.now() + 500;
    ultimoFrame = null;
    el.scrollTo({ left: destino, behavior: 'smooth' });
}

let resizeTimer = null;
function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        medirCarrusel();
        medirRubros();
    }, 200);
}

/* ---------- carrusel de rubros (más de 10) ---------- */
const MAX_RUBROS_FIJOS = 10;
const rubrosRef = ref(null);
const rubrosHover = ref(false);
const rubrosDuplicados = ref(false);
let rubrosRaf = null;
let rubrosFrame = null;
let rubrosPos = 0;
let rubrosPausa = 0;

const esCarruselRubros = computed(() => rubros.value.length > MAX_RUBROS_FIJOS);
const rubrosItems = computed(() => (rubrosDuplicados.value ? [...rubros.value, ...rubros.value] : rubros.value));

function anchoRubros() {
    const el = rubrosRef.value;
    if (!el) return 0;
    const gap = parseFloat(getComputedStyle(el).columnGap || getComputedStyle(el).gap) || 0;
    return rubrosDuplicados.value ? (el.scrollWidth + gap) / 2 : el.scrollWidth + gap;
}

function medirRubros() {
    const el = rubrosRef.value;
    if (!el || !esCarruselRubros.value) return;
    const necesita = anchoRubros() > el.clientWidth + 8;
    if (necesita === rubrosDuplicados.value) return;
    rubrosDuplicados.value = necesita;
    rubrosPos = 0;
    nextTick(() => {
        if (rubrosRef.value) rubrosRef.value.scrollLeft = 0;
        iniciarRubros();
    });
}

function tickRubros(ts) {
    const el = rubrosRef.value;
    const vuelta = anchoRubros();
    if (!el || !vuelta || !rubrosDuplicados.value) {
        rubrosRaf = null;
        return;
    }
    if (rubrosFrame == null) rubrosFrame = ts;
    const dt = Math.min(ts - rubrosFrame, 64);
    rubrosFrame = ts;

    if (Date.now() < rubrosPausa) {
        rubrosPos = el.scrollLeft;
        if (rubrosPos >= vuelta) {
            rubrosPos -= vuelta;
            el.scrollLeft = rubrosPos;
        }
        rubrosRaf = requestAnimationFrame(tickRubros);
        return;
    }

    rubrosPos += ((rubrosHover.value ? AUTOPLAY_SPEED_HOVER : AUTOPLAY_SPEED) * dt) / 1000;
    if (rubrosPos >= vuelta) rubrosPos -= vuelta;
    el.scrollLeft = rubrosPos;
    rubrosRaf = requestAnimationFrame(tickRubros);
}

function detenerRubros() {
    if (rubrosRaf != null) {
        cancelAnimationFrame(rubrosRaf);
        rubrosRaf = null;
    }
}

function iniciarRubros() {
    detenerRubros();
    const el = rubrosRef.value;
    if (!el || document.hidden || !rubrosDuplicados.value) return;
    rubrosFrame = null;
    rubrosPos = el.scrollLeft;
    rubrosRaf = requestAnimationFrame(tickRubros);
}

function pausarRubros() {
    rubrosPausa = Date.now() + 4000;
    rubrosFrame = null;
}

onMounted(() => {
    empresaStore.fetchEmpresa();
    cargar();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize);
});

onUnmounted(() => {
    detenerAutoplay();
    detenerRubros();
    clearTimeout(resizeTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('resize', onResize);
});
</script>

<template>
    <div class="home">
        <header class="topbar">
            <router-link to="/" class="brand">
                <img :src="logoSrc" :alt="nombre" class="logo" />
                <span class="brand-text">
                    <strong>{{ nombre }}</strong>
                    <em :class="['estado', abierto ? 'open' : 'closed']">
                        <i class="pi pi-circle-fill"></i>
                        {{ abierto ? 'Abierto ahora' : 'Cerrado' }}
                    </em>
                </span>
            </router-link>
            <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="icon-btn wa" title="WhatsApp">
                <i class="pi pi-whatsapp"></i>
            </a>
            <router-link to="/carrito" class="icon-btn" title="Carrito">
                <i class="pi pi-shopping-cart"></i>
                <span v-if="totalArticulos" class="badge">{{ totalArticulos }}</span>
            </router-link>
        </header>

        <main class="wrap">
            <section class="hero">
                <img class="hero-logo" :src="logoSrc" :alt="nombre" />
                <div class="hero-text">
                    <h1>{{ nombre }}</h1>
                    <p>{{ subtitulo }}</p>
                    <div class="hero-chips">
                        <span v-if="tieneDelivery" class="chip"><i class="pi pi-truck"></i> Delivery</span>
                        <span v-if="empresa?.domicilio" class="chip"><i class="pi pi-map-marker"></i> {{ empresa.domicilio }}</span>
                    </div>
                </div>
                <router-link to="/productos" class="hero-cta">
                    Ver catálogo
                    <i class="pi pi-arrow-right"></i>
                </router-link>
            </section>

            <form class="search" @submit.prevent="buscar">
                <i class="pi pi-search"></i>
                <input v-model="searchTerm" type="search" placeholder="Buscar producto, marca o código..." />
                <button type="submit" aria-label="Buscar"><i class="pi pi-arrow-right"></i></button>
            </form>

            <div v-if="error" class="aviso">
                <i class="pi pi-exclamation-circle"></i>
                {{ error }}
            </div>

            <section class="sect">
                <div class="sect-head">
                    <h2>Rubros</h2>
                    <router-link to="/productos">Ver todo <i class="pi pi-arrow-right"></i></router-link>
                </div>

                <div v-if="loading" class="rubros">
                    <span v-for="n in 8" :key="n" class="rubro skeleton"></span>
                </div>

                <nav
                    v-else-if="rubros.length"
                    ref="rubrosRef"
                    :class="['rubros', { carrusel: esCarruselRubros }]"
                    aria-label="Rubros"
                    @mouseenter="rubrosHover = true"
                    @mouseleave="rubrosHover = false"
                    @touchstart.passive="pausarRubros"
                    @touchend.passive="pausarRubros"
                >
                    <router-link v-for="(rubro, i) in rubrosItems" :key="`${rubro.nombre}-${i}`" class="rubro" :to="rubroLink(rubro.nombre)">
                        {{ rubro.nombre }}
                    </router-link>
                </nav>
            </section>

            <section v-if="mostrarPromo" class="promo">
                <img src="/images/tecnologia-para-tu-comercio.jpg" alt="Tecnología para tu comercio" loading="lazy" />
                <router-link to="/productos" class="promo-card">
                    <span>
                        <b>Ver todo el catálogo</b>
                        <small>Explorá todos los productos disponibles</small>
                    </span>
                    <i class="pi pi-arrow-right"></i>
                </router-link>
            </section>

            <section v-if="destacados.length" class="sect">
                <div class="sect-head">
                    <h2>Destacados</h2>
                    <div class="arrows">
                        <button type="button" aria-label="Anterior" @click="scrollDestacados(-1)"><i class="pi pi-chevron-left"></i></button>
                        <button type="button" aria-label="Siguiente" @click="scrollDestacados(1)"><i class="pi pi-chevron-right"></i></button>
                    </div>
                </div>

                <div
                    ref="stripRef"
                    class="strip"
                    @mouseenter="hovered = true"
                    @mouseleave="hovered = false"
                    @touchstart.passive="pausarPorInteraccion"
                    @touchend.passive="pausarPorInteraccion"
                >
                    <article v-for="(p, i) in stripItems" :key="`${p.id}-${i}`" class="prod" @click="verDetalle(p)">
                        <div class="ph">
                            <img :src="RubrosService.primeraImagen(p)" :alt="p.detalle" loading="lazy" @error="onImageError" />
                            <button class="add" type="button" aria-label="Agregar al carrito" @click="agregar(p, $event)">
                                <i class="pi pi-plus"></i>
                            </button>
                        </div>
                        <div class="body">
                            <h3>{{ p.detalle }}</h3>
                            <span v-if="p.marca" class="marca">{{ p.marca }}</span>
                            <strong>{{ formatPrecio(p.precio1) }}</strong>
                        </div>
                    </article>
                </div>
            </section>

            <section class="info">
                <div v-if="tieneDelivery">
                    <i class="pi pi-truck"></i>
                    <span><b>Envíos</b><small>Delivery a domicilio</small></span>
                </div>
                <div>
                    <i class="pi pi-credit-card"></i>
                    <span><b>Pagos</b><small>Efectivo, transferencia y Mercado Pago</small></span>
                </div>
                <div>
                    <i class="pi pi-clock"></i>
                    <span
                        ><b>Horario</b><small>{{ horarioTexto }}</small></span
                    >
                </div>
                <a v-if="mapsSearchUrl" :href="mapsSearchUrl" target="_blank" rel="noopener noreferrer">
                    <i class="pi pi-map-marker"></i>
                    <span
                        ><b>Ubicación</b><small>{{ empresa.domicilio }}</small></span
                    >
                </a>
            </section>

            <footer class="footer">
                <div class="redes">
                    <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="red wa" title="WhatsApp">
                        <i class="pi pi-whatsapp"></i>
                    </a>
                    <a v-if="empresaStore.instagram" :href="empresaStore.instagram" target="_blank" rel="noopener noreferrer" class="red ig" title="Instagram">
                        <i class="pi pi-instagram"></i>
                    </a>
                    <a v-if="empresaStore.facebook" :href="empresaStore.facebook" target="_blank" rel="noopener noreferrer" class="red fb" title="Facebook">
                        <i class="pi pi-facebook"></i>
                    </a>
                </div>
                <p>{{ nombre }} · Tienda online</p>
            </footer>
        </main>
        <CartFloat />
    </div>
</template>

<style scoped>
.home {
    min-height: 100vh;
    background: #0d1512;
    color: #e8eee9;
    font-family: Inter, system-ui, sans-serif;
    /* Deja lugar para la burbuja flotante del carrito */
    padding-bottom: 84px;
}
.wrap {
    max-width: 1040px;
    margin: 0 auto;
    padding: 0 16px 24px;
}

/* ---------- topbar ---------- */
.topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    background: rgba(15, 28, 22, 0.94);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid #22332a;
}
.brand {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    min-width: 0;
    text-decoration: none;
    color: inherit;
}
.logo {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    object-fit: contain;
    background: #1a2a22;
    padding: 3px;
    flex: 0 0 40px;
}
.brand-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}
.brand-text strong {
    color: #4ade80;
    font-size: 0.95rem;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.estado {
    display: flex;
    align-items: center;
    gap: 5px;
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
}
.estado i {
    font-size: 7px;
}
.estado.open {
    color: #4ade80;
}
.estado.closed {
    color: #f87171;
}
.icon-btn {
    position: relative;
    width: 38px;
    height: 38px;
    flex: 0 0 38px;
    border: 0;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #1a2a22;
    color: #4ade80;
    font-size: 1.05rem;
    text-decoration: none;
    cursor: pointer;
}
.icon-btn.wa {
    background: #25d366;
    color: #04321a;
}
.badge {
    position: absolute;
    top: -4px;
    right: -4px;
    background: #22c55e;
    color: #052e16;
    font-size: 11px;
    font-weight: 800;
    min-width: 18px;
    height: 18px;
    border-radius: 999px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 4px;
}

/* ---------- hero ---------- */
.hero {
    margin: 16px 0 14px;
    border-radius: 20px;
    padding: 20px;
    border: 1px solid #22332a;
    display: flex;
    align-items: center;
    gap: 16px;
    background: radial-gradient(120% 140% at 100% 0%, rgba(34, 197, 94, 0.2), transparent 55%), radial-gradient(90% 120% at 0% 100%, rgba(34, 197, 94, 0.08), transparent 60%), #16211c;
}
.hero-logo {
    width: 74px;
    height: 74px;
    flex: 0 0 74px;
    border-radius: 18px;
    object-fit: contain;
    background: #0b1510;
    padding: 6px;
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.4);
}
.hero-text {
    min-width: 0;
}
.hero-text h1 {
    margin: 0 0 4px;
    font-size: 1.3rem;
    line-height: 1.15;
}
.hero-text p {
    margin: 0;
    color: #9cb3a6;
    font-size: 0.86rem;
}
.hero-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
}
.chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.72rem;
    font-weight: 700;
    color: #4ade80;
    background: rgba(34, 197, 94, 0.12);
    border: 1px solid rgba(34, 197, 94, 0.22);
    padding: 4px 10px;
    border-radius: 999px;
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.hero-cta {
    margin-left: auto;
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 18px;
    border-radius: 999px;
    background: #22c55e;
    color: #052e16;
    font-size: 0.85rem;
    font-weight: 800;
    text-decoration: none;
    box-shadow: 0 8px 20px rgba(34, 197, 94, 0.25);
}

/* ---------- buscador ---------- */
.search {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 26px;
    padding: 11px 16px;
    background: #1a2a22;
    border: 1px solid #22332a;
    border-radius: 999px;
}
.search > i {
    color: #7a9488;
}
.search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    color: #e8eee9;
    font-size: 15px;
}
.search input::placeholder {
    color: #6f887b;
}
.search button {
    border: 0;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #22c55e;
    color: #052e16;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.8rem;
}

/* ---------- secciones ---------- */
.sect {
    margin-top: 28px;
}
.sect-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
}
.sect-head h2 {
    margin: 0;
    font-size: 1.05rem;
}
.sect-head a {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.8rem;
    font-weight: 700;
    color: #4ade80;
    text-decoration: none;
}
.arrows {
    display: flex;
    gap: 6px;
}
.arrows button {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 1px solid #22332a;
    background: #1a2a22;
    color: #9cb3a6;
    cursor: pointer;
    font-size: 0.75rem;
}
.arrows button:hover {
    color: #4ade80;
}

/* ---------- promo ---------- */
.promo {
    margin-top: 28px;
}
.promo img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 18px 18px 0 0;
    border: 1px solid #22332a;
    border-bottom: 0;
}
.promo-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px;
    border-radius: 0 0 18px 18px;
    border: 1px solid #22332a;
    background: #16211c;
    color: #e8eee9;
    text-decoration: none;
    transition: border-color 0.16s ease;
}
.promo-card:hover {
    border-color: #2f5a43;
}
.promo-card b {
    display: block;
    font-size: 1rem;
    color: #4ade80;
}
.promo-card small {
    display: block;
    margin-top: 2px;
    font-size: 0.78rem;
    color: #9cb3a6;
}
.promo-card i {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #22c55e;
    color: #052e16;
    flex: 0 0 34px;
}

/* ---------- rubros ---------- */
.rubros {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
.rubros.carrusel {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    overscroll-behavior-x: contain;
}
.rubros.carrusel::-webkit-scrollbar {
    display: none;
}
.rubro {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 14px;
    border-radius: 12px;
    background: #16211c;
    border: 1px solid #22332a;
    color: #e8eee9;
    font-size: 0.8rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    text-decoration: none;
    white-space: nowrap;
    transition:
        border-color 0.16s ease,
        color 0.16s ease;
}
.rubro:hover {
    border-color: #2f5a43;
    color: #4ade80;
}
.skeleton {
    width: 96px;
    height: 36px;
    background: linear-gradient(100deg, #16211c 30%, #1f2f27 50%, #16211c 70%);
    background-size: 200% 100%;
    animation: shine 1.2s ease-in-out infinite;
    border-color: #1c2a23;
}
@keyframes shine {
    from {
        background-position: 150% 0;
    }
    to {
        background-position: -50% 0;
    }
}

/* ---------- destacados ---------- */
.strip {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    padding-bottom: 6px;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
}
.strip::-webkit-scrollbar {
    display: none;
}
.prod {
    flex: 0 0 210px;
    display: flex;
    flex-direction: column;
    background: #16211c;
    border: 1px solid #22332a;
    border-radius: 16px;
    overflow: hidden;
    cursor: pointer;
    transition:
        border-color 0.18s ease,
        transform 0.18s ease;
}
.prod:hover {
    border-color: #2f5a43;
    transform: translateY(-2px);
}
.ph {
    position: relative;
    aspect-ratio: 1 / 1;
    background: #1a2a22;
}
.ph > img {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.add {
    position: absolute;
    right: 8px;
    bottom: 8px;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 50%;
    background: #22c55e;
    color: #052e16;
    font-size: 0.85rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
}
.body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 10px 11px;
}
.body h3 {
    margin: 0;
    font-size: 0.84rem;
    font-weight: 600;
    line-height: 1.28;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
.marca {
    font-size: 0.72rem;
    color: #7a9488;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.body strong {
    margin-top: auto;
    padding-top: 5px;
    color: #4ade80;
    font-size: 1rem;
}

/* ---------- info ---------- */
.info {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 10px;
    margin: 30px 0 18px;
}
.info > div,
.info > a {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 13px 14px;
    background: #16211c;
    border: 1px solid #22332a;
    border-radius: 14px;
    color: inherit;
    text-decoration: none;
}
.info i {
    color: #4ade80;
    margin-top: 2px;
}
.info b {
    display: block;
    font-size: 0.8rem;
    margin-bottom: 2px;
}
.info small {
    font-size: 0.76rem;
    color: #9cb3a6;
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* ---------- aviso / footer ---------- */
.aviso {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(248, 113, 113, 0.1);
    border: 1px solid rgba(248, 113, 113, 0.25);
    color: #fca5a5;
    font-size: 0.85rem;
}
.footer {
    border-top: 1px solid #22332a;
    margin-top: 26px;
    padding: 20px 0 10px;
    text-align: center;
    color: #7a9488;
    font-size: 0.78rem;
}
.redes {
    display: flex;
    justify-content: center;
    gap: 12px;
    margin-bottom: 12px;
}
.red {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    text-decoration: none;
    font-size: 1.1rem;
}
.red.wa {
    background: #25d366;
}
.red.ig {
    background: linear-gradient(45deg, #f09433, #dc2743, #bc1888);
}
.red.fb {
    background: #1877f2;
}
.footer p {
    margin: 0;
}

@media (max-width: 520px) {
    .hero-cta {
        display: none;
    }
    .prod {
        flex: 0 0 168px;
    }
    .hero-logo {
        width: 58px;
        height: 58px;
        flex-basis: 58px;
        border-radius: 14px;
    }
    .hero-text h1 {
        font-size: 1.1rem;
    }
    .hero {
        padding: 16px;
        gap: 12px;
    }
}
</style>
