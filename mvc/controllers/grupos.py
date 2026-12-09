import seguridad
from mvc import contexto as ctx
from mvc.controllers._comun import resumir_grupos_docente
from mvc.models import model_asignaciones, model_grupos


class Grupos:
    def GET(self):
        u = seguridad.exigir(ctx.session)
        if u["rol"] == "administrador":
            grupos = model_grupos.listar_todos()
        elif u["rol"] == "docente":
            grupos = resumir_grupos_docente(model_grupos.listar_docente(u["id_usuario"]),
                                            model_asignaciones.de_docente(u["id_usuario"]))
        else:
            grupos = model_grupos.listar_alumno(u["id_usuario"])
            if len(grupos) > 1:
                grupos = grupos[:1]
        return ctx.render.grupos(u, grupos)
