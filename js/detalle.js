/*
 * detalle.js
 * Visualización de datos: ficha de la obra elegida en el Resumen y
 * gráfico interactivo con las obras de su mismo artista.
 */

const COLOR_BARRA = '#c9a46a';
const OBRAS_RELACIONADAS = 16;   // máximo de obras que se piden para el gráfico
const COLOR_BARRA_ACTUAL = '#7a1f2b';

const ficha = document.getElementById('ficha');
const seccionGrafico = document.getElementById('seccion-grafico');
const obrasGrupo = document.getElementById('obras-grupo');
const botonesModo = document.querySelectorAll('.interruptor button');

let obraActual = null;
let obrasRelacionadas = [];
let modoActual = 'decada';  // 'decada' o 'tipo'
let grafico = null;         // instancia de Chart.js
let grupos = [];            // [{ etiqueta, obras: [...] }] que se están mostrando

/** Clave del grupo de una obra según el modo elegido. */
function grupoDeObra(obra, modo) {
    if (modo === 'tipo') {
        return obra.tipo || 'Sin clasificar';
    }
    if (obra.anio === null || obra.anio === undefined) {
        return 'Sin fecha';
    }
    const decada = Math.floor(obra.anio / 10) * 10;
    return decada < 0 ? 'Década de ' + Math.abs(decada) + ' a. C.' : 'Década de ' + decada;
}

/** Agrupa las obras y devuelve los grupos ordenados. */
function agruparObras(obras, modo) {
    const mapa = new Map();
    obras.forEach(obra => {
        const clave = grupoDeObra(obra, modo);
        if (!mapa.has(clave)) mapa.set(clave, []);
        mapa.get(clave).push(obra);
    });

    const resultado = [...mapa.entries()].map(([etiqueta, lista]) => ({ etiqueta, obras: lista }));

    if (modo === 'decada') {
        // Orden cronológico; "Sin fecha" al final
        resultado.sort((a, b) => numeroDecada(a.etiqueta) - numeroDecada(b.etiqueta));
    } else {
        // Por tipo: de más a menos obras
        resultado.sort((a, b) => b.obras.length - a.obras.length);
    }
    return resultado;
}

function numeroDecada(etiqueta) {
    const numero = parseInt(etiqueta.replace('Década de ', ''), 10);
    if (isNaN(numero)) return Infinity;           // "Sin fecha" va al final
    return etiqueta.includes('a. C.') ? -numero : numero;
}

/** Dibuja (o redibuja) el gráfico de barras. */
function pintarGrafico() {
    if (typeof Chart === 'undefined') {
        mostrarError(obrasGrupo, 'No se ha podido cargar la librería de gráficos (Chart.js). Comprueba tu conexión.');
        return;
    }
    grupos = agruparObras(obrasRelacionadas, modoActual);
    const grupoActual = grupoDeObra(obraActual, modoActual);

    if (grafico) {
        grafico.destroy();
    }

    grafico = new Chart(document.getElementById('grafico'), {
        type: 'bar',
        data: {
            labels: grupos.map(g => g.etiqueta),
            datasets: [{
                label: 'Obras',
                data: grupos.map(g => g.obras.length),
                backgroundColor: grupos.map(g => g.etiqueta === grupoActual ? COLOR_BARRA_ACTUAL : COLOR_BARRA),
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: contexto => {
                            const n = contexto.raw;
                            return n + (n === 1 ? ' obra' : ' obras') + ' · pulsa para verlas';
                        }
                    }
                }
            },
            scales: {
                y: { beginAtZero: true, ticks: { precision: 0 } }
            },
            // Clic en una barra: mostramos las obras de ese grupo
            onClick: (evento, elementos) => {
                if (elementos.length > 0) {
                    mostrarObrasDelGrupo(grupos[elementos[0].index]);
                }
            },
            // Cursor de mano al pasar por encima de una barra
            onHover: (evento, elementos) => {
                evento.native.target.style.cursor = elementos.length ? 'pointer' : 'default';
            }
        }
    });

    // Al cambiar de modo, mostramos por defecto el grupo de la obra actual
    const grupoInicial = grupos.find(g => g.etiqueta === grupoActual);
    if (grupoInicial) mostrarObrasDelGrupo(grupoInicial);
}

/** Lista debajo del gráfico las obras del grupo pulsado. */
function mostrarObrasDelGrupo(grupo) {
    obrasGrupo.innerHTML = '';
    const total = grupo.obras.length;
    obrasGrupo.appendChild(crearElemento('h3', null,
        grupo.etiqueta + ' · ' + total + (total === 1 ? ' obra' : ' obras')));

    const rejilla = crearElemento('div', 'rejilla rejilla-pequena');
    grupo.obras.forEach(obra => rejilla.appendChild(crearTarjetaObra(obra, 'detalle.html')));
    obrasGrupo.appendChild(rejilla);
}

