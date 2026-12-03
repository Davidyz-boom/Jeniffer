# 🏢 ControlLabs API — Backend Completo (Sesiones 1 a 6 + Módulos)

Backend en **Node.js + Express 5 + TypeScript + Prisma + PostgreSQL**, estructurado bajo **Clean Architecture** con autenticación **JWT**, contraseñas cifradas con **`bcryptjs`** y control de acceso por roles (**RBAC**) y propiedad (*ownership*).

---

## 🏛️ Estructura del Proyecto

```text
Jennifer/
├── .env                         # Variables locales (PG*, PORT, NODE_ENV, JWT_SECRET) - excluido de Git
├── .env.example                 # Plantilla de variables sin secretos
├── .gitignore                   # Excluye node_modules/, dist/ y .env
├── bd.sql                       # DDL completo PostgreSQL + datos semilla (users, rooms, equipment)
├── package.json                 # Dependencias y scripts (dev, build, start, db:*)
├── prisma.config.ts             # Configuración Prisma
├── server.ts                    # Punto de entrada HTTP + conexión Prisma + graceful shutdown
├── tsconfig.json                # Compilación TypeScript (./ -> ./dist, CommonJS, strict)
├── README.md                    # Documentación general
├── GUIA_PERMISOS_Y_ERRORES.md   # Guía de permisos RBAC, Thunder Client y recorrido de errores
├── prisma/
│   ├── schema.prisma            # Modelos: User, Room, Equipment, Loan, Incident
│   └── patches/
│       ├── add_user_password_hash.sql
│       └── add_incident_resolution_and_critica.sql
└── src/
    ├── app.ts                   # Pipeline Express (cors, logger, json, health, apiRoutes, 404, errorHandler)
    ├── container.ts             # Composition Root único (inyecta PrismaRepositories en Services)
    ├── auth/                    # roles.ts, authenticated-user.ts, jwt.ts
    ├── controllers/             # auth, user, room, equipment, loan, incident, dashboard
    ├── db/                      # database-url.ts, prisma.ts
    ├── dtos/                    # Contratos DTO por módulo
    ├── errors/                  # domain.error.ts
    ├── middlewares/             # auth, logger, errorHandler y validadores DTO/params/query
    ├── repositories/            # Interfaces y adaptadores Prisma por módulo
    ├── routes/                  # Enrutadores modulares montados en /api/v1
    └── services/                # Reglas de negocio puras por módulo
```

---

## 📡 Módulos y Endpoints (`/api/v1`)

- **Salud:** `GET /api/v1/health`
- **Autenticación (`/auth`):** `POST /login`, `GET /me`
- **Usuarios (`/users`):** `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `PATCH /:id/active`, `PATCH /:id/role`
- **Ambientes (`/rooms`):** `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `PATCH /:id/status`
- **Equipos (`/equipment`):** `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `PATCH /:id/status`, `PATCH /:id/move`
- **Préstamos (`/loans`):** `POST /`, `GET /search`, `GET /:id`, `PUT /:id/accept`
- **Novedades (`/incidents`):** `POST /`, `GET /`, `GET /:id`, `PATCH /:id/status`
- **Dashboard (`/dashboard`):** `GET /summary` *(esqueleto `501` protegido por rol)*

> Para ver el detalle exacto de **permisos por rol, casos de Thunder Client y recorrido paso a paso de errores**, consulta [GUIA_PERMISOS_Y_ERRORES.md](./GUIA_PERMISOS_Y_ERRORES.md).

---

## 🚀 Scripts

```bash
npm run db:generate   # Genera el cliente Prisma
npm run build         # Compila TypeScript a ./dist
npm run dev           # Ejecuta server.ts con tsx watch
npm start             # Ejecuta ./dist/server.js
```
