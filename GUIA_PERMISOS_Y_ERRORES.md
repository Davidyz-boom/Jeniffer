# 🛡️ Guía Detallada: Permisos (RBAC), Reglas de Negocio y Recorrido de Errores

Esta guía explica **exactamente qué puede y qué no puede hacer cada rol en todos los módulos reales de ControlLabs** (`auth`, `users`, `rooms`, `equipment`, `loans`, `incidents`, `dashboard`), **por qué aparece cada error en Thunder Client** y **cómo viaja el error por el código**.

---

## Parte 1 · Matriz Real de Permisos por Módulo y Rol

Todos los endpoints (excepto `/api/v1/health` y `/api/v1/auth/login`) pasan primero por **`authenticate`** (`src/middlewares/auth.middleware.ts`), así que sin token o con token alterado siempre responden **`401 Unauthorized`**.

| Módulo / Endpoint | `GUARDA` | `INSTRUCTOR` | `ADMIN` | Qué valida en el código |
|---|:---:|:---:|:---:|---|
| **`/api/v1/auth`** | | | | |
| `POST /login` | ✅ `200` | ✅ `200` | ✅ `200` | Público (`validateLoginPayload` + `AuthService.login`) |
| `GET /me` | ✅ `200` | ✅ `200` | ✅ `200` | `authenticate` (devuelve `req.user`) |
| **`/api/v1/users` (`user.routes.ts`)** | | | | |
| `POST /` (crear usuario) | ❌ **`403`** | ❌ **`403`** | ✅ `201` | `authorize('ADMIN')` + `UserService.createUser` |
| `GET /` y `GET /:id` | ❌ **`403`** | ❌ **`403`** | ✅ `200` | `authorize('ADMIN')` |
| `PATCH /:id` (editar perfil) | ✅ Solo su ID (`403` si es otro) | ✅ Solo su ID (`403` si es otro) | ✅ Cualquiera | `UserService.updateUser` valida `requesterId !== id` |
| `PATCH /:id/active` y `PATCH /:id/role` | ❌ **`403`** | ❌ **`403`** | ✅ `200` | `authorize('ADMIN')` + `UserService.ensureAdminRequester` |
| **`/api/v1/rooms` (`room.routes.ts`)** | | | | |
| `GET /` y `GET /:id` | ✅ `200` | ✅ `200` | ✅ `200` | `authenticate` (cualquier rol logueado consulta) |
| `POST /` y `PATCH /:id` | ❌ **`403`** | ❌ **`403`** | ✅ `201`/`200` | `authorize('ADMIN')` + `RoomService.ensureRequester` |
| `PATCH /:id/status` | ✅ `200` | ❌ **`403`** | ✅ `200` | `authorize('ADMIN', 'GUARDA')` |
| **`/api/v1/equipment` (`equipment.routes.ts`)** | | | | |
| `GET /` y `GET /:id` | ✅ `200` | ✅ `200` | ✅ `200` | `authenticate` (cualquier rol logueado consulta) |
| `POST /` (crear equipo) | ❌ **`403`** | ❌ **`403`** | ✅ `201` | `authorize('ADMIN')` + `EquipmentService` |
| `PATCH /:id`, `/:id/status`, `/:id/move` | ❌ **`403`** | ❌ **`403`** | ✅ `200` | `authorize('ADMIN')` + valida préstamos vigentes (`409`) |
| **`/api/v1/loans` (`loan.routes.ts`)** | | | | |
| `POST /` (registrar préstamo) | ✅ `201` | ❌ **`403`** | ❌ **`403`** | `authorize('GUARDA')` + capacidad/estado de sala/PCs |
| `GET /search` y `GET /:id` | ✅ Solo los suyos (`403` si ajeno) | ✅ Solo los suyos (`403` si ajeno) | ✅ Todos | Filtro y ownership en `LoanController` + `LoanService` |
| `PUT /:id/accept` | ❌ **`403`** | ✅ Solo asignados (`200` / `403` si ajeno) | ❌ **`403`** | `authorize('INSTRUCTOR')` + ownership + `409` si ya aceptado |
| **`/api/v1/incidents` (`incident.routes.ts`)** | | | | |
| `POST /` (reportar novedad) | ✅ `201` | ✅ `201` | ✅ `201` | `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')` |
| `GET /` y `GET /:id` | ✅ `200` | ✅ `200` | ✅ `200` | `authorize('ADMIN', 'GUARDA', 'INSTRUCTOR')` |
| `PATCH /:id/status` | ✅ `200` | ❌ **`403`** | ✅ `200` | `authorize('ADMIN', 'GUARDA')` + máquina de estados |
| **`/api/v1/dashboard` (`dashboard.routes.ts`)** | | | | |
| `GET /summary` | ❌ **`403`** | ✅ `501` | ✅ `501` | `authorize('ADMIN', 'INSTRUCTOR')` (esqueleto `501`) |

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
   - Luego `authorize('ADMIN')` ejecuta:
     ```ts
     if (!allowedRoles.includes(req.user.rol)) {
       res.status(403).json({ success: false, error: 'No tienes permiso para realizar esta acción.' });
       return;
     }
     ```
   - Como `'ADMIN'` no incluye `'GUARDA'`, **responde `403` y corta la ejecución** (`return;`). No llama a `next()`, así que ni `validateEquipmentPayload` ni `EquipmentController.createEquipment` llegan a correr.
