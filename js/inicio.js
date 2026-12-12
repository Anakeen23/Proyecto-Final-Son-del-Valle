// ===== Inicio (pagina publica) =====
// El visitante ve una seleccion: solo lo que el admin marco como "publico" (lo filtra la base con RLS).
// Con sesion se ve todo. Esta pagina pide los datos con las mismas consultas en ambos casos.
(async function () {
  const sesion = await prepararSesion();
  const logueado = DEMO || !!sesion;
  const [eventos, fotos, integrantes] = await Promise.all([traerEventos(), traerGaleria(), traerIntegrantes()]);
  mostrarErrorDB();

  const proximos = eventos.filter((e) => !esPasado(e));
  const lista = (proximos.length ? proximos : eventos.slice(-3)).slice(0, 3);
  pintar(document.getElementById("lista-eventos"), lista.length
    ? lista.map(htmlEvento).join("") : '<p class="vacio">Pronto publicaremos nuevas fechas.</p>');
  pintar(document.getElementById("galeria-previa"), fotos.length
    ? fotos.slice(0, 6).map(htmlFoto).join("") : '<p class="vacio">Pronto subiremos fotos.</p>');
  pintar(document.getElementById("lista-integrantes"), integrantes.length
    ? integrantes.slice(0, 4).map(htmlIntegrante).join("") : '<p class="vacio">Pronto presentaremos a la banda.</p>');

  // Invitacion a iniciar sesion (solo visitantes)
  if (!logueado) {
    const aviso = document.createElement("div");
    aviso.className = "contenedor";
    aviso.innerHTML = htmlAvisoLimitado("Esta es una selección del contenido de la banda. Crea tu cuenta gratis o inicia sesión para ver todos los eventos, todas las fotos y a todos los integrantes.");
    aviso.style.cssText = "margin-top:-8px;padding-bottom:56px";
    document.getElementById("integrantes").after(aviso);
    activarReveal(aviso);
  }
})();
