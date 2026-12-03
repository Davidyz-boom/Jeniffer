# 🛡️ Guía Detallada: Matriz de Permisos, Preguntas de Sustentación y Recorrido de Errores

Esta guía explica **exactamente qué puede y no puede hacer cada rol en todos los endpoints reales de ControlLabs**, **cómo demostrar cada caso en Thunder Client** y **qué mostrar en el código cuando la profe pregunte**.

---

## Parte 1 · Matriz Completa de Permisos por Endpoint

> Todos los endpoints protegidos pasan primero por **`authenticate`** (`src/middlewares/auth.middleware.ts`). Si no envías token o envías un token alterado/expirado, la respuesta siempre es **`401 Unauthorized`**. Si el token es válido pero tu rol o propiedad no tienen permiso, la respuesta es **`403 Forbidden`**.

| Método | Endpoint | `GUARDA` | `INSTRUCTOR` | `ADMIN` | Respuesta esperada (autorizado) | Condición / observación |
|---|---|---|---|---|:---:|---|
| `GET` | `/api/v1/health` | Público | Público | Público | **200** | Endpoint de salud; no usa autenticación |
| `POST` | `/api/v1/auth/login` | Público | Público | Público | **200** | Valida credenciales (`bcryptjs`); no requiere token |
| `GET` | `/api/v1/auth/me` | Sí | Sí | Sí | **200** | Requiere token válido; devuelve `req.user` |
| `POST` | `/api/v1/users` | No (`403`) | No (`403`) | Sí | **201** | Solo `ADMIN`; validación adicional en `UserService` |
| `GET` | `/api/v1/users` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN` |
| `GET` | `/api/v1/users/:id` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN` |
| `PATCH` | `/api/v1/users/:id` | Sí — solo propio perfil | Sí — solo propio perfil | Sí — cualquier usuario | **200** | `GUARDA` e `INSTRUCTOR` solo editan su propio ID (`403` si es otro); `ADMIN` edita cualquiera |
| `PATCH` | `/api/v1/users/:id/active` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN`; activar/desactivar usuarios |
| `PATCH` | `/api/v1/users/:id/role` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN`; cambiar el rol |
| `POST` | `/api/v1/rooms` | No (`403`) | No (`403`) | Sí | **201** | Solo `ADMIN` |
| `GET` | `/api/v1/rooms` | Sí | Sí | Sí | **200** | Cualquier usuario autenticado |
| `GET` | `/api/v1/rooms/:id` | Sí | Sí | Sí | **200** | Cualquier usuario autenticado |
| `PATCH` | `/api/v1/rooms/:id/status` | Sí | No (`403`) | Sí | **200** | `ADMIN` o `GUARDA`; cambiar estado del ambiente |
| `PATCH` | `/api/v1/rooms/:id` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN`; modificar datos del ambiente |
| `POST` | `/api/v1/equipment` | No (`403`) | No (`403`) | Sí | **201** | Solo `ADMIN` |
| `GET` | `/api/v1/equipment` | Sí | Sí | Sí | **200** | Cualquier usuario autenticado |
| `GET` | `/api/v1/equipment/:id` | Sí | Sí | Sí | **200** | Cualquier usuario autenticado |
| `PATCH` | `/api/v1/equipment/:id/status` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN` |
| `PATCH` | `/api/v1/equipment/:id/move` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN` |
| `PATCH` | `/api/v1/equipment/:id` | No (`403`) | No (`403`) | Sí | **200** | Solo `ADMIN` |
| `POST` | `/api/v1/loans` | Sí | No (`403`) | No (`403`) | **201** | Solo `GUARDA`; registra préstamo |
| `GET` | `/api/v1/loans/search` | Sí — solo propios | Sí — solo propios | Sí — todos | **200** | `GUARDA` consulta sus entregas; `INSTRUCTOR` sus asignados; `ADMIN` todos |
| `GET` | `/api/v1/loans/:id` | Sí — solo propio | Sí — solo propio | Sí — cualquiera | **200** | Control de propiedad (*ownership*) en `LoanService` |
| `PUT` | `/api/v1/loans/:id/accept` | No (`403`) | Sí — solo asignados | No (`403`) | **200** | Solo `INSTRUCTOR` dueño del préstamo; si ya fue aceptado responde `409` |
| `POST` | `/api/v1/incidents` | Sí | Sí | Sí | **201** | Los tres roles pueden reportar novedades |
| `GET` | `/api/v1/incidents` | Sí | Sí | Sí | **200** | Los tres roles pueden consultar novedades |
| `GET` | `/api/v1/incidents/:id` | Sí | Sí | Sí | **200** | Los tres roles pueden consultar el detalle |
| `PATCH` | `/api/v1/incidents/:id/status` | Sí | No (`403`) | Sí | **200** | `ADMIN` o `GUARDA`; `INSTRUCTOR` recibe `403` |
| `GET` | `/api/v1/dashboard/summary` | No (`403`) | Sí — respuesta `501` | Sí — respuesta `501` | **501** | Solo `ADMIN` e `INSTRUCTOR` pasan autorización; controlador esqueleto |

---

## Parte 2 · Pregunta Típica en Thunder Client: *"¿Por qué el Guarda NO puede guardar equipos?"*

### 1. Cómo mostrarlo en Thunder Client
1. **Inicia sesión como Guarda:**
   - `POST http://localhost:5000/api/v1/auth/login`
   - Body JSON: `{"email": "guarda.seguridad@sena.edu.co", "password": "Sena2026*"}`
   - Copia el texto de `accessToken` (solo desde `eyJ...` hasta el final, **sin** `"accessToken": "`).
