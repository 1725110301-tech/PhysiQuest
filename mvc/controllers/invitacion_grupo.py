import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos, model_miembros


class InvitacionGrupo:
    def GET(self, token):
        id_grupo = seguridad.verificar("grupo", token)
        grupo = model_grupos.obtener(id_grupo) if id_grupo else None
        if not grupo:
            raise ctx.no_encontrado()
        usuario = seguridad.usuario_actual(ctx.session)
        mensaje = ""
        if usuario and usuario.get("cambio_password_pendiente"):
            ctx.session["invitacion_pendiente"] = token
            raise web.seeother("/perfil/primer-acceso")
        if usuario and usuario["rol"] != "alumno":
            mensaje = "Esta invitación está destinada a cuentas de alumno."
        elif usuario:
            membresias = model_grupos.listar_alumno(usuario["id_usuario"])
            if any(int(g["id_grupo"]) == int(grupo["id_grupo"]) for g in membresias):
                mensaje = "Ya perteneces a este grupo."
            elif membresias:
                mensaje = "Ya perteneces a otro grupo. Solo puedes tener una inscripción activa."
        return ctx.render.invitacion_grupo(usuario, grupo, token, mensaje)

    def POST(self, token):
        usuario = seguridad.exigir(ctx.session, "alumno")
        id_grupo = seguridad.verificar("grupo", token)
        grupo = model_grupos.obtener(id_grupo) if id_grupo else None
        if not grupo:
            raise ctx.no_encontrado()
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)
        estado, _ = model_miembros.unirse(usuario["id_usuario"], grupo["codigo"])
        mensajes = {
            "ok": (f"Te uniste al grupo {grupo['nombre']}", "ok"),
            "ya": ("Ya perteneces a este grupo", "info"),
            "otro_grupo": ("Ya perteneces a otro grupo. Solo puedes tener uno.", "error"),
            "invalido": ("La invitación ya no es válida", "error"),
            "error": ("No se pudo completar la inscripción", "error"),
        }
        texto, tipo = mensajes[estado]
        ctx.avisar(texto, tipo)
        if estado in ("ok", "ya"):
            ctx.session.pop("invitacion_pendiente", None)
            raise web.seeother("/grupos")
        raise web.seeother(f"/invitacion/{token}")
