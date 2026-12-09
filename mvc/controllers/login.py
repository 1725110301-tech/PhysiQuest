import logging

import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos, model_sesiones, model_usuarios

logger = logging.getLogger(__name__)


class Login:
    def GET(self):
        invitacion = web.input(invitacion="").invitacion
        grupo_id = seguridad.verificar("grupo", invitacion)
        if grupo_id and model_grupos.obtener(grupo_id):
            ctx.session["invitacion_pendiente"] = invitacion
        usuario = seguridad.usuario_actual(ctx.session)
        if usuario:
            if usuario.get("cambio_password_pendiente"):
                raise web.seeother("/perfil/primer-acceso")
            pendiente = ctx.session.get("invitacion_pendiente")
            raise web.seeother(f"/invitacion/{pendiente}" if pendiente else "/dashboard")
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
        if usuario.get("cambio_password_pendiente") and usuario["rol"] in ("alumno", "docente"):
            raise web.seeother("/perfil/primer-acceso")
        invitacion = ctx.session.get("invitacion_pendiente")
        if invitacion and seguridad.verificar("grupo", invitacion):
            raise web.seeother(f"/invitacion/{invitacion}")
        raise web.seeother("/dashboard")
