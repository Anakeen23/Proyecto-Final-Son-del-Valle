// ===== Panel del administrador =====
// Solo entra quien tenga rol "admin". Aunque alguien intente saltarse esta pagina,
// las politicas RLS de Supabase impiden escribir datos a cualquier otro rol.
const $ = (id) => document.getElementById(id);
let sesion = null;

const nombreSeguro = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "-");
const aLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const esRutaStorage = (r) => r && !r.startsWith("img/") && !r.startsWith("carga-inicial/") && !/^https?:/.test(r);
const badgePub = (p) => `<br><span class="insignia chica ${p ? "pub" : "priv"}">${p ? "Público" : "Solo con sesión"}</span>`;
const CUENTAS = { eventos: null, fotos: null, integrantes: null };
function setCuenta(k, n) {
  CUENTAS[k] = n;
  $("n-" + k).textContent = n;
  const listo = Object.values(CUENTAS).every((v) => v !== null);
  $("bloque-inicial").classList.toggle("oculto", !(listo && Object.values(CUENTAS).some((v) => v === 0)));
}
function irAPestana(nombre) { document.querySelector(`.pestanas-admin button[data-tab="${nombre}"]`).click(); }
const filaVacia = (n, t) => `<tr><td colspan="${n}" class="vacio">${t}</td></tr>`;

async function subirArchivo(file, carpeta) {
  if (!file.type.startsWith("image/")) throw new Error(`"${file.name}" no es una imagen.`);
  if (file.size > 5 * 1024 * 1024) throw new Error(`"${file.name}" pesa más de 5 MB.`);
  const ruta = `${carpeta}/${Date.now()}-${Math.floor(Math.random() * 1000)}-${nombreSeguro(file.name)}`;
  const { error } = await db.storage.from(CONFIG.BUCKET).upload(ruta, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return ruta;
}
async function borrarArchivo(ruta) {
  if (esRutaStorage(ruta)) await db.storage.from(CONFIG.BUCKET).remove([ruta]);
}

// ---------- EVENTOS ----------
async function cargarEventos() {
  const { data, error } = await db.from("eventos").select("*").order("fecha", { ascending: false });
  const tb = $("tabla-eventos");
  if (error) return (tb.innerHTML = filaVacia(4, "Error: " + esc(error.message)));
  tb._datos = data; setCuenta("eventos", data.length);
  pintar(tb, data.length ? data.map((e) => `<tr>
      <td data-label="Flyer">${e.flyer_ruta ? `<img class="mini" ${imgAttrs(e.flyer_ruta)} alt="">` : "—"}</td>
      <td data-label="Evento"><strong>${esc(e.titulo)}</strong><br><small>${esc(e.lugar || "")}</small>${badgePub(e.publico)}</td>
      <td data-label="Fecha">${esc(rangoFechas(e.fecha, e.fecha_fin))}</td>
      <td data-label="Acciones"><div class="acciones-fila">
        <button class="btn btn-oscuro btn-chico" data-editar="${e.id}">Editar</button>
        <button class="btn btn-peligro btn-chico" data-borrar="${e.id}">Eliminar</button></div></td></tr>`).join("")
    : filaVacia(4, "Aún no hay eventos."));
}
function limpiarFormEvento() {
  $("form-evento").reset();
  $("ev-id").value = "";
  $("titulo-form-evento").textContent = "Nuevo evento";
  $("ev-cancelar").classList.add("oculto");
}
function iniciarEventos() {
  const form = $("form-evento"), msg = $("msg-evento"), tb = $("tabla-eventos");
  $("ev-cancelar").addEventListener("click", limpiarFormEvento);

  tb.addEventListener("click", async (ev) => {
    const bEd = ev.target.closest("[data-editar]"), bBo = ev.target.closest("[data-borrar]");
    if (bEd) {
      const e = tb._datos.find((x) => String(x.id) === bEd.dataset.editar);
      $("ev-id").value = e.id; $("ev-titulo").value = e.titulo; $("ev-desc").value = e.descripcion || "";
      $("ev-fecha").value = aLocalInput(e.fecha); $("ev-fin").value = aLocalInput(e.fecha_fin); $("ev-lugar").value = e.lugar || ""; $("ev-publico").checked = !!e.publico;
      $("titulo-form-evento").textContent = "Editar evento";
      $("ev-cancelar").classList.remove("oculto");
      form.scrollIntoView({ behavior: "smooth" });
    }
    if (bBo) {
      const e = tb._datos.find((x) => String(x.id) === bBo.dataset.borrar);
      if (!confirm(`¿Eliminar el evento "${e.titulo}"?`)) return;
      const { error } = await db.from("eventos").delete().eq("id", e.id);
      if (error) return mostrarMensaje(msg, "error", "No se pudo eliminar: " + error.message);
      await borrarArchivo(e.flyer_ruta);
      mostrarMensaje(msg, "ok", "Evento eliminado.");
      cargarEventos();
    }
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const id = $("ev-id").value, fin = $("ev-fin").value;
      const fila = {
        titulo: $("ev-titulo").value.trim(),
        descripcion: $("ev-desc").value.trim() || null,
        fecha: new Date($("ev-fecha").value).toISOString(),
        fecha_fin: fin ? new Date(fin).toISOString() : null,
        lugar: $("ev-lugar").value.trim() || null,
        publico: $("ev-publico").checked,
      };
      const archivo = $("ev-flyer").files[0];
      let viejo = null;
      if (archivo) {
        fila.flyer_ruta = await subirArchivo(archivo, "flyers");
        if (id) viejo = tb._datos.find((x) => String(x.id) === id)?.flyer_ruta;
      }
      const res = id ? await db.from("eventos").update(fila).eq("id", id) : await db.from("eventos").insert({ ...fila, creado_por: sesion.user.id });
      if (res.error) throw res.error;
      if (viejo) await borrarArchivo(viejo);
      mostrarMensaje(msg, "ok", id ? "Evento actualizado." : "Evento creado.");
      limpiarFormEvento();
      cargarEventos();
    } catch (e) { mostrarMensaje(msg, "error", "Error: " + e.message); }
    btn.disabled = false;
  });
}