2. **Intenta crear un equipo como Guarda:**
   - `POST http://localhost:5000/api/v1/equipment`
   - Pestaña **`Auth → Bearer`**: pega el token del Guarda.
   - Pestaña **`Body → JSON`**:
     ```json
     {
       "placaSena": "SENA-PC-TEST-1",
       "codigoActivo": "ACT-PC-TEST-1",
       "tipo": "COMPUTADOR",
       "roomId": "83248f9b-86aa-4565-a14c-212cb80eaad9"
     }
     ```
   - Pulsa **`Send`** → Thunder Client responde:
     - **Status:** **`403 Forbidden`**
     - **JSON:**
       ```json
       {
         "success": false,
         "error": "No tienes permiso para realizar esta acción."
       }
       ```
3. **Compáralo con el Administrador:**
   - Haz login con `admin.sena@sena.edu.co` / `Sena2026*`.
   - Pon ese token en **`Auth → Bearer`** de la misma petición `POST /api/v1/equipment` y cambia `roomId` por una sala que tenga cupo o un tipo como `MOUSE`. El **`ADMIN` sí pasa `authorize('ADMIN')`** y llega al servicio (`201` si cumple reglas, o `409` si la sala ya está en su capacidad máxima de 30 PCs).

### 2. Qué le muestras a la profe en el código
1. **`src/routes/equipment.routes.ts`:**
   ```ts
   router.use(authenticate);
   router.post('/', authorize('ADMIN'), validateEquipmentPayload, EquipmentController.createEquipment);
   ```
2. **`src/middlewares/auth.middleware.ts`:**
   - Primero `authenticate` lee el JWT y deja en `req.user` el rol `'GUARDA'`.
   - Luego `authorize('ADMIN')` evalúa `!['ADMIN'].includes('GUARDA')` (`true`), responde **`403`** y hace `return;`. No llama a `next()`, así que el controlador nunca se ejecuta.
3. **Doble barrera en el Servicio (`src/services/equipment.service.ts`):** `EquipmentService.createEquipment` también llama a `ensureRequester(requesterId, requesterRole, 'crear equipos')` para validar en base de datos que el usuario exista, esté activo y sea `'ADMIN'`.

---

## Parte 3 · Banco de Preguntas por Módulo (Basado en la Matriz de Permisos)

### 🔹 A. Preguntas sobre Autenticación (`/health`, `/auth/login`, `/auth/me`)

