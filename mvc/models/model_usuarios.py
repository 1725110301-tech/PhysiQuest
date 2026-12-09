"""Usuarios: login (RF-06) y alta de alumnos/docentes con contrasena de 8 caracteres (RF-02, RF-04)."""
import logging
import re
import secrets
import string

from laboratorio import cliente_recuperacion, nuevo_cliente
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
    tabla = get_db().table("usuarios")
    try:
        r = (tabla.select(
            "id_usuario,auth_id,nombre,correo,rol,activo,foto_path,cambio_password_pendiente")
             .eq("id_usuario", id_usuario).limit(1).execute())
    except Exception as error:
        detalle = str(error).lower()
        if "foto_path" not in detalle and "cambio_password_pendiente" not in detalle:
            raise
        # Permite que el resto de la aplicación siga disponible mientras se aplica la migración.
        r = (get_db().table("usuarios").select("id_usuario,auth_id,nombre,correo,rol,activo")
             .eq("id_usuario", id_usuario).limit(1).execute())
        if r.data:
            r.data[0].update({"foto_path": None, "cambio_password_pendiente": False})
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
        datos_usuario = {"auth_id": auth_id, "nombre": nombre, "correo": correo, "rol": rol, "activo": True,
                         "cambio_password_pendiente": rol in ("alumno", "docente")}
        try:
            db.table("usuarios").insert(datos_usuario).execute()
        except Exception as error:
            detalle = str(error).lower()
            if "cambio_password_pendiente" not in detalle:
                raise
            # La cuenta puede crearse mientras el despliegue y la migración se ponen al día.
            datos_usuario.pop("cambio_password_pendiente")
            db.table("usuarios").insert(datos_usuario).execute()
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


def actualizar_perfil(id_usuario: int, nombre: str) -> bool:
    nombre = (nombre or "").strip()
    if not nombre or len(nombre) > 100:
        return False
    try:
        get_db().table("usuarios").update({"nombre": nombre}).eq("id_usuario", id_usuario).execute()
        return True
    except Exception:
        logger.exception("No se pudo actualizar el perfil de %s", id_usuario)
        return False


def subir_foto_perfil(id_usuario: int, contenido: bytes, extension: str, mime: str) -> bool:
    """Guarda una foto validada en el bucket privado y solo persiste su ruta."""
    db = get_db()
    actual = por_id(id_usuario)
    if not actual:
        return False
    path = f"usuarios/{id_usuario}/{secrets.token_hex(16)}.{extension}"
    try:
        db.storage.from_("profile-photos").upload(
            path, contenido,
            {"content-type": mime, "cache-control": "3600", "upsert": "false"})
        db.table("usuarios").update({"foto_path": path}).eq("id_usuario", id_usuario).execute()
        if actual.get("foto_path"):
            try:
                db.storage.from_("profile-photos").remove([actual["foto_path"]])
            except Exception:
                logger.warning("No se pudo retirar la foto anterior del usuario %s", id_usuario)
        return True
    except Exception:
        logger.exception("No se pudo guardar la foto del usuario %s", id_usuario)
        try:
            db.storage.from_("profile-photos").remove([path])
        except Exception:
            logger.warning("No se pudo limpiar la carga incompleta del usuario %s", id_usuario)
        return False


def url_foto_perfil(path: str | None) -> str | None:
    if not path:
        return None
    try:
        respuesta = get_db().storage.from_("profile-photos").create_signed_url(path, 3600)
        datos = respuesta.get("data", respuesta) if isinstance(respuesta, dict) else respuesta.data
        return datos.get("signedURL") or datos.get("signedUrl")
    except Exception:
        logger.exception("No se pudo generar la URL privada de la foto de perfil")
        return None


def completar_cambio_inicial(id_usuario: int, auth_id: str, nueva: str) -> bool:
    """Cambia la clave en Auth y levanta el bloqueo de primer acceso."""
    if not cambiar_password(auth_id, nueva):
        return False
    try:
        get_db().table("usuarios").update({"cambio_password_pendiente": False}).eq(
            "id_usuario", id_usuario).execute()
        return True
    except Exception:
        logger.exception("No se pudo confirmar el cambio inicial de contraseña de %s", id_usuario)
        return False


def enviar_recuperacion(correo: str, redirigir_a: str) -> None:
    """Envía el correo de recuperación solo a cuentas activas; no revela si el correo existe."""
    correo = (correo or "").strip().lower()
    if not correo_valido(correo):
        return
    try:
        usuario = por_correo(correo)
        if not usuario or not usuario["activo"]:
            logger.info("Recuperación solicitada para un correo sin cuenta activa")
            return
        cliente_recuperacion().auth.reset_password_for_email(usuario["correo"], {"redirect_to": redirigir_a})
        logger.info("Correo de recuperación enviado a %s", usuario["correo"])
    except Exception:
        logger.exception("E-RECUPERAR-01 No se pudo enviar el correo de recuperación")


def token_de_enlace(token_hash: str) -> str | None:
    """Canjea el token_hash del enlace de recuperación por un token de acceso."""
    try:
        resp = nuevo_cliente().auth.verify_otp({"token_hash": token_hash, "type": "recovery"})
        return resp.session.access_token if resp and resp.session else None
    except Exception:
        logger.info("Enlace de recuperación inválido o vencido")
        return None


def por_token_recuperacion(token: str) -> dict | None:
    """Devuelve la cuenta activa dueña del token del enlace de recuperación."""
    try:
        resp = get_db().auth.get_user(token)
        if not resp or not resp.user:
            return None
        r = (get_db().table("usuarios").select("id_usuario,auth_id,nombre,correo,activo")
             .eq("auth_id", str(resp.user.id)).limit(1).execute())
        usuario = r.data[0] if r.data else None
        return usuario if usuario and usuario["activo"] else None
    except Exception:
        logger.info("Token de recuperación inválido o vencido")
        return None


def cambiar_password(auth_id: str, nueva: str) -> bool:
    """Guarda la nueva contraseña en Supabase Authentication."""
    try:
        get_db().auth.admin.update_user_by_id(auth_id, {"password": nueva})
        return True
    except Exception:
        logger.exception("E-RECUPERAR-02 No se pudo actualizar la contraseña")
        return False



def borrar(id_usuario: int) -> str:
    """Elimina la cuenta, su foto y su acceso en Auth. Devuelve 'ok' | 'tiene_grupos' | 'no_existe' | 'error'."""
    db = get_db()
    usuario = por_id(id_usuario)
    if not usuario:
        return "no_existe"
    try:
        if db.table("grupos").select("id_grupo").eq("id_docente", id_usuario).limit(1).execute().data:
            return "tiene_grupos"
        db.table("usuarios").delete().eq("id_usuario", id_usuario).execute()
    except Exception:
        logger.exception("E-USUARIO-03 No se pudo eliminar el usuario %s", id_usuario)
        return "error"
    if usuario.get("foto_path"):
        try:
            db.storage.from_("profile-photos").remove([usuario["foto_path"]])
        except Exception:
            logger.warning("No se pudo retirar la foto del usuario eliminado %s", id_usuario)
    if usuario.get("auth_id"):
        try:
            db.auth.admin.delete_user(usuario["auth_id"])
        except Exception:
            logger.exception("No se pudo eliminar la cuenta de Auth %s", usuario["auth_id"])
    logger.info("Usuario %s eliminado por administración", id_usuario)
    return "ok"