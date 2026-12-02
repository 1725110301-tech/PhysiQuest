-- Catalogo inicial de practicas (RF-16)
INSERT INTO practicas (nombre, puntuacion_maxima) VALUES
    ('Caída libre', 100),
    ('Tiro parabólico', 100),
    ('Plano inclinado con fricción', 100);

-- Primer administrador:
-- 1) Supabase > Authentication > Users > Add user (correo + contrasena, marca "Auto confirm").
-- 2) Copia el UUID de ese usuario y ejecuta (cambia los valores):
-- INSERT INTO usuarios (auth_id, nombre, correo, rol)
-- VALUES ('UUID-DEL-USUARIO-AUTH', 'Administrador', 'admin@utec.edu.mx', 'administrador');
