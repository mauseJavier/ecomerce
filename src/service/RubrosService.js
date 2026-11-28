import config from '@/config';
import axios from 'axios';

function normalizar(value) {
    return String(value ?? '').trim();
}

export const RubrosService = {
    async getRubros() {
        const base = config.rubrosUrl.replace(/\/$/, '');
        const { data } = await axios.get(`${base}/${config.empresa_id}`);
        return data?.data || data || [];
    },

    async getProductos() {
        const { data } = await axios.get(`${config.apiUrl}/inventarios/${config.empresa_id}`);
        return Array.isArray(data?.data) ? data.data : [];
    },

    nombreRubro(cat) {
        if (cat == null) return '';
        if (typeof cat === 'string') return cat;
        return cat.detalle || cat.rubro || cat.name || '';
    },

    primeraImagen(producto) {
        const imagen = producto?.imagen;
        if (typeof imagen === 'string') return normalizar(imagen);
        if (Array.isArray(imagen)) {
            return normalizar(imagen.find((url) => typeof url === 'string' && url.trim()));
        }
        if (imagen && typeof imagen === 'object') {
            return normalizar(Object.values(imagen).find((url) => typeof url === 'string' && url.trim()));
        }
        return '';
    },

    armarRubros(rubrosRaw, productos) {
        const grupos = new Map();
        for (const producto of productos) {
            const nombre = normalizar(producto.rubro);
            if (!nombre) continue;
            const key = nombre.toLowerCase();
            if (!grupos.has(key)) grupos.set(key, { nombre, productos: [] });
            grupos.get(key).productos.push(producto);
        }

        const tarjetas = [];
        const vistos = new Set();

        const agregar = (nombre) => {
            const limpio = normalizar(nombre);
            const key = limpio.toLowerCase();
            if (!key || vistos.has(key)) return;
            vistos.add(key);
            const lista = grupos.get(key)?.productos || [];
            const portada = lista.find((p) => this.primeraImagen(p));
            // Candidatas para la portada: si una URL está caída, el componente
            // prueba la siguiente antes de caer al logo de la empresa.
            const imagenes = [...new Set(lista.map((p) => this.primeraImagen(p)).filter(Boolean))].slice(0, 3);
            tarjetas.push({
                nombre: limpio,
                total: lista.length,
                imagen: imagenes[0] || '',
                imagenes,
                producto: portada || lista[0] || null
            });
        };

        rubrosRaw.map((rubro) => this.nombreRubro(rubro)).forEach(agregar);
        for (const grupo of grupos.values()) agregar(grupo.nombre);

        // Solo rubros con productos: una tarjeta vacía no sirve como acceso rápido
        return tarjetas.filter((tarjeta) => tarjeta.total > 0);
    },

    armarDestacados(productos, limit = 10) {
        const conImagen = productos.filter((p) => this.primeraImagen(p));
        const marcados = conImagen.filter((p) => Number(p.articuloDestacado) === 1);
        const resto = conImagen.filter((p) => Number(p.articuloDestacado) !== 1);
        return [...marcados, ...resto].slice(0, limit);
    },

    async getHome(limitDestacados = 10) {
        const [rubrosRaw, productos] = await Promise.all([this.getRubros().catch(() => []), this.getProductos().catch(() => [])]);

        return {
            rubros: this.armarRubros(rubrosRaw, productos),
            destacados: this.armarDestacados(productos, limitDestacados),
            totalProductos: productos.length
        };
    }
};
