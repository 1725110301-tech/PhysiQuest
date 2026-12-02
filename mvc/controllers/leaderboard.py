import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones, model_intentos, model_miembros


class Leaderboard:
    def GET(self, valor):  # RF-12
        u = seguridad.exigir(ctx.session)
        id_asig = seguridad.verificar("asignacion", valor)
        a = model_asignaciones.obtener(id_asig) if id_asig else None
        if not a:
            raise ctx.no_encontrado()
        permitido = (
            (u["rol"] == "alumno" and model_miembros.es_miembro(a["id_grupo"], u["id_usuario"]))
            or (u["rol"] == "docente" and a["grupos"]["id_docente"] == u["id_usuario"])
            or u["rol"] == "administrador")
        if not permitido:
            raise ctx.no_encontrado()
        return ctx.render.leaderboard(u, a, model_intentos.leaderboard(id_asig))