// ---------- FOTOS ----------
async function cargarFotos() {
  const { data, error } = await db.from("galeria").select("*").order("creado_en", { ascending: false });
  const cont = $("galeria-admin");
  if (error) return (cont.innerHTML = `<p class="vacio">Error: ${esc(error.message)}</p>`);
  cont._datos = data;
  $("total-fotos").textContent = data.length; setCuenta("fotos", data.length);
  pintar(cont, data.length ? data.map((f) => `<figure data-id="${f.id}"><img ${imgAttrs(f.archivo_ruta)} alt="" loading="lazy">
      <figcaption><input class="in-titulo" value="${esc(f.titulo || "")}" placeholder="Título de la foto" aria-label="Título">
        <label class="check"><input type="checkbox" class="in-publico" ${f.publico ? "checked" : ""}> Público</label>
        <div class="acciones-fila">
          <button class="btn btn-oscuro btn-chico" data-guardar-foto="${f.id}">Guardar</button>
          <button class="btn btn-peligro btn-chico" data-borrar-foto="${f.id}">Eliminar</button></div></figcaption></figure>`).join("")
    : '<p class="vacio">La galería está vacía.</p>');
}
function iniciarFotos() {
  const form = $("form-fotos"), msg = $("msg-fotos"), cont = $("galeria-admin");
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const archivos = [...$("fo-archivos").files];
    if (!archivos.length) return mostrarMensaje(msg, "error", "Elige al menos una foto.");
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    let ok = 0;
    for (const [i, f] of archivos.entries()) {
      try {
        mostrarMensaje(msg, "info", `Subiendo ${i + 1} de ${archivos.length}...`);
        const ruta = await subirArchivo(f, "galeria");
        const { error } = await db.from("galeria").insert({ titulo: $("fo-titulo").value.trim() || null, archivo_ruta: ruta, subido_por: sesion.user.id, publico: $("fo-publico").checked });
        if (error) throw error;
        ok++;
      } catch (e) { mostrarMensaje(msg, "error", "Error: " + e.message); break; }
    }
    if (ok === archivos.length) mostrarMensaje(msg, "ok", `Se subieron ${ok} foto(s) a Storage.`);
    form.reset(); btn.disabled = false; cargarFotos();
  });

  cont.addEventListener("click", async (ev) => {
    const bG = ev.target.closest("[data-guardar-foto]"), bB = ev.target.closest("[data-borrar-foto]");
    if (bG) {
      const fig = bG.closest("figure");
      const cambios = { titulo: fig.querySelector(".in-titulo").value.trim() || null, publico: fig.querySelector(".in-publico").checked };
      const { error } = await db.from("galeria").update(cambios).eq("id", bG.dataset.guardarFoto);
      return error ? mostrarMensaje(msg, "error", "No se pudo guardar: " + error.message) : mostrarMensaje(msg, "ok", "Cambios guardados.");
    }
    if (bB) {
      const f = cont._datos.find((x) => String(x.id) === bB.dataset.borrarFoto);
      if (!confirm("¿Eliminar esta foto?")) return;
      const { error } = await db.from("galeria").delete().eq("id", f.id);
      if (error) return mostrarMensaje(msg, "error", "No se pudo eliminar: " + error.message);
      await borrarArchivo(f.archivo_ruta);
      cargarFotos();
    }
  });
}

