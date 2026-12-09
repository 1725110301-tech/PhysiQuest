# Laboratorio Virtual de Física · UTEC

Aplicación educativa para practicar caída libre, tiro parabólico, plano inclinado y cuatro simuladores adicionales de mecánica. Usa Python 3.12, web.py, Templetor, Supabase Auth/PostgreSQL, Matter.js y PixiJS. La interfaz es HTML, CSS y JavaScript vanilla.

## Preparación local

1. Instala Python 3.12 y crea un entorno virtual: `python -m venv .venv`.
2. Activa el entorno y ejecuta `pip install -r requirements.txt`.
3. Copia `.env.example` como `.env` y completa la URL, la llave service_role de Supabase y una clave aleatoria para HMAC.
4. En el editor SQL de Supabase ejecuta `sql/laboratorio_fisica.sql` y después `sql/seed_datos.sql`.
5. Crea el administrador con `python scripts/crear_admin.py`.
6. Inicia la aplicación con `python app.py 8080` y abre `http://localhost:8080`.

Si ya tienes una base en uso, revisa si hay alumnos repetidos en más de un grupo y ejecuta una sola vez `sql/perfil_invitaciones_y_grupos.sql` antes de desplegar. La migración agrega los campos del perfil y primer acceso, crea el bucket privado de fotos y aplica la regla de un grupo por alumno. Las cuentas existentes de alumno/docente deberán cambiar su contraseña una vez.

Los docentes copian el enlace desde el detalle de cada grupo. El alumno lo abre, inicia sesión, cambia la clave temporal en su primer acceso y confirma la invitación. También puede unirse con el código mientras todavía no pertenezca a un grupo.

Si la base de datos ya existe, ejecuta `sql/agregar_practicas_interactivas.sql` en Supabase > SQL Editor. Esto agrega MRU, resortes, péndulo simple y energía mecánica al catálogo sin modificar tablas ni borrar datos. Después, un administrador o docente podrá probarlas desde el catálogo y el docente asignarlas a sus grupos.

La llave service_role solo se usa en el servidor. No la pongas en el navegador ni la publiques. RLS queda activo sin políticas públicas; la aplicación accede con la llave de servidor.

## Pruebas

Ejecuta `python -m pytest -q`. Las pruebas usan dobles para no conectarse a la base de datos real.

## Despliegue en Render

- Build: `pip install -r requirements.txt`
- Start: `gunicorn app:wsgiapp`
- Define `SUPABASE_URL`, `SUPABASE_KEY`, `CLAVE_SECRETA`, `ENTORNO=produccion` y `URL_PUBLICA` (por ejemplo `https://physiquest-2pzl.onrender.com`) en el panel de Render.

## Recuperación de contraseña

`/recuperar` envía un enlace de Supabase Auth al correo de una cuenta activa y `/restablecer` guarda la nueva contraseña y cierra las sesiones abiertas. En Supabase, en *Authentication → URL Configuration*, agrega `URL_PUBLICA/restablecer` (y `http://localhost:8080/restablecer` para pruebas locales) en *Redirect URLs*. El correo integrado de Supabase solo entrega a los miembros del proyecto y tiene un límite bajo de envíos; para los alumnos configura un SMTP propio en *Authentication → Emails → SMTP Settings*.

El runtime se declara como Python 3.12. Las sesiones de web.py se mantienen en memoria: un reinicio de instancia cierra las sesiones activas y requiere que el usuario vuelva a iniciar sesión. Para producción con más de un worker se debe sustituir por un almacén compartido.

## Rutas

| Ruta | Uso | Acceso |
|---|---|---|
| `/` | Portada pública | Público |
| `/login`, `/cerrar_sesion` | Iniciar y cerrar sesión | Público / sesión |
| `/recuperar`, `/restablecer` | Recuperar la contraseña por correo | Público |
| `/dashboard`, `/usuarios` | Panel por rol y estado de cuentas | Sesión / administrador |
| `/alumnos/insertar`, `/docentes/insertar` | Crear cuentas | Administrador |
| `/grupos`, `/grupos/insertar`, `/grupos/unirse` | Listar, crear y unir grupos | Sesión según rol |
| `/grupos/ver/<id:hash>`, `/grupos/borrar/<id:hash>` | Ver o borrar grupo | Propietario / administrador |
| `/grupos/baja/<grupo:hash>/<usuario:hash>` | Dar de baja a un alumno | Docente propietario |
| `/practicas`, `/practicas/insertar` | Catálogo y alta | Sesión / administrador |
| `/asignaciones`, `/asignaciones/insertar/<grupo:hash>` | Ver y asignar prácticas | Docente / alumno según rol |
| `/asignaciones/activar/<id:hash>` | Activar práctica | Docente propietario |
| `/simulacion/<asignacion:hash>`, `/api/intentos` | Laboratorio y registro de intentos | Alumno |
| `/leaderboard/<asignacion:hash>`, `/historial` | Clasificación e historial propio | Sesión según rol |

