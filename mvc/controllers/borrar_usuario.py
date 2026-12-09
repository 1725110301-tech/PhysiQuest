"""Eliminación definitiva de cuentas (solo administración)."""
import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_usuarios


def _usuario_objetivo(admin, valor):
    id_usuario = seguridad.verificar("usuario", valor)
    if id_usuario is None or id_usuario == admin["id_usuario"]:
        raise web.seeother("/usuarios")
    usuario = model_usuarios.por_id(id_usuario)
    if not usuario:
        raise web.seeother("/usuarios")
    return usuario


class BorrarUsuario:
    def GET(self, valor):
        admin = seguridad.exigir(ctx.session, "administrador")
        return ctx.render.confirmar_borrar_usuario(_usuario_objetivo(admin, valor))

    def POST(self, valor):
        admin = seguridad.exigir(ctx.session, "administrador")
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)
        usuario = _usuario_objetivo(admin, valor)
        resultado = model_usuarios.borrar(usuario["id_usuario"])
        if resultado == "ok":
            ctx.avisar(f"Usuario {usuario['nombre']} eliminado")
        elif resultado == "tiene_grupos":
            ctx.avisar("Este docente tiene grupos a su cargo. Elimínalos antes de borrar su cuenta.", "error")
        else:
            ctx.avisar("No se pudo eliminar el usuario", "error")
        raise web.seeother("/usuarios")