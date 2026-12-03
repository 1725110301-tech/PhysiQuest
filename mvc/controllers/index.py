"""Portada y ranking institucional público."""
import seguridad
from mvc import contexto as ctx
from mvc.models import model_practicas, model_ranking
from mvc.simuladores import SIMULADORES, clave_simulador


class Index:
    def GET(self):
        usuario = seguridad.usuario_actual(ctx.session)
        practicas = model_practicas.listar()
        descripciones = {sim["clave"]: sim["descripcion"] for sim in SIMULADORES}
        for posicion, practica in enumerate(practicas, 1):
            clave = clave_simulador(practica["nombre"])
            practica["simulador"] = clave
            practica["descripcion"] = descripciones.get(
                clave, "Explora el modelo, modifica sus variables y observa el resultado.")
            practica["numero"] = f"{posicion:02d}"

        # El ranking es institucional y se calcula también para visitantes. No
        # usa la identidad de sesión; la portada pública comparte el marcador.
        ranking = model_ranking.institucional()
        return ctx.render.index(usuario, practicas, ranking)
