import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones, model_grupos


class Dashboard:
    def GET(self):
        u = seguridad.exigir(ctx.session)
        grupos, pendientes = [], 0
        if u["rol"] == "docente":
            grupos = model_grupos.listar_docente(u["id_usuario"])
        elif u["rol"] == "alumno":
            grupos = model_grupos.listar_alumno(u["id_usuario"])
            pendientes = sum(1 for a in model_asignaciones.de_alumno(u["id_usuario"]) if a["activa"])
        elif u["rol"] == "administrador":
            grupos = model_grupos.listar_todos()
        return ctx.render.dashboard(u, grupos, pendientes)
