(function (root) {
  'use strict';

  const DT = 1000 / 60;
  const MUNDO = { ancho: 800, alto: 480 };
  const PESO_RETO = 0.7;
  const TOL = { reto: [0.02, 0.25], prediccion: [0.03, 0.3] };
  const COLOR = {
    fondo: 0x0b2440, fondoClaro: 0x10304f, rejilla: 0x8fb3cc, texto: 0xdbe9f3, tenue: 0x8fa9bd,
    verde: 0x2fd27f, verdeOscuro: 0x0a9b51, amarillo: 0xffc94d, rojo: 0xff6b57, azul: 0x5cc4ff, blanco: 0xf4fbff
  };
  const practicas = {};

  const limitar = (x, a, b) => Math.min(b, Math.max(a, x));
  const errorRelativo = (valor, esperado) => Math.abs(valor - esperado) / Math.max(Math.abs(esperado), 0.25);
  const acierto = (valor, esperado, tol) => {
    if (!Number.isFinite(valor) || !Number.isFinite(esperado)) return 0;
    const e = errorRelativo(valor, esperado);
    if (e <= tol[0]) return 1;
    return limitar(1 - (e - tol[0]) / (tol[1] - tol[0]), 0, 1);
  };
  const precision = (valor, esperado) => acierto(valor, esperado, TOL.prediccion);
  const puntaje = (error, tolerancia) => limitar(1 - error / tolerancia, 0, 1);

  function calificar(ev, predicha, max) {
    const maxReto = Math.round(max * PESO_RETO), maxPred = max - maxReto;
    const retoXP = ev.logrado === null || ev.logrado === undefined ? 0 : Math.round(maxReto * acierto(ev.logrado, ev.meta, TOL.reto));
    const predXP = Math.round(maxPred * acierto(predicha, ev.real, TOL.prediccion));
    return { xp: retoXP + predXP, retoXP, predXP, maxReto, maxPred };
  }

  function fmt(n, d) {
    return Number.isFinite(n) ? n.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  }

  function registrar(clave, definicion) { practicas[clave] = definicion; }

  function crearContexto(def, valores, objetivo, max) {
    const ctx = { valores: Object.assign({}, valores), objetivo, max, dt: DT, mundo: MUNDO, pasos: 0, t: 0, terminado: false, estado: null };
    ctx.estado = def.crear(ctx);
    return ctx;
  }

  function paso(def, ctx) {
    if (ctx.terminado) return true;
    ctx.pasos += 1;
    ctx.t = ctx.pasos * DT / 1000;
    ctx.terminado = !!def.paso(ctx) || ctx.t >= def.tMax;
    return ctx.terminado;
  }

  function simularCompleto(def, valores, objetivo, max) {
    const ctx = crearContexto(def, valores, objetivo, max);
    while (!paso(def, ctx)) {}
    return ctx;
  }

  function crearPincel(g, capa) {
    const pool = [];
    let usados = 0, escala = 1;
    const texto = (cadena, x, y, op) => {
      op = op || {};
      let t = pool[usados];
      if (!t) {
        t = new root.PIXI.Text('', { fontFamily: 'JetBrains Mono, Consolas, monospace', fontSize: 13, fill: COLOR.texto });
        pool.push(t); capa.addChild(t);
      }
      usados += 1;
      const tam = Math.round((op.tam || 13) * (op.fijo ? 1 : escala));
      if (t.style.fontSize !== tam) t.style.fontSize = tam;
      const color = op.color === undefined ? COLOR.texto : op.color;
      if (t.style.fill !== color) t.style.fill = color;
      const peso = op.negrita ? '700' : '500';
      if (t.style.fontWeight !== peso) t.style.fontWeight = peso;
      if (t.text !== String(cadena)) t.text = String(cadena);
      t.anchor.set(op.ax === undefined ? 0 : op.ax, op.ay === undefined ? 0 : op.ay);
      t.position.set(x, y);
      t.alpha = op.alpha === undefined ? 1 : op.alpha;
      t.visible = true;
      return t;
    };
    const flecha = (x1, y1, x2, y2, color, ancho) => {
      const dx = x2 - x1, dy = y2 - y1, largo = Math.hypot(dx, dy);
      if (largo < 2) return;
      const ang = Math.atan2(dy, dx), punta = Math.min(10, largo * 0.45);
      g.lineStyle(ancho || 3, color, 1).moveTo(x1, y1).lineTo(x2, y2);
      g.lineStyle(0).beginFill(color).drawPolygon([
        x2, y2,
        x2 - punta * Math.cos(ang - 0.45), y2 - punta * Math.sin(ang - 0.45),
        x2 - punta * Math.cos(ang + 0.45), y2 - punta * Math.sin(ang + 0.45)
      ]).endFill();
    };
    const discontinua = (x1, y1, x2, y2, color, alpha, tramo) => {
      const largo = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.floor(largo / (tramo || 10)));
      g.lineStyle(2, color, alpha === undefined ? 0.8 : alpha);
      for (let i = 0; i < n; i += 2) {
        const a = i / n, b = Math.min(1, (i + 1) / n);
        g.moveTo(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a).lineTo(x1 + (x2 - x1) * b, y1 + (y2 - y1) * b);
      }
    };
    const fondo = (paso) => {
      g.lineStyle(0).beginFill(COLOR.fondo).drawRect(0, 0, MUNDO.ancho, MUNDO.alto).endFill();
      g.lineStyle(1, COLOR.rejilla, 0.07);
      for (let x = 0; x <= MUNDO.ancho; x += paso || 40) g.moveTo(x, 0).lineTo(x, MUNDO.alto);
      for (let y = 0; y <= MUNDO.alto; y += paso || 40) g.moveTo(0, y).lineTo(MUNDO.ancho, y);
    };
    const grafica = (op) => {
      const { x, y, w, h, datos, tMax, yMin, yMax, color, titulo, unidadY } = op;
      g.lineStyle(0).beginFill(0x06192d, 0.82).drawRoundedRect(x - 10, y - 26, w + 20, h + 46, 10).endFill();
      g.lineStyle(1, COLOR.rejilla, 0.25).drawRoundedRect(x - 10, y - 26, w + 20, h + 46, 10);
      g.lineStyle(1, COLOR.rejilla, 0.35).moveTo(x, y).lineTo(x, y + h).lineTo(x + w, y + h);
      if (yMin < 0 && yMax > 0) {
        const y0 = y + h * (yMax / (yMax - yMin));
        g.lineStyle(1, COLOR.rejilla, 0.25).moveTo(x, y0).lineTo(x + w, y0);
      }
      texto(titulo, x - 2, y - 20, { tam: 11, color: COLOR.tenue });
      texto(`${fmt(tMax, 1)} s`, x + w, y + h + 4, { tam: 10, color: COLOR.tenue, ax: 1 });
      texto(unidadY || '', x + w, y - 20, { tam: 10, color: COLOR.tenue, ax: 1 });
      if (!datos.length) return;
      g.lineStyle(2.5, color || COLOR.verde, 1);
      datos.forEach((p, i) => {
        const px = x + limitar(p[0] / tMax, 0, 1) * w;
        const py = y + h - limitar((p[1] - yMin) / (yMax - yMin), 0, 1) * h;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
    };
    return {
      g, texto, flecha, discontinua, fondo, grafica, fmt, COLOR,
      inicio(esc) { usados = 0; escala = esc; },
      fin() { for (let i = usados; i < pool.length; i++) pool[i].visible = false; }
    };
  }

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
    let objetivo = def.nuevoObjetivo();
    const valores = {};
    def.controles.forEach(c => { valores[c.id] = c.valor; });

    const $ = id => el.querySelector(id.startsWith('[') ? id : '#' + id);
    const cont = $('lienzo'), panelControles = $('controles'), panelTele = $('telemetria'),
          panelRes = $('resultado'), btnEjecutar = $('btn-ejecutar'), btnReiniciar = $('btn-reiniciar'),
          btnNuevoReto = $('btn-nuevo-reto'), btnPausar = $('btn-pausar'), btnEvidencia = $('btn-evidencia'),
          reto = $('reto'), etiquetaEstado = $('[data-lab-status]'), barraProgreso = $('[data-progress-bar]'),
          tiempoProgreso = $('[data-progress-time]'), etiquetaProgreso = $('[data-progress-label]');

    const mostrarReto = () => {
      reto.innerHTML = `<span class="reto-titulo">Reto</span><p>${def.retoTexto(objetivo, valores)}</p>` +
        `<span class="reto-meta">Meta: <b>${def.metaTexto(objetivo)}</b></span>`;
    };
    mostrarReto();

    function setEstadoVisual(estado) {
      el.dataset.estado = estado;
      if (etiquetaEstado) etiquetaEstado.textContent = ({ listo: 'LISTO PARA EXPERIMENTAR', corriendo: 'EXPERIMENTO EN CURSO', pausado: 'EXPERIMENTO EN PAUSA', terminado: 'MEDICIÓN COMPLETADA' })[estado] || estado.toUpperCase();
      if (btnPausar) {
        btnPausar.hidden = estado !== 'corriendo' && estado !== 'pausado';
        btnPausar.innerHTML = estado === 'pausado' ? '<span aria-hidden="true">▶</span> Continuar' : '<span aria-hidden="true">Ⅱ</span> Pausar';
        btnPausar.setAttribute('aria-label', estado === 'pausado' ? 'Continuar experimento' : 'Pausar experimento');
      }
      if (etiquetaProgreso) etiquetaProgreso.textContent = estado === 'terminado' ? 'EXPERIMENTO COMPLETADO' : estado === 'pausado' ? 'EXPERIMENTO EN PAUSA' : 'PROGRESO DEL EXPERIMENTO';
    }

    const app = new PIXI.Application({ width: MUNDO.ancho, height: MUNDO.alto, backgroundColor: COLOR.fondo,
      antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, preserveDrawingBuffer: true });
    cont.appendChild(app.view);
    const g = new PIXI.Graphics(), capa = new PIXI.Container();
    app.stage.addChild(g); app.stage.addChild(capa);
    const pincel = crearPincel(g, capa);
    let escalaTexto = 1;

    function ajustar() {
      const w = Math.max(240, cont.clientWidth);
      const h = Math.round(w * MUNDO.alto / MUNDO.ancho);
      app.renderer.resize(w, h);
      app.stage.scale.set(w / MUNDO.ancho);
      escalaTexto = limitar(560 / w, 1, 1.45);
    }
    ajustar();
    if (window.ResizeObserver) new ResizeObserver(ajustar).observe(cont); else window.addEventListener('resize', ajustar);

    let ctx = crearContexto(def, valores, objetivo, max);
    let estado = 'listo', acumulado = 0;
    const invalidos = new Set(['prediccion']);
    btnEjecutar.disabled = true;

    def.controles.forEach(c => {
      const fila = document.createElement('div'); fila.className = 'control';
      const decimales = String(c.paso).includes('.') ? String(c.paso).split('.')[1].length : 0;
      const mostrar = v => `${Number(v).toFixed(decimales)}${c.unidad ? ' ' + c.unidad : ''}`;
      fila.innerHTML = `<div class="control-heading"><label for="c-${c.id}">${c.etiqueta}${c.unidad ? ' <span class="unidad">(' + c.unidad + ')</span>' : ''}</label><output class="control-output" for="r-${c.id} c-${c.id}">${mostrar(c.valor)}</output></div>
        <div class="control-campos"><input type="range" id="r-${c.id}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${c.valor}" aria-label="${c.etiqueta}">
        <input type="number" id="c-${c.id}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${c.valor}" inputmode="decimal" aria-label="${c.etiqueta} (valor exacto)"></div>
        ${c.nota ? `<small class="control-nota">${c.nota}</small>` : ''}
        <small class="error-campo" id="e-${c.id}" hidden>Usa un valor entre ${c.min} y ${c.max}${c.unidad ? ' ' + c.unidad : ''}</small>`;
      panelControles.appendChild(fila);
      const rango = fila.querySelector('#r-' + c.id), num = fila.querySelector('#c-' + c.id), err = fila.querySelector('#e-' + c.id), output = fila.querySelector('.control-output');
      function aplicar(texto, desdeRango) {
        const v = Number(texto);
        const ok = texto !== '' && Number.isFinite(v) && v >= c.min && v <= c.max;
        err.hidden = ok; num.classList.toggle('invalido', !ok);
        if (!ok) { invalidos.add(c.id); } else {
          invalidos.delete(c.id); valores[c.id] = v;
          if (desdeRango) num.value = v; else rango.value = v;
          output.textContent = mostrar(v);
          mostrarReto();
          if (estado === 'listo') ctx = crearContexto(def, valores, objetivo, max);
        }
        btnEjecutar.disabled = invalidos.size > 0 || estado !== 'listo';
      }
      rango.addEventListener('input', () => aplicar(rango.value, true));
      num.addEventListener('input', () => aplicar(num.value, false));
    });

    const prediccion = document.createElement('div');
    prediccion.className = 'control control-prediccion';
    prediccion.innerHTML = `<label for="prediccion">Antes de ejecutar, predice: ${def.prediccion.etiqueta} <span class="unidad">(${def.prediccion.unidad})</span></label>
      <input type="number" id="prediccion" min="${def.prediccion.min}" step="any" inputmode="decimal" placeholder="Tu predicción en ${def.prediccion.unidad}" required>
      <small class="control-nota">${def.prediccion.pista}</small>
      <small class="error-campo" id="error-prediccion" hidden>Escribe un número válido (${def.prediccion.min === 0 ? 'cero o mayor' : 'mayor que cero'})</small>`;
    panelControles.appendChild(prediccion);
    const campoPrediccion = prediccion.querySelector('#prediccion');
    const errorPrediccion = prediccion.querySelector('#error-prediccion');
    const prediccionValida = () => {
      const p = Number(campoPrediccion.value);
      return campoPrediccion.value !== '' && Number.isFinite(p) && (def.prediccion.min === 0 ? p >= 0 : p > 0);
    };
    campoPrediccion.addEventListener('input', () => {
      const valido = prediccionValida();
      errorPrediccion.hidden = valido || campoPrediccion.value === '';
      campoPrediccion.classList.toggle('invalido', !valido && campoPrediccion.value !== '');
      if (valido) invalidos.delete('prediccion'); else invalidos.add('prediccion');
      btnEjecutar.disabled = invalidos.size > 0 || estado !== 'listo';
    });
    const bloquear = b => panelControles.querySelectorAll('input').forEach(i => { i.disabled = b; });

    if (btnEvidencia) btnEvidencia.addEventListener('click', () => {
      app.render();
      const canvas = app.view;
      if (!canvas || !canvas.toBlob) return;
      canvas.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url;
        link.download = `physiquest-${el.dataset.clave}-${new Date().toISOString().slice(0, 10)}.png`;
        document.body.appendChild(link); link.click(); link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
    });

    let ultimaTele = '';
    function telemetria() {
      const html = def.telemetria(ctx).map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
      if (html !== ultimaTele) { panelTele.innerHTML = html; ultimaTele = html; }
    }

    function terminar() {
      estado = 'terminado';
      const r = def.resultado(ctx);
      const predicha = Number(campoPrediccion.value);
      const ev = def.evaluar(ctx);
      const nota = calificar(ev, predicha, max);
      const u = def.prediccion.unidad, d = def.prediccion.decimales === undefined ? 2 : def.prediccion.decimales;
      const errPred = Number.isFinite(ev.real) ? errorRelativo(predicha, ev.real) * 100 : null;
      const mediciones = (r.tabla || []).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
      panelRes.className = 'resultado visible';
      panelRes.innerHTML = `<div class="resultado-heading"><span>BITÁCORA DEL EXPERIMENTO</span><b>✓ MEDIDO</b></div>
        <p class="resultado-mensaje">${r.mensaje}</p>
        <div class="resultado-desglose">
          <div class="${nota.retoXP === nota.maxReto ? 'pleno' : ''}"><span>RETO · ${ev.nombre}</span><b>${ev.logrado === null ? 'No se completó' : `${fmt(ev.logrado, ev.decimales)} ${ev.unidad}`}</b><small>Meta ${fmt(ev.meta, ev.decimales)} ${ev.unidad}</small><strong>${nota.retoXP}/${nota.maxReto} XP</strong></div>
          <div class="${nota.predXP === nota.maxPred ? 'pleno' : ''}"><span>PREDICCIÓN</span><b>${fmt(predicha, d)} ${u}</b><small>Medido ${fmt(ev.real, d)} ${u}${errPred === null ? '' : ` · error ${fmt(errPred, 1)} %`}</small><strong>${nota.predXP}/${nota.maxPred} XP</strong></div>
        </div>
        ${mediciones ? `<div class="resultado-mediciones">${mediciones}</div>` : ''}
        <p class="xp">+${nota.xp} XP <small>de ${max}</small></p>
        <p class="xp-rule">Puntos completos si quedas a menos de ${TOL.reto[0] * 100}% de la meta y tu predicción a menos de ${TOL.prediccion[0] * 100}% de la medición. Se guarda tu mejor intento.</p>
        <p class="srv" id="srv"></p>`;
      btnEjecutar.disabled = true;
      setEstadoVisual('terminado');
      if (demo) { $('srv').textContent = 'Vista previa: este intento no se guarda.'; return; }
      $('srv').textContent = 'Guardando intento…';
      fetch('/api/intentos', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': el.dataset.csrf },
        body: JSON.stringify({ asignacion: el.dataset.asignacion, practica: el.dataset.clave, xp_obtenida: nota.xp, telemetria: r.telemetria })
      }).then(res => res.json().catch(() => ({ ok: false, mensaje: 'Respuesta no válida' })))
        .then(j => { $('srv').textContent = j.ok ? '✔ ' + j.mensaje : '✖ ' + j.mensaje; $('srv').className = 'srv ' + (j.ok ? 'ok' : 'error'); })
        .catch(() => { $('srv').textContent = '✖ Sin conexión: el intento no se guardó'; $('srv').className = 'srv error'; });
    }

    function reiniciar(limpiarPrediccion) {
      estado = 'listo'; bloquear(false); panelRes.className = 'resultado'; panelRes.innerHTML = '';
      if (limpiarPrediccion) {
        campoPrediccion.value = ''; invalidos.add('prediccion');
        errorPrediccion.hidden = true; campoPrediccion.classList.remove('invalido');
      }
      btnEjecutar.disabled = invalidos.size > 0;
      ctx = crearContexto(def, valores, objetivo, max);
      setEstadoVisual(estado);
    }

    btnEjecutar.addEventListener('click', () => {
      if (estado !== 'listo' || invalidos.size || !prediccionValida()) return;
      ctx = crearContexto(def, valores, objetivo, max);
      estado = 'corriendo'; acumulado = 0; bloquear(true); btnEjecutar.disabled = true; panelRes.className = 'resultado';
      setEstadoVisual('corriendo');
      if (window.matchMedia && window.matchMedia('(max-width: 960px)').matches) {
        cont.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    if (btnPausar) btnPausar.addEventListener('click', () => {
      if (estado === 'corriendo') { estado = 'pausado'; setEstadoVisual(estado); }
      else if (estado === 'pausado') { estado = 'corriendo'; setEstadoVisual(estado); }
    });
    btnReiniciar.addEventListener('click', () => { if (estado !== 'corriendo') reiniciar(false); });
    btnNuevoReto.addEventListener('click', () => {
      if (estado === 'corriendo') return;
      objetivo = def.nuevoObjetivo(objetivo);
      mostrarReto();
      reiniciar(true);
    });

    app.ticker.add(() => {
      if (estado === 'corriendo') {
        acumulado += Math.min(app.ticker.deltaMS, 100);
        let n = 0;
        while (acumulado >= DT && n < 6 && !ctx.terminado) { paso(def, ctx); acumulado -= DT; n++; }
        if (ctx.terminado) terminar();
      }
      const duracion = def.duracion ? def.duracion(ctx) : def.tMax;
      const avance = ctx.terminado ? 100 : Math.min(100, ctx.t / Math.max(duracion, 0.1) * 100);
      if (barraProgreso) barraProgreso.style.width = `${avance}%`;
      if (tiempoProgreso) tiempoProgreso.textContent = `${ctx.t.toFixed(2)} s`;
      g.clear();
      pincel.inicio(escalaTexto);
      def.dibujar(pincel, ctx);
      pincel.fin();
      telemetria();
    });
    setEstadoVisual(estado);
  }

  function elegir(lista, anterior) {
    const opciones = lista.filter(x => x !== anterior);
    return opciones[Math.floor(Math.random() * opciones.length)];
  }

  root.MotorCore = { DT, MUNDO, COLOR, TOL, registrar, practicas, crearContexto, paso, simularCompleto, iniciar,
                     limitar, puntaje, precision, acierto, calificar, errorRelativo, fmt, elegir };
})(typeof window !== 'undefined' ? window : globalThis);
