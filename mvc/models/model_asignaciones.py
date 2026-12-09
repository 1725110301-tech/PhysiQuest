"""Asignaciones: alta, activacion (RF-05) y cierre automatico por fecha limite (RF-13)."""
import calendar
import logging
from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from laboratorio import ZONA_HORARIA, ahora
from mvc.models.conexion import get_db

logger = logging.getLogger(__name__)
_SEL = "*, practicas(nombre, puntuacion_maxima), grupos(id_grupo, nombre, id_docente)"


def _sumar_meses(fecha: datetime, meses: int) -> datetime:
    m = fecha.month - 1 + meses
    anio, mes = fecha.year + m // 12, m % 12 + 1
    return fecha.replace(year=anio, month=mes, day=min(fecha.day, calendar.monthrange(anio, mes)[1]))


def cerrar_vencidas() -> None:
    """RF-13 sin procesos externos: se ejecuta en cada consulta/intento."""
    try:
        (get_db().table("asignaciones").update({"activa": False})
         .eq("activa", True).lte("fecha_limite", ahora().isoformat()).execute())
    except Exception:
        logger.exception("Error cerrando asignaciones vencidas")


def obtener(id_asignacion: int) -> dict | None:
    cerrar_vencidas()
    r = get_db().table("asignaciones").select(_SEL).eq("id_asignacion", id_asignacion).limit(1).execute()
    return r.data[0] if r.data else None


def de_grupo(id_grupo: int) -> list[dict]:
    cerrar_vencidas()
    return (get_db().table("asignaciones").select(_SEL).eq("id_grupo", id_grupo)
            .order("fecha_limite").execute().data)


def de_docente(id_docente: int) -> list[dict]:
    cerrar_vencidas()
    r = get_db().table("asignaciones").select(_SEL).order("fecha_limite").execute().data
    return [a for a in r if a["grupos"]["id_docente"] == id_docente]


def de_alumno(id_alumno: int) -> list[dict]:
    """Asignaciones de todos los grupos del alumno (para historial RF-17)."""
    cerrar_vencidas()
    gs = (get_db().table("grupo_alumno").select("id_grupo").eq("id_alumno", id_alumno).execute().data)
    ids = [g["id_grupo"] for g in gs]
    if not ids:
        return []
    return (get_db().table("asignaciones").select(_SEL).in_("id_grupo", ids)
            .order("fecha_limite").execute().data)


def todas() -> list[dict]:
    """Lista asignaciones del sistema; también cierra las que ya vencieron."""
    cerrar_vencidas()
    return get_db().table("asignaciones").select(_SEL).order("fecha_limite").execute().data


def crear(id_grupo: int, id_practica: int, fecha_limite: str) -> str:
    try:
        fecha = datetime.fromisoformat(fecha_limite)
    except (TypeError, ValueError):
        return "invalido"
    if fecha.tzinfo is None:
        try:
            fecha = fecha.replace(tzinfo=ZoneInfo(ZONA_HORARIA))
        except ZoneInfoNotFoundError:
            logger.exception("No se encuentra la zona horaria %s; instala las dependencias del proyecto", ZONA_HORARIA)
            return "error"
    if fecha > _sumar_meses(datetime.now(fecha.tzinfo), 4):
        return "lejana"
    fecha = fecha.astimezone(timezone.utc).replace(tzinfo=None)
    if fecha <= ahora():
        return "pasada"
    try:
        db = get_db()
        if (db.table("asignaciones").select("id_asignacion")
                .eq("id_grupo", id_grupo).eq("id_practica", id_practica).execute().data):
            return "existe"
        db.table("asignaciones").insert({"id_grupo": id_grupo, "id_practica": id_practica,
                                          "fecha_limite": fecha.isoformat(), "activa": False}).execute()
        return "ok"
    except Exception:
        logger.exception("Error creando asignacion")
        return "error"


def activar(id_asignacion: int) -> str:
    a = obtener(id_asignacion)
    if not a:
        return "no_existe"
    if a["activa"]:
        return "ya"
    if datetime.fromisoformat(a["fecha_limite"]) <= ahora():
        return "vencida"
    try:
        get_db().table("asignaciones").update({"activa": True}).eq("id_asignacion", id_asignacion).execute()
        return "ok"
    except Exception:
        logger.exception("Error activando asignacion")
        return "error"