1. **P: "¿Por qué `/health` y `/auth/login` responden `200` sin token, pero `/auth/me` devuelve `401`?"**
   - **En Thunder Client:** `GET http://localhost:5000/api/v1/auth/me` con `Auth → None` → **`401 Unauthorized`**. Con `Auth → Bearer` (token válido) → **`200 OK`**.
   - **En el código:** En `src/app.ts`, `/api/v1/health` está montado sin middleware de auth. En `src/routes/auth.routes.ts`, `/login` solo lleva `validateLoginPayload`, mientras que `/me` lleva `authenticate` antes de `AuthController.me`.

2. **P: "¿Qué pasa si alguien envía una contraseña de más de 72 bytes o un email mal escrito en `/login`?"**
   - **En Thunder Client:** `POST /api/v1/auth/login` con `{"email":"malo","password":""}` → **`400 Bad Request`** (`VALIDATION_ERROR`).
   - **En el código:** `validateLoginPayload` (`src/middlewares/validateAuth.middleware.ts`) valida formato de email y longitud entre 1 y 72 bytes (porque `bcrypt` ignora caracteres más allá del byte 72) antes de llamar a `AuthController.login`.

3. **P: "¿Por qué cuando falla el correo o la contraseña el sistema responde el mismo mensaje?"**
   - **En Thunder Client:** `POST /api/v1/auth/login` con correo inexistente o contraseña incorrecta → **`401 Unauthorized`**: `"Correo o contraseña incorrectos."`.
   - **En el código:** `AuthService.login` (`src/services/auth.service.ts`) evalúa `if (!user || !user.activo || !passwordMatches)` en una sola condición y lanza `DomainError('UNAUTHORIZED', ...)` para no revelar qué correos existen en PostgreSQL.

---

### 🔹 B. Preguntas sobre Usuarios (`/api/v1/users`)

4. **P: "¿Por qué el Guarda o el Instructor NO pueden crear, listar, activar ni cambiar el rol de un usuario?"**
   - **En Thunder Client:** Con token de `GUARDA` o `INSTRUCTOR`, envía `POST /api/v1/users`, `GET /api/v1/users`, `PATCH /api/v1/users/<ID>/active` o `PATCH /api/v1/users/<ID>/role` → todos responden **`403 Forbidden`**. Con token de `ADMIN` → **`201` / `200`**.
   - **En el código:** `src/routes/user.routes.ts` protege esas rutas con `authorize('ADMIN')`, y además `UserService` (`src/services/user.service.ts`) vuelve a comprobar en `ensureAdminRequester(...)` que el solicitante en BD esté activo y sea `'ADMIN'`.

5. **P: "¿Cómo funciona que un Guarda o Instructor sí pueda editar su propio perfil (`PATCH /users/:id`), pero le dé `403` si intenta editar el de otro?"**
   - **En Thunder Client:**
     - Con token de `GUARDA` (`id = b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22`):
       - `PATCH http://localhost:5000/api/v1/users/b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22` con `{"nombre": "Alberto Guarda"}` → **`200 OK`**.
       - `PATCH http://localhost:5000/api/v1/users/c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33` (ID de Diana) con `{"nombre": "Cambio"}` → **`403 Forbidden`**.
   - **En el código:** En `src/routes/user.routes.ts`, `PATCH /:id` permite `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')`. Luego `UserController.updateUser` envía `req.user?.id` y `req.user?.rol` a `UserService.updateUser(...)`, donde si `requesterId.toLowerCase() !== id.toLowerCase()`, ejecuta `await this.ensureAdminRequester(...)` y lanza `DomainError('FORBIDDEN', ...)`.
   - **Extra importante:** El `DTO` de `PATCH /:id` (`validateUserUpdatePayload`) **solo acepta `nombre` y `email`**, así que ningún usuario puede enviarse `"rol": "ADMIN"` por ese endpoint (recibiría `400`).

---

### 🔹 C. Preguntas sobre Ambientes / Salas (`/api/v1/rooms`)

