import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_usuarios


class InsertarAlumno:
    def GET(self):
        seguridad.exigir(ctx.session, "administrador")
        return ctx.render.form_usuario("alumno", "")

    def POST(self):
        seguridad.exigir(ctx.session, "administrador")
        d = web.input(nombre="", correo="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, password = model_usuarios.registrar(d.nombre, d.correo, "alumno")
        if estado == "ok":  # RF-02: la contrasena se muestra una sola vez
            return ctx.render.usuario_registrado("alumno", d.nombre.strip(), d.correo.strip().lower(), password)
        msgs = {"existe": "El alumno ya existe", "invalido": "Revisa el nombre y el correo",
                "error": "No se pudo registrar. Inténtalo de nuevo"}
        return ctx.render.form_usuario("alumno", msgs[estado])
