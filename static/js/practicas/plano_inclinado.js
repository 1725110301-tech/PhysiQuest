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
      const tx = Math.cos(a), ty = Math.sin(a), nx = Math.sin(a), ny = -Math.cos(a);
      const arriba = { x: X0, y: SUELO - longitud * ty }, abajo = { x: X0 + longitud * tx, y: SUELO };
      const mx = (arriba.x + abajo.x) / 2 - nx * GROSOR / 2, my = (arriba.y + abajo.y) / 2 - ny * GROSOR / 2;
      const plano = M.Bodies.rectangle(mx, my, longitud + 60, GROSOR, { isStatic: true, angle: a, friction: 0, frictionStatic: 0 });
      const inicio = 25;
      const sx = arriba.x + tx * inicio + nx * (ALTO / 2 + 0.5), sy = arriba.y + ty * inicio + ny * (ALTO / 2 + 0.5);
      const bloque = M.Bodies.rectangle(sx, sy, ANCHO, ALTO, { angle: a, friction: 0, frictionStatic: 0, frictionAir: 0, restitution: 0 });
      M.Body.setMass(bloque, v.masa);
      M.Composite.add(ctx.world, [plano, bloque]);
      return { plano, bloque, arriba, abajo, longitud, inicio: { x: sx, y: sy }, tx, ty, tLlegada: null, vFinal: 0, atascado: false, quieto: 0 };
    },

    antes(ctx) {
      const e = ctx.estado, b = e.bloque, v = ctx.valores, a = v.angulo * Math.PI / 180;
      const k = PPM / 1e6;
      const vt = (b.position.x - b.positionPrev.x) * e.tx + (b.position.y - b.positionPrev.y) * e.ty;
      const pesoT = G * Math.sin(a), roce = v.friccion * G * Math.cos(a);
      let ft;
      if (Math.abs(vt) < 1e-3 && pesoT <= roce) ft = -pesoT;
      else ft = -(vt >= 0 ? 1 : -1) * roce;
      M_applyForce(ctx, b, ft * b.mass * k * e.tx, ft * b.mass * k * e.ty);
    },

    paso(ctx) {
      const e = ctx.estado, b = e.bloque;
      const recorrido = (b.position.x - e.inicio.x) * e.tx + (b.position.y - e.inicio.y) * e.ty;
      const vel = Math.hypot(b.position.x - b.positionPrev.x, b.position.y - b.positionPrev.y);
      e.quieto = vel < 0.01 ? e.quieto + 1 : 0;
      if (recorrido >= e.longitud - 25 - ANCHO / 2) {
        e.tLlegada = ctx.t; e.vFinal = vel * 60 / PPM; return true;
      }
      if (e.quieto > 180) { e.atascado = true; e.tLlegada = null; return true; }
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
      g.beginFill(0x061c32, 0.22).drawRect(0, 0, 800, SUELO).endFill();
      g.lineStyle(1, 0x91b4cc, 0.08);
      for (let x = 40; x < 780; x += 40) g.moveTo(x, 45).lineTo(x, SUELO);
      for (let y = 80; y < SUELO; y += 40) g.moveTo(30, y).lineTo(780, y);
      g.lineStyle(0).beginFill(0x284766).drawPolygon(e.plano.vertices.reduce((acc, p) => acc.concat([p.x, p.y]), [])).endFill();
      g.lineStyle(1, 0xa9c2d5, 0.55).drawPolygon(e.plano.vertices.reduce((acc, p) => acc.concat([p.x, p.y]), []));
      g.beginFill(0x071b2d).drawRect(0, SUELO, 800, 30).endFill();
      g.beginFill(0x0a9b51).drawRect(0, SUELO, 800, 5).endFill();
      g.lineStyle(2, 0x8aaac1, 0.72).moveTo(e.arriba.x, e.arriba.y).lineTo(e.abajo.x, e.abajo.y).lineTo(e.abajo.x, e.arriba.y).lineTo(e.arriba.x, e.arriba.y);
      // Divisiones de distancia sobre el plano y marca de inicio.
      const distancia = Math.max(1, Math.floor(e.longitud / PPM));
      for (let m = 0; m <= distancia; m += Math.max(1, Math.ceil(distancia / 8))) {
        const d = m * PPM, x = e.arriba.x + e.tx * d, y = e.arriba.y + e.ty * d;
        g.lineStyle(1, 0xe0edf5, 0.45).moveTo(x, y).lineTo(x + e.nx * 7, y + e.ny * 7);
      }
      g.lineStyle(2, 0x47dc91, 0.85).drawCircle(e.inicio.x, e.inicio.y, 5);
      g.lineStyle(0).beginFill(0xffd54a).drawPolygon(v.reduce((acc, p) => acc.concat([p.x, p.y]), [])).endFill();
      g.lineStyle(3, 0xffefad, 0.95).drawPolygon(v.reduce((acc, p) => acc.concat([p.x, p.y]), []));

      const flecha = (x1, y1, x2, y2, color) => {
        const dx = x2 - x1, dy = y2 - y1, ang = Math.atan2(dy, dx), punta = 7;
        g.lineStyle(2.5, color, 0.95).moveTo(x1, y1).lineTo(x2, y2);
        g.lineStyle(2.5, color, 0.95).moveTo(x2, y2).lineTo(x2 - punta * Math.cos(ang - 0.55), y2 - punta * Math.sin(ang - 0.55));
        g.lineStyle(2.5, color, 0.95).moveTo(x2, y2).lineTo(x2 - punta * Math.cos(ang + 0.55), y2 - punta * Math.sin(ang + 0.55));
      };
      const a = ctx.valores.angulo * Math.PI / 180, mu = ctx.valores.friccion;
      const pesoT = G * Math.sin(a), roce = mu * G * Math.cos(a);
      flecha(b.position.x + 4, b.position.y - 2, b.position.x + 4, b.position.y + 34, 0xff775f); // peso
      flecha(b.position.x + 3, b.position.y + 3, b.position.x + 26 * e.tx, b.position.y + 26 * e.ty, 0x55e69a); // componente paralela
      if (ctx.pasos === 0 || Math.abs(pesoT) > roce) flecha(b.position.x - 2, b.position.y - 3, b.position.x - 22 * e.tx, b.position.y - 22 * e.ty, 0x67c8ff); // fricción
      const vx = (b.position.x - b.positionPrev.x) * 6, vy = (b.position.y - b.positionPrev.y) * 6;
      if (ctx.pasos > 0 && Math.hypot(vx, vy) > 1) flecha(b.position.x, b.position.y, b.position.x + vx, b.position.y + vy, 0xff5252);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
