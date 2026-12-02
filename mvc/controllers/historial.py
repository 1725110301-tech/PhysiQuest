import seguridad
from mvc import contexto as ctx
from mvc.models import model_intentos


class Historial:
    def GET(self):  # RF-17
        u = seguridad.exigir(ctx.session, "alumno")
        return ctx.render.historial(u, model_intentos.historial(u["id_usuario"]))
