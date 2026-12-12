// ===== Eventos, Galeria e Integrantes =====
// Visitante: ve solo lo publico (la base de datos lo filtra con RLS). Usuario y admin: ven todo.
(async function () {
  const sesion = await prepararSesion();
  const logueado = DEMO || !!sesion;

  if (!logueado) {
    document.getElementById("aviso-sesion").innerHTML = htmlAvisoLimitado("Como visitante solo ves una selección. Inicia sesión para ver todos los eventos, todas las fotos y a todos los integrantes.");
    activarReveal(document.getElementById("aviso-sesion"));
  }

  const tabs = ["eventos", "galeria", "integrantes"];
  function mostrar() {
    const h = (location.hash || "#eventos").slice(1);
    const actual = tabs.includes(h) ? h : "eventos";
    tabs.forEach((n) => {
      document.getElementById("sec-" + n).classList.toggle("oculto", n !== actual);
      document.querySelector(`.tab[data-tab="${n}"]`).classList.toggle("activa", n === actual);
    });
    marcarActivo();
    activarReveal(document.getElementById("sec-" + actual));
  }
  window.addEventListener("hashchange", mostrar);
  mostrar();

  const [eventos, fotos, integrantes] = await Promise.all([traerEventos(), traerGaleria(), traerIntegrantes()]);
  mostrarErrorDB();

  const proximos = eventos.filter((e) => !esPasado(e));
  const pasados = eventos.filter(esPasado).reverse();
  pintar(document.getElementById("eventos-proximos"), proximos.length
    ? proximos.map(htmlEvento).join("") : '<p class="vacio">No hay eventos próximos por ahora. ¡Vuelve pronto!</p>');
  if (pasados.length) {
    pintar(document.getElementById("eventos-pasados"), pasados.map(htmlEvento).join(""));
    document.getElementById("bloque-pasados").classList.remove("oculto");
  }
  pintar(document.getElementById("galeria"), fotos.length ? fotos.map(htmlFoto).join("") : '<p class="vacio">Aún no hay fotos.</p>');
  pintar(document.getElementById("lista-integrantes"), integrantes.length
    ? integrantes.map(htmlIntegrante).join("") : '<p class="vacio">Aún no hay integrantes registrados.</p>');
})();
