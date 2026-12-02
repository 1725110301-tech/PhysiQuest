import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones, model_miembros, model_practicas
from mvc.simuladores import clave_simulador


class Simulacion:
    def GET(self, valor):  # RF-07, RF-08, RF-09, RF-10
        u = seguridad.exigir(ctx.session, "alumno", "docente", "administrador")
        id_asig = seguridad.verificar("asignacion", valor)
        a = model_asignaciones.obtener(id_asig) if id_asig else None
        if not a:
            raise ctx.no_encontrado()
        if u["rol"] == "alumno":
            if not model_miembros.es_miembro(a["id_grupo"], u["id_usuario"]):
                raise ctx.no_encontrado()
            if not a["activa"]:
                return ctx.render.mensaje("La práctica ya cerró", "Esta práctica no está disponible en este momento.")
        elif u["rol"] == "docente" and a["grupos"]["id_docente"] != u["id_usuario"]:
            raise ctx.no_encontrado()
        return ctx.render.simulacion(u, a, clave_simulador(a["practicas"]["nombre"]), valor)


class VistaPrevia:
    def GET(self, valor):
        u = seguridad.exigir(ctx.session, "administrador", "docente")
        id_practica = seguridad.verificar("practica", valor)
        practica = model_practicas.obtener(id_practica) if id_practica else None
        if not practica:
            raise ctx.no_encontrado()
        a = {"practicas": practica, "grupos": {"nombre": "Vista previa"}}
        return ctx.render.simulacion(u, a, clave_simulador(practica["nombre"]), "")
