"""Catálogo de simuladores realmente disponibles en el laboratorio."""
import unicodedata


SIMULADORES = (
    {"nombre": "Caída libre", "clave": "caida_libre", "descripcion": "Movimiento vertical y gravedad."},
    {"nombre": "Tiro parabólico", "clave": "tiro_parabolico", "descripcion": "Lanzamiento, ángulo y alcance."},
    {"nombre": "Plano inclinado con fricción", "clave": "plano_inclinado", "descripcion": "Fuerzas, inclinación y rozamiento."},
)


def _normalizar(nombre: str) -> str:
    texto = unicodedata.normalize("NFD", nombre or "")
    return "".join(c for c in texto if unicodedata.category(c) != "Mn").strip().lower()


def clave_simulador(nombre: str) -> str | None:
    nombre_normalizado = _normalizar(nombre)
    return next((sim["clave"] for sim in SIMULADORES
                 if nombre_normalizado == _normalizar(sim["nombre"])
                 or nombre_normalizado.startswith(_normalizar(sim["nombre"]) + " — ")), None)


def simulador_por_clave(clave: str) -> dict | None:
    return next((sim for sim in SIMULADORES if sim["clave"] == clave), None)
