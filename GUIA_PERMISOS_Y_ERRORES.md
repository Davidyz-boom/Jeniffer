# 🛡️ Guía Detallada: Permisos de Usuarios (RBAC), Módulos y Recorrido de Errores

Este documento explica **exactamente qué puede hacer cada rol en todos los módulos de ControlLabs** (`auth`, `loans`, `users`, `environments`, `equipment`, `incidents`, `dashboard`), **por qué sale cada error en Thunder Client** y **cómo viaja el error línea por línea en el código**.

---

## Parte 1 · Permisos de los Diferentes Usuarios (`ADMIN`, `GUARDA`, `INSTRUCTOR`)

### 1.1 ¿Dónde nacen los roles y cómo sabe la API quién eres?

1. **En PostgreSQL (`bd.sql` y `users.rol`):**  
   Solo existen tres roles válidos: `'ADMIN'`, `'GUARDA'` e `'INSTRUCTOR'`.
2. **En TypeScript (`src/auth/roles.ts`):**
   ```ts
   export const USER_ROLES = ['ADMIN', 'GUARDA', 'INSTRUCTOR'] as const;
   export type UserRole = (typeof USER_ROLES)[number];
   ```
3. **En el Token JWT (`src/services/auth.service.ts` + `src/auth/jwt.ts`):**  
   Al hacer `POST /api/v1/auth/login`, el backend consulta PostgreSQL y firma un JWT con tu `id` (`sub`), `email` y `rol`.  
   Por eso **el rol nunca se confía desde el body**: sale siempre del JWT verificado que `authenticate` coloca en `req.user`.

---

### 1.2 Matriz Completa de Permisos por Módulo y Rol

| Módulo / Endpoint | Sin token | `GUARDA` | `INSTRUCTOR` | `ADMIN` | Regla en el router |
|---|:---:|:---:|:---:|:---:|---|
| `GET /api/v1/health` | ✅ `200` | ✅ `200` | ✅ `200` | ✅ `200` | Público (`src/app.ts`) |
| `POST /api/v1/auth/login` | ✅ `200` | ✅ `200` | ✅ `200` | ✅ `200` | Público (`auth.routes.ts`) |
| `GET /api/v1/auth/me` | ❌ `401` | ✅ Su perfil | ✅ Su perfil | ✅ Su perfil | `authenticate` |
| **Préstamos (`loan.routes.ts`)** | | | | | |
| `POST /api/v1/loans` | ❌ `401` | ✅ Crea (`201`) | ❌ **`403`** | ❌ **`403`** | `authorize('GUARDA')` |
| `GET /api/v1/loans/search` | ❌ `401` | ✅ Solo los suyos | ✅ Solo los suyos | ✅ Todos | `authorize('ADMIN','GUARDA','INSTRUCTOR')` + filtro |
| `GET /api/v1/loans/:id` | ❌ `401` | ✅ Solo si es suyo (`403` si ajeno) | ✅ Solo si es suyo (`403` si ajeno) | ✅ Todos | `LoanService.getLoanDetail` |
| `PUT /api/v1/loans/:id/accept` | ❌ `401` | ❌ **`403`** | ✅ Solo si es asignado a él (`200` / `403` si ajeno) | ❌ **`403`** | `authorize('INSTRUCTOR')` + ownership |
| **Equipos (`equipment.routes.ts`)** | | | | | |
| `GET /api/v1/equipment` | ❌ `401` | ✅ Pasa al controlador (`501`) | ✅ Pasa (`501`) | ✅ Pasa (`501`) | `authorize('ADMIN','GUARDA','INSTRUCTOR')` |
| `POST /api/v1/equipment` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa al controlador (`501`) | `authorize('ADMIN')` |
| `PATCH /api/v1/equipment/:id` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa al controlador (`501`) | `authorize('ADMIN')` |
| **Ambientes (`environment.routes.ts`)** | | | | | |
| `GET /api/v1/environments` | ❌ `401` | ✅ Pasa (`501`) | ✅ Pasa (`501`) | ✅ Pasa (`501`) | `authorize('ADMIN','GUARDA','INSTRUCTOR')` |
| `POST /api/v1/environments` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa (`501`) | `authorize('ADMIN')` |
| `PATCH /api/v1/environments/:id` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa (`501`) | `authorize('ADMIN')` |
| **Usuarios (`user.routes.ts`)** | | | | | |
| `GET / POST / PATCH / DELETE /api/v1/users*` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa (`501`) | `authorize('ADMIN')` |
| **Novedades (`incident.routes.ts`)** | | | | | |
| `POST /api/v1/incidents` y `GET /api/v1/incidents` | ❌ `401` | ✅ Pasa (`501`) | ✅ Pasa (`501`) | ✅ Pasa (`501`) | `authorize('ADMIN','GUARDA','INSTRUCTOR')` |
| `PATCH /api/v1/incidents/:id` | ❌ `401` | ❌ **`403`** | ❌ **`403`** | ✅ Pasa (`501`) | `authorize('ADMIN')` |
| **Dashboard (`dashboard.routes.ts`)** | | | | | |
| `GET /api/v1/dashboard/summary` | ❌ `401` | ❌ **`403`** | ✅ Pasa (`501`) | ✅ Pasa (`501`) | `authorize('ADMIN','INSTRUCTOR')` |

