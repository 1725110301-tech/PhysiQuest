(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const X0 = 70, SUELO = 420, ANCHO_VISTA = 690, R = 8;

  function vista(meta) {
    const metros = Math.max(60, Math.ceil(meta * 1.45 / 10) * 10);
    return { metros, esc: ANCHO_VISTA / metros, marca: metros > 120 ? 20 : 10 };
  }

  MC.registrar('tiro_parabolico', {
    nombre: 'Tiro parabólico',
    tMax: 12,
    controles: [
      { id: 'velocidad', etiqueta: 'Velocidad inicial', unidad: 'm/s', min: 5, max: 40, paso: 0.5, valor: 20 },
      { id: 'angulo', etiqueta: 'Ángulo de lanzamiento', unidad: '°', min: 5, max: 85, paso: 1, valor: 45 },
      { id: 'altura', etiqueta: 'Altura de la plataforma', unidad: 'm', min: 0, max: 30, paso: 0.5, valor: 0 },
      { id: 'masa', etiqueta: 'Masa del proyectil', unidad: 'kg', min: 0.1, max: 50, paso: 0.1, valor: 2, nota: 'Sin resistencia del aire.' }
    ],
    prediccion: { etiqueta: 'alcance horizontal', unidad: 'm', min: 0, decimales: 1, pista: 'Separa el movimiento: x = v₀ cos θ · t, y = h + v₀ sen θ · t − ½ g t².' },
    nuevoObjetivo(prev) { return { x: MC.elegir([30, 45, 60, 75, 90, 110, 130], prev && prev.x) }; },
    retoTexto(o) { return `Lanza el proyectil para que caiga justo en la bandera, a <b>${o.x} m</b> de la plataforma. Combina velocidad, ángulo y altura.`; },
    metaTexto(o) { return `caer a ${o.x} m`; },

    crear(ctx) {
      const v = ctx.valores, a = v.angulo * Math.PI / 180;
      const vx = v.velocidad * Math.cos(a), vy = v.velocidad * Math.sin(a), h0 = v.altura;
      const tVuelo = (vy + Math.sqrt(vy * vy + 2 * G * h0)) / G;
      return { vx, vy, h0, a, tVuelo, alcance: vx * tVuelo, hMax: h0 + vy * vy / (2 * G), tt: 0, x: 0, y: h0, rastro: [[0, h0]], vista: vista(ctx.objetivo.x) };
    },
    duracion(ctx) { return ctx.estado.tVuelo; },
    paso(ctx) {
      const e = ctx.estado;
      e.tt = Math.min(ctx.t, e.tVuelo);
      e.x = e.vx * e.tt;
      e.y = Math.max(0, e.h0 + e.vy * e.tt - 0.5 * G * e.tt * e.tt);
      e.rastro.push([e.x, e.y]);
      return ctx.t >= e.tVuelo;
    },
    telemetria(ctx) {
      const e = ctx.estado, vy = e.vy - G * e.tt;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Distancia', f(e.x, 1) + ' m'], ['Altura', f(e.y, 1) + ' m'], ['Rapidez', f(Math.hypot(e.vx, vy), 1) + ' m/s']];
    },
    evaluar(ctx) {
      const e = ctx.estado;
      return { nombre: 'Punto de caída', logrado: e.alcance, meta: ctx.objetivo.x, unidad: 'm', decimales: 1, real: e.alcance };
    },
    resultado(ctx) {
      const e = ctx.estado, desvio = e.alcance - ctx.objetivo.x;
      return {
        mensaje: `El proyectil voló ${f(e.tVuelo, 2)} s y cayó a ${f(e.alcance, 1)} m, ${desvio >= 0 ? 'pasándose' : 'quedándose corto'} ${f(Math.abs(desvio), 1)} m de la bandera. La velocidad horizontal se mantuvo en ${f(e.vx, 2)} m/s todo el vuelo.`,
        tabla: [['Altura máxima', f(e.hMax, 2) + ' m'], ['Tiempo de vuelo', f(e.tVuelo, 2) + ' s'], ['v₀ horizontal', f(e.vx, 2) + ' m/s'], ['v₀ vertical', f(e.vy, 2) + ' m/s']],
        telemetria: { velocidad_ms: ctx.valores.velocidad, angulo_grados: ctx.valores.angulo, altura_inicial_m: e.h0, masa_kg: ctx.valores.masa,
                      alcance_m: +e.alcance.toFixed(2), altura_max_m: +e.hMax.toFixed(2), tiempo_vuelo_s: +e.tVuelo.toFixed(3) }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, vi = e.vista, esc = vi.esc;
      const px = m => X0 + m * esc, py = m => SUELO - m * esc;
      p.fondo(40);
      g.lineStyle(0).beginFill(0x061a2c).drawRect(0, SUELO, 800, 480 - SUELO).endFill();
      g.lineStyle(0).beginFill(C.verdeOscuro).drawRect(0, SUELO, 800, 4).endFill();
      for (let m = 0; m <= vi.metros; m += vi.marca / 2) {
        const mayor = m % vi.marca === 0;
        g.lineStyle(mayor ? 2 : 1, C.rejilla, mayor ? 0.55 : 0.3).moveTo(px(m), SUELO + 4).lineTo(px(m), SUELO + (mayor ? 14 : 9));
        if (mayor) p.texto(`${m}`, px(m), SUELO + 18, { tam: 11, color: C.tenue, ax: 0.5 });
      }
      p.texto('m', 780, SUELO + 18, { tam: 11, color: C.tenue, ax: 1 });

      const meta = ctx.objetivo.x, bx = px(meta), zona = Math.max(3, meta * MC.TOL.reto[0] * esc);
      g.lineStyle(0).beginFill(C.verde, 0.22).drawRect(bx - zona, SUELO - 5, zona * 2, 5).endFill();
      g.lineStyle(3, 0xd7e6f0).moveTo(bx, SUELO).lineTo(bx, SUELO - 62);
      g.lineStyle(0).beginFill(C.rojo).drawPolygon([bx, SUELO - 62, bx + 30, SUELO - 53, bx, SUELO - 44]).endFill();
      p.texto(`${meta} m`, bx, SUELO - 70, { tam: 12, color: C.rojo, ax: 0.5, ay: 1, negrita: true });

      const yPlat = py(e.h0);
      if (e.h0 > 0) {
        g.lineStyle(0).beginFill(0x2b5274).drawRect(X0 - 26, yPlat, 30, SUELO - yPlat).endFill();
        g.lineStyle(2, 0x6f97b7).drawRect(X0 - 26, yPlat, 30, SUELO - yPlat);
        p.texto(`${f(e.h0, 1)} m`, X0 - 30, (yPlat + SUELO) / 2, { tam: 11, color: C.tenue, ax: 1, ay: 0.5 });
      }

      if (ctx.pasos === 0) {
        const largo = 34 + ctx.valores.velocidad * 1.6;
        p.flecha(X0, yPlat - R, X0 + Math.cos(e.a) * largo, yPlat - R - Math.sin(e.a) * largo, C.amarillo, 3);
        g.lineStyle(2, C.amarillo, 0.6);
        for (let i = 0; i <= 16; i++) {
          const an = e.a * i / 16, x = X0 + Math.cos(an) * 30, y = yPlat - R - Math.sin(an) * 30;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        p.texto(`θ = ${ctx.valores.angulo}°`, X0 + 36, yPlat - R - 6, { tam: 12, color: C.amarillo, ay: 1 });
        p.texto(`v₀ = ${f(ctx.valores.velocidad, 1)} m/s`, X0 + Math.cos(e.a) * largo + 8, yPlat - R - Math.sin(e.a) * largo, { tam: 12, color: C.amarillo, ay: 0.5, negrita: true });
      }

      g.lineStyle(2.5, C.amarillo, 0.9);
      e.rastro.forEach((q, i) => {
        const x = Math.min(px(q[0]), 795), y = Math.max(py(q[1]) - R, 6);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });

      const bx2 = px(e.x), by2 = py(e.y) - R, fuera = bx2 > 792 || by2 < 4;
      if (!fuera) {
        g.lineStyle(0).beginFill(0x01101d, 0.4).drawEllipse(bx2, SUELO - 1, 9, 3).endFill();
        g.lineStyle(2, 0xe1ffed).beginFill(0x22c06d).drawCircle(bx2, by2, R).endFill();
        if (ctx.pasos > 0 && !ctx.terminado) {
          const k = 2.2, vy = e.vy - G * e.tt;
          p.flecha(bx2, by2, bx2 + e.vx * k, by2, C.verde, 2.5);
          p.flecha(bx2, by2, bx2, by2 - vy * k, C.azul, 2.5);
          p.texto('vx', bx2 + e.vx * k + 4, by2, { tam: 11, color: C.verde, ay: 0.5 });
          p.texto('vy', bx2 + 5, by2 - vy * k, { tam: 11, color: C.azul, ay: vy > 0 ? 1 : 0 });
        }
      } else {
        const x = Math.min(bx2, 785), y = Math.max(by2, 20);
        p.flecha(x - 30, y, x, y, C.rojo, 3);
        p.texto('fuera de vista', x - 34, y, { tam: 11, color: C.rojo, ax: 1, ay: 0.5 });
      }

      if (ctx.terminado) {
        const xa = Math.min(px(e.alcance), 790);
        g.lineStyle(2, C.blanco, 0.9).moveTo(xa, SUELO - 14).lineTo(xa, SUELO + 2);
        p.texto(`cayó en ${f(e.alcance, 1)} m`, xa, SUELO - 30, { tam: 13, color: C.blanco, ax: xa > 650 ? 1 : 0.5, ay: 1, negrita: true });
        const xm = px(e.vx * (e.vy / G)), ym = py(e.hMax) - R;
        if (e.vy > 0 && ym > 10 && xm < 780) {
          p.discontinua(xm, ym, xm, SUELO, C.azul, 0.5, 8);
          p.texto(`h máx ${f(e.hMax, 1)} m`, xm + 6, ym - 4, { tam: 11, color: C.azul, ay: 1 });
        }
      }
      p.texto(`t = ${f(e.tt, 2)} s`, 770, 24, { tam: 20, color: C.blanco, ax: 1, negrita: true });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
