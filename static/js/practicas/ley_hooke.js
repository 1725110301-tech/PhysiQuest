(function (root) {
  'use strict';
  const MC = root.MotorCore;
  const G = 9.81, EQ = 418, ANCHOR = 100, Y = 230;

  MC.registrar('ley_hooke', {
    tMax: 18,
    controles: [
      { id: 'constante', etiqueta: 'Constante del resorte', unidad: 'N/m', min: 10, max: 120, paso: 1, valor: 35 },
      { id: 'masa', etiqueta: 'Masa suspendida', unidad: 'kg', min: 0.2, max: 5, paso: 0.1, valor: 1.5 },
      { id: 'amplitud', etiqueta: 'Amplitud inicial', unidad: 'm', min: 0.2, max: 1.8, paso: 0.1, valor: 1 }
    ],
    prediccion: { etiqueta: 'Periodo de oscilación', unidad: 's', min: Number.MIN_VALUE },
    nuevoObjetivo() { return { periodo: [1, 1.5, 2, 2.5, 3][Math.floor(Math.random() * 5)] }; },
    retoTexto(o) { return `Reto: configura el sistema para que complete una oscilación en ${o.periodo.toFixed(1)} s. Predice el periodo antes de ejecutar.`; },
    periodo(ctx) { return 2 * Math.PI * Math.sqrt(ctx.valores.masa / ctx.valores.constante); },
    valorReal(ctx) { return this.periodo(ctx); },
    puntuar(ctx, predicha, max) { return Math.round(max * (0.7 * MC.precision(this.periodo(ctx), ctx.objetivo.periodo) + 0.3 * MC.precision(predicha, this.periodo(ctx)))); },
    resumenReto(ctx) { return `Meta: ${ctx.objetivo.periodo.toFixed(1)} s · Periodo medido: ${this.periodo(ctx).toFixed(2)} s.`; },
    crear() { return { tiempo: 0, trayectoria: [], x: 0, velocidad: 0 }; },
    paso(ctx) {
      const e = ctx.estado, T = this.periodo(ctx), w = 2 * Math.PI / T, A = ctx.valores.amplitud;
      e.tiempo = ctx.t; e.x = A * Math.cos(w * ctx.t); e.velocidad = -A * w * Math.sin(w * ctx.t);
      e.trayectoria.push(e.x);
      return ctx.t >= Math.min(16, T * 3);
    },
    telemetria(ctx) {
      const T = this.periodo(ctx), w = 2 * Math.PI / T, x = ctx.valores.amplitud * Math.cos(w * ctx.t), v = -ctx.valores.amplitud * w * Math.sin(w * ctx.t);
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Desplazamiento', x.toFixed(2) + ' m'], ['Energía total', (0.5 * ctx.valores.constante * ctx.valores.amplitud ** 2).toFixed(1) + ' J']];
    },
    resultado(ctx) {
      const T = this.periodo(ctx), E = 0.5 * ctx.valores.constante * ctx.valores.amplitud ** 2;
      return { mensaje: `La masa oscila con periodo ${T.toFixed(2)} s. La constante k y la masa determinan la rapidez del movimiento; la amplitud cambia la energía, pero no el periodo ideal.`,
        telemetria: { constante_elastica_N_m: ctx.valores.constante, masa_kg: ctx.valores.masa, amplitud_m: ctx.valores.amplitud, periodo_s: +T.toFixed(3), energia_J: +E.toFixed(2) } };
    },
    dibujar(g, ctx) {
      const v = ctx.valores, e = ctx.estado, T = this.periodo(ctx), w = 2 * Math.PI / T, x = v.amplitud * Math.cos(w * ctx.t), pos = EQ + x * 82;
      g.beginFill(0x071b30).drawRect(0, 0, 800, 480).endFill();
      g.lineStyle(1, 0x7ba0bc, 0.09);
      for (let xx = 50; xx <= 760; xx += 40) g.moveTo(xx, 45).lineTo(xx, 440);
      for (let yy = 60; yy <= 440; yy += 40) g.moveTo(35, yy).lineTo(765, yy);
      g.lineStyle(6, 0x496984, 0.8).moveTo(ANCHOR, 82).lineTo(700, 82);
      g.lineStyle(4, 0xffc65d, 0.88).moveTo(EQ, 98).lineTo(EQ, 358);
      g.lineStyle(1, 0xffc65d, 0.25).moveTo(140, 320).lineTo(680, 320);
      let px = ANCHOR, py = 100;
      const endY = 195, turns = 12;
      g.lineStyle(4, 0x67d8a0, 0.95).moveTo(px, py);
      for (let i = 1; i <= turns * 2; i++) {
        const nx = ANCHOR + (pos - ANCHOR) * i / (turns * 2), ny = py + (endY - py) * i / (turns * 2) + (i === turns * 2 ? 0 : (i % 2 ? -14 : 14));
        g.lineTo(nx, ny); px = nx;
      }
      g.lineTo(pos, endY);
      g.lineStyle(0).beginFill(0x154b68).drawRoundedRect(pos - 46, endY, 92, 68, 14).endFill();
      g.lineStyle(3, 0xc4f7dc, 0.95).drawRoundedRect(pos - 46, endY, 92, 68, 14);
      g.beginFill(0x43ce89).drawCircle(pos, endY + 34, 6).endFill();
      g.lineStyle(2, 0x9db5c8, 0.3).moveTo(115, 385).lineTo(685, 385);
      const graphY = 426, graphX = 130, graphW = 540, graphH = 29;
      g.lineStyle(2, 0x49d897, 0.9);
      for (let i = 0; i < 140; i++) {
        const t1 = i / 139 * 4 * T, t2 = (i + 1) / 139 * 4 * T;
        const x1 = graphX + i / 139 * graphW, x2 = graphX + (i + 1) / 139 * graphW;
        const y1 = graphY - Math.cos(2 * Math.PI * t1 / T) * graphH, y2 = graphY - Math.cos(2 * Math.PI * t2 / T) * graphH;
        if (i === 0) g.moveTo(x1, y1);
        g.lineTo(x2, y2);
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
