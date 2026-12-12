// ===== Funciones comunes a todas las paginas =====
const CONFIG_OK = !CONFIG.SUPABASE_URL.includes("TU-PROYECTO") && !CONFIG.SUPABASE_ANON_KEY.includes("TU_ANON");
const db = CONFIG_OK ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY) : null;
const DEMO = !db; // modo demostracion: Supabase aun no esta configurado

const VERSION = "4.0";
let SESION = null, ROL = null, _lista = null, ERROR_DB = null;
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

const ICON = {
  tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.3 2.3 1.7 4 4 4.2v3.2c-1.5 0-2.9-.5-4-1.3v6.3a6.1 6.1 0 1 1-6.1-6.1c.3 0 .7 0 1 .1v3.3a2.9 2.9 0 1 0 1.9 2.7V3h3.2z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.6 22v-8.2h2.8l.5-3.4h-3.3V8.2c0-1 .4-1.8 1.9-1.8H17V3.3C16.700 3.300 15.700 3.200 14.600 3.200c-2.600 0-4.300 1.600-4.300 4.400v2.800H7.400v3.400h2.900V22h3.300z"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.100L2 22l5-1.300A10 10 0 1 0 12 2zm0 18.200c-1.500 0-3-.4-4.200-1.200l-.3-.2-2.900.8.8-2.800-.2-.3A8.200 8.200 0 1 1 12 20.200zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.100-.6.800-.8 1-.3.200-.6.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.800-1.300.1-.2 0-.3 0-.5l-.8-1.900c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.900 11.900 0 0 0 4.600 4c1.700.7 2.400.8 3.200.7.500-.1 1.500-.6 1.700-1.200s.2-1.100.2-1.200-.2-.2-.5-.4z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2zm-8-2a3 3 0 0 1 6 0v2H9V7z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>',
};

// Carga la sesion y el rol una sola vez
function prepararSesion() {
  if (_lista) return _lista;
  _lista = (async () => {
    if (!db) return null;
    const { data: { session } } = await db.auth.getSession();
    SESION = session;
    if (session) {
      ROL = await obtenerRol(session.user.id);
      if (!ROL) ERROR_DB = ERROR_DB || { tabla: "perfiles", mensaje: "tu cuenta no tiene perfil; ejecuta 01_esquema.sql en Supabase" };
    }
    return session;
  })();
  return _lista;
}

// Paginas protegidas: sin sesion se manda al login y luego se vuelve a la pagina pedida
async function exigirSesion() {
  if (DEMO) return true;
  const s = await prepararSesion();
  if (s) return true;
  const destino = location.pathname.split("/").pop() + location.hash;
  location.replace("login.html?next=" + encodeURIComponent(destino));
  return false;
}

// ---------- utilidades ----------
function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Imagenes: las locales se usan directo; las de Storage (bucket privado) se firman despues
function imgAttrs(ruta) {
  if (!ruta) return `src="${PIXEL}"`;
  if (/^(https?:)?\/\//.test(ruta) || ruta.startsWith("img/") || ruta.startsWith("carga-inicial/")) return `src="${esc(ruta)}"`;
  return `src="${PIXEL}" data-ruta="${esc(ruta)}"`;
}
async function firmarImagenes(raiz = document) {
  if (!db) return;
  const imgs = [...raiz.querySelectorAll("img[data-ruta]:not([data-listo])")];
  if (!imgs.length) return;
  const rutas = [...new Set(imgs.map((i) => i.dataset.ruta))];
  const { data, error } = await db.storage.from(CONFIG.BUCKET).createSignedUrls(rutas, 3600);
  if (error || !data) return;
  const mapa = {};
  data.forEach((d) => { if (d.signedUrl) mapa[d.path] = d.signedUrl; });
  imgs.forEach((i) => { const u = mapa[i.dataset.ruta]; if (u) { i.src = u; i.dataset.listo = "1"; } });
}
function pintar(el, html) {
  el.innerHTML = html;
  firmarImagenes(el);
  activarReveal(el);
}

// ---------- animaciones suaves al hacer scroll (se desactivan con "reducir movimiento") ----------
document.documentElement.classList.add("js");
let _io = null;
function activarReveal(raiz = document) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  _io = _io || new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visible"); _io.unobserve(e.target); }
  }), { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
  raiz.querySelectorAll(".tarjeta-evento, .tarjeta-integrante, .rejilla-galeria figure, .encabezado-seccion, .tarjeta-contacto, .aviso-limitado").forEach((el) => {
    if (!el.classList.contains("reveal")) { el.classList.add("reveal"); _io.observe(el); }
  });
}
function linkWhatsApp() {
  return "https://wa.me/" + CONFIG.WHATSAPP + "?text=" + encodeURIComponent(CONFIG.MENSAJE);
}
function partesFecha(f) {
  const o = {};
  new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "America/Lima" })
    .formatToParts(new Date(f)).forEach((p) => (o[p.type] = p.value));
  return o;
}
function rangoFechas(f1, f2) {
  const a = partesFecha(f1);
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!f2) return `${mayus(a.weekday)} ${a.day} de ${a.month} de ${a.year}`;
  const b = partesFecha(f2);
  if (a.day === b.day && a.month === b.month && a.year === b.year) return `${mayus(a.weekday)} ${a.day} de ${a.month} de ${a.year}`;
  if (a.month === b.month && a.year === b.year) return `${a.day} al ${b.day} de ${a.month} de ${a.year}`;
  return `${a.day} de ${a.month} al ${b.day} de ${b.month} de ${b.year}`;
}
function esPasado(e) {
  const fin = new Date(e.fecha_fin || e.fecha);
  return fin.getTime() + 24 * 3600 * 1000 < Date.now();
}
function mostrarMensaje(el, tipo, texto) {
  el.className = "mensaje " + tipo;
  el.textContent = texto;
  el.classList.remove("oculto");
}

