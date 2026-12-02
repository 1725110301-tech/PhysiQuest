"""Catalogo global de practicas (RF-16)."""
import logging

from mvc.models.conexion import get_db

logger = logging.getLogger(__name__)


def listar() -> list[dict]:
    return get_db().table("practicas").select("*").order("id_practica").execute().data


def obtener(id_practica: int) -> dict | None:
    r = get_db().table("practicas").select("*").eq("id_practica", id_practica).limit(1).execute()
    return r.data[0] if r.data else None


def crear(nombre: str, puntuacion: str) -> tuple[str, dict]:
    """Devuelve ('ok'|'existe'|'invalido'|'error', {campo: error})."""
    errores: dict = {}
    nombre = (nombre or "").strip()
    if not nombre or len(nombre) > 120:
        errores["nombre"] = "Escribe un nombre (máx. 120 caracteres)"
    try:
        pts = int(puntuacion)
        if pts <= 0:
            raise ValueError
    except (TypeError, ValueError):
        errores["puntuacion_maxima"] = "Debe ser un número entero mayor que 0"
        pts = 0
    if errores:
        return "invalido", errores
    try:
        db = get_db()
        if db.table("practicas").select("id_practica").eq("nombre", nombre).execute().data:
            return "existe", {"nombre": "Ya existe una práctica con ese nombre"}
        db.table("practicas").insert({"nombre": nombre, "puntuacion_maxima": pts}).execute()
        return "ok", {}
    except Exception:
        logger.exception("Error creando practica")
        return "error", {}
