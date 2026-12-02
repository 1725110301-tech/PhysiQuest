import logging

import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_sesiones, model_usuarios

logger = logging.getLogger(__name__)


class Login:
    def GET(self):
        if seguridad.usuario_actual(ctx.session):
            raise web.seeother("/dashboard")
        return ctx.render.login("")

    def POST(self):
        d = web.input(correo="", password="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        correo = d.correo.strip().lower()
        clave = f"{web.ctx.ip}|{correo}"
        if seguridad.login_bloqueado(clave):
            return ctx.render.login("Demasiados intentos. Espera unos minutos.")
        res = model_usuarios.autenticar(correo, d.password)
        if not res:
            seguridad.login_fallo(clave)
            return ctx.render.login("Correo o contraseña incorrectos")  # RF-06
        usuario, token = res
        seguridad.login_ok(clave)
        model_sesiones.registrar(token, usuario["id_usuario"])
        seguridad.guardar_cookie_auth(token)
        ctx.session.update({"token": token, "id_usuario": usuario["id_usuario"],
                            "nombre": usuario["nombre"], "rol": usuario["rol"]})
        logger.info("Login: %s (%s)", usuario["correo"], usuario["rol"])
        raise web.seeother("/dashboard")
