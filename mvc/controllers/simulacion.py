import unicodedata

import seguridad
from mvc import contexto as ctx
from mvc.models import model_asignaciones, model_miembros

# nombre del catalogo (sin acentos, minusculas) -> archivo static/js/practicas/<clave>.js
SIMULADORES = {"caida libre": "caida_libre", "tiro parabolico": "tiro_parabolico",
               "plano inclinado con friccion": "plano_inclinado"}


def clave_simulador(nombre: str) -> str | None:
    sin = "".join(c for c in unicodedata.normalize("NFD", nombre) if unicodedata.category(c) != "Mn")
    return SIMULADORES.get(sin.strip().lower())


class Simulacion:
    def GET(self, valor):  # RF-07, RF-08, RF-09, RF-10
        u = seguridad.exigir(ctx.session, "alumno", "docente")
        id_asig = seguridad.verificar("asignacion", valor)
        a = model_asignaciones.obtener(id_asig) if id_asig else None
        if not a:
            raise ctx.no_encontrado()
        if u["rol"] == "alumno":
            if not model_miembros.es_miembro(a["id_grupo"], u["id_usuario"]):
                raise ctx.no_encontrado()
            if not a["activa"]:
                return ctx.render.mensaje("La práctica ya cerró", "Esta práctica no está disponible en este momento.")
        elif a["grupos"]["id_docente"] != u["id_usuario"]:
            raise ctx.no_encontrado()
        return ctx.render.simulacion(u, a, clave_simulador(a["practicas"]["nombre"]), valor)
