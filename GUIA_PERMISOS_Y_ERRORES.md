# 🛡️ Guía de Sustentación: Matriz de Permisos, Preguntas de la Profe, Thunder Client y Errores

Esta guía reúne la **matriz oficial de permisos** de todos los endpoints de ControlLabs, **cómo probar cada caso en Thunder Client**, las **preguntas tipo sustentación basadas en esa matriz** y el **recorrido exacto de los errores en el código**.

---

## Parte 1 · Matriz Oficial de Permisos (29 Endpoints)

> **Regla base:** Todos los endpoints (excepto `/api/v1/health` y `/api/v1/auth/login`) ejecutan primero `authenticate` (`src/middlewares/auth.middleware.ts`). Si no envías token Bearer o está alterado/expirado, responden **`401 Unauthorized`**.

| Método | Endpoint | GUARDA | INSTRUCTOR | ADMIN | Respuesta esperada* | Condición / observación |
|---|---|---|---|---|:---:|---|
| `GET` | `/api/v1/health` | Público | Público | Público | `200` | Endpoint de salud; no usa autenticación |
| `POST` | `/api/v1/auth/login` | Público | Público | Público | `200` | Valida credenciales (`bcryptjs`); no requiere token |
| `GET` | `/api/v1/auth/me` | Sí | Sí | Sí | `200` | Requiere token válido; devuelve el usuario autenticado (`req.user`) |
| `POST` | `/api/v1/users` | No (`403`) | No (`403`) | Sí | `201` | Solo `ADMIN`; validación adicional en `UserService` |
| `GET` | `/api/v1/users` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN` |
| `GET` | `/api/v1/users/:id` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN` |
| `PATCH` | `/api/v1/users/:id` | Sí — solo propio perfil | Sí — solo propio perfil | Sí — cualquier usuario | `200` | `GUARDA` e `INSTRUCTOR` solo pueden editar el usuario cuyo ID coincide con el suyo; `ADMIN` puede editar cualquiera |
| `PATCH` | `/api/v1/users/:id/active` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN`; activar/desactivar usuarios |
| `PATCH` | `/api/v1/users/:id/role` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN`; cambiar el rol |
| `POST` | `/api/v1/rooms` | No (`403`) | No (`403`) | Sí | `201` | Solo `ADMIN` |
| `GET` | `/api/v1/rooms` | Sí | Sí | Sí | `200` | Cualquier usuario autenticado |
| `GET` | `/api/v1/rooms/:id` | Sí | Sí | Sí | `200` | Cualquier usuario autenticado |
| `PATCH` | `/api/v1/rooms/:id/status` | Sí | No (`403`) | Sí | `200` | `ADMIN` o `GUARDA`; cambiar estado del ambiente |
| `PATCH` | `/api/v1/rooms/:id` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN`; modificar datos del ambiente |
| `POST` | `/api/v1/equipment` | No (`403`) | No (`403`) | Sí | `201` | Solo `ADMIN` |
| `GET` | `/api/v1/equipment` | Sí | Sí | Sí | `200` | Cualquier usuario autenticado |
| `GET` | `/api/v1/equipment/:id` | Sí | Sí | Sí | `200` | Cualquier usuario autenticado |
| `PATCH` | `/api/v1/equipment/:id/status` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN` |
| `PATCH` | `/api/v1/equipment/:id/move` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN` |
| `PATCH` | `/api/v1/equipment/:id` | No (`403`) | No (`403`) | Sí | `200` | Solo `ADMIN` |
| `POST` | `/api/v1/loans` | Sí | No (`403`) | No (`403`) | `201` | Solo `GUARDA`; registra préstamo |
| `GET` | `/api/v1/loans/search` | Sí — solo propios | Sí — solo propios | Sí — todos | `200` | `GUARDA` consulta préstamos asociados a su ID; `INSTRUCTOR` los asociados a su ID; `ADMIN` consulta todos |
| `GET` | `/api/v1/loans/:id` | Sí — solo propio | Sí — solo propio | Sí — cualquiera | `200` | Control de propiedad (*ownership*) en el servicio |
| `PUT` | `/api/v1/loans/:id/accept` | No (`403`) | Sí — solo asignados | No (`403`) | `200` | Solo `INSTRUCTOR` y únicamente si el préstamo está asociado a su ID; si ya fue aceptado responde `409` |
| `POST` | `/api/v1/incidents` | Sí | Sí | Sí | `201` | Los tres roles pueden reportar novedades |
| `GET` | `/api/v1/incidents` | Sí | Sí | Sí | `200` | Los tres roles pueden consultar novedades |
| `GET` | `/api/v1/incidents/:id` | Sí | Sí | Sí | `200` | Los tres roles pueden consultar el detalle |
| `PATCH` | `/api/v1/incidents/:id/status` | Sí | No (`403`) | Sí | `200` | `ADMIN` o `GUARDA`; `INSTRUCTOR` recibe `403` |
| `GET` | `/api/v1/dashboard/summary` | No (`403`) | Sí — respuesta `501` | Sí — respuesta `501` | `501` | Solo `ADMIN` e `INSTRUCTOR` pasan autorización; el controlador aún es un esqueleto y no implementa el resumen |

*\*Los códigos `200`/`201` aplican cuando el usuario tiene permiso y los datos existen y son válidos.*

### Credenciales y UUIDs de prueba de tu base local
- **Admin:** `admin.sena@sena.edu.co` / `Sena2026*` — ID: `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`
- **Guarda:** `guarda.seguridad@sena.edu.co` / `Sena2026*` — ID: `b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22`
- **Instructor:** `instructor.ti@sena.edu.co` / `Sena2026*` — ID: `c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33`
- **Sala 301:** ID: `83248f9b-86aa-4565-a14c-212cb80eaad9`

---

## Parte 2 · Preguntas de Sustentación según la Matriz (Con Thunder Client y Código)

### Pregunta 1 · *"¿Por qué el Guarda NO puede guardar, editar ni mover equipos?"*

#### 1. Cómo mostrarlo en Thunder Client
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
   - Pon ese token en **`Auth → Bearer`** de la misma petición `POST /api/v1/equipment` y cambia `tipo` a `"MOUSE"` (o usa una sala con cupo). El **`ADMIN` sí pasa `authorize('ADMIN')`** y llega al servicio (`201` si cumple reglas, o `409` si la sala ya está en su capacidad máxima de 30 PCs).

#### 2. Qué explicas en el código
- En `src/routes/equipment.routes.ts`, las rutas de escritura (`POST /`, `PATCH /:id/status`, `PATCH /:id/move`, `PATCH /:id`) tienen **`authorize('ADMIN')`**.
- `authenticate` (`src/middlewares/auth.middleware.ts`) coloca `{ id, email, rol: 'GUARDA' }` en `req.user`.
- Luego `authorize('ADMIN')` comprueba `!['ADMIN'].includes(req.user.rol)`, responde **`403`** y hace `return;` sin llamar a `next()`.
- Además, `EquipmentService` (`src/services/equipment.service.ts`) tiene una segunda barrera en `ensureRequester(..., 'crear equipos')` que vuelve a exigir rol `ADMIN` activo en BD.

---

### Pregunta 2 · *"¿Por qué el Guarda y el Instructor NO pueden listar ni crear usuarios, pero SÍ pueden hacer `PATCH /api/v1/users/:id`?"*

#### 1. Cómo mostrarlo en Thunder Client
1. **Con token de `GUARDA`:**
   - `GET http://localhost:5000/api/v1/users` → **`403 Forbidden`** (solo `ADMIN`).
   - `POST http://localhost:5000/api/v1/users` → **`403 Forbidden`** (solo `ADMIN`).
   - `PATCH http://localhost:5000/api/v1/users/a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11` (ID del Admin) con Body `{"nombre": "Intento"}` → **`403 Forbidden`** (`"Se requiere una identidad autenticada con rol ADMIN."`).
   - `PATCH http://localhost:5000/api/v1/users/b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22` (**su propio ID**) con Body `{"nombre": "Alberto Guarda"}` → **`200 OK`**.