// ---------- datos (Supabase; en modo demostracion, contenido de ejemplo) ----------
async function traer(tabla, columna, ascendente) {
  if (DEMO) return RESPALDO[tabla];
  let q = db.from(tabla).select("*");
  if (columna) q = q.order(columna, { ascending: ascendente });
  const { data, error } = await q;
  if (error) { console.error(tabla, error); ERROR_DB = ERROR_DB || { tabla, mensaje: error.message }; return []; }
  return data;
}
// Si la base de datos no responde, se avisa en pantalla (antes fallaba en silencio)
function mostrarErrorDB() {
  if (!ERROR_DB || document.getElementById("error-db")) return;
  const caja = document.createElement("div");
  caja.id = "error-db";
  caja.className = "contenedor";
  caja.innerHTML = `<div class="mensaje error" role="alert" style="margin:18px 0"><strong>No se pudo leer la base de datos</strong> (tabla “${esc(ERROR_DB.tabla)}”: ${esc(ERROR_DB.mensaje)}).<br>
    Revisa que ejecutaste los SQL en Supabase (01_esquema.sql y 02_datos_iniciales.sql) y que la URL y la clave de <code>js/config.js</code> son las de tu proyecto.</div>`;
  (document.querySelector("main") || document.body).prepend(caja);
}
const traerEventos = () => traer("eventos", "fecha", true);
const traerGaleria = () => traer("galeria", "creado_en", false);
function ordenarIntegrantes(lista) {
  return [...lista].sort((a, b) =>
    (b.cargo === "Director") - (a.cargo === "Director") ||
    String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
}
async function traerIntegrantes() { return ordenarIntegrantes(await traer("integrantes")); }

function selloFecha(f) {
  const p = {};
  new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" }).formatToParts(new Date(f)).forEach((x) => (p[x.type] = x.value));
  return `<span class="sello"><b>${esc(p.day)}</b>${esc(String(p.month).replace(".", ""))}</span>`;
}
function htmlAvisoLimitado(texto) {
  return `<div class="aviso-limitado"><span class="candado-grande">${ICON.lock}</span>
    <div><strong>Estás viendo una selección</strong><p>${texto}</p></div>
    <a class="btn btn-dorado btn-chico" href="login.html">Ingresar o crear cuenta</a></div>`;
}

// ---------- piezas de HTML ----------
function htmlEvento(e) {
  return `<article class="tarjeta-evento ${esPasado(e) ? "pasado" : ""}">
    ${e.flyer_ruta ? `<div class="flyer-caja"><img class="flyer" ${imgAttrs(e.flyer_ruta)} alt="Flyer: ${esc(e.titulo)}" data-zoom loading="lazy">${selloFecha(e.fecha)}</div>` : ""}
    <div class="cuerpo">
      <span class="fecha-chip">${esc(rangoFechas(e.fecha, e.fecha_fin))}</span>
      <h3>${esc(e.titulo)}</h3>
      ${e.lugar ? `<span class="lugar">📍 ${esc(e.lugar)}</span>` : ""}
      ${e.descripcion ? `<p>${esc(e.descripcion)}</p>` : ""}
    </div></article>`;
}
function htmlFoto(f) {
  return `<figure><img ${imgAttrs(f.archivo_ruta)} alt="${esc(f.titulo || "Foto de la banda Son del Valle")}" data-zoom loading="lazy">
    ${f.titulo ? `<figcaption>${esc(f.titulo)}</figcaption>` : ""}</figure>`;
}
function htmlIntegrante(i) {
  return `<article class="tarjeta-integrante">
    ${i.foto_ruta ? `<img ${imgAttrs(i.foto_ruta)} alt="${esc(i.nombre)}" data-zoom loading="lazy">`
                  : `<div class="sin-foto" aria-hidden="true">${esc((i.nombre || "?").charAt(0).toUpperCase())}</div>`}
    <div class="cuerpo"><h3>${esc(i.nombre)}</h3>
      ${i.cargo ? `<div class="cargo">${esc(i.cargo)}</div>` : ""}
      ${i.instrumento ? `<div class="instrumento">${esc(i.instrumento)}</div>` : ""}
    </div></article>`;
}
function htmlRedes() {
  return `<a href="${esc(CONFIG.TIKTOK)}" target="_blank" rel="noopener" aria-label="TikTok de Son del Valle">${ICON.tiktok}<span>TikTok</span></a>
    <a href="${esc(CONFIG.FACEBOOK)}" target="_blank" rel="noopener" aria-label="Facebook de Son del Valle">${ICON.facebook}<span>Facebook</span></a>
    <a href="${linkWhatsApp()}" target="_blank" rel="noopener" aria-label="WhatsApp del director">${ICON.whatsapp}<span>WhatsApp</span></a>`;
}

// ---------- visor de imagenes (lightbox) ----------
document.addEventListener("click", (ev) => {
  const img = ev.target.closest("img[data-zoom]");
  if (!img || img.src === PIXEL) return;
  const visor = document.createElement("div");
  visor.className = "visor";
  visor.innerHTML = `<button aria-label="Cerrar">✕</button><img src="${esc(img.src)}" alt="${esc(img.alt)}">`;
  visor.addEventListener("click", () => visor.remove());
  document.body.appendChild(visor);
});

document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") document.querySelector(".visor")?.remove(); });

// ---------- encabezado, pie y boton de WhatsApp ----------
const NAV = [
  ["Inicio", "index.html", false],
  ["Eventos", "banda.html#eventos", false],
  ["Galería", "banda.html#galeria", false],
  ["Integrantes", "banda.html#integrantes", false],
];
function liNav([txt, destino, bloqueado]) {
  const cerrado = bloqueado && !DEMO;
  const href = cerrado ? "login.html?next=" + encodeURIComponent(destino) : destino;
  return `<li><a data-nav="${destino}" data-bloq="${bloqueado ? 1 : 0}" href="${href}">${txt}${cerrado ? `<span class="candado" title="Requiere iniciar sesión">${ICON.lock}</span>` : ""}</a></li>`;
}
function marcarActivo() {
  const actual = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("a[data-nav]").forEach((a) => {
    const [archivo, hash] = a.dataset.nav.split("#");
    const activo = archivo === actual && (!hash || "#" + hash === (location.hash || "#eventos"));
    a.classList.toggle("activo", activo);
  });
}
function pintarLayout() {
  document.getElementById("cabecera").innerHTML = `
    ${DEMO ? '<div class="aviso-demo">Modo demostración: Supabase aún no está configurado (js/config.js). Se muestra contenido de ejemplo.</div>' : ""}
    <header class="cabecera"><div class="contenedor barra">
      <a class="marca" href="index.html" aria-label="Son del Valle - Inicio">
        <img class="logo-sv" src="img/logo.png" alt="Son del Valle">
        <span class="marca-texto"><strong class="nombre-script">Son del Valle</strong><small>Banda Orquesta</small></span></a>
      <button class="btn-menu" id="btn-menu" aria-label="Abrir menú" aria-expanded="false">${ICON.menu}</button>
      <nav class="menu" id="menu" aria-label="Principal">
        <ul>${NAV.map(liNav).join("")}</ul>
        <div class="menu-acciones" id="menu-acciones"><a class="btn btn-dorado btn-chico" href="login.html">Ingresar</a></div>
      </nav></div></header>`;
  document.getElementById("pie").innerHTML = `
    <footer class="pie"><div class="contenedor pie-rejilla">
      <div><div class="marca pie-marca"><img class="logo-sv" src="img/logo.png" alt="Son del Valle"><span class="marca-texto"><strong class="nombre-script">Son del Valle</strong><small>Banda Orquesta</small></span></div>
        <p>Banda Orquesta de Quillabamba, Cusco. Música en vivo para festividades, comparsas y celebraciones. ¡Solo para ti!</p></div>
      <div><h4>Navegación</h4><ul class="pie-lista">
        <li><a href="index.html">Inicio</a></li>
        <li><a href="banda.html#eventos">Eventos</a></li>
        <li><a href="banda.html#galeria">Galería</a></li>
        <li><a href="banda.html#integrantes">Integrantes</a></li></ul></div>
      <div><h4>Síguenos</h4><div class="redes redes-pie">${htmlRedes()}</div>
        <p class="pie-contacto">Contrataciones: <a href="${linkWhatsApp()}" target="_blank" rel="noopener">${esc(CONFIG.WHATSAPP_VISIBLE)}</a></p></div>
    </div><div class="pie-fin"><div class="contenedor">© 2026 Son del Valle · Quillabamba, Cusco · Proyecto académico · <span class="version">Versión ${VERSION}</span></div></div></footer>
    <a class="wa-flotante" href="${linkWhatsApp()}" target="_blank" rel="noopener" aria-label="Contáctanos por WhatsApp">${ICON.whatsapp}<span>Contáctanos</span></a>`;
  const btn = document.getElementById("btn-menu");
  btn.addEventListener("click", () => {
    const abierto = document.getElementById("menu").classList.toggle("abierto");
    btn.setAttribute("aria-expanded", abierto);
  });
  document.querySelectorAll("[data-wa]").forEach((a) => { a.href = linkWhatsApp(); a.target = "_blank"; a.rel = "noopener"; });
  document.querySelectorAll("[data-redes]").forEach((d) => (d.innerHTML = htmlRedes()));
  marcarActivo();
  activarReveal(document);
  const cab = document.querySelector(".cabecera");
  const alScroll = () => cab.classList.toggle("compacta", window.scrollY > 24);
  window.addEventListener("scroll", alScroll, { passive: true });
  alScroll();
}

// asegurar_perfil() crea el perfil si faltaba y devuelve el rol REAL ('cliente' o 'admin').
// Si esa funcion aun no existe en la base, se lee el rol directamente de la tabla perfiles.
async function obtenerRol(uid) {
  const r = await db.rpc("asegurar_perfil");
  if (!r.error && r.data) return r.data;
  const { data } = await db.from("perfiles").select("rol").eq("id", uid).single();
  return data ? data.rol : null;
}
const nombreRol = (rol) => (rol === "admin" ? "Administrador" : "Usuario");

// Con sesion: se desbloquea el menu y aparecen "Mi panel / Panel admin" y "Salir"
async function actualizarSesion() {
  if (!db) return;
  const session = await prepararSesion();
  if (!session) return;
  document.querySelectorAll('a[data-bloq="1"]').forEach((a) => {
    a.href = a.dataset.nav;
    a.querySelector(".candado")?.remove();
  });
  const esAdmin = ROL === "admin";
  document.getElementById("menu-acciones").innerHTML = `
    <span class="rol-pill ${esAdmin ? "admin" : "cliente"}" title="Tipo de cuenta">${nombreRol(ROL)}</span>
    <a class="btn btn-borde btn-chico" href="${esAdmin ? "admin.html" : "panel.html"}">${esAdmin ? "Panel admin" : "Mi panel"}</a>
    <button class="btn btn-dorado btn-chico" id="salir" type="button">Salir</button>`;
  document.getElementById("salir").addEventListener("click", async () => {
    await db.auth.signOut();
    location.href = "index.html";
  });
  document.dispatchEvent(new CustomEvent("sesionlista"));
}

window.addEventListener("hashchange", marcarActivo);
document.addEventListener("DOMContentLoaded", () => { pintarLayout(); actualizarSesion(); });
