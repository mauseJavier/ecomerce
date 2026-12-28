<script setup>
import config from '@/config';
import CartFloat from '@/components/CartFloat.vue';
import { PromocionesService } from '@/service/PromocionesService';
import { ProductService } from '@/service/ProductService';
import { RubrosService } from '@/service/RubrosService';
import { useCartStore } from '@/store/cart';
import { useEmpresaStore } from '@/store/empresa';
import axios from 'axios';
import { storeToRefs } from 'pinia';
import Swal from 'sweetalert2';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();
const cart = useCartStore();
const empresaStore = useEmpresaStore();
const { empresa, nombre, logoSrc } = storeToRefs(empresaStore);
const { items } = storeToRefs(cart);

// Velocidad de desplazamiento continuo (px por segundo)
const AUTOPLAY_SPEED = 78;
const AUTOPLAY_SPEED_HOVER = 30;

const error = ref('');
const rubros = ref([]);
const destacados = ref([]);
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
const instagramHref = computed(() => empresaStore.instagram);
const tieneDelivery = computed(() => empresaStore.tieneDelivery);

const subtitulo = computed(() => {
    const slogan = config.slogan || empresa.value?.paginaEmpresa || '';
    if (slogan) return slogan;
    return 'Explorá nuestros rubros y comprá en minutos.';
});

