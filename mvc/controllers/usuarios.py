"""Listado y activación lógica de cuentas (solo administración)."""
import logging

import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_usuarios

logger = logging.getLogger(__name__)


class Usuarios:
    def GET(self):
        usuario = seguridad.exigir(ctx.session, "administrador")
        return ctx.render.usuarios(model_usuarios.listar(), usuario["id_usuario"], "")

    def POST(self):
        usuario = seguridad.exigir(ctx.session, "administrador")
        datos = web.input(usuario="", csrf="")
        seguridad.exigir_csrf(ctx.session, datos.csrf)
        id_usuario = seguridad.verificar("usuario", datos.usuario)
        if id_usuario is None or id_usuario == usuario["id_usuario"]:
            return ctx.render.usuarios(model_usuarios.listar(), usuario["id_usuario"], "Registro no encontrado")
        actual = next((u for u in model_usuarios.listar() if u["id_usuario"] == id_usuario), None)
        if not actual or not model_usuarios.cambiar_estado(id_usuario, not actual["activo"]):
            logger.warning("E-USUARIO-01 No se pudo cambiar el estado del usuario %s", id_usuario)
            return ctx.render.usuarios(model_usuarios.listar(), usuario["id_usuario"], "No se pudo actualizar el usuario")
        logger.info("Estado de usuario actualizado por administración")
        raise web.seeother("/usuarios")
