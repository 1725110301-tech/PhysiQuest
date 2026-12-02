-- ============================================================
-- Laboratorio Virtual de Fisica UTEC - Esquema (Supabase / PostgreSQL)
-- Ejecutar en: Supabase > SQL Editor
-- ============================================================

CREATE TABLE usuarios (
    id_usuario SERIAL PRIMARY KEY,
    auth_id    UUID NOT NULL UNIQUE,              -- id del usuario en Supabase Authentication
    nombre     VARCHAR(100) NOT NULL,
    correo     VARCHAR(120) NOT NULL UNIQUE,      -- es el usuario de inicio de sesion
    rol        VARCHAR(20)  NOT NULL CHECK (rol IN ('administrador', 'docente', 'alumno')),
    activo     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE grupos (
    id_grupo   SERIAL PRIMARY KEY,
    id_docente INTEGER NOT NULL REFERENCES usuarios(id_usuario),
    nombre     VARCHAR(100) NOT NULL,
    codigo     CHAR(10) NOT NULL UNIQUE,
    UNIQUE (id_docente, nombre)
);

CREATE TABLE grupo_alumno (
    id_grupo  INTEGER NOT NULL REFERENCES grupos(id_grupo) ON DELETE CASCADE,
    id_alumno INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    PRIMARY KEY (id_grupo, id_alumno)
);

CREATE TABLE practicas (
    id_practica       SERIAL PRIMARY KEY,
    nombre            VARCHAR(120) NOT NULL UNIQUE,
    puntuacion_maxima INTEGER NOT NULL CHECK (puntuacion_maxima > 0)
);

CREATE TABLE asignaciones (
    id_asignacion SERIAL PRIMARY KEY,
    id_grupo      INTEGER NOT NULL REFERENCES grupos(id_grupo) ON DELETE CASCADE,
    id_practica   INTEGER NOT NULL REFERENCES practicas(id_practica),
    fecha_limite  TIMESTAMP NOT NULL,
    activa        BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (id_grupo, id_practica)
);

CREATE TABLE intentos (
    id_intento    SERIAL PRIMARY KEY,
    id_asignacion INTEGER NOT NULL REFERENCES asignaciones(id_asignacion) ON DELETE CASCADE,
    id_alumno     INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    xp            INTEGER NOT NULL CHECK (xp >= 0),
    realizado_en  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE sesiones_abiertas (
    token      TEXT NOT NULL UNIQUE,              -- JWT de Supabase Auth
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    creado_en  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE VIEW leaderboard WITH (security_invoker = true) AS
SELECT
    i.id_asignacion,
    u.id_usuario AS id_alumno,
    u.nombre     AS alumno,
    MAX(i.xp)    AS mejor_xp
FROM intentos i
JOIN usuarios u ON u.id_usuario = i.id_alumno
GROUP BY i.id_asignacion, u.id_usuario, u.nombre
ORDER BY mejor_xp DESC;

-- Seguridad: la app usa la service_role key (ignora RLS).
-- Con RLS activo y sin politicas, la anon key NO puede leer nada por la API publica.
ALTER TABLE usuarios          ENABLE ROW LEVEL SECURITY;
ALTER TABLE grupos            ENABLE ROW LEVEL SECURITY;
ALTER TABLE grupo_alumno      ENABLE ROW LEVEL SECURITY;
ALTER TABLE practicas         ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignaciones      ENABLE ROW LEVEL SECURITY;
ALTER TABLE intentos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesiones_abiertas ENABLE ROW LEVEL SECURITY;
