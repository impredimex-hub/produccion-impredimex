/* Firebase de mentira para las pruebas en navegador. Reemplaza los scripts de
   gstatic (las pruebas los interceptan) con lo que usa la app:
     · app «suite»: Auth con correo y clave, y Firestore solo para leer
       colaboradores/<nómina>.
     · app por omisión: Auth con signInWithCustomToken y Realtime Database en
       memoria que aplica database.rules.json con el simulador.
   Los datos iniciales llegan en window.__FALSO = {padron, claves, db, reglas, ahora}. */
(function(){
  const F = window.__FALSO || {};
  const U = SimuladorReglas.utiles;
  const sim = new SimuladorReglas(F.reglas);
  let ARBOL = U.limpiar(F.db || {}) || {};
  const ahora = () => (F.desfase || 0) + Date.now();
  window.__arbol = () => ARBOL;
  window.__escrituras = [];
  window.__rechazos = [];

  function aArreglos(v){
    if(v == null || typeof v !== 'object') return v;
    const ks = Object.keys(v);
    const o = {}; ks.forEach(k => o[k] = aArreglos(v[k]));
    if(ks.length && ks.every(k => /^\d+$/.test(k))){
      const max = Math.max(...ks.map(Number));
      if(max < ks.length * 2){ const a = []; ks.forEach(k => a[+k] = o[k]); return a; }
    }
    return o;
  }
  class Snapshot {
    constructor(key, v){ this.key = key; this._v = v == null ? null : v; }
    val(){ return this._v == null ? null : aArreglos(JSON.parse(JSON.stringify(this._v))); }
    exists(){ return this._v != null; }
    child(p){ return new Snapshot(U.partes(p).slice(-1)[0], U.obtener(this._v, U.partes(p))); }
    forEach(cb){ if(this._v && typeof this._v === 'object') for(const k of Object.keys(this._v).sort()){ if(cb(new Snapshot(k, this._v[k])) === true) return true; } return false; }
    numChildren(){ return this._v && typeof this._v === 'object' ? Object.keys(this._v).length : 0; }
  }
  const escuchas = [];
  function notificar(){
    setTimeout(() => escuchas.slice().forEach(e => { try{ e.disparar(); }catch(err){ console.error(err); } }), 0);
  }
  let ultimoPush = 0;
  function llavePush(){
    let t = Date.now(); if(t <= ultimoPush) t = ultimoPush + 1; ultimoPush = t;
    return '-P' + t.toString(36) + Math.random().toString(36).slice(2, 6);
  }
  class Query {
    constructor(ps, q){ this._ps = ps; this._q = q || {}; }
    get key(){ return this._ps.length ? this._ps[this._ps.length - 1] : null; }
    _con(x){ return new Query(this._ps, Object.assign({}, this._q, x)); }
    orderByKey(){ return this._con({orden: 'key'}); }
    orderByChild(c){ return this._con({orden: 'child', hijo: c}); }
    startAt(v){ return this._con({desde: v}); }
    endAt(v){ return this._con({hasta: v}); }
    equalTo(v){ return this._con({desde: v, hasta: v}); }
    limitToLast(n){ return this._con({ultimos: n}); }
    _valor(){
      let v = U.obtener(ARBOL, this._ps);
      if(v == null || typeof v !== 'object' || !Object.keys(this._q).length) return v;
      const q = this._q;
      let ks = Object.keys(v).sort();
      const val = k => q.orden === 'child' ? U.obtener(v[k], U.partes(q.hijo)) : k;
      if(q.desde !== undefined) ks = ks.filter(k => val(k) >= q.desde);
      if(q.hasta !== undefined) ks = ks.filter(k => val(k) <= q.hasta);
      if(q.ultimos) ks = ks.slice(-q.ultimos);
      const o = {}; ks.forEach(k => o[k] = v[k]); return Object.keys(o).length ? o : null;
    }
    _auth(){ const u = authProd.currentUser; return u ? {uid: u.uid, token: u._claims} : null; }
    once(tipo){
      return new Promise((res, rej) => setTimeout(() => {
        if(!sim.puedeLeer(ARBOL, this._ps.join('/'), this._auth(), ahora())){
          const e = new Error('permission_denied at /' + this._ps.join('/') + ': Client doesn\'t have permission to access the desired data.'); e.code = 'PERMISSION_DENIED';
          window.__rechazos.push({lectura: this._ps.join('/')}); rej(e); return;
        }
        res(new Snapshot(this.key, this._valor()));
      }, 5));
    }
    on(tipo, cb, errCb){
      const yo = this;
      const e = {q: this, cb, ultimo: undefined, disparar(){
        if(!sim.puedeLeer(ARBOL, yo._ps.join('/'), yo._auth(), ahora())){
          const er = new Error('permission_denied'); er.code = 'PERMISSION_DENIED';
          escuchas.splice(escuchas.indexOf(e), 1); if(errCb) errCb(er); return;
        }
        const v = JSON.stringify(yo._valor() ?? null);
        if(v === e.ultimo) return; e.ultimo = v;
        cb(new Snapshot(yo.key, yo._valor()));
      }};
      escuchas.push(e); setTimeout(() => e.disparar(), 5);
      return cb;
    }
    off(){ for(let i = escuchas.length - 1; i >= 0; i--) if(escuchas[i].q._ps.join('/') === this._ps.join('/')) escuchas.splice(i, 1); }
  }
  class Ref extends Query {
    child(p){ return new Ref(this._ps.concat(U.partes(p))); }
    get parent(){ return new Ref(this._ps.slice(0, -1)); }
    push(v){
      const r = this.child(llavePush());
      if(v !== undefined){ const p = r.set(v); r.then = p.then.bind(p); r.catch = p.catch.bind(p); }
      return r;
    }
    _escribir(esc){
      return new Promise((res, rej) => setTimeout(() => {
        const r = sim.escribir(ARBOL, esc, this._auth(), ahora());
        if(!r.ok){
          window.__rechazos.push({escritura: Object.keys(esc), ruta: r.ruta, motivo: r.motivo});
          const e = new Error('PERMISSION_DENIED: ' + r.ruta + ' (' + r.motivo + ')'); e.code = 'PERMISSION_DENIED'; rej(e); return;
        }
        ARBOL = r.arbol || {};
        window.__escrituras.push(Object.keys(esc));
        notificar(); res();
      }, 5));
    }
    set(v){ return this._escribir({[this._ps.join('/')]: v}); }
    update(o){ const esc = {}; Object.keys(o).forEach(k => esc[this._ps.concat(U.partes(k)).join('/')] = o[k]); return this._escribir(esc); }
    remove(){ return this.set(null); }
  }

  // ── Auth ──
  function hacerAuth(nombre){
    const a = { currentUser: null, _escuchas: [],
      setPersistence(){ return Promise.resolve(); },
      onAuthStateChanged(cb){ this._escuchas.push(cb); setTimeout(() => cb(this.currentUser), 10); return () => {}; },
      _cambio(){ this._escuchas.forEach(cb => setTimeout(() => cb(this.currentUser), 0)); },
      async signOut(){ this.currentUser = null; if(nombre === 'suite') localStorage.removeItem('falso:suite'); this._cambio(); }
    };
    return a;
  }
  const authSuite = hacerAuth('suite'), authProd = hacerAuth('prod');
  function usuarioSuite(nomina){
    return {uid: 'u' + nomina, email: nomina + '@impredimex.local', getIdToken: async () => 'suite.' + nomina};
  }
  authSuite.signInWithEmailAndPassword = async function(correo, clave){
    await new Promise(r => setTimeout(r, 20));
    const nomina = correo.split('@')[0];
    if(!F.claves || F.claves[nomina] !== clave){ const e = new Error('mal'); e.code = 'auth/invalid-credential'; throw e; }
    this.currentUser = usuarioSuite(nomina); localStorage.setItem('falso:suite', nomina); this._cambio();
    return {user: this.currentUser};
  };
  const guardada = localStorage.getItem('falso:suite');
  if(guardada) authSuite.currentUser = usuarioSuite(guardada);
  authProd.signInWithCustomToken = async function(token){
    await new Promise(r => setTimeout(r, 10));
    const d = JSON.parse(atob(token.split('.')[1]));
    this.currentUser = {uid: d.uid, _claims: d.claims, isAnonymous: false,
      getIdTokenResult: async () => ({claims: d.claims})};
    this._cambio();
    return {user: this.currentUser};
  };
  const firestore = {
    collection(c){ return { doc(id){ return { async get(){
      await new Promise(r => setTimeout(r, 10));
      if(!authSuite.currentUser){ const e = new Error('permission'); e.code = 'permission-denied'; throw e; }
      const v = c === 'colaboradores' ? (F.padron || {})[id] : null;
      return {exists: !!v, data: () => v ? JSON.parse(JSON.stringify(v)) : undefined};
    } }; } }; }
  };
  const apps = [];
  const baseDatos = { ref: p => new Ref(U.partes(p)) };
  function app(nombre){
    return { name: nombre, auth: () => nombre === 'suite' ? authSuite : authProd, firestore: () => firestore,
             database: () => baseDatos };
  }
  window.firebase = {
    apps,
    initializeApp(cfg, nombre){ const a = app(nombre || '[DEFAULT]'); apps.push(a); return a; },
    app(n){ return apps.find(a => a.name === (n || '[DEFAULT]')); },
    auth: Object.assign(() => authProd, {Auth: {Persistence: {LOCAL: 'local'}}}),
    database: () => baseDatos,
    firestore: () => firestore
  };
})();
