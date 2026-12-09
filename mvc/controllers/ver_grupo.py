import seguridad
import laboratorio
import web
from mvc import contexto as ctx
from mvc.controllers._comun import grupo_propio
from mvc.models import model_asignaciones, model_intentos, model_miembros, model_practicas


class VerGrupo:
    def GET(self, valor):
        u = seguridad.exigir(ctx.session, "docente", "administrador")
        g = grupo_propio(u, valor, permitir_admin=True)
        asigs = model_asignaciones.de_grupo(g["id_grupo"])
        avance = model_intentos.avance_grupo(g["id_grupo"])  # RF-14
        token = seguridad.firmar("grupo", g["id_grupo"])
        base = laboratorio.URL_PUBLICA or web.ctx.homedomain
        invitacion = f"{base.rstrip('/')}/invitacion/{token}"
        return ctx.render.ver_grupo(u, g, asigs, avance, model_practicas.listar(), invitacion)
