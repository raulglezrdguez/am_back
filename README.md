# GraphQL API Server

A production-ready GraphQL API built with Apollo Server, Express and MongoDB, featuring Firebase Authentication, a MongoDB profile mirror and comprehensive testing.

## Deployment

This API is deployed to a private environment. Access is restricted to authorized clients.

## Features

- 🚀 **GraphQL API** - Apollo Server v5 with Express 5 integration
- 🔐 **Secure Authentication** - Firebase Authentication (ID tokens verified by the Admin SDK); no passwords stored in MongoDB
- 🗄️ **Database** - MongoDB with Mongoose ODM
- 📱 **Firebase Integration** - Registration, login (email/password and Google), email verification and password reset handled by the Firebase client SDK
- 🛡️ **Security** - Rate limiting, CORS protection, and input validation
- 📝 **Logging** - Structured logging with Pino
- 🧪 **Testing** - Jest unit and integration tests with in-memory MongoDB
- 📦 **ES Modules** - Modern JavaScript module system
- 🔧 **Developer Experience** - TypeScript, nodemon, and hot reloading

## Prerequisites

- Node.js 24 LTS (minimum 22.18)
- MongoDB 6.x (local or Atlas)
- Firebase project with service account credentials
- npm package manager

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/raulglezrdguez/am_back.git
cd back
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Setup environment variables

Create a base64 string from your firebase configuration project file with sensitive information to put in your .env file.

In linux and macOS:

```bash
base64 -i firebase-admin.json
```

Create a .env file in the root directory.

```bash
# Server
PORT=5050
NODE_ENV=development

# Database
MONGO_URI=mongodb://localhost:27017/your-database-name
# or for MongoDB Atlas
# MONGO_URI=mongodb+srv://<username>:<password>@cluster0.xxx.mongodb.net/<database-name>

# Firebase (download from Firebase Console)
FIREBASE_SERVICE_ACCOUNT=<base64 of service-account.json — see steps below>

```

> 🔐 Never commit your `firebase-admin.json` or the base64 string. Rotate the service account key immediately if it leaks.

### 4. Running the backend

Development mode

```bash
npm run dev
```

Starts the server with nodemon and ts-node for hot reloading. The API will be available at http://localhost:5050

Production mode

```bash
  npm ci
  npm run build
  npm start
```

## Testing

Run all test with coverage

```bash
npm run test
```

Run unit tests only

```bash
npm run test:unit
```

Run integration tests only

```bash
npm run test:int
```

Test features

- Unit Tests: Individual function and module testing
- Integration Tests: API endpoint testing with Supertest
- In-Memory DB: MongoDB Memory Server for isolated testing
- Coverage: Comprehensive coverage reporting
- Open Handles Detection: Detects resource leaks in tests

## Available scripts

| Script              | Description                              |
| ------------------- | ---------------------------------------- |
| `npm start`         | Start production server                  |
| `npm run dev`       | Start development server with hot reload |
| `npm test`          | Run all tests with coverage              |
| `npm run test:unit` | Run unit tests only                      |
| `npm run test:int`  | Run integration tests only               |
| `npm run build`     | Build code                               |
| `npm run typecheck` | Check code                               |
| `npm run dev`       | Run development server                   |
| `tsx watch`         | Typescript watch                         |

## Health

- `GET /api/health/live` — liveness. Never queries dependencies.
- `GET /api/health/ready` — readiness. 503 if Mongo or the dedicated audit DB are down, or during draining. 200 degraded if Redis or Firebase fail (they are not critical).
- `GET /health` — legacy alias of readiness.

## Audit

`audit_logs` lives in a dedicated database (`MONGO_AUDIT_URI`) and is append-only across three layers: Mongoose hooks, collection validator, and Mongo `insert` role. The application user has no access to that database.

Scripts (always with the admin/archiver user, never with the app user):

    npm run audit:roles     # users and roles (idempotent)
    npm run audit:indexes   # validator + indexes
    npm run audit:migrate   # dry-run; AUDIT_MIGRATE_APPLY=true to apply
    npm run audit:archive   # dry-run; AUDIT_ARCHIVE_APPLY=true to apply
    npm run audit:purge     # dry-run; AUDIT_PURGE_APPLY=true to apply

Requirements: replica set (write concern `majority`), `authSource=admin` in the URIs, and `MONGO_AUDIT_URI` mandatory in production.

## Docker

```bash
  docker build -t am-back .
  docker run --rm -p 5050:5050 --env-file .env am-back
```

## API endpoints

GraphQL endpoint

```
POST /graphql
```

GraphQL Playground (development)

```
GET /graphql
```

Health check

```
GET /health
```

## Key technologies

| Category        | Technology                 |
| --------------- | -------------------------- |
| **Runtime**     | Node.js with ES Modules    |
| **Language**    | TypeScript                 |
| **GraphQL**     | Apollo Server 5            |
| **HTTP Server** | Express 5                  |
| **Database**    | MongoDB 6.x + Mongoose 8.x |
| **Auth**        | Firebase Authentication    |
| **Firebase**    | Firebase Admin SDK         |
| **Testing**     | Jest 30 + Supertest        |
| **Logging**     | Pino                       |
| **Security**    | express-rate-limit, cors   |

### Security features

- **Fail-fast environment validation**: app refuses to start without `MONGO_URI`; Firebase credentials are required at boot when `AUTH_FIREBASE_REQUIRED=true`
- **Firebase ID tokens**: verified with `verifyIdToken(token, true)` (`checkRevoked`); no local JWT or bcrypt
- **REST auth**: `POST /api/auth/sync-user`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/email-verification-requested`, `GET /api/auth/me`
- **Email/password reset**: handled entirely by the Firebase client SDK; the backend only records the intent
- **No auto-provisioning**: `sync-user` is the only writer of the `User` mirror (upsert by `firebaseUid`)
- **Token revocation checks**: logout revokes refresh tokens (`AUTH_REVOKE_ON_LOGOUT`)
- **IDOR protections**: all resource queries are scoped by `author`, returning `NOT_FOUND` for foreign resources
- **Rate limiting**: prevents brute force and enumeration
- **CORS**: strict origin whitelist
- **Introspection & playground disabled in production**

## Contributing

1. Fork the repository
2. Create a feature branch (git checkout -b feature/amazing-feature)
3. Write tests for your changes
4. Ensure all tests pass (npm test)
5. Commit your changes (git commit -m 'Add amazing feature')
6. Push to the branch (git push origin feature/amazing-feature)
7. Open a Pull Request

### License

This project is licensed under the [MIT License](https://opensource.org/licenses/MIT) - see the LICENSE file for details.

GraphQL API server built with ❤️ and modern backend technologies.