6. **P: "¿Quién puede consultar las salas y quién puede crearlas o modificarlas?"**
   - **En Thunder Client:**
     - `GET /api/v1/rooms` o `GET /api/v1/rooms/<ID>` con token de `GUARDA`, `INSTRUCTOR` o `ADMIN` → **`200 OK`**.
     - `POST /api/v1/rooms` o `PATCH /api/v1/rooms/<ID>` con token de `GUARDA` o `INSTRUCTOR` → **`403 Forbidden`**; con token de `ADMIN` → **`201` / `200`**.
   - **En el código:** `src/routes/room.routes.ts` usa `router.use(authenticate)` para exigir login en todas las rutas de `/rooms`, deja `GET` libre para todo usuario autenticado y exige `authorize('ADMIN')` en `POST /` y `PATCH /:id`.

7. **P: "¿Por qué el Guarda SÍ puede cambiar el estado de una sala (`PATCH /rooms/:id/status`), pero el Instructor NO?"**
   - **En Thunder Client:** `PATCH http://localhost:5000/api/v1/rooms/<ID>/status` con `{"estado": "MANTENIMIENTO"}`:
     - Con token de `GUARDA` o `ADMIN` → **`200 OK`**.
     - Con token de `INSTRUCTOR` → **`403 Forbidden`**.
   - **En el código:** En `src/routes/room.routes.ts` la ruta tiene `authorize('ADMIN', 'GUARDA')` y `RoomService.updateRoomStatus` valida `['ADMIN', 'GUARDA']`. *(En la operación física del SENA, el guarda y el administrador reportan/cambian disponibilidad de llaves y ambientes)*.

8. **P: "¿Qué pasa si el Administrador intenta bajar `capacidadPcs` de la Sala 301 a `5`?"**
   - **En Thunder Client:** `PATCH /api/v1/rooms/<ID_SALA_301>` con token de `ADMIN` y `{"capacidadPcs": 5}` → **`409 Conflict`** (`"No se puede reducir la capacidad por debajo de los 30 computadores instalados."`).
   - **En el código:** `RoomService.updateRoom` (`src/services/room.service.ts`) consulta `equipmentRepository.countByRoomAndType(id, 'COMPUTADOR')` y lanza `DomainError('CONFLICT', ...)` si la nueva capacidad es menor a los PCs ya instalados.

---

### 🔹 D. Preguntas sobre Equipos (`/api/v1/equipment`)

9. **P: "¿Por qué el Guarda NO puede crear, editar, cambiar estado ni mover equipos (`POST`, `PATCH`), pero sí consultarlos (`GET`)?"**
   - **En Thunder Client:**
     - `GET /api/v1/equipment` con token de `GUARDA` → **`200 OK`** (para verificar qué equipos hay en el salón).
     - `POST /api/v1/equipment`, `PATCH /api/v1/equipment/<ID>`, `PATCH /api/v1/equipment/<ID>/status`, `PATCH /api/v1/equipment/<ID>/move` con token de `GUARDA` o `INSTRUCTOR` → **`403 Forbidden`**. Con token de `ADMIN` → **`201` / `200`**.
   - **En el código:** En `src/routes/equipment.routes.ts`, las rutas de consulta solo requieren `authenticate`, mientras que todas las rutas de escritura llevan `authorize('ADMIN')`.

10. **P: "¿Qué errores de negocio puede devolver `/equipment` incluso siendo `ADMIN`?"**
    - **`409 Conflict`** si la `placaSena` o el `codigoActivo` ya existen (`EquipmentService.createEquipment`).
    - **`409 Conflict`** si el ambiente destino está en `MANTENIMIENTO` o `INACTIVO`, o si ya alcanzó su `capacidadPcs` (`ensureAvailableRoom`).
    - **`409 Conflict`** si intenta mover o cambiar estado de un equipo en una sala que tiene un préstamo `APROBADO_Y_FIRMADO` vigente (`ensureNoApprovedLoan`), o si el equipo está `FUERA_DE_SERVICIO` (`moveEquipment`).

---

### 🔹 E. Preguntas sobre Préstamos (`/api/v1/loans`)

11. **P: "¿Por qué ni el Administrador ni el Instructor pueden crear un préstamo (`POST /api/v1/loans`)?"**
    - **En Thunder Client:** `POST /api/v1/loans` con token de `INSTRUCTOR` o `ADMIN` → **`403 Forbidden`**. Solo con token de `GUARDA` → **`201 Created`**.
    - **En el código:** `src/routes/loan.routes.ts` tiene `authorize('GUARDA')`. Además, `LoanController.createLoan` ignora cualquier `guardaId` del body y lo asigna automáticamente desde `req.user.id`.

