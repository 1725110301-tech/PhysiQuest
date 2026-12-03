"""Agrega resultados reales para el ranking institucional público."""
from collections import defaultdict
import unicodedata

from mvc.models.conexion import get_db


def _clave_grupo(nombre: str) -> str:
    texto = unicodedata.normalize("NFD", nombre or "")
    return "".join(c for c in texto if unicodedata.category(c) != "Mn").casefold()


def _leer_todo(tabla: str, columnas: str, tam_lote: int = 500) -> list[dict]:
    """Lee páginas completas para que el límite REST no recorte el ranking."""
    db = get_db()
    filas = []
    inicio = 0
    while True:
        pagina = (db.table(tabla).select(columnas)
                  .range(inicio, inicio + tam_lote - 1).execute().data)
        filas.extend(pagina)
        if len(pagina) < tam_lote:
            return filas
        inicio += tam_lote


def institucional() -> dict:
    """XP total por alumno y grupo, usando el mejor intento de cada asignación."""
    usuarios = _leer_todo("usuarios", "id_usuario, nombre, rol, activo")
    alumnos = {u["id_usuario"]: u for u in usuarios
               if u.get("rol") == "alumno" and u.get("activo")}
    grupos = {g["id_grupo"]: g for g in _leer_todo("grupos", "id_grupo, nombre")}
    asignaciones = {a["id_asignacion"]: a for a in _leer_todo(
        "asignaciones", "id_asignacion, id_grupo, id_practica")}
    practicas = {p["id_practica"]: p for p in _leer_todo(
        "practicas", "id_practica, nombre, puntuacion_maxima")}
    membresias = _leer_todo("grupo_alumno", "id_grupo, id_alumno")
    intentos = _leer_todo("intentos", "id_asignacion, id_alumno, xp")

    grupos_alumno: dict[int, set[int]] = defaultdict(set)
    alumnos_grupo: dict[int, set[int]] = defaultdict(set)
    for relacion in membresias:
        id_alumno = relacion["id_alumno"]
        id_grupo = relacion["id_grupo"]
        if id_alumno in alumnos and id_grupo in grupos:
            grupos_alumno[id_alumno].add(id_grupo)
            alumnos_grupo[id_grupo].add(id_alumno)

    # Máximo XP de cada alumno en cada asignación; los reintentos no inflan el
    # puntaje acumulado mostrado en el ranking institucional.
    mejores: dict[tuple[int, int], int] = {}
    intentos_validos = 0
    suma_xp_intentos = 0
    for intento in intentos:
        id_asignacion = intento["id_asignacion"]
        id_alumno = intento["id_alumno"]
        asignacion = asignaciones.get(id_asignacion)
        xp = intento["xp"]
        if not asignacion or id_alumno not in alumnos:
            continue
        if id_alumno not in alumnos_grupo.get(asignacion["id_grupo"], set()):
            continue
        maximo = practicas.get(asignacion["id_practica"], {}).get("puntuacion_maxima")
        if not isinstance(xp, int) or xp < 0 or (maximo is not None and xp > maximo):
            continue
        llave = (id_alumno, id_asignacion)
        mejores[llave] = max(mejores.get(llave, 0), xp)
        intentos_validos += 1
        suma_xp_intentos += xp

    puntajes: dict[int, int] = defaultdict(int)
    practicas_hechas: dict[int, set[int]] = defaultdict(set)
    puntajes_grupo: dict[int, int] = defaultdict(int)
    practicas_grupo: dict[int, set[tuple[int, int]]] = defaultdict(set)
    for (id_alumno, id_asignacion), xp in mejores.items():
        asignacion = asignaciones[id_asignacion]
        id_practica = asignacion["id_practica"]
        id_grupo = asignacion["id_grupo"]
        puntajes[id_alumno] += xp
        practicas_hechas[id_alumno].add(id_practica)
        puntajes_grupo[id_grupo] += xp
        practicas_grupo[id_grupo].add((id_alumno, id_practica))

    ranking = []
    for id_alumno, alumno in alumnos.items():
        if not practicas_hechas[id_alumno]:
            continue
        ids_grupo = sorted(grupos_alumno.get(id_alumno, ()), key=lambda i: grupos[i]["nombre"].lower())
        nombres_grupo = [grupos[i]["nombre"] for i in ids_grupo]
        ranking.append({
            "nombre": alumno["nombre"],
            "xp": puntajes[id_alumno],
            "practicas": len(practicas_hechas[id_alumno]),
            "grupos": nombres_grupo,
            "grupo_principal": nombres_grupo[0] if nombres_grupo else "Sin grupo",
            "grupos_label": " · ".join(nombres_grupo) if nombres_grupo else "Sin grupo",
            "search_text": (alumno["nombre"] + " " + " ".join(nombres_grupo)).casefold(),
            "grupo_filter_keys": " · ".join(_clave_grupo(nombre) for nombre in nombres_grupo),
        })
    ranking.sort(key=lambda r: (-r["xp"], -r["practicas"], r["nombre"].casefold()))
    for posicion, alumno in enumerate(ranking, 1):
        alumno["posicion"] = posicion

    ranking_grupos = []
    for id_grupo, grupo in grupos.items():
        ids_alumnos = alumnos_grupo.get(id_grupo, set())
        ranking_grupos.append({
            "nombre": grupo["nombre"],
            "filter_key": _clave_grupo(grupo["nombre"]),
            "alumnos": len(ids_alumnos),
            "xp": puntajes_grupo[id_grupo],
            "practicas": len(practicas_grupo[id_grupo]),
        })
    ranking_grupos.sort(key=lambda g: (-g["xp"], -g["practicas"], g["nombre"].casefold()))

    maximo_xp = max((r["xp"] for r in ranking), default=0)
    maximo_grupo_xp = max((g["xp"] for g in ranking_grupos), default=0)
    for fila in ranking:
        fila["porcentaje"] = round(fila["xp"] * 100 / maximo_xp) if maximo_xp else 0
    for posicion, fila in enumerate(ranking_grupos, 1):
        fila["posicion"] = posicion
        fila["porcentaje"] = round(fila["xp"] * 100 / maximo_grupo_xp) if maximo_grupo_xp else 0

    return {
        "alumnos": ranking,
        "podio": ranking[:3],
        "grupos": ranking_grupos,
        "grupos_top": ranking_grupos[:5],
        "total_alumnos": len(ranking),
        "total_grupos": len(grupos),
        "intentos": intentos_validos,
        "xp_promedio": round(suma_xp_intentos / intentos_validos, 1) if intentos_validos else 0,
        "practicas_total": len(practicas),
    }
