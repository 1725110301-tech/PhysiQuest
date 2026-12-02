"""RNT01-RNT03: URLs firmadas (id:HASH), validacion de sesion y control por rol."""
import hashlib
import hmac
import logging
import re

import web

import laboratorio
from mvc.models import model_sesiones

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
    """RNT01: sesion de web.py + token vigente en sesiones_abiertas."""
    try:
        token = session.get("token")
        id_usuario = session.get("id_usuario")
        if not token or not id_usuario:
            return None
        if not model_sesiones.token_vigente(token, id_usuario):
            session.kill()
            return None
        return {"id_usuario": id_usuario, "nombre": session.get("nombre"), "rol": session.get("rol")}
    except Exception:
        logger.exception("Error validando sesion")
        return None


def exigir(session, *roles: str) -> dict:
    """Redirige a /login si no hay sesion (RNT01) o al dashboard si el rol no alcanza (RNT03)."""
    u = usuario_actual(session)
    if not u:
        raise web.seeother("/login")
    if roles and u["rol"] not in roles:
        logger.warning("Acceso denegado: usuario %s (%s) a %s", u["id_usuario"], u["rol"], web.ctx.path)
        raise web.seeother("/dashboard")
    return u


# ---------- CSRF y limite de intentos de login ----------
import secrets  # noqa: E402
import time  # noqa: E402

_fallos: dict[str, list[float]] = {}


def csrf_token(session) -> str:
    if not session.get("csrf"):
        session["csrf"] = secrets.token_hex(16)
    return session["csrf"]


def exigir_csrf(session, recibido: str | None) -> None:
    esperado = session.get("csrf") or ""
    if not recibido or not esperado or not hmac.compare_digest(str(recibido), esperado):
        logger.warning("E-CSRF-01 Solicitud rechazada en %s", web.ctx.get("path", "desconocida"))
        raise web.Forbidden("Solicitud no válida")

def login_bloqueado(clave: str, maximo: int = 5, ventana: int = 600) -> bool:
    ahora_ = time.time()
    _fallos[clave] = [t for t in _fallos.get(clave, []) if ahora_ - t < ventana]
    return len(_fallos[clave]) >= maximo


def login_fallo(clave: str) -> None:
    _fallos.setdefault(clave, []).append(time.time())


def login_ok(clave: str) -> None:
    _fallos.pop(clave, None)
