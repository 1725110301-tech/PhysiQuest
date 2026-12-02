import logging

import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_sesiones

logger = logging.getLogger(__name__)


class CerrarSesion:
    def GET(self):
        raise web.seeother("/dashboard")

    def POST(self):
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)  # RF-20
        token = ctx.session.get("token")
        if token:
            model_sesiones.eliminar(token)
        logger.info("Logout usuario %s", ctx.session.get("id_usuario"))
        ctx.session.kill()
        raise web.seeother("/login")
