(function (root) {
  'use strict';
  const MC = root.MotorCore;
  const X0 = 74, X1 = 742, Y = 336;

  MC.registrar('movimiento_rectilineo', {
    tMax: 20,
    controles: [
      { id: 'velocidad', etiqueta: 'Velocidad constante', unidad: 'm/s', min: 3, max: 20, paso: 0.5, valor: 8 },
      { id: 'distancia', etiqueta: 'Distancia a la meta', unidad: 'm', min: 10, max: 60, paso: 1, valor: 40 }
    ],
    prediccion: { etiqueta: 'Tiempo de recorrido', unidad: 's', min: Number.MIN_VALUE },
    nuevoObjetivo() { return { tiempo: [3, 4, 5, 6, 8][Math.floor(Math.random() * 5)] }; },
    retoTexto(o) { return `Reto: ajusta velocidad y distancia para cruzar la meta en ${o.tiempo} s. ¿Cuánto tardará el carrito?`; },
    valorReal(ctx) { return ctx.valores.distancia / ctx.valores.velocidad; },
    puntuar(ctx, predicha, max) {
      const aciertoReto = MC.precision(ctx.estado.tiempo, ctx.objetivo.tiempo);
      return Math.round(max * (0.7 * aciertoReto + 0.3 * MC.precision(predicha, ctx.estado.tiempo)));
    },
    resumenReto(ctx) { return `Meta: ${ctx.objetivo.tiempo} s · Resultado: ${ctx.estado.tiempo.toFixed(2)} s.`; },
    crear() { return { posicion: 0, tiempo: 0, recorrido: [] }; },
    paso(ctx) {
      const e = ctx.estado, v = ctx.valores;
      e.posicion = Math.min(v.distancia, v.velocidad * ctx.t);
      e.tiempo = Math.min(ctx.t, v.distancia / v.velocidad);
      e.recorrido.push(e.posicion);
      return e.posicion >= v.distancia;
    },
    telemetria(ctx) {
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Distancia', ctx.estado.posicion.toFixed(1) + ' m'], ['Velocidad', ctx.valores.velocidad.toFixed(1) + ' m/s']];
    },
    resultado(ctx) {
      const t = this.valorReal(ctx);
      return { mensaje: `El carrito recorrió ${ctx.valores.distancia} m a velocidad constante. En MRU, x = v · t: no hay aceleración y la gráfica posición-tiempo es una recta.`,
        telemetria: { velocidad_ms: ctx.valores.velocidad, distancia_m: ctx.valores.distancia, tiempo_s: +t.toFixed(3), aceleracion_ms2: 0 } };
    },
    dibujar(g, ctx) {
      const e = ctx.estado, v = ctx.valores, px = X0 + (e.posicion / v.distancia) * (X1 - X0), mark = X1;
      g.beginFill(0x071b30).drawRect(0, 0, 800, 480).endFill();
      g.lineStyle(1, 0x7ba0bc, 0.08);
      for (let y = 70; y < 430; y += 40) g.moveTo(35, y).lineTo(765, y);
      for (let x = 60; x < 780; x += 40) g.moveTo(x, 70).lineTo(x, 425);
      g.lineStyle(3, 0x7795ac, 0.7).moveTo(48, Y + 17).lineTo(762, Y + 17);
      for (let i = 0; i <= 10; i++) {
        const x = X0 + (X1 - X0) * i / 10;
        g.lineStyle(2, 0xb7cadd, 0.5).moveTo(x, Y + 12).lineTo(x, Y + 23);
      }
      g.lineStyle(3, 0xffbd52, 0.95).moveTo(mark, 150).lineTo(mark, Y + 10);
      g.lineStyle(0).beginFill(0xffbd52).drawPolygon([mark - 11, 150, mark + 11, 150, mark, 164]).endFill();
      g.lineStyle(0).beginFill(0x0b253e).drawRoundedRect(px - 36, Y - 36, 70, 34, 8).endFill();
      g.lineStyle(3, 0x72dba2, 0.95).drawRoundedRect(px - 36, Y - 36, 70, 34, 8);
      g.lineStyle(0).beginFill(0x49c985).drawCircle(px - 21, Y + 2, 9).drawCircle(px + 18, Y + 2, 9).endFill();
      g.lineStyle(0).beginFill(0xf0fff5).drawCircle(px - 21, Y + 2, 4).drawCircle(px + 18, Y + 2, 4).endFill();
      g.lineStyle(3, 0x4ce29a, 0.8).moveTo(X0, Y + 34).lineTo(px, Y + 34);
      g.lineStyle(2, 0x4ce29a, 0.24).drawCircle(px, Y - 17, 50);
      const speedWidth = Math.min(250, 20 + v.velocidad * 10);
      g.beginFill(0x0d2e4c).drawRoundedRect(270, 78, 260, 76, 14).endFill();
      g.lineStyle(1, 0x6f91a9, 0.32).drawRoundedRect(270, 78, 260, 76, 14);
      g.beginFill(0x36d68a, 0.9).drawRoundedRect(290, 122, speedWidth, 8, 4).endFill();
      g.lineStyle(0).beginFill(0x4ce29a).drawCircle(310, 100, 5).endFill();
      for (let i = 0; i < 5; i++) {
        const level = i < Math.round(v.velocidad / 4) ? 0x4bd792 : 0x31536d;
        g.lineStyle(0).beginFill(level, 0.9).drawRoundedRect(302 + i * 40, 92, 25, 12, 5).endFill();
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