2. **Con token de `ADMIN`:**
   - `GET /api/v1/users` → **`200 OK`** (lista todos).
   - `PATCH /api/v1/users/b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22/active` o `/role` → **`200 OK`**.

#### 2. Qué explicas en el código
- En `src/routes/user.routes.ts`: `POST /`, `GET /`, `GET /:id`, `PATCH /:id/active` y `PATCH /:id/role` llevan `authorize('ADMIN')`.
- Pero `PATCH /:id` lleva `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')` porque en `src/services/user.service.ts` (`updateUser`):
  ```ts
  if (requesterId.toLowerCase() !== id.toLowerCase()) {
    await this.ensureAdminRequester(requesterId, requesterRole, 'editar otros usuarios');
  }
  ```
  Es decir: **si editas tu propio ID te deja pasar** (y el DTO `IUpdateUserDTO` solo permite cambiar `nombre` y `email`, nunca `rol` ni `activo`); pero **si intentas editar a otro usuario**, exige que seas `ADMIN`.

---

### Pregunta 3 · *"¿Por qué el Guarda SÍ puede cambiar el estado de una sala (`PATCH /rooms/:id/status`), pero NO crear ni editar salas (`POST /rooms`, `PATCH /rooms/:id`), mientras el Instructor recibe `403` en ambos?"*

