import json
import logging

import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_intentos

logger = logging.getLogger(__name__)


def _json(codigo: int, cuerpo: dict):
    web.ctx.status = f"{codigo} " + {200: "OK", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden"}[codigo]
    web.header("Content-Type", "application/json; charset=utf-8")
    return json.dumps(cuerpo, ensure_ascii=False)


class ApiIntentos:
    def POST(self):  # RF-10, RF-11
        u = seguridad.usuario_actual(ctx.session)
        if not u:
            return _json(401, {"ok": False, "mensaje": "No autorizado"})
        if u["rol"] != "alumno":
            return _json(403, {"ok": False, "mensaje": "No autorizado"})
        if "application/json" not in web.ctx.env.get("CONTENT_TYPE", ""):
            return _json(400, {"ok": False, "mensaje": "Intento inválido"})
        if web.ctx.env.get("HTTP_X_CSRF_TOKEN") != ctx.session.get("csrf"):
            return _json(403, {"ok": False, "mensaje": "No autorizado"})
        try:
            datos = json.loads(web.data() or b"{}")
            if not isinstance(datos, dict):
                raise ValueError("Se esperaba un objeto")
        except (ValueError, TypeError):
            return _json(400, {"ok": False, "mensaje": "Intento inválido"})
        id_asig = seguridad.verificar("asignacion", str(datos.get("asignacion", "")))
        if not id_asig:
            return _json(400, {"ok": False, "mensaje": "Intento inválido"})
        ok, mensaje, xp = model_intentos.registrar(u["id_usuario"], id_asig, datos.get("xp_obtenida"))
        if ok:
            return _json(200, {"ok": True, "mensaje": mensaje, "xp_registrada": xp})
        codigo = 403 if mensaje in ("No autorizado", "La práctica ya cerró") else 400
        return _json(codigo, {"ok": False, "mensaje": mensaje})
