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


def resumir_grupos_docente(grupos: list[dict], asignaciones: list[dict]) -> list[dict]:
    """Agrega a cada grupo del docente el número de alumnos y de prácticas asignadas y activas."""
    from mvc.models import model_miembros
    for grupo in grupos:
        propias = [a for a in asignaciones if a["id_grupo"] == grupo["id_grupo"]]
        grupo["alumnos"] = len(model_miembros.alumnos_de(grupo["id_grupo"]))
        grupo["asignadas"] = len(propias)
        grupo["activas"] = sum(1 for a in propias if ctx.estado_asignacion(a) == "Activa")
    return grupos