3. **Doble barrera (Defensa en Profundidad):** Incluso dentro de `EquipmentService.createEquipment` (`src/services/equipment.service.ts`), el método `ensureRequester(requesterId, requesterRole, 'crear equipos')` vuelve a verificar que el usuario exista en BD, esté activo y sea `'ADMIN'`, lanzando `DomainError('FORBIDDEN', ...)` si alguien llamara al servicio sin pasar por el middleware.

---

## Parte 3 · Otros Casos de Permisos y Reglas de Negocio para Demostrar

| Qué quiere ver la profe | Método y URL en Thunder Client | Con qué rol probar | Qué responde y por qué |
|---|---|---|---|
| **Guarda no puede crear salas** | `POST /api/v1/rooms` | `GUARDA` | **`403`**: `authorize('ADMIN')` en `room.routes.ts` |
| **Guarda sí puede poner sala en mantenimiento** | `PATCH /api/v1/rooms/<ID>/status` (`{"estado":"MANTENIMIENTO"}`) | `GUARDA` | **`200`**: `authorize('ADMIN', 'GUARDA')` lo permite |
| **Instructor no puede cambiar estado de novedad** | `PATCH /api/v1/incidents/1/status` | `INSTRUCTOR` | **`403`**: `authorize('ADMIN', 'GUARDA')` en `incident.routes.ts` |
| **Guarda no puede listar usuarios** | `GET /api/v1/users` | `GUARDA` | **`403`**: `authorize('ADMIN')` en `user.routes.ts` |
| **Usuario edita el perfil de otro usuario** | `PATCH /api/v1/users/a0eebc99-...` | `GUARDA` | **`403`**: `UserService.updateUser` detecta `requesterId !== id` y exige `ADMIN` |
| **Pedir más PCs de los disponibles** | `POST /api/v1/loans` (`"numeroPc": 999`) | `GUARDA` | **`409 CONFLICT`**: `LoanService.createLoan` cuenta PCs `OPERATIVO` y ve `30 < 999` |
| **Crear préstamo en sala en mantenimiento** | `POST /api/v1/loans` | `GUARDA` | **`409 CONFLICT`**: `LoanService.createLoan` exige `room.estado === 'OPERATIVO'` |
| **Novedad `CRITICA` bloquea el equipo** | `POST /api/v1/incidents` (`"prioridad": "CRITICA"`) | Cualquiera | **`201`**: `IncidentService` crea la novedad y cambia el equipo a `FUERA_DE_SERVICIO` |
| **Resolver novedad sin solución** | `PATCH /api/v1/incidents/1/status` (`{"estado":"RESUELTA"}`) | `ADMIN` | **`400`**: `validateIncidentStatusPayload` / `IncidentService` exigen `solucion` |
| **Reducir capacidad de sala por debajo de PCs instalados** | `PATCH /api/v1/rooms/<ID>` (`{"capacidadPcs": 5}`) | `ADMIN` | **`409 CONFLICT`**: `RoomService.updateRoom` cuenta los 30 PCs instalados (`5 < 30`) |

---

## Parte 4 · Cómo Viaja y Llega un Error en el Código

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

### Dos formas en que se responde un error

1. **Directo en el Middleware (sin `throw`):**  
   `authenticate` (`401`), `authorize` (`403`), `validate*` (`400`) y el middleware 404 final en `src/app.ts` responden inmediatamente con `res.status(...).json(...)` y `return;`. No llegan ni al controlador ni al servicio.
2. **Lanzado como `DomainError` o error de Prisma → `globalErrorHandler`:**
   - **En los Servicios (`LoanService`, `UserService`, `RoomService`, `EquipmentService`, `IncidentService`, `AuthService`):** lanzan `throw new DomainError(code, message)`.
   - **En los Repositorios Prisma (`Prisma*Repository`):** capturan códigos de PostgreSQL/Prisma y los traducen:
     - `P2002` (dato único duplicado, ej. email, placa SENA o nombre de sala) → `DomainError('CONFLICT', ...)` (**`409`**).
     - `P2003` / `P2004` (clave foránea inexistente o `CHECK` violado) → `DomainError('VALIDATION_ERROR', ...)` (**`400`**).
     - `P2025` (registro no encontrado al actualizar) → devuelve `null` y el servicio lanza `DomainError('NOT_FOUND', ...)` (**`404`**).
   - **¿Cómo llegan al manejador global?**  
     En Express 5 (y con `try/catch { next(error); }`), cualquier error lanzado en un controlador `async` viaja hasta `globalErrorHandler` al final de `src/app.ts`, el cual traduce:
     ```ts
     const domainErrorStatus: Record<DomainError['code'], number> = {
       VALIDATION_ERROR: 400,
       UNAUTHORIZED: 401,
       FORBIDDEN: 403,
       NOT_FOUND: 404,
       CONFLICT: 409
     };
     ```
     Si el error es `entity.parse.failed` (JSON roto) devuelve `400`, y si es cualquier falla inesperada registra `console.error(err)` en el servidor y devuelve `500` genérico sin filtrar información interna.
