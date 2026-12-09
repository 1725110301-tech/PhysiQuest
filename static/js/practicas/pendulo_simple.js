(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, PIVOT = { x: 400, y: 83 }, ESCALA = 75;

  MC.registrar('pendulo_simple', {
    tMax: 20,
    controles: [
      { id: 'longitud', etiqueta: 'Longitud de la cuerda', unidad: 'm', min: 0.5, max: 4, paso: 0.1, valor: 1.6 },
      { id: 'angulo', etiqueta: 'Ángulo inicial', unidad: '°', min: 5, max: 60, paso: 1, valor: 25 },
      { id: 'masa', etiqueta: 'Masa de la esfera', unidad: 'kg', min: 0.1, max: 10, paso: 0.1, valor: 1 }
    ],
    prediccion: { etiqueta: 'Periodo de oscilación', unidad: 's', min: Number.MIN_VALUE },
    nuevoObjetivo() { return { periodo: [1.5, 2, 2.5, 3, 3.5, 4][Math.floor(Math.random() * 6)] }; },
    retoTexto(o) { return `Reto: modifica la longitud para lograr un periodo cercano a ${o.periodo.toFixed(1)} s. Observa qué ocurre al cambiar la masa.`; },
    teoria(ctx) {
      const theta = ctx.valores.angulo * Math.PI / 180;
      const factor = 1 + theta ** 2 / 16 + 11 * theta ** 4 / 3072;
      return 2 * Math.PI * Math.sqrt(ctx.valores.longitud / G) * factor;
    },
    valorReal(ctx) { return this.teoria(ctx); },
    puntuar(ctx, predicha, max) { const t = this.teoria(ctx); return Math.round(max * (0.7 * MC.precision(t, ctx.objetivo.periodo) + 0.3 * MC.precision(predicha, t))); },
    resumenReto(ctx) { return `Meta: ${ctx.objetivo.periodo.toFixed(1)} s · Periodo calculado: ${this.teoria(ctx).toFixed(2)} s.`; },
    crear(ctx) { return { theta: ctx.valores.angulo * Math.PI / 180, omega: 0, historial: [], cruces: 0 }; },
    paso(ctx) {
      const e = ctx.estado, previo = e.theta;
      e.omega += -(G / ctx.valores.longitud) * Math.sin(e.theta) * ctx.dt / 1000;
      e.theta += e.omega * ctx.dt / 1000;
      e.historial.push(e.theta);
      if (previo > 0 && e.theta <= 0) e.cruces++;
      return ctx.t >= Math.min(ctx.max || 20, this.teoria(ctx) * 2.2);
    },
    telemetria(ctx) {
      const e = ctx.estado;
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Ángulo', (e.theta * 180 / Math.PI).toFixed(1) + '°'], ['Velocidad angular', e.omega.toFixed(2) + ' rad/s']];
    },
    resultado(ctx) {
      const T = this.teoria(ctx), vMax = Math.sqrt(2 * G * ctx.valores.longitud * (1 - Math.cos(ctx.valores.angulo * Math.PI / 180)));
      return { mensaje: `Periodo aproximado: ${T.toFixed(2)} s. La longitud aumenta el periodo; para oscilaciones pequeñas, la masa no lo modifica. Velocidad máxima estimada: ${vMax.toFixed(2)} m/s.`,
        telemetria: { longitud_m: ctx.valores.longitud, angulo_inicial_grados: ctx.valores.angulo, masa_kg: ctx.valores.masa, periodo_s: +T.toFixed(3), velocidad_maxima_ms: +vMax.toFixed(2) } };
    },
    dibujar(g, ctx) {
      const v = ctx.valores, e = ctx.estado, largo = v.longitud * ESCALA, x = PIVOT.x + Math.sin(e.theta) * largo, y = PIVOT.y + Math.cos(e.theta) * largo;
      g.beginFill(0x071b30).drawRect(0, 0, 800, 480).endFill();
      g.lineStyle(1, 0x7ba0bc, 0.09);
      for (let xx = 40; xx < 800; xx += 40) g.moveTo(xx, 35).lineTo(xx, 460);
      for (let yy = 40; yy < 480; yy += 40) g.moveTo(25, yy).lineTo(775, yy);
      g.lineStyle(7, 0x385d79, 0.9).moveTo(270, 74).lineTo(530, 74);
      g.lineStyle(0).beginFill(0x8ca8bc).drawCircle(PIVOT.x, PIVOT.y, 10).endFill();
      g.lineStyle(2, 0x43d591, 0.25);
      const rArco = Math.min(250, largo);
      for (let i = 0; i <= 48; i++) {
        const a = -Math.PI / 3 + i * (Math.PI * 2 / 3) / 48;
        const ax = PIVOT.x + Math.sin(a) * rArco, ay = PIVOT.y + Math.cos(a) * rArco;
        if (i === 0) g.moveTo(ax, ay); else g.lineTo(ax, ay);
      }
      const x0 = PIVOT.x + Math.sin(v.angulo * Math.PI / 180) * largo, y0 = PIVOT.y + Math.cos(v.angulo * Math.PI / 180) * largo;
      g.lineStyle(2, 0xffbd52, 0.35).moveTo(PIVOT.x, PIVOT.y).lineTo(x0, y0);
      g.lineStyle(5, 0xc0d3df, 0.95).moveTo(PIVOT.x, PIVOT.y).lineTo(x, y);
      g.lineStyle(0).beginFill(0x0d2338, 0.7).drawEllipse(x + 2, y + 20, 30, 8).endFill();
      g.lineStyle(4, 0x65e3a0, 0.2).beginFill(0x1bb86d).drawCircle(x, y, 31).endFill();
      g.lineStyle(3, 0xd9ffeb, 0.96).beginFill(0x25c77a).drawCircle(x, y, 24).endFill();
      g.lineStyle(2, 0xeffff5, 0.5).drawCircle(x - 7, y - 8, 7);
      const theta = v.angulo * Math.PI / 180;
      g.lineStyle(2, 0xffbd52, 0.85);
      for (let i = 0; i < 20; i++) {
        const a1 = 0, a2 = theta * i / 20, r = 62;
        g.moveTo(PIVOT.x + Math.sin(a1) * r, PIVOT.y + Math.cos(a1) * r).lineTo(PIVOT.x + Math.sin(a2) * r, PIVOT.y + Math.cos(a2) * r);
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
