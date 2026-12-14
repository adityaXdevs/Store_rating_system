# Store Rating Management System

A locally running web application where users register, browse stores and submit ratings from 1 to 5. Three roles are supported: **System Administrator**, **Normal User** and **Store Owner**.

## Technology stack

| Layer    | Technology                                          |
| -------- | --------------------------------------------------- |
| Frontend | React 18, React Router, Vite                        |
| Backend  | Node.js, Express.js (REST API)                      |
| Database | PostgreSQL                                          |
| Auth     | JWT (`jsonwebtoken`), password hashing (`bcryptjs`) |

No other backend framework or database is used.

## Project structure

```
store-rating-system/
├── README.md
├── .gitignore
├── backend/
│   ├── .env.example            # environment template
│   ├── package.json
│   └── src/
│       ├── app.js              # Express setup (CORS, JSON, routes, errors)
│       ├── server.js           # entry point; checks config and DB connection
│       ├── config/             # reserved for configuration helpers
│       ├── controllers/        # request handling per feature
│       │   ├── authController.js
│       │   ├── adminController.js
│       │   ├── storeController.js
│       │   ├── ratingController.js
│       │   └── ownerController.js
│       ├── db/
│       │   ├── pool.js         # PostgreSQL connection pool
│       │   ├── schema.sql      # tables, constraints, indexes
│       │   ├── init.js         # applies schema.sql
│       │   └── seed.js         # creates the first administrator
│       ├── middleware/
│       │   └── auth.js         # authenticate + role-based authorize
│       ├── routes/
│       │   └── index.js        # every endpoint and its role guard
│       ├── services/
│       │   └── ratingService.js  # shared store rating report
│       └── utils/
│           ├── validators.js   # assignment validation rules
│           ├── query.js        # safe filtering and sorting helpers
│           └── asyncHandler.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js          # dev proxy: /api -> localhost:5000
    └── src/
        ├── main.jsx            # providers and router
        ├── App.jsx             # routes and role-based guards
        ├── api/client.js       # fetch wrapper with token handling
        ├── context/AuthContext.jsx
        └── pages/              # dashboards and forms (in progress)
```

Frontend and backend are separate applications. The frontend talks to the backend only through the `/api` REST endpoints.

## Prerequisites

- Node.js 18.11 or newer
- PostgreSQL 13 or newer, running locally
- npm

## Database setup

1. Create the database:

   ```bash
   psql -U postgres -c "CREATE DATABASE store_rating;"
   ```

2. Copy the environment file and edit it (database password, JWT secret, first admin details):

   ```bash
   cd backend
   cp .env.example .env
   ```

3. Create the tables:

   ```bash
   npm install
   npm run db:init
   ```

4. Create the first System Administrator from the `ADMIN_*` values in `.env`:

   ```bash
   npm run db:seed
   ```

Additional administrators, normal users and store owners are created from the admin dashboard, so the seed step is only needed once.

## Running locally

Open two terminals.

**Backend** (port 5000):

```bash
cd backend
npm run dev
```

**Frontend** (port 5173):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Requests to `/api` are proxied to the backend.

## Validation rules

| Field    | Rule                                                                  |
| -------- | --------------------------------------------------------------------- |
| Name     | 20 to 60 characters (also applied to store names)                     |
| Address  | Required, maximum 400 characters                                      |
| Password | 8 to 16 characters, at least one uppercase letter, one special character |
| Email    | Standard email format, unique                                         |
| Rating   | Whole number from 1 to 5                                              |

The same rules are enforced in the API and in the database (`CHECK` constraints).

## Roles and permissions