const tickerItems = computed(() => {
    const t = [];
    if (tieneDelivery.value) t.push('Envíos a domicilio');
    t.push('Efectivo, transferencia y Mercado Pago');
    t.push(`Horario ${horarioTexto.value}`);
    if (empresa.value?.domicilio) t.push(empresa.value.domicilio);
    return t;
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

function irAlCatalogo(cat) {
    router.push({ path: '/productos', query: cat ? { cat } : {} });
}

function onImageError(event) {
    event.target.style.display = 'none';
}

// ---------- resultados de búsqueda en la portada ----------
const resultados = ref([]);
const buscando = ref(false);
let buscarSeq = 0;
let buscarTimer = null;

function onResultadoImageError(event) {
    const img = event.target;
    if (img.dataset.fallback === '1') return;
    img.dataset.fallback = '1';
    img.src = logoSrc.value || '/favicon.ico';
}

watch(searchTerm, (valor) => {
    clearTimeout(buscarTimer);
    const q = valor.trim();
    if (!q) {
        buscarSeq++;
        resultados.value = [];
        buscando.value = false;
        return;
    }
    buscando.value = true;
    buscarTimer = setTimeout(async () => {
        const seq = ++buscarSeq;
        try {
            const lista = await ProductService.searchProducts(q);
            if (seq === buscarSeq) resultados.value = lista;
        } catch {
            if (seq === buscarSeq) resultados.value = [];
        } finally {
            if (seq === buscarSeq) buscando.value = false;
        }
    }, 350);
});

onUnmounted(() => clearTimeout(buscarTimer));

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

// El listado no trae el stock: se consulta por artículo (ausente o <= 0 => consultar)
const stockPorId = ref({});

async function cargarStocks(lista) {
    const cola = lista.filter((p) => stockPorId.value[p.id] === undefined);
    const worker = async () => {
        while (cola.length) {
            const p = cola.shift();
            try {
                const { data } = await axios.get(`${config.apiUrl}/inventarios/${config.empresa_id}/articulo/${p.id}`);
                const stocks = (data.data || data).stocks;
                stockPorId.value[p.id] = Array.isArray(stocks) ? stocks.reduce((acc, s) => acc + (Number(s.stock) || 0), 0) : 0;
            } catch {
                stockPorId.value[p.id] = 0;
            }
        }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
}

// ---------- combos y promociones ----------
const promociones = ref([]);

function precioListaCombo(promo) {
    return (promo.productos || []).reduce((acc, p) => acc + (Number(p.articulo?.precio1) || 0) * (Number(p.cantidad) || 1), 0);
}

function comboCompleto(promo) {
    return promo.productos?.length > 0 && promo.productos.every((p) => p.articulo);
}

async function cargarPromociones() {
    try {
        const lista = await PromocionesService.getPromociones();
        promociones.value = await Promise.all(lista.map(async (promo) => ({ ...promo, productos: await PromocionesService.resolverProductos(promo) })));
    } catch {
        promociones.value = [];
    }
}

// Agrega los artículos del combo prorrateando el precio del combo entre ellos
function agregarCombo(promo, event) {
    event?.stopPropagation();
    if (!comboCompleto(promo)) {
        router.push('/productos');
        return;
    }
    const precioCombo = Number(promo.detalle?.precio_combo ?? promo.precio) || 0;
    const base = precioListaCombo(promo);
    const factor = precioCombo > 0 && base > 0 ? precioCombo / base : 1;
    for (const p of promo.productos) {
        const cantidad = Number(p.cantidad) || 1;
        const precio = Math.round(Number(p.articulo.precio1) * factor * 100) / 100;
        cart.addToCart({ ...p.articulo, precio, tipoListaSeleccionada: 'precio1', promocion: promo.nombre }, cantidad);
    }
    Swal.fire({
        icon: 'success',
        title: '¡Combo agregado!',
        text: `Los artículos de "${promo.nombre}" fueron añadidos al carrito.`,
        timer: 1500,
        showConfirmButton: false
    });
}

async function cargar() {
    cargarPromociones();
    error.value = '';
    try {
        const data = await RubrosService.getHome(10);
        rubros.value = data.rubros;
        destacados.value = data.destacados;
        cargarStocks(data.destacados);
        if (!data.rubros.length && !data.destacados.length) {
            error.value = 'Todavía no hay productos publicados.';
        }
    } catch {
        error.value = 'No pudimos cargar el catálogo. Probá de nuevo en unos minutos.';
    }
    await nextTick();
    medirCarrusel();
    iniciarAutoplay();
}

/* ---------- carrusel de destacados ---------- */
function pasoDelCarrusel() {
    const el = stripRef.value;
    if (!el) return 240;
    const tarjeta = el.querySelector('.prod');
    const estilos = getComputedStyle(el);
    const gap = parseFloat(estilos.columnGap || estilos.gap) || 14;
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
    if (document.hidden) detenerAutoplay();
    else iniciarAutoplay();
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
    resizeTimer = setTimeout(medirCarrusel, 200);
}

onMounted(() => {
    empresaStore.fetchEmpresa();
    cargar();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize);
});

onUnmounted(() => {
    detenerAutoplay();
    clearTimeout(resizeTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('resize', onResize);
});
</script>

<template>
    <div class="home">
        <header class="topbar">
            <div class="wrap topbar-inner">
                <em :class="['estado', abierto ? 'open' : 'closed']">
                    <i class="pi pi-circle-fill"></i>
                    {{ abierto ? 'Abierto ahora' : 'Cerrado' }}
                </em>
                <router-link to="/" class="brand" aria-label="Ir al inicio">
                    <img :src="logoSrc" :alt="nombre" class="logo" />
                </router-link>
                <div class="actions">
                    <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="icon-btn" title="WhatsApp">
                        <i class="pi pi-whatsapp"></i>
                    </a>
                    <a v-if="instagramHref" :href="instagramHref" target="_blank" rel="noopener noreferrer" class="icon-btn ig" title="Instagram">
                        <i class="pi pi-instagram"></i>
                    </a>
                    <router-link to="/carrito" class="icon-btn cart" title="Carrito">
                        <i class="pi pi-shopping-cart"></i>
                        <span v-if="totalArticulos" class="badge">{{ totalArticulos }}</span>
                    </router-link>
                </div>
            </div>
        </header>

        <main class="wrap main">
            <section class="hero">
                <span class="eyebrow">Catálogo online</span>
                <h1>Tu Sello personal</h1>
                <p class="tagline">Fragancias 100% originales</p>
                <p>{{ subtitulo }}</p>
                <div class="hero-actions">
                    <router-link to="/productos" class="btn-gold">
                        Ver catálogo
                        <i class="pi pi-arrow-right"></i>
                    </router-link>
                    <a v-if="whatsappHref" :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="btn-ghost">
                        <i class="pi pi-whatsapp"></i>
                        Consultar
                    </a>
                </div>
                <ul class="hero-trust">
                    <li v-if="tieneDelivery"><i class="pi pi-truck"></i> Envíos</li>
                    <li><i class="pi pi-credit-card"></i> Efectivo, transferencia y Mercado Pago</li>
                    <li><i class="pi pi-clock"></i> {{ horarioTexto }}</li>
                </ul>
            </section>

            <div v-if="tickerItems.length" class="ticker" aria-hidden="true">
                <div class="ticker-track">
                    <div v-for="n in 2" :key="n" class="ticker-group">
                        <template v-for="(t, i) in tickerItems" :key="`${n}-${i}`">
                            <span>{{ t }}</span>
                            <i>✦</i>
                        </template>
                    </div>
                </div>
            </div>

            <form class="search" @submit.prevent="buscar">
                <i class="pi pi-search"></i>
                <input v-model="searchTerm" type="search" placeholder="Buscar producto, marca o código..." />
                <button type="submit" aria-label="Buscar"><i class="pi pi-arrow-right"></i></button>
            </form>

            <div v-if="searchTerm.trim()" class="resultados">
                <div v-if="buscando && !resultados.length" class="res-estado"><i class="pi pi-spin pi-spinner"></i> Buscando...</div>
                <div v-else-if="!resultados.length" class="res-estado">No se encontraron productos.</div>
                <template v-else>
                    <button v-for="r in resultados.slice(0, 8)" :key="r.id" type="button" class="res-item" @click="verDetalle(r)">
                        <img :src="RubrosService.primeraImagen(r) || logoSrc" :alt="r.detalle" loading="lazy" @error="onResultadoImageError" />
                        <span class="res-info">
                            <b>{{ r.detalle }}</b>
                            <small v-if="r.marca">{{ r.marca }}</small>
                        </span>
                        <strong>{{ formatPrecio(r.precio1) }}</strong>
                    </button>
                    <button v-if="resultados.length > 8" type="button" class="res-todos" @click="buscar">
                        Ver los {{ resultados.length }} resultados <i class="pi pi-arrow-right"></i>
                    </button>
                </template>
            </div>

            <nav class="chips" aria-label="Rubros">
                <button type="button" class="chip" @click="irAlCatalogo()">Todos</button>
                <button
                    v-for="rubro in rubros"
                    :key="rubro.nombre"
                    type="button"
                    class="chip"
                    @click="irAlCatalogo(rubro.nombre)"
                >
                    {{ rubro.nombre }}
                </button>
            </nav>

            <div v-if="error" class="aviso">
                <i class="pi pi-exclamation-circle"></i>
                {{ error }}
            </div>

            <section v-if="destacados.length" class="sect">
                <div class="sect-head">
                    <div>
                        <span class="section-label">Selección</span>
                        <h2>Destacados</h2>
                    </div>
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
                            <div class="ph-fallback"><img :src="logoSrc" alt="" /></div>
                            <img :src="RubrosService.primeraImagen(p)" :alt="p.detalle" loading="lazy" @error="onImageError" />
                            <template v-if="stockPorId[p.id] !== undefined">
                                <span v-if="stockPorId[p.id] > 0" class="stock-badge en-stock">En stock</span>
                                <a
                                    v-else
                                    class="stock-badge consultar"
                                    :href="empresaStore.whatsappConsultaUrl(p)"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    @click.stop
                                >
                                    <i class="pi pi-whatsapp"></i> Consultar
                                </a>
                            </template>
                            <button class="add" type="button" aria-label="Agregar al carrito" @click="agregar(p, $event)">
                                <i class="pi pi-plus"></i>
                            </button>
                        </div>
                        <div class="body">
                            <span v-if="p.marca" class="marca">{{ p.marca }}</span>
                            <h3>{{ p.detalle }}</h3>
                            <strong>{{ formatPrecio(p.precio1) }}</strong>
                        </div>
                    </article>
                </div>
            </section>

            <section v-if="promociones.length" class="sect">
                <div class="sect-head">
                    <div>
                        <span class="section-label">Ofertas</span>
                        <h2>Combos y promociones</h2>
                    </div>
                </div>
                <div class="promos">
                    <article v-for="promo in promociones" :key="promo.id" class="promo-item">
                        <div class="promo-img">
                            <img v-if="promo.imagen_publica" :src="promo.imagen_publica" :alt="promo.nombre" loading="lazy" @error="onImageError" />
                            <span class="promo-tag">{{ promo.tipo_legible || 'Promoción' }}</span>
                        </div>
                        <div class="promo-body">
                            <h3>{{ promo.nombre }}</h3>
                            <p v-if="promo.descripcion">{{ promo.descripcion }}</p>
                            <ul v-if="promo.productos.length">
                                <li v-for="p in promo.productos" :key="p.codigo">{{ p.cantidad }} × {{ p.articulo?.detalle || p.codigo }}</li>
                            </ul>
                            <div class="promo-precio">
                                <strong>{{ formatPrecio(promo.detalle?.precio_combo ?? promo.precio) }}</strong>
                                <s v-if="comboCompleto(promo) && precioListaCombo(promo) > Number(promo.detalle?.precio_combo ?? promo.precio)">{{ formatPrecio(precioListaCombo(promo)) }}</s>
                            </div>
                            <small v-if="promo.vigencia?.fecha_fin">Hasta el {{ promo.vigencia.fecha_fin.split('-').reverse().join('/') }}</small>
                            <button type="button" class="promo-btn" @click="agregarCombo(promo, $event)">
                                <i class="pi pi-shopping-cart"></i> {{ comboCompleto(promo) ? 'Agregar combo al carrito' : 'Ver productos' }}
                            </button>
                        </div>
                    </article>
                </div>
            </section>

            <section class="steps">
                <div class="steps-head">
                    <span class="section-label">Compra simple</span>
                    <h2>Cómo comprar</h2>
                </div>
                <div class="steps-grid">
                    <article>
                        <i>1</i>
                        <div>
                            <b>Elegí tus productos</b>
                            <p>Buscá por nombre, marca o rubro y sumá lo que necesites.</p>
                        </div>
                    </article>
                    <article>
                        <i>2</i>
                        <div>
                            <b>Revisá tu carrito</b>
                            <p>Ajustá cantidades y elegí retiro o envío a domicilio.</p>
                        </div>
                    </article>
                    <article>
                        <i>3</i>
                        <div>
                            <b>Confirmá el pedido</b>
                            <p>Pagá en efectivo, por transferencia o con Mercado Pago.</p>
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
                    <span><b>Horario</b><small>{{ horarioTexto }}</small></span>
                </div>
                <a v-if="mapsSearchUrl" :href="mapsSearchUrl" target="_blank" rel="noopener noreferrer">
                    <i class="pi pi-map-marker"></i>
                    <span><b>Ubicación</b><small>{{ empresa.domicilio }}</small></span>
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
                <p><strong>{{ nombre }}</strong> · Tienda online</p>
                <p class="footer-lugar">desde Las Lajas, Neuquén</p>
            </footer>
        </main>
        <CartFloat />
    </div>
</template>

<style scoped>
.home {
    --bg: #090909;
    --panel: #151515;
    --panel2: #1d1d1d;
    --accent: #d8ae6a;
    --accent2: #f1d39c;
    --text: #f7f2e9;
    --muted: #aaa49a;
    --line: rgba(216, 174, 106, 0.2);
    min-height: 100vh;
    background:
        radial-gradient(circle at 50% -10%, rgba(216, 174, 106, 0.14), transparent 34rem),
        var(--bg);
    color: var(--text);
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
    padding-bottom: 96px;
}
.wrap {
    width: min(calc(100% - 32px), 1120px);
    margin: 0 auto;
}
.main {
    padding-bottom: 32px;
}

/* ---------- topbar ---------- */
.topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(9, 9, 9, 0.9);
    backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--line);
}
.topbar-inner {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
    height: 108px;
}
.brand {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    text-decoration: none;
    color: inherit;
    justify-self: center;
}
.logo {
    display: block;
    height: 86px;
    width: auto;
    max-width: 60vw;
    object-fit: contain;
    filter: drop-shadow(0 12px 26px rgba(0, 0, 0, 0.55));
}
.actions {
    display: flex;
    align-items: center;
    gap: 9px;
    justify-self: end;
}
.estado {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-self: start;
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.03em;
    padding: 6px 11px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: #121212;
    white-space: nowrap;
}
.estado i {
    font-size: 6px;
}
.estado.open {
    color: #9fd6a8;
}
.estado.closed {
    color: #d9a1a1;
}
.icon-btn {
    position: relative;
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: var(--panel);
    color: var(--text);
    font-size: 1.05rem;
    text-decoration: none;
    cursor: pointer;
    transition: border-color 0.18s ease, color 0.18s ease;
}
.icon-btn:hover {
    border-color: var(--accent);
    color: var(--accent2);
}
.icon-btn.cart {
    color: var(--accent2);
}
.icon-btn.ig:hover {
    color: #e1548a;
}
.badge {
    position: absolute;
    top: -5px;
    right: -5px;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--accent);
    color: #1a130a;
    border: 2px solid var(--bg);
    font-size: 11px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
}

