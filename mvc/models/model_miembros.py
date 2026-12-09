"""grupo_alumno: inscripcion por codigo (RF-03), lista de alumnos y baja (RF-18)."""
import logging

from mvc.models.conexion import get_db
from mvc.models import model_grupos

logger = logging.getLogger(__name__)


def unirse(id_alumno: int, codigo: str) -> tuple[str, dict | None]:
    grupo = model_grupos.por_codigo(codigo)
    if not grupo:
        return "invalido", None
    db = get_db()
    try:
        membresias = (db.table("grupo_alumno").select("id_grupo")
                      .eq("id_alumno", id_alumno).execute().data)
        if membresias:
            return ("ya", grupo) if int(membresias[0]["id_grupo"]) == int(grupo["id_grupo"]) else ("otro_grupo", grupo)
        db.table("grupo_alumno").insert({"id_grupo": grupo["id_grupo"], "id_alumno": id_alumno}).execute()
        return "ok", grupo
    except Exception:
        # El índice único de la BD resuelve carreras entre dos invitaciones aceptadas a la vez.
        try:
            membresias = (db.table("grupo_alumno").select("id_grupo")
                          .eq("id_alumno", id_alumno).execute().data)
            if membresias:
                return ("ya", grupo) if int(membresias[0]["id_grupo"]) == int(grupo["id_grupo"]) else ("otro_grupo", grupo)
        except Exception:
            logger.exception("No se pudo comprobar la membresía de %s después del error", id_alumno)
        logger.exception("Error inscribiendo alumno")
        return "error", None


def es_miembro(id_grupo: int, id_alumno: int) -> bool:
    r = (get_db().table("grupo_alumno").select("id_grupo")
         .eq("id_grupo", id_grupo).eq("id_alumno", id_alumno).execute())
    return bool(r.data)


def alumnos_de(id_grupo: int) -> list[dict]:
    r = (get_db().table("grupo_alumno").select(
        "usuarios!grupo_alumno_id_alumno_fkey(id_usuario, nombre, correo, activo)")
         .eq("id_grupo", id_grupo).execute().data)
    return sorted([x["usuarios"] for x in r if x.get("usuarios")], key=lambda u: u["nombre"].lower())


def baja(id_grupo: int, id_alumno: int) -> bool:
    """RF-18: solo borra la relacion; la cuenta del alumno permanece."""
    try:
        get_db().table("grupo_alumno").delete().eq("id_grupo", id_grupo).eq("id_alumno", id_alumno).execute()
        return True
    except Exception:
        logger.exception("Error dando de baja alumno")
        return False
