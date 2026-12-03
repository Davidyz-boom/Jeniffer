# 🏢 ControlLabs API — Guía Completa del Proyecto y Código (Sesiones 1 a 6)

Backend profesional en **Node.js + Express 5 + TypeScript + Prisma + PostgreSQL**, construido bajo **Arquitectura Limpia (Clean Architecture)** para el control de préstamos de salas de cómputo del SENA, con autenticación **JWT**, contraseñas cifradas con **`bcryptjs`** y control de acceso por roles (**RBAC**) y propiedad (*ownership*).

---

## 🏛️ 1. Estructura Real del Proyecto (VS Code)

```text
Jennifer/
├── .env                         # Variables locales secretas (NO se sube a Git)
├── .env.example                 # Plantilla de variables sin secretos
├── .gitignore                   # Excluye node_modules/, dist/ y .env
├── bd.sql                       # DDL PostgreSQL + datos semilla (users, rooms, equipment)
├── package.json                 # Dependencias y scripts (dev, build, start, db:*)
├── prisma.config.ts             # Configuración de Prisma apuntando al esquema y URL
├── server.ts                    # Punto de entrada HTTP: conecta Prisma y levanta Express
├── tsconfig.json                # Compilador TypeScript (./ -> ./dist, CommonJS, strict)
├── README.md                    # Documentación y guía de sustentación
├── prisma/
│   ├── schema.prisma            # Modelos Prisma (User, Room, Equipment, Loan, Incident)
│   └── patches/
│       └── add_user_password_hash.sql  # Parche SQL: agrega columna password_hash a users
└── src/
    ├── app.ts                   # Configuración de Express y orden estricto de middlewares
    ├── auth-container.ts        # Composition Root de autenticación (PrismaUserRepository + AuthService)
    ├── container.ts             # Composition Root de préstamos (PrismaLoanRepository + LoanService)
    ├── auth/
    │   ├── authenticated-user.ts# Tipo AuthenticatedUser y extensión Request.user en Express
    │   ├── jwt.ts               # Firma y verificación de tokens JWT (HS256, 900s)
    │   └── roles.ts             # Roles permitidos: ADMIN, GUARDA, INSTRUCTOR
    ├── controllers/
    │   ├── auth.controller.ts   # Endpoints HTTP /login y /me
    │   └── loan.controller.ts   # Endpoints HTTP /loans (inyecta req.user.id y filtra por rol)
    ├── db/
    │   ├── database-url.ts      # Construye DATABASE_URL desde PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD
    │   └── prisma.ts            # Instancia única compartida de PrismaClient
    ├── dtos/
    │   ├── auth.dto.ts          # Contrato LoginDTO (email, password)
    │   └── loan.dto.ts          # Contratos ICreateLoanRequestDTO (HTTP) e ICreateLoanDTO (interno)
    ├── errors/
    │   └── domain.error.ts      # Excepción de negocio (VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT)
    ├── middlewares/
    │   ├── auth.middleware.ts   # authenticate (JWT -> req.user, 401) y authorize (RBAC, 403)
    │   ├── errorHandler.middleware.ts # Traduce DomainError y JSON malformados a respuestas HTTP
    │   ├── logger.middleware.ts # Auditoría [AUDIT SENA] de cada petición HTTP
    │   ├── validateAuth.middleware.ts # Valida body de /login (email y password <= 72 bytes)
    │   └── validateLoan.middleware.ts # Valida body de préstamo, :id entero positivo y query roomId UUID
    ├── repositories/
    │   ├── loan.repository.ts   # Contrato (interfaz) LoanRepository + Loan + LoanStatus
    │   ├── prisma-loan.repository.ts # Implementación PostgreSQL/Prisma de LoanRepository
    │   ├── user.repository.ts   # Contrato (interfaz) UserRepository + AuthUser
    │   └── prisma-user.repository.ts # Implementación PostgreSQL/Prisma de UserRepository
    ├── routes/
    │   ├── auth.routes.ts       # /api/v1/auth/*
    │   ├── index.ts             # Agregador central: monta /auth y /loans
    │   └── loan.routes.ts       # /api/v1/loans/* con middlewares authenticate, authorize y validadores
    └── services/
        ├── auth.service.ts      # Reglas de login: busca usuario, compara bcrypt, valida activo, emite JWT
        └── loan.service.ts      # Reglas de negocio de préstamos: cantidad > 0, instructor activo, ownership y estado
```

