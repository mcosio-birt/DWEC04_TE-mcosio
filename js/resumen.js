/*
 * resumen.js
 * Página principal: ranking de obras destacadas del Met con sus indicadores (KPIs).
 * Solo se muestran obras con imagen; el botón "Cargar más" añade las siguientes.
 */

const OBRAS_POR_TANDA = 12;   // IDs que se piden en cada tanda
const MINIMO_CON_IMAGEN = 6;  // si una tanda trae menos obras con imagen, se pide otra más

let siguienteId = 0;         // posición en la lista de destacadas desde la que seguir pidiendo
let totalDestacadas = null;
let obrasCargadas = [];      // todas las obras mostradas, con su posición en el ranking

const listado = document.getElementById('listado');
const estadoCarga = document.getElementById('estado-carga');
const selectOrden = document.getElementById('orden');
const botonMas = document.getElementById('cargar-mas');

/**
 * Pide la siguiente tanda de obras destacadas.
 * Como algunas obras no tienen imagen, si llegan muy pocas se pide otra tanda
 * (como mucho 2, para no superar el límite de peticiones del Met).
 */
async function cargarTanda() {
    botonMas.disabled = true;
    mostrarCargando(estadoCarga, 'Cargando obras del Met...');

    try {
        const nuevas = [];
        let intentos = 0;

        while (nuevas.length < MINIMO_CON_IMAGEN && intentos < 2) {
            const busqueda = await buscarDestacadas(siguienteId, OBRAS_POR_TANDA);
            totalDestacadas = busqueda.total;
            siguienteId += busqueda.ids.length;
            if (busqueda.ids.length === 0) break;   // no quedan más

            const obras = await obtenerVariasObras(busqueda.ids, (hechas, total) =>
                actualizarCargando(estadoCarga, 'Cargando obras del Met... ' + hechas + ' / ' + total));
            nuevas.push(...obras.filter(obra => obra.imagen));
            intentos++;
        }

        nuevas.forEach(obra => {
            obra.posicion = obrasCargadas.length + 1;
            obrasCargadas.push(obra);
        });

        estadoCarga.innerHTML = '';
        pintarRanking();
    } catch (error) {
        // Si falla, las obras ya cargadas siguen en pantalla y se puede reintentar
        mostrarError(estadoCarga, error.message, cargarTanda);
    }

    botonMas.disabled = totalDestacadas !== null && siguienteId >= totalDestacadas;
}

/** Pinta todas las obras cargadas aplicando el orden elegido. */
function pintarRanking() {
    const obras = ordenarObras([...obrasCargadas], selectOrden.value);

    listado.innerHTML = '';
    obras.forEach(obra => listado.appendChild(crearTarjetaObra(obra, 'pages/detalle.html', obra.posicion)));

    const enSala = obrasCargadas.filter(obra => obra.enSala).length;
    document.getElementById('resumen-cargadas').textContent =
        obrasCargadas.length + ' obras cargadas · ' + enSala + ' expuestas ahora en sala';
}

function ordenarObras(obras, criterio) {
    switch (criterio) {
        case 'antiguas':
            return obras.sort((a, b) => (a.anio ?? Infinity) - (b.anio ?? Infinity));
        case 'recientes':
            return obras.sort((a, b) => (b.anio ?? -Infinity) - (a.anio ?? -Infinity));
        case 'titulo':
            return obras.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
        default:
            return obras.sort((a, b) => a.posicion - b.posicion);
    }
}

/** KPIs globales. Si fallan, se quedan con "—" sin romper la página. */
async function cargarKpis() {
    try {
        const datos = await obtenerIndicadores();
        document.getElementById('kpi-total').textContent = formatearNumero(datos.totalColeccion);
        document.getElementById('kpi-destacadas').textContent = formatearNumero(datos.totalDestacadas);
        document.getElementById('kpi-en-sala').textContent = formatearNumero(datos.destacadasEnSala);
        document.getElementById('kpi-departamentos').textContent = datos.departamentos;
    } catch (error) {
        console.warn('No se han podido cargar los indicadores:', error.message);
    }
}

// Eventos
selectOrden.addEventListener('change', () => {
    if (obrasCargadas.length > 0) pintarRanking();
});
botonMas.addEventListener('click', cargarTanda);

// Inicio
cargarKpis();
cargarTanda();
