(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, PPM = 3.4, SUELO = 450, X0 = 50, R = 7, PASO_S = 1 / 60;

  MC.registrar('tiro_parabolico', {
    nombre: 'Tiro parabólico',
    tMax: 30,
    controles: [
      { id: 'velocidad', etiqueta: 'Velocidad inicial', unidad: 'm/s', min: 1, max: 50, paso: 1, valor: 25 },
      { id: 'angulo', etiqueta: 'Ángulo', unidad: '°', min: 5, max: 85, paso: 1, valor: 45 },
      { id: 'altura', etiqueta: 'Altura inicial', unidad: 'm', min: 0, max: 50, paso: 1, valor: 0 },
      { id: 'masa', etiqueta: 'Masa', unidad: 'kg', min: 0.1, max: 100, paso: 0.1, valor: 2 }
    ],
    prediccion: { etiqueta: 'Alcance', unidad: 'm', min: Number.MIN_VALUE },
    valorReal(ctx) { return (ctx.estado.xAterrizaje - X0) / PPM; },
    nuevoObjetivo() { const ds = [50, 80, 110, 140, 170]; return { x: ds[Math.floor(Math.random() * ds.length)] }; },
    retoTexto(o) { return `Reto: lanza el proyectil para que caiga en el blanco rojo, a ${o.x} m de distancia (g = 9.81 m/s²).`; },
    puntuar(ctx, predicha, max) {
      if (ctx.estado.xAterrizaje === null) return 0;
      const real = this.valorReal(ctx);
      return Math.round(max * (0.75 * MC.precision(real, ctx.objetivo.x) + 0.25 * MC.precision(predicha, real)));
    },
    resumenReto(ctx) {
      const real = this.valorReal(ctx);
      return Number.isFinite(real) ? `Blanco: ${ctx.objetivo.x} m · Caída: ${real.toFixed(1)} m · Desvío: ${Math.abs(real - ctx.objetivo.x).toFixed(1)} m.`
        : 'El proyectil no alcanzó el suelo. Ajusta el lanzamiento y vuelve a intentarlo.';
    },

    crear(ctx) {
      const M = ctx.M, v = ctx.valores, a = v.angulo * Math.PI / 180;
      ctx.engine.gravity.x = 0; ctx.engine.gravity.y = 1; ctx.engine.gravity.scale = G * PPM / 1e6;
      const bola = M.Bodies.circle(X0, SUELO - R - v.altura * PPM, R, { frictionAir: 0, friction: 0, restitution: 0 });
      M.Body.setMass(bola, v.masa);
      M.Body.setVelocity(bola, { x: v.velocidad * Math.cos(a) * PPM * PASO_S, y: -v.velocidad * Math.sin(a) * PPM * PASO_S });
      M.Composite.add(ctx.world, bola);
      return { bola, rastro: [[X0, SUELO - R]], apice: 0, xAterrizaje: null, tVuelo: null };
    },

    paso(ctx) {
      const e = ctx.estado, b = e.bola, p = b.positionPrev;
      e.rastro.push([b.position.x, b.position.y]);
      e.apice = Math.max(e.apice, (SUELO - R - b.position.y) / PPM);
      if (b.position.y + R >= SUELO && b.position.y > p.y) {
        const f = (SUELO - (p.y + R)) / ((b.position.y + R) - (p.y + R));
        e.xAterrizaje = p.x + f * (b.position.x - p.x);
        e.tVuelo = ctx.t - (1 - f) * (ctx.dt / 1000);
        return true;
      }
      return false;
    },

    telemetria(ctx) {
      const b = ctx.estado.bola;
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Alcance', Math.max(0, (b.position.x - X0) / PPM).toFixed(1) + ' m'],
              ['Altura', Math.max(0, (SUELO - R - b.position.y) / PPM).toFixed(1) + ' m']];
    },

    resultado(ctx) {
      const e = ctx.estado, d = (e.xAterrizaje - X0) / PPM;
      const a = ctx.valores.angulo * Math.PI / 180, vy = ctx.valores.velocidad * Math.sin(a);
      const vueloTeorico = (vy + Math.sqrt(vy * vy + 2 * G * ctx.valores.altura)) / G;
      const teorico = ctx.valores.velocidad * Math.cos(a) * vueloTeorico;
      return { xp: 0,
        mensaje: `Alcance: ${d.toFixed(1)} m (teórico ${teorico.toFixed(1)} m). Altura máxima: ${e.apice.toFixed(1)} m. Tiempo de vuelo: ${e.tVuelo.toFixed(2)} s.`,
        telemetria: { velocidad_ms: ctx.valores.velocidad, angulo_grados: ctx.valores.angulo, masa_kg: ctx.valores.masa,
                      alcance_m: +d.toFixed(2), altura_max_m: +e.apice.toFixed(2), tiempo_vuelo_s: +e.tVuelo.toFixed(3) } };
    },

    dibujar(g, ctx) {
      const e = ctx.estado, b = e.bola, o = ctx.objetivo;
      const a = ctx.valores.angulo * Math.PI / 180, v = ctx.valores.velocidad;
      g.beginFill(0x061c32, 0.24).drawRect(0, 0, 800, SUELO).endFill();
      g.lineStyle(1, 0x91b4cc, 0.09);
      for (let y = 80; y < SUELO; y += 40) g.moveTo(28, y).lineTo(780, y);
      for (let m = 0; m <= 210; m += 20) { const x = X0 + m * PPM; g.moveTo(x, SUELO).lineTo(x, 55); }
      g.lineStyle(2, 0x8aaac1, 0.62).moveTo(X0, SUELO).lineTo(X0, 55);
      // Zona de impacto objetivo: ±3 m, igual que la tolerancia del blanco.
      const centro = X0 + o.x * PPM, zona = 3 * PPM;
      g.beginFill(0x20ba68, 0.14).drawRect(centro - zona, SUELO - 12, zona * 2, 12).endFill();
      g.lineStyle(2, 0xff725f, 0.92).moveTo(centro, SUELO - 5).lineTo(centro, SUELO - 45);
      g.lineStyle(2, 0xff725f, 0.92).drawCircle(centro, SUELO - 48, 8);
      g.lineStyle(2, 0xff725f, 0.65).drawCircle(centro, SUELO - 48, 13);
      g.lineStyle(0).beginFill(0xff725f).drawCircle(centro, SUELO - 48, 3).endFill();
      // Predicción balística de referencia antes del lanzamiento.
      if (ctx.pasos === 0) {
        const vy = v * Math.sin(a), tVuelo = (vy + Math.sqrt(vy * vy + 2 * G * ctx.valores.altura)) / G;
        g.lineStyle(2, 0x47dc91, 0.5);
        for (let i = 0; i < 44; i++) {
          const t1 = tVuelo * i / 44, t2 = tVuelo * (i + 1) / 44;
          const x1 = X0 + v * Math.cos(a) * t1 * PPM, x2 = X0 + v * Math.cos(a) * t2 * PPM;
          const h1 = ctx.valores.altura + vy * t1 - 0.5 * G * t1 * t1;
          const h2 = ctx.valores.altura + vy * t2 - 0.5 * G * t2 * t2;
          const y1 = SUELO - R - h1 * PPM, y2 = SUELO - R - h2 * PPM;
          if (x1 < 795 && x2 < 795) g.moveTo(x1, y1).lineTo(x2, y2);
        }
      }
      // Vista previa de la dirección inicial y arco realmente recorrido.
      if (ctx.pasos === 0) g.lineStyle(3, 0xffd54a, 0.9).moveTo(X0, SUELO - R).lineTo(X0 + Math.cos(a) * 52, SUELO - R - Math.sin(a) * 52);
      g.lineStyle(2, 0xffd54a, 0.88);
      e.rastro.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
      g.beginFill(0x061b2b, 0.4).drawEllipse(b.position.x + 2, SUELO - 2, 12, 3).endFill();
      g.lineStyle(3, 0x71e8a3, 0.18).beginFill(0x19a75c).drawCircle(b.position.x, b.position.y, R + 5).endFill();
      g.lineStyle(2, 0xe1ffed, 0.95).beginFill(0x20bd69).drawCircle(b.position.x, b.position.y, R).endFill();
      g.beginFill(0x071b2d).drawRect(0, SUELO, 800, 30).endFill();
      g.beginFill(0x0a9b51).drawRect(0, SUELO, 800, 5).endFill();
      const vx = (b.position.x - b.positionPrev.x) * 5, vy = (b.position.y - b.positionPrev.y) * 5;      // vector velocidad
      if (ctx.pasos > 0) g.lineStyle(2.5, 0xff5252).moveTo(b.position.x, b.position.y).lineTo(b.position.x + vx, b.position.y + vy);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