/* ---------- hero ---------- */
.hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 44px 0 26px;
}
.eyebrow,
.section-label {
    display: block;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--accent);
}
.hero h1 {
    margin: 14px 0 14px;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: clamp(32px, 5vw, 58px);
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.03em;
}
.hero h1 em {
    display: block;
    font-style: normal;
    color: var(--accent2);
}
.hero p {
    margin: 0 auto;
    max-width: 52ch;
    color: var(--muted);
    font-size: 16px;
    line-height: 1.55;
}
.hero .tagline {
    margin: 4px auto 12px;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: clamp(14px, 1.6vw, 18px);
    letter-spacing: 0.1em;
    color: var(--accent2);
}
.hero-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    margin-top: 24px;
}
.btn-gold,
.btn-ghost {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 13px 22px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    transition: transform 0.18s ease, filter 0.18s ease;
}
.btn-gold {
    background: linear-gradient(110deg, var(--accent2), var(--accent));
    color: #17140e;
    box-shadow: 0 10px 26px rgba(216, 174, 106, 0.18);
}
.btn-gold:hover {
    transform: translateY(-1px);
    filter: brightness(1.05);
}
.btn-ghost {
    border: 1px solid var(--line);
    background: #121212;
    color: var(--text);
}
.btn-ghost:hover {
    border-color: var(--accent);
    color: var(--accent2);
}
.btn-ghost i {
    color: #25d366;
}
.hero-trust {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px 18px;
    margin: 24px 0 0;
    padding: 0;
    list-style: none;
    color: var(--muted);
    font-size: 12px;
}
.hero-trust li {
    display: inline-flex;
    align-items: center;
    gap: 7px;
}
.hero-trust i {
    color: var(--accent);
    font-size: 12px;
}