> **Nota sobre el `501`:** En `users`, `environments`, `equipment`, `incidents` y `dashboard`, sus controladores todavía responden `501 Not Implemented` porque sus servicios y repositorios no se han implementado aún. Pero **la seguridad JWT + RBAC (`401` y `403`) ya se ejecuta antes de entrar al controlador**. Por eso si un `GUARDA` intenta guardar un equipo, recibe **`403 Forbidden`** inmediatamente; y si un `ADMIN` lo intenta, pasa el filtro RBAC y llega al controlador (`501`).

---

## Parte 2 · Caso Práctico de Sustentación en Thunder Client (Ej. *"¿Por qué el Guarda no puede guardar equipos?"*)

Si la profesora pregunta: **"Muéstrame en Thunder Client por qué el guarda no puede guardar equipos y enséñame en el código dónde ocurre ese error"**, haces esto:

### Paso 1 · En Thunder Client
1. Haz login como **Guarda** (`POST http://localhost:5000/api/v1/auth/login` con `guarda.seguridad@sena.edu.co` y `Sena2026*`) y copia el `accessToken` (sin `"accessToken": "`).
2. Crea una petición **`POST http://localhost:5000/api/v1/equipment`**.
3. En **`Auth → Bearer`**, pega el token del **Guarda**.
4. En **`Body → JSON`**, pon por ejemplo:
   ```json
   {
     "placaSena": "SENA-PC-999",
     "codigoActivo": "ACT-PC-999",
     "tipo": "COMPUTADOR",
     "roomId": "83248f9b-86aa-4565-a14c-212cb80eaad9"
   }
   ```
5. Dale **`Send`** → Thunder Client muestra:
   - **Status:** **`403 Forbidden`**
   - **Respuesta JSON:**
     ```json
     {
       "success": false,
       "error": "No tienes permiso para realizar esta acción."
     }
     ```
6. *(Opcional para demostrar contraste)*: Inicia sesión con `admin.sena@sena.edu.co` (`Sena2026*`), pega el token del **ADMIN** en esa misma petición `POST /api/v1/equipment` y dale **`Send`** → pasa el RBAC y llega al controlador (`501`, `"El registro de equipos todavía no está implementado."`).

### Paso 2 · ¿Qué le muestras en el código a la profesora?
El recorrido exacto línea por línea:

1. **`src/routes/index.ts`**: dirige `/equipment` hacia `equipmentRoutes`.
2. **`src/routes/equipment.routes.ts`**:
   ```ts
   router.use(authenticate);
   router.post('/', authorize('ADMIN'), EquipmentController.createEquipment);
   ```
3. **`src/middlewares/auth.middleware.ts` → `authenticate`**:
   - Lee el header `Authorization: Bearer <token>`.
   - Llama `verifyAccessToken(token)` (`src/auth/jwt.ts`) y coloca en `req.user`:
     ```ts
     { id: 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22', email: 'guarda.seguridad@sena.edu.co', rol: 'GUARDA' }
     ```
   - Llama `next()`.
4. **`src/middlewares/auth.middleware.ts` → `authorize('ADMIN')`**:
   ```ts
   if (!allowedRoles.includes(req.user.rol)) {
     res.status(403).json({ success: false, error: 'No tienes permiso para realizar esta acción.' });
     return;
   }
   ```
   - Como `allowedRoles` es `['ADMIN']` y `req.user.rol` es `'GUARDA'`, `!['ADMIN'].includes('GUARDA')` es **`true`**.
   - Ejecuta `res.status(403).json(...)` y `return;`. **Nunca llama a `next()`**, así que `EquipmentController.createEquipment` ni siquiera se ejecuta.

---

### Otros ejemplos rápidos en Thunder Client para la profe

| Pregunta de la profe | Petición en Thunder Client | Token a usar | Status esperado | Archivo donde se bloquea |
|---|---|---|---:|---|
| *"¿Qué pasa si nadie inicia sesión?"* | `POST /api/v1/equipment` (o cualquier ruta protegida) | `Auth → None` | **`401 Unauthorized`** | `authenticate` (`auth.middleware.ts`) |
| *"¿Qué pasa si alteran el token?"* | `GET /api/v1/loans/search` | `Bearer` con última letra cambiada | **`401 Unauthorized`** | `verifyAccessToken` (`jwt.ts`) → `catch` de `authenticate` |
| *"¿El Guarda puede crear un usuario?"* | `POST /api/v1/users` | Token de `GUARDA` | **`403 Forbidden`** | `authorize('ADMIN')` en `user.routes.ts` |
| *"¿El Guarda puede crear una sala?"* | `POST /api/v1/environments` | Token de `GUARDA` | **`403 Forbidden`** | `authorize('ADMIN')` en `environment.routes.ts` |
| *"¿El Guarda puede ver el Dashboard?"* | `GET /api/v1/dashboard/summary` | Token de `GUARDA` | **`403 Forbidden`** | `authorize('ADMIN', 'INSTRUCTOR')` en `dashboard.routes.ts` |
| *"¿El Instructor puede crear un préstamo?"* | `POST /api/v1/loans` | Token de `INSTRUCTOR` | **`403 Forbidden`** | `authorize('GUARDA')` en `loan.routes.ts` |
| *"¿El Guarda puede aceptar su propio préstamo?"* | `PUT /api/v1/loans/1/accept` | Token de `GUARDA` | **`403 Forbidden`** | `authorize('INSTRUCTOR')` en `loan.routes.ts` |
| *"¿Otro instructor puede aceptar el préstamo de Diana?"* | `PUT /api/v1/loans/1/accept` | Token de otro `INSTRUCTOR` | **`403 Forbidden`** | `LoanService.getLoanDetail` (`ownership.instructorId !== loan.instructorId`) |

