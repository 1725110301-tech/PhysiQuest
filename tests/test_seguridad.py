"""Pruebas unitarias de firmas, CSRF y valores aleatorios."""
import re

import pytest
import web

import laboratorio
import seguridad
from mvc.models import model_grupos, model_usuarios


@pytest.fixture(autouse=True)
def clave(monkeypatch):
    monkeypatch.setattr(laboratorio, "CLAVE_SECRETA", "clave-de-prueba-larga")


def test_firma_se_valida_con_tipo_correcto():
    firma = seguridad.firmar("grupo", 123)
    assert seguridad.validar("grupo", firma) == 123
    assert len(firma.split(":")[1]) == 64


@pytest.mark.parametrize("valor", ["123", "0:bad", "123:" + "0" * 64, "x:" + "a" * 64, ""])
def test_firma_alterada_o_mal_formada_se_rechaza(valor):
    assert seguridad.validar("grupo", valor) is None


def test_firma_de_otro_tipo_se_rechaza():
    firma = seguridad.firmar("grupo", 12)
    assert seguridad.validar("usuario", firma) is None


def test_validacion_compara_hash_en_tiempo_constante(monkeypatch):
    llamadas = []
    original = seguridad.hmac.compare_digest

    def registrar_comparacion(a, b):
        llamadas.append((a, b))
        return original(a, b)

    monkeypatch.setattr(seguridad.hmac, "compare_digest", registrar_comparacion)
    assert seguridad.validar("grupo", seguridad.firmar("grupo", 7)) == 7
    assert len(llamadas) == 1


def test_csrf_invalido_rechaza_solicitud(monkeypatch):
    monkeypatch.setattr(web, "ctx", type("Contexto", (), {"path": "/cambio"})())
    monkeypatch.setattr(web, "cookies", lambda: {})
    with pytest.raises(web.Forbidden):
        seguridad.exigir_csrf({"csrf": "esperado"}, "incorrecto")


def test_token_csrf_firmado_se_valida_con_cookie(monkeypatch):
    monkeypatch.setattr(web, "cookies", lambda: {})
    monkeypatch.setattr(web, "setcookie", lambda *args, **kwargs: None)
    token = seguridad.csrf_token({})
    monkeypatch.setattr(web, "cookies", lambda: {"lab_csrf": token})
    assert seguridad.csrf_valido(token)
    assert not seguridad.csrf_valido(token + "x")


def test_contrasena_generada_tiene_ocho_caracteres_sin_ambiguos():
    password = model_usuarios.generar_password()
    assert len(password) == 8
    assert not any(caracter in password for caracter in "0O1lI")
    assert all(caracter.isalnum() for caracter in password)


def test_codigo_de_grupo_tiene_diez_caracteres_sin_ambiguos(monkeypatch):
    monkeypatch.setattr(model_grupos.secrets, "choice", lambda opciones: opciones[0])
    codigo = model_grupos._codigo_nuevo
    class Tabla:
        def select(self, *_): return self
        def eq(self, *_): return self
        def execute(self): return type("Respuesta", (), {"data": []})()
    monkeypatch.setattr(model_grupos, "get_db", lambda: type("DB", (), {"table": lambda *_: Tabla()})())
    valor = codigo()
    assert re.fullmatch(r"[A-HJ-NP-Z2-9]{10}", valor)
