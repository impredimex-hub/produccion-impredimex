/* Versión de prueba: arranque. Corre antes que todo lo demás de la página.
   · Guarda lo capturado en este navegador (localStorage o, si el visor no lo
     deja, window.name) para que sobreviva al cambiar de usuario o de hora.
   · Hora simulada: Date corre con un desfase que se elige en la barra.
   · Datos: los de ejemplo (diciembre), más los resúmenes de enero a noviembre
     que se generan aquí, más lo que se haya capturado.
   · El servicio que da las credenciales se contesta aquí mismo (sin red). */
(function(){
  'use strict';
  const CLAVE = 'demo-produccion-v1';
  // 1) Almacenamiento: si el visor no deja usarlo, uno en memoria
  function memoria(){ const m = {};
    return {getItem: k => Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null, setItem: (k, v) => { m[k] = String(v); },
      removeItem: k => { delete m[k]; }, clear: () => Object.keys(m).forEach(k => delete m[k]), key: i => Object.keys(m)[i] || null,
      get length(){ return Object.keys(m).length; }}; }
  let real = true;
  ['localStorage', 'sessionStorage'].forEach(n => {
    try{ window[n].setItem('__demo', '1'); window[n].removeItem('__demo'); }
    catch(e){ if(n === 'localStorage') real = false; try{ Object.defineProperty(window, n, {value: memoria(), configurable: true}); }catch(_){} }
  });
  // Lo guardado: el más reciente de localStorage y window.name
  let est = null, a = null, b = null;
  try{ a = JSON.parse(localStorage.getItem(CLAVE) || 'null'); }catch(e){}
  try{ if(String(window.name).startsWith('DEMO:')) b = JSON.parse(window.name.slice(5)); }catch(e){}
  est = [a, b].filter(x => x && x.v === 2).sort((x, y) => (y.t || 0) - (x.t || 0))[0] || {v: 2, nom: '2058', desf: 0, cambios: []};

  // 2) Hora simulada
  const D = Date;
  class F extends D {
    constructor(...a){ super(...(a.length ? a : [D.now() + (est.desf || 0)])); }
    static now(){ return D.now() + (est.desf || 0); }
  }
  window.Date = F;

  // 3) Datos
  const datos = JSON.parse(document.getElementById('demo-datos').textContent);
  const copia = x => JSON.parse(JSON.stringify(x));
  // Los datos de ejemplo más lo capturado (se guarda solo lo que cambió: [ruta, valor o null])
  const prod = copia(datos.prod);
  const RAMAS = {reportes: 3, resumen: 3, noTrabajados: 3, ops: 2, catalogos: 2, acciones: 2, componentes: 2};   // a qué profundidad se compara
  const hojas = (o, prof, pre, fn) => Object.entries(o || {}).forEach(([k, v]) =>
    prof > 1 && v && typeof v === 'object' ? hojas(v, prof - 1, pre.concat(k), fn) : fn(pre.concat(k), v));
  const recorrer = (raiz, fn) => Object.entries(raiz || {}).forEach(([k, v]) => {
    if(RAMAS[k] && v && typeof v === 'object') hojas(v, RAMAS[k] - 1, [k], fn); else fn([k], v); });
  const base = {}; recorrer(datos.prod, (r, v) => { base[r.join('/')] = JSON.stringify(v); });
  (est.cambios || []).forEach(([ruta, v]) => { const ps = ruta.split('/'); let o = prod;
    ps.slice(0, -1).forEach(k => { o = o[k] = (o[k] && typeof o[k] === 'object') ? o[k] : {}; });
    if(v == null) delete o[ps[ps.length - 1]]; else o[ps[ps.length - 1]] = v; });
  // Resúmenes de enero a noviembre de 2026 (solo para el tablero y la capacidad), hechos con los de diciembre
  (function historia(){
    const plantillas = {};
    Object.values((datos.prod.resumen || {})['2026-12'] || {}).forEach(r => {
      if(r && r.estado === 'cerrado' && r.L > 0) (plantillas[r.maquina + '_' + r.turno] = plantillas[r.maquina + '_' + r.turno] || []).push(r);
    });
    const esquema = k => ((((datos.prod.catalogos || {}).maquinas || {})[k] || {}).esquema) || {};
    let s = 11; const azar = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const dos = n => String(n).padStart(2, '0');
    prod.resumen = prod.resumen || {};
    const maqs = [...new Set(Object.keys(plantillas).map(k => k.split('_')[0]))];
    for(let d = new D(2026, 0, 1); d < new D(2026, 11, 7); d.setDate(d.getDate() + 1)){
      const f = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`, mes = f.slice(0, 7), dow = d.getDay();
      const caja = prod.resumen[mes] = prod.resumen[mes] || {};
      // Más producción en el año conforme avanza, para que se vea algo en la capacidad
      const tendencia = 0.86 + 0.14 * (d.getMonth() / 11);
      // En la base los arreglos quedan como objetos con claves 0, 1, 2…
      const turnos = k => { const x = esquema(k)[dow]; return Array.isArray(x) ? x : Object.values(x || {}); };
      maqs.forEach(k => turnos(k).forEach(t => {
        const ps = plantillas[k + '_' + t]; if(!ps || azar() < .07) return;
        const id = `${f}_${k}_${t}`; if(caja[id]) return;
        const r = copia(ps[Math.floor(azar() * ps.length)]), fac = tendencia * (0.82 + azar() * 0.3);
        r.fecha = f; r.L = Math.round((r.L || 0) * fac); r.cerradoEn = new D(d.getFullYear(), d.getMonth(), d.getDate(), 23).getTime(); r.__gen = true;
        caja[id] = r;
      }));
    }
  })();
  window.__FALSO = {padron: datos.padron, claves: datos.claves, reglas: datos.reglas, db: {prod},
    manto: datos.manto, reglasManto: datos.reglasManto, calidad: datos.calidad, reglasCalidad: datos.reglasCalidad};
  // La sesión del usuario elegido
  if(est.nom){ localStorage.setItem('falso:suite', est.nom); localStorage.setItem('impredimex:sesion', '1'); }
  else localStorage.removeItem('falso:suite');

  // 4) Guardar lo capturado: solo lo que cambió respecto a los datos de ejemplo (sin los resúmenes generados)
  function guardar(){
    const a = window.__arbol && window.__arbol(); if(!a || !a.prod) return;
    const cambios = [], vistas = {};
    recorrer(a.prod, (r, v) => { if(v && v.__gen) return; const k = r.join('/'); vistas[k] = 1;
      const j = JSON.stringify(v); if(j !== base[k]) cambios.push([k, v]); });
    Object.keys(base).forEach(k => { if(!vistas[k]) cambios.push([k, null]); });
    est.cambios = cambios; est.t = D.now();
    const txt = JSON.stringify({v: 2, t: est.t, nom: est.nom, desf: est.desf || 0, cambios});
    try{ if(real) localStorage.setItem(CLAVE, txt); }catch(e){}
    try{ window.name = 'DEMO:' + txt; }catch(e){}
  }
  let vistas = 0;
  setInterval(() => { const n = (window.__escrituras || []).length; if(n !== vistas){ vistas = n; guardar(); } }, 1200);
  addEventListener('pagehide', guardar);

  // 5) El servicio de credenciales, contestado aquí (como en las pruebas)
  const SERVICIO = 'https://mantoapp-push.victormorenogarcia05.workers.dev/';
  const fetch0 = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = async function(url, op){
    if(String(url && url.url || url).startsWith(SERVICIO)){
      const {idToken, app, base} = JSON.parse((op && op.body) || '{}');
      const nom = String(idToken || '').replace('suite.', ''), f = datos.padron[nom];
      const resp = (st, o) => new Response(JSON.stringify(o), {status: st, headers: {'Content-Type': 'application/json'}});
      if(!f || f.estatus !== 'ACTIVO') return resp(403, {error: 'La cuenta está dada de baja'});
      if(!(f.apps || []).includes(app)) return resp(403, {error: 'Sin acceso a esta aplicación'});
      const rol = ['ADMIN', 'SUPERVISOR', 'CONSULTA'].includes((f.roles || {}).produccion) ? f.roles.produccion : 'CONSULTA';
      const claims = {app, nomina: nom, rol, emitida: Math.floor(Date.now() / 1000)};
      const token = 'x.' + btoa(JSON.stringify({uid: 'n' + nom, claims, proyecto: base === 'manto' ? 'manto' : 'prod'})) + '.x';
      return resp(200, {token, nomina: nom, rol});
    }
    return fetch0 ? fetch0(url, op) : Promise.reject(new Error('sin red'));
  };

  // 6) Lo que usa la barra de la versión de prueba
  window.__DEMO = {
    usuarios: datos.usuarios, padron: datos.padron, est, real,
    entrarComo(nom){ guardar(); est.nom = nom; guardar(); try{ Object.keys(localStorage).filter(k => k.startsWith('prod:rep:')).forEach(k => localStorage.removeItem(k)); }catch(e){} location.reload(); },
    ponerHora(ms){ guardar(); est.desf = ms == null ? 0 : ms - D.now(); guardar(); location.reload(); },
    reiniciar(){ try{ localStorage.removeItem(CLAVE); }catch(e){} window.name = ''; location.reload(); },
    guardar
  };
})();
