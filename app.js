'use strict';
/* Mi espacio · app personal. Todos los datos se guardan en este dispositivo. */
(function () {
  // ---------- utilidades ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var hoy = function () { return iso(new Date()); };
  var pdate = function (s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2] || 1); };
  var mk = function (s) { return String(s).slice(0, 7); };
  var addM = function (k, n) { var p = k.split('-').map(Number), y = p[0], m = p[1] + n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + pad(m); };
  var addMonthsISO = function (s, n) { var d = pdate(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var fd = function (s) { var d = pdate(s); return d.getDate() + ' ' + MES[d.getMonth()] + ' ' + d.getFullYear(); };
  var fdl = function (s) { var d = pdate(s); return DIA[d.getDay()] + ' ' + d.getDate() + ' de ' + MESL[d.getMonth()] + ' de ' + d.getFullYear(); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var days = function (a, b) { return Math.round((pdate(b) - pdate(a)) / 864e5); };
  var sum = function (a, f) { return a.reduce(function (t, x) { return t + (f ? f(x) : x); }, 0); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ---------- datos ----------
  var KEY = 'mi-espacio-v1';
  var vacio = function () { return { v: 1, perfil: null, movs: [], metas: [], aportes: [], cartas: [], vision: [], favs: [] }; };
  var D;
  try { D = JSON.parse(localStorage.getItem(KEY)) || vacio(); } catch (e) { D = vacio(); }
  ['movs', 'metas', 'aportes', 'cartas', 'vision', 'favs'].forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); return true; }
    catch (e) { toast('No se pudo guardar: el almacenamiento del teléfono está lleno.'); return false; }
  }
  if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) {} }

  // imágenes en IndexedDB
  var IDB = {
    p: null,
    open: function () {
      if (!this.p) this.p = new Promise(function (res, rej) {
        var r = indexedDB.open('mi-espacio-img', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('img'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return this.p;
    },
    tx: function (mode, fn) {
      return this.open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction('img', mode), st = t.objectStore('img'), out = fn(st);
          t.oncomplete = function () { res(out && 'result' in out ? out.result : undefined); };
          t.onerror = function () { rej(t.error); };
        });
      });
    },
    put: function (k, v) { return this.tx('readwrite', function (s) { s.put(v, k); }); },
    get: function (k) { return this.tx('readonly', function (s) { return s.get(k); }); },
    del: function (k) { return this.tx('readwrite', function (s) { s.delete(k); }); },
    keys: function () { return this.tx('readonly', function (s) { return s.getAllKeys(); }); },
    clear: function () { return this.tx('readwrite', function (s) { s.clear(); }); }
  };
  var urls = {};
  function hydrate(root) {
    (root || document).querySelectorAll('img[data-img]').forEach(function (el) {
      var id = el.getAttribute('data-img');
      if (urls[id]) { el.src = urls[id]; return; }
      IDB.get(id).then(function (b) { if (b) { urls[id] = URL.createObjectURL(b); el.src = urls[id]; } }).catch(function () {});
    });
  }
  function delImg(id) { if (!id) return; if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; } IDB.del(id).catch(function () {}); }
  function procesarImagen(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var max = 1400, w = im.naturalWidth, h = im.naturalHeight, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('img')); }, 'image/jpeg', 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      im.src = url;
    });
  }
  function guardarImagen(file) {
    return procesarImagen(file).then(function (b) { var id = 'i' + uid(); return IDB.put(id, b).then(function () { return id; }); });
  }

  // ---------- moneda ----------
  var MONEDAS = {
    COP: ['Peso colombiano', 'es-CO', 0], USD: ['Dólar estadounidense', 'en-US', 2], EUR: ['Euro', 'es-ES', 2],
    MXN: ['Peso mexicano', 'es-MX', 2], PEN: ['Sol peruano', 'es-PE', 2], CLP: ['Peso chileno', 'es-CL', 0],
    ARS: ['Peso argentino', 'es-AR', 2], GBP: ['Libra esterlina', 'en-GB', 2]
  };
  var cur = function () { return (D.perfil && MONEDAS[D.perfil.moneda]) ? D.perfil.moneda : 'COP'; };
  function money(n, code) {
    var c = code || cur(), m = MONEDAS[c];
    try { return new Intl.NumberFormat(m[1], { style: 'currency', currency: c, minimumFractionDigits: 0, maximumFractionDigits: m[2] }).format(n || 0); }
    catch (e) { return c + ' ' + Math.round(n || 0); }
  }
  function moneyShort(n) {
    var a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M';
    if (a >= 1e3) return (n / 1e3).toLocaleString('es-CO', { maximumFractionDigits: 0 }) + ' mil';
    return String(Math.round(n));
  }
  function parseNum(s) {
    s = String(s || '').trim().replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    var dec = MONEDAS[cur()][2], m = s.match(/[.,](\d{1,2})$/);
    if (m && dec) return parseFloat(s.slice(0, -m[0].length).replace(/[.,]/g, '') + '.' + m[1]);
    return parseFloat(s.replace(/[.,]/g, ''));
  }
  function fmtInput(n) {
    if (!n && n !== 0) return '';
    var dec = MONEDAS[cur()][2];
    return Number(n).toLocaleString(MONEDAS[cur()][1], { maximumFractionDigits: dec });
  }

  // ---------- catálogos ----------
  var ING = ['Salario', 'Negocio', 'Servicios profesionales', 'Ingresos adicionales', 'Otros ingresos'];
  var GAS = ['Vivienda', 'Alimentación', 'Transporte', 'Servicios', 'Salud', 'Entretenimiento', 'Compras', 'Educación', 'Deudas', 'Otros gastos'];
  var MCAT = ['Viajes', 'Hogar', 'Vehículo', 'Negocio', 'Estudio', 'Tecnología', 'Experiencia', 'Ahorro', 'Otra'];
  var VCAT = ['Viajes', 'Hogar', 'Finanzas', 'Profesión', 'Emprendimiento', 'Bienestar', 'Relaciones', 'Experiencias', 'Crecimiento personal'];
  var TEMAS = [['rose', 'Rose Nude', 'Marfil, palo de rosa y ciruela.'], ['blue', 'Blue Nude', 'Greige, azul humo y pizarra.'], ['sand', 'Sand Nude', 'Crema, arena y taupe.']];
  var TONOS = ['var(--deep)', 'var(--ink)', 'var(--s4)', 'var(--s3)', 'var(--s2)', 'var(--s1)'];

  // biblioteca de la carta del día (textos originales)
  var MSG = [
    ['Amor propio', 'Tratarte con respeto también es una forma de disciplina.', 'No esperes a merecer tu propio cuidado. Hoy, habla de ti como hablarías de alguien a quien admiras y quieres ver crecer.'],
    ['Amor propio', 'No tienes que ganarte el descanso: también es parte del camino.', 'Pausar no es retroceder. Una mente descansada toma mejores decisiones, también con el dinero.'],
    ['Amor propio', 'Tu valor no sube ni baja con el saldo de tu cuenta.', 'Tus números cuentan una parte de tu historia, no tu historia entera. Míralos con curiosidad, no con juicio.'],
    ['Disciplina', 'La disciplina no es castigo: es la forma más silenciosa de cumplir lo que te prometiste.', 'Hoy no necesitas un gran cambio. Basta con una decisión pequeña a favor de la vida que quieres: registrar un gasto, apartar un aporte, decir que no a una compra que no te acerca a nada. Lo que repites se vuelve dirección.'],
    ['Disciplina', 'La motivación te hace empezar; el hábito te hace llegar.', 'Elige una acción tan pequeña que no puedas fallarla. Repetida cada día, se vuelve parte de ti.'],
    ['Disciplina', 'Lo que haces un martes cualquiera importa más que lo que planeas en enero.', 'Los grandes cambios están hechos de días comunes. Este también cuenta.'],
    ['Abundancia', 'La abundancia empieza por notar lo que ya está funcionando.', 'Antes de pedir más, reconoce lo que ya sostiene tu vida: un ingreso, un aprendizaje, alguien que te apoya.'],
    ['Abundancia', 'Tener claridad sobre tu dinero también es una forma de riqueza.', 'Saber cuánto entra, cuánto sale y hacia dónde va te da algo que ningún número compra: tranquilidad.'],
    ['Abundancia', 'Cada peso con propósito vale más que diez sin dirección.', 'Asigna a tu dinero un trabajo antes de que el mes decida por ti.'],
    ['Manifestación', 'Desear con claridad es el primer paso; el segundo es ponerle fecha.', 'Un sueño sin plan es un pensamiento bonito. Con plazo y cifra se convierte en meta.'],
    ['Manifestación', 'Visualiza el resultado, pero enamórate del proceso.', 'La imagen de tu tablero te recuerda el destino. Los aportes de cada mes son el camino que de verdad recorres.'],
    ['Manifestación', 'Lo que repites en tu mente tarde o temprano se nota en tus decisiones.', 'Cuida las historias que te cuentas sobre el dinero y sobre ti. Elige una que te impulse.'],
    ['Confianza', 'No necesitas tener toda la seguridad para empezar: empezar es lo que la construye.', 'La confianza no aparece antes de actuar. Crece con cada paso que das, aunque dudes.'],
    ['Confianza', 'Has superado días que creías imposibles. Este también.', 'Recuerda una dificultad que ya dejaste atrás. Esa fuerza sigue contigo.'],
    ['Confianza', 'Confía en tu proceso, incluso cuando los resultados aún no se ven.', 'Las raíces crecen antes que las flores. Lo que estás construyendo también trabaja en silencio.'],
    ['Nuevos comienzos', 'No necesitas esperar a enero. Cualquier día en que decides distinto es un comienzo.', 'El calendario no da permiso para empezar; tú sí. Elige una sola acción para esta semana y hazla pequeña, concreta y tuya.'],
    ['Nuevos comienzos', 'Empezar de nuevo no borra lo que aprendiste.', 'Cada intento anterior te dejó información valiosa. Úsala; no te castigues por ella.'],
    ['Nuevos comienzos', 'Hoy es una página en blanco escrita con tu letra de siempre.', 'No hace falta ser otra persona para cambiar el rumbo; basta con decidir el próximo paso.'],
    ['Resiliencia', 'Un mes difícil no define tu año.', 'Si hoy los números no salieron como esperabas, ajusta el plan, no abandones la meta.'],
    ['Resiliencia', 'Doblarte no es romperte.', 'Las metas también pueden cambiar de fecha. Lo importante es no soltarlas del todo.'],
    ['Resiliencia', 'La calma también se entrena.', 'Respira antes de reaccionar ante un gasto inesperado. Siempre hay un siguiente movimiento posible.'],
    ['Propósito', 'Cuando sabes para qué ahorras, decir que no se vuelve más fácil.', 'Detrás de cada meta hay una razón. Escríbela y vuelve a ella cuando dudes.'],
    ['Propósito', 'Tu tiempo y tu dinero hablan de lo que valoras.', 'Revisa en qué se fue tu semana. ¿Se parece a la vida que quieres construir?'],
    ['Propósito', 'No se trata de tener más, sino de vivir más cerca de lo que importa.', 'Una meta con sentido te da energía; una impuesta te la quita. Elige las tuyas.'],
    ['Crecimiento personal', 'Compararte con quien eras ayer es la única comparación justa.', 'Mira tu historial: ahí está la prueba de cuánto has avanzado.'],
    ['Crecimiento personal', 'Aprender también es avanzar, aunque no se vea en el saldo.', 'Cada error financiero que entiendes te protege de repetirlo.'],
    ['Crecimiento personal', 'Crecer a veces se siente incómodo. Es buena señal.', 'Lo nuevo cuesta. Esa incomodidad suele ser el borde de tu siguiente versión.'],
    ['Gratitud', 'Agradecer lo que ya tienes no te quita ambición: te da un lugar firme desde donde avanzar.', 'Antes de mirar lo que falta, nombra tres cosas que hoy sostienen tu vida. Agradecer no es conformarse: es reconocer el terreno que ya construiste.'],
    ['Gratitud', 'Lo que hoy das por hecho alguna vez fue un sueño.', 'Tu casa, tu trabajo, tus personas: algo de eso lo deseaste antes de tenerlo. Reconócelo.'],
    ['Gratitud', 'Agradecer no es conformarse: es mirar con claridad.', 'Nombra hoy tres cosas que salieron bien, aunque sean pequeñas.'],
    ['Mentalidad', 'Tus metas no te piden perfección, te piden constancia.', 'Un aporte pequeño hecho a tiempo vale más que uno grande que nunca llega.'],
    ['Mentalidad', 'Cambia «no me alcanza» por «¿cómo podría hacerlo posible?».', 'Esa pregunta abre las opciones que la queja cierra.'],
    ['Mentalidad', 'Gastar con intención es tan importante como ahorrar.', 'No se trata de privarte de todo, sino de elegir lo que de verdad te hace bien.'],
    ['Autoconocimiento', 'Tus gastos cuentan lo que a veces tus palabras callan.', 'Mira tus categorías del mes sin culpa. ¿Qué te dicen de tus necesidades?'],
    ['Autoconocimiento', 'Conocerte también es saber qué te mueve y qué te drena.', 'Anota qué decisiones te dejaron en paz esta semana. Ahí hay una pista.'],
    ['Autoconocimiento', 'Escucharte es una habilidad, no un lujo.', 'Antes de decidir, pregúntate: ¿esto lo quiero yo, o lo espero porque otros lo tienen?']
  ];
  function idxDia(fecha) {
    var s = fecha + '|' + ((D.perfil && D.perfil.creado) || ''), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % MSG.length;
  }

  // ---------- cálculos ----------
  function ahorradoMeta(id) { return sum(D.aportes.filter(function (a) { return a.metaId === id; }), function (a) { return a.monto; }); }
  function infoMeta(m) {
    var ah = ahorradoMeta(m.id), obj = m.objetivo || 0, falta = Math.max(0, obj - ah), pct = obj ? clamp(ah / obj, 0, 1) : 0;
    var t = hoy(), total = Math.max(1, days(m.inicio, m.fin)), trans = clamp(days(m.inicio, t), 0, total);
    var esperado = obj * (trans / total), restan = Math.max(0, days(t, m.fin));
    var meses = Math.max(1, Math.ceil(restan / 30.44)), semanas = Math.max(1, Math.ceil(restan / 7));
    var estado;
    if (m.estado === 'cumplida' || ah >= obj && obj > 0) estado = ['Cumplida', 'ok'];
    else if (t < m.inicio) estado = ['Por comenzar', 'na'];
    else if (restan === 0 && falta > 0) estado = ['Fecha vencida', 'late'];
    else if (ah >= esperado * 1.05 + 1) estado = ['Adelantada', 'ok'];
    else if (ah >= esperado * 0.95) estado = ['Al día', 'ok'];
    else estado = ['Un poco atrasada', 'late'];
    return { ah: ah, obj: obj, falta: falta, pct: pct, esperado: Math.min(obj, esperado), restan: restan, meses: meses, mensual: falta / meses, semanal: falta / semanas, estado: estado };
  }
  function enPeriodo(fecha, P) { return P.tipo === 'mes' ? mk(fecha) === P.k : fecha.slice(0, 4) === P.k.slice(0, 4); }
  function resumen(P, cat) {
    var mv = D.movs.filter(function (x) { return enPeriodo(x.fecha, P) && (!cat || x.cat === cat); });
    var ing = sum(mv.filter(function (x) { return x.tipo === 'ingreso'; }), function (x) { return x.monto; });
    var gas = sum(mv.filter(function (x) { return x.tipo === 'gasto'; }), function (x) { return x.monto; });
    var ap = sum(D.aportes.filter(function (a) { return enPeriodo(a.fecha, P) && !a.inicial; }), function (a) { return a.monto; });
    return { mv: mv, ing: ing, gas: gas, bal: ing - gas, ap: ap, disp: ing - gas - ap, tasa: ing ? (ing - gas) / ing : 0 };
  }

  // ---------- íconos ----------
  var I = {
    home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    fin: '<path d="M5 20v-7M10 20V5M15 20v-9M20 20V8"/>',
    meta: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    carta: '<rect x="3" y="6" width="18" height="13" rx="1.5"/><path d="M3.5 7 12 13l8.5-6"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.4-3.6 4-5.3 7-5.3s5.6 1.7 7 5.3"/>',
    back: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    share: '<path d="M12 15V4m-4 4 4-4 4 4"/><path d="M6 12v7h12v-7"/>',
    img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>'
  };
  var ico = function (n, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>'; };
  function ring(p, size, label, sub, stroke) {
    var r = size / 2 - 8, c = 2 * Math.PI * r, d = (clamp(p, 0, 1) * c).toFixed(1);
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(label + (sub ? ' ' + sub : '')) + '" style="flex:none">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" style="stroke:var(--card);stroke-opacity:.6" stroke-width="7"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" style="stroke:' + (stroke || 'var(--deep)') + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + d + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '<text x="50%" y="' + (sub ? size / 2 + 2 : size / 2 + 9) + '" text-anchor="middle" style="font-family:Cormorant Garamond,serif;font-size:' + Math.round(size / 3.6) + 'px;fill:var(--deep)">' + esc(label) + '</text>' +
      (sub ? '<text x="50%" y="' + (size / 2 + 18) + '" text-anchor="middle" style="font:700 8.5px Manrope,sans-serif;letter-spacing:.14em;fill:var(--deep)">' + esc(sub) + '</text>' : '') + '</svg>';
  }
  var sealPath = 'M0-36c9 0 14 4 21 7 8 3 13 9 15 17 2 8 1 14-2 21-3 8-9 13-17 16-7 3-14 4-21 3-9-1-16-5-22-11-6-6-8-13-8-21 0-9 3-16 9-22 7-7 15-10 25-10z';
  var mono = function () { var n = (D.perfil && D.perfil.nombre) || ''; return esc((n.trim()[0] || '·').toUpperCase()); };
  function sello(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')"><path d="' + sealPath + '" fill="url(#gw)"/><circle r="24" fill="none" style="stroke:var(--card);stroke-opacity:.5"/><text y="8" text-anchor="middle" style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;fill:var(--card)">' + mono() + '</text></g>';
  }
  var gradW = '<defs><radialGradient id="gw" cx="38%" cy="32%" r="75%"><stop offset="0" style="stop-color:var(--s3)"/><stop offset=".7" style="stop-color:var(--s4)"/><stop offset="1" style="stop-color:var(--ink)"/></radialGradient></defs>';
  function sobreSVG(w, extra) {
    return '<svg width="' + w + '" viewBox="0 0 310 200" role="img" aria-label="Sobre cerrado con sello de lacre" style="max-width:100%;height:auto">' + gradW +
      '<rect x="4" y="4" width="302" height="184" rx="8" style="fill:var(--card);stroke:var(--s2)"/>' +
      '<path d="M4 188 120 100M306 188 190 100" style="fill:none;stroke:var(--s1);stroke-width:1.2"/>' +
      '<path d="M5 8 155 112 305 8" style="fill:var(--bg);stroke:var(--s2);stroke-width:1.2;stroke-linejoin:round"/>' + sello(155, 112) + (extra || '') + '</svg>';
  }

  // ---------- interfaz base ----------
  var app = $('#app');
  function applyTheme() {
    var t = (D.perfil && D.perfil.tema) || 'rose';
    document.documentElement.className = t;
    var c = { rose: '#F8F4F0', blue: '#F5F4F0', sand: '#F7F3EC' }[t];
    var m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', c);
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }
  var sheetEl = null;
  function openSheet(html, onMount) {
    closeSheet();
    sheetEl = document.createElement('div'); sheetEl.className = 'scrim';
    sheetEl.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><span class="grab"></span>' + html + '</div>';
    sheetEl.addEventListener('click', function (e) { if (e.target === sheetEl) closeSheet(); });
    document.body.appendChild(sheetEl); document.body.style.overflow = 'hidden';
    hydrate(sheetEl);
    if (onMount) onMount(sheetEl.firstChild);
    return sheetEl.firstChild;
  }
  function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; document.body.style.overflow = ''; } }
  function confirmar(titulo, texto, ok, peligro) {
    return new Promise(function (res) {
      var s = openSheet('<h2>' + esc(titulo) + '</h2><p class="soft" style="margin:0;font-size:14px;line-height:1.5">' + esc(texto) + '</p>' +
        '<button class="btn' + (peligro ? ' danger' : '') + '" data-ok>' + esc(ok) + '</button><button class="btn sec" data-no>Cancelar</button>');
      s.querySelector('[data-ok]').onclick = function () { closeSheet(); res(true); };
      s.querySelector('[data-no]').onclick = function () { closeSheet(); res(false); };
    });
  }
  function nav(active) {
    var it = [['inicio', 'home', 'Inicio'], ['finanzas', 'fin', 'Finanzas'], ['metas', 'meta', 'Metas'], ['cartas', 'carta', 'Cartas'], ['perfil', 'user', 'Perfil']];
    return '<nav class="tabs" aria-label="Navegación principal">' + it.map(function (x) {
      return '<a href="#/' + x[0] + '"' + (x[0] === active ? ' class="on" aria-current="page"' : '') + '>' + ico(x[1], 24) + '<span>' + x[2] + '</span></a>';
    }).join('') + '</nav>';
  }
  function head(titulo, backTo, extra) {
    return '<header class="head"><div class="row" style="gap:4px">' + (backTo ? '<a class="back" href="' + backTo + '" aria-label="Volver">' + ico('back', 22) + '</a>' : '') +
      '<h1 style="font-size:' + (backTo ? 28 : 32) + 'px">' + titulo + '</h1></div>' + (extra || '') + '</header>';
  }

  // ---------- pantallas ----------
  var V = {};

  V.bienvenida = function () {
    app.className = 'full';
    return '<div style="display:flex;flex-direction:column;gap:26px;min-height:calc(100dvh - 80px)">' +
      '<div class="row" style="gap:10px"><svg width="34" height="34" viewBox="-40 -40 80 80" aria-hidden="true">' + gradW + '<path d="' + sealPath + '" fill="url(#gw)"/><circle r="22" fill="none" style="stroke:var(--card);stroke-opacity:.5"/></svg><span class="lab" style="letter-spacing:.3em">Mi espacio</span></div>' +
      '<div style="height:240px;border-radius:150px 150px 28px 28px;background:linear-gradient(180deg,var(--s1),var(--s2));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px">' +
      '<svg width="130" height="130" viewBox="0 0 150 150" aria-hidden="true">' + gradW + '<circle cx="75" cy="75" r="64" fill="none" style="stroke:var(--card);stroke-opacity:.45" stroke-width="2"/><circle cx="75" cy="75" r="64" fill="none" style="stroke:var(--card)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="290 402" transform="rotate(-90 75 75)"/><rect x="44" y="52" width="62" height="44" rx="4" style="fill:var(--card)"/><path d="M44 55 75 78 106 55" fill="none" style="stroke:var(--s2)" stroke-width="1.5"/><circle cx="75" cy="79" r="10" style="fill:var(--s4)"/></svg>' +
      '<div class="lab" style="color:var(--deep)">Visualiza · Organiza · Actúa</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:12px"><h1 style="font-size:31px;line-height:1.1">No se trata solo de soñar con una vida diferente. <em class="soft" style="font-weight:400">Se trata de construirla.</em></h1>' +
      '<p class="soft" style="margin:0;font-size:14px;line-height:1.55">Tus finanzas, tus metas, tus cartas al futuro y tu tablero de sueños, en un espacio que vive solo en tu teléfono.</p></div>' +
      '<div style="margin-top:auto"><button class="btn" data-act="empezar">Comenzar</button></div></div>';
  };
  V.configurar = function () {
    app.className = 'full';
    var t = (D._tmpTema || 'rose');
    return head('Tu espacio', '#/') +
      '<form id="fPerfil" style="display:flex;flex-direction:column;gap:18px">' +
      '<label class="field">¿Cómo quieres que te llamemos?<input name="nombre" required maxlength="40" autocomplete="given-name" placeholder="Tu nombre"></label>' +
      '<div class="field">Elige tu tema de color<div style="display:flex;flex-direction:column;gap:10px;margin-top:4px">' + TEMAS.map(function (x) {
        return '<button type="button" data-act="tmpTema" data-v="' + x[0] + '" class="' + x[0] + ' row" aria-pressed="' + (x[0] === t) + '" style="padding:12px;border-radius:20px;background:var(--bg);border:1.5px solid ' + (x[0] === t ? 'var(--deep)' : 'var(--s1)') + ';text-align:left">' +
          '<span style="width:56px;height:56px;border-radius:14px;flex:none;background:linear-gradient(135deg,var(--s1),var(--s3) 70%,var(--ink))"></span><span class="grow"><b class="serif" style="font-size:21px;font-weight:500;color:var(--deep)">' + x[1] + '</b><span>' + x[2] + '</span></span></button>';
      }).join('') + '</div></div>' +
      '<label class="field">Moneda<select name="moneda">' + Object.keys(MONEDAS).map(function (k) { return '<option value="' + k + '">' + MONEDAS[k][0] + ' (' + k + ')</option>'; }).join('') + '</select></label>' +
      '<button class="btn" type="submit">Entrar a mi espacio</button>' +
      '<p class="soft" style="margin:0;font-size:12px;line-height:1.5;text-align:center">Todo se guarda en este dispositivo. Puedes cambiar el tema y la moneda cuando quieras.</p></form>';
  };

  V.inicio = function () {
    var h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    var d = new Date(), P = { tipo: 'mes', k: mk(hoy()) }, R = resumen(P), Rp = resumen({ tipo: 'mes', k: addM(P.k, -1) });
    var act = D.metas.filter(function (m) { return m.estado !== 'cumplida'; });
    var tAh = sum(act, function (m) { return Math.min(ahorradoMeta(m.id), m.objetivo); }), tObj = sum(act, function (m) { return m.objetivo; });
    var msg = MSG[idxDia(hoy())];
    var sell = D.cartas.filter(function (c) { return !c.abierta; }).sort(function (a, b) { return a.abre < b.abre ? -1 : 1; });
    var listas = sell.filter(function (c) { return c.abre <= hoy(); });
    var out = '<header class="between" style="padding:0 4px;align-items:flex-start"><div style="display:flex;flex-direction:column;gap:6px"><span class="soft" style="font-size:12.5px">' + cap(DIA[d.getDay()]) + ', ' + d.getDate() + ' de ' + MESL[d.getMonth()] + '</span><h1 style="font-size:31px">' + saludo + ', ' + esc(D.perfil.nombre) + '</h1></div>' +
      '<a href="#/perfil" aria-label="Mi perfil" style="width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,var(--s2),var(--s4));display:flex;align-items:center;justify-content:center;font-family:Cormorant Garamond,serif;font-size:20px;color:var(--card);flex:none">' + mono() + '</a></header>';
    if (listas.length) out += '<a href="#/carta/' + listas[0].id + '" class="row" style="padding:14px 16px;border-radius:18px;background:var(--deep);color:var(--bg)">' + ico('carta', 26) + '<span class="grow"><b style="color:var(--bg)">Hoy puedes abrir una carta</b><span style="color:var(--bg);opacity:.85">«' + esc(listas[0].titulo) + '»</span></span><b style="font-size:13px">Abrir →</b></a>';
    if (act.length) {
      var p = tObj ? tAh / tObj : 0;
      out += '<a href="#/metas" class="hero" style="flex-direction:row;align-items:center;gap:18px">' + ring(p, 112, Math.round(p * 100) + '%', 'DE TUS METAS') +
        '<div style="display:flex;flex-direction:column;gap:6px;min-width:0"><span class="lab" style="color:var(--deep)">Progreso general</span><span class="num" style="font-size:20px;font-weight:600">' + money(tAh) + '</span><span style="font-size:12.5px;line-height:1.4">ahorrados de ' + money(tObj) + ' en <b>' + act.length + (act.length === 1 ? ' meta activa' : ' metas activas') + '</b></span></div></a>';
    } else {
      out += '<div class="hero" style="flex-direction:row;align-items:center;gap:16px"><svg width="84" height="84" viewBox="0 0 96 96" aria-hidden="true" style="flex:none"><circle cx="48" cy="48" r="41" fill="none" style="stroke:var(--deep);stroke-opacity:.35" stroke-width="2" stroke-dasharray="3 6"/><text x="48" y="56" text-anchor="middle" style="font-family:Cormorant Garamond,serif;font-size:24px;fill:var(--deep)">0%</text></svg>' +
        '<div style="display:flex;flex-direction:column;gap:8px"><span class="serif" style="font-size:21px">Tu primera meta te espera</span><a class="btn sm" href="#/meta-nueva" style="align-self:flex-start">Crear una meta</a></div></div>';
    }
    if (R.mv.length || R.ap) {
      var g = R.ing ? clamp(R.gas / R.ing, 0, 1) : 1, a = R.ing ? clamp(R.ap / R.ing, 0, 1 - g) : 0;
      out += '<a href="#/finanzas" class="card"><div class="between"><span class="lab">' + cap(MESL[d.getMonth()]) + ' · dinero disponible</span>' + ico('next', 18) + '</div>' +
        '<span class="num serif" style="font-size:42px;line-height:1">' + money(R.disp) + '</span>' +
        '<div style="display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px;background:var(--s1)"><span style="width:' + (g * 100) + '%;background:var(--s3)"></span><span style="width:' + (a * 100) + '%;background:var(--s4)"></span><span style="flex:1;background:var(--deep)"></span></div>' +
        '<div class="grid3"><span class="kv">Ingresos<b>' + money(R.ing) + '</b></span><span class="kv">Gastos<b>' + money(R.gas) + '</b></span><span class="kv">En metas<b>' + money(R.ap) + '</b></span></div></a>';
      var cambio = Rp.bal ? (R.bal - Rp.bal) / Math.abs(Rp.bal) : null;
      out += '<div class="grid2"><div class="card line" style="gap:8px;padding:18px"><span class="soft" style="font-size:12px">Tasa de ahorro</span><span class="num" style="font-size:26px;font-weight:600">' + Math.round(R.tasa * 100) + '%</span><div class="bar" style="height:6px"><i style="width:' + clamp(R.tasa, 0, 1) * 100 + '%"></i></div><span class="soft" style="font-size:11.5px">de tus ingresos del mes</span></div>' +
        '<div class="card line" style="gap:8px;padding:18px"><span class="soft" style="font-size:12px">Ahorro del mes</span><span class="num" style="font-size:22px;font-weight:600;line-height:31px">' + money(R.bal) + '</span><span class="soft" style="font-size:11.5px;line-height:1.4">' + (cambio === null ? 'Ingresos menos gastos' : (cambio >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(cambio * 100)) + ' % frente al mes anterior') + '</span></div></div>';
    } else {
      out += '<div class="empty"><span class="serif" style="font-size:21px">Empieza por tus números</span><p>Registra tus ingresos y gastos del mes para ver cuánto tienes disponible.</p><a class="btn sm" href="#/finanzas?nuevo=1">Registrar un movimiento</a></div>';
    }
    out += '<a href="#/dia" class="card line" style="padding:24px 22px;gap:12px"><div class="between"><span class="lab">Carta del día</span><span class="soft" style="font-size:11.5px">' + msg[0] + '</span></div><p class="serif" style="margin:0;font-style:italic;font-size:23px;line-height:1.2">«' + esc(msg[1]) + '»</p><span class="link">Leer la reflexión completa →</span></a>';
    var nx = sell.find(function (c) { return c.abre > hoy(); });
    out += '<div class="grid2"><a href="#/cartas" class="card" style="background:linear-gradient(160deg,var(--card),var(--s1));gap:10px;padding:18px"><svg width="72" height="50" viewBox="0 0 72 50" aria-hidden="true"><rect x="1" y="1" width="70" height="48" rx="4" style="fill:var(--card);stroke:var(--s2)"/><path d="M1 3 36 28 71 3" fill="none" style="stroke:var(--s2)"/><circle cx="36" cy="28" r="9" style="fill:var(--s4)"/></svg><span class="serif" style="font-size:20px;line-height:1.1">Mi sobre secreto</span><span class="soft" style="font-size:11.5px;line-height:1.4">' +
      (nx ? (sell.length - listas.length) + ((sell.length - listas.length) === 1 ? ' carta sellada' : ' cartas selladas') + ' · la próxima se abre en ' + restante(nx.abre).d + ' días' : listas.length ? 'Tienes una carta lista' : 'Escríbele a tu yo del futuro') + '</span></a>' +
      '<a href="#/vision" class="card" style="background:linear-gradient(160deg,var(--card),var(--s1));gap:10px;padding:18px"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3px;width:72px;height:50px"><span style="grid-row:span 2;border-radius:4px;background:var(--s3)"></span><span style="border-radius:4px;background:var(--s2)"></span><span style="border-radius:4px;background:var(--s4)"></span><span style="grid-column:span 2;border-radius:4px;background:var(--s2)"></span></div><span class="serif" style="font-size:20px;line-height:1.1">Mi visión</span><span class="soft" style="font-size:11.5px;line-height:1.4">' +
      (D.vision.length ? D.vision.length + (D.vision.length === 1 ? ' sueño en tu tablero' : ' sueños en tu tablero') : 'Crea tu tablero de sueños') + '</span></a></div>';
    return out + nav('inicio');
  };

  // finanzas
  var FP = { tipo: 'mes', k: mk(hoy()), cat: '' };
  V.finanzas = function (q) {
    var P = FP, R = resumen(P, P.cat), titulo = P.tipo === 'mes' ? cap(MESL[+P.k.slice(5) - 1]) + ' ' + P.k.slice(0, 4) : 'Año ' + P.k.slice(0, 4);
    if (q && q.nuevo) setTimeout(function () { formMov(); }, 50);
    var out = head('Mis finanzas', '', '') +
      '<div class="between"><div class="row" style="gap:2px;border:1px solid var(--s2);border-radius:22px;padding:2px"><button class="back" style="margin:0" data-act="per" data-v="-1" aria-label="Periodo anterior">' + ico('back', 18) + '</button><b style="font-size:13px;min-width:110px;text-align:center">' + titulo + '</b><button class="back" style="margin:0" data-act="per" data-v="1" aria-label="Periodo siguiente">' + ico('next', 18) + '</button></div>' +
      '<div class="seg" style="width:120px"><button data-act="ptipo" data-v="mes" class="' + (P.tipo === 'mes' ? 'on' : '') + '">Mes</button><button data-act="ptipo" data-v="año" class="' + (P.tipo === 'año' ? 'on' : '') + '">Año</button></div></div>' +
      '<label class="field" style="margin-top:-4px"><span class="sr" style="position:absolute;left:-9999px">Filtrar por categoría</span><select data-change="pcat" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>' + ING.concat(GAS).map(function (c) { return '<option' + (c === P.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>';
    if (!D.movs.length) {
      return out + '<div class="empty"><span class="serif" style="font-size:22px">Aún no hay movimientos</span><p>Registra tu primer ingreso o gasto. El balance, las gráficas y tu dinero disponible se calculan solos.</p><button class="btn sm" data-act="nuevoMov">Registrar movimiento</button></div>' + fab() + nav('finanzas');
    }
    out += '<div class="hero"><div style="display:flex;flex-direction:column;gap:6px"><span class="lab" style="color:var(--deep)">Balance ' + (P.cat ? '· ' + esc(P.cat) : '') + '</span><span class="num serif" style="font-size:42px;line-height:1">' + money(R.bal) + '</span><span style="font-size:12.5px">Ingresos menos gastos' + (R.ing ? ' · tasa de ahorro ' + Math.round(R.tasa * 100) + ' %' : '') + '</span></div>' +
      (P.cat ? '' : '<div class="grid2"><div style="background:var(--card);border-radius:18px;padding:14px" class="kv">Disponible<b>' + money(R.disp) + '</b></div><div style="background:var(--card);border-radius:18px;padding:14px" class="kv">Apartado para metas<b>' + money(R.ap) + '</b></div></div><span style="font-size:11.5px;line-height:1.45">Tus aportes a metas se descuentan del disponible sin contarse como gasto.</span>') + '</div>';
    var mx = Math.max(R.ing, R.gas, 1);
    out += '<div class="card"><span class="lab">Ingresos frente a gastos</span>' +
      '<div style="display:flex;flex-direction:column;gap:6px"><div class="between" style="font-size:13px"><span>Ingresos</span><b class="num">' + money(R.ing) + '</b></div><div style="height:12px;border-radius:6px;background:var(--s1)"><div style="width:' + R.ing / mx * 100 + '%;height:12px;border-radius:6px;background:linear-gradient(90deg,var(--ink),var(--deep))"></div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:6px"><div class="between" style="font-size:13px"><span>Gastos</span><b class="num">' + money(R.gas) + '</b></div><div style="height:12px;border-radius:6px;background:var(--s1)"><div style="width:' + R.gas / mx * 100 + '%;height:12px;border-radius:6px;background:linear-gradient(90deg,var(--s2),var(--s3))"></div></div></div></div>';
    var porCat = {};
    R.mv.filter(function (x) { return x.tipo === 'gasto'; }).forEach(function (x) { porCat[x.cat] = (porCat[x.cat] || 0) + x.monto; });
    var cats = Object.keys(porCat).map(function (k) { return [k, porCat[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    if (cats.length && !P.cat) {
      var top = cats.slice(0, 5); if (cats.length > 5) top.push(['Otras ' + (cats.length - 5), sum(cats.slice(5), function (x) { return x[1]; })]);
      var r = 52, C = 2 * Math.PI * r, off = 0, segs = '';
      top.forEach(function (x, i) { var L = x[1] / R.gas * C; segs += '<circle cx="66" cy="66" r="' + r + '" fill="none" style="stroke:' + TONOS[i] + '" stroke-width="18" stroke-dasharray="' + Math.max(0, L - (top.length > 1 ? 2 : 0)).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>'; off += L; });
      out += '<div class="card"><div class="between"><span class="lab">Distribución de gastos</span><span class="soft" style="font-size:12px">' + cats.length + (cats.length === 1 ? ' categoría' : ' categorías') + '</span></div><div class="row" style="gap:18px;align-items:center">' +
        '<svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="Gráfica circular de gastos" style="flex:none"><circle cx="66" cy="66" r="52" fill="none" style="stroke:var(--s1)" stroke-width="18"/><g transform="rotate(-90 66 66)">' + segs + '</g><text x="66" y="63" text-anchor="middle" style="font:600 14px Manrope,sans-serif;fill:var(--deep)">' + esc(moneyShort(R.gas)) + '</text><text x="66" y="80" text-anchor="middle" style="font:500 10px Manrope,sans-serif;fill:var(--ink)">gastado</text></svg>' +
        '<div style="flex:1;display:flex;flex-direction:column;gap:9px;min-width:0">' + top.map(function (x, i) { return '<div class="legend"><i style="background:' + TONOS[i] + ';box-shadow:inset 0 0 0 1px var(--s2)"></i><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x[0]) + '</span><b class="num">' + Math.round(x[1] / R.gas * 100) + '%</b></div>'; }).join('') + '</div></div></div>';
    }
    // evolución 6 meses
    var base = P.tipo === 'mes' ? P.k : mk(hoy()), ms = [];
    for (var i = 5; i >= 0; i--) { var k = addM(base, -i), x = resumen({ tipo: 'mes', k: k }, P.cat); ms.push({ k: k, ing: x.ing, gas: x.gas, bal: x.bal }); }
    var mxv = Math.max.apply(null, ms.map(function (m) { return Math.max(m.ing, m.gas); }).concat([1]));
    var mnB = Math.min.apply(null, ms.map(function (m) { return m.bal; }).concat([0])), mxB = Math.max.apply(null, ms.map(function (m) { return m.bal; }).concat([1]));
    var pts = ms.map(function (m, i) { return (i * 60.4).toFixed(1) + ',' + (110 - (m.bal - mnB) / (mxB - mnB || 1) * 96).toFixed(1); });
    var zeroY = (110 - (0 - mnB) / (mxB - mnB || 1) * 96).toFixed(1);
    out += '<div class="card"><div class="between"><span class="lab">Evolución del ahorro</span><span class="soft" style="font-size:12px">6 meses</span></div>' +
      '<svg viewBox="-4 0 310 120" width="100%" height="120" role="img" aria-label="Ahorro de los últimos seis meses" preserveAspectRatio="none"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--s3);stop-opacity:.5"/><stop offset="1" style="stop-color:var(--s3);stop-opacity:0"/></linearGradient></defs>' +
      '<path d="M0 ' + zeroY + 'H302" style="stroke:var(--s1)" stroke-dasharray="3 4"/><path d="M' + pts.join(' L') + ' L302 120 L0 120Z" fill="url(#ga)"/><polyline points="' + pts.join(' ') + '" fill="none" style="stroke:var(--deep)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>' +
      '<div class="between soft" style="font-size:11px">' + ms.map(function (m) { return '<span>' + cap(MES[+m.k.slice(5) - 1]) + '</span>'; }).join('') + '</div>' +
      '<div style="display:flex;align-items:flex-end;height:96px;margin-top:6px">' + ms.map(function (m) { return '<div style="flex:1;display:flex;align-items:flex-end;justify-content:center;gap:3px"><span title="Ingresos" style="width:10px;border-radius:4px 4px 2px 2px;background:var(--deep);height:' + Math.round(m.ing / mxv * 92) + 'px"></span><span title="Gastos" style="width:10px;border-radius:4px 4px 2px 2px;background:var(--s3);height:' + Math.round(m.gas / mxv * 92) + 'px"></span></div>'; }).join('') + '</div>' +
      '<div class="row soft" style="font-size:11.5px;gap:14px"><span class="legend" style="font-size:11.5px"><i style="background:var(--deep)"></i>Ingresos</span><span class="legend" style="font-size:11.5px"><i style="background:var(--s3)"></i>Gastos</span></div></div>';
    var lista = R.mv.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (b.creado || 0) - (a.creado || 0); });
    out += '<div class="card" style="gap:0"><div class="between" style="padding-bottom:6px"><span class="lab">Movimientos</span><span class="soft" style="font-size:12px">' + lista.length + '</span></div>' +
      (lista.length ? lista.map(function (x) {
        return '<button class="list-row" data-act="editMov" data-id="' + x.id + '"><span class="ic" style="background:' + (x.tipo === 'ingreso' ? 'var(--s2)' : 'var(--s1)') + '">' + (x.tipo === 'ingreso' ? '+' : '−') + '</span><span class="grow"><b>' + esc(x.nota || x.cat) + '</b><span>' + esc(x.cat) + ' · ' + fd(x.fecha) + '</span></span><b class="num" style="font-size:14px">' + (x.tipo === 'ingreso' ? '+' : '−') + money(x.monto) + '</b></button>';
      }).join('') : '<p class="soft" style="font-size:13px;margin:8px 0 0">No hay movimientos en este periodo.</p>') + '</div>';
    return out + fab() + nav('finanzas');
  };
  var fab = function () { return '<button class="fab" data-act="nuevoMov" aria-label="Registrar movimiento">' + ico('plus', 24) + '</button>'; };
  function formMov(id) {
    var m = id ? D.movs.find(function (x) { return x.id === id; }) : null;
    var st = { tipo: m ? m.tipo : 'gasto', cat: m ? m.cat : '' };
    function catsHTML() { return (st.tipo === 'gasto' ? GAS : ING).map(function (c) { return '<button type="button" class="chip' + (c === st.cat ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join(''); }
    var s = openSheet('<div class="between"><h2>' + (m ? 'Editar movimiento' : 'Nuevo movimiento') + '</h2><button class="back" style="margin:0" data-close aria-label="Cerrar">' + ico('x', 20) + '</button></div>' +
      '<form id="fMov" style="display:flex;flex-direction:column;gap:16px"><div class="seg"><button type="button" data-tipo="gasto">Gasto</button><button type="button" data-tipo="ingreso">Ingreso</button></div>' +
      '<label style="display:flex;flex-direction:column;align-items:center;gap:4px"><span class="lab">Valor</span><input class="amount num" name="monto" inputmode="decimal" autocomplete="off" required placeholder="0" value="' + (m ? esc(fmtInput(m.monto)) : '') + '"><span class="soft" style="font-size:12px">' + MONEDAS[cur()][0] + ' (' + cur() + ')</span></label>' +
      '<div class="field">Categoría<div class="chips" id="cats" style="margin-top:4px"></div></div>' +
      '<div class="grid2"><label class="field">Fecha<input type="date" name="fecha" required value="' + (m ? m.fecha : hoy()) + '"></label><label class="field">Nota (opcional)<input name="nota" maxlength="60" value="' + esc(m ? m.nota : '') + '" placeholder="Ej.: mercado"></label></div>' +
      '<button class="btn" type="submit">Guardar</button>' + (m ? '<button type="button" class="btn danger" data-del>Eliminar movimiento</button>' : '') + '</form>');
    function pintar() {
      s.querySelectorAll('[data-tipo]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tipo') === st.tipo); });
      s.querySelector('#cats').innerHTML = catsHTML();
    }
    pintar();
    s.querySelector('[data-close]').onclick = closeSheet;
    s.querySelectorAll('[data-tipo]').forEach(function (b) { b.onclick = function () { st.tipo = b.getAttribute('data-tipo'); st.cat = ''; pintar(); }; });
    s.querySelector('#cats').onclick = function (e) { var b = e.target.closest('[data-cat]'); if (b) { st.cat = b.getAttribute('data-cat'); pintar(); } };
    var inp = s.querySelector('[name=monto]');
    inp.addEventListener('blur', function () { var n = parseNum(inp.value); if (n > 0) inp.value = fmtInput(n); });
    if (!m) setTimeout(function () { inp.focus(); }, 250);
    s.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, monto = parseNum(f.monto.value);
      if (!(monto > 0)) { toast('Escribe un valor mayor que cero.'); return; }
      if (!st.cat) { toast('Elige una categoría.'); return; }
      if (!f.fecha.value) { toast('Elige una fecha.'); return; }
      var o = m || { id: uid(), creado: Date.now() };
      o.tipo = st.tipo; o.cat = st.cat; o.monto = monto; o.fecha = f.fecha.value; o.nota = f.nota.value.trim();
      if (!m) D.movs.push(o);
      if (save()) { closeSheet(); toast(m ? 'Movimiento actualizado' : (st.tipo === 'gasto' ? 'Gasto registrado' : 'Ingreso registrado')); FP.k = FP.tipo === 'mes' ? mk(o.fecha) : FP.k; render(); }
    };
    var del = s.querySelector('[data-del]');
    if (del) del.onclick = function () { confirmar('¿Eliminar este movimiento?', 'Se quitará de tu historial y de tus balances.', 'Eliminar', true).then(function (ok) { if (ok) { D.movs = D.movs.filter(function (x) { return x.id !== m.id; }); save(); toast('Movimiento eliminado'); render(); } }); };
  }

  // metas
  V.metas = function () {
    var out = head('Mis metas', '', '<a class="btn sm" href="#/meta-nueva">+ Nueva meta</a>');
    if (!D.metas.length) return out + '<div class="empty"><span class="serif" style="font-size:22px">Ponle cifra y fecha a un sueño</span><p>Un viaje, tu casa, un computador, tu negocio… La app calcula cuánto ahorrar cada mes y te muestra si vas al día.</p><a class="btn sm" href="#/meta-nueva">Crear mi primera meta</a></div>' + nav('metas');
    var act = D.metas.filter(function (m) { return m.estado !== 'cumplida'; });
    var tAh = sum(act, function (m) { return Math.min(ahorradoMeta(m.id), m.objetivo); }), tObj = sum(act, function (m) { return m.objetivo; }), p = tObj ? tAh / tObj : 0;
    if (act.length) out += '<div class="hero" style="flex-direction:row;align-items:center;gap:16px;padding:18px 20px">' + ring(p, 84, Math.round(p * 100) + '%') + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="lab" style="color:var(--deep)">Progreso total · ' + act.length + (act.length === 1 ? ' activa' : ' activas') + '</span><span class="num" style="font-size:18px;font-weight:600">' + money(tAh) + '</span><span class="num" style="font-size:12px">de ' + money(tObj) + ' · faltan ' + money(Math.max(0, tObj - tAh)) + '</span></div></div>';
    var orden = D.metas.slice().sort(function (a, b) { return (a.estado === 'cumplida') - (b.estado === 'cumplida') || (a.fin < b.fin ? -1 : 1); });
    return out + orden.map(goalCard).join('') + nav('metas');
  };
  function goalCard(m) {
    var x = infoMeta(m);
    return '<a href="#/meta/' + m.id + '" class="goal"><div class="photo">' + (m.foto ? '<img data-img="' + m.foto + '" alt="">' : '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--card);opacity:.8">' + ico('img', 40) + '</div>') +
      '<span class="pill st">' + x.estado[0] + '</span></div><div style="padding:18px;display:flex;flex-direction:column;gap:12px"><div class="between" style="align-items:baseline"><span class="serif" style="font-size:23px;line-height:1.1">' + esc(m.nombre) + '</span><b class="num" style="font-size:15px">' + Math.round(x.pct * 100) + '%</b></div>' +
      '<div class="bar"><i style="width:' + x.pct * 100 + '%"></i></div><div class="grid3"><span class="kv">Ahorrado<b>' + money(x.ah) + '</b></span><span class="kv">Falta<b>' + money(x.falta) + '</b></span><span class="kv">Fecha<b>' + fd(m.fin) + '</b></span></div></div></a>';
  }
  V.metaForm = function (id) {
    app.className = 'full';
    var m = id ? D.metas.find(function (x) { return x.id === id; }) : null;
    if (id && !m) return V.noEncontrado();
    var ini = m ? m.inicio : hoy(), fin = m ? m.fin : addMonthsISO(hoy(), 12), cat = m ? m.cat : 'Viajes';
    return head(m ? 'Editar meta' : 'Nueva meta', m ? '#/meta/' + m.id : '#/metas') +
      '<form id="fMeta" data-id="' + (m ? m.id : '') + '" style="display:flex;flex-direction:column;gap:16px">' +
      '<label style="height:150px;border-radius:24px;border:1.5px dashed var(--s3);background:linear-gradient(160deg,var(--card),var(--s1));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;overflow:hidden;position:relative;cursor:pointer" id="fotoBox">' +
      (m && m.foto ? '<img data-img="' + m.foto + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' : '') +
      '<span style="position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;' + (m && m.foto ? 'background:rgba(255,253,251,.85);padding:8px 14px;border-radius:14px' : '') + '">' + ico('img', 28) + '<b style="font-size:14px">' + (m && m.foto ? 'Cambiar fotografía' : 'Añade una fotografía') + '</b></span>' +
      '<input type="file" accept="image/*" name="foto" style="position:absolute;opacity:0;width:1px;height:1px"></label>' +
      '<label class="field">Nombre de la meta<input name="nombre" required maxlength="50" placeholder="Ej.: Viaje a Tailandia" value="' + esc(m ? m.nombre : '') + '"></label>' +
      '<label class="field">Descripción (opcional)<textarea name="desc" rows="2" maxlength="300" placeholder="¿Por qué es importante para ti?">' + esc(m ? m.desc : '') + '</textarea></label>' +
      '<div class="field">Categoría<div class="chips" style="margin-top:4px">' + MCAT.map(function (c) { return '<button type="button" class="chip' + (c === cat ? ' on' : '') + '" data-mcat="' + c + '">' + c + '</button>'; }).join('') + '</div><input type="hidden" name="cat" value="' + esc(cat) + '"></div>' +
      '<div class="grid2"><label class="field">Valor objetivo<input name="objetivo" inputmode="decimal" required placeholder="0" value="' + (m ? esc(fmtInput(m.objetivo)) : '') + '"></label>' +
      (m ? '<div class="field">Ahorrado hasta hoy<div style="min-height:48px;display:flex;align-items:center;font-weight:600;color:var(--deep)" class="num">' + money(ahorradoMeta(m.id)) + '</div></div>' : '<label class="field">Ahorro inicial<input name="inicial" inputmode="decimal" placeholder="0"></label>') +
      '<label class="field">Fecha de inicio<input type="date" name="inicio" required value="' + ini + '"></label><label class="field">Fecha objetivo<input type="date" name="fin" required value="' + fin + '"></label></div>' +
      '<div class="hero" style="padding:18px 20px" id="plan"></div>' +
      '<button class="btn" type="submit">' + (m ? 'Guardar cambios' : 'Crear meta') + '</button>' + (m ? '<p class="soft" style="margin:0;font-size:12px;text-align:center">Si cambias el valor o la fecha, el plan se recalcula y tu historial de aportes se conserva.</p>' : '') + '</form>';
  };
  function montarMetaForm() {
    var f = $('#fMeta'); if (!f) return;
    var id = f.getAttribute('data-id'), m = id ? D.metas.find(function (x) { return x.id === id; }) : null, nuevaFoto = null;
    function plan() {
      var obj = parseNum(f.objetivo.value) || 0, ya = m ? ahorradoMeta(m.id) : (parseNum(f.inicial && f.inicial.value) || 0);
      var falta = Math.max(0, obj - ya), ini = f.inicio.value, fin = f.fin.value, t = hoy() > ini ? hoy() : ini;
      var d = fin && ini ? days(t, fin) : 0, meses = Math.max(1, Math.ceil(d / 30.44)), sem = Math.max(1, Math.ceil(d / 7));
      $('#plan').innerHTML = '<span class="lab" style="color:var(--deep)">Tu plan, calculado automáticamente</span>' +
        (fin && ini && fin <= ini ? '<span style="font-size:13px">La fecha objetivo debe ser posterior a la de inicio.</span>' :
          '<div class="grid3"><span class="kv" style="color:var(--deep)">Plazo<b>' + meses + (meses === 1 ? ' mes' : ' meses') + '</b></span><span class="kv" style="color:var(--deep)">Cada mes<b>' + money(falta / meses) + '</b></span><span class="kv" style="color:var(--deep)">Cada semana<b>≈ ' + money(falta / sem) + '</b></span></div>');
    }
    f.addEventListener('input', plan); plan();
    f.querySelectorAll('[data-mcat]').forEach(function (b) { b.onclick = function () { f.cat.value = b.getAttribute('data-mcat'); f.querySelectorAll('[data-mcat]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    ['objetivo', 'inicial'].forEach(function (n) { if (f[n]) f[n].addEventListener('blur', function () { var v = parseNum(f[n].value); if (v > 0) f[n].value = fmtInput(v); }); });
    f.foto.onchange = function () {
      var file = f.foto.files[0]; if (!file) return;
      toast('Preparando la fotografía…');
      guardarImagen(file).then(function (imgId) {
        if (nuevaFoto) delImg(nuevaFoto); nuevaFoto = imgId;
        var box = $('#fotoBox'), im = box.querySelector('img');
        if (!im) { im = document.createElement('img'); im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; box.prepend(im); }
        im.setAttribute('data-img', imgId); hydrate(box);
      }).catch(function () { toast('No se pudo leer esa imagen. Prueba con otra.'); });
    };
    f.onsubmit = function (e) {
      e.preventDefault();
      var obj = parseNum(f.objetivo.value), ini = f.inicio.value, fin = f.fin.value;
      if (!f.nombre.value.trim()) { toast('Escribe el nombre de la meta.'); return; }
      if (!(obj > 0)) { toast('Escribe el valor objetivo.'); return; }
      if (!ini || !fin || fin <= ini) { toast('La fecha objetivo debe ser posterior a la de inicio.'); return; }
      var o = m || { id: uid(), creada: hoy(), estado: 'activa' };
      o.nombre = f.nombre.value.trim(); o.desc = f.desc.value.trim(); o.cat = f.cat.value; o.objetivo = obj; o.inicio = ini; o.fin = fin;
      if (nuevaFoto) { if (o.foto) delImg(o.foto); o.foto = nuevaFoto; }
      if (o.estado === 'cumplida' && ahorradoMeta(o.id) < obj) o.estado = 'activa';
      if (!m) {
        D.metas.push(o);
        var ii = parseNum(f.inicial.value);
        if (ii > 0) D.aportes.push({ id: uid(), metaId: o.id, fecha: ini <= hoy() ? ini : hoy(), monto: ii, nota: 'Ahorro inicial', inicial: true });
      }
      if (save()) { nuevaFoto = null; toast(m ? 'Meta actualizada' : 'Meta creada'); location.hash = '#/meta/' + o.id; }
    };
  }
  V.meta = function (id) {
    var m = D.metas.find(function (x) { return x.id === id; });
    if (!m) return V.noEncontrado();
    var x = infoMeta(m), ap = D.aportes.filter(function (a) { return a.metaId === id; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    var out = '<div class="photo" style="height:250px;margin:calc(-28px - env(safe-area-inset-top)) -20px 0;padding:calc(env(safe-area-inset-top) + 24px) 20px 22px;display:flex;flex-direction:column;justify-content:space-between;color:var(--card)">' +
      (m.foto ? '<img data-img="' + m.foto + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(30,22,26,.25),transparent 40%,rgba(30,22,26,.55))"></div>' : '') +
      '<div class="between" style="position:relative"><a href="#/metas" aria-label="Volver" style="width:44px;height:44px;border-radius:50%;background:rgba(255,253,251,.28);display:flex;align-items:center;justify-content:center">' + ico('back', 20) + '</a><a href="#/meta-editar/' + m.id + '" style="height:38px;padding:0 16px;border-radius:19px;background:rgba(255,253,251,.28);display:flex;align-items:center;font-size:13px;font-weight:600">Editar</a></div>' +
      '<div style="position:relative;display:flex;flex-direction:column;gap:4px"><span class="lab" style="color:var(--card)">' + esc(m.cat) + '</span><h1 style="font-size:34px;color:var(--card)">' + esc(m.nombre) + '</h1></div></div>';
    out += '<div class="card" style="flex-direction:row;align-items:center;gap:16px">' + ring(x.pct, 92, Math.round(x.pct * 100) + '%', '', 'var(--s4)').replace('stroke:var(--card);stroke-opacity:.6', 'stroke:var(--s1)') +
      '<div style="display:flex;flex-direction:column;gap:5px;min-width:0"><span class="pill">' + x.estado[0] + '</span><span class="num" style="font-size:20px;font-weight:600">' + money(x.ah) + '</span><span class="num soft" style="font-size:12px">de ' + money(x.obj) + ' · faltan ' + money(x.falta) + '</span></div></div>';
    if (m.desc) out += '<p class="serif soft" style="margin:0 4px;font-style:italic;font-size:18px;line-height:1.35">' + esc(m.desc) + '</p>';
    var dif = x.ah - x.esperado;
    out += '<div class="card"><span class="lab">Plan frente a realidad</span><div class="grid3"><span class="kv">Deberías tener<b>' + money(x.esperado) + '</b></span><span class="kv">Tienes<b>' + money(x.ah) + '</b></span><span class="kv">Diferencia<b>' + (dif >= 0 ? '+' : '−') + money(Math.abs(dif)) + '</b></span></div>';
    // gráfica acumulada mensual
    var kIni = mk(m.inicio), kFin = mk(hoy() < m.fin ? hoy() : m.fin); if (kFin < kIni) kFin = kIni;
    var ks = [], k = kIni; while (k <= kFin && ks.length < 60) { ks.push(k); k = addM(k, 1); }
    if (ks.length > 1) {
      var tot = Math.max(1, days(m.inicio, m.fin)), acc = 0;
      var real = ks.map(function (kk) { acc = sum(D.aportes.filter(function (a) { return a.metaId === id && mk(a.fecha) <= kk; }), function (a) { return a.monto; }); return acc; });
      var esp = ks.map(function (kk) { var fin = addM(kk, 1) + '-01', dd = clamp(days(m.inicio, fin < m.fin ? fin : m.fin), 0, tot); return m.objetivo * dd / tot; });
      var mxv = Math.max.apply(null, real.concat(esp).concat([1])), n = ks.length - 1;
      var P1 = function (arr) { return arr.map(function (v, i) { return (i / n * 300).toFixed(1) + ',' + (112 - v / mxv * 100).toFixed(1); }).join(' '); };
      out += '<svg viewBox="-4 0 308 120" width="100%" height="120" preserveAspectRatio="none" role="img" aria-label="Ahorro acumulado real y esperado"><path d="M0 112H300" style="stroke:var(--s1)"/><polyline points="' + P1(esp) + '" fill="none" style="stroke:var(--s3)" stroke-width="1.6" stroke-dasharray="4 4"/><polyline points="' + P1(real) + '" fill="none" style="stroke:var(--deep)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>' +
        '<div class="row soft" style="font-size:11.5px;gap:16px"><span class="legend" style="font-size:11.5px"><i style="background:var(--deep);height:3px"></i>Real</span><span class="legend" style="font-size:11.5px"><i style="background:var(--s3);height:3px"></i>Esperado</span><span style="margin-left:auto">' + cap(MES[+kIni.slice(5) - 1]) + ' → ' + cap(MES[+kFin.slice(5) - 1]) + '</span></div>';
    }
    out += '<div style="padding:12px 14px;border-radius:16px;background:var(--s1);font-size:12.5px;line-height:1.5">' + (x.falta <= 0 ? '¡Alcanzaste el valor de esta meta!' : x.restan > 0 ? 'Para llegar el <b>' + fd(m.fin) + '</b>: <b class="num">' + money(x.mensual) + '</b> al mes, unos <b class="num">' + money(x.semanal) + '</b> a la semana.' : 'La fecha objetivo ya pasó. Puedes editar la meta y elegir una nueva fecha; tu historial se conserva.') + '</div></div>';
    // aportes por mes
    var meses = {}; ap.forEach(function (a) { meses[mk(a.fecha)] = (meses[mk(a.fecha)] || 0) + a.monto; });
    var mk6 = []; for (var i = 5; i >= 0; i--) mk6.push(addM(mk(hoy()), -i));
    var mx6 = Math.max.apply(null, mk6.map(function (kk) { return meses[kk] || 0; }).concat([x.mensual || 0, 1]));
    out += '<div class="card"><div class="between"><span class="lab">Aportes por mes</span>' + (x.falta > 0 && x.restan > 0 ? '<span class="soft" style="font-size:11.5px">Meta mensual: ' + money(x.mensual) + '</span>' : '') + '</div><div style="display:flex;align-items:flex-end;height:96px">' +
      mk6.map(function (kk, i) { return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;color:var(--ink)"><span style="width:22px;border-radius:6px 6px 2px 2px;background:' + (i === 5 ? 'var(--deep)' : 'var(--s3)') + ';height:' + Math.round((meses[kk] || 0) / mx6 * 74) + 'px"></span>' + cap(MES[+kk.slice(5) - 1]) + '</div>'; }).join('') + '</div></div>';
    out += '<div class="card" style="gap:0"><div class="between" style="padding-bottom:6px"><span class="lab">Historial de aportes</span><span class="soft" style="font-size:12px">' + ap.length + '</span></div>';
    var accs = {}, run = 0; ap.slice().reverse().forEach(function (a) { run += a.monto; accs[a.id] = run; });
    out += ap.length ? ap.map(function (a) { return '<button class="list-row" data-act="editAporte" data-id="' + a.id + '"><span class="grow"><b class="num">' + money(a.monto) + '</b><span>' + fd(a.fecha) + (a.nota ? ' · ' + esc(a.nota) : '') + '</span></span><span class="num soft" style="font-size:12px;text-align:right">Acumulado<br><b style="color:var(--deep)">' + money(accs[a.id]) + '</b></span></button>'; }).join('') : '<p class="soft" style="font-size:13px;margin:8px 0 0">Aún no hay aportes. Registra el primero.</p>';
    out += '</div><button class="btn" data-act="aporte" data-id="' + m.id + '">Registrar aporte</button>' +
      (m.estado === 'cumplida' ? '<button class="btn sec" data-act="reactivar" data-id="' + m.id + '">Volver a activar</button>' : '<button class="btn sec" data-act="cumplida" data-id="' + m.id + '">Marcar como cumplida</button>') +
      '<button class="btn danger" data-act="delMeta" data-id="' + m.id + '">Eliminar meta</button>';
    return out + nav('metas');
  };
  function formAporte(metaId, aid) {
    var a = aid ? D.aportes.find(function (x) { return x.id === aid; }) : null, m = D.metas.find(function (x) { return x.id === (a ? a.metaId : metaId); });
    var s = openSheet('<div class="between"><h2>' + (a ? 'Editar aporte' : 'Nuevo aporte') + '</h2><button class="back" style="margin:0" data-close aria-label="Cerrar">' + ico('x', 20) + '</button></div><span class="soft" style="font-size:13px;margin-top:-8px">' + esc(m ? m.nombre : '') + '</span>' +
      '<form style="display:flex;flex-direction:column;gap:16px"><label style="display:flex;flex-direction:column;align-items:center;gap:4px"><span class="lab">Cantidad aportada</span><input class="amount num" name="monto" inputmode="decimal" required placeholder="0" value="' + (a ? esc(fmtInput(a.monto)) : '') + '"></label>' +
      '<div class="grid2"><label class="field">Fecha<input type="date" name="fecha" required value="' + (a ? a.fecha : hoy()) + '"></label><label class="field">Nota (opcional)<input name="nota" maxlength="60" value="' + esc(a ? a.nota : '') + '"></label></div>' +
      '<button class="btn" type="submit">Guardar aporte</button>' + (a ? '<button type="button" class="btn danger" data-del>Eliminar aporte</button>' : '') +
      '<p class="soft" style="margin:0;font-size:12px;line-height:1.45;text-align:center">El aporte se aparta de tu dinero disponible del mes; no se cuenta como gasto.</p></form>');
    s.querySelector('[data-close]').onclick = closeSheet;
    var inp = s.querySelector('[name=monto]');
    inp.addEventListener('blur', function () { var n = parseNum(inp.value); if (n > 0) inp.value = fmtInput(n); });
    if (!a) setTimeout(function () { inp.focus(); }, 250);
    s.querySelector('form').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, n = parseNum(f.monto.value);
      if (!(n > 0)) { toast('Escribe una cantidad mayor que cero.'); return; }
      var o = a || { id: uid(), metaId: metaId };
      o.monto = n; o.fecha = f.fecha.value || hoy(); o.nota = f.nota.value.trim();
      if (!a) D.aportes.push(o);
      if (m && m.estado !== 'cumplida' && ahorradoMeta(m.id) >= m.objetivo) toast('¡Lo lograste! Alcanzaste tu meta.'); else toast(a ? 'Aporte actualizado' : 'Aporte registrado');
      save(); closeSheet(); render();
    };
    var del = s.querySelector('[data-del]');
    if (del) del.onclick = function () { confirmar('¿Eliminar este aporte?', 'Se quitará del historial y del progreso de la meta.', 'Eliminar', true).then(function (ok) { if (ok) { D.aportes = D.aportes.filter(function (x) { return x.id !== a.id; }); save(); render(); } }); };
  }

  // cartas
  function restante(fecha) {
    var ms = pdate(fecha) - new Date(); if (ms < 0) ms = 0;
    return { d: Math.floor(ms / 864e5), h: Math.floor(ms % 864e5 / 36e5), m: Math.floor(ms % 36e5 / 6e4) };
  }
  V.cartas = function () {
    var out = '<header style="display:flex;flex-direction:column;gap:6px;padding:0 4px"><h1>Mi sobre secreto</h1><p class="serif soft" style="margin:0;font-style:italic;font-size:18px">Cartas para la persona en la que te estás convirtiendo.</p></header>';
    var listas = D.cartas.filter(function (c) { return !c.abierta && c.abre <= hoy(); });
    var sell = D.cartas.filter(function (c) { return !c.abierta && c.abre > hoy(); }).sort(function (a, b) { return a.abre < b.abre ? -1 : 1; });
    var abiertas = D.cartas.filter(function (c) { return c.abierta; }).sort(function (a, b) { return a.abre < b.abre ? 1 : -1; });
    listas.forEach(function (c) { out += '<a href="#/carta/' + c.id + '" class="row" style="padding:14px 16px;border-radius:18px;background:var(--deep);color:var(--bg)">' + ico('carta', 28) + '<span class="grow"><b style="color:var(--bg)">Hoy se abre una carta</b><span style="color:var(--bg);opacity:.85">La escribiste el ' + fd(c.creada) + '</span></span><b style="font-size:13px">Abrir →</b></a>'; });
    if (sell.length) {
      var c = sell[0], r = restante(c.abre);
      out += '<a href="#/carta/' + c.id + '" style="padding:26px 20px 22px;border-radius:28px;background:linear-gradient(180deg,var(--s1),var(--bg));display:flex;flex-direction:column;align-items:center;gap:16px">' + sobreSVG(300, '<text x="22" y="174" style="font-family:Cormorant Garamond,serif;font-style:italic;font-size:15px;fill:var(--ink)">' + esc(c.titulo.slice(0, 34)) + '</text>') +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center"><span class="lab">Sellada · aún no puede abrirse</span><span style="font-size:13px">Creada el ' + fd(c.creada) + ' · se abre el <b>' + fd(c.abre) + '</b></span></div>' +
        '<div style="display:flex;gap:8px;width:100%"><div class="cd"><b class="num">' + r.d + '</b>días</div><div class="cd"><b class="num">' + r.h + '</b>horas</div><div class="cd"><b class="num">' + r.m + '</b>minutos</div></div></a>';
    } else if (!listas.length) {
      out += '<div class="empty" style="padding:30px 22px">' + sobreSVG(220) + '<span class="serif" style="font-size:22px">Escríbele a tu yo del futuro</span><p>Escribe una carta, elige cuándo abrirla y séllala. No podrás leerla hasta ese día.</p></div>';
    }
    out += '<a class="btn" href="#/escribir">Escribir una carta para mi futuro</a>';
    if (sell.length || abiertas.length) {
      out += '<div style="display:flex;flex-direction:column;gap:10px"><span class="lab" style="padding:0 4px">Tus cartas · ' + D.cartas.length + '</span>' + sell.concat(abiertas).map(function (c) {
        return '<a href="#/carta/' + c.id + '" class="row card line" style="flex-direction:row;padding:14px 16px;gap:12px"><svg width="34" height="24" viewBox="0 0 34 24" aria-hidden="true"><rect x=".5" y=".5" width="33" height="23" rx="2" style="fill:var(--card);stroke:var(--s2)"/><path d="M1 1 17 ' + (c.abierta ? '-8' : '13') + ' 33 1" fill="none" style="stroke:var(--s2)"/>' + (c.abierta ? '' : '<circle cx="17" cy="13" r="4.5" style="fill:var(--s4)"/>') + '</svg><span class="grow"><b>' + esc(c.titulo) + '</b><span>' + (c.abierta ? 'Abierta el ' + fd(c.abiertaEl || c.abre) : 'Sellada · se abre el ' + fd(c.abre)) + '</span></span></a>';
      }).join('') + '</div>';
    }
    return out + nav('cartas');
  };
  var ESC = { plazo: '6m', fecha: '' };
  V.escribir = function () {
    app.className = 'full';
    var min = iso(new Date(Date.now() + 864e5));
    return head('Una carta para mi futuro', '#/cartas') +
      '<form id="fCarta" style="display:flex;flex-direction:column;gap:18px"><div class="letter"><input name="titulo" required maxlength="60" placeholder="Título de tu carta" style="font-size:26px;font-weight:500" aria-label="Título"><textarea name="texto" required rows="8" placeholder="Querida yo del futuro…" aria-label="Contenido de la carta"></textarea></div>' +
      '<div style="display:flex;flex-direction:column;gap:10px"><span class="lab">¿Cuándo quieres abrirla?</span><div class="grid2" id="plazos">' +
      [['3m', '3 meses'], ['6m', '6 meses'], ['1a', '1 año'], ['pf', 'Fecha personalizada']].map(function (p) { return '<button type="button" class="chip' + (p[0] === ESC.plazo ? ' on' : '') + '" data-plazo="' + p[0] + '" style="height:46px;justify-content:center;border-radius:16px">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<label class="field" id="fpers" style="display:' + (ESC.plazo === 'pf' ? 'flex' : 'none') + '">Elige la fecha<input type="date" name="fecha" min="' + min + '"></label>' +
      '<div style="padding:12px 14px;border-radius:14px;background:var(--s1);font-size:13px" class="between"><span>Se abrirá el</span><b id="fechaAbre"></b></div></div>' +
      '<button class="btn" type="submit"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" style="fill:var(--s4)"/><circle cx="12" cy="12" r="6" fill="none" style="stroke:var(--bg);stroke-opacity:.6" stroke-width=".9"/></svg>Sellar mi carta</button>' +
      '<p class="soft" style="margin:0;font-size:12px;line-height:1.45;text-align:center">Una vez sellada no podrás leerla ni editarla hasta esa fecha.</p></form>';
  };
  function fechaPlazo(f) {
    if (ESC.plazo === 'pf') return f.fecha.value;
    return addMonthsISO(hoy(), { '3m': 3, '6m': 6, '1a': 12 }[ESC.plazo]);
  }
  function montarEscribir() {
    var f = $('#fCarta'); if (!f) return;
    var borr = JSON.parse(sessionStorage.getItem('borrador') || 'null');
    if (borr) { f.titulo.value = borr.t || ''; f.texto.value = borr.x || ''; }
    function upd() {
      var fe = fechaPlazo(f); $('#fechaAbre').textContent = fe ? fdl(fe) : 'elige una fecha';
      $('#fpers').style.display = ESC.plazo === 'pf' ? 'flex' : 'none';
      f.querySelectorAll('[data-plazo]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-plazo') === ESC.plazo); });
    }
    upd();
    f.addEventListener('input', function () { upd(); try { sessionStorage.setItem('borrador', JSON.stringify({ t: f.titulo.value, x: f.texto.value })); } catch (e) {} });
    $('#plazos').onclick = function (e) { var b = e.target.closest('[data-plazo]'); if (b) { ESC.plazo = b.getAttribute('data-plazo'); upd(); } };
    f.onsubmit = function (e) {
      e.preventDefault();
      var fe = fechaPlazo(f);
      if (!f.titulo.value.trim() || !f.texto.value.trim()) { toast('Escribe el título y el contenido de tu carta.'); return; }
      if (!fe || fe <= hoy()) { toast('Elige una fecha futura para abrirla.'); return; }
      var c = { id: uid(), titulo: f.titulo.value.trim(), texto: f.texto.value, creada: hoy(), abre: fe, abierta: false };
      D.cartas.push(c);
      if (!save()) return;
      try { sessionStorage.removeItem('borrador'); } catch (er) {}
      animSellado(c);
    };
  }
  function animSellado(c) {
    app.className = 'full';
    app.innerHTML = '<div class="anim" style="min-height:calc(100dvh - 80px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center">' +
      '<svg width="320" viewBox="0 0 310 300" role="img" aria-label="El sobre se cierra y se estampa el sello" style="max-width:100%;height:auto">' + gradW +
      '<rect x="4" y="104" width="302" height="184" rx="8" style="fill:var(--card);stroke:var(--s2)"/><path d="M4 288 120 200M306 288 190 200" style="fill:none;stroke:var(--s1)"/>' +
      '<path class="flap" d="M5 108 155 212 305 108Z" style="fill:var(--bg);stroke:var(--s2);stroke-linejoin:round"/>' +
      '<g transform="translate(155 212)"><g class="wax"><path d="' + sealPath + '" fill="url(#gw)"/><circle r="24" fill="none" style="stroke:var(--card);stroke-opacity:.5"/><text y="8" text-anchor="middle" style="font-family:Cormorant Garamond,serif;font-size:22px;font-weight:600;fill:var(--card)">' + mono() + '</text></g></g>' +
      '<g class="stamp"><rect x="143" y="146" width="24" height="46" rx="6" style="fill:var(--deep)"/><rect x="131" y="188" width="48" height="16" rx="5" style="fill:var(--ink)"/></g></svg>' +
      '<div class="rise" style="display:flex;flex-direction:column;gap:8px;align-items:center"><h1 style="font-size:30px">Tu carta está sellada</h1><p class="soft" style="margin:0;font-size:14px;line-height:1.5;max-width:300px">La podrás abrir el ' + fdl(c.abre) + '. Hasta entonces, su contenido queda guardado sin mostrarse.</p>' +
      '<a class="btn sm" href="#/cartas" style="margin-top:10px">Ver mis cartas</a></div></div>';
    if (navigator.vibrate) setTimeout(function () { navigator.vibrate(30); }, 2100);
  }
  V.carta = function (id) {
    var c = D.cartas.find(function (x) { return x.id === id; });
    if (!c) return V.noEncontrado();
    if (!c.abierta && c.abre > hoy()) {
      var r = restante(c.abre);
      return head('Carta sellada', '#/cartas') + '<div style="display:flex;flex-direction:column;align-items:center;gap:18px;padding:10px 0">' + sobreSVG(320, '<text x="22" y="174" style="font-family:Cormorant Garamond,serif;font-style:italic;font-size:15px;fill:var(--ink)">' + esc(c.titulo.slice(0, 34)) + '</text>') +
        '<div style="text-align:center;display:flex;flex-direction:column;gap:6px"><span class="lab">Aún no puede abrirse</span><span style="font-size:13.5px">Creada el ' + fd(c.creada) + '<br>Se abre el <b>' + fdl(c.abre) + '</b></span></div>' +
        '<div style="display:flex;gap:8px;width:100%"><div class="cd"><b class="num">' + r.d + '</b>días</div><div class="cd"><b class="num">' + r.h + '</b>horas</div><div class="cd"><b class="num">' + r.m + '</b>minutos</div></div>' +
        '<p class="soft" style="margin:0;font-size:12.5px;line-height:1.5;text-align:center">El contenido permanece oculto hasta esa fecha. Cuando llegue, verás un aviso en Inicio.</p></div>' +
        '<button class="btn danger" data-act="delCarta" data-id="' + c.id + '" style="margin-top:auto">Eliminar carta sin leer</button>' + nav('cartas');
    }
    if (!c.abierta) {
      return head('Tu carta está lista', '#/cartas') + '<div style="display:flex;flex-direction:column;align-items:center;gap:22px;padding:20px 0;text-align:center">' + sobreSVG(320) +
        '<p class="serif" style="margin:0;font-size:22px;line-height:1.3">Escribiste esta carta el ' + fd(c.creada) + '.<br><em class="soft">Hoy es el día.</em></p><button class="btn" data-act="abrirCarta" data-id="' + c.id + '">Romper el sello</button></div>' + nav('cartas');
    }
    return head(esc(c.titulo), '#/cartas') + '<span class="soft" style="font-size:12.5px;margin:-8px 4px 0">Escrita el ' + fd(c.creada) + ' · abierta el ' + fd(c.abiertaEl || c.abre) + '</span>' +
      '<article class="letter" style="background-image:none"><p>' + esc(c.texto) + '</p></article>' +
      '<form id="fRef" data-id="' + c.id + '" class="hero"><span class="lab" style="color:var(--deep)">Lo que escribí y lo que hoy estoy viviendo</span><textarea name="ref" rows="4" placeholder="¿Qué ha cambiado desde que escribiste esta carta?" style="border:none;border-radius:14px;background:var(--card);padding:12px 14px;font-size:14px;line-height:1.5;resize:vertical;outline:none">' + esc(c.reflexion || '') + '</textarea><button class="btn sm" type="submit" style="align-self:flex-start">Guardar mi reflexión</button></form>' +
      '<a class="btn sec" href="#/escribir">Escribir una nueva carta</a><button class="btn danger" data-act="delCarta" data-id="' + c.id + '">Eliminar carta</button>' + nav('cartas');
  };
  function animApertura(c) {
    app.className = 'full';
    app.innerHTML = '<div class="open" style="min-height:calc(100dvh - 80px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px">' +
      '<svg width="320" viewBox="0 0 310 240" aria-hidden="true" style="max-width:100%;height:auto">' + gradW + '<rect x="4" y="44" width="302" height="184" rx="8" style="fill:var(--card);stroke:var(--s2)"/>' +
      '<path class="oflap" d="M5 48 155 152 305 48Z" style="fill:var(--bg);stroke:var(--s2)"/><g class="half1"><g transform="translate(155 152)"><path d="' + sealPath + '" fill="url(#gw)" style="clip-path:inset(0 50% 0 0)"/></g></g><g class="half2"><g transform="translate(155 152)"><path d="' + sealPath + '" fill="url(#gw)" style="clip-path:inset(0 0 0 50%)"/></g></g>' +
      '<path class="crack" d="M158 118 150 136 160 148 149 166 155 186" fill="none" style="stroke:var(--card)" stroke-width="2.4" stroke-dasharray="80" stroke-dashoffset="80"/></svg><p class="serif soft" style="font-size:20px;margin:0">Rompiendo el sello…</p></div>';
    if (navigator.vibrate) navigator.vibrate([20, 60, 20]);
    setTimeout(function () { c.abierta = true; c.abiertaEl = hoy(); save(); render(); }, 2300);
  }

  // carta del día
  var DIA_EXTRA = null;
  V.dia = function () {
    var i0 = idxDia(hoy()), i = DIA_EXTRA != null ? DIA_EXTRA : i0, m = MSG[i], fav = D.favs.indexOf(i) >= 0, d = new Date();
    var out = head('Carta del día', '#/inicio') + '<span class="soft" style="font-size:12.5px;margin:-8px 4px 0">' + cap(DIA[d.getDay()]) + ', ' + d.getDate() + ' de ' + MESL[d.getMonth()] + (DIA_EXTRA != null ? ' · inspiración extra' : '') + '</span>' +
      '<article class="daily"><div class="between"><span class="lab" style="color:var(--s4)">' + m[0] + '</span><span class="serif soft" style="font-style:italic;font-size:15px">n.º ' + pad(i + 1) + '</span></div>' +
      '<p class="serif" style="margin:0;font-weight:500;font-size:32px;line-height:1.13">' + esc(m[1]) + '</p><span style="width:44px;height:1px;background:var(--s3)"></span><p style="margin:0;font-size:14.5px;line-height:1.65;color:var(--ink)">' + esc(m[2]) + '</p></article>' +
      '<div class="row"><button class="round" data-act="fav" data-v="' + i + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Quitar de favoritos' : 'Guardar en favoritos') + '"><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" style="fill:' + (fav ? 'var(--s4)' : 'none') + '" aria-hidden="true">' + I.heart + '</svg></button>' +
      '<button class="round" data-act="compartir" data-v="' + i + '" aria-label="Compartir esta reflexión">' + ico('share', 20) + '</button><button class="btn" style="height:48px" data-act="otra">Otra inspiración</button></div>';
    var prev = []; for (var k = 1; k <= 6; k++) { var f = iso(new Date(Date.now() - k * 864e5)); prev.push([f, idxDia(f)]); }
    out += '<div style="display:flex;flex-direction:column;gap:10px"><span class="lab" style="padding:0 4px">Días anteriores</span>' + prev.map(function (p) { return '<button class="card line" data-act="verMsg" data-v="' + p[1] + '" style="flex-direction:row;align-items:center;padding:14px 16px;gap:12px;text-align:left"><span class="grow"><span>' + fd(p[0]) + ' · ' + MSG[p[1]][0] + '</span><b class="serif" style="font-size:17px;font-weight:500;white-space:normal">' + esc(MSG[p[1]][1]) + '</b></span></button>'; }).join('') + '</div>';
    if (D.favs.length) out += '<div style="display:flex;flex-direction:column;gap:10px"><span class="lab" style="padding:0 4px">Tus favoritas · ' + D.favs.length + '</span>' + D.favs.map(function (j) { return MSG[j] ? '<button class="card line" data-act="verMsg" data-v="' + j + '" style="flex-direction:row;padding:14px 16px;text-align:left"><span class="grow"><span>' + MSG[j][0] + '</span><b class="serif" style="font-size:17px;font-weight:500;white-space:normal">' + esc(MSG[j][1]) + '</b></span></button>' : ''; }).join('') + '</div>';
    return out + nav('inicio');
  };

  // visión
  var VIS = { cat: '', vista: 'collage' };
  V.vision = function () {
    var out = head('Mi visión', '#/inicio', '<button class="btn sm" data-act="addVision">+ Añadir</button>');
    if (!D.vision.length) return out + '<div class="empty"><span class="serif" style="font-size:22px">Tu tablero de sueños</span><p>Sube fotografías y escribe frases de la vida que quieres construir. Puedes vincular cada imagen con una de tus metas.</p><button class="btn sm" data-act="addVision">Añadir mi primer sueño</button></div>' + nav('inicio');
    out += '<div class="chips scroll">' + [''].concat(VCAT).map(function (c) { return '<button class="chip' + (c === VIS.cat ? ' on' : '') + '" data-act="vcat" data-v="' + esc(c) + '">' + (c || 'Todas') + '</button>'; }).join('') + '</div>';
    var it = D.vision.filter(function (v) { return !VIS.cat || v.cat === VIS.cat; });
    out += '<div class="between"><span class="lab">' + (VIS.cat || 'Todas') + ' · ' + it.length + '</span><div class="seg" style="width:190px"><button data-act="vvista" data-v="collage" class="' + (VIS.vista === 'collage' ? 'on' : '') + '">Collage</button><button data-act="vvista" data-v="grid" class="' + (VIS.vista === 'grid' ? 'on' : '') + '">Cuadrícula</button></div></div>';
    if (!it.length) return out + '<p class="soft" style="font-size:13.5px;text-align:center;padding:20px">Aún no hay sueños en esta categoría.</p>' + nav('inicio');
    out += '<div class="vgrid' + (VIS.vista === 'grid' ? ' grid' : '') + '">' + it.map(function (v) {
      var meta = v.metaId ? D.metas.find(function (m) { return m.id === v.metaId; }) : null, chip = meta ? '<span class="mini">' + ico('meta', 13) + esc(meta.nombre.slice(0, 18)) + ' · ' + Math.round(infoMeta(meta).pct * 100) + '&nbsp;%</span>' : '';
      if (v.tipo === 'frase') return '<button class="vt q" data-act="verVision" data-id="' + v.id + '"><p>«' + esc(v.texto) + '»</p><span>' + esc(v.cat) + '</span>' + (chip ? '<br>' + chip : '') + '</button>';
      return '<button class="vt" data-act="verVision" data-id="' + v.id + '"><img data-img="' + v.img + '" alt="' + esc(v.texto || v.cat) + '" style="min-height:120px;background:var(--s1)"><span class="cap">' + esc(v.texto || v.cat) + (chip ? '<br>' + chip : '') + '</span></button>';
    }).join('') + '</div>';
    return out + nav('inicio');
  };
  function formVision(id) {
    var v = id ? D.vision.find(function (x) { return x.id === id; }) : null;
    var st = { tipo: v ? v.tipo : 'img', img: v ? v.img : null, nueva: null };
    var metasOpt = '<option value="">Sin vincular</option>' + D.metas.map(function (m) { return '<option value="' + m.id + '"' + (v && v.metaId === m.id ? ' selected' : '') + '>' + esc(m.nombre) + '</option>'; }).join('');
    var s = openSheet('<div class="between"><h2>' + (v ? 'Tu sueño' : 'Añadir a mi visión') + '</h2><button class="back" style="margin:0" data-close aria-label="Cerrar">' + ico('x', 20) + '</button></div>' +
      '<form style="display:flex;flex-direction:column;gap:16px">' + (v ? '' : '<div class="seg"><button type="button" data-t="img">Imagen</button><button type="button" data-t="frase">Frase</button></div>') +
      '<label id="vimg" style="min-height:170px;border-radius:22px;border:1.5px dashed var(--s3);background:linear-gradient(160deg,var(--card),var(--s1));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;position:relative;overflow:hidden;cursor:pointer">' +
      (st.img ? '<img data-img="' + st.img + '" alt="" style="width:100%;height:auto;max-height:340px;object-fit:cover">' : ico('img', 30) + '<b style="font-size:14px">Elegir una fotografía</b><span class="soft" style="font-size:12px">De tu galería o tu cámara</span>') +
      '<input type="file" accept="image/*" name="file" style="position:absolute;opacity:0;width:1px;height:1px"></label>' +
      '<label class="field"><span id="vtl">' + (st.tipo === 'frase' ? 'Tu frase' : 'Descripción (opcional)') + '</span><textarea name="texto" rows="2" maxlength="140" placeholder="Ej.: Atardecer en Krabi">' + esc(v ? v.texto : '') + '</textarea></label>' +
      '<label class="field">Categoría<select name="cat">' + VCAT.map(function (c) { return '<option' + (v && v.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
      (D.metas.length ? '<label class="field">Vincular con una meta<select name="meta">' + metasOpt + '</select></label>' : '') +
      '<button class="btn" type="submit">' + (v ? 'Guardar cambios' : 'Añadir al tablero') + '</button>' + (v ? '<button type="button" class="btn danger" data-del>Quitar del tablero</button>' : '') + '</form>');
    function pintar() {
      s.querySelectorAll('[data-t]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === st.tipo); });
      s.querySelector('#vimg').style.display = st.tipo === 'img' ? 'flex' : 'none';
      s.querySelector('#vtl').textContent = st.tipo === 'frase' ? 'Tu frase' : 'Descripción (opcional)';
    }
    pintar();
    s.querySelector('[data-close]').onclick = function () { if (st.nueva) delImg(st.nueva); closeSheet(); };
    s.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { st.tipo = b.getAttribute('data-t'); pintar(); }; });
    var f = s.querySelector('form');
    f.file.onchange = function () {
      var file = f.file.files[0]; if (!file) return;
      var box = s.querySelector('#vimg'); box.querySelector('b') && (box.querySelector('b').textContent = 'Preparando…');
      guardarImagen(file).then(function (imgId) {
        if (st.nueva) delImg(st.nueva); st.nueva = imgId;
        box.innerHTML = '<img data-img="' + imgId + '" alt="" style="width:100%;height:auto;max-height:340px;object-fit:cover"><input type="file" accept="image/*" name="file" style="position:absolute;opacity:0;width:1px;height:1px">';
        box.querySelector('input').onchange = f.file.onchange; hydrate(box);
      }).catch(function () { toast('No se pudo leer esa imagen. Prueba con otra.'); });
    };
    f.onsubmit = function (e) {
      e.preventDefault();
      var texto = f.texto.value.trim();
      if (st.tipo === 'frase' && !texto) { toast('Escribe tu frase.'); return; }
      if (st.tipo === 'img' && !st.nueva && !st.img) { toast('Elige una fotografía.'); return; }
      var o = v || { id: uid(), creado: Date.now(), tipo: st.tipo };
      o.texto = texto; o.cat = f.cat.value; o.metaId = f.meta ? f.meta.value : '';
      if (st.tipo === 'img' && st.nueva) { if (o.img) delImg(o.img); o.img = st.nueva; }
      if (!v) D.vision.unshift(o);
      if (save()) { st.nueva = null; closeSheet(); toast(v ? 'Cambios guardados' : 'Añadido a tu visión'); render(); }
    };
    var del = s.querySelector('[data-del]');
    if (del) del.onclick = function () { confirmar('¿Quitar este sueño del tablero?', 'La imagen se borrará de tu teléfono.', 'Quitar', true).then(function (ok) { if (ok) { if (v.img) delImg(v.img); D.vision = D.vision.filter(function (x) { return x.id !== v.id; }); save(); render(); } }); };
  }

  // perfil
  var instalar = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); instalar = e; if (ruta().v === 'perfil') render(); });
  V.perfil = function () {
    var p = D.perfil, ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    var out = '<header class="row" style="gap:16px;padding:0 4px"><div style="width:68px;height:68px;border-radius:50%;background:linear-gradient(135deg,var(--s2),var(--s4));display:flex;align-items:center;justify-content:center;font-family:Cormorant Garamond,serif;font-size:30px;color:var(--card);flex:none">' + mono() + '</div><div class="grow"><h1 style="font-size:28px;white-space:normal">' + esc(p.nombre) + '</h1><span class="soft" style="font-size:12.5px">Usando la app desde el ' + fd(p.creado) + '</span></div><button class="btn sm sec" data-act="editNombre">Editar</button></header>';
    out += '<div class="hero"><div class="between"><span class="lab" style="color:var(--deep)">Tema de color</span><span style="font-size:12px">' + TEMAS.find(function (t) { return t[0] === p.tema; })[1] + '</span></div><div class="grid3" style="gap:10px">' + TEMAS.map(function (t) {
      return '<button data-act="tema" data-v="' + t[0] + '" class="' + t[0] + '" aria-pressed="' + (t[0] === p.tema) + '" style="padding:10px;border-radius:18px;background:var(--bg);border:1.5px solid ' + (t[0] === p.tema ? 'var(--deep)' : 'transparent') + ';display:flex;flex-direction:column;gap:8px;color:var(--deep)"><span style="height:44px;border-radius:12px;background:linear-gradient(135deg,var(--s1),var(--s3) 70%,var(--ink))"></span><span style="font-size:12px;font-weight:600">' + t[1] + '</span></button>';
    }).join('') + '</div></div>';
    out += '<div class="card line" style="gap:0;padding:6px 18px"><button class="list-row" data-act="moneda"><span class="grow"><b>Moneda</b></span><span class="soft" style="font-size:13px">' + MONEDAS[cur()][0] + ' (' + cur() + ') ›</span></button>' +
      (!standalone ? '<button class="list-row" data-act="instalar"><span class="grow"><b>Instalar en mi teléfono</b><span>' + (instalar ? 'Añádela a tu pantalla de inicio' : ios ? 'En Safari: Compartir → Agregar a inicio' : 'Desde el menú del navegador: Instalar app') + '</span></span><span class="soft">›</span></button>' : '') + '</div>';
    var nImg = D.vision.filter(function (v) { return v.img; }).length + D.metas.filter(function (m) { return m.foto; }).length;
    out += '<div class="card line" style="gap:12px"><span class="lab">Tus datos</span><p class="soft" style="margin:0;font-size:13px;line-height:1.55">Todo vive solo en este teléfono: ' + D.movs.length + ' movimientos, ' + D.metas.length + ' metas, ' + D.cartas.length + ' cartas y ' + nImg + ' fotografías. Si borras los datos del navegador o cambias de teléfono, se perderán, así que guarda una copia de vez en cuando.</p>' +
      (D.ultimaCopia ? '<span class="soft" style="font-size:12px">Última copia: ' + fd(D.ultimaCopia) + '</span>' : '') +
      '<button class="btn" data-act="exportar">Descargar copia de seguridad</button><label class="btn sec" style="position:relative;cursor:pointer">Restaurar desde una copia<input type="file" accept="application/json,.json" data-change="importar" style="position:absolute;opacity:0;width:1px;height:1px"></label></div>';
    out += '<button class="btn danger" data-act="borrarTodo">Borrar todos mis datos</button><p class="soft" style="margin:0;font-size:11.5px;text-align:center">Mi espacio · versión personal 1.0</p>';
    return out + nav('perfil');
  };
  function exportar() {
    toast('Preparando tu copia…');
    var imgs = {}, ids = [];
    D.vision.forEach(function (v) { if (v.img) ids.push(v.img); }); D.metas.forEach(function (m) { if (m.foto) ids.push(m.foto); });
    Promise.all(ids.map(function (id) {
      return IDB.get(id).then(function (b) { return b ? new Promise(function (res) { var r = new FileReader(); r.onload = function () { imgs[id] = r.result; res(); }; r.readAsDataURL(b); }) : null; });
    })).then(function () {
      D.ultimaCopia = hoy(); save();
      var blob = new Blob([JSON.stringify({ app: 'mi-espacio', version: 1, fecha: new Date().toISOString(), datos: D, imagenes: imgs })], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mi-espacio-copia-' + hoy() + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      toast('Copia descargada. Guárdala en un lugar seguro.'); render();
    }).catch(function () { toast('No se pudo crear la copia.'); });
  }
  function importar(file) {
    var r = new FileReader();
    r.onload = function () {
      var j; try { j = JSON.parse(r.result); } catch (e) { toast('Ese archivo no es una copia válida.'); return; }
      if (!j || j.app !== 'mi-espacio' || !j.datos) { toast('Ese archivo no es una copia de Mi espacio.'); return; }
      confirmar('¿Restaurar esta copia?', 'Se reemplazarán los datos actuales de este teléfono por los de la copia del ' + (j.fecha ? fd(j.fecha.slice(0, 10)) : 'archivo') + '.', 'Restaurar', true).then(function (ok) {
        if (!ok) return;
        IDB.clear().then(function () {
          return Promise.all(Object.keys(j.imagenes || {}).map(function (id) { return fetch(j.imagenes[id]).then(function (x) { return x.blob(); }).then(function (b) { return IDB.put(id, b); }); }));
        }).then(function () {
          D = j.datos; ['movs', 'metas', 'aportes', 'cartas', 'vision', 'favs'].forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
          save(); applyTheme(); toast('Copia restaurada'); location.hash = '#/inicio'; render();
        }).catch(function () { toast('No se pudo restaurar la copia.'); });
      });
    };
    r.readAsText(file);
  }
  V.noEncontrado = function () { return head('No encontrado', '#/inicio') + '<div class="empty"><p>Este elemento ya no existe.</p><a class="btn sm" href="#/inicio">Ir al inicio</a></div>' + nav(''); };

  // ---------- acciones ----------
  var A = {
    empezar: function () { location.hash = '#/configurar'; },
    tmpTema: function (el) { D._tmpTema = el.getAttribute('data-v'); document.documentElement.className = D._tmpTema; var f = $('#fPerfil'), n = f ? f.nombre.value : '', mon = f ? f.moneda.value : 'COP'; render(); var g = $('#fPerfil'); if (g) { g.nombre.value = n; g.moneda.value = mon; } },
    per: function (el) { var n = +el.getAttribute('data-v'); FP.k = FP.tipo === 'mes' ? addM(FP.k, n) : (+FP.k.slice(0, 4) + n) + FP.k.slice(4); render(); },
    ptipo: function (el) { FP.tipo = el.getAttribute('data-v'); render(); },
    nuevoMov: function () { formMov(); },
    editMov: function (el) { formMov(el.getAttribute('data-id')); },
    aporte: function (el) { formAporte(el.getAttribute('data-id')); },
    editAporte: function (el) { formAporte(null, el.getAttribute('data-id')); },
    cumplida: function (el) { var m = D.metas.find(function (x) { return x.id === el.getAttribute('data-id'); }); m.estado = 'cumplida'; save(); toast('¡Felicitaciones! Meta cumplida.'); render(); },
    reactivar: function (el) { var m = D.metas.find(function (x) { return x.id === el.getAttribute('data-id'); }); m.estado = 'activa'; save(); render(); },
    delMeta: function (el) {
      var id = el.getAttribute('data-id'), m = D.metas.find(function (x) { return x.id === id; });
      confirmar('¿Eliminar «' + m.nombre + '»?', 'Se borrarán la meta, su fotografía y su historial de aportes. No se puede deshacer.', 'Eliminar meta', true).then(function (ok) {
        if (!ok) return; if (m.foto) delImg(m.foto);
        D.metas = D.metas.filter(function (x) { return x.id !== id; }); D.aportes = D.aportes.filter(function (a) { return a.metaId !== id; });
        D.vision.forEach(function (v) { if (v.metaId === id) v.metaId = ''; }); save(); toast('Meta eliminada'); location.hash = '#/metas';
      });
    },
    abrirCarta: function (el) { var c = D.cartas.find(function (x) { return x.id === el.getAttribute('data-id'); }); if (c && c.abre <= hoy()) animApertura(c); },
    delCarta: function (el) {
      var id = el.getAttribute('data-id');
      confirmar('¿Eliminar esta carta?', 'Se borrará para siempre de tu teléfono.', 'Eliminar', true).then(function (ok) { if (ok) { D.cartas = D.cartas.filter(function (c) { return c.id !== id; }); save(); location.hash = '#/cartas'; } });
    },
    fav: function (el) { var i = +el.getAttribute('data-v'), k = D.favs.indexOf(i); if (k >= 0) D.favs.splice(k, 1); else D.favs.push(i); save(); toast(k >= 0 ? 'Quitada de favoritas' : 'Guardada en favoritas'); render(); },
    otra: function () { var i0 = DIA_EXTRA != null ? DIA_EXTRA : idxDia(hoy()), n; do { n = Math.floor(Math.random() * MSG.length); } while (n === i0); DIA_EXTRA = n; render(); scrollTo(0, 0); },
    verMsg: function (el) { DIA_EXTRA = +el.getAttribute('data-v'); render(); scrollTo(0, 0); },
    compartir: function (el) {
      var m = MSG[+el.getAttribute('data-v')], t = '«' + m[1] + '»\n\n' + m[2];
      if (navigator.share) navigator.share({ text: t }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Reflexión copiada'); });
    },
    addVision: function () { formVision(); },
    verVision: function (el) { formVision(el.getAttribute('data-id')); },
    vcat: function (el) { VIS.cat = el.getAttribute('data-v'); render(); },
    vvista: function (el) { VIS.vista = el.getAttribute('data-v'); render(); },
    tema: function (el) { D.perfil.tema = el.getAttribute('data-v'); save(); applyTheme(); render(); },
    moneda: function () {
      var s = openSheet('<h2>Elige tu moneda</h2><p class="soft" style="margin:0;font-size:12.5px;line-height:1.45">Tus cifras se mostrarán en esta moneda. No se convierten los valores que ya registraste.</p><div style="display:flex;flex-direction:column;gap:8px">' +
        Object.keys(MONEDAS).map(function (k) { return '<button data-m="' + k + '" class="row" style="min-height:56px;padding:0 16px;border-radius:16px;background:var(--card);border:' + (k === cur() ? '1.5px solid var(--deep)' : '1px solid var(--s1)') + ';text-align:left"><b style="width:44px;font-size:12px">' + k + '</b><span style="flex:1;font-size:14px">' + MONEDAS[k][0] + '</span><span class="soft num" style="font-size:13px">' + money(1250000, k) + '</span></button>'; }).join('') + '</div>');
      s.onclick = function (e) { var b = e.target.closest('[data-m]'); if (b) { D.perfil.moneda = b.getAttribute('data-m'); save(); closeSheet(); toast('Moneda actualizada'); render(); } };
    },
    editNombre: function () {
      var s = openSheet('<h2>Tu nombre</h2><form style="display:flex;flex-direction:column;gap:14px"><label class="field">¿Cómo quieres que te llamemos?<input name="n" required maxlength="40" value="' + esc(D.perfil.nombre) + '"></label><button class="btn">Guardar</button></form>');
      s.querySelector('form').onsubmit = function (e) { e.preventDefault(); var n = e.target.n.value.trim(); if (!n) return; D.perfil.nombre = n; save(); closeSheet(); render(); };
    },
    instalar: function () {
      if (instalar) { instalar.prompt(); instalar.userChoice.then(function () { instalar = null; render(); }); return; }
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      openSheet('<h2>Instalar en tu teléfono</h2>' + (ios ?
        '<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.7"><li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li><li>Elige <b>Agregar a inicio</b> y toca <b>Agregar</b>.</li></ol>' :
        '<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.7"><li>Abre esta página en <b>Chrome</b>.</li><li>Toca el menú <b>⋮</b> arriba a la derecha.</li><li>Elige <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</li></ol>') +
        '<p class="soft" style="margin:0;font-size:12.5px;line-height:1.5">Después ábrela siempre desde el ícono. Importante: los datos de la app instalada son los que verás desde el ícono.</p><button class="btn" data-x>Entendido</button>').querySelector('[data-x]').onclick = closeSheet;
    },
    exportar: exportar,
    borrarTodo: function () {
      confirmar('¿Borrar todos tus datos?', 'Se eliminarán tus movimientos, metas, cartas, fotografías y preferencias de este teléfono. Si no tienes una copia de seguridad, no se podrán recuperar.', 'Sí, borrar todo', true).then(function (ok) {
        if (!ok) return;
        IDB.clear().catch(function () {}); D = vacio(); localStorage.removeItem(KEY); applyTheme(); location.hash = '#/'; render();
      });
    }
  };
  var CH = {
    pcat: function (el) { FP.cat = el.value; render(); },
    importar: function (el) { if (el.files[0]) importar(el.files[0]); el.value = ''; }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el && A[el.getAttribute('data-act')]) { e.preventDefault(); A[el.getAttribute('data-act')](el, e); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-change]');
    if (el && CH[el.getAttribute('data-change')]) CH[el.getAttribute('data-change')](el, e);
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'fPerfil') {
      e.preventDefault(); var f = e.target, n = f.nombre.value.trim(); if (!n) return;
      D.perfil = { nombre: n, tema: D._tmpTema || 'rose', moneda: f.moneda.value, creado: hoy() }; delete D._tmpTema;
      save(); applyTheme(); location.hash = '#/inicio';
    } else if (e.target.id === 'fRef') {
      e.preventDefault(); var c = D.cartas.find(function (x) { return x.id === e.target.getAttribute('data-id'); });
      if (c) { c.reflexion = e.target.ref.value.trim(); save(); toast('Reflexión guardada'); }
    }
  });

  // ---------- router ----------
  function ruta() {
    var h = location.hash.replace(/^#\/?/, ''), q = {}, i = h.indexOf('?');
    if (i >= 0) { h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); q[kv[0]] = kv[1] || '1'; }); h = h.slice(0, i); }
    var parts = h.split('/');
    return { v: parts[0] || '', id: parts[1], q: q };
  }
  var lastV = '';
  function render() {
    closeSheet();
    var r = ruta(), html;
    app.className = '';
    if (!D.perfil) { html = r.v === 'configurar' ? V.configurar() : V.bienvenida(); }
    else {
      switch (r.v) {
        case 'finanzas': html = V.finanzas(r.q); break;
        case 'metas': html = V.metas(); break;
        case 'meta-nueva': html = V.metaForm(); break;
        case 'meta-editar': html = V.metaForm(r.id); break;
        case 'meta': html = V.meta(r.id); break;
        case 'cartas': html = V.cartas(); break;
        case 'escribir': html = V.escribir(); break;
        case 'carta': html = V.carta(r.id); break;
        case 'dia': html = V.dia(); break;
        case 'vision': html = V.vision(); break;
        case 'perfil': html = V.perfil(); break;
        default: html = V.inicio();
      }
    }
    app.innerHTML = html;
    if (r.v === 'meta-nueva' || r.v === 'meta-editar') montarMetaForm();
    if (r.v === 'escribir') montarEscribir();
    hydrate(app);
    if (r.v !== lastV) { scrollTo(0, 0); if (r.v !== 'dia') DIA_EXTRA = null; }
    lastV = r.v;
  }
  window.addEventListener('hashchange', render);
  applyTheme(); render();
  // refresca la cuenta regresiva cada minuto
  setInterval(function () { var v = ruta().v; if ((v === 'cartas' || v === 'carta') && !sheetEl && !document.activeElement.matches('input,textarea')) render(); }, 60000);

  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
