(function (root) {
  'use strict';
  const MC = root.MotorCore, G = 9.81, PISTA = 350, BASE = 390, RADIO = 16;

  MC.registrar('energia_mecanica', {
    tMax: 8,
    controles: [
      { id: 'altura', etiqueta: 'Altura inicial', unidad: 'm', min: 2, max: 25, paso: 0.5, valor: 8 },
      { id: 'masa', etiqueta: 'Masa del carrito', unidad: 'kg', min: 0.5, max: 20, paso: 0.5, valor: 2 },
      { id: 'angulo', etiqueta: 'Ángulo de la rampa', unidad: '°', min: 15, max: 65, paso: 1, valor: 35 }
    ],
    prediccion: { etiqueta: 'Energía cinética final', unidad: 'J', min: 0 },
    nuevoObjetivo() { return { energia: [100, 200, 400, 800, 1200, 2000, 3200][Math.floor(Math.random() * 7)] }; },
    retoTexto(o) { return `Reto: configura el carrito para que llegue al final con ${o.energia} J de energía cinética. Considera que la pista no tiene fricción.`; },
    valorReal(ctx) { return ctx.valores.masa * G * ctx.valores.altura; },
    puntuar(ctx, predicha, max) { return Math.round(max * (0.7 * MC.precision(this.valorReal(ctx), ctx.objetivo.energia) + 0.3 * MC.precision(predicha, this.valorReal(ctx)))); },
    resumenReto(ctx) { return `Objetivo: ${ctx.objetivo.energia} J · Energía lograda: ${this.valorReal(ctx).toFixed(1)} J.`; },
    crear() { return { distancia: 0, velocidad: 0, energiaCinetica: 0 }; },
    paso(ctx) {
      const e = ctx.estado, v = ctx.valores, theta = v.angulo * Math.PI / 180, largo = v.altura / Math.sin(theta), a = G * Math.sin(theta);
      e.distancia = Math.min(largo, 0.5 * a * ctx.t * ctx.t);
      e.velocidad = Math.sqrt(Math.max(0, 2 * a * e.distancia));
      e.energiaCinetica = 0.5 * v.masa * e.velocidad * e.velocidad;
      return e.distancia >= largo;
    },
    telemetria(ctx) {
      const v = ctx.valores, e = ctx.estado;
      return [['Tiempo', ctx.t.toFixed(2) + ' s'], ['Velocidad', e.velocidad.toFixed(1) + ' m/s'], ['Energía cinética', e.energiaCinetica.toFixed(0) + ' J']];
    },
    resultado(ctx) {
      const v = ctx.valores, E = this.valorReal(ctx), speed = Math.sqrt(2 * G * v.altura);
      return { mensaje: `La energía potencial inicial (mgh) se transformó en energía cinética. Sin fricción, la masa cambia la energía total, pero no la rapidez final: ${speed.toFixed(2)} m/s.`,
        telemetria: { masa_kg: v.masa, altura_m: v.altura, angulo_grados: v.angulo, energia_potencial_J: +E.toFixed(2), energia_cinetica_final_J: +E.toFixed(2), velocidad_final_ms: +speed.toFixed(2) } };
    },
    dibujar(g, ctx) {
      const v = ctx.valores, e = ctx.estado, theta = v.angulo * Math.PI / 180, lengthPx = 160 + (v.altura - 2) / 23 * (PISTA - 160), dx = lengthPx * Math.cos(theta), dy = lengthPx * Math.sin(theta);
      const top = { x: 92, y: BASE - dy }, bottom = { x: top.x + dx, y: BASE }, t = Math.max(0, Math.min(1, e.distancia / (v.altura / Math.sin(theta)))), bx = top.x + dx * t, by = top.y + dy * t;
      g.beginFill(0x071b30).drawRect(0, 0, 800, 480).endFill();
      g.lineStyle(1, 0x7ba0bc, 0.09);
      for (let x = 35; x < 800; x += 40) g.moveTo(x, 40).lineTo(x, 440);
      for (let y = 50; y < 480; y += 40) g.moveTo(25, y).lineTo(780, y);
      g.lineStyle(4, 0x819eb2, 0.62).moveTo(48, BASE + 25).lineTo(770, BASE + 25);
      g.beginFill(0x153953, 0.86).drawPolygon([top.x, top.y, bottom.x, bottom.y, bottom.x, BASE + 22, top.x, BASE + 22]).endFill();
      g.lineStyle(5, 0x5ae29a, 0.92).moveTo(top.x, top.y).lineTo(bottom.x, bottom.y);
      g.lineStyle(2, 0x88b7ce, 0.7).moveTo(top.x, top.y + 15).lineTo(bottom.x, bottom.y + 15);
      g.lineStyle(2, 0xffbd52, 0.75).moveTo(top.x - 32, top.y).lineTo(top.x - 32, BASE);
      for (let i = 0; i <= 5; i++) {
        const yy = top.y + dy * i / 5, xx = top.x - 37;
        g.lineStyle(1, 0xffbd52, 0.65).moveTo(xx, yy).lineTo(xx + 9, yy);
      }
      g.lineStyle(0).beginFill(0x091e31, 0.62).drawEllipse(bx, by + 20, 27, 8).endFill();
      g.lineStyle(4, 0x71e8a3, 0.22).beginFill(0x1bb96d).drawCircle(bx, by - 19, RADIO + 6).endFill();
      g.lineStyle(3, 0xe5fff0, 0.96).beginFill(0x37ce83).drawCircle(bx, by - 19, RADIO).endFill();
      const full = 300;
      g.beginFill(0x0d2e4c).drawRoundedRect(235, 65, 330, 96, 16).endFill();
      g.lineStyle(1, 0x8ca9bc, 0.28).drawRoundedRect(235, 65, 330, 96, 16);
      g.beginFill(0x143d58).drawRoundedRect(260, 126, full, 12, 6).endFill();
      g.beginFill(0x4fd695).drawRoundedRect(260, 126, Math.max(6, full * t), 12, 6).endFill();
      g.beginFill(0xffbd52).drawRoundedRect(260, 146, Math.max(6, full * (1 - t)), 6, 3).endFill();
      const marker = Math.min(780, bx + 80 * Math.cos(theta));
      g.lineStyle(2, 0xffbd52, 0.8).moveTo(bx, by - 55).lineTo(bx, by - 28);
      g.lineStyle(2, 0x4fd695, 0.78).moveTo(bx, by - 40).lineTo(marker, by - 40);
      g.lineStyle(0).beginFill(0xeffff5).drawCircle(marker, by - 40, 4).endFill();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
