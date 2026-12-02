import seguridad
from mvc import contexto as ctx
from mvc.models import model_practicas


class Practicas:
    def GET(self):
        u = seguridad.exigir(ctx.session)
        return ctx.render.practicas(u, model_practicas.listar())
