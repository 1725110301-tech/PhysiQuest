/* Practica: Plano inclinado con friccion. Reto: que el bloque recorra el plano en t segundos. */
(function (root) {
  'use strict';
  const M_applyForce = (ctx, b, fx, fy) => ctx.M.Body.applyForce(b, b.position, { x: fx, y: fy });
  const MC = root.MotorCore, G = 9.81, PPM = 15, SUELO = 450, X0 = 40, L = 30 * PPM, ANCHO = 30, ALTO = 18, GROSOR = 20;

  MC.registrar('plano_inclinado', {
    nombre: 'Plano inclinado con fricción',
    tMax: 20,
    controles: [
      { id: 'angulo', etiqueta: 'Ángulo del plano', unidad: '°', min: 5, max: 60, paso: 1, valor: 35 },
      { id: 'friccion', etiqueta: 'Coeficiente de fricción μ', unidad: '', min: 0, max: 1, paso: 0.01, valor: 0.2 },
      { id: 'longitud', etiqueta: 'Longitud del plano', unidad: 'm', min: 1, max: 20, paso: 1, valor: 10 },
      { id: 'masa', etiqueta: 'Masa', unidad: 'kg', min: 0.1, max: 100, paso: 0.1, valor: 2 }
    ],
    prediccion: { etiqueta: 'Aceleración', unidad: 'm/s²', min: 0 },
    valorReal(ctx) {
      const e = ctx.estado;
      if (e.atascado || e.tLlegada === null) return 0;
      const metros = ctx.estado.longitud / PPM;
      return 2 * metros / (e.tLlegada * e.tLlegada);
    },
    nuevoObjetivo() { const ts = [3, 4, 5, 6]; return { t: ts[Math.floor(Math.random() * ts.length)] }; },
    retoTexto(o, v) { return `Reto: el bloque debe recorrer ${v.longitud} m en ${o.t.toFixed(0)} s. Ajusta el ángulo, la fricción y la longitud (la masa no influye).`; },
    puntuar(ctx, predicha, max) {
      if (ctx.estado.atascado || ctx.estado.tLlegada === null) return 0;
      const real = this.valorReal(ctx);
      return Math.round(max * (0.75 * MC.precision(ctx.estado.tLlegada, ctx.objetivo.t) + 0.25 * MC.precision(predicha, real)));
    },
    resumenReto(ctx) {
      return ctx.estado.tLlegada === null ? 'El bloque no llegó a la base. Reduce la fricción o aumenta el ángulo.'
        : `Meta: ${ctx.objetivo.t.toFixed(0)} s · Tiempo logrado: ${ctx.estado.tLlegada.toFixed(2)} s.`;
    },

    crear(ctx) {
      const M = ctx.M, v = ctx.valores, a = v.angulo * Math.PI / 180, mu = v.friccion;
      ctx.engine.gravity.x = 0; ctx.engine.gravity.y = 1; ctx.engine.gravity.scale = G * PPM / 1e6;
      const longitud = v.longitud * PPM;
      const tx = Math.cos(a), ty = Math.sin(a), nx = Math.sin(a), ny = -Math.cos(a);        // tangente y normal (hacia arriba)
      const arriba = { x: X0, y: SUELO - longitud * ty }, abajo = { x: X0 + longitud * tx, y: SUELO };
      const mx = (arriba.x + abajo.x) / 2 - nx * GROSOR / 2, my = (arriba.y + abajo.y) / 2 - ny * GROSOR / 2;
      const plano = M.Bodies.rectangle(mx, my, longitud + 60, GROSOR, { isStatic: true, angle: a, friction: 0, frictionStatic: 0 });
      const inicio = 25;                                                                      // px desde la cima
      const sx = arriba.x + tx * inicio + nx * (ALTO / 2 + 0.5), sy = arriba.y + ty * inicio + ny * (ALTO / 2 + 0.5);
      const bloque = M.Bodies.rectangle(sx, sy, ANCHO, ALTO, { angle: a, friction: 0, frictionStatic: 0, frictionAir: 0, restitution: 0 });
      M.Body.setMass(bloque, v.masa);
      M.Composite.add(ctx.world, [plano, bloque]);
      return { plano, bloque, arriba, abajo, longitud, inicio: { x: sx, y: sy }, tx, ty, tLlegada: null, vFinal: 0, atascado: false, quieto: 0 };
    },

    /* Friccion de Coulomb (cinetica = estatica = mu). Se aplica antes de cada paso de Matter.js.
       Matter.js usa su propio modelo de friccion (no es Coulomb), por eso la calculamos aqui. */
    antes(ctx) {
      const e = ctx.estado, b = e.bloque, v = ctx.valores, a = v.angulo * Math.PI / 180;
      const k = PPM / 1e6;                                   // m/s^2 -> px/ms^2
      const vt = (b.position.x - b.positionPrev.x) * e.tx + (b.position.y - b.positionPrev.y) * e.ty;   // px/paso sobre el plano
      const pesoT = G * Math.sin(a), roce = v.friccion * G * Math.cos(a);
      let ft;                                                // aceleracion de friccion a lo largo de la tangente (m/s^2)
      if (Math.abs(vt) < 1e-3 && pesoT <= roce) ft = -pesoT;            // reposo: la friccion estatica equilibra el peso
      else ft = -(vt >= 0 ? 1 : -1) * roce;                             // deslizando: se opone al movimiento
      M_applyForce(ctx, b, ft * b.mass * k * e.tx, ft * b.mass * k * e.ty);
    },

    paso(ctx) {
      const e = ctx.estado, b = e.bloque;
      const recorrido = (b.position.x - e.inicio.x) * e.tx + (b.position.y - e.inicio.y) * e.ty;   // px sobre el plano
      const vel = Math.hypot(b.position.x - b.positionPrev.x, b.position.y - b.positionPrev.y);
      e.quieto = vel < 0.01 ? e.quieto + 1 : 0;
      if (recorrido >= e.longitud - 25 - ANCHO / 2) {                                         // llego a la base
        e.tLlegada = ctx.t; e.vFinal = vel * 60 / PPM; return true;
      }
      if (e.quieto > 180) { e.atascado = true; e.tLlegada = null; return true; }              // 3 s sin moverse
      return false;
    },

    telemetria(ctx) {
      const e = ctx.estado, b = e.bloque, vel = Math.hypot(b.position.x - b.positionPrev.x, b.position.y - b.positionPrev.y) * 60 / PPM;
      const rec = ((b.position.x - e.inicio.x) * e.tx + (b.position.y - e.inicio.y) * e.ty) / PPM;
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Recorrido', Math.max(0, rec).toFixed(1) + ' m'], ['Velocidad', vel.toFixed(1) + ' m/s']];
    },

    resultado(ctx) {
      const e = ctx.estado, v = ctx.valores, a = v.angulo * Math.PI / 180;
      const aTeorica = G * (Math.sin(a) - v.friccion * Math.cos(a));
      if (e.atascado || e.tLlegada === null) {
        return { xp: 0, exito: false, mensaje: 'El bloque no se desliza: la fricción supera la componente del peso a lo largo del plano (tan θ ≤ μ). Aumenta el ángulo o reduce μ.',
                 telemetria: { angulo_grados: v.angulo, friccion: v.friccion, masa_kg: v.masa, tiempo_s: null, aceleracion_ms2: 0 } };
      }
      return { xp: 0,
        mensaje: `Recorrió el plano en ${e.tLlegada.toFixed(2)} s. Velocidad final: ${e.vFinal.toFixed(1)} m/s. Aceleración teórica: ${aTeorica.toFixed(2)} m/s².`,
        telemetria: { angulo_grados: v.angulo, friccion: v.friccion, masa_kg: v.masa, tiempo_s: +e.tLlegada.toFixed(3), velocidad_final_ms: +e.vFinal.toFixed(2), aceleracion_ms2: +MC.limitar(aTeorica, 0, 100).toFixed(2) } };
    },

    dibujar(g, ctx) {
      const e = ctx.estado, b = e.bloque, v = b.vertices;
      g.lineStyle(0).beginFill(0x5b7ea6).drawPolygon(e.plano.vertices.reduce((acc, p) => acc.concat([p.x, p.y]), [])).endFill();
      g.beginFill(0x009a44).drawRect(0, SUELO, 800, 30).endFill();
      g.lineStyle(2, 0xffffff, 0.6).moveTo(e.arriba.x, e.arriba.y).lineTo(e.abajo.x, e.abajo.y).lineTo(e.arriba.x, e.abajo.y).lineTo(e.arriba.x, e.arriba.y);
      g.lineStyle(0).beginFill(0xffd54a).drawPolygon(v.reduce((acc, p) => acc.concat([p.x, p.y]), [])).endFill();
      const vx = (b.position.x - b.positionPrev.x) * 6, vy = (b.position.y - b.positionPrev.y) * 6;
      if (ctx.pasos > 0) g.lineStyle(2.5, 0xff5252).moveTo(b.position.x, b.position.y).lineTo(b.position.x + vx, b.position.y + vy);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
