"""Helpers compartidos por controladores (no es una ruta)."""
import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos


def grupo_propio(u: dict, valor: str, permitir_admin: bool = False):
    """Valida HASH (RNT02) y propiedad del grupo (RNT03). Devuelve el grupo o lanza 404."""
    id_grupo = seguridad.verificar("grupo", valor)
    g = model_grupos.obtener(id_grupo) if id_grupo else None
    if not g:
        raise ctx.no_encontrado()
    if u["rol"] == "docente" and g["id_docente"] == u["id_usuario"]:
        return g
    if permitir_admin and u["rol"] == "administrador":
        return g
    raise ctx.no_encontrado()
