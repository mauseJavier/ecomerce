import config from '@/config';
import axios from 'axios';

const cacheArticulos = new Map();

async function buscarPorCodigo(codigo) {
    const clave = String(codigo).trim().toUpperCase();
    if (cacheArticulos.has(clave)) return cacheArticulos.get(clave);
    const { data } = await axios.get(`${config.apiUrl}/inventarios/${config.empresa_id}/buscar`, { params: { q: codigo } });
    const lista = Array.isArray(data?.data) ? data.data : [];
    const articulo = lista.find((a) => String(a.codigo).trim().toUpperCase() === clave) || null;
    cacheArticulos.set(clave, articulo);
    return articulo;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function fechaLocal(d) {
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mes}-${dia}`;
}

function aMinutos(hora) {
    const [h, m] = String(hora).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

// Una promoción se muestra solo si está activa: flag/estado (si la API lo informa),
// dentro de la vigencia, en su horario y día de semana, y con usos disponibles
function estaActiva(p) {
    if (p.activa === false || p.activo === false || p.activa === 0 || p.activo === 0) return false;
    const estado = String(p.estado ?? '').toLowerCase();
    if (estado && !['activa', 'activo', 'vigente'].includes(estado)) return false;

    const ahora = new Date();
    const hoy = fechaLocal(ahora);
    const { fecha_inicio: desde, fecha_fin: hasta } = p.vigencia || {};
    if ((desde && desde > hoy) || (hasta && hasta < hoy)) return false;

    const { hora_inicio: hi, hora_fin: hf, dias_semana: dias } = p.horario || {};
    const mins = ahora.getHours() * 60 + ahora.getMinutes();
    if (hi && hf) {
        const a = aMinutos(hi);
        const b = aMinutos(hf);
        const dentro = b <= a ? mins >= a || mins < b : mins >= a && mins < b;
        if (!dentro) return false;
    }
    const nombres = Array.isArray(dias) ? dias.filter((d) => typeof d === 'string') : [];
    if (nombres.length) {
        const hoyNombre = DIAS[ahora.getDay()];
        const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!nombres.some((d) => norm(d) === hoyNombre)) return false;
    }

    const { limite_usos: limite, usos_disponibles: disponibles } = p.limites || {};
    if (limite != null && disponibles != null && Number(disponibles) <= 0) return false;
    return true;
}

export const PromocionesService = {
    async getPromociones() {
        const { data } = await axios.get(`${config.apiUrl}/promociones/${config.empresa_id}`);
        const lista = Array.isArray(data?.promociones) ? data.promociones : [];
        return lista.filter(estaActiva);
    },

    // Completa cada producto del combo ({ codigo, cantidad }) con el artículo real del inventario
    async resolverProductos(promo) {
        const productos = promo.detalle?.productos || [];
        const resueltos = await Promise.all(
            productos.map(async (p) => {
                try {
                    return { ...p, articulo: await buscarPorCodigo(p.codigo) };
                } catch {
                    return { ...p, articulo: null };
                }
            })
        );
        return resueltos;
    }
};
