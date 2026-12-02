import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones


class Asignaciones:
    def GET(self):
        u = seguridad.exigir(ctx.session, "docente", "alumno")
        if u["rol"] == "docente":
            return ctx.render.asignaciones_docente(u, model_asignaciones.de_docente(u["id_usuario"]))
        activas = [a for a in model_asignaciones.de_alumno(u["id_usuario"]) if a["activa"]]
        return ctx.render.asignaciones_alumno(u, activas)
