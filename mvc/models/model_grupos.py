"""Grupos: alta con codigo unico de 10 caracteres (RF-01), consulta y baja en cascada (RF-15)."""
import logging
import secrets

from mvc.models.conexion import get_db

logger = logging.getLogger(__name__)
_ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _codigo_nuevo() -> str:
    db = get_db()
    for _ in range(20):
        c = "".join(secrets.choice(_ALFABETO) for _ in range(10))
        if not db.table("grupos").select("id_grupo").eq("codigo", c).execute().data:
            return c
    raise RuntimeError("No se pudo generar un codigo unico")


def crear(id_docente: int, nombre: str) -> tuple[str, dict | None]:
    nombre = (nombre or "").strip()
    if not nombre or len(nombre) > 100:
        return "invalido", None
    db = get_db()
    try:
        if db.table("grupos").select("id_grupo").eq("id_docente", id_docente).eq("nombre", nombre).execute().data:
            return "existe", None
        for _ in range(5):
            codigo = _codigo_nuevo()
            try:
                r = db.table("grupos").insert(
                    {"id_docente": id_docente, "nombre": nombre, "codigo": codigo}).execute()
                return "ok", r.data[0]
            except Exception as error:
                detalle = str(error).lower()
                if "unique" in detalle and "codigo" in detalle:
                    logger.warning("E-GRUPO-01 Colisión al generar código; se reintenta")
                    continue
                raise
        logger.error("E-GRUPO-01 No se pudo obtener un código único")
        return "error", None
    except Exception:
        logger.exception("E-GRUPO-02 Error creando grupo")
        return "error", None


def obtener(id_grupo: int) -> dict | None:
    r = (get_db().table("grupos").select("*, usuarios!grupos_id_docente_fkey(nombre)")
         .eq("id_grupo", id_grupo).limit(1).execute())
    return r.data[0] if r.data else None


def por_codigo(codigo: str) -> dict | None:
    r = get_db().table("grupos").select("*").eq("codigo", (codigo or "").strip().upper()).limit(1).execute()
    return r.data[0] if r.data else None


def listar_docente(id_docente: int) -> list[dict]:
    return get_db().table("grupos").select("*").eq("id_docente", id_docente).order("nombre").execute().data


def listar_todos() -> list[dict]:
    return get_db().table("grupos").select("*, usuarios!grupos_id_docente_fkey(nombre)").order("nombre").execute().data


def listar_alumno(id_alumno: int) -> list[dict]:
    r = (get_db().table("grupo_alumno").select(
        "grupos!grupo_alumno_id_grupo_fkey(id_grupo, nombre, codigo, usuarios!grupos_id_docente_fkey(nombre))")
         .eq("id_alumno", id_alumno).execute().data)
    return [x["grupos"] for x in r if x.get("grupos")]


def borrar(id_grupo: int) -> bool:
    """RF-15: la cascada elimina asignaciones, intentos y grupo_alumno; usuarios no se toca."""
    try:
        get_db().table("grupos").delete().eq("id_grupo", id_grupo).execute()
        logger.info("Grupo %s eliminado", id_grupo)
        return True
    except Exception:
        logger.exception("Error borrando grupo %s", id_grupo)
        return False
