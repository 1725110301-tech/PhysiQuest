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


def id_usuario_por_token(token: str) -> int | None:
    """Recupera la identidad asociada a un token de sesión activo."""
    try:
        r = (get_db().table("sesiones_abiertas").select("id_usuario")
             .eq("token", token).limit(1).execute())
        return int(r.data[0]["id_usuario"]) if r.data else None
    except Exception:
        logger.exception("E-SESION-01 Error consultando la sesión activa")
        return None


def eliminar(token: str) -> None:
    try:
        get_db().table("sesiones_abiertas").delete().eq("token", token).execute()
    except Exception:
        logger.exception("Error eliminando token")


def eliminar_de_usuario(id_usuario: int) -> None:
    """Cierra todas las sesiones abiertas de una cuenta."""
    try:
        get_db().table("sesiones_abiertas").delete().eq("id_usuario", id_usuario).execute()
    except Exception:
        logger.exception("Error cerrando las sesiones del usuario %s", id_usuario)
