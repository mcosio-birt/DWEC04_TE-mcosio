/*
 * ui.js
 * Funciones de interfaz compartidas por las tres páginas:
 * crear elementos, indicador de carga, mensajes de error y tarjetas de obra.
 */

/** Crea un elemento HTML con clase y texto (el texto nunca se interpreta como HTML). */
function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined && texto !== null) elemento.textContent = texto;
    return elemento;
}

/** Muestra un spinner dentro del contenedor mientras se espera a la API. */
function mostrarCargando(contenedor, mensaje) {
    contenedor.innerHTML = '';
    const caja = crearElemento('div', 'cargando');
    caja.appendChild(crearElemento('div', 'spinner'));
    caja.appendChild(crearElemento('p', null, mensaje || 'Cargando obras...'));
    contenedor.appendChild(caja);
}

/** Cambia el texto del indicador de carga (por ejemplo, para mostrar el progreso). */
function actualizarCargando(contenedor, mensaje) {
    const texto = contenedor.querySelector('.cargando p');
    if (texto) texto.textContent = mensaje;
}

/** Muestra un mensaje de error y, si se indica, un botón para reintentar. */
function mostrarError(contenedor, mensaje, funcionReintentar) {
    contenedor.innerHTML = '';
    const caja = crearElemento('div', 'error');
    caja.appendChild(crearElemento('p', 'error-titulo', 'No se han podido cargar los datos'));
    caja.appendChild(crearElemento('p', null, mensaje));

    if (funcionReintentar) {
        const boton = crearElemento('button', 'boton', 'Reintentar');
        boton.addEventListener('click', funcionReintentar);
        caja.appendChild(boton);
    }
    contenedor.appendChild(caja);
}

/** Convierte un año en siglo con números romanos: 1849 -> "s. XIX", -500 -> "s. V a. C." */
function textoSiglo(anio) {
    if (anio === null || anio === undefined) return 'Sin fecha';
    const numero = Math.floor(Math.abs(anio) / 100) + 1;
    return 's. ' + aRomano(numero) + (anio < 0 ? ' a. C.' : '');
}

function aRomano(numero) {
    const valores = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
        [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let resultado = '';
    for (const [valor, letra] of valores) {
        while (numero >= valor) {
            resultado += letra;
            numero -= valor;
        }
    }
    return resultado;
}

/** Formatea números grandes con separador de miles: 133375 -> "133.375" */
function formatearNumero(numero) {
    return Number(numero).toLocaleString('es-ES');
}

/**
 * Crea la tarjeta de una obra con sus datos clave (KPIs).
 * - rutaDetalle: ruta a detalle.html desde la página actual.
 * - posicion: número en el ranking (opcional).
 */
function crearTarjetaObra(obra, rutaDetalle, posicion) {
    const enlace = crearElemento('a', 'tarjeta');
    enlace.href = rutaDetalle + '?id=' + obra.id;

    const figura = crearElemento('div', 'tarjeta-imagen');
    figura.appendChild(crearImagenObra(obra));

    if (posicion) {
        figura.appendChild(crearElemento('span', 'tarjeta-posicion', '#' + posicion));
    }
    enlace.appendChild(figura);

    const cuerpo = crearElemento('div', 'tarjeta-cuerpo');
    cuerpo.appendChild(crearElemento('h3', null, obra.titulo));
    cuerpo.appendChild(crearElemento('p', 'tarjeta-artista', obra.artista || 'Artista desconocido'));

    // Indicadores clave de cada obra
    const datos = crearElemento('dl', 'tarjeta-datos');
    agregarDato(datos, 'Fecha', obra.fecha);
    agregarDato(datos, 'Siglo', textoSiglo(obra.anio));
    agregarDato(datos, 'Tipo', obra.tipo || '—');
    agregarDato(datos, 'Cultura', obra.cultura || '—');
    cuerpo.appendChild(datos);

    const etiquetas = crearElemento('div', 'etiquetas');
    if (obra.departamento) etiquetas.appendChild(crearElemento('span', 'etiqueta', obra.departamento));
    if (obra.enSala) etiquetas.appendChild(crearElemento('span', 'etiqueta etiqueta-roja', 'En sala'));
    cuerpo.appendChild(etiquetas);

    enlace.appendChild(cuerpo);
    return enlace;
}

/** Crea la imagen de una obra. Si no hay foto o no carga, muestra "Sin imagen". */
function crearImagenObra(obra) {
    const imagen = document.createElement('img');
    imagen.alt = obra.titulo;
    imagen.loading = 'lazy';
    imagen.addEventListener('error', () => { imagen.src = IMAGEN_VACIA; }, { once: true });
    imagen.src = obra.imagen || IMAGEN_VACIA;
    return imagen;
}

function agregarDato(lista, nombre, valor) {
    lista.appendChild(crearElemento('dt', null, nombre));
    lista.appendChild(crearElemento('dd', null, valor));
}
