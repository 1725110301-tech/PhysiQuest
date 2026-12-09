-- PhysiQuest: agrega cuatro simuladores al catálogo existente.
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- La sentencia es segura para repetir: omite nombres que ya existan.

INSERT INTO practicas (nombre, puntuacion_maxima) VALUES
    ('Movimiento rectilíneo uniforme', 100),
    ('Ley de Hooke y resortes', 100),
    ('Péndulo simple', 100),
    ('Energía potencial y cinética', 100)
ON CONFLICT (nombre) DO NOTHING;
