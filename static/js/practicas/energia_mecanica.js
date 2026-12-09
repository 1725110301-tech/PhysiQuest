(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const X0 = 70, SUELO = 410, R = 14, BX = 610, BW = 40, BTOP = 90, BH = 260;

  MC.registrar('energia_mecanica', {
    nombre: 'Energía potencial y cinética',
    tMax: 15,
    controles: [
      { id: 'altura', etiqueta: 'Altura inicial', unidad: 'm', min: 1, max: 25, paso: 0.5, valor: 8 },
      { id: 'masa', etiqueta: 'Masa del carrito', unidad: 'kg', min: 0.5, max: 20, paso: 0.5, valor: 4 },
      { id: 'angulo', etiqueta: 'Inclinación de la rampa', unidad: '°', min: 15, max: 65, paso: 1, valor: 35, nota: 'Pista sin fricción.' }
    ],
    prediccion: { etiqueta: 'rapidez al llegar abajo', unidad: 'm/s', min: 0, decimales: 2, pista: 'Iguala mgh = ½ m v². ¿Importan la masa o el ángulo?' },
    nuevoObjetivo(prev) { return { E: MC.elegir([100, 250, 500, 800, 1200, 2000, 3000], prev && prev.E) }; },
    retoTexto(o) { return `Configura la rampa para que el carrito llegue abajo con <b>${o.E} J</b> de energía cinética.`; },
    metaTexto(o) { return `${o.E} J de energía cinética`; },

    crear(ctx) {
      const v = ctx.valores, th = v.angulo * Math.PI / 180, h = v.altura, L = h / Math.sin(th), a = G * Math.sin(th);
      const esc = Math.min(30, 300 / h, 430 / (h / Math.tan(th)));
      return { th, h, L, a, esc, tLlegada: Math.sqrt(2 * L / a), Et: v.masa * G * h, vFinal: Math.sqrt(2 * G * h), tt: 0, s: 0, vel: 0 };
    },
    duracion(ctx) { return ctx.estado.tLlegada; },
    paso(ctx) {
      const e = ctx.estado;
      e.tt = Math.min(ctx.t, e.tLlegada);
      e.s = Math.min(e.L, 0.5 * e.a * e.tt * e.tt);
      e.vel = e.a * e.tt;
      return ctx.t >= e.tLlegada;
    },
    alturaActual(e) { return Math.max(0, e.h - e.s * Math.sin(e.th)); },
    telemetria(ctx) {
      const e = ctx.estado, m = ctx.valores.masa, hAct = this.alturaActual(e);
      return [['Altura', f(hAct, 2) + ' m'], ['E. potencial', f(m * G * hAct, 0) + ' J'], ['E. cinética', f(0.5 * m * e.vel * e.vel, 0) + ' J']];
    },
    evaluar(ctx) {
      const e = ctx.estado;
      return { nombre: 'Energía cinética final', logrado: e.Et, meta: ctx.objetivo.E, unidad: 'J', decimales: 0, real: e.vFinal };
    },
    resultado(ctx) {
      const e = ctx.estado, v = ctx.valores;
      return {
        mensaje: `Los ${f(e.Et, 0)} J de energía potencial se convirtieron en energía cinética. El carrito llegó a ${f(e.vFinal, 2)} m/s: esa rapidez solo depende de la altura, no de la masa ni de la inclinación.`,
        tabla: [['Energía mecánica total', f(e.Et, 1) + ' J'], ['Tiempo de bajada', f(e.tLlegada, 2) + ' s'], ['Largo de la rampa', f(e.L, 2) + ' m'], ['Velocidad final', f(e.vFinal, 2) + ' m/s']],
        telemetria: { masa_kg: v.masa, altura_m: v.altura, angulo_grados: v.angulo, energia_potencial_J: +e.Et.toFixed(2), energia_cinetica_final_J: +e.Et.toFixed(2), velocidad_final_ms: +e.vFinal.toFixed(3) }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, v = ctx.valores, esc = e.esc;
      p.fondo(40);
      const arriba = { x: X0, y: SUELO - e.h * esc }, abajo = { x: X0 + e.h / Math.tan(e.th) * esc, y: SUELO };
      g.lineStyle(0).beginFill(0x061a2c).drawRect(0, SUELO, 800, 480 - SUELO).endFill();
      g.lineStyle(0).beginFill(C.verdeOscuro).drawRect(0, SUELO, 800, 4).endFill();
      g.lineStyle(0).beginFill(0x24496b).drawPolygon([arriba.x, arriba.y, abajo.x, abajo.y, arriba.x, SUELO]).endFill();
      g.lineStyle(4, C.verde, 0.9).moveTo(arriba.x, arriba.y).lineTo(abajo.x, abajo.y).lineTo(Math.min(560, abajo.x + 90), SUELO);
      g.lineStyle(2, C.amarillo, 0.7).moveTo(arriba.x - 22, arriba.y).lineTo(arriba.x - 22, SUELO);
      g.lineStyle(2, C.amarillo, 0.7).moveTo(arriba.x - 28, arriba.y).lineTo(arriba.x - 16, arriba.y);
      p.texto(`h = ${f(e.h, 1)} m`, arriba.x + 8, (arriba.y + SUELO) / 2 + 20, { tam: 12, color: C.amarillo, ay: 0.5, negrita: true });
      p.texto(`${v.angulo}°`, abajo.x - 52, SUELO - 8, { tam: 12, color: C.tenue, ax: 1, ay: 1 });

      const tx = Math.cos(e.th), ty = Math.sin(e.th), nx = Math.sin(e.th), ny = -Math.cos(e.th);
      const d = Math.min(e.s * esc, e.L * esc);
      const cx = arriba.x + tx * d + nx * R, cy = arriba.y + ty * d + ny * R;
      g.lineStyle(3, C.verde, 0.25).beginFill(0x169a58).drawCircle(cx, cy, R + 4).endFill();
      g.lineStyle(2, 0xe5fff0).beginFill(0x2fcf7e).drawCircle(cx, cy, R).endFill();
      p.texto(`${f(v.masa, 1)} kg`, cx + nx * 26, cy + ny * 26, { tam: 11, color: C.blanco, ax: 0.5, ay: 0.5 });
      if (e.vel > 0.1 && !ctx.terminado) p.flecha(cx, cy, cx + tx * (14 + e.vel * 3), cy + ty * (14 + e.vel * 3), C.rojo, 3);

      const m = v.masa, hAct = this.alturaActual(e), Ep = m * G * hAct, Ec = 0.5 * m * e.vel * e.vel, escE = BH / Math.max(e.Et, 1);
      g.lineStyle(0).beginFill(0x06192d, 0.85).drawRoundedRect(BX - 30, BTOP - 46, 205, BH + 92, 12).endFill();
      g.lineStyle(1, C.rejilla, 0.25).drawRoundedRect(BX - 30, BTOP - 46, 205, BH + 92, 12);
      p.texto('ENERGÍA (J)', BX - 18, BTOP - 36, { tam: 11, color: C.tenue });
      const barras = [['Ep', Ep, C.amarillo], ['Ec', Ec, C.verde], ['Total', Ep + Ec, C.azul]];
      barras.forEach(([nombre, val, color], i) => {
        const x = BX + i * (BW + 14), alto = val * escE;
        g.lineStyle(1, C.rejilla, 0.3).drawRect(x, BTOP, BW, BH);
        g.lineStyle(0).beginFill(color, 0.9).drawRect(x, BTOP + BH - alto, BW, alto).endFill();
        p.texto(nombre, x + BW / 2, BTOP + BH + 8, { tam: 12, color, ax: 0.5, negrita: true });
        p.texto(f(val, 0), x + BW / 2, BTOP + BH - alto - 4, { tam: 10, color: C.blanco, ax: 0.5, ay: 1, fijo: true });
      });
      p.texto(`t = ${f(e.tt, 2)} s`, 560, 24, { tam: 20, color: C.blanco, ax: 1, negrita: true });
      if (ctx.terminado) p.texto(`v final = ${f(e.vFinal, 2)} m/s`, 30, 24, { tam: 16, color: C.verde, negrita: true });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