12. **P: "¿Qué diferencia hay al consultar `GET /api/v1/loans/search` o `GET /api/v1/loans/:id` según el rol?"**
    - **En Thunder Client:**
      - `ADMIN` en `/loans/search` ve **todos** los préstamos y en `/loans/:id` puede ver cualquiera.
      - `GUARDA` solo ve los que tienen su `guardaId`; si pide `/loans/:id` de otro guarda → **`403 Forbidden`**.
      - `INSTRUCTOR` solo ve los asignados a su `instructorId`; si pide `/loans/:id` de otro instructor → **`403 Forbidden`**.
    - **En el código:** `LoanController.getLoansByFilter` y `LoanController.getLoanById` pasan `instructorId: req.user.id` o `guardaId: req.user.id` según `req.user.rol`, y `LoanService.getLoanDetail` valida ownership lanzando `DomainError('FORBIDDEN', ...)`.

13. **P: "¿Por qué el Guarda y el Admin no pueden aceptar un préstamo, y qué pasa si otro Instructor intenta aceptarlo o si se acepta dos veces?"**
    - **En Thunder Client (`PUT /api/v1/loans/<ID>/accept`):**
      - Token de `GUARDA` o `ADMIN` → **`403 Forbidden`** (por `authorize('INSTRUCTOR')` en `loan.routes.ts`).
      - Token de **otro `INSTRUCTOR`** distinto al `instructorId` del préstamo → **`403 Forbidden`** (por `getLoanDetail(id, { instructorId })` dentro de `LoanService.acceptLoan`).
      - Token del **Instructor asignado** la 1ra vez → **`200 OK`** (`estado: "APROBADO_Y_FIRMADO"`).
      - Token del **Instructor asignado** la 2da vez → **`409 Conflict`** (`"El préstamo ya fue aceptado y no puede aceptarse nuevamente."`).

14. **P: "¿Qué pasa si el Guarda pide más computadores de los que tiene operativos la sala (ej. `numeroPc: 999`) o la sala está en mantenimiento?"**
    - **En Thunder Client:** `POST /api/v1/loans` con token de `GUARDA` y `numeroPc: 999` → **`409 Conflict`** (`"No hay suficientes computadores operativos en el ambiente."`).
    - **En el código:** `LoanService.createLoan` verifica `room.estado === 'OPERATIVO'` y cuenta los equipos con `tipo: 'COMPUTADOR'` y `estado: 'OPERATIVO'`; si son menores a `input.numeroPc`, lanza `DomainError('CONFLICT', ...)`.

---

### 🔹 F. Preguntas sobre Novedades / Incidentes (`/api/v1/incidents`)

15. **P: "¿Quién puede reportar o ver incidentes y quién puede cambiar su estado?"**
    - **En Thunder Client:**
      - `POST /api/v1/incidents`, `GET /api/v1/incidents`, `GET /api/v1/incidents/:id`: los 3 roles (`GUARDA`, `INSTRUCTOR`, `ADMIN`) reciben **`201` / `200`**.
      - `PATCH /api/v1/incidents/:id/status`: `ADMIN` y `GUARDA` pasan (**`200`** si la transición es válida), pero **`INSTRUCTOR` recibe `403 Forbidden`**.
    - **En el código:** En `src/routes/incident.routes.ts`, `POST` y `GET` tienen `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')`, y `PATCH /:id/status` tiene `authorize('ADMIN', 'GUARDA')`.

16. **P: "¿Qué pasa automáticamente cuando se reporta un incidente con prioridad `CRITICA`, o cuando se intenta resolver sin `solucion`?"**
    - Si `prioridad === 'CRITICA'`, `IncidentService.createIncident` crea el incidente y automáticamente actualiza el equipo a **`FUERA_DE_SERVICIO`** en PostgreSQL.
    - Para pasar de `PENDIENTE` → `EN_PROCESO` → `RESUELTA`, el servicio exige cumplir la máquina de estados; si intentas pasar directo de `PENDIENTE` a `RESUELTA` responde **`409 Conflict`**, y si pasas a `RESUELTA` sin enviar `"solucion"` responde **`400 Bad Request`**.

