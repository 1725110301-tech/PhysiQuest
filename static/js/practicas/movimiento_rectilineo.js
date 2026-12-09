(function (root) {
  'use strict';
  const MC = root.MotorCore, C = MC.COLOR, f = MC.fmt;
  const X0 = 60, X1 = 740, D_MAX = 80, ESC = (X1 - X0) / D_MAX, PISTA = 400;

  MC.registrar('movimiento_rectilineo', {
    nombre: 'Movimiento rectilíneo uniforme',
    tMax: 45,
    controles: [
      { id: 'velocidad', etiqueta: 'Velocidad constante', unidad: 'm/s', min: 2, max: 20, paso: 0.5, valor: 8 },
      { id: 'distancia', etiqueta: 'Distancia a la meta', unidad: 'm', min: 10, max: 80, paso: 1, valor: 40 }
    ],
    prediccion: { etiqueta: 'tiempo en llegar a la meta', unidad: 's', min: 0, decimales: 2, pista: 'En MRU, x = v · t.' },
    nuevoObjetivo(prev) { return { t: MC.elegir([3, 4, 5, 6, 8, 10], prev && prev.t) }; },
    retoTexto(o) { return `Ajusta la velocidad y la distancia para que el carrito cruce la meta en <b>${o.t} s</b> exactos. Hay muchas combinaciones correctas.`; },
    metaTexto(o) { return `${o.t} s hasta la meta`; },

    crear(ctx) {
      const v = ctx.valores;
      return { tLlegada: v.distancia / v.velocidad, x: 0, tt: 0, datos: [[0, 0]], marcas: [] };
    },
    duracion(ctx) { return ctx.estado.tLlegada; },
    paso(ctx) {
      const e = ctx.estado, v = ctx.valores;
      e.tt = Math.min(ctx.t, e.tLlegada);
      e.x = v.velocidad * e.tt;
      if (ctx.pasos % 3 === 0 || ctx.t >= e.tLlegada) e.datos.push([e.tt, e.x]);
      if (Math.floor(e.tt) > e.marcas.length && e.tt < e.tLlegada) e.marcas.push(e.x);
      return ctx.t >= e.tLlegada;
    },
    telemetria(ctx) {
      const e = ctx.estado;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Posición', f(e.x, 1) + ' m'], ['Velocidad', f(ctx.valores.velocidad, 1) + ' m/s']];
    },
    evaluar(ctx) {
      const t = ctx.estado.tLlegada;
      return { nombre: 'Tiempo hasta la meta', logrado: t, meta: ctx.objetivo.t, unidad: 's', decimales: 2, real: t };
    },
    resultado(ctx) {
      const v = ctx.valores, t = ctx.estado.tLlegada;
      return {
        mensaje: `El carrito avanzó ${f(v.velocidad, 1)} m cada segundo y cruzó los ${v.distancia} m en ${f(t, 2)} s. En la gráfica x–t el MRU es una recta: su pendiente es la velocidad.`,
        tabla: [['Distancia', v.distancia + ' m'], ['Velocidad', f(v.velocidad, 1) + ' m/s'], ['Aceleración', '0 m/s²'], ['Tiempo', f(t, 3) + ' s']],
        telemetria: { velocidad_ms: v.velocidad, distancia_m: v.distancia, tiempo_s: +t.toFixed(3), aceleracion_ms2: 0 }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, v = ctx.valores;
      p.fondo(40);
      const tEje = Math.max(4, Math.ceil(Math.max(e.tLlegada, ctx.objetivo.t) * 1.1));
      p.grafica({ x: 90, y: 60, w: 620, h: 190, datos: e.datos, tMax: tEje, yMin: 0, yMax: D_MAX, titulo: 'POSICIÓN vs TIEMPO', unidadY: 'x (m)' });
      const xMeta = 90 + Math.min(1, ctx.objetivo.t / tEje) * 620;
      p.discontinua(xMeta, 60, xMeta, 250, C.amarillo, 0.6, 7);
      p.texto(`meta ${ctx.objetivo.t} s`, xMeta + 4, 64, { tam: 10, color: C.amarillo });
      const yDist = 250 - v.distancia / D_MAX * 190;
      p.discontinua(90, yDist, 710, yDist, C.blanco, 0.25, 7);
      p.texto(`${v.distancia} m`, 86, yDist, { tam: 10, color: C.tenue, ax: 1, ay: 0.5 });

      g.lineStyle(0).beginFill(0x0f2e4b).drawRect(30, PISTA - 6, 740, 34).endFill();
      g.lineStyle(2, 0x7a9cb6, 0.8).moveTo(30, PISTA + 28).lineTo(770, PISTA + 28);
      for (let m = 0; m <= D_MAX; m += 5) {
        const x = X0 + m * ESC, mayor = m % 10 === 0;
        g.lineStyle(mayor ? 2 : 1, C.rejilla, mayor ? 0.6 : 0.3).moveTo(x, PISTA + 28).lineTo(x, PISTA + (mayor ? 40 : 35));
        if (mayor) p.texto(`${m}`, x, PISTA + 44, { tam: 11, color: C.tenue, ax: 0.5 });
      }
      const xm = X0 + v.distancia * ESC;
      for (let i = 0; i < 6; i++) {
        g.lineStyle(0).beginFill(i % 2 ? 0xffffff : 0x111111).drawRect(xm - 4, PISTA - 6 + i * 5.7, 8, 5.7).endFill();
      }
      g.lineStyle(3, 0xd7e6f0).moveTo(xm, PISTA - 6).lineTo(xm, PISTA - 70);
      g.lineStyle(0).beginFill(C.amarillo).drawPolygon([xm, PISTA - 70, xm + 28, PISTA - 61, xm, PISTA - 52]).endFill();
      p.texto('META', xm + 4, PISTA - 76, { tam: 11, color: C.amarillo, ay: 1, negrita: true });

      e.marcas.forEach((m, i) => {
        const x = X0 + m * ESC;
        g.lineStyle(0).beginFill(C.verde, 0.85).drawCircle(x, PISTA + 22, 3.5).endFill();
        p.texto(`${i + 1}s`, x, PISTA + 8, { tam: 9, color: C.verde, ax: 0.5, fijo: true, alpha: 0.8 });
      });

      const cx = X0 + e.x * ESC;
      g.lineStyle(0).beginFill(0x01101d, 0.4).drawEllipse(cx, PISTA + 24, 34, 4).endFill();
      g.lineStyle(2.5, 0xc4f7dc).beginFill(0x168a52).drawRoundedRect(cx - 34, PISTA - 30, 62, 26, 7).endFill();
      g.lineStyle(0).beginFill(0x9ee8ff, 0.85).drawRoundedRect(cx - 8, PISTA - 26, 18, 11, 3).endFill();
      g.lineStyle(2, 0xe0f2ea).beginFill(0x0b1e30).drawCircle(cx - 20, PISTA - 2, 9).drawCircle(cx + 14, PISTA - 2, 9).endFill();
      if (!ctx.terminado) p.flecha(cx + 32, PISTA - 17, cx + 32 + 12 + v.velocidad * 3, PISTA - 17, C.verde, 3);
      p.texto(`v = ${f(v.velocidad, 1)} m/s`, cx - 3, PISTA - 40, { tam: 12, color: C.verde, ax: 0.5, ay: 1, negrita: true });

      p.texto(`t = ${f(e.tt, 2)} s`, 770, 300, { tam: 20, color: C.blanco, ax: 1, negrita: true });
      p.texto('punto verde = posición en cada segundo', 30, 300, { tam: 11, color: C.tenue });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
