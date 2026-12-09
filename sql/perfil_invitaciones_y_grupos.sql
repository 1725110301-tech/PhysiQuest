-- PhysiQuest: perfil, cambio de contraseña inicial e invitaciones.
-- Ejecutar UNA vez en Supabase > SQL Editor antes de desplegar el código.
DO $$
DECLARE
    ya_existia_bandera BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'usuarios'
          AND column_name = 'cambio_password_pendiente'
    ) INTO ya_existia_bandera;

    ALTER TABLE public.usuarios
        ADD COLUMN IF NOT EXISTS foto_path TEXT,
        ADD COLUMN IF NOT EXISTS cambio_password_pendiente BOOLEAN NOT NULL DEFAULT FALSE;

    IF NOT ya_existia_bandera THEN
        EXECUTE 'UPDATE public.usuarios SET cambio_password_pendiente = TRUE WHERE rol IN (''alumno'', ''docente'')';
    END IF;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('profile-photos', 'profile-photos', FALSE, 3145728,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
    public = FALSE,
    file_size_limit = 3145728,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DO $$
BEGIN
    IF EXISTS (
        SELECT id_alumno FROM public.grupo_alumno GROUP BY id_alumno HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Hay alumnos en más de un grupo. Quita las membresías duplicadas desde el panel docente y vuelve a ejecutar esta migración.';
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS grupo_alumno_un_solo_grupo_por_alumno
    ON public.grupo_alumno (id_alumno);
