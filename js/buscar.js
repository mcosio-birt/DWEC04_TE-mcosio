/*
 * buscar.js
 * Funcionalidad extra: búsqueda por texto en la API y filtros combinables
 * (departamento, siglo, tipo de obra, solo con imagen y expuestas en sala).
 */

const formulario = document.getElementById('form-busqueda');
const campoTexto = document.getElementById('texto');
const resultados = document.getElementById('resultados');
const contador = document.getElementById('contador');

const filtroDepartamento = document.getElementById('filtro-departamento');
const filtroSiglo = document.getElementById('filtro-siglo');
const filtroTipo = document.getElementById('filtro-tipo');
const filtroImagen = document.getElementById('filtro-imagen');
const filtroSala = document.getElementById('filtro-sala');

const OBRAS_POR_BUSQUEDA = 16;   // obras que se piden a la API en cada búsqueda

let obrasEncontradas = [];   // resultados de la API, sin filtrar
let totalEnApi = 0;

/** Número de siglo de un año (negativo para antes de Cristo). Sirve para ordenar y comparar. */
function numeroSiglo(anio) {
    if (anio === null || anio === undefined) return null;
    const siglo = Math.floor(Math.abs(anio) / 100) + 1;
    return anio < 0 ? -siglo : siglo;
}

/** Busca en la API y rellena los desplegables con los valores de los resultados. */
async function buscar() {
    const texto = campoTexto.value.trim();
    mostrarCargando(resultados, texto ? 'Buscando "' + texto + '"...' : 'Cargando obras destacadas...');
    contador.textContent = '';

    try {
        const respuesta = await buscarObras(texto, OBRAS_POR_BUSQUEDA, (hechas, total) =>
            actualizarCargando(resultados, 'Cargando obras... ' + hechas + ' / ' + total));
        obrasEncontradas = respuesta.obras;
        totalEnApi = respuesta.total;
    } catch (error) {
        obrasEncontradas = [];
        mostrarError(resultados, error.message, buscar);
        return;
    }

    rellenarFiltros();
    aplicarFiltros();
}

/** Crea las opciones de cada desplegable a partir de los datos recibidos. */
function rellenarFiltros() {
    const departamentos = valoresUnicos(obrasEncontradas.map(o => o.departamento));
    const tipos = valoresUnicos(obrasEncontradas.map(o => o.tipo));
    const siglos = [...new Set(obrasEncontradas.map(o => numeroSiglo(o.anio)).filter(s => s !== null))]
        .sort((a, b) => a - b);

    rellenarSelect(filtroDepartamento, departamentos.map(d => [d, d]));
    rellenarSelect(filtroTipo, tipos.map(t => [t, t]));
    // El texto del siglo se calcula con un año de ese siglo
    rellenarSelect(filtroSiglo, siglos.map(s => [String(s), textoSiglo(s > 0 ? (s - 1) * 100 : (s + 1) * 100 - 1)]));
}

function valoresUnicos(lista) {
    return [...new Set(lista.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}

function rellenarSelect(select, opciones) {
    select.innerHTML = '';
    select.appendChild(new Option('Todos', ''));
    opciones.forEach(([valor, texto]) => {
        const contar = obrasEncontradas.filter(o => valorDeObra(select, o) === valor).length;
        select.appendChild(new Option(texto + ' (' + contar + ')', valor));
    });
}

/** Valor de una obra para el filtro de un desplegable concreto. */
function valorDeObra(select, obra) {
    if (select === filtroDepartamento) return obra.departamento;
    if (select === filtroTipo) return obra.tipo;
    const siglo = numeroSiglo(obra.anio);
    return siglo === null ? null : String(siglo);
}

/** Aplica todos los filtros a la vez y vuelve a pintar los resultados. */
function aplicarFiltros() {
    const filtradas = obrasEncontradas.filter(obra =>
        (!filtroDepartamento.value || obra.departamento === filtroDepartamento.value) &&
        (!filtroTipo.value || obra.tipo === filtroTipo.value) &&
        (!filtroSiglo.value || valorDeObra(filtroSiglo, obra) === filtroSiglo.value) &&
        (!filtroImagen.checked || obra.imagen) &&
        (!filtroSala.checked || obra.enSala)
    );

    contador.textContent = filtradas.length + ' de ' + obrasEncontradas.length + ' obras cargadas'
        + (totalEnApi > obrasEncontradas.length
            ? ' (la búsqueda tiene ' + formatearNumero(totalEnApi) + ' resultados; se analizan los ' + obrasEncontradas.length + ' primeros)'
            : '');

    resultados.innerHTML = '';
    if (filtradas.length === 0) {
        resultados.appendChild(crearElemento('p', 'vacio', 'Ninguna obra cumple estos filtros. Prueba a quitar alguno.'));
        return;
    }
    filtradas.forEach(obra => resultados.appendChild(crearTarjetaObra(obra, 'detalle.html')));
}

function limpiarFiltros() {
    filtroDepartamento.value = '';
    filtroSiglo.value = '';
    filtroTipo.value = '';
    filtroImagen.checked = true;
    filtroSala.checked = false;
    aplicarFiltros();
}

// Eventos
formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    buscar();
});

[filtroDepartamento, filtroSiglo, filtroTipo, filtroImagen, filtroSala].forEach(filtro => {
    filtro.addEventListener('change', () => {
        if (obrasEncontradas.length > 0) aplicarFiltros();
    });
});

document.getElementById('limpiar').addEventListener('click', () => {
    if (obrasEncontradas.length > 0) limpiarFiltros();
});

// Al entrar, se muestran las obras destacadas para poder filtrar sin buscar nada
buscar();
