// ===== Panel del usuario (rol "cliente") =====
// El usuario solo VE todo el contenido y CONTACTA a la banda. No puede agregar ni editar nada.
// Lo unico que puede hacer es cambiar la contrasena de su propia cuenta.
(async function () {
  const aviso = document.getElementById("aviso");
  if (!db) {
    aviso.classList.remove("oculto");
    return mostrarMensaje(document.getElementById("aviso-msg"), "info", "Falta configurar Supabase en js/config.js.");
  }
  if (!(await exigirSesion())) return;
  const session = SESION;
  document.getElementById("panel").classList.remove("oculto");

  // --- mi cuenta (solo lectura) ---
  const { data: perfil } = await db.from("perfiles").select("*").eq("id", session.user.id).single();
  const nombre = (perfil && perfil.nombre) || "";
  document.getElementById("saludo").textContent = "Hola, " + (nombre || "bienvenido");
  document.getElementById("pf-nombre").textContent = nombre || "Sin nombre";
  document.getElementById("pf-correo").textContent = session.user.email;
  const esAdmin = ROL === "admin";
  document.getElementById("pf-rol").textContent = nombreRol(ROL);
  document.getElementById("pf-rol").className = "insignia " + (esAdmin ? "admin" : "cliente");
  if (esAdmin) document.getElementById("enlace-admin").classList.remove("oculto");
  // Cuenta "admin..." que figura como Usuario: se explica como corregirlo
  if (!esAdmin && /^admin/i.test(session.user.email || "")) {
    mostrarMensaje(document.getElementById("aviso-rol"), "info", "Esta cuenta figura como Usuario. Si debe ser Administrador, ejecuta sql/04_hacer_admin.sql en el SQL Editor de Supabase, cierra sesión y vuelve a entrar.");
  }

  // --- cambiar contrasena ---
  const msgClave = document.getElementById("msg-clave");
  document.getElementById("form-clave").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const a = document.getElementById("cl-nueva").value, b = document.getElementById("cl-repetir").value;
    if (a.length < 6) return mostrarMensaje(msgClave, "error", "La contraseña debe tener al menos 6 caracteres.");
    if (a !== b) return mostrarMensaje(msgClave, "error", "Las contraseñas no coinciden.");
    const { error } = await db.auth.updateUser({ password: a });
    if (error) return mostrarMensaje(msgClave, "error", "No se pudo cambiar: " + error.message);
    ev.target.reset();
    mostrarMensaje(msgClave, "ok", "Contraseña actualizada.");
  });

  // --- todo el contenido, directamente en el panel ---
  const [eventos, fotos, integrantes] = await Promise.all([traerEventos(), traerGaleria(), traerIntegrantes()]);
  mostrarErrorDB();
  const proximos = eventos.filter((e) => !esPasado(e));
  const lista = proximos.length ? proximos : eventos.slice(-3);
  pintar(document.getElementById("panel-eventos"), lista.length
    ? lista.map(htmlEvento).join("") : '<p class="vacio">Todavía no hay eventos publicados.</p>');
  pintar(document.getElementById("panel-galeria"), fotos.length
    ? fotos.slice(0, 12).map(htmlFoto).join("") : '<p class="vacio">Todavía no hay fotos.</p>');
  pintar(document.getElementById("panel-integrantes"), integrantes.length
    ? integrantes.map(htmlIntegrante).join("") : '<p class="vacio">Todavía no hay integrantes registrados.</p>');
})();