---

### 🔹 G. Pregunta sobre el Dashboard (`GET /api/v1/dashboard/summary`)

17. **P: "¿Por qué al consultar `/api/v1/dashboard/summary` el Guarda recibe `403`, pero el Instructor y el Admin reciben `501`?"**
    - **En Thunder Client:**
      - Con token de `GUARDA` → **`403 Forbidden`** (`"No tienes permiso para realizar esta acción."`).
      - Con token de `INSTRUCTOR` o `ADMIN` → **`501 Not Implemented`** (`"El resumen del dashboard todavía no está implementado."`).
    - **En el código:** `src/routes/dashboard.routes.ts` ejecuta primero `authenticate` y luego `authorize('ADMIN', 'INSTRUCTOR')`. Al `GUARDA` lo detiene `authorize` con `403` antes de llegar al controlador; el `ADMIN` y el `INSTRUCTOR` sí tienen permiso y entran a `DashboardController.getSummary`, que aún es un esqueleto con respuesta `501`.

---

## Parte 4 · ¿Cómo Viaja y Llega un Error en el Código?

```text
PETICIÓN HTTP
   │
   ▼
[requestLogger] ──▶ [express.json()] ──(JSON malformado)───────────────────────┐
   │                                                                           │
   ▼                                                                           │
[Router /api/v1/*]                                                             │
   ├──▶ [authenticate] ──(sin token / token alterado o expirado)──▶ 401        │
   ├──▶ [authorize]    ──(rol no permitido)──────────────────────▶ 403        │
   ├──▶ [validate*]    ──(DTO, :id o ?query inválido)────────────▶ 400        │
   │                                                                           │
   ▼                                                                           │
[Controller] ──▶ [Service] ──▶ [PrismaRepository]                              │
   │                  │                │                                       │
   │     throw new DomainError(...)   (P2002->409, P2003->400, P2025->404)     │
   │                  │                │                                       │
   └────── next(error) / rechazo async (Express 5) ────────────────────────────┤
                                                                               ▼
                                                       [globalErrorHandler(err, req, res, next)]
                                                                       │
                                                                       ▼
                                                       JSON (400 / 401 / 403 / 404 / 409 / 500)
```

### Dos caminos de respuesta de error

1. **Directo en el Middleware (sin `throw`):**  
   `authenticate` (`401`), `authorize` (`403`), `validate*` (`400`) y el middleware 404 final en `src/app.ts` responden inmediatamente con `res.status(...).json(...)` y `return;`. No llaman a `next()`, así que nunca llegan al controlador ni al servicio.
2. **Lanzado como `DomainError` o error de Prisma → `globalErrorHandler`:**
   - **En los Servicios:** lanzan `throw new DomainError(code, message)` (`src/errors/domain.error.ts`).
   - **En los Repositorios Prisma:** capturan códigos conocidos de PostgreSQL/Prisma:
     - `P2002` (duplicado único: email, placa SENA, código de activo, nombre de sala) → `DomainError('CONFLICT', ...)` (**`409`**).
     - `P2003` / `P2004` (clave foránea inexistente o `CHECK` violado) → `DomainError('VALIDATION_ERROR', ...)` (**`400`**).
     - `P2025` (no encontrado al actualizar) → devuelve `null` y el servicio lanza `DomainError('NOT_FOUND', ...)` (**`404`**).
   - **En `globalErrorHandler` (`src/middlewares/errorHandler.middleware.ts`):**
     ```ts
     const domainErrorStatus: Record<DomainError['code'], number> = {
       VALIDATION_ERROR: 400,
       UNAUTHORIZED: 401,
       FORBIDDEN: 403,
       NOT_FOUND: 404,
       CONFLICT: 409
     };
     ```
     Traduce `DomainError` al código HTTP correspondiente, convierte `entity.parse.failed` (JSON roto) en `400`, y cualquier otro error inesperado lo registra internamente con `console.error(err)` devolviendo **`500`** genérico sin exponer stack trace.
