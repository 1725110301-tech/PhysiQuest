"""Configuracion global: .env, logger hacia aplicacion.log, cliente Supabase y hora local."""
import logging
import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from supabase import Client, create_client
from supabase.lib.client_options import SyncClientOptions

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")
CLAVE_SECRETA: str = os.getenv("CLAVE_SECRETA", "")
ZONA_HORARIA: str = os.getenv("ZONA_HORARIA", "America/Mexico_City")
ENTORNO: str = os.getenv("ENTORNO", "desarrollo").strip().lower()
URL_PUBLICA: str = os.getenv("URL_PUBLICA", "").strip().rstrip("/")
COOKIE_SEGURA: bool = os.getenv("COOKIE_SEGURA", "1" if ENTORNO == "produccion" else "0") == "1"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.FileHandler(os.path.join(BASE_DIR, "aplicacion.log"), encoding="utf-8"),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger(__name__)
# HTTPX registra las URLs completas en INFO; algunas consultas llevan el JWT en la URL.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

_cliente: Client | None = None


def get_db() -> Client:
    """Cliente Supabase (service_role) compartido por los modelos."""
    global _cliente
    if _cliente is None:
        if not SUPABASE_URL or not SUPABASE_KEY:
            raise RuntimeError("Faltan SUPABASE_URL o SUPABASE_KEY en el archivo .env")
        _cliente = create_client(SUPABASE_URL, SUPABASE_KEY)
    return _cliente


def validar_configuracion() -> None:
    """Falla al iniciar si faltan los secretos de servidor necesarios."""
    valores = (SUPABASE_URL, SUPABASE_KEY, CLAVE_SECRETA)
    if any(not valor.strip() for valor in valores):
        raise RuntimeError("Falta configurar SUPABASE_URL, SUPABASE_KEY y CLAVE_SECRETA en el archivo .env")
    if "TU-PROYECTO" in SUPABASE_URL or "TU_SERVICE_ROLE_KEY" in SUPABASE_KEY or "cambia-esto" in CLAVE_SECRETA:
        raise RuntimeError("Reemplaza los valores de ejemplo de .env por la configuración real del servidor")


def nuevo_cliente() -> Client:
    """Cliente desechable (para iniciar sesion sin contaminar la sesion del cliente compartido)."""
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def cliente_recuperacion() -> Client:
    """Cliente con flujo implícito: el enlace del correo regresa el token en la URL."""
    return create_client(SUPABASE_URL, SUPABASE_KEY, options=SyncClientOptions(flow_type="implicit"))


def ahora() -> datetime:
    """Fecha/hora UTC sin zona (las columnas PostgreSQL son TIMESTAMP)."""
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)
