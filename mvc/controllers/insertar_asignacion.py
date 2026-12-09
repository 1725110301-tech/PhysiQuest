import web

import seguridad
from mvc import contexto as ctx
from mvc.controllers._comun import grupo_propio
from mvc.models import model_asignaciones, model_practicas


class InsertarAsignacion:
    def GET(self, valor):
        u = seguridad.exigir(ctx.session, "docente")
        g = grupo_propio(u, valor)
        return ctx.render.form_asignacion(g, model_practicas.listar(), "")

    def POST(self, valor):  # RF-05 (la asignacion nace inactiva)
        u = seguridad.exigir(ctx.session, "docente")
        d = web.input(id_practica="", fecha_limite="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        g = grupo_propio(u, valor)
        id_practica = seguridad.verificar("practica", d.id_practica)
        practica = model_practicas.obtener(id_practica) if id_practica is not None else None
        estado = model_asignaciones.crear(g["id_grupo"], id_practica, d.fecha_limite) if practica else "invalido"
        if estado == "ok":
            ctx.avisar("Práctica asignada. Actívala cuando quieras que el grupo pueda realizarla")
            raise web.seeother("/grupos/ver/" + seguridad.firmar("grupo", g["id_grupo"]))
        msgs = {"existe": "Esa práctica ya está asignada al grupo", "pasada": "La fecha límite debe ser futura",
                "lejana": "La fecha límite no puede ser mayor a 4 meses",
                "invalido": "Revisa la práctica y la fecha límite",
                "error": "No se pudo guardar. Revisa la zona horaria del servidor e inténtalo de nuevo"}
        return ctx.render.form_asignacion(g, model_practicas.listar(), msgs[estado])
        