---

## Parte 3 · ¿Cómo Viaja y Llega un Error en el Código?

En nuestra API existen **dos caminos** por los que una petición termina en error:

```text
PETICIÓN HTTP
   │
   ▼
[requestLogger] ──▶ [express.json()] ──(JSON roto)─────────────────────────┐
   │                                                                       │
   ▼                                                                       │
[Router /api/v1]                                                           │
   ├──▶ [authenticate] ──(sin token / token malo)──▶ res.status(401)       │
   ├──▶ [authorize]    ──(rol no permitido)────────▶ res.status(403)       │
   ├──▶ [validate*]    ──(body/id/query inválido)──▶ res.status(400)       │
   │                                                                       │
   ▼                                                                       │
[Controller] ──▶ [Service] ──▶ [Repository / Prisma]                       │
   │                  │                │                                   │
   │     throw new DomainError(...) o error SQL                            │
   │                  │                │                                   │
   └────── catch (error) { next(error); } ─────────────────────────────────┤
                                                                           ▼
                                                   [globalErrorHandler(err, req, res, next)]
                                                                   │
                                                                   ▼
                                                   Respuesta JSON (400 / 401 / 403 / 404 / 409 / 500)
```

---

### Camino A · Errores que se cortan en el Middleware (sin `throw`)

Estos middlewares validan antes de entrar al controlador. Cuando fallan, **responden directamente con `res.status(...).json(...)` y hacen `return;` sin llamar a `next()`**:

1. **Sin token o token alterado (`401`):** `authenticate` en `src/middlewares/auth.middleware.ts`.
2. **Rol sin permiso (`403`):** `authorize` en `src/middlewares/auth.middleware.ts`.
3. **Formato de entrada inválido (`400`):**
   - `validateLoginPayload` (`src/middlewares/validateAuth.middleware.ts`): falta `email`/`password`, hay campos extra o `password` supera 72 bytes.
   - `validateLoanPayload` (`src/middlewares/validateLoan.middleware.ts`): falta `roomId`/`instructorId`/`numeroPc`, se intenta enviar `guardaId` en el body, o los tipos son incorrectos.
   - `validateLoanIdParameter`: `:id` en `/loans/:id` no es entero positivo (`/loans/abc` o `/loans/0`).
   - `validateLoanSearchQuery`: `?roomId=...` no es UUID válido.
4. **Ruta que no existe (`404`):** middleware final en `src/app.ts` antes de `globalErrorHandler`.

---

### Camino B · Errores de Dominio, Prisma o Servidor que llegan a `globalErrorHandler`

1. **Dónde nace el error:**
   - En `AuthService` o `LoanService`: lanzan `throw new DomainError(codigo, mensaje)` (`src/errors/domain.error.ts`), sin depender de Express ni códigos HTTP.
   - En `PrismaLoanRepository.create`: captura errores conocidos de PostgreSQL/Prisma (`P2003` FK inexistente → `VALIDATION_ERROR`, `P2004` check constraint → `VALIDATION_ERROR`).
   - En `express.json()`: si el JSON enviado tiene error de sintaxis, genera `err.type === 'entity.parse.failed'`.
2. **Cómo viaja hasta el manejador global:**
   - En el `catch (error)` de `AuthController` / `LoanController` se ejecuta **`next(error);`**.
   - Al pasar un argumento dentro de `next(error)`, Express salta las rutas restantes y entrega el error al middleware de 4 parámetros al final de `src/app.ts`: **`globalErrorHandler(err, _req, res, next)`**.
3. **Cómo responde `globalErrorHandler` (`src/middlewares/errorHandler.middleware.ts`):**
   ```ts
   const domainErrorStatus: Record<DomainError['code'], number> = {
     VALIDATION_ERROR: 400,
     UNAUTHORIZED: 401,
     FORBIDDEN: 403,
     NOT_FOUND: 404,
     CONFLICT: 409
   };
   ```
   - Si `err instanceof DomainError` → responde con `domainErrorStatus[err.code]` y `{ success: false, code, error }`.
   - Si `err.type === 'entity.parse.failed'` → responde **`400`** (`"El cuerpo JSON está malformado."`).
   - Cualquier otro error inesperado → registra `console.error(err)` internamente y responde **`500`** genérico sin mostrar detalles técnicos ni stack trace al cliente.
