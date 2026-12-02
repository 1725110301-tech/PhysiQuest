"""Tabla sesiones_abiertas: tokens JWT vigentes (RNT01, RF-06, RF-20)."""
import logging

from mvc.models.conexion import get_db

logger = logging.getLogger(__name__)


def registrar(token: str, id_usuario: int) -> None:
    get_db().table("sesiones_abiertas").insert({"token": token, "id_usuario": id_usuario}).execute()


def token_vigente(token: str, id_usuario: int) -> bool:
    try:
        r = (get_db().table("sesiones_abiertas").select("token")
             .eq("token", token).eq("id_usuario", id_usuario).limit(1).execute())
        return bool(r.data)
    except Exception:
        logger.exception("Error consultando sesiones_abiertas")
        return False


def eliminar(token: str) -> None:
    try:
        get_db().table("sesiones_abiertas").delete().eq("token", token).execute()
    except Exception:
        logger.exception("Error eliminando token")
