import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos


class Grupos:
    def GET(self):
        u = seguridad.exigir(ctx.session)
        if u["rol"] == "administrador":
            grupos = model_grupos.listar_todos()
        elif u["rol"] == "docente":
            grupos = model_grupos.listar_docente(u["id_usuario"])
        else:
            grupos = model_grupos.listar_alumno(u["id_usuario"])
        return ctx.render.grupos(u, grupos)