#### 1. Cómo mostrarlo en Thunder Client
1. **Con token de `GUARDA`:**
   - `POST http://localhost:5000/api/v1/rooms` con `{"nombre":"Sala 999","bloque":"Bloque 9","capacidadPcs":20}` → **`403 Forbidden`**.
   - `PATCH http://localhost:5000/api/v1/rooms/83248f9b-86aa-4565-a14c-212cb80eaad9/status` con `{"estado": "MANTENIMIENTO"}` → **`200 OK`** *(luego regrésala a `{"estado": "OPERATIVO"}` para poder seguir prestando esa sala)*.
2. **Con token de `INSTRUCTOR`:**
   - `PATCH http://localhost:5000/api/v1/rooms/83248f9b-86aa-4565-a14c-212cb80eaad9/status` con `{"estado": "MANTENIMIENTO"}` → **`403 Forbidden`**.
   - `GET http://localhost:5000/api/v1/rooms` → **`200 OK`**.

#### 2. Qué explicas en el código
- En `src/routes/room.routes.ts`:
  - `POST /` y `PATCH /:id` tienen `authorize('ADMIN')`.
  - `PATCH /:id/status` tiene `authorize('ADMIN', 'GUARDA')` (porque el guarda en turno puede reportar/bloquear una sala en campo, mientras que solo `ADMIN` administra capacidad, nombre y bloque).
  - `GET /` y `GET /:id` solo usan `router.use(authenticate)`, así los tres roles autenticados pueden consultarlas.

---

### Pregunta 4 · *"¿Por qué solo el Guarda crea préstamos y solo el Instructor asignado los acepta? ¿Cómo se evita la suplantación y la doble aceptación?"*

#### 1. Cómo mostrarlo en Thunder Client
1. **Un `INSTRUCTOR` o `ADMIN` intenta crear préstamo:**
   - `POST http://localhost:5000/api/v1/loans` con Body `{"roomId":"83248f9b-86aa-4565-a14c-212cb80eaad9","instructorId":"c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33","numeroPc":5}` → **`403 Forbidden`** (`authorize('GUARDA')`).
2. **El `GUARDA` intenta enviar `guardaId` falso en el JSON:**
   - Si agregas `"guardaId": "otro-uuid"` en el body → **`400 Bad Request`** (`validateLoanPayload` solo permite `roomId`, `instructorId`, `numeroPc`).
   - Cuando envía los 3 campos válidos, `LoanController.createLoan` toma **`guardaId: req.user.id`** directamente del token JWT.
3. **El `GUARDA` pide más PCs de los disponibles (`999`):**
   - `POST http://localhost:5000/api/v1/loans` con `"numeroPc": 999` → **`409 Conflict`** (`"No hay suficientes computadores operativos en el ambiente."`).
4. **El `GUARDA` o `ADMIN` intenta aceptar un préstamo (`PUT /api/v1/loans/1/accept`):**
   - Responde **`403 Forbidden`** (`authorize('INSTRUCTOR')`).
5. **Un `INSTRUCTOR` diferente al asignado intenta aceptar (`PUT /api/v1/loans/1/accept`):**
   - Pasa `authorize('INSTRUCTOR')`, pero en `LoanService.acceptLoan` llama `getLoanDetail(id, { instructorId })`, ve que `loan.instructorId !== req.user.id` y lanza `DomainError('FORBIDDEN')` → **`403 Forbidden`**.
6. **El `INSTRUCTOR` asignado acepta dos veces:**
   - Primera vez → **`200 OK`** (`estado: "APROBADO_Y_FIRMADO"`).
   - Segunda vez → **`409 Conflict`** (`"El préstamo ya fue aceptado y no puede aceptarse nuevamente."`).

---

### Pregunta 5 · *"¿Por qué en `GET /loans/search` y `GET /loans/:id` el Guarda e Instructor solo ven sus préstamos y el Admin ve todos?"*

#### Qué explicas en el código
En `src/controllers/loan.controller.ts`:
```ts
const loans = await loanService.getLoans({
  roomId,
  ...(req.user?.rol === 'INSTRUCTOR' ? { instructorId: req.user.id } : {}),
  ...(req.user?.rol === 'GUARDA' ? { guardaId: req.user.id } : {})
});
```
- Si `req.user.rol === 'GUARDA'`, se filtra automáticamente por `guardaId: req.user.id`.
- Si `req.user.rol === 'INSTRUCTOR'`, se filtra automáticamente por `instructorId: req.user.id`.
- Si `req.user.rol === 'ADMIN'`, no se agrega filtro de usuario y `findAll` retorna todos los préstamos.
- En `GET /api/v1/loans/:id`, `LoanController.getLoanById` pasa el mismo objeto de pertenencia a `LoanService.getLoanDetail`, que compara `loan.instructorId !== ownership.instructorId` o `loan.guardaId !== ownership.guardaId` y responde **`403 Forbidden`** si el préstamo no es suyo.

---

