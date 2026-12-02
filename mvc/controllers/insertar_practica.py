import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_practicas


class InsertarPractica:
    def GET(self):
        seguridad.exigir(ctx.session, "administrador")
        return ctx.render.form_practica({}, {})

    def POST(self):  # RF-16
        seguridad.exigir(ctx.session, "administrador")
        d = web.input(nombre="", puntuacion_maxima="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, errores = model_practicas.crear(d.nombre, d.puntuacion_maxima)
        if estado == "ok":
            ctx.avisar("Práctica agregada correctamente")
            raise web.seeother("/practicas")
        if estado == "error":
            errores = {"general": "No se pudo guardar la práctica"}
        return ctx.render.form_practica(dict(d), errores)
