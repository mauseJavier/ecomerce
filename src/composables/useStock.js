import { ref } from 'vue';
import axios from 'axios';
import config from '@/config';

// El listado no trae el stock: se consulta por artículo y se guarda en caché.
// Ausente o <= 0 se interpreta como "sin stock" (mostrar Consultar).
export function useStock() {
    const stockPorId = ref({});

    function sumarStock(stocks) {
        if (!Array.isArray(stocks)) return 0;
        return stocks.reduce((acc, s) => acc + (Number(s.stock) || 0), 0);
    }

    async function cargarStocks(lista) {
        if (!Array.isArray(lista) || !lista.length) return;
        const pendientes = lista.filter((p) => p && stockPorId.value[p.id] === undefined);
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

    return { stockPorId, cargarStocks };
}
