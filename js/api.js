/*
 * api.js
 * Capa de acceso a datos: todas las peticiones a la API de colecciones del
 * Metropolitan Museum of Art (https://metmuseum.github.io/) están aquí.
 * Las páginas nunca llaman a fetch directamente, solo a estas funciones.
 *
 * Cómo funciona la API del Met:
 *   1. La búsqueda (/v1.1/search) devuelve solo una lista de IDs: { total, objectIDs }.
 *   2. Los datos de cada obra se piden aparte: /v1/objects/{id}.
 * Por eso pedimos las obras en lotes pequeños y con pausas (el Met bloquea durante
 * un minuto si recibe demasiadas peticiones seguidas) y las guardamos en
 * sessionStorage para no volver a pedirlas.
 */

const API_BASE = 'https://collectionapi.metmuseum.org/public/collection/v1';
const PETICIONES_A_LA_VEZ = 4;    // peticiones en paralelo en cada lote
const PAUSA_ENTRE_LOTES = 300;   // milisegundos de espera entre lotes

/**
 * Hace una petición GET a la API y devuelve el JSON.
 * Lanza un error si la respuesta no es correcta.
 */
async function peticionApi(ruta) {
    let respuesta;
    try {
        respuesta = await fetch(API_BASE + ruta);
    } catch (error) {
        throw new Error('No hay conexión con la API del Met (puede que haya limitado las peticiones). Espera un minuto y vuelve a intentarlo.');
    }

    if (!respuesta.ok) {
        throw new Error('La API ha respondido con el código ' + respuesta.status);
    }
    return respuesta.json();
}

/** Convierte una obra tal como llega de la API en el objeto que usa la aplicación. */
function normalizarObra(datos) {
    return {
        id: datos.objectID,
        titulo: datos.title || 'Sin título',
        artista: datos.artistDisplayName || null,
        artistaBio: datos.artistDisplayBio || null,
        fecha: datos.objectDate || 'Sin fecha',
        anio: Number.isInteger(datos.objectBeginDate) ? datos.objectBeginDate : null,
        departamento: datos.department || null,
        tipo: datos.classification || datos.objectName || null,
        cultura: datos.culture || datos.country || null,
        tecnica: datos.medium || null,
        sala: datos.GalleryNumber || null,          // vacío si no está expuesta
        enSala: Boolean(datos.GalleryNumber),
        dominioPublico: Boolean(datos.isPublicDomain),
        imagen: datos.primaryImageSmall || null,
        medidas: datos.dimensions || null,
        procedencia: datos.creditLine || null,
        enlaceMet: datos.objectURL || null
    };
}

/** Ficha de una obra. Primero mira si ya está guardada en sessionStorage. */
async function obtenerObra(id) {
    const clave = 'met-obra-' + id;
    try {
        const guardada = sessionStorage.getItem(clave);
        if (guardada) return JSON.parse(guardada);
    } catch (e) { /* si sessionStorage no está disponible, seguimos sin caché */ }

    const obra = normalizarObra(await peticionApi('/objects/' + encodeURIComponent(id)));

    try {
        sessionStorage.setItem(clave, JSON.stringify(obra));
    } catch (e) { /* caché llena o no disponible: no pasa nada */ }
    return obra;
}

/** Espera unos milisegundos (para no saturar la API). */
function esperar(milisegundos) {
    return new Promise(resolver => setTimeout(resolver, milisegundos));
}

/**
 * Pide varias obras por su ID en lotes pequeños, con una pausa entre lotes.
 * Las que fallan se reintentan una vez al final; si siguen fallando, se descartan.
 * alAvanzar(hechas, total) sirve para mostrar el progreso.
 */
