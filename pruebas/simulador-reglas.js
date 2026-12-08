/* Simulador de reglas de Realtime Database, para pruebas (SPEC-017).
   El emulador oficial no se pudo descargar en el entorno donde se escribió la
   app; esto cubre lo que usan estas reglas:
     · .read y .write se heredan: basta que una regla en la ruta o arriba sea true.
     · .validate no se hereda: se evalúa en cada nodo con dato nuevo, desde la
       raíz hasta lo escrito y en todo lo que cuelga de lo escrito.
     · data, newData, root, now, auth y las variables $.
     · Snapshot: child, parent, val, exists, hasChild, hasChildren, isNumber,
       isString, isBoolean. Texto: beginsWith, endsWith, contains, matches.
   Antes de publicar, las reglas se revisan además en el simulador de la
   consola de Firebase (HANDOVER.md). */
(function(raiz){
  function partes(p){ return String(p || '').split('/').filter(Boolean); }
  function obtener(obj, ps){ let o = obj; for(const p of ps){ if(o == null || typeof o !== 'object') return null; o = o[p]; } return o === undefined ? null : o; }
  function copiar(v){ return v == null ? null : JSON.parse(JSON.stringify(v)); }
  function limpiar(v){
    if(v == null) return null;
    if(typeof v !== 'object') return v;
    const o = {}; let n = 0;
    for(const k of Object.keys(v)){ const x = limpiar(v[k]); if(x != null){ o[k] = x; n++; } }
    return n ? o : null;
  }
  function poner(obj, ps, valor){
    if(!ps.length) return limpiar(valor);
    obj = obj && typeof obj === 'object' ? obj : {};
    const [p, ...resto] = ps;
    obj[p] = poner(obj[p], resto, valor);
    if(obj[p] == null) delete obj[p];
    return Object.keys(obj).length ? obj : null;
  }
  class Snap {
    constructor(arbol, ps){ this._a = arbol; this._p = ps; }
    _v(){ return obtener(this._a, this._p); }
    val(){ return copiar(this._v()); }
    exists(){ return this._v() != null; }
    child(p){ return new Snap(this._a, this._p.concat(partes(p))); }
    parent(){ return new Snap(this._a, this._p.slice(0, -1)); }
    hasChild(p){ return this.child(p).exists(); }
    hasChildren(l){ const v = this._v(); if(v == null || typeof v !== 'object') return false; return !l || l.every(k => this.child(k).exists()); }
    isNumber(){ return typeof this._v() === 'number'; }
    isString(){ return typeof this._v() === 'string'; }
    isBoolean(){ return typeof this._v() === 'boolean'; }
  }
  // Métodos de texto de las reglas
  if(!String.prototype.beginsWith) Object.defineProperty(String.prototype, 'beginsWith', {value: function(s){ return this.startsWith(s); }});
  if(!String.prototype.contains) Object.defineProperty(String.prototype, 'contains', {value: function(s){ return this.includes(s); }});
  const cache = {};
  function evaluar(expr, ctx){
    const nombres = ['auth', 'data', 'newData', 'root', 'now'].concat(Object.keys(ctx.vars));
    const clave = expr + '|' + nombres.join(',');
    if(!cache[clave]) cache[clave] = new Function(...nombres, '"use strict"; return (' + expr + ');');
    try{ return cache[clave](ctx.auth, ctx.data, ctx.newData, ctx.root, ctx.now, ...Object.values(ctx.vars)) === true; }
    catch(e){ return false; }   // un error en la regla equivale a false, como en Firebase
  }
  // Recorre las reglas a lo largo de una ruta y junta las variables $.
  function nodos(reglas, ps){
    const out = [{regla: reglas.rules || reglas, ps: [], vars: {}}];
    let r = reglas.rules || reglas, vars = {};
    for(let i = 0; i < ps.length; i++){
      if(!r) break;
      let sig = r[ps[i]];
      if(sig === undefined){
        const comodin = Object.keys(r).find(k => k[0] === '$');
        if(comodin){ sig = r[comodin]; vars = Object.assign({}, vars, {[comodin]: ps[i]}); }
      }
      r = sig;
      out.push({regla: r || null, ps: ps.slice(0, i + 1), vars});
    }
    return out;
  }
  function Simulador(reglas){ this.reglas = typeof reglas === 'string' ? JSON.parse(reglas) : reglas; }
  Simulador.prototype.puedeLeer = function(arbol, ruta, auth, now){
    const ps = partes(ruta);
    return nodos(this.reglas, ps).some(n => n.regla && n.regla['.read'] != null && (n.regla['.read'] === true ||
      (typeof n.regla['.read'] === 'string' && evaluar(n.regla['.read'], {auth, now, vars: n.vars,
        data: new Snap(arbol, n.ps), newData: new Snap(arbol, n.ps), root: new Snap(arbol, [])}))));
  };
  /** escrituras: {ruta: valor}. Devuelve {ok, ruta, motivo} y el árbol nuevo. */
  Simulador.prototype.escribir = function(arbol, escrituras, auth, now){
    const nuevo = copiar(arbol) || {};
    let res = nuevo;
    Object.keys(escrituras).forEach(r => { res = poner(res, partes(r), copiar(escrituras[r])) || {}; });
    const ctx = ps => ({auth, now, data: new Snap(arbol, ps), newData: new Snap(res, ps), root: new Snap(arbol, [])});
    for(const ruta of Object.keys(escrituras)){
      const ps = partes(ruta);
      const ns = nodos(this.reglas, ps);
      const ok = ns.some(n => n.regla && n.regla['.write'] != null && (n.regla['.write'] === true ||
        (typeof n.regla['.write'] === 'string' && evaluar(n.regla['.write'], Object.assign(ctx(n.ps), {vars: n.vars})))));
      if(!ok) return {ok: false, ruta, motivo: 'write'};
      // .validate: hacia arriba hasta la raíz y hacia abajo en lo escrito
      const revisar = (regla, ps2, vars) => {
        if(!regla) return true;
        if(new Snap(res, ps2).exists() && typeof regla['.validate'] === 'string' &&
           !evaluar(regla['.validate'], Object.assign(ctx(ps2), {vars}))) return false;
        return true;
      };
      for(const n of ns) if(!revisar(n.regla, n.ps, n.vars)) return {ok: false, ruta: '/' + n.ps.join('/'), motivo: 'validate'};
      const abajo = (regla, ps2, vars) => {
        const v = obtener(res, ps2);
        if(v == null || typeof v !== 'object' || !regla) return true;
        for(const k of Object.keys(v)){
          let sig = regla[k], vv = vars;
          if(sig === undefined){ const c = Object.keys(regla).find(x => x[0] === '$'); if(c){ sig = regla[c]; vv = Object.assign({}, vars, {[c]: k}); } }
          if(!sig) continue;
          if(!revisar(sig, ps2.concat(k), vv)) return false;
          if(!abajo(sig, ps2.concat(k), vv)) return false;
        }
        return true;
      };
      const ult = ns[ns.length - 1];
      if(ult.ps.length === ps.length && !abajo(ult.regla, ps, ult.vars)) return {ok: false, ruta, motivo: 'validate (descendiente)'};
    }
    return {ok: true, arbol: res};
  };
  Simulador.utiles = {partes, obtener, copiar, poner, limpiar};
  if(typeof module !== 'undefined') module.exports = Simulador; else raiz.SimuladorReglas = Simulador;
})(typeof window !== 'undefined' ? window : globalThis);
