// ===== Inicio de sesion y registro (Supabase Auth) =====
(async function () {
  const msg = document.getElementById("msg");
  const formIngreso = document.getElementById("form-ingreso");
  const formRegistro = document.getElementById("form-registro");
  const tabs = document.querySelectorAll(".pestanas button");

  // Pagina a la que volver despues de ingresar (solo paginas internas, nunca enlaces externos)
  const next = new URLSearchParams(location.search).get("next") || "";
  const nextSeguro = /^[a-z0-9-]+\.html(#[a-z]+)?$/i.test(next) ? next : "";

  if (DEMO) {
    mostrarMensaje(msg, "info", "Modo demostración: falta configurar Supabase en js/config.js para poder ingresar.");
    document.querySelectorAll("form button[type=submit]").forEach((b) => (b.disabled = true));
    return;
  }
  if (nextSeguro) mostrarMensaje(msg, "info", "Inicia sesión para ver este contenido.");

  async function irSegunRol(uid) {
    const rol = await obtenerRol(uid);
    if (nextSeguro && !(nextSeguro.startsWith("admin") && rol !== "admin")) return (location.href = nextSeguro);
    location.href = rol === "admin" ? "admin.html" : "panel.html";
  }

  const { data: { session } } = await db.auth.getSession();
  if (session) return irSegunRol(session.user.id);

  tabs.forEach((t) =>
    t.addEventListener("click", () => {
      tabs.forEach((x) => x.classList.toggle("activa", x === t));
      formIngreso.classList.toggle("oculto", t.dataset.tab !== "ingreso");
      formRegistro.classList.toggle("oculto", t.dataset.tab !== "registro");
      msg.classList.add("oculto");
    })
  );

  formIngreso.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = formIngreso.querySelector("button[type=submit]");
    btn.disabled = true;
    const { data, error } = await db.auth.signInWithPassword({
      email: document.getElementById("ing-correo").value.trim(),
      password: document.getElementById("ing-clave").value,
    });
    btn.disabled = false;
    if (error) return mostrarMensaje(msg, "error", "No se pudo ingresar: correo o contraseña incorrectos.");
    irSegunRol(data.user.id);
  });

  formRegistro.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const clave = document.getElementById("reg-clave").value;
    if (clave.length < 6) return mostrarMensaje(msg, "error", "La contraseña debe tener al menos 6 caracteres.");
    const btn = formRegistro.querySelector("button[type=submit]");
    btn.disabled = true;
    const { data, error } = await db.auth.signUp({
      email: document.getElementById("reg-correo").value.trim(),
      password: clave,
      options: { data: { nombre: document.getElementById("reg-nombre").value.trim() } },
    });
    btn.disabled = false;
    if (error) return mostrarMensaje(msg, "error", "No se pudo registrar: " + error.message);
    if (!data.session) return mostrarMensaje(msg, "ok", "Cuenta creada. Revisa tu correo para confirmarla y luego ingresa.");
    irSegunRol(data.user.id);
  });
})();