### Pregunta 6 · *"¿Por qué los 3 roles pueden crear/ver incidentes, pero el Instructor recibe `403` al cambiar su estado? ¿Y qué pasa si la prioridad es `CRITICA`?"*

#### 1. Cómo mostrarlo en Thunder Client
1. **Con token de `INSTRUCTOR`:**
   - `POST http://localhost:5000/api/v1/incidents` con `{"equipmentId": "<UUID_EQUIPO>", "descripcion": "No enciende", "prioridad": "ALTA"}` → **`201 Created`**.
   - `PATCH http://localhost:5000/api/v1/incidents/1/status` con `{"estado": "EN_PROCESO"}` → **`403 Forbidden`**.
2. **Con token de `GUARDA` o `ADMIN`:**
   - `PATCH http://localhost:5000/api/v1/incidents/1/status` con `{"estado": "EN_PROCESO"}` → **`200 OK`**.
   - Si intentan pasar directo de `PENDIENTE` a `RESUELTA` → **`409 Conflict`** (la transición exige `PENDIENTE → EN_PROCESO → RESUELTA` con `solucion` obligatoria).
3. **Si el incidente se crea con `"prioridad": "CRITICA"`:**
   - `IncidentService.createIncident` (`src/services/incident.service.ts`) crea el incidente y automáticamente cambia el equipo en PostgreSQL a **`estado = 'FUERA_DE_SERVICIO'`**.

#### 2. Qué explicas en el código
- `src/routes/incident.routes.ts`: `POST /`, `GET /`, `GET /:id` tienen `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')`, mientras `PATCH /:id/status` tiene `authorize('ADMIN', 'GUARDA')`.

---

### Pregunta 7 · *"¿Por qué `GET /api/v1/dashboard/summary` da `403` al Guarda y `501` al Admin e Instructor?"*

#### 1. Cómo mostrarlo en Thunder Client
- `GET http://localhost:5000/api/v1/dashboard/summary` con token de `GUARDA` → **`403 Forbidden`**.
- `GET http://localhost:5000/api/v1/dashboard/summary` con token de `ADMIN` o `INSTRUCTOR` → **`501 Not Implemented`** (`"El resumen del dashboard todavía no está implementado."`).

#### 2. Qué explicas en el código
- En `src/routes/dashboard.routes.ts`, el middleware `authorize('ADMIN', 'INSTRUCTOR')` corre **antes** que `DashboardController.getSummary`.
- Por eso el `GUARDA` es rechazado con **`403`**, mientras que `ADMIN` e `INSTRUCTOR` sí tienen permiso de acceso y alcanzan el controlador esqueleto (`501`).

---

### Pregunta 8 · *"¿Por qué `/health` y `/auth/login` responden sin token, pero cualquier otra ruta sin token o con token alterado responde `401`?"*

- En `src/app.ts`, `app.get('/api/v1/health', ...)` se registra antes de las rutas protegidas y sin `authenticate`.
- En `src/routes/auth.routes.ts`, `POST /login` solo usa `validateLoginPayload` (si no, nadie podría iniciar sesión por primera vez), mientras `GET /me` sí usa `authenticate`.
- En los routers de `users`, `rooms`, `equipment`, `loans`, `incidents` y `dashboard`, todos tienen `router.use(authenticate)` al inicio; si falta el header `Authorization: Bearer ...` o `verifyAccessToken()` falla por firma alterada o expiración (`900s`), `authenticate` responde **`401 Unauthorized`**.

---

## Parte 3 · Cómo Viaja y Llega un Error en el Código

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

### Los 2 caminos de un error
1. **Directo en Middleware (sin `throw`):** `authenticate` (`401`), `authorize` (`403`), `validate*` (`400`) y el manejador `404` final en `src/app.ts` responden `res.status(...).json(...)` y `return;`.
2. **Excepción que viaja a `globalErrorHandler` (`src/middlewares/errorHandler.middleware.ts`):**
   - Los servicios lanzan `throw new DomainError(codigo, mensaje)` (`src/errors/domain.error.ts`).
   - Los repositorios Prisma convierten `P2002` (duplicado) → `CONFLICT` (`409`), `P2003`/`P2004` (FK/check) → `VALIDATION_ERROR` (`400`), `P2025` (no existe) → `null` (`NOT_FOUND` `404` en servicio).
   - Express 5 (y `try/catch { next(error); }`) pasa el error al middleware final de 4 parámetros `globalErrorHandler(err, _req, res, next)`, que traduce:
     - `VALIDATION_ERROR → 400`
     - `UNAUTHORIZED → 401`
     - `FORBIDDEN → 403`
     - `NOT_FOUND → 404`
     - `CONFLICT → 409`
     - `entity.parse.failed` (JSON roto) → `400`
     - Error inesperado → `console.error(err)` en servidor y `500` genérico al cliente sin exponer detalles internos.