// ---------- INTEGRANTES ----------
async function cargarIntegrantes() {
  const { data, error } = await db.from("integrantes").select("*");
  const tb = $("tabla-integrantes");
  if (error) return (tb.innerHTML = filaVacia(4, "Error: " + esc(error.message)));
  const lista = ordenarIntegrantes(data);
  tb._datos = lista; setCuenta("integrantes", lista.length);
  pintar(tb, lista.length ? lista.map((i) => `<tr>
      <td data-label="Foto">${i.foto_ruta ? `<img class="mini" ${imgAttrs(i.foto_ruta)} alt="">` : "—"}</td>
      <td data-label="Integrante"><strong>${esc(i.nombre)}</strong><br><small>${esc(i.cargo || "")}</small>${badgePub(i.publico)}</td>
      <td data-label="Instrumento">${esc(i.instrumento || "")}</td>
      <td data-label="Acciones"><div class="acciones-fila">
        <button class="btn btn-oscuro btn-chico" data-editar-int="${i.id}">Editar</button>
        <button class="btn btn-peligro btn-chico" data-borrar-int="${i.id}">Eliminar</button></div></td></tr>`).join("")
    : filaVacia(4, "Aún no hay integrantes."));
}
function limpiarFormIntegrante() {
  $("form-integrante").reset();
  $("in-id").value = "";
  $("titulo-form-integrante").textContent = "Nuevo integrante";
  $("in-cancelar").classList.add("oculto");
}
function iniciarIntegrantes() {
  const form = $("form-integrante"), msg = $("msg-integrante"), tb = $("tabla-integrantes");
  $("in-cancelar").addEventListener("click", limpiarFormIntegrante);

  tb.addEventListener("click", async (ev) => {
    const bEd = ev.target.closest("[data-editar-int]"), bBo = ev.target.closest("[data-borrar-int]");
    if (bEd) {
      const i = tb._datos.find((x) => String(x.id) === bEd.dataset.editarInt);
      $("in-id").value = i.id; $("in-nombre").value = i.nombre; $("in-cargo").value = i.cargo || ""; $("in-instrumento").value = i.instrumento || ""; $("in-publico").checked = !!i.publico;
      $("titulo-form-integrante").textContent = "Editar integrante";
      $("in-cancelar").classList.remove("oculto");
      form.scrollIntoView({ behavior: "smooth" });
    }
    if (bBo) {
      const i = tb._datos.find((x) => String(x.id) === bBo.dataset.borrarInt);
      if (!confirm(`¿Eliminar a "${i.nombre}"?`)) return;
      const { error } = await db.from("integrantes").delete().eq("id", i.id);
      if (error) return mostrarMensaje(msg, "error", "No se pudo eliminar: " + error.message);
      await borrarArchivo(i.foto_ruta);
      mostrarMensaje(msg, "ok", "Integrante eliminado.");
      cargarIntegrantes();
    }
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const id = $("in-id").value;
      const fila = { nombre: $("in-nombre").value.trim(), cargo: $("in-cargo").value.trim() || null, instrumento: $("in-instrumento").value.trim() || null, publico: $("in-publico").checked };
      const archivo = $("in-foto").files[0];
      let viejo = null;
      if (archivo) {
        fila.foto_ruta = await subirArchivo(archivo, "integrantes");
        if (id) viejo = tb._datos.find((x) => String(x.id) === id)?.foto_ruta;
      }
      const res = id ? await db.from("integrantes").update(fila).eq("id", id) : await db.from("integrantes").insert(fila);
      if (res.error) throw res.error;
      if (viejo) await borrarArchivo(viejo);
      mostrarMensaje(msg, "ok", id ? "Integrante actualizado." : "Integrante agregado.");
      limpiarFormIntegrante();
      cargarIntegrantes();
    } catch (e) { mostrarMensaje(msg, "error", "Error: " + e.message); }
    btn.disabled = false;
  });
}

