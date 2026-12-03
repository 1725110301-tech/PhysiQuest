"""Objetos compartidos por los controladores: sesion y motor de plantillas."""
import os
import threading
import time
from copy import deepcopy
from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import web

import laboratorio
import seguridad

session = None
render = None


class AlmacenMemoria(web.session.Store):
    """Sesiones en memoria: no dependen del disco (Windows/OneDrive/Render). Las sesiones se pierden
    al reiniciar el servidor (hay que volver a iniciar sesion). Usar UN solo worker de gunicorn."""

    def __init__(self):
        self._d, self._l = {}, threading.Lock()

    def __contains__(self, k):
        return k in self._d

    def __getitem__(self, k):
        with self._l:
            _, v = self._d[k]
            self._d[k] = (time.time(), v)
            return deepcopy(v)

    def __setitem__(self, k, v):
        with self._l:
            self._d[k] = (time.time(), deepcopy(v))

    def __delitem__(self, k):
        with self._l:
            self._d.pop(k, None)

    def cleanup(self, timeout):
        limite = time.time() - timeout
        with self._l:
            for k in [k for k, (t, _) in self._d.items() if t < limite]:
                del self._d[k]


_RUTA_VISTAS = os.path.join(laboratorio.BASE_DIR, "mvc", "views")


def fecha_local(valor: str) -> str:
    """Muestra fechas UTC en la zona horaria configurada para la interfaz."""
    try:
        fecha = datetime.fromisoformat(valor.replace("Z", "+00:00"))
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
        return fecha.astimezone(ZoneInfo(laboratorio.ZONA_HORARIA)).strftime("%d/%m/%Y %H:%M")
    except (AttributeError, ValueError, ZoneInfoNotFoundError):
        return str(valor)


def estado_asignacion(asignacion: dict) -> str:
    """Devuelve el estado legible de una asignación al momento de la consulta."""
    try:
        fecha = datetime.fromisoformat(asignacion["fecha_limite"].replace("Z", "+00:00"))
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
        if fecha <= datetime.now(timezone.utc):
            return "Cerrada"
        return "Activa" if asignacion["activa"] else "Pendiente"
    except (KeyError, TypeError, ValueError):
        return "Pendiente"


def iniciar(app) -> None:
    global session, render
    web.config.session_parameters.update(
        cookie_name="lab_sid", httponly=True, secure=laboratorio.COOKIE_SEGURA, samesite="Lax",
        timeout=60 * 60 * 8, ignore_change_ip=True, secret_key=laboratorio.CLAVE_SECRETA,
        expired_message="Sesión expirada")
    if web.config.get("_session") is None:
        session = web.session.Session(app, AlmacenMemoria(), initializer={})
        web.config._session = session
    else:
        session = web.config._session

    def campo_csrf():
        return f'<input type="hidden" name="csrf" value="{seguridad.csrf_token(session)}">'

    def flash():
        m = session.pop("flash", None) if hasattr(session, "pop") else None
        return m

    render = web.template.render(_RUTA_VISTAS, base="template", globals={
        "session": session, "firmar": seguridad.firmar, "campo_csrf": campo_csrf,
        "csrf": lambda: seguridad.csrf_token(session), "flash": flash,
        "fecha_local": fecha_local, "estado_asignacion": estado_asignacion,
        "ruta_actual": lambda: web.ctx.get("path", ""), "sum": sum})


def avisar(mensaje: str, tipo: str = "ok") -> None:
    session["flash"] = {"texto": mensaje, "tipo": tipo}


def no_encontrado():
    return web.notfound(str(render.mensaje("Registro no encontrado", "No existe o no tienes acceso.")))
