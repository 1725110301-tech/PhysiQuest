import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones


class ActivarAsignacion:
    def POST(self, valor):  # RF-05
        u = seguridad.exigir(ctx.session, "docente")
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)
        id_asig = seguridad.verificar("asignacion", valor)
        a = model_asignaciones.obtener(id_asig) if id_asig else None
        if not a or a["grupos"]["id_docente"] != u["id_usuario"]:
            raise ctx.no_encontrado()
        estado = model_asignaciones.activar(id_asig)
        msgs = {"ok": ("Práctica activada", "ok"), "ya": ("La práctica ya está activa", "info"),
                "vencida": ("La fecha límite ya pasó", "error"), "error": ("No se pudo activar", "error")}
        ctx.avisar(*msgs.get(estado, msgs["error"]))
        raise web.seeother("/grupos/ver/" + seguridad.firmar("grupo", a["id_grupo"]))

    def GET(self, valor):
        raise web.seeother("/asignaciones")
