"""Portada pública del laboratorio con catálogo y ranking por asignación."""
import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones, model_intentos, model_practicas

class Index:
    def GET(self):
        usuario = seguridad.usuario_actual(ctx.session)
        practicas = model_practicas.listar()
        rankings = []

        # Los puntajes solo se consultan después de identificar al usuario. Cada
        # rol ve los grupos que ya tiene permitidos en el resto del sistema.
        if usuario:
            rol = usuario["rol"]
            if rol == "administrador":
                asignaciones = model_asignaciones.todas()
            elif rol == "docente":
                asignaciones = model_asignaciones.de_docente(usuario["id_usuario"])
            else:
                asignaciones = model_asignaciones.de_alumno(usuario["id_usuario"])

            for asignacion in reversed(asignaciones[-8:]):
                grupo = asignacion.get("grupos") or {}
                practica = asignacion.get("practicas") or {}
                rankings.append({
                    "id": asignacion["id_asignacion"],
                    "grupo": grupo.get("nombre", "Grupo"),
                    "practica": practica.get("nombre", "Práctica"),
                    "maximo": practica.get("puntuacion_maxima", 0),
                    "filas": model_intentos.leaderboard(asignacion["id_asignacion"]),
                })

        return ctx.render.index(usuario, practicas, rankings)
