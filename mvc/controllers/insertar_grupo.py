import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos


class InsertarGrupo:
    def GET(self):
        seguridad.exigir(ctx.session, "docente")
        return ctx.render.form_grupo("")

    def POST(self):
        u = seguridad.exigir(ctx.session, "docente")
        d = web.input(nombre="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        estado, grupo = model_grupos.crear(u["id_usuario"], d.nombre)
        if estado == "ok":
            return ctx.render.grupo_creado(grupo)
        msgs = {"existe": "El grupo ya existe", "invalido": "Escribe un nombre válido (máx. 100 caracteres)",
                "error": "No se pudo registrar el grupo"}
        return ctx.render.form_grupo(msgs[estado])
