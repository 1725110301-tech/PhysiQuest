"""Enrutador principal de web.py. Ejecutar:  python app.py 8080   |   Render: gunicorn app:wsgiapp"""
import logging

import web

import laboratorio  # carga .env y configura el logger
from mvc import contexto

laboratorio.validar_configuracion()

logger = logging.getLogger(__name__)
C = "mvc.controllers."

urls = (
    "/", C + "index.Index",
    "/login", C + "login.Login",
    "/cerrar_sesion", C + "cerrar_sesion.CerrarSesion",
    "/recuperar", C + "recuperar.Recuperar",
    "/restablecer", C + "recuperar.Restablecer",
    "/dashboard", C + "dashboard.Dashboard",
    "/usuarios", C + "usuarios.Usuarios",
    "/alumnos/insertar", C + "insertar_alumno.InsertarAlumno",
    "/docentes/insertar", C + "insertar_docente.InsertarDocente",
    "/grupos", C + "grupos.Grupos",
    "/grupos/insertar", C + "insertar_grupo.InsertarGrupo",
    "/grupos/unirse", C + "unirse_grupo.UnirseGrupo",
    "/invitacion/(.+)", C + "invitacion_grupo.InvitacionGrupo",
    "/perfil", C + "perfil.Perfil",
    "/perfil/foto", C + "perfil.Foto",
    "/perfil/primer-acceso", C + "perfil.PrimerAcceso",
    "/grupos/ver/(.+)", C + "ver_grupo.VerGrupo",
    "/grupos/borrar/(.+)", C + "borrar_grupo.BorrarGrupo",
    "/grupos/baja/(.+)/(.+)", C + "baja_alumno_grupo.BajaAlumnoGrupo",
    "/practicas", C + "practicas.Practicas",
    "/practicas/probar/(.+)", C + "simulacion.VistaPrevia",
    "/practicas/insertar", C + "insertar_practica.InsertarPractica",
    "/asignaciones", C + "asignaciones.Asignaciones",
    "/asignaciones/insertar/(.+)", C + "insertar_asignacion.InsertarAsignacion",
    "/asignaciones/activar/(.+)", C + "activar_asignacion.ActivarAsignacion",
    "/simulacion/(.+)", C + "simulacion.Simulacion",
    "/api/intentos", C + "api_intentos.ApiIntentos",
    "/leaderboard/(.+)", C + "leaderboard.Leaderboard",
    "/historial", C + "historial.Historial",
    "/usuarios", C + "usuarios.Usuarios",
    "/usuarios/borrar/(.+)", C + "borrar_usuario.BorrarUsuario",
)

app = web.application(urls, globals())
contexto.iniciar(app)


def _no_encontrado():
    return web.notfound(str(contexto.render.mensaje("Página no encontrada", "La ruta que buscas no existe.")))


def _error_interno():
    logger.exception("Error no controlado en %s", web.ctx.get("path"))
    return web.internalerror(str(contexto.render.mensaje("Error del servidor", "Ocurrió un problema. Inténtalo más tarde.")))


app.notfound = _no_encontrado
app.internalerror = _error_interno
wsgiapp = app.wsgifunc(web.httpserver.StaticMiddleware)
if __name__ == "__main__":
    app.run()
