import seguridad
from mvc import contexto as ctx


class Index:
    def GET(self):
        return ctx.render.index(seguridad.usuario_actual(ctx.session))
