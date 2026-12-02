import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_usuarios


class InsertarDocente:
    def GET(self):
        seguridad.exigir(ctx.session, "administrador")
        return ctx.render.form_usuario("docente", "")

    def POST(self):
        seguridad.exigir(ctx.session, "administrador")
        d = web.input(nombre="", correo="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, password = model_usuarios.registrar(d.nombre, d.correo, "docente")
        if estado == "ok":  # RF-04: la contrasena se muestra una sola vez
            return ctx.render.usuario_registrado("docente", d.nombre.strip(), d.correo.strip().lower(), password)
        msgs = {"existe": "El docente ya existe", "invalido": "Revisa el nombre y el correo",
                "error": "No se pudo registrar. Inténtalo de nuevo"}
        return ctx.render.form_usuario("docente", msgs[estado])
