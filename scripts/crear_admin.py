"""Crea el primer administrador de la aplicación."""
import getpass
import logging

from mvc.models import model_usuarios

logger = logging.getLogger(__name__)


def main() -> int:
    nombre = input("Nombre: ").strip()
    correo = input("Correo: ").strip()
    password = getpass.getpass("Contraseña (vacío para generar una): ")
    try:
        estado, generada = model_usuarios.registrar(nombre, correo, "administrador", password or None)
    except (RuntimeError, ValueError):
        logger.exception("E-ADMIN-01 No se pudo crear el administrador")
        print("No se pudo crear el administrador. Revisa la configuración y los datos.")
        return 1
    if estado != "ok":
        print({"existe": "El usuario ya existe", "invalido": "Revisa el nombre y el correo"}.get(
            estado, "No se pudo crear el administrador"))
        return 1
    print("Administrador registrado correctamente")
    print(f"Correo: {correo}")
    if generada:
        print(f"Contraseña generada: {generada}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