Los cambios de datos usan POST y un token CSRF de doble envío firmado con HMAC, en una cookie `HttpOnly` y `SameSite=Lax`. Los ids de recursos en rutas y formularios están firmados con HMAC-SHA256 y tipo de entidad.

## Estructura

- `app.py`: rutas, inicio y errores generales.
- `laboratorio.py`, `seguridad.py`: configuración, auditoría y reglas transversales.
- `mvc/models/`: acceso a Supabase y reglas de datos.
- `mvc/controllers/`: acciones de cada ruta.
- `mvc/views/`: plantillas Templetor con menú por rol.
- `static/js/practicas/`: siete modelos interactivos dibujados con PixiJS y coordinados por `motor_core.js`.
- `sql/`: esquema, vista de clasificación, catálogo inicial y alta incremental de las cuatro prácticas nuevas.
- `scripts/crear_admin.py`: alta inicial de administración.

Matter.js 0.19.0 y PixiJS 7.4.2 están en `static/vendor/` para cargar las simulaciones sin CDN. El texto UTEC de la cabecera es un marcador de posición; reemplázalo por el logotipo autorizado en `static/img/`.

## Seguridad y códigos de error

RNT01 comprueba la cookie HttpOnly `lab_auth` y reconstruye al usuario desde el token vigente de `sesiones_abiertas` en rutas protegidas. RNT02 valida firma y tipo de entidad antes de consultar el modelo. RNT03 aplica rol y propiedad de grupo. RNT04 verifica pertenencia, vigencia, estado activo y XP entero dentro del máximo. Las fechas de negocio se comparan con UTC. Las salidas de las plantillas se escapan por Templetor; no se imprime la llave de servicio ni tokens completos.

| Código | Significado |
|---|---|
| `E-CSRF-01` | Solicitud con token CSRF inválido |
| `E-ADMIN-01` | Error al crear el administrador inicial |
| `E-USUARIO-01` | No se pudo cambiar el estado de una cuenta |
| `E-USUARIO-02` | Error del modelo al actualizar el estado de una cuenta |
| `E-INTENTO-03` | XP inválido o fuera del máximo |

## Decisiones tomadas

- El almacén de sesiones en memoria es suficiente para desarrollo y una instancia de Render; se invalida el acceso consultando Supabase en cada ruta privada.
- El XP se calcula en el navegador mediante error relativo entre predicción y resultado de Matter.js. El servidor comprueba que sea entero y no exceda el máximo, según RNT04.
- Se conserva el timestamp PostgreSQL sin zona del esquema pedido y se escriben valores UTC sin zona.
- La autorización docente se basa en el grupo propietario; las cuentas se desactivan de forma lógica y nunca se borran desde el panel.

## Reparto sugerido para cuatro integrantes

1. Autenticación, usuarios y seguridad.
2. Grupos, membresías y seguimiento.
3. Catálogo, asignaciones y base de datos.
4. Simulaciones, interfaz responsiva y gamificación.

## Lista de verificación de requisitos

`Implementado` indica que el flujo está presente en el código. `Pruebas automatizadas` se marca únicamente después de ejecutar pytest correctamente en un entorno con las dependencias instaladas.

| Requisito | Estado de implementación | Pruebas automatizadas |
|---|---|---|
| RF-01 a RF-06 | Implementados | Pendientes de ejecución |
| RF-07 a RF-11 | Implementados | Pendientes de ejecución |
| RF-12 a RF-20 | Implementados | Pendientes de ejecución |
| RNT01 a RNT04 | Implementados | Pendientes de ejecución |

Las pruebas del repositorio cubren la firma HMAC, CSRF, formato de contraseña y código de grupo. La cobertura de reglas de negocio Supabase y de la UI debe ampliarse con dobles y pruebas de navegador.