/** Pinta la ficha de la obra. */
function pintarFicha(obra) {
    document.title = 'El Met a un clic · ' + obra.titulo;
    ficha.innerHTML = '';
    ficha.className = 'ficha';

    ficha.appendChild(crearImagenObra(obra));

    const texto = crearElemento('div', 'ficha-texto');
    texto.appendChild(crearElemento('h1', null, obra.titulo));
    texto.appendChild(crearElemento('p', 'tarjeta-artista', obra.artista || 'Artista desconocido'));
    if (obra.artistaBio) texto.appendChild(crearElemento('p', 'nota', obra.artistaBio));

    const datos = crearElemento('dl', 'tarjeta-datos');
    agregarDato(datos, 'Fecha', obra.fecha);
    agregarDato(datos, 'Siglo', textoSiglo(obra.anio));
    agregarDato(datos, 'Tipo', obra.tipo || '—');
    agregarDato(datos, 'Técnica', obra.tecnica || '—');
    agregarDato(datos, 'Medidas', obra.medidas || '—');
    agregarDato(datos, 'Cultura', obra.cultura || '—');
    agregarDato(datos, 'Departamento', obra.departamento || '—');
    agregarDato(datos, 'Ubicación', obra.sala ? 'Sala ' + obra.sala : 'No expuesta ahora');
    agregarDato(datos, 'Procedencia', obra.procedencia || '—');
    texto.appendChild(datos);

    const etiquetas = crearElemento('div', 'etiquetas');
    if (obra.dominioPublico) etiquetas.appendChild(crearElemento('span', 'etiqueta etiqueta-verde', 'Dominio público'));
    if (obra.enSala) etiquetas.appendChild(crearElemento('span', 'etiqueta etiqueta-roja', 'Expuesta en sala'));
    texto.appendChild(etiquetas);

    if (obra.enlaceMet) {
        const enlace = crearElemento('a', 'boton boton-secundario enlace-met', 'Ver en la web del Met');
        enlace.href = obra.enlaceMet;
        enlace.target = '_blank';
        enlace.rel = 'noopener';
        texto.appendChild(enlace);
    }

    ficha.appendChild(texto);
}

/** Carga la obra y después sus obras relacionadas. */
async function cargarDetalle() {
    const id = new URLSearchParams(window.location.search).get('id');

    if (!id) {
        mostrarError(ficha, 'No se ha indicado ninguna obra. Vuelve al ranking y elige una.');
        return;
    }

    mostrarCargando(ficha, 'Cargando la ficha de la obra...');
    seccionGrafico.classList.add('oculto');

    try {
        obraActual = await obtenerObra(id);
        pintarFicha(obraActual);
    } catch (error) {
        mostrarError(ficha, error.message, cargarDetalle);
        return;
    }

    // Comparamos con las obras del mismo artista; si no se conoce, con las de su misma cultura
    const busqueda = obraActual.artista || obraActual.cultura;
    if (!busqueda) return;  // nada con lo que comparar

    seccionGrafico.classList.remove('oculto');
    document.getElementById('titulo-grafico').textContent = obraActual.artista
        ? 'Obras de ' + obraActual.artista + ' en el Met'
        : 'Obras de la misma cultura (' + obraActual.cultura + ')';
    mostrarCargando(obrasGrupo, 'Cargando obras relacionadas...');

    try {
        const respuesta = await obtenerObrasDeArtista(busqueda, OBRAS_RELACIONADAS, (hechas, total) =>
            actualizarCargando(obrasGrupo, 'Cargando obras relacionadas... ' + hechas + ' / ' + total));

        // La búsqueda del Met también encuentra coincidencias parecidas: nos quedamos con las del mismo artista
        obrasRelacionadas = obraActual.artista
            ? respuesta.obras.filter(obra => obra.artista === obraActual.artista)
            : respuesta.obras;

        // Nos aseguramos de que la obra actual también cuenta en el gráfico
        if (!obrasRelacionadas.some(obra => obra.id === obraActual.id)) {
            obrasRelacionadas.push(obraActual);
        }

        const total = respuesta.total;
        document.getElementById('subtitulo-grafico').textContent = total > OBRAS_RELACIONADAS
            ? 'Se analizan ' + obrasRelacionadas.length + ' obras de los ' + formatearNumero(total) + ' resultados'
            : obrasRelacionadas.length + (obrasRelacionadas.length === 1 ? ' obra' : ' obras') + ' en la colección';

        pintarGrafico();
    } catch (error) {
        mostrarError(obrasGrupo, error.message, cargarDetalle);
    }
}

// Eventos: cambiar el modo de agrupación del gráfico
botonesModo.forEach(boton => {
    boton.addEventListener('click', () => {
        botonesModo.forEach(b => b.classList.remove('activo'));
        boton.classList.add('activo');
        modoActual = boton.dataset.modo;
        if (obrasRelacionadas.length > 0) pintarGrafico();
    });
});

cargarDetalle();