// ---------- USUARIOS Y ROLES ----------
async function cargarUsuarios() {
  const { data, error } = await db.from("perfiles").select("*").order("creado_en", { ascending: false });
  const tb = $("tabla-usuarios");
  if (error) return (tb.innerHTML = filaVacia(4, "Error: " + esc(error.message)));
  $("n-usuarios").textContent = data.length;
  tb.innerHTML = data.map((u) => {
    const yo = u.id === sesion.user.id, nuevo = u.rol === "admin" ? "cliente" : "admin";
    return `<tr>
      <td data-label="Nombre"><strong>${esc(u.nombre || "Sin nombre")}</strong>${yo ? " (tú)" : ""}</td>
      <td data-label="Correo">${esc(u.correo || "")}</td>
      <td data-label="Rol"><span class="insignia ${esc(u.rol)}">${u.rol === "admin" ? "Administrador" : "Usuario"}</span></td>
      <td data-label="Acciones">${yo ? "—" : `<button class="btn btn-oscuro btn-chico" data-rol-id="${esc(u.id)}" data-rol-nuevo="${nuevo}">${nuevo === "admin" ? "Hacer administrador" : "Quitar administrador"}</button>`}</td></tr>`;
  }).join("");
}
function iniciarUsuarios() {
  const msg = $("msg-usuarios");
  $("tabla-usuarios").addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-rol-id]");
    if (!b || !confirm("¿Confirmas el cambio de rol de este usuario?")) return;
    const { error } = await db.rpc("cambiar_rol", { p_id: b.dataset.rolId, p_rol: b.dataset.rolNuevo });
    if (error) return mostrarMensaje(msg, "error", "No se pudo cambiar el rol: " + error.message);
    mostrarMensaje(msg, "ok", "Rol actualizado.");
    cargarUsuarios();
  });
}

// ---------- CONTENIDO INICIAL (solo llena las listas que esten vacias; las fotos ya vienen en img/) ----------
async function cargarInicial() {
  const msg = $("msg-inicial"), btn = $("btn-inicial");
  btn.disabled = true;
  try {
    if (CUENTAS.eventos === 0) {
      const filas = RESPALDO.eventos.map(({ id, ...e }) => ({ ...e, creado_por: sesion.user.id }));
      const { error } = await db.from("eventos").insert(filas); if (error) throw error;
    }
    if (CUENTAS.integrantes === 0) {
      const filas = RESPALDO.integrantes.map(({ id, ...i }) => i);
      const { error } = await db.from("integrantes").insert(filas); if (error) throw error;
    }
    if (CUENTAS.fotos === 0) {
      const filas = RESPALDO.galeria.map(({ id, titulo, ...f }) => ({ ...f, titulo: null, subido_por: sesion.user.id }));
      const { error } = await db.from("galeria").insert(filas); if (error) throw error;
    }
    mostrarMensaje(msg, "ok", "Contenido inicial cargado.");
  } catch (e) { mostrarMensaje(msg, "error", "No se pudo cargar: " + e.message); }
  btn.disabled = false;
  cargarEventos(); cargarFotos(); cargarIntegrantes();
}

// ---------- ARRANQUE: proteger la pagina ----------
(async function () {
  const aviso = $("aviso");
  if (!db) {
    aviso.classList.remove("oculto");
    return mostrarMensaje($("aviso-msg"), "info", "Falta configurar Supabase en js/config.js.");
  }
  if (!(await exigirSesion())) return;
  sesion = SESION;
  if (ROL !== "admin") {
    aviso.classList.remove("oculto");
    return mostrarMensaje($("aviso-msg"), "error", `Tu cuenta (${sesion.user.email}) figura como «${ROL === "cliente" ? "Usuario" : "sin perfil"}», no como Administrador. Si eres el administrador, ejecuta 03_crear_usuarios.sql (o 04_hacer_admin.sql) en el SQL Editor de Supabase, cierra sesión y vuelve a entrar.`);
  }
  $("panel").classList.remove("oculto");
  $("admin-sesion").innerHTML = `Sesión: <strong>${esc(sesion.user.email)}</strong> · Tipo de cuenta: <span class="insignia admin">${nombreRol(ROL)}</span>`;

  const secciones = ["eventos", "fotos", "integrantes", "usuarios"];
  document.querySelectorAll(".pestanas button").forEach((t) =>
    t.addEventListener("click", () => {
      document.querySelectorAll(".pestanas button").forEach((x) => x.classList.toggle("activa", x === t));
      secciones.forEach((n) => $("tab-" + n).classList.toggle("oculto", t.dataset.tab !== n));
    })
  );
  document.querySelectorAll(".acciones-rapidas [data-ir]").forEach((b) =>
    b.addEventListener("click", () => {
      irAPestana(b.dataset.ir);
      if (b.dataset.enfocar) { const el = $(b.dataset.enfocar); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus({ preventScroll: true }); }
    })
  );
  $("btn-inicial").addEventListener("click", cargarInicial);
  iniciarEventos(); iniciarFotos(); iniciarIntegrantes(); iniciarUsuarios();
  cargarEventos(); cargarFotos(); cargarIntegrantes(); cargarUsuarios();
})();
