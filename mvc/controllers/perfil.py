import web

import seguridad
from mvc import contexto as ctx
from mvc.models import model_grupos, model_usuarios

_ROLES = ("alumno", "docente")
_MAX_FOTO = 3 * 1024 * 1024


def _datos(u):
    perfil = model_usuarios.por_id(u["id_usuario"])
    grupos = (model_grupos.listar_alumno(u["id_usuario"]) if u["rol"] == "alumno"
              else model_grupos.listar_docente(u["id_usuario"]))
    foto_url = model_usuarios.url_foto_perfil(perfil.get("foto_path")) if perfil else None
    return perfil, grupos, foto_url


class Perfil:
    def GET(self):
        u = seguridad.exigir(ctx.session, *_ROLES)
        perfil, grupos, foto_url = _datos(u)
        return ctx.render.perfil(u, perfil, grupos, foto_url, "")

    def POST(self):
        u = seguridad.exigir(ctx.session, *_ROLES)
        d = web.input(nombre="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        nombre = d.nombre.strip()
        if not nombre or len(nombre) > 100:
            perfil, grupos, foto_url = _datos(u)
            return ctx.render.perfil(u, perfil, grupos, foto_url, "El nombre debe tener entre 1 y 100 caracteres.")
        if not model_usuarios.actualizar_perfil(u["id_usuario"], nombre):
            perfil, grupos, foto_url = _datos(u)
            return ctx.render.perfil(u, perfil, grupos, foto_url, "No se pudo guardar el perfil. Inténtalo otra vez.")
        ctx.session["nombre"] = nombre
        ctx.avisar("Perfil actualizado")
        raise web.seeother("/perfil")


class Foto:
    def POST(self):
        u = seguridad.exigir(ctx.session, *_ROLES)
        d = web.input(foto={}, csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        archivo = d.foto
        nombre = getattr(archivo, "filename", "")
        contenido = getattr(archivo, "raw", None)
        if contenido is None:
            contenido = getattr(archivo, "value", b"")
        if isinstance(contenido, str):
            contenido = contenido.encode("latin-1", errors="ignore")        
        if not nombre or not contenido:
            ctx.avisar("Selecciona una foto antes de guardar", "error")
            raise web.seeother("/perfil")
        if len(contenido) > _MAX_FOTO:
            ctx.avisar("La foto debe pesar 3 MB o menos", "error")
            raise web.seeother("/perfil")
        formatos = (
            (contenido.startswith(b"\xff\xd8\xff"), "jpg", "image/jpeg"),
            (contenido.startswith(b"\x89PNG\r\n\x1a\n"), "png", "image/png"),
            (contenido.startswith(b"RIFF") and contenido[8:12] == b"WEBP", "webp", "image/webp"),
        )
        formato = next((f for valido, *f in formatos if valido), None)
        if not formato:
            ctx.avisar("Usa una imagen JPG, PNG o WebP válida", "error")
        elif not model_usuarios.subir_foto_perfil(u["id_usuario"], contenido, *formato):
            ctx.avisar("No se pudo guardar la foto. Inténtalo de nuevo", "error")
        else:
            ctx.avisar("Foto de perfil actualizada")
        raise web.seeother("/perfil")


class PrimerAcceso:
    def GET(self):
        u = seguridad.exigir(ctx.session, *_ROLES)
        perfil = model_usuarios.por_id(u["id_usuario"])
        if not perfil.get("cambio_password_pendiente"):
            raise web.seeother("/perfil")
        return ctx.render.primer_acceso(u, "")

    def POST(self):
        u = seguridad.exigir(ctx.session, *_ROLES)
        d = web.input(password="", confirmar="", csrf="")
        seguridad.exigir_csrf(ctx.session, d.csrf)
        if len(d.password) < 10 or len(d.password) > 72:
            return ctx.render.primer_acceso(u, "La contraseña debe tener entre 10 y 72 caracteres.")
        if d.password != d.confirmar:
            return ctx.render.primer_acceso(u, "Las contraseñas no coinciden.")
        perfil = model_usuarios.por_id(u["id_usuario"])
        if not perfil or not perfil.get("cambio_password_pendiente"):
            raise web.seeother("/perfil")
        if not model_usuarios.completar_cambio_inicial(u["id_usuario"], perfil["auth_id"], d.password):
            return ctx.render.primer_acceso(u, "No se pudo guardar la contraseña. Inténtalo de nuevo.")
        ctx.avisar("Contraseña actualizada. Ya puedes usar tu cuenta.")
        invitacion = ctx.session.pop("invitacion_pendiente", None)
        raise web.seeother(f"/invitacion/{invitacion}" if invitacion else "/perfil")
