(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const PIV = { x: 400, y: 48 }, SUB = 12;
  const escala = L => Math.min(250, 360 / L);

  function derivada(L, th, w) { return [w, -(G / L) * Math.sin(th)]; }
  function rk4(L, th, w, h) {
    const k1 = derivada(L, th, w);
    const k2 = derivada(L, th + k1[0] * h / 2, w + k1[1] * h / 2);
    const k3 = derivada(L, th + k2[0] * h / 2, w + k2[1] * h / 2);
    const k4 = derivada(L, th + k3[0] * h, w + k3[1] * h);
    return [th + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), w + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
  }

  MC.registrar('pendulo_simple', {
    nombre: 'Péndulo simple',
    tMax: 20,
    controles: [
      { id: 'longitud', etiqueta: 'Longitud de la cuerda', unidad: 'm', min: 0.3, max: 3, paso: 0.05, valor: 1.2 },
      { id: 'angulo', etiqueta: 'Ángulo inicial', unidad: '°', min: 5, max: 60, paso: 1, valor: 15 },
      { id: 'masa', etiqueta: 'Masa de la esfera', unidad: 'kg', min: 0.1, max: 10, paso: 0.1, valor: 1 }
    ],
    prediccion: { etiqueta: 'periodo de oscilación', unidad: 's', min: 0, decimales: 2, pista: 'Para ángulos pequeños T ≈ 2π √(L / g). Con ángulos grandes el periodo real es un poco mayor.' },
    nuevoObjetivo(prev) { return { T: MC.elegir([1.2, 1.6, 2, 2.4, 2.8, 3.2], prev && prev.T) }; },
    retoTexto(o) { return `Ajusta el péndulo para que tarde <b>${f(o.T, 1)} s</b> en ir y volver. El simulador mide el periodo con un cronómetro en cada cruce por el centro.`; },
    metaTexto(o) { return `periodo de ${f(o.T, 1)} s`; },

    crear(ctx) {
      const v = ctx.valores, th0 = v.angulo * Math.PI / 180;
      return { L: v.longitud, th0, th: th0, w: 0, tt: 0, cruces: [], T: null, T0: 2 * Math.PI * Math.sqrt(v.longitud / G), rastro: [] };
    },
    duracion(ctx) { return ctx.estado.T0 * 2.3; },
    paso(ctx) {
      const e = ctx.estado, h = ctx.dt / 1000 / SUB;
      for (let i = 0; i < SUB; i++) {
        const prev = e.th, tPrev = e.tt;
        [e.th, e.w] = rk4(e.L, e.th, e.w, h);
        e.tt += h;
        if (prev > 0 && e.th <= 0) e.cruces.push(tPrev + h * prev / (prev - e.th));
      }
      const x = PIV.x + Math.sin(e.th) * e.L * escala(e.L), y = PIV.y + Math.cos(e.th) * e.L * escala(e.L);
      e.rastro.push([x, y]); if (e.rastro.length > 40) e.rastro.shift();
      if (e.cruces.length >= 3) { e.T = (e.cruces[2] - e.cruces[0]) / 2; return true; }
      return false;
    },
    telemetria(ctx) {
      const e = ctx.estado;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Ángulo', f(e.th * 180 / Math.PI, 1) + '°'], ['Velocidad', f(Math.abs(e.w) * e.L, 2) + ' m/s']];
    },
    evaluar(ctx) {
      const T = ctx.estado.T;
      return { nombre: 'Periodo medido', logrado: T, meta: ctx.objetivo.T, unidad: 's', decimales: 2, real: T };
    },
    resultado(ctx) {
      const e = ctx.estado, v = ctx.valores, dif = (e.T / e.T0 - 1) * 100;
      const vMax = Math.sqrt(2 * G * e.L * (1 - Math.cos(e.th0)));
      return {
        mensaje: `El cronómetro midió T = ${f(e.T, 3)} s. La fórmula de ángulo pequeño da ${f(e.T0, 3)} s: con ${v.angulo}° la diferencia es de ${f(dif, 1)} %. La masa de ${f(v.masa, 1)} kg no cambió el periodo.`,
        tabla: [['Periodo medido', f(e.T, 3) + ' s'], ['2π√(L/g)', f(e.T0, 3) + ' s'], ['Velocidad máxima', f(vMax, 2) + ' m/s'], ['Diferencia con la fórmula', f(dif, 2) + ' %']],
        telemetria: { longitud_m: e.L, angulo_inicial_grados: v.angulo, masa_kg: v.masa, periodo_s: +e.T.toFixed(4), periodo_formula_s: +e.T0.toFixed(4) }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, v = ctx.valores, largo = e.L * escala(e.L);
      p.fondo(40);
      g.lineStyle(0).beginFill(0x2b5274).drawRect(PIV.x - 130, PIV.y - 20, 260, 12).endFill();
      g.lineStyle(1.5, C.rejilla, 0.4);
      for (let x = PIV.x - 126; x < PIV.x + 130; x += 12) g.moveTo(x, PIV.y - 20).lineTo(x + 8, PIV.y - 30);
      p.discontinua(PIV.x, PIV.y, PIV.x, PIV.y + largo + 30, C.tenue, 0.4, 7);

      g.lineStyle(2, C.amarillo, 0.25);
      for (let i = 0; i <= 40; i++) {
        const a = -e.th0 + 2 * e.th0 * i / 40, x = PIV.x + Math.sin(a) * largo, y = PIV.y + Math.cos(a) * largo;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      const r = Math.min(70, largo * 0.45);
      g.lineStyle(2, C.amarillo, 0.85);
      for (let i = 0; i <= 16; i++) {
        const a = e.th0 * i / 16, x = PIV.x + Math.sin(a) * r, y = PIV.y + Math.cos(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      p.texto(`${v.angulo}°`, PIV.x + Math.sin(e.th0 / 2) * (r + 8) + 2, PIV.y + Math.cos(e.th0 / 2) * (r + 8), { tam: 12, color: C.amarillo, ay: 0.5, negrita: true });

      e.rastro.forEach((q, i) => {
        g.lineStyle(0).beginFill(C.verde, 0.04 + 0.4 * i / e.rastro.length).drawCircle(q[0], q[1], 4).endFill();
      });
      const x = PIV.x + Math.sin(e.th) * largo, y = PIV.y + Math.cos(e.th) * largo;
      g.lineStyle(2.5, 0xc0d3df).moveTo(PIV.x, PIV.y).lineTo(x, y);
      g.lineStyle(0).beginFill(0x8ca8bc).drawCircle(PIV.x, PIV.y, 6).endFill();
      const rb = 11 + Math.cbrt(v.masa) * 5;
      g.lineStyle(3, C.verde, 0.25).beginFill(0x169a58).drawCircle(x, y, rb + 4).endFill();
      g.lineStyle(2, 0xd9ffea).beginFill(0x22c06d).drawCircle(x, y, rb).endFill();
      g.lineStyle(0).beginFill(0xffffff, 0.4).drawCircle(x - rb / 3, y - rb / 3, rb / 3).endFill();
      p.texto(`L = ${f(e.L, 2)} m`, PIV.x - 10, PIV.y + largo / 2, { tam: 12, color: C.blanco, ax: 1, ay: 0.5, negrita: true });

      p.texto(`t = ${f(e.tt, 2)} s`, 770, 24, { tam: 20, color: C.blanco, ax: 1, negrita: true });
      p.texto(`cruces por el centro: ${e.cruces.length}`, 30, 430, { tam: 12, color: C.tenue });
      if (e.T) p.texto(`T medido = ${f(e.T, 3)} s`, 770, 430, { tam: 16, color: C.verde, ax: 1, negrita: true });
      else if (e.cruces.length) p.texto('midiendo…', 770, 430, { tam: 13, color: C.tenue, ax: 1 });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
