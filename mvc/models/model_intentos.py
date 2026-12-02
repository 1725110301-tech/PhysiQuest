"""Intentos ilimitados con XP validado por el servidor (RF-10, RF-11), leaderboard (RF-12), avance (RF-14)."""
import logging

from laboratorio import ahora
from mvc.models.conexion import get_db
from mvc.models import model_asignaciones, model_miembros

logger = logging.getLogger(__name__)


def registrar(id_alumno: int, id_asignacion: int, xp) -> tuple[bool, str, int]:
    """RNT04: no se confia en el cliente. Devuelve (ok, mensaje, xp_registrada)."""
    a = model_asignaciones.obtener(id_asignacion)
    if not a:
        return False, "Intento inválido", 0
    if not model_miembros.es_miembro(a["id_grupo"], id_alumno):
        return False, "No autorizado", 0
    if not a["activa"]:
        return False, "La práctica ya cerró", 0
    maximo = a["practicas"]["puntuacion_maxima"]
    if isinstance(xp, bool) or not isinstance(xp, int) or not 0 <= xp <= maximo:
        logger.warning("XP invalido (%r) del alumno %s en asignacion %s", xp, id_alumno, id_asignacion)
        return False, "Intento inválido", 0
    try:
        get_db().table("intentos").insert({"id_asignacion": id_asignacion, "id_alumno": id_alumno,
                                            "xp": xp, "realizado_en": ahora().isoformat()}).execute()
        return True, "Intento registrado correctamente", xp
    except Exception:
        logger.exception("Error guardando intento")
        return False, "No se pudo guardar el intento", 0


def leaderboard(id_asignacion: int) -> list[dict]:
    return (get_db().table("leaderboard").select("*").eq("id_asignacion", id_asignacion)
            .order("mejor_xp", desc=True).execute().data)


def avance_grupo(id_grupo: int) -> list[dict]:
    """RF-14: una fila por alumno inscrito con su mejor puntaje por asignacion."""
    alumnos = model_miembros.alumnos_de(id_grupo)
    asigs = model_asignaciones.de_grupo(id_grupo)
    mejores: dict = {}
    for a in asigs:
        for fila in leaderboard(a["id_asignacion"]):
            mejores[(fila["id_alumno"], a["id_asignacion"])] = fila["mejor_xp"]
    return [{"alumno": al, "puntajes": [mejores.get((al["id_usuario"], a["id_asignacion"])) for a in asigs]}
            for al in alumnos]


def historial(id_alumno: int) -> list[dict]:
    """RF-17: solo practicas del alumno en sesion, completadas y pendientes."""
    asigs = model_asignaciones.de_alumno(id_alumno)
    rows = (get_db().table("intentos").select("id_asignacion, xp").eq("id_alumno", id_alumno).execute().data)
    mejor: dict = {}
    for r in rows:
        mejor[r["id_asignacion"]] = max(mejor.get(r["id_asignacion"], 0), r["xp"])
    return [{**a, "mejor_xp": mejor.get(a["id_asignacion"]), "completada": a["id_asignacion"] in mejor}
            for a in asigs]
