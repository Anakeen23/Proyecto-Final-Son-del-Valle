// Contenido de ejemplo para el MODO DEMOSTRACION (cuando Supabase aun no esta configurado).
// Es el mismo contenido que carga sql/02_datos_iniciales.sql; las imagenes estan en la carpeta img/.
const RESPALDO = {
  eventos: [
    { id: "r1", titulo: "Comparsa Tinkus - Festividad Virgen Inmaculada",
      descripcion: "La Banda Orquesta Son del Valle tocará para la comparsa Tinkus. ¡Solo para ti!",
      fecha: "2026-12-07T08:00:00-05:00", fecha_fin: "2026-12-11T23:00:00-05:00",
      lugar: "Huayoccari", flyer_ruta: "img/flyer-tinkus.jpg", publico: true },
    { id: "r2", titulo: "Comparsa Kukasarus - Festividad Virgen Inmaculada",
      descripcion: "La Banda Orquesta Son del Valle de Quillabamba tocará para la comparsa Kukasarus. ¡No faltes!",
      fecha: "2026-12-07T08:00:00-05:00", fecha_fin: "2026-12-11T23:00:00-05:00",
      lugar: "Huayoccari", flyer_ruta: "img/flyer-kukasarus.jpg", publico: false },
    { id: "r3", titulo: "Festividad Virgen de Guadalupe - Mayordomía 2026",
      descripcion: "Mayordomía 2026 Gladys Durand e Hijos. ¡Acompáñanos a compartir esta gran festividad!",
      fecha: "2026-12-12T08:00:00-05:00", fecha_fin: null,
      lugar: "Cusco", flyer_ruta: "img/flyer-guadalupe.jpg", publico: true },
  ],
  integrantes: [
    { id: "r1", nombre: "Julio Durán Espinoza", cargo: "Director", instrumento: "Trombón", foto_ruta: "img/director.jpg", publico: true },
  ],
  galeria: Array.from({ length: 17 }, (_, i) => ({
    id: "r" + (i + 1), titulo: "", archivo_ruta: "img/galeria/foto-" + String(i + 1).padStart(2, "0") + ".jpg", publico: i < 6,
  })),
};