/* ---------- ticker ---------- */
.ticker {
    overflow: hidden;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: #0d0d0d;
    padding: 11px 0;
    margin-bottom: 22px;
}
.ticker-track {
    display: flex;
    width: max-content;
    animation: ticker 34s linear infinite;
}
.ticker-group {
    display: flex;
    align-items: center;
    flex: 0 0 auto;
}
.ticker-group span {
    font-size: 11px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--muted);
    white-space: nowrap;
}
.ticker-group i {
    margin: 0 26px;
    font-style: normal;
    color: var(--accent);
    font-size: 11px;
}
@keyframes ticker {
    from {
        transform: translateX(0);
    }
    to {
        transform: translateX(-50%);
    }
}

/* ---------- buscador y chips ---------- */
.search {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 6px 4px 18px;
    background: var(--panel2);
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
    height: 48px;
    border: 0;
    outline: none;
    background: transparent;
    color: var(--text);
    font-size: 15px;
}
.resultados {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    background: var(--panel2);
    border: 1px solid rgba(216, 174, 106, 0.25);
    border-radius: 15px;
    overflow: hidden;
}
.res-estado {
    padding: 16px;
    text-align: center;
    color: var(--muted);
    font-size: 13px;
}
.res-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 14px;
    border: 0;
    border-bottom: 1px solid rgba(216, 174, 106, 0.12);
    background: transparent;
    color: var(--text);
    text-align: left;
    cursor: pointer;
}
.res-item:hover {
    background: rgba(216, 174, 106, 0.08);
}
.res-item img {
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    object-fit: contain;
    border-radius: 8px;
    background: #0e0e0e;
}
.res-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.res-info b {
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.res-info small {
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--accent);
}
.res-item > strong {
    font-size: 13px;
    color: var(--accent2);
    white-space: nowrap;
}
.res-todos {
    padding: 11px;
    border: 0;
    background: transparent;
    color: var(--accent2);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
}
.search input::placeholder {
    color: #7d786f;
}
.search button {
    width: 42px;
    height: 42px;
    flex: 0 0 42px;
    border: 0;
    border-radius: 12px;
    background: var(--accent);
    color: #17140e;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
}
.chips {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 14px 0 4px;
    scrollbar-width: none;
}
.chips::-webkit-scrollbar {
    display: none;
}
.chip {
    flex: 0 0 auto;
    padding: 9px 17px;
    border-radius: 999px;
    border: 1px solid rgba(170, 164, 154, 0.4);
    background: transparent;
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}
.chip:hover {
    border-color: var(--accent);
    color: var(--accent2);
}
.chip.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #17140e;
}

