/*
 * motor_core.js - Motor dual del laboratorio.
 *   Matter.js  = cerebro fisico (RF-08): posiciones y velocidades con paso fijo de 60 Hz.
 *   PixiJS     = artista visual (RF-09): dibuja cuerpos, ejes, vectores y trayectoria.
 * Cada practica (static/js/practicas/*.js) se registra con MotorCore.registrar(clave, definicion).
 */
(function (root) {
  'use strict';

  const DT = 1000 / 60;                       // ms por paso de fisica
  const MUNDO = { ancho: 800, alto: 480 };    // coordenadas logicas del lienzo
  const practicas = {};

  const limitar = (x, a, b) => Math.min(b, Math.max(a, x));
  const puntaje = (error, tolerancia) => limitar(1 - error / tolerancia, 0, 1);
  const precision = (valor, esperado) => Number.isFinite(valor) && Number.isFinite(esperado)
    ? limitar(1 - Math.abs(valor - esperado) / Math.max(Math.abs(esperado), 0.25), 0, 1) : 0;

  function registrar(clave, definicion) { practicas[clave] = definicion; }

  /* ---------- Nucleo fisico (sin DOM, por eso se puede probar en Node) ---------- */
  function crearContexto(def, valores, objetivo, max) {
    const M = root.Matter;
    const engine = M.Engine.create({ enableSleeping: false });
    const ctx = { M, engine, world: engine.world, valores, objetivo, max, dt: DT, mundo: MUNDO,
                  pasos: 0, t: 0, terminado: false, estado: null };
    ctx.estado = def.crear(ctx);
    return ctx;
  }

  function paso(def, ctx) {
    if (ctx.terminado) return true;
    if (def.antes) def.antes(ctx);
    ctx.M.Engine.update(ctx.engine, DT);
    ctx.pasos += 1;
    ctx.t = ctx.pasos * DT / 1000;
    ctx.terminado = !!def.paso(ctx) || ctx.t >= def.tMax;
    return ctx.terminado;
  }

  function simularCompleto(def, valores, objetivo, max) {
    const ctx = crearContexto(def, valores, objetivo, max);
    while (!paso(def, ctx)) { /* corre hasta terminar */ }
    return def.resultado(ctx);
  }

  /* ---------- Interfaz (navegador) ---------- */
  function iniciar(el) {
    const def = practicas[el.dataset.clave];
    if (!def || !root.PIXI) {
      const reto = el.querySelector('#reto');
      if (reto) reto.textContent = !def ? 'Este simulador no está disponible en el sistema.' : 'No se pudo cargar el motor gráfico. Recarga la página.';
      el.querySelectorAll('button').forEach(b => { b.disabled = true; });
      return;
    }
    const max = parseInt(el.dataset.max, 10) || 100;
    const demo = el.dataset.demo === '1';
    let objetivo = def.nuevoObjetivo ? def.nuevoObjetivo() : {};
    const valores = {};
    def.controles.forEach(c => { valores[c.id] = c.valor; });

    const $ = id => el.querySelector('#' + id);
    const cont = $('lienzo'), panelControles = $('controles'), panelTele = $('telemetria'),
          panelRes = $('resultado'), btnEjecutar = $('btn-ejecutar'), btnReiniciar = $('btn-reiniciar'),
          btnNuevoReto = $('btn-nuevo-reto'), reto = $('reto');
    const mostrarReto = () => { reto.textContent = def.retoTexto ? def.retoTexto(objetivo, valores) : 'Explora el simulador y compara tu predicción con el resultado.'; };
    mostrarReto();

    const app = new PIXI.Application({ width: MUNDO.ancho, height: MUNDO.alto, backgroundColor: 0x0f2744,
      antialias: true, resolution: window.devicePixelRatio || 1, autoDensity: true });
    cont.appendChild(app.view);
    const g = new PIXI.Graphics();
    app.stage.addChild(g);

    function ajustar() {
      const w = Math.max(240, cont.clientWidth);
      const h = Math.round(w * MUNDO.alto / MUNDO.ancho);
      app.renderer.resize(w, h);
      app.stage.scale.set(w / MUNDO.ancho);
    }
    ajustar();
    if (window.ResizeObserver) new ResizeObserver(ajustar).observe(cont); else window.addEventListener('resize', ajustar);

    let ctx = crearContexto(def, valores, objetivo, max);
    let estado = 'listo', acumulado = 0;

    /* Controles: slider + campo numerico sincronizados (RF-07) */
    const invalidos = new Set();
    btnEjecutar.disabled = true;
    const prediccion = document.createElement('div');
    prediccion.className = 'control';
    prediccion.innerHTML = `<label for="prediccion">Tu predicción: ${def.prediccion.etiqueta} (${def.prediccion.unidad})</label>
      <input type="number" id="prediccion" min="${def.prediccion.min}" step="any" inputmode="decimal" placeholder="Escribe tu predicción" required>
      <small class="error-campo" id="error-prediccion" hidden>Escribe una predicción válida</small>`;
    panelControles.appendChild(prediccion);
    const campoPrediccion = prediccion.querySelector('#prediccion');
    const errorPrediccion = prediccion.querySelector('#error-prediccion');
    campoPrediccion.addEventListener('input', () => {
      const p = Number(campoPrediccion.value);
      const valido = campoPrediccion.value !== '' && Number.isFinite(p) && p >= def.prediccion.min;
      errorPrediccion.hidden = valido;
      campoPrediccion.classList.toggle('invalido', !valido);
      if (valido) invalidos.delete('prediccion'); else invalidos.add('prediccion');
      btnEjecutar.disabled = invalidos.size > 0 || estado === 'corriendo';
    });
    def.controles.forEach(c => {
      const fila = document.createElement('div'); fila.className = 'control';
      fila.innerHTML = `<label for="c-${c.id}">${c.etiqueta}${c.unidad ? ' <span class="unidad">(' + c.unidad + ')</span>' : ''}</label>
        <div class="control-campos"><input type="range" id="r-${c.id}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${c.valor}" aria-label="${c.etiqueta}">
        <input type="number" id="c-${c.id}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${c.valor}" inputmode="decimal"></div>
        <small class="error-campo" id="e-${c.id}" hidden>Valor fuera de rango</small>`;
      panelControles.appendChild(fila);
      const rango = fila.querySelector('#r-' + c.id), num = fila.querySelector('#c-' + c.id), err = fila.querySelector('#e-' + c.id);
      function aplicar(texto, desdeRango) {
        const v = Number(texto);
        const ok = texto !== '' && Number.isFinite(v) && v >= c.min && v <= c.max;
        err.hidden = ok; num.classList.toggle('invalido', !ok);
        if (!ok) { invalidos.add(c.id); } else {
          invalidos.delete(c.id); valores[c.id] = v;
          if (desdeRango) num.value = v; else rango.value = v;
          mostrarReto();
          if (estado === 'listo') { ctx = crearContexto(def, valores, objetivo, max); }
        }
        btnEjecutar.disabled = invalidos.size > 0 || estado === 'corriendo';
      }
      rango.addEventListener('input', () => aplicar(rango.value, true));
      num.addEventListener('input', () => aplicar(num.value, false));
    });
    const bloquear = b => panelControles.querySelectorAll('input').forEach(i => { i.disabled = b; });

    function telemetria() {
      panelTele.innerHTML = def.telemetria(ctx).map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
    }

    function terminar() {
      estado = 'terminado';
      const r = def.resultado(ctx);
      const predicha = Number(campoPrediccion.value), real = def.valorReal(ctx);
      r.xp = def.puntuar ? def.puntuar(ctx, predicha, max) : Math.round(max * precision(predicha, real));
      const resumenReto = def.resumenReto ? def.resumenReto(ctx) : '';
      panelRes.className = 'resultado visible';
      panelRes.innerHTML = `<p>${r.mensaje}</p>${resumenReto ? `<p class="reto-resumen">${resumenReto}</p>` : ''}<p>Tu predicción: ${predicha.toFixed(2)} ${def.prediccion.unidad} · Resultado medido: ${Number.isFinite(real) ? real.toFixed(2) : 'sin medición'} ${def.prediccion.unidad}</p><p class="xp">+${r.xp} XP <small>de ${max}</small></p><p class="xp-rule">Los puntos combinan qué tan cerca quedaste del reto y la precisión de tu predicción.</p><p class="srv" id="srv"></p>`;
      btnEjecutar.disabled = true;
      if (demo) { $('srv').textContent = 'Vista previa: este intento no se guarda.'; return; }
      $('srv').textContent = 'Guardando intento…';
      fetch('/api/intentos', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': el.dataset.csrf },
        body: JSON.stringify({ asignacion: el.dataset.asignacion, practica: el.dataset.clave, xp_obtenida: r.xp, telemetria: r.telemetria })
      }).then(res => res.json().catch(() => ({ ok: false, mensaje: 'Respuesta no válida' })))
        .then(j => { $('srv').textContent = j.ok ? '✔ ' + j.mensaje : '✖ ' + j.mensaje; $('srv').className = 'srv ' + (j.ok ? 'ok' : 'error'); })
        .catch(() => { $('srv').textContent = '✖ Sin conexión: el intento no se guardó'; $('srv').className = 'srv error'; });
    }

    btnEjecutar.addEventListener('click', () => {
      if (estado !== 'listo' || invalidos.size || campoPrediccion.value === '') return;
      ctx = crearContexto(def, valores, objetivo, max);
      estado = 'corriendo'; acumulado = 0; bloquear(true); btnEjecutar.disabled = true; panelRes.className = 'resultado';
    });
    btnReiniciar.addEventListener('click', () => {
      estado = 'listo'; bloquear(false); panelRes.className = 'resultado'; panelRes.innerHTML = '';
      btnEjecutar.disabled = invalidos.size > 0;
      ctx = crearContexto(def, valores, objetivo, max);
    });
    btnNuevoReto.addEventListener('click', () => {
      if (estado === 'corriendo') return;
      objetivo = def.nuevoObjetivo ? def.nuevoObjetivo() : {};
      mostrarReto(); campoPrediccion.value = '';
      invalidos.add('prediccion'); errorPrediccion.hidden = true; campoPrediccion.classList.remove('invalido');
      estado = 'listo'; bloquear(false); panelRes.className = 'resultado'; panelRes.innerHTML = '';
      btnEjecutar.disabled = true; ctx = crearContexto(def, valores, objetivo, max);
    });

    app.ticker.add(() => {
      if (estado === 'corriendo') {
        acumulado += Math.min(app.ticker.deltaMS, 100);
        let n = 0;
        while (acumulado >= DT && n < 6 && !ctx.terminado) { paso(def, ctx); acumulado -= DT; n++; }
        if (ctx.terminado) terminar();
      }
      g.clear();
      def.dibujar(g, ctx);
      telemetria();
    });
  }

  root.MotorCore = { DT, MUNDO, registrar, practicas, crearContexto, paso, simularCompleto, iniciar, limitar, puntaje, precision };
})(typeof window !== 'undefined' ? window : globalThis);
