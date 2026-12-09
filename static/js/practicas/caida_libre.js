(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const SUELO = 430, TOPE = 40, H_MAX = 100, ESC = (SUELO - TOPE) / H_MAX, X = 470, R = 13, ESTROBO = 0.25;

  MC.registrar('caida_libre', {
    nombre: 'Caída libre',
    tMax: 10,
    controles: [
      { id: 'altura', etiqueta: 'Altura de lanzamiento', unidad: 'm', min: 1, max: 100, paso: 0.5, valor: 20 },
      { id: 'masa', etiqueta: 'Masa de la esfera', unidad: 'kg', min: 0.1, max: 50, paso: 0.1, valor: 5, nota: 'Sin resistencia del aire.' }
    ],
    prediccion: { etiqueta: 'tiempo de caída', unidad: 's', min: 0, decimales: 2, pista: 'Usa h = ½ g t² y despeja t.' },
    nuevoObjetivo(prev) { return { t: MC.elegir([1.5, 2, 2.5, 3, 3.5, 4], prev && prev.t) }; },
    retoTexto(o) { return `Suelta la esfera desde la altura correcta para que tarde exactamente <b>${f(o.t, 1)} s</b> en tocar el suelo (g = 9.81 m/s²). ¿La masa importa?`; },
    metaTexto(o) { return `${f(o.t, 1)} s de caída`; },

    crear(ctx) {
      const h = ctx.valores.altura;
      return { h, tCaida: Math.sqrt(2 * h / G), tt: 0, y: h, v: 0, estrobo: [] };
    },
    duracion(ctx) { return ctx.estado.tCaida; },
    paso(ctx) {
      const e = ctx.estado;
      e.tt = Math.min(ctx.t, e.tCaida);
      e.y = Math.max(0, e.h - 0.5 * G * e.tt * e.tt);
      e.v = G * e.tt;
      const marca = Math.floor(e.tt / ESTROBO);
      if (marca > e.estrobo.length - 1 && e.tt < e.tCaida) e.estrobo.push(e.y);
      return ctx.t >= e.tCaida;
    },
    telemetria(ctx) {
      const e = ctx.estado;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Altura', f(e.y, 1) + ' m'], ['Velocidad', f(e.v, 1) + ' m/s']];
    },
    evaluar(ctx) {
      const t = ctx.estado.tCaida;
      return { nombre: 'Tiempo de caída', logrado: t, meta: ctx.objetivo.t, unidad: 's', decimales: 2, real: t };
    },
    resultado(ctx) {
      const e = ctx.estado, v = G * e.tCaida;
      return {
        mensaje: `Desde ${f(e.h, 1)} m la esfera tardó ${f(e.tCaida, 2)} s y llegó a ${f(v, 1)} m/s. La masa (${f(ctx.valores.masa, 1)} kg) no cambió nada: todos los cuerpos caen con la misma aceleración.`,
        tabla: [['Altura usada', f(e.h, 1) + ' m'], ['Tiempo de caída', f(e.tCaida, 3) + ' s'], ['Velocidad de impacto', f(v, 2) + ' m/s'], ['Aceleración', '9.81 m/s²']],
        telemetria: { altura_m: e.h, masa_kg: ctx.valores.masa, tiempo_caida_s: +e.tCaida.toFixed(3), velocidad_impacto_ms: +v.toFixed(2) }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, yPx = m => SUELO - m * ESC;
      p.fondo(40);
      g.lineStyle(2, C.rejilla, 0.5).moveTo(90, SUELO).lineTo(90, TOPE);
      for (let m = 0; m <= H_MAX; m += 5) {
        const y = yPx(m), mayor = m % 10 === 0;
        g.lineStyle(mayor ? 2 : 1, C.rejilla, mayor ? 0.6 : 0.35).moveTo(90, y).lineTo(mayor ? 102 : 97, y);
        if (mayor) p.texto(`${m} m`, 82, y, { tam: 11, color: C.tenue, ax: 1, ay: 0.5 });
      }
      const yLanz = yPx(e.h);
      g.lineStyle(0).beginFill(0x2b5274).drawRect(X - 90, yLanz, 84, 7).endFill();
      g.lineStyle(2, 0x6f97b7).moveTo(X - 90, yLanz).lineTo(X - 6, yLanz);
      p.discontinua(102, yLanz, X - 92, yLanz, C.amarillo, 0.55, 8);
      p.texto(`h = ${f(e.h, 1)} m`, X - 96, yLanz - 6, { tam: 13, color: C.amarillo, ax: 1, ay: 1, negrita: true });

      g.lineStyle(0).beginFill(0x061a2c).drawRect(0, SUELO, 800, 480 - SUELO).endFill();
      g.lineStyle(0).beginFill(C.verdeOscuro).drawRect(0, SUELO, 800, 4).endFill();
      g.lineStyle(1, C.rejilla, 0.14);
      for (let x = 0; x < 800; x += 22) g.moveTo(x, SUELO + 12).lineTo(x + 10, SUELO + 30);

      e.estrobo.forEach((h, i) => {
        if (i === 0) return;
        g.lineStyle(1.5, C.verde, 0.45).beginFill(C.verde, 0.12).drawCircle(X, yPx(h) - R, R).endFill();
      });
      const yb = yPx(e.y) - R;
      const sombra = 1 - Math.min(1, e.y / H_MAX);
      g.lineStyle(0).beginFill(0x01101d, 0.25 + 0.35 * sombra).drawEllipse(X, SUELO - 1, 10 + 10 * sombra, 3 + 2 * sombra).endFill();
      g.lineStyle(3, C.verde, 0.25).beginFill(0x169a58).drawCircle(X, yb, R + 4).endFill();
      g.lineStyle(2, 0xd9ffea, 0.95).beginFill(0x22c06d).drawCircle(X, yb, R).endFill();
      g.lineStyle(0).beginFill(0xffffff, 0.45).drawCircle(X - 4, yb - 4, 4).endFill();
      if (!ctx.terminado) p.texto(`${f(ctx.valores.masa, 1)} kg`, X + R + 8, yb, { tam: 11, color: C.tenue, ay: 0.5 });

      if (e.v > 0.05 && !ctx.terminado) {
        const largo = Math.min(120, 8 + e.v * 2.6);
        p.flecha(X + 48, yb, X + 48, yb + largo, C.rojo, 3);
        p.texto(`v = ${f(e.v, 1)} m/s`, X + 58, yb + largo / 2, { tam: 12, color: C.rojo, ay: 0.5, negrita: true });
      }
      p.texto(`t = ${f(e.tt, 2)} s`, 770, 30, { tam: 22, color: C.blanco, ax: 1, negrita: true });
      p.texto(`destellos cada ${ESTROBO} s`, 770, 60, { tam: 11, color: C.tenue, ax: 1 });
      if (ctx.terminado) {
        p.texto(`¡Impacto! ${f(e.tCaida, 2)} s · ${f(e.v, 1)} m/s`, X, SUELO + 24, { tam: 13, color: C.verde, ax: 0.5, ay: 0.5, negrita: true });
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
