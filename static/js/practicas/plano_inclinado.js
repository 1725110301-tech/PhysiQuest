(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, C = MC.COLOR, f = MC.fmt;
  const X0 = 80, SUELO = 410, BW = 46, BH = 28, T_ATASCO = 1.5;

  MC.registrar('plano_inclinado', {
    nombre: 'Plano inclinado con fricción',
    tMax: 60,
    controles: [
      { id: 'angulo', etiqueta: 'Inclinación del plano', unidad: '°', min: 5, max: 60, paso: 1, valor: 30 },
      { id: 'friccion', etiqueta: 'Coeficiente de fricción μ', unidad: '', min: 0, max: 0.8, paso: 0.01, valor: 0.2 },
      { id: 'longitud', etiqueta: 'Longitud del plano', unidad: 'm', min: 2, max: 20, paso: 0.5, valor: 8 },
      { id: 'masa', etiqueta: 'Masa del bloque', unidad: 'kg', min: 0.5, max: 50, paso: 0.5, valor: 2 }
    ],
    prediccion: { etiqueta: 'aceleración del bloque', unidad: 'm/s²', min: 0, decimales: 2, pista: 'a = g (sen θ − μ cos θ). Si sale negativa, el bloque no se mueve: escribe 0.' },
    nuevoObjetivo(prev) { return { t: MC.elegir([2, 2.5, 3, 4, 5], prev && prev.t) }; },
    retoTexto(o, v) { return `Haz que el bloque recorra todo el plano (${f(v.longitud, 1)} m) en <b>${f(o.t, 1)} s</b>. Ajusta la inclinación, la fricción y la longitud.`; },
    metaTexto(o) { return `${f(o.t, 1)} s de recorrido`; },

    crear(ctx) {
      const v = ctx.valores, th = v.angulo * Math.PI / 180, L = v.longitud;
      const a = G * (Math.sin(th) - v.friccion * Math.cos(th));
      const mueve = a > 1e-6;
      const esc = Math.min(60, 600 / (L * Math.cos(th)), 320 / (L * Math.sin(th)));
      const arriba = { x: X0, y: SUELO - L * Math.sin(th) * esc }, abajo = { x: X0 + L * Math.cos(th) * esc, y: SUELO };
      return { th, L, a: mueve ? a : 0, mueve, esc, arriba, abajo, tLlegada: mueve ? Math.sqrt(2 * L / a) : null, tt: 0, s: 0, vel: 0 };
    },
    duracion(ctx) { return ctx.estado.mueve ? ctx.estado.tLlegada : T_ATASCO; },
    paso(ctx) {
      const e = ctx.estado;
      if (!e.mueve) { e.tt = ctx.t; return ctx.t >= T_ATASCO; }
      e.tt = Math.min(ctx.t, e.tLlegada);
      e.s = Math.min(e.L, 0.5 * e.a * e.tt * e.tt);
      e.vel = e.a * e.tt;
      return ctx.t >= e.tLlegada;
    },
    telemetria(ctx) {
      const e = ctx.estado;
      return [['Tiempo', f(e.tt, 2) + ' s'], ['Recorrido', f(e.s, 2) + ' m'], ['Velocidad', f(e.vel, 2) + ' m/s']];
    },
    evaluar(ctx) {
      const e = ctx.estado;
      return { nombre: 'Tiempo de recorrido', logrado: e.mueve ? e.tLlegada : null, meta: ctx.objetivo.t, unidad: 's', decimales: 2, real: e.a };
    },
    resultado(ctx) {
      const e = ctx.estado, v = ctx.valores;
      const tanTh = Math.tan(e.th);
      const mensaje = e.mueve
        ? `El bloque bajó con a = ${f(e.a, 2)} m/s² y recorrió ${f(e.L, 1)} m en ${f(e.tLlegada, 2)} s. La masa no cambia la aceleración.`
        : `El bloque se quedó quieto: tan θ = ${f(tanTh, 2)} no supera μ = ${f(v.friccion, 2)}, así que la fricción equilibra la componente del peso. Aumenta el ángulo o reduce μ.`;
      return {
        mensaje,
        tabla: [['Componente del peso', f(G * Math.sin(e.th), 2) + ' m/s²'], ['Fricción máxima', f(v.friccion * G * Math.cos(e.th), 2) + ' m/s²'],
                ['Velocidad final', e.mueve ? f(e.a * e.tLlegada, 2) + ' m/s' : '0 m/s'], ['Aceleración', f(e.a, 2) + ' m/s²']],
        telemetria: { angulo_grados: v.angulo, friccion: v.friccion, longitud_m: e.L, masa_kg: v.masa, aceleracion_ms2: +e.a.toFixed(3), tiempo_s: e.mueve ? +e.tLlegada.toFixed(3) : null }
      };
    },

    dibujar(p, ctx) {
      const g = p.g, e = ctx.estado, v = ctx.valores, th = e.th, tx = Math.cos(th), ty = Math.sin(th), nx = Math.sin(th), ny = -Math.cos(th);
      p.fondo(40);
      g.lineStyle(0).beginFill(0x061a2c).drawRect(0, SUELO, 800, 480 - SUELO).endFill();
      g.lineStyle(0).beginFill(C.verdeOscuro).drawRect(0, SUELO, 800, 4).endFill();
      g.lineStyle(0).beginFill(0x24496b).drawPolygon([e.arriba.x, e.arriba.y, e.abajo.x, e.abajo.y, e.arriba.x, SUELO]).endFill();
      g.lineStyle(3, 0x9cc1db).moveTo(e.arriba.x, e.arriba.y).lineTo(e.abajo.x, e.abajo.y);
      g.lineStyle(2, 0x6f97b7, 0.8).moveTo(e.arriba.x, e.arriba.y).lineTo(e.arriba.x, SUELO);

      const paso = e.L > 10 ? 2 : 1;
      for (let m = 0; m <= e.L + 1e-9; m += paso) {
        const x = e.arriba.x + tx * m * e.esc, y = e.arriba.y + ty * m * e.esc;
        g.lineStyle(1.5, C.blanco, 0.5).moveTo(x, y).lineTo(x - nx * 8, y - ny * 8);
      }
      const mx = (e.arriba.x + e.abajo.x) / 2, my = (e.arriba.y + e.abajo.y) / 2;
      p.texto(`L = ${f(e.L, 1)} m`, mx - nx * 30, my - ny * 30, { tam: 13, color: C.blanco, ax: 0.5, ay: 0.5, negrita: true });
      g.lineStyle(2, C.amarillo, 0.85);
      for (let i = 0; i <= 14; i++) {
        const an = Math.PI - th * i / 14, x = e.abajo.x + Math.cos(an) * 34, y = SUELO - Math.sin(an) * 34;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      p.texto(`${v.angulo}°`, e.abajo.x - 40, SUELO - 6, { tam: 13, color: C.amarillo, ax: 1, ay: 1, negrita: true });
      p.texto(`μ = ${f(v.friccion, 2)}`, e.arriba.x + 10, SUELO - 26, { tam: 12, color: C.tenue });

      const recorridoPx = 6 + Math.min(e.s * e.esc, Math.max(0, e.L * e.esc - BW - 12));
      const cx = e.arriba.x + tx * (recorridoPx + BW / 2) + nx * (BH / 2 + 1), cy = e.arriba.y + ty * (recorridoPx + BW / 2) + ny * (BH / 2 + 1);
      const esquinas = [[-BW / 2, -BH / 2], [BW / 2, -BH / 2], [BW / 2, BH / 2], [-BW / 2, BH / 2]]
        .map(([a, b]) => [cx + a * tx - b * nx, cy + a * ty - b * ny]);
      g.lineStyle(0).beginFill(0x01101d, 0.35).drawPolygon(esquinas.map(([x, y]) => [x - nx * 3, y - ny * 3]).flat()).endFill();
      g.lineStyle(2.5, 0xfff1b8).beginFill(0xf2b632).drawPolygon(esquinas.flat()).endFill();
      p.texto(`${f(v.masa, 1)} kg`, cx, cy, { tam: 10, color: 0x2a1c00, ax: 0.5, ay: 0.5, negrita: true, fijo: true });

      const K = 6.5, peso = G * K;
      const normal = G * Math.cos(th) * K, fr = (e.mueve ? v.friccion * G * Math.cos(th) : G * Math.sin(th)) * K;
      p.flecha(cx, cy, cx, cy + peso, C.rojo, 3);
      p.texto('mg', cx + 6, cy + peso, { tam: 12, color: C.rojo, ay: 1, negrita: true });
      p.flecha(cx, cy, cx + nx * normal, cy + ny * normal, C.azul, 3);
      p.texto('N', cx + nx * normal - 4, cy + ny * normal - 2, { tam: 12, color: C.azul, ax: 1, ay: 1, negrita: true });
      if (fr > 0.5) {
        const ox = cx - tx * BW / 2, oy = cy - ty * BW / 2;
        p.flecha(ox, oy, ox - tx * fr, oy - ty * fr, C.verde, 3);
        p.texto('f', ox - tx * fr - 6, oy - ty * fr - 6, { tam: 12, color: C.verde, ax: 1, ay: 1, negrita: true });
      }

      if (!e.mueve && ctx.pasos > 0) p.texto('El bloque no se desliza', 400, 40, { tam: 16, color: C.rojo, ax: 0.5, negrita: true });
      if (ctx.terminado && e.mueve) p.texto(`a = ${f(e.a, 2)} m/s²`, 770, 56, { tam: 14, color: C.verde, ax: 1, negrita: true });
      p.texto(`t = ${f(e.tt, 2)} s`, 770, 24, { tam: 20, color: C.blanco, ax: 1, negrita: true });
      p.texto('mg peso · N normal · f fricción', 770, 456, { tam: 10, color: C.tenue, ax: 1, fijo: true });
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
