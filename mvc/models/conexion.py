"""Punto único de acceso al cliente Supabase."""
from supabase import Client

from laboratorio import get_db

__all__ = ["Client", "get_db"]
