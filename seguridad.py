"""RNT01-RNT03: URLs firmadas (id:HASH), validacion de sesion y control por rol."""
import hashlib
import hmac
import logging
import re

import web

import laboratorio
from mvc.models import model_sesiones, model_usuarios

logger = logging.getLogger(__name__)
_PATRON = re.compile(r"^(\d{1,9}):([0-9a-f]{64})$")


def _hash(contexto: str, id_: int) -> str:
    msg = f"{contexto}:{id_}".encode()
    return hmac.new(laboratorio.CLAVE_SECRETA.encode(), msg, hashlib.sha256).hexdigest()


def firmar(contexto: str, id_: int) -> str:
    """Devuelve 'id:HASH'. El contexto (grupo, asignacion, ...) evita reutilizar firmas entre entidades."""
    return f"{int(id_)}:{_hash(contexto, int(id_))}"


def verificar(contexto: str, valor: str | None) -> int | None:
    """Devuelve el id si la firma es valida; si no, None (sin tocar la base de datos)."""
    try:
        m = _PATRON.match(valor or "")
        if not m:
            return None
        id_ = int(m.group(1))
        if hmac.compare_digest(m.group(2), _hash(contexto, id_)):
            return id_
        logger.warning("HASH invalido en %s (ip %s)", contexto, web.ctx.get("ip"))
    except Exception:
        logger.exception("Error verificando HASH")
    return None


def validar(tipo: str, valor: str) -> int | None:
    """Alias con el nombre del contrato funcional para validar un id firmado."""
    return verificar(tipo, valor)


def usuario_actual(session) -> dict | None:
    """RNT01: valida el token en cookie y recupera su identidad en Supabase."""
    try:
        token = web.cookies().get("lab_auth") or session.get("token")
        if not token:
            return None
        id_usuario = model_sesiones.id_usuario_por_token(token)
        if not id_usuario:
            borrar_cookie_auth()
            return None
        usuario = model_usuarios.por_id(id_usuario)
        if not usuario or not usuario["activo"]:
            model_sesiones.eliminar(token)
            borrar_cookie_auth()
            return None
        session.update({"token": token, "id_usuario": id_usuario,
                        "nombre": usuario["nombre"], "rol": usuario["rol"],
                        "cambio_password_pendiente": usuario.get("cambio_password_pendiente", False)})
        return {"id_usuario": id_usuario, "nombre": usuario["nombre"], "rol": usuario["rol"],
                "cambio_password_pendiente": usuario.get("cambio_password_pendiente", False)}
    except Exception:
        logger.exception("Error validando sesion")
        return None


def guardar_cookie_auth(token: str) -> None:
    """Entrega el token JWT como cookie de autenticación protegida."""
    web.setcookie("lab_auth", token, httponly=True, secure=laboratorio.COOKIE_SEGURA,
                  samesite="Lax", path="/")


def borrar_cookie_auth() -> None:
    """Expira la cookie de autenticación al cerrar o invalidar la sesión."""
    web.setcookie("lab_auth", "", expires=-1, httponly=True,
                  secure=laboratorio.COOKIE_SEGURA, samesite="Lax", path="/")


def exigir(session, *roles: str) -> dict:
    """Redirige a /login si no hay sesion (RNT01) o al dashboard si el rol no alcanza (RNT03)."""
    u = usuario_actual(session)
    if not u:
        raise web.seeother("/login")
    if roles and u["rol"] not in roles:
        logger.warning("Acceso denegado: usuario %s (%s) a %s", u["id_usuario"], u["rol"], web.ctx.path)
        raise web.seeother("/dashboard")
    if (u["rol"] in ("alumno", "docente") and u["cambio_password_pendiente"]
            and web.ctx.get("path") not in ("/perfil/primer-acceso", "/cerrar_sesion")):
        raise web.seeother("/perfil/primer-acceso")
    return u


# ---------- CSRF y limite de intentos de login ----------
import secrets  # noqa: E402
import time  # noqa: E402

_fallos: dict[str, list[float]] = {}


def csrf_token(session) -> str:
    """Genera un token CSRF firmado y lo guarda en una cookie de mismo sitio."""
    cookie = web.cookies().get("lab_csrf", "")
    if not _csrf_firmado_valido(cookie):
        nonce = secrets.token_hex(32)
        firma = hmac.new(laboratorio.CLAVE_SECRETA.encode(), f"csrf:{nonce}".encode(), hashlib.sha256).hexdigest()
        cookie = f"{nonce}.{firma}"
    session["csrf"] = cookie
    web.setcookie("lab_csrf", cookie, httponly=True, secure=laboratorio.COOKIE_SEGURA,
                  samesite="Lax", path="/")
    return cookie


def _csrf_firmado_valido(token: str) -> bool:
    """Comprueba que el token CSRF fue firmado por esta aplicación."""
    try:
        nonce, firma = token.split(".", 1)
        if not re.fullmatch(r"[0-9a-f]{64}", nonce):
            return False
        esperado = hmac.new(laboratorio.CLAVE_SECRETA.encode(), f"csrf:{nonce}".encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(firma, esperado)
    except (AttributeError, ValueError):
        return False


def csrf_valido(recibido: str | None) -> bool:
    """Valida el token del formulario contra la cookie CSRF firmada."""
    cookie = web.cookies().get("lab_csrf", "")
    return bool(recibido and cookie and hmac.compare_digest(str(recibido), cookie)
                and _csrf_firmado_valido(cookie))


def exigir_csrf(session, recibido: str | None) -> None:
    if not csrf_valido(recibido):
        logger.warning("E-CSRF-01 Solicitud rechazada en %s (campo=%s, cookie=%s)",
                       web.ctx.get("path", "desconocida"), bool(recibido), bool(web.cookies().get("lab_csrf")))
        raise web.Forbidden("Solicitud no válida")
    session["csrf"] = str(recibido)

def login_bloqueado(clave: str, maximo: int = 5, ventana: int = 600) -> bool:
    ahora_ = time.time()
    _fallos[clave] = [t for t in _fallos.get(clave, []) if ahora_ - t < ventana]
    return len(_fallos[clave]) >= maximo


def login_fallo(clave: str) -> None:
    _fallos.setdefault(clave, []).append(time.time())


def login_ok(clave: str) -> None:
    _fallos.pop(clave, None)
