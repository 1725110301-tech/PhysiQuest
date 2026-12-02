import web

import seguridad
from mvc import contexto as ctx
from mvc.controllers._comun import grupo_propio
from mvc.models import model_miembros


def _datos(u, vg, va):
    g = grupo_propio(u, vg)
    id_alumno = seguridad.verificar("alumno", va)
    alumno = next((a for a in model_miembros.alumnos_de(g["id_grupo"]) if a["id_usuario"] == id_alumno), None)
    if not alumno:
        raise ctx.no_encontrado()
    return g, alumno


class BajaAlumnoGrupo:
    def GET(self, vg, va):
        u = seguridad.exigir(ctx.session, "docente")
        g, alumno = _datos(u, vg, va)
        return ctx.render.confirmar_baja(g, alumno)

    def POST(self, vg, va):  # RF-18
        u = seguridad.exigir(ctx.session, "docente")
        seguridad.exigir_csrf(ctx.session, web.input(csrf="").csrf)
        g, alumno = _datos(u, vg, va)
        if model_miembros.baja(g["id_grupo"], alumno["id_usuario"]):
            ctx.avisar(f"{alumno['nombre']} ya no pertenece al grupo")
        else:
            ctx.avisar("No se pudo quitar al alumno", "error")
        raise web.seeother("/grupos/ver/" + seguridad.firmar("grupo", g["id_grupo"]))