async function obtenerVariasObras(ids, alAvanzar) {
    const obras = [];
    let fallidas = [];

    for (let i = 0; i < ids.length; i += PETICIONES_A_LA_VEZ) {
        const lote = ids.slice(i, i + PETICIONES_A_LA_VEZ);
        const resultados = await Promise.all(lote.map(id => obtenerObra(id).catch(() => null)));

        resultados.forEach((obra, j) => obra ? obras.push(obra) : fallidas.push(lote[j]));
        if (alAvanzar) alAvanzar(Math.min(i + PETICIONES_A_LA_VEZ, ids.length), ids.length);
        if (i + PETICIONES_A_LA_VEZ < ids.length) await esperar(PAUSA_ENTRE_LOTES);
    }

    // Segundo intento para las que han fallado, de una en una
    if (fallidas.length > 0) {
        await esperar(1500);
        for (const id of fallidas) {
            const obra = await obtenerObra(id).catch(() => null);
            if (obra) obras.push(obra);
        }
    }

    // Si no ha llegado ninguna, avisamos con un error en lugar de mostrar una lista vacía
    if (ids.length > 0 && obras.length === 0) {
        throw new Error('El Met ha limitado las peticiones durante un momento. Espera un minuto y pulsa Reintentar.');
    }

    // Mantenemos el orden original de los IDs
    return obras.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** Búsqueda en la API: devuelve { total, ids }. 'parametros' es un objeto con los filtros. */
async function buscarIds(parametros) {
    const consulta = new URLSearchParams(parametros).toString();
    const respuesta = await peticionApi('.1/search?' + consulta);
    return {
        total: respuesta.total || 0,
        ids: respuesta.objectIDs || []
    };
}

/** IDs de las obras destacadas (highlights) del museo, desde la posición 'desde'. */
function buscarDestacadas(desde, cantidad) {
    return buscarIds({ isHighlight: true, hasImages: true, offset: desde, limit: cantidad });
}

/** Indicadores globales de la colección. */
async function obtenerIndicadores() {
    // Si ya los pedimos en esta sesión, no repetimos las peticiones
    try {
        const guardados = sessionStorage.getItem('met-indicadores');
        if (guardados) return JSON.parse(guardados);
    } catch (e) { /* sin caché */ }

    const [coleccion, destacadas, enSala, departamentos] = await Promise.all([
        buscarIds({ limit: 1 }),
        buscarIds({ isHighlight: true, limit: 1 }),
        buscarIds({ isHighlight: true, isOnView: true, limit: 1 }),
        peticionApi('/departments')
    ]);
    const indicadores = {
        totalColeccion: coleccion.total,
        totalDestacadas: destacadas.total,
        destacadasEnSala: enSala.total,
        departamentos: departamentos.departments.length
    };

    try {
        sessionStorage.setItem('met-indicadores', JSON.stringify(indicadores));
    } catch (e) { /* sin caché */ }
    return indicadores;
}

/** Obras de un artista (o de una cultura), como máximo 'cantidad'. */
async function obtenerObrasDeArtista(nombre, cantidad, alAvanzar) {
    const resultado = await buscarIds({ q: nombre, artistOrCulture: true, limit: cantidad });
    const obras = await obtenerVariasObras(resultado.ids, alAvanzar);
    return { total: resultado.total, obras };
}

/**
 * Búsqueda por texto libre. Si no hay texto, devuelve las obras destacadas.
 * Los filtros se aplican después en el navegador.
 */
async function buscarObras(texto, cantidad, alAvanzar) {
    const resultado = texto
        ? await buscarIds({ q: texto, hasImages: true, limit: cantidad })
        : await buscarDestacadas(0, cantidad);
    const obras = await obtenerVariasObras(resultado.ids, alAvanzar);
    return { total: resultado.total, obras };
}

// Imagen de reserva para obras sin foto (SVG incrustado, no depende de rutas)
const IMAGEN_VACIA = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">'
    + '<rect width="100%" height="100%" fill="#ece6da"/>'
    + '<text x="50%" y="50%" fill="#8a7f6e" font-family="Georgia" font-size="20" '
    + 'text-anchor="middle" dominant-baseline="middle">Imagen no disponible</text></svg>'
);
