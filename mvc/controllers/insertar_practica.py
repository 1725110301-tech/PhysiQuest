import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_practicas
from mvc.simuladores import SIMULADORES


class InsertarPractica:
    def GET(self):
        seguridad.exigir(ctx.session, "administrador")
        return ctx.render.form_practica({}, {}, SIMULADORES)

    def POST(self):  # RF-16
        seguridad.exigir(ctx.session, "administrador")
        d = web.input(nombre="", simulador="", puntuacion_maxima="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, errores = model_practicas.crear(d.nombre, d.puntuacion_maxima, d.simulador)
        if estado == "ok":
            ctx.avisar("Práctica agregada correctamente")
            raise web.seeother("/practicas")
        if estado == "error":
            errores = {"general": "No se pudo guardar la práctica"}
        return ctx.render.form_practica(dict(d), errores, SIMULADORES)
