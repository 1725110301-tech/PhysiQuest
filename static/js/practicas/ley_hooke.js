(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const XR = 230, TECHO = 42, ESC = 130, L0 = 0.6, BLOQUE = 46;

  function resorte(g, x, y1, y2, vueltas, ancho) {
    g.lineStyle(3.5, C.verde, 0.95).moveTo(x, y1).lineTo(x, y1 + 10);
    const ini = y1 + 10, fin = y2 - 10, n = vueltas * 2;
    for (let i = 1; i <= n; i++) {
      const y = ini + (fin - ini) * i / n, dx = i === n ? 0 : (i % 2 ? -ancho : ancho);
      g.lineTo(x + dx, y);
    }
    g.lineTo(x, y2);
  }

  MC.registrar('ley_hooke', {
    nombre: 'Ley de Hooke y resortes',
    tMax: 14,
    controles: [
      { id: 'constante', etiqueta: 'Constante del resorte k', unidad: 'N/m', min: 20, max: 200, paso: 1, valor: 60 },
      { id: 'masa', etiqueta: 'Masa colgada', unidad: 'kg', min: 0.1, max: 3, paso: 0.05, valor: 1 },
      { id: 'amplitud', etiqueta: 'Estiramiento extra inicial', unidad: 'm', min: 0.05, max: 0.3, paso: 0.01, valor: 0.15 }
    ],
    prediccion: { etiqueta: 'periodo de oscilación', unidad: 's', min: 0, decimales: 2, pista: 'T = 2π √(m / k). La amplitud no aparece en la fórmula.' },
    nuevoObjetivo(prev) { return { T: MC.elegir([0.5, 0.8, 1, 1.2, 1.5, 2], prev && prev.T) }; },
    retoTexto(o) { return `Elige la masa y el resorte para que el sistema tarde <b>${f(o.T, 1)} s</b> en completar una oscilación (bajar y volver).`; },
    metaTexto(o) { return `periodo de ${f(o.T, 1)} s`; },

    crear(ctx) {
      const v = ctx.valores, w = Math.sqrt(v.constante / v.masa), T = 2 * Math.PI / w;
      return { w, T, delta: v.masa * G / v.constante, A: v.amplitud, x: v.amplitud, vel: 0, tt: 0, datos: [[0, v.amplitud]], fin: MC.limitar(3 * T, 2.5, 12) };
    },
    duracion(ctx) { return ctx.estado.fin; },
    paso(ctx) {
      const e = ctx.estado;
      e.tt = Math.min(ctx.t, e.fin);
      e.x = e.A * Math.cos(e.w * e.tt);
      e.vel = -e.A * e.w * Math.sin(e.w * e.tt);
      if (ctx.pasos % 2 === 0) e.datos.push([e.tt, e.x]);
      return ctx.t >= e.fin;
    },
    telemetria(ctx) {
      const e = ctx.estado, k = ctx.valores.constante;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Desplazamiento', f(e.x * 100, 1) + ' cm'], ['Fuerza del resorte', f(-k * e.x, 1) + ' N']];
    },
    evaluar(ctx) {
      const T = ctx.estado.T;
      return { nombre: 'Periodo', logrado: T, meta: ctx.objetivo.T, unidad: 's', decimales: 2, real: T };
    },
    resultado(ctx) {
      const e = ctx.estado, v = ctx.valores, E = 0.5 * v.constante * e.A ** 2;
      return {
        mensaje: `Con m = ${f(v.masa, 2)} kg y k = ${v.constante} N/m el periodo fue ${f(e.T, 2)} s (${f(1 / e.T, 2)} oscilaciones por segundo). Más masa lo hace lento; un resorte más rígido lo hace rápido. El estiramiento inicial solo cambia la energía.`,
        tabla: [['Estiramiento en equilibrio mg/k', f(e.delta * 100, 1) + ' cm'], ['Frecuencia', f(1 / e.T, 2) + ' Hz'], ['Velocidad máxima', f(e.A * e.w, 2) + ' m/s'], ['Energía elástica', f(E, 2) + ' J']],
        telemetria: { constante_N_m: v.constante, masa_kg: v.masa, amplitud_m: e.A, periodo_s: +e.T.toFixed(3), energia_J: +E.toFixed(3) }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, v = ctx.valores;
      p.fondo(40);
      g.lineStyle(0).beginFill(0x2b5274).drawRect(XR - 90, TECHO - 14, 180, 14).endFill();
      g.lineStyle(1.5, C.rejilla, 0.4);
      for (let x = XR - 86; x < XR + 90; x += 12) g.moveTo(x, TECHO - 14).lineTo(x + 8, TECHO - 24);

      const yNat = TECHO + L0 * ESC, yEq = yNat + e.delta * ESC, yAct = yEq + e.x * ESC;
      g.lineStyle(2, C.rejilla, 0.5).moveTo(90, TECHO).lineTo(90, 450);
      for (let cm = 0; cm * 0.01 * ESC <= 450 - TECHO; cm += 10) {
        const y = TECHO + cm * 0.01 * ESC, mayor = cm % 50 === 0;
        g.lineStyle(mayor ? 2 : 1, C.rejilla, mayor ? 0.6 : 0.3).moveTo(90, y).lineTo(mayor ? 102 : 97, y);
        if (mayor) p.texto(`${cm} cm`, 84, y, { tam: 10, color: C.tenue, ax: 1, ay: 0.5 });
      }
      p.discontinua(110, yNat, XR + 110, yNat, C.tenue, 0.45, 7);
      p.texto('largo natural', XR + 114, yNat, { tam: 10, color: C.tenue, ay: 0.5 });
      p.discontinua(110, yEq + BLOQUE / 2, XR + 110, yEq + BLOQUE / 2, C.amarillo, 0.8, 7);
      p.texto('equilibrio', XR + 114, yEq + BLOQUE / 2, { tam: 11, color: C.amarillo, ay: 0.5, negrita: true });
      g.lineStyle(0).beginFill(C.amarillo, 0.08).drawRect(XR - 60, yEq - e.A * ESC + BLOQUE / 2, 120, 2 * e.A * ESC).endFill();

      resorte(g, XR, TECHO, yAct, 10, 16);
      g.lineStyle(0).beginFill(0x01101d, 0.35).drawRoundedRect(XR - 30, yAct + 4, 66, BLOQUE, 8).endFill();
      g.lineStyle(2.5, 0xc4f7dc).beginFill(0x15608a).drawRoundedRect(XR - 33, yAct, 66, BLOQUE, 8).endFill();
      p.texto(`${f(v.masa, 2)} kg`, XR, yAct + BLOQUE / 2, { tam: 12, color: C.blanco, ax: 0.5, ay: 0.5, negrita: true });
      const F = -v.constante * e.x;
      if (Math.abs(F) > 0.3) {
        const largo = MC.limitar(Math.abs(F) * 1.6, 10, 70), dir = F > 0 ? 1 : -1, yC = yAct + BLOQUE / 2;
        p.flecha(XR + 46, yC, XR + 46, yC + dir * largo, C.rojo, 3);
        p.texto('F = −kx', XR + 54, yC + dir * largo / 2, { tam: 11, color: C.rojo, ay: 0.5 });
      }

      p.grafica({ x: 490, y: 80, w: 270, h: 240, datos: e.datos, tMax: e.fin, yMin: -e.A * 1.15, yMax: e.A * 1.15, titulo: 'DESPLAZAMIENTO vs TIEMPO', unidadY: 'x', color: C.verde });
      p.texto(`k = ${v.constante} N/m`, 490, 372, { tam: 13, color: C.blanco, negrita: true });
      p.texto(`A = ${f(e.A * 100, 0)} cm`, 640, 372, { tam: 13, color: C.blanco, negrita: true });
      p.texto(`t = ${f(e.tt, 2)} s`, 770, 24, { tam: 20, color: C.blanco, ax: 1, negrita: true });
      if (ctx.terminado) p.texto(`T = ${f(e.T, 2)} s`, 770, 410, { tam: 18, color: C.verde, ax: 1, negrita: true });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