---

## ⚙️ 2. Cómo funciona el código archivo por archivo

### A. Arranque y Configuración Base

#### `server.ts` — Punto de entrada HTTP
1. Importa `'dotenv/config'` en la primera línea para cargar las variables de `.env` en `process.env`.
2. Lee `PORT` (por defecto `5000`).
3. En `startServer()`:
   - Ejecuta `await prisma.$connect()` para verificar que PostgreSQL responde antes de abrir el puerto.
   - Si falla la conexión, captura el error en `.catch(...)`, muestra qué revisar (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`), desconecta Prisma y termina con `process.exitCode = 1`.
   - Levanta `app.listen(port)`.
   - Escucha `SIGINT` y `SIGTERM` para cerrar el servidor HTTP y desconectar Prisma limpiamente (`prisma.$disconnect()`).

#### `src/app.ts` — Pipeline de Express (El orden importa)
Express ejecuta los `app.use(...)` **en el orden exacto en que están escritos**:
1. `app.use(cors())` → habilita peticiones desde orígenes externos (frontend).
2. `app.use(requestLogger)` → va **antes** de `express.json()` para registrar en consola incluso peticiones con JSON roto (`[AUDIT SENA] [fecha] METODO URL`).
3. `app.use(express.json())` → lee el cuerpo JSON y lo convierte en `req.body`. Si el JSON viene malformado, lanza un error con `type = 'entity.parse.failed'` directo al manejador global.
4. `app.get('/api/v1/health', ...)` → endpoint público para confirmar que la API responde `200 OK`.
5. `app.use('/api/v1', apiRoutes)` → delega al router modular (`src/routes/index.ts`), que monta `/auth` y `/loans`.
6. `if (process.env.NODE_ENV !== 'production')` → ruta de prueba `GET /__test/error` que llama `next(new Error('Error de prueba'))` para comprobar el `500`.
7. Middleware 404 → si ninguna ruta anterior coincidió, responde `404 { success: false, error: 'Ruta no encontrada.' }`.
8. `app.use(globalErrorHandler)` → **siempre va al final**, con 4 parámetros `(err, req, res, next)`.

---

### B. Base de Datos, Prisma y Contenedores de Dependencias

#### `src/db/database-url.ts` y `src/db/prisma.ts`
- `createDatabaseUrl()` valida que existan `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD`, verifica que `PGPORT` esté entre `1` y `65535`, arma la URL `postgresql://usuario:clave@host:puerto/base?schema=public` usando `encodeURIComponent` (para que no falle si la clave tiene símbolos) y la asigna a `process.env.DATABASE_URL`.
- `src/db/prisma.ts` crea y exporta una sola instancia `prisma = new PrismaClient(...)` compartida por toda la aplicación.

#### `src/container.ts` y `src/auth-container.ts` (Composition Root)
Aplican **Inversión de Dependencias**:
- `src/container.ts` crea `new PrismaLoanRepository(prisma)` y se lo pasa a `new LoanService(loanRepository)`.
- `src/auth-container.ts` crea `new PrismaUserRepository(prisma)` y se lo pasa a `new AuthService(userRepository)`.
- **¿Por qué es importante?** Porque ni `LoanService` ni `AuthService` saben si la base es PostgreSQL, MySQL o memoria; solo conocen la interfaz (`LoanRepository` / `UserRepository`). Si mañana cambia la base de datos, solo se cambia el repositorio inyectado en el `container`.

---

### C. Autenticación con JWT y `bcryptjs`

#### `src/auth/roles.ts` y `src/auth/authenticated-user.ts`
- Define los únicos roles válidos del sistema:
  ```ts
  export const USER_ROLES = ['ADMIN', 'GUARDA', 'INSTRUCTOR'] as const;
  ```
- Define `AuthenticatedUser` (`{ id, email, rol }`) y amplía el tipo `Express.Request` para que TypeScript reconozca `req.user`.

#### `src/auth/jwt.ts`
- `getJwtSecret()`: exige que `process.env.JWT_SECRET` exista y tenga **al menos 32 bytes** (`Buffer.byteLength(secret, 'utf8') >= 32`).
- `createAccessToken(user)`: firma un JWT con:
  - Payload: `{ email: user.email, rol: user.rol }`
  - `subject: user.id` (el UUID del usuario queda en `sub`)
  - `algorithm: 'HS256'`
  - `issuer: 'controllabs-api'`
  - `audience: 'controllabs-client'`
  - `expiresIn: 900` (15 minutos = 900 segundos)
- `verifyAccessToken(token)`: verifica firma, algoritmo (`HS256`), `issuer` y `audience`, valida que `sub`, `email` y `rol` tengan formato correcto y devuelve `{ id, email, rol }`.

#### `src/middlewares/validateAuth.middleware.ts`
Antes de tocar la base de datos en `/login`, comprueba:
- Que el body sea un objeto JSON plano con **únicamente** las llaves `email` y `password`.
- Que `email` tenga formato válido y máximo 255 caracteres.
- Que `password` tenga entre **1 y 72 bytes** (porque `bcrypt` trunca contraseñas mayores a 72 bytes).
- Si falla, responde **`400 Bad Request`** (`VALIDATION_ERROR`).

#### `src/services/auth.service.ts` y `src/repositories/prisma-user.repository.ts`
1. Normaliza el correo: `email.trim().toLowerCase()`.
2. Busca el usuario en PostgreSQL (`prisma.user.findUnique({ where: { email } })`).
3. Compara la contraseña recibida contra el hash almacenado usando `await bcrypt.compare(password, user.passwordHash)`.
4. Verifica que el usuario exista, esté `activo === true` y la contraseña coincida. Si falla cualquiera de las tres, lanza **el mismo mensaje genérico** `DomainError('UNAUTHORIZED', 'Correo o contraseña incorrectos.')` (`401`) para no revelar si el correo existe o no.
5. Si todo coincide, genera y devuelve `{ accessToken, expiresIn: 900, user }`.

---

### D. Middlewares de Seguridad (RBAC) y Validación

#### `src/middlewares/auth.middleware.ts`
Tiene dos middlewares independientes:

1. **`authenticate`** (¿Quién eres? → `401`):
   - Lee el header `Authorization` y verifica el patrón `Bearer <token>` con `/^Bearer\s+([^\s]+)$/i`.
   - Llama `verifyAccessToken(token)`.
   - Si falta el header, el token está alterado o expiró (`JsonWebTokenError`, `TokenExpiredError`, `NotBeforeError`), responde **`401 Unauthorized`**.
   - Si es válido, guarda la identidad en **`req.user`** y llama a `next()`.

2. **`authorize(...allowedRoles)`** (¿Tienes permiso para hacer esto? → `403`):
   - Verifica que `req.user` exista (`401` si no).
   - Comprueba si `allowedRoles.includes(req.user.rol)`.
   - Si el rol no está autorizado (por ejemplo, un `INSTRUCTOR` intentando crear un préstamo o un `GUARDA` intentando aceptarlo), responde **`403 Forbidden`**.

#### `src/middlewares/validateLoan.middleware.ts`
Tiene 3 validadores HTTP:
1. **`validateLoanPayload`**: valida el body del `POST /api/v1/loans`:
   - Solo permite las 3 propiedades de `ICreateLoanRequestDTO`: `roomId`, `instructorId`, `numeroPc`.
   - **`guardaId` NO se acepta en el body** para evitar suplantación de identidad (el controlador lo toma del token `req.user.id`).
   - `roomId` e `instructorId` deben ser UUIDs válidos; `numeroPc` debe ser un entero (`Number.isInteger`).
2. **`validateLoanIdParameter`**: valida `:id` en la URL (`GET /:id` y `PUT /:id/accept`). Exige un entero positivo válido dentro del rango de `BigInt` de PostgreSQL (`/^[1-9]\d*$/` y `<= 9223372036854775807n`). Si envías `/loans/abc` o `/loans/0`, devuelve `400` antes de llamar a Prisma.
3. **`validateLoanSearchQuery`**: valida el query param opcional `?roomId=...` como UUID válido (`400` si no lo es).

---

### E. Rutas, Controladores, Servicios y Repositorio de Préstamos

#### `src/routes/loan.routes.ts`
```ts
router.use(authenticate); // Todas las rutas de /loans exigen token JWT válido
router.post('/', authorize('GUARDA'), validateLoanPayload, LoanController.createLoan);
router.get('/search', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), validateLoanSearchQuery, LoanController.getLoansByFilter);
router.get('/:id', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), validateLoanIdParameter, LoanController.getLoanById);
router.put('/:id/accept', authorize('INSTRUCTOR'), validateLoanIdParameter, LoanController.acceptLoanInventory);
```
> **¿Por qué `/search` va antes de `/:id`?**  
> Porque Express evalúa las rutas en orden. Si `/:id` estuviera primero, una petición a `/loans/search` haría creer a Express que `"search"` es el `:id` y fallaría la validación de entero positivo.

#### `src/controllers/loan.controller.ts`
Solo traduce HTTP ↔ Servicio (no tiene SQL ni reglas de negocio):
- **`createLoan`**: toma `guardaId: req.user.id` del JWT autenticado, llama `loanService.createLoan(...)` y responde **`201 Created`**.
- **`getLoansByFilter`**: filtra por `roomId` y aplica alcance por rol:
  - Si es `INSTRUCTOR`, agrega `instructorId: req.user.id` (solo ve los suyos).
  - Si es `GUARDA`, agrega `guardaId: req.user.id` (solo ve los que entregó).
  - Si es `ADMIN`, no restringe usuario (ve todos).
- **`getLoanById`**: pasa el filtro de propiedad (`instructorId` o `guardaId`) a `loanService.getLoanDetail(...)` para impedir que un usuario consulte préstamos de otro.
- **`acceptLoanInventory`**: llama `loanService.acceptLoan(req.params.id, req.user.id)` y responde **`200 OK`**.

#### `src/services/loan.service.ts`
Contiene las reglas puras del negocio:
1. **`createLoan(input)`**:
   - Verifica `Number.isInteger(input.numeroPc) && input.numeroPc > 0`. Si envían `0` o negativo, lanza `DomainError('VALIDATION_ERROR', ...)` → `400`.
   - Verifica en la base de datos (`isActiveInstructor(input.instructorId)`) que el usuario destinatario exista, tenga rol `INSTRUCTOR` y esté `activo = true`. Si no, lanza `DomainError('VALIDATION_ERROR', ...)` → `400`.
   - Guarda el préstamo mediante `loanRepository.create(input)`.
2. **`getLoanDetail(id, ownership)`**:
   - Busca por `id`; si devuelve `null`, lanza `DomainError('NOT_FOUND', ...)` → `404`.
   - Si el usuario tiene restricción de `ownership` y su ID no coincide con `loan.instructorId` / `loan.guardaId`, lanza `DomainError('FORBIDDEN', ...)` → `403`.
3. **`acceptLoan(id, instructorId)`**:
   - Primero llama `getLoanDetail(id, { instructorId })` (valida que exista `404` y que pertenezca a ese instructor `403`).
   - Luego llama `loanRepository.updateStatus(id, 'PENDIENTE_APROBACION', 'APROBADO_Y_FIRMADO')`.
   - Si ya había sido aceptado antes, el `updateMany` atómico devuelve `0` filas modificadas y el servicio lanza `DomainError('CONFLICT', 'El préstamo ya fue aceptado y no puede aceptarse nuevamente.')` → **`409`**.

#### `src/repositories/prisma-loan.repository.ts`
- Traduce los errores conocidos de PostgreSQL/Prisma:
  - `P2003` (Foreign Key inválida, ej. `roomId` que no existe en `rooms`) → `DomainError('VALIDATION_ERROR', 'La sala, el instructor o el guarda indicados no existen.')` (`400`).
  - `P2004` (violación de `CHECK` constraint en SQL) → `DomainError('VALIDATION_ERROR', ...)` (`400`).
- Convierte `BigInt` (`id`) a `string` en `toDomain()` porque `JSON.stringify` de JavaScript no serializa `BigInt` nativamente.
- Usa `updateMany` con `where: { id: BigInt(id), estado: expectedStatus }` para garantizar una transición de estado atómica (evita que dos peticiones simultáneas acepten dos veces el mismo préstamo).

---

### F. Manejo Centralizado de Errores (`src/errors/domain.error.ts` y `src/middlewares/errorHandler.middleware.ts`)

| Código de `DomainError` | Status HTTP | Significado |
|---|---|---|
| `VALIDATION_ERROR` | **400** | Regla de datos incumplida (ej. `numeroPc <= 0`, sala o instructor inválido) |
| `UNAUTHORIZED` | **401** | Credenciales inválidas o falta de sesión autenticado |
| `FORBIDDEN` | **403** | Usuario autenticado pero sin permiso o no es dueño/destinatario del recurso |
| `NOT_FOUND` | **404** | El préstamo solicitado no existe |
| `CONFLICT` | **409** | Estado incompatible (intentar aceptar un préstamo ya `APROBADO_Y_FIRMADO`) |
| *Error inesperado* | **500** | Se registra en consola del servidor; al cliente solo se envía mensaje genérico sin stack trace |

---

## 🧪 3. Resumen de Pruebas en Thunder Client y PowerShell

### Flujo completo verificado

| # | Prueba | Método y URL | Headers / Auth | Body JSON | Resultado |
|---|---|---|---|---|---|
| 1 | **Health Check** | `GET http://localhost:5000/api/v1/health` | Ninguno | Ninguno | **`200 OK`** |
| 2 | **Login Guarda** | `POST http://localhost:5000/api/v1/auth/login` | `Content-Type: application/json` | `{"email":"guarda.seguridad@sena.edu.co","password":"Sena2026*"}` | **`200 OK`** + `accessToken` |
| 3 | **Perfil autenticado** | `GET http://localhost:5000/api/v1/auth/me` | `Auth → Bearer` (pegar solo desde `eyJ...`, sin `"accessToken": "`) | Ninguno | **`200 OK`** (`rol: "GUARDA"`) |
| 4 | **Crear Préstamo (Guarda)** | `POST http://localhost:5000/api/v1/loans` | `Auth → Bearer` (token Guarda) | `{"roomId":"<UUID_SALA>","instructorId":"c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33","numeroPc":12}` | **`201 Created`** (`estado: "PENDIENTE_APROBACION"`) |
| 5 | **Listar Préstamos** | `GET http://localhost:5000/api/v1/loans/search` | `Auth → Bearer` (token Guarda/Instructor/Admin) | Ninguno | **`200 OK`** |
| 6 | **Login Instructor** | `POST http://localhost:5000/api/v1/auth/login` | `Content-Type: application/json` | `{"email":"instructor.ti@sena.edu.co","password":"Sena2026*"}` | **`200 OK`** + `accessToken` |
| 7 | **Aceptar Préstamo (Instructor)** | `PUT http://localhost:5000/api/v1/loans/1/accept` | `Auth → Bearer` (token Instructor) | `None` | **`200 OK`** (`estado: "APROBADO_Y_FIRMADO"`) |

### Casos de error y seguridad verificados

| Caso negativo | Qué enviar | Resultado | Por qué ocurre en el código |
|---|---|---:|---|
| Sin token | `GET /api/v1/loans/search` con `Auth → None` | **`401`** | `authenticate` no encuentra `Bearer <token>` |
| Token alterado o expirado | `Auth → Bearer` cambiando 1 carácter del token | **`401`** | `jwt.verify` lanza `JsonWebTokenError` / `TokenExpiredError` |
| Guarda intenta aceptar | `PUT /api/v1/loans/1/accept` con token de `GUARDA` | **`403`** | `authorize('INSTRUCTOR')` bloquea el rol `GUARDA` |
| Instructor intenta crear | `POST /api/v1/loans` con token de `INSTRUCTOR` | **`403`** | `authorize('GUARDA')` bloquea el rol `INSTRUCTOR` |
| Otro instructor intenta aceptar | `PUT /api/v1/loans/1/accept` con token de otro instructor | **`403`** | `LoanService.getLoanDetail` detecta `loan.instructorId !== ownership.instructorId` |
| Aceptar dos veces | `PUT /api/v1/loans/1/accept` otra vez | **`409`** | `updateMany` exige `estado = 'PENDIENTE_APROBACION'` y devuelve `0` filas |
| Préstamo inexistente | `GET /api/v1/loans/99999` con token válido | **`404`** | `findById` devuelve `null` → `DomainError('NOT_FOUND')` |
| Login con datos inválidos | `POST /api/v1/auth/login` con `{"email":"malo","password":""}` | **`400`** | `validateLoginPayload` rechaza antes de llegar al servicio |

> **Error típico en Thunder Client que ya resolvimos:** al copiar el `accessToken` de la respuesta de login, si se pega `"accessToken": "eyJ...`, el middleware responde `401` porque el header queda `Bearer "accessToken": "eyJ...`. Siempre se debe pegar **únicamente** desde `eyJ...` hasta el último carácter, sin comillas.

---

## 🎓 4. Posibles Preguntas de Sustentación (Código)

1. **¿Por qué no enviamos `guardaId` en el JSON cuando creamos un préstamo?**  
   Porque sería un fallo de seguridad (*suplantación*): cualquier cliente podría mandar el UUID de otro guarda. En `LoanController.createLoan`, el `guardaId` se toma de `req.user.id`, que proviene de la firma verificada del token JWT.

2. **¿Cuál es la diferencia entre `401 Unauthorized` y `403 Forbidden` en nuestro código?**  
   - `401` lo devuelve `authenticate` (o `AuthService.login`) cuando **no estás autenticado** o tu token/contraseña es inválido.
   - `403` lo devuelve `authorize` (RBAC) o `LoanService` (ownership) cuando **sí tienes un token válido**, pero tu rol o tu ID no tienen permiso para esa acción o recurso.

3. **¿Por qué validamos primero en un middleware (`validateLoanPayload`) y luego en `LoanService`?**  
   El middleware valida la **forma del transporte HTTP** (que el JSON tenga las llaves correctas, que `roomId` sea UUID y `numeroPc` sea entero). El servicio valida **reglas de negocio y dominio** (que `numeroPc > 0`, que el instructor exista y esté activo en BD, y que el préstamo esté pendiente).

4. **¿Por qué `src/services/loan.service.ts` no importa `Request`, `Response` ni `PrismaClient` directamente?**  
   Para mantener **Clean Architecture**. El servicio solo depende de la interfaz `LoanRepository` y lanza `DomainError`; así es independiente de Express y de PostgreSQL.

5. **¿Por qué usamos `bcryptjs` para las contraseñas y por qué validamos máximo 72 bytes?**  
   Porque las contraseñas nunca deben guardarse en texto plano; `bcryptjs` genera un hash irreversible con *salt* (`cost = 12`). Y validamos máximo 72 bytes porque el algoritmo `bcrypt` ignora cualquier carácter después del byte 72.

6. **¿Cómo evitamos que dos peticiones acepten el mismo préstamo al mismo tiempo?**  
   En `PrismaLoanRepository.updateStatus` usamos un `updateMany` condicional con `where: { id: BigInt(id), estado: 'PENDIENTE_APROBACION' }`. PostgreSQL garantiza atomicidad: solo la primera petición actualiza 1 fila; la segunda actualiza `0` filas y el servicio responde `409 Conflict`.

7. **¿Por qué existe `.env` y `.env.example`, y por qué `.env` no está en GitHub?**  
   `.env` guarda secretos reales del entorno local (`PGPASSWORD`, `JWT_SECRET`) y está excluido en `.gitignore` para no exponer credenciales en GitHub. `.env.example` sí se sube como plantilla con los nombres de las variables sin valores reales.

---

## 🚀 5. Scripts de Ejecución

```bash
npm run db:generate   # Genera el cliente tipado de Prisma según prisma/schema.prisma
npm run build         # Compila TypeScript (./ -> ./dist)
npm run dev           # Levanta server.ts en desarrollo con recarga automática (tsx watch)
npm start             # Ejecuta la versión compilada en producción (node dist/server.js)
```