| Capability                                   | Admin | User | Owner |
| -------------------------------------------- | :---: | :--: | :---: |
| Register / log in / log out                  |   ✓   |  ✓   |   ✓   |
| Update own password                          |   ✓   |  ✓   |   ✓   |
| Add stores, users, admins, owners            |   ✓   |      |       |
| View totals (users, stores, ratings)         |   ✓   |      |       |
| View all stores with rating                  |   ✓   |      |       |
| View users with filters and full details     |   ✓   |      |       |
| View ratings submitted to any store          |   ✓   |      |       |
| Browse stores, search by name or address     |       |  ✓   |       |
| Submit and modify own ratings (1 to 5)       |       |  ✓   |       |
| View own rating per store                    |       |  ✓   |       |
| View own store, average rating and raters    |       |      |   ✓   |

Access is enforced on the server with `authenticate` and `authorize(...roles)` on every route. Hiding links in the UI is not relied on for security.

## API overview

All endpoints are under `/api`. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint                       | Role  | Description                                              |
| ------ | ------------------------------ | ----- | -------------------------------------------------------- |
| POST   | `/auth/register`               | Public | Register a normal user                                  |
| POST   | `/auth/login`                  | Public | Returns `{ token, user }`                               |
| GET    | `/auth/me`                     | Any   | Current user                                             |
| PUT    | `/auth/password`               | Any   | `{ currentPassword, newPassword }`                       |
| GET    | `/stores`                      | User  | `?search=&sortBy=name\|address\|rating&order=asc\|desc`  |
| POST   | `/ratings`                     | User  | `{ storeId, rating }`; resubmitting updates the rating  |
| PUT    | `/ratings/:storeId`            | User  | `{ rating }`; modifies an existing rating                |
| GET    | `/admin/dashboard`             | Admin | Totals for users, stores and ratings                     |
| GET    | `/admin/users`                 | Admin | `?name=&email=&address=&role=&sortBy=&order=`            |
| POST   | `/admin/users`                 | Admin | Create a user, admin or owner                            |
| GET    | `/admin/users/:id`             | Admin | Full user details (includes store for owners)            |
| GET    | `/admin/stores`                | Admin | `?name=&email=&address=&sortBy=&order=`                  |
| POST   | `/admin/stores`                | Admin | `{ name, email, address, ownerId? }`                     |
| GET    | `/admin/stores/:id/ratings`    | Admin | Ratings and average for one store                        |
| GET    | `/owner/dashboard`             | Owner | Own store, average rating and rater list                 |

Sorting uses whitelisted keys per table, so unknown sort fields fall back to a default and are never placed into SQL.

## Design decisions

- **One rating per user per store** is enforced by a `UNIQUE (user_id, store_id)` constraint. Resubmitting a rating updates it.
- **One store per owner** is enforced by a `UNIQUE` constraint on `stores.owner_id`.
- **Average ratings** are calculated in the database, not stored, so they are always current.
- **Passwords** are stored only as bcrypt hashes.
- **Admin-created owners** are assigned to stores through `ownerId` when a store is created.

## Assumptions

- Store names follow the same 20 to 60 character rule as user names. The brief does not state a separate rule.
- The "view store-owner ratings" requirement is met by the admin endpoint `GET /admin/stores/:id/ratings`, which shows all ratings for a store.
- The "view normal and admin users" listing includes store owners too, and shows their role.

## Status

| Area                                          | Status       |
| --------------------------------------------- | ------------ |
| Database schema, constraints, seed            | Complete     |
| Backend API, validation, role-based access    | Complete     |
| Frontend routing, API client, auth state      | Complete     |
| Login and registration screens                | To do        |
| Administrator dashboard                       | To do        |
| Normal user dashboard (browse, search, rate)  | To do        |
| Store owner dashboard                         | To do        |
| Sorting controls and tables in the UI         | To do        |
| Responsive styling                            | To do        |

The backend is ready to use from any client, including the frontend pages still to be built.

## Next steps

1. Build the login and registration pages on top of `AuthContext`.
2. Build the three dashboards, with sortable tables and filter inputs that call the endpoints above.
3. Add responsive styling and a shared layout with a logout button.
