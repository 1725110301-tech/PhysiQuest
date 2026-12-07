import seguridad
from mvc import contexto as ctx
from mvc.controllers._comun import resumir_grupos_docente
from mvc.models import model_asignaciones, model_grupos, model_intentos, model_practicas, model_usuarios


class Dashboard:
    def GET(self):
        u = seguridad.exigir(ctx.session)
        grupos, pendientes = [], 0
        administracion = None
        detalle = []  # alumno: historial de prácticas; docente: asignaciones de sus grupos
        if u["rol"] == "docente":
            grupos = model_grupos.listar_docente(u["id_usuario"])
            detalle = model_asignaciones.de_docente(u["id_usuario"])
            resumir_grupos_docente(grupos, detalle)
        elif u["rol"] == "alumno":
            grupos = model_grupos.listar_alumno(u["id_usuario"])
            detalle = model_intentos.historial(u["id_usuario"])
            pendientes = sum(1 for a in detalle if a["activa"])
        elif u["rol"] == "administrador":
            grupos = model_grupos.listar_todos()
            usuarios = model_usuarios.listar()
            practicas = model_practicas.listar()
            asignaciones = model_asignaciones.todas()
            conteo_roles = {rol: sum(1 for usuario in usuarios if usuario["rol"] == rol)
                            for rol in ("alumno", "docente", "administrador")}
            estados = {"Activa": 0, "Pendiente": 0, "Cerrada": 0}
            for asignacion in asignaciones:
                estado = ctx.estado_asignacion(asignacion)
                estados[estado] = estados.get(estado, 0) + 1
            grupos_docente = {}
            for grupo in grupos:
                docente = (grupo.get("usuarios") or {}).get("nombre", "Docente sin nombre")
                grupos_docente[docente] = grupos_docente.get(docente, 0) + 1
            docente_maximo = max(grupos_docente.values(), default=0)
            docentes_destacados = [
                {"nombre": nombre, "grupos": cantidad,
                 "porcentaje": round(cantidad * 100 / docente_maximo) if docente_maximo else 0}
                for nombre, cantidad in sorted(grupos_docente.items(), key=lambda fila: (-fila[1], fila[0]))[:5]
            ]
            total_usuarios = len(usuarios)
            total_roles = max(1, sum(conteo_roles.values()))
            administracion = {
                "usuarios_total": total_usuarios,
                "usuarios_activos": sum(1 for usuario in usuarios if usuario["activo"]),
                "usuarios_inactivos": sum(1 for usuario in usuarios if not usuario["activo"]),
                "alumnos": conteo_roles["alumno"], "docentes": conteo_roles["docente"],
                "administradores": conteo_roles["administrador"],
                "pct_alumnos": round(conteo_roles["alumno"] * 100 / total_roles),
                "pct_docentes": round(conteo_roles["docente"] * 100 / total_roles),
                "pct_administradores": round(conteo_roles["administrador"] * 100 / total_roles),
                "grupos_total": len(grupos), "practicas_total": len(practicas),
                "asignaciones_total": len(asignaciones), "estados": estados,
                "docentes_destacados": docentes_destacados,
                "pct_activos": round(sum(1 for usuario in usuarios if usuario["activo"]) * 100 / max(1, total_usuarios)),
            }
            max_estado = max(estados.values(), default=0)
            administracion["barras_estados"] = [
                {"nombre": nombre, "clase": nombre.lower(), "cantidad": cantidad,
                 "porcentaje": round(cantidad * 100 / max_estado) if max_estado else 0}
                for nombre, cantidad in estados.items()
            ]
        return ctx.render.dashboard(u, grupos, pendientes, administracion, detalle)
