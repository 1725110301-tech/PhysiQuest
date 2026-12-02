"""Usuarios: login (RF-06) y alta de alumnos/docentes con contrasena de 8 caracteres (RF-02, RF-04)."""
import logging
import re
import secrets
import string

from laboratorio import nuevo_cliente
from mvc.models.conexion import get_db

logger = logging.getLogger(__name__)
_CORREO = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_ALFABETO = string.ascii_letters.replace("l", "").replace("I", "").replace("O", "") + "23456789"


def correo_valido(correo: str) -> bool:
    return bool(_CORREO.match(correo or "")) and len(correo) <= 120


def generar_password(n: int = 8) -> str:
    return "".join(secrets.choice(_ALFABETO) for _ in range(n))


def por_correo(correo: str) -> dict | None:
    r = get_db().table("usuarios").select("*").eq("correo", correo).limit(1).execute()
    return r.data[0] if r.data else None


def por_id(id_usuario: int) -> dict | None:
    """Busca los datos de una cuenta por su id interno."""
    r = (get_db().table("usuarios").select("id_usuario,nombre,correo,rol,activo")
         .eq("id_usuario", id_usuario).limit(1).execute())
    return r.data[0] if r.data else None


def autenticar(correo: str, password: str) -> tuple[dict, str] | None:
    """RF-06. Devuelve (usuario, token) o None. Un solo mensaje de error para todos los casos."""
    try:
        usuario = por_correo(correo.strip().lower())
        if not usuario or not usuario["activo"]:
            return None
        resp = nuevo_cliente().auth.sign_in_with_password({"email": usuario["correo"], "password": password})
        if not resp.session or str(resp.user.id) != str(usuario["auth_id"]):
            return None
        return usuario, resp.session.access_token
    except Exception:
        logger.info("Login fallido para %s", correo)
        return None


def registrar(nombre: str, correo: str, rol: str, password_inicial: str | None = None) -> tuple[str, str | None]:
    """RF-02 / RF-04. Devuelve ('ok', password) | ('existe', None) | ('invalido', None) | ('error', None)."""
    nombre, correo = (nombre or "").strip(), (correo or "").strip().lower()
    if not nombre or len(nombre) > 100 or not correo_valido(correo):
        return "invalido", None
    db = get_db()
    auth_id = None
    try:
        if por_correo(correo):
            return "existe", None
        password = password_inicial or generar_password(8)
        if len(password) < 8:
            return "invalido", None
        creado = db.auth.admin.create_user({"email": correo, "password": password, "email_confirm": True})
        auth_id = str(creado.user.id)
        db.table("usuarios").insert(
            {"auth_id": auth_id, "nombre": nombre, "correo": correo, "rol": rol, "activo": True}
        ).execute()
        logger.info("Usuario registrado: %s (%s)", correo, rol)
        return "ok", password
    except Exception as e:
        logger.exception("Error registrando usuario %s", correo)
        if auth_id:  # no dejar cuentas huerfanas en Auth
            try:
                db.auth.admin.delete_user(auth_id)
            except Exception:
                logger.exception("No se pudo revertir la cuenta de Auth %s", auth_id)
        if "already" in str(e).lower() or "registered" in str(e).lower():
            return "existe", None
        return "error", None


def listar() -> list[dict]:
    """Lista las cuentas sin exponer identificadores de Supabase Auth."""
    return get_db().table("usuarios").select("id_usuario,nombre,correo,rol,activo").order("nombre").execute().data


def cambiar_estado(id_usuario: int, activo: bool) -> bool:
    """Activa o desactiva una cuenta sin borrarla."""
    try:
        get_db().table("usuarios").update({"activo": activo}).eq("id_usuario", id_usuario).execute()
        logger.info("Estado de usuario %s actualizado a %s", id_usuario, activo)
        return True
    except Exception:
        logger.exception("E-USUARIO-02 No se pudo cambiar el estado")
        return False
