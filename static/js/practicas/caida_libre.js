/* Practica: Caida libre. Reto: soltar la esfera desde la altura que la haga tardar t segundos. */
(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, PPM = 4.2, SUELO = 450, X = 400, R = 12;

  MC.registrar('caida_libre', {
    nombre: 'Caída libre',
    tMax: 20,
    controles: [
      { id: 'altura', etiqueta: 'Altura', unidad: 'm', min: 1, max: 100, paso: 1, valor: 20 },
      { id: 'masa', etiqueta: 'Masa', unidad: 'kg', min: 0.1, max: 100, paso: 0.1, valor: 5 }
    ],
    prediccion: { etiqueta: 'Tiempo de caída', unidad: 's', min: Number.MIN_VALUE },
    valorReal(ctx) { return ctx.estado.tCaida || Math.sqrt(2 * ctx.valores.altura / G); },
    nuevoObjetivo() { const ts = [1.5, 2, 2.5, 3, 3.5]; return { t: ts[Math.floor(Math.random() * ts.length)] }; },
    retoTexto(o) { return `Reto: la esfera debe tardar ${o.t.toFixed(1)} s en llegar al suelo (g = 9.81 m/s²). ¿Desde qué altura la sueltas? Pista: la masa no influye.`; },
    puntuar(ctx, predicha, max) {
      if (ctx.estado.tCaida === null) return 0;
      const real = ctx.estado.tCaida;
      return Math.round(max * (0.75 * MC.precision(real, ctx.objetivo.t) + 0.25 * MC.precision(predicha, real)));
    },
    resumenReto(ctx) {
      const real = ctx.estado.tCaida;
      return real === null ? 'La esfera no alcanzó el suelo. Ajusta la altura y vuelve a intentarlo.'
        : `Meta: ${ctx.objetivo.t.toFixed(1)} s · Alcanzaste: ${real.toFixed(2)} s.`;
    },

    crear(ctx) {
      const M = ctx.M;
      ctx.engine.gravity.x = 0; ctx.engine.gravity.y = 1; ctx.engine.gravity.scale = G * PPM / 1e6;
      const bola = M.Bodies.circle(X, SUELO - ctx.valores.altura * PPM - R, R,
        { frictionAir: 0, friction: 0, restitution: 0 });
      M.Body.setMass(bola, ctx.valores.masa);
      M.Composite.add(ctx.world, bola);
      return { bola, tCaida: null, vImpacto: 0 };
    },

    paso(ctx) {
      const b = ctx.estado.bola, vy = b.position.y - b.positionPrev.y;      // px por paso
      if (b.position.y + R >= SUELO) {
        const exceso = b.position.y + R - SUELO;
        ctx.estado.tCaida = ctx.t + 0.5 * ctx.dt / 1000 - (exceso / vy) * (ctx.dt / 1000);        // interpolacion al instante del contacto
        ctx.estado.vImpacto = G * ctx.estado.tCaida;
        return true;
      }
      return false;
    },

    telemetria(ctx) {
      const b = ctx.estado.bola, h = (SUELO - R - b.position.y) / PPM, v = (b.position.y - b.positionPrev.y) * 60 / PPM;
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Altura', Math.max(0, h).toFixed(1) + ' m'], ['Velocidad', v.toFixed(1) + ' m/s']];
    },

    resultado(ctx) {
      const e = ctx.estado, t = e.tCaida;
      const teorico = Math.sqrt(2 * ctx.valores.altura / G);
      return { xp: 0, mensaje: `Tiempo de caída teórico: ${teorico.toFixed(2)} s. Velocidad de impacto: ${e.vImpacto.toFixed(1)} m/s. La masa no cambia el tiempo de caída.`,
        telemetria: { masa_kg: ctx.valores.masa, altura_m: ctx.valores.altura, gravedad: G, tiempo_caida_s: +t.toFixed(3) } };
    },

    dibujar(g, ctx) {
      const b = ctx.estado.bola;
      g.beginFill(0x009a44).drawRect(0, SUELO, 800, 30).endFill();                          // suelo
      g.lineStyle(1, 0xffffff, 0.15);
      for (let m = 0; m <= 100; m += 10) { const y = SUELO - m * PPM; g.moveTo(40, y).lineTo(760, y); }   // eje Y (cada 10 m)
      g.lineStyle(2, 0xffffff, 0.6).moveTo(40, SUELO).lineTo(40, SUELO - 100 * PPM);
      g.lineStyle(1, 0xffd54a, 0.5).moveTo(X, SUELO - ctx.valores.altura * PPM).lineTo(X, SUELO);          // trayectoria
      g.lineStyle(0).beginFill(0xffffff).drawCircle(b.position.x, b.position.y, R).endFill();
      const v = (b.position.y - b.positionPrev.y) * 4;                                       // vector de velocidad
      if (v > 1) g.lineStyle(3, 0xff5252).moveTo(b.position.x + 22, b.position.y).lineTo(b.position.x + 22, b.position.y + v);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
