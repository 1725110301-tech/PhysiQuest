import web

import seguridad
from mvc import contexto as ctx
from mvc.controllers._comun import grupo_propio
from mvc.models import model_grupos


class BorrarGrupo:
    def GET(self, valor):
        u = seguridad.exigir(ctx.session, "docente", "administrador")
        return ctx.render.confirmar_borrar_grupo(grupo_propio(u, valor, True))

    def POST(self, valor):  # RF-15
        u = seguridad.exigir(ctx.session, "docente", "administrador")
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)
        g = grupo_propio(u, valor, True)
        if model_grupos.borrar(g["id_grupo"]):
            ctx.avisar(f"Grupo {g['nombre']} eliminado")
        else:
            ctx.avisar("No se pudo eliminar el grupo", "error")
        raise web.seeother("/grupos")