/* ---------- secciones ---------- */
.sect {
    margin-top: 34px;
}
.sect-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 15px;
}
.sect-head h2,
.steps-head h2 {
    margin: 7px 0 0;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: clamp(22px, 3vw, 30px);
    font-weight: 500;
    letter-spacing: -0.02em;
}
.sect-head a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: var(--accent2);
    text-decoration: none;
    white-space: nowrap;
}
.arrows {
    display: flex;
    gap: 7px;
}
.arrows button {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: #121212;
    color: var(--accent2);
    cursor: pointer;
    font-size: 0.75rem;
    transition: border-color 0.16s ease;
}
.arrows button:hover {
    border-color: var(--accent);
}

/* ---------- destacados ---------- */
.strip {
    display: flex;
    gap: 14px;
    overflow-x: auto;
    padding: 2px 2px 8px;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
}
.strip::-webkit-scrollbar {
    display: none;
}
.prod {
    flex: 0 0 218px;
    scroll-snap-align: start;
    display: flex;
    flex-direction: column;
    background: var(--panel);
    border: 1px solid rgba(216, 174, 106, 0.16);
    border-radius: 16px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.18s ease, border-color 0.18s ease;
}
.prod:hover {
    transform: translateY(-3px);
    border-color: rgba(216, 174, 106, 0.5);
}
.ph {
    position: relative;
    aspect-ratio: 1 / 1;
    background: radial-gradient(circle at 50% 42%, #23211d, #0e0e0e);
}
.ph-fallback {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 40%, #20201d, #101010);
}
.ph-fallback img {
    width: 44%;
    height: auto;
    opacity: 0.8;
}
.ph > img {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 10px;
}
.promos {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 16px;
    margin-top: 18px;
}
.promo-item {
    display: flex;
    flex-direction: column;
    background: #151515;
    border: 1px solid rgba(216, 174, 106, 0.2);
    border-radius: 16px;
    overflow: hidden;
}
.promo-img {
    position: relative;
    aspect-ratio: 16 / 10;
    background: radial-gradient(circle at 50% 42%, #23211d, #0e0e0e);
}
.promo-img img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.promo-tag {
    position: absolute;
    top: 10px;
    left: 10px;
    padding: 4px 11px;
    border-radius: 999px;
    background: linear-gradient(110deg, var(--accent2), var(--accent));
    color: #17140e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
}
.promo-body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 14px 16px 16px;
}
.promo-body h3 {
    margin: 0;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 20px;
    font-weight: 500;
    color: var(--text);
}
.promo-body p {
    margin: 0;
    font-size: 12.5px;
    color: var(--muted);
}
.promo-body ul {
    margin: 0;
    padding-left: 18px;
    font-size: 12.5px;
    color: var(--text);
}
.promo-precio {
    display: flex;
    align-items: baseline;
    gap: 10px;
}
.promo-precio strong {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 24px;
    color: var(--accent2);
}
.promo-precio s {
    font-size: 13px;
    color: var(--muted);
}
.promo-body small {
    font-size: 11px;
    color: var(--muted);
}
.promo-btn {
    margin-top: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 11px 16px;
    border: 0;
    border-radius: 12px;
    background: linear-gradient(110deg, var(--accent2), var(--accent));
    color: #17140e;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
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
    color: #f1d39c;
    cursor: pointer;
}
.stock-badge.consultar:hover {
    background: #25d366;
    border-color: #25d366;
    color: #fff;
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
    font-size: 0.8rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
}
.body {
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
.body h3 {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 35px;
}
.body strong {
    margin-top: auto;
    padding-top: 4px;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 19px;
    font-weight: 600;
    color: var(--accent2);
}

/* ---------- cómo comprar ---------- */
.steps {
    margin-top: 38px;
    padding: 26px;
    border: 1px solid var(--line);
    border-radius: 20px;
    background: linear-gradient(160deg, #17150f, #0f0f0f 60%);
}
.steps-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 18px;
    margin-top: 20px;
}
.steps-grid article {
    display: flex;
    gap: 13px;
    align-items: flex-start;
}
.steps-grid i {
    flex: 0 0 30px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 1px solid rgba(216, 174, 106, 0.5);
    color: var(--accent2);
    font-style: normal;
    font-size: 13px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}
.steps-grid b {
    display: block;
    font-size: 14px;
    margin-bottom: 4px;
}
.steps-grid p {
    margin: 0;
    color: var(--muted);
    font-size: 12.5px;
    line-height: 1.5;
}

/* ---------- info ---------- */
.info {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
    margin: 30px 0 18px;
}
.info > div,
.info > a {
    display: flex;
    align-items: flex-start;
    gap: 11px;
    padding: 15px 16px;
    background: #121212;
    border: 1px solid rgba(216, 174, 106, 0.14);
    border-radius: 15px;
    color: inherit;
    text-decoration: none;
    transition: border-color 0.16s ease;
}
.info > a:hover {
    border-color: rgba(216, 174, 106, 0.5);
}
.info i {
    color: var(--accent);
    margin-top: 2px;
}
.info b {
    display: block;
    font-size: 12px;
    margin-bottom: 3px;
    letter-spacing: 0.03em;
}
.info small {
    font-size: 11.5px;
    color: var(--muted);
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* ---------- aviso / footer ---------- */
.aviso {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 18px;
    padding: 13px 15px;
    border-radius: 13px;
    background: rgba(248, 113, 113, 0.08);
    border: 1px solid rgba(248, 113, 113, 0.25);
    color: #e9a2a2;
    font-size: 13px;
}
.footer {
    border-top: 1px solid var(--line);
    margin-top: 30px;
    padding: 26px 0 12px;
    text-align: center;
    color: var(--muted);
    font-size: 12px;
}
.footer p {
    margin: 0;
}
.footer-lugar {
    margin-top: 3px;
    font-size: 11px;
    letter-spacing: 0.02em;
    opacity: 0.85;
}
.footer strong {
    color: var(--accent2);
    font-family: Georgia, serif;
    font-weight: 500;
    font-size: 14px;
}
.redes {
    display: flex;
    justify-content: center;
    gap: 10px;
    margin-bottom: 14px;
}
.red {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    text-decoration: none;
    font-size: 1rem;
    border: 1px solid var(--line);
}
.red.wa {
    background: #128c4a;
}
.red.ig {
    background: linear-gradient(45deg, #b3791f, #a3253a, #8a1668);
}
.red.fb {
    background: #1b4f96;
}

@media (max-width: 860px) {
    .hero {
        padding-top: 22px;
    }
}
@media (max-width: 560px) {
    .estado {
        display: none;
    }
    .topbar-inner {
        height: 86px;
        gap: 8px;
        grid-template-columns: minmax(0, 1fr) auto;
    }
    .actions {
        gap: 7px;
    }
    .icon-btn {
        width: 38px;
        height: 38px;
        flex-basis: 38px;
        border-radius: 12px;
    }
    .logo {
        height: 60px;
        max-width: 54vw;
    }
    .hero p {
        font-size: 14.5px;
    }
    .prod {
        flex: 0 0 172px;
    }
    .body h3 {
        font-size: 12.5px;
    }
    .body strong {
        font-size: 17px;
    }
    .steps {
        padding: 20px 18px;
    }
}
@media (prefers-reduced-motion: reduce) {
    .ticker-track {
        animation: none;
    }
}
</style>
