import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_miembros


class UnirseGrupo:
    def POST(self):
        u = seguridad.exigir(ctx.session, "alumno")
        d = web.input(codigo="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, grupo = model_miembros.unirse(u["id_usuario"], d.codigo)
        if estado == "ok":
            ctx.avisar(f"Te uniste al grupo {grupo['nombre']}")
        elif estado == "ya":
            ctx.avisar("Ya perteneces a ese grupo", "info")
        elif estado == "invalido":
            ctx.avisar("Código inválido", "error")
        elif estado == "otro_grupo":
            ctx.avisar("Ya estás inscrito en otro grupo. Solo puedes pertenecer a uno.", "error")
        else:
            ctx.avisar("No se pudo completar la inscripción", "error")
        raise web.seeother("/grupos")

    def GET(self):
        raise web.seeother("/grupos")
