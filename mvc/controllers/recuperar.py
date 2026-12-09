"""Recuperación de contraseña con Supabase Authentication."""
import logging

import web

import laboratorio
import seguridad
from mvc import contexto as ctx
from mvc.models import model_sesiones, model_usuarios

logger = logging.getLogger(__name__)
_ENVIADO = ("Si el correo pertenece a una cuenta activa, te enviamos un enlace para crear una nueva "
            "contraseña. Revisa también la carpeta de spam.")


def _url_restablecer() -> str:
    base = laboratorio.URL_PUBLICA or web.ctx.homedomain
    return f"{base}/restablecer"


class Recuperar:
    def GET(self):
        return ctx.render.recuperar("", "")

    def POST(self):
        d = web.input(correo="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        clave = f"recuperar|{web.ctx.ip}"
        if seguridad.login_bloqueado(clave):
            return ctx.render.recuperar("Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.", "")
        seguridad.login_fallo(clave)
        if not model_usuarios.correo_valido(d.correo.strip().lower()):
            return ctx.render.recuperar("Escribe un correo válido.", "")
        model_usuarios.enviar_recuperacion(d.correo, _url_restablecer())
        return ctx.render.recuperar("", _ENVIADO)


class Restablecer:
    def GET(self):
        d = web.input(token_hash="")
        token = ""
        if d.token_hash:
            token = model_usuarios.token_de_enlace(d.token_hash) or ""
            if not token:
                return ctx.render.restablecer("", "El enlace venció o ya se usó. Solicita uno nuevo.")
        return ctx.render.restablecer(token, "")

    def POST(self):
        d = web.input(token="", password="", confirmar="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        if len(d.password) < 10 or len(d.password) > 72:
            return ctx.render.restablecer(d.token, "La contraseña debe tener entre 10 y 72 caracteres.")
        if d.password != d.confirmar:
            return ctx.render.restablecer(d.token, "Las contraseñas no coinciden.")
        usuario = model_usuarios.por_token_recuperacion(d.token) if d.token else None
        if not usuario:
            return ctx.render.restablecer("", "El enlace venció o ya se usó. Solicita uno nuevo.")
        if not model_usuarios.cambiar_password(usuario["auth_id"], d.password):
            return ctx.render.restablecer(d.token, "No se pudo guardar la contraseña. Inténtalo más tarde.")
        model_sesiones.eliminar_de_usuario(usuario["id_usuario"])
        logger.info("Contraseña restablecida: %s", usuario["correo"])
        ctx.avisar("Tu contraseña se actualizó. Ya puedes iniciar sesión.")
        raise web.seeother("/login")
