# CollabAI Hub – Project Structure

## Table of Contents
1. [Monorepo Overview](#monorepo-overview)
2. [Frontend Structure](#frontend-structure)
3. [Backend Services](#backend-services)
4. [Shared Packages](#shared-packages)
5. [Configuration & Environment](#configuration--environment)
6. [File Naming Conventions](#file-naming-conventions)
7. [Folder Organization Examples](#folder-organization-examples)

---

## Monorepo Overview

CollabAI Hub uses **Turborepo** for monorepo management with the following structure:

```
collab-ai-hub/
├── apps/                          # Application tier
│   ├── web/                       # Next.js frontend
│   └── docs/                      # Documentation
│
├── packages/                      # Shared packages & services
│   ├── shared-types/              # TypeScript types
│   ├── shared-utils/              # Common utilities
│   ├── shared-hooks/              # React hooks
│   ├── auth-service/              # Authentication microservice
│   ├── document-service/          # Document editing service
│   ├── task-service/              # Task management service
│   ├── chat-service/              # Real-time chat service
│   ├── meeting-service/           # Video meeting service
│   ├── ai-service/                # AI features service
│   └── analytics-service/         # Analytics service
│
├── infra/                         # Infrastructure & DevOps
│   ├── docker/                    # Docker configurations
│   ├── k8s/                       # Kubernetes manifests
│   ├── scripts/                   # Deployment scripts
│   └── terraform/                 # Infrastructure as Code
│
├── turbo.json                     # Turborepo configuration
├── package.json                   # Root package.json
├── tsconfig.json                  # Root TypeScript config
├── .eslintrc.json                 # ESLint configuration
└── .prettierrc                    # Code formatter config
```

---

## Frontend Structure

### apps/web/ (Next.js Application)

```
apps/web/
├── public/                        # Static assets
│   ├── icons/
│   ├── images/
│   └── fonts/
│
├── src/
│   ├── app/                       # Next.js App Router
│   │   ├── layout.tsx             # Root layout
│   │   ├── page.tsx               # Home page
│   │   ├── auth/
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── reset/page.tsx
│   │   ├── dashboard/
│   │   │   ├── page.tsx
│   │   │   ├── documents/
│   │   │   ├── tasks/
│   │   │   ├── chat/
│   │   │   └── meetings/
│   │   ├── workspace/
│   │   │   ├── [workspaceId]/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── documents/
│   │   │   │   ├── tasks/
│   │   │   │   ├── members/
│   │   │   │   └── settings/
│   │   └── api/                   # API routes (if needed)
│   │
│   ├── components/                # Reusable components
│   │   ├── common/                # Common UI components
│   │   │   ├── Button/
│   │   │   │   ├── Button.tsx
│   │   │   │   ├── Button.module.css
│   │   │   │   └── Button.test.tsx
│   │   │   ├── Input/
│   │   │   ├── Modal/
│   │   │   ├── Sidebar/
│   │   │   ├── Header/
│   │   │   └── Footer/
│   │   ├── auth/                  # Auth-specific components
│   │   │   ├── LoginForm/
│   │   │   ├── SignupForm/
│   │   │   └── AuthGuard/
│   │   ├── workspace/             # Workspace components
│   │   │   ├── WorkspaceList/
│   │   │   ├── WorkspaceHeader/
│   │   │   └── MembersList/
│   │   ├── document/              # Document editing components
│   │   │   ├── Editor/
│   │   │   ├── DocumentHeader/
│   │   │   ├── CollaboratorsList/
│   │   │   └── VersionHistory/
│   │   ├── task/                  # Task components
│   │   │   ├── TaskBoard/
│   │   │   ├── TaskCard/
│   │   │   ├── TaskDetail/
│   │   │   └── TaskForm/
│   │   ├── chat/                  # Chat components
│   │   │   ├── ChatWindow/
│   │   │   ├── MessageList/
│   │   │   ├── MessageInput/
│   │   │   └── ChannelList/
│   │   └── ai/                    # AI feature components
│   │       ├── AISidebar/
│   │       ├── AISummary/
│   │       ├── AISuggestion/
│   │       └── AIChat/
│   │
│   ├── hooks/                     # Custom React hooks
│   │   ├── useAuth.ts
│   │   ├── useWorkspace.ts
│   │   ├── useDocument.ts
│   │   ├── useTask.ts
│   │   ├── useChat.ts
│   │   ├── useSocket.ts           # Socket.io hook
│   │   ├── useRealtime.ts         # Real-time sync hook
│   │   └── useOffline.ts          # Offline sync hook
│   │
│   ├── store/                     # State management (Zustand)
│   │   ├── authStore.ts
│   │   ├── workspaceStore.ts
│   │   ├── documentStore.ts
│   │   ├── taskStore.ts
│   │   ├── chatStore.ts
│   │   └── uiStore.ts
│   │
│   ├── services/                  # API & external services
│   │   ├── api/
│   │   │   ├── graphql.ts         # GraphQL client
│   │   │   ├── auth.ts
│   │   │   ├── document.ts
│   │   │   ├── task.ts
│   │   │   ├── chat.ts
│   │   │   └── meeting.ts
│   │   ├── socket/
│   │   │   ├── socketClient.ts
│   │   │   ├── documentSync.ts
│   │   │   └── realtimeListeners.ts
│   │   └── storage/
│   │       ├── indexedDB.ts       # Offline storage
│   │       └── localStorage.ts
│   │
│   ├── utils/                     # Utility functions
│   │   ├── validators.ts
│   │   ├── formatters.ts
│   │   ├── helpers.ts
│   │   └── constants.ts
│   │
│   ├── types/                     # TypeScript types
│   │   ├── index.ts
│   │   └── api.ts
│   │
│   ├── styles/                    # Global styles
│   │   ├── globals.css
│   │   ├── variables.css
│   │   └── theme.css
│   │
│   └── middleware/                # Next.js middleware
│       └── auth.ts
│
├── __tests__/                     # Test files
│   ├── components/
│   ├── hooks/
│   ├── services/
│   └── utils/
│
├── next.config.js                 # Next.js config
├── tsconfig.json                  # TypeScript config
├── package.json
└── .env.example
```

### Key Frontend Files

**package.json** (apps/web/):
```json
{
  "name": "@collab-ai/web",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "next build",
    "start": "next start",
    "test": "jest --watch",
    "test:ci": "jest --ci",
    "lint": "eslint src",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "next": "^16.1.3",
    "react": "^19.2.0",
    "zustand": "^4.4.0",
    "@apollo/client": "^3.8.0",
    "socket.io-client": "^4.7.0",
    "react-dnd": "^16.0.0",
    "recharts": "^2.10.0",
    "zustand": "^4.4.0"
  }
}
```

---

## Backend Services

### packages/{service}/ Structure

Each microservice follows this pattern:

```
packages/document-service/
├── src/
│   ├── index.ts                   # Entry point
│   │
│   ├── resolvers/                 # GraphQL resolvers
│   │   ├── document.resolver.ts
│   │   ├── operation.resolver.ts
│   │   └── index.ts
│   │
│   ├── services/                  # Business logic
│   │   ├── DocumentService.ts
│   │   ├── CRDTService.ts         # CRDT sync
│   │   ├── OperationService.ts
│   │   └── SyncService.ts
│   │
│   ├── models/                    # Database models
│   │   ├── Document.ts
│   │   ├── Operation.ts
│   │   └── Version.ts
│   │
│   ├── controllers/               # Request handlers
│   │   ├── document.controller.ts
│   │   └── sync.controller.ts
│   │
│   ├── middleware/                # Express middleware
│   │   ├── auth.ts
│   │   ├── errorHandler.ts
│   │   └── requestLogger.ts
│   │
│   ├── types/                     # TypeScript types
│   │   ├── index.ts
│   │   ├── document.ts
│   │   └── events.ts
│   │
│   ├── events/                    # Event handling
│   │   ├── DocumentEvents.ts
│   │   └── handlers/
│   │       ├── onDocumentCreated.ts
│   │       ├── onOperationApplied.ts
│   │       └── onDocumentDeleted.ts
│   │
│   ├── utils/                     # Utilities
│   │   ├── logger.ts
│   │   ├── validators.ts
│   │   └── helpers.ts
│   │
│   ├── db/                        # Database
│   │   ├── migrations/
│   │   ├── seeds/
│   │   └── config.ts
│   │
│   ├── __tests__/                 # Tests
│   │   ├── services/
│   │   ├── resolvers/
│   │   ├── integration/
│   │   └── mocks/
│   │
│   └── grpc/                      # gRPC (if applicable)
│       ├── document.proto
│       └── generated/
│
├── Dockerfile                     # Docker image
├── docker-compose.override.yml    # Local dev compose
├── package.json
├── tsconfig.json
├── jest.config.js
├── .env.example
└── README.md
```

### Service Organization Example (Document Service)

```
packages/document-service/src/
├── index.ts
│
├── services/
│   ├── DocumentService.ts         # Document CRUD
│   │   ├── createDocument()
│   │   ├── updateDocument()
│   │   ├── deleteDocument()
│   │   ├── getDocument()
│   │   └── listDocuments()
│   │
│   ├── CRDTService.ts             # CRDT operations
│   │   ├── initializeCRDT()
│   │   ├── applyOperation()
│   │   ├── transformOperation()
│   │   └── resolveConflict()
│   │
│   ├── OperationService.ts        # Operation tracking
│   │   ├── recordOperation()
│   │   ├── getHistory()
│   │   └── revertOperation()
│   │
│   └── SyncService.ts             # Real-time sync
│       ├── broadcastOperation()
│       ├── syncWithClient()
│       └── handleOfflineOps()
│
├── resolvers/
│   ├── document.resolver.ts       # GraphQL resolvers
│   │   ├── Query.document()
│   │   ├── Query.documents()
│   │   ├── Mutation.createDocument()
│   │   ├── Mutation.updateDocument()
│   │   └── Subscription.documentUpdated()
│   │
│   └── operation.resolver.ts
│       ├── Query.operations()
│       └── Subscription.operationApplied()
│
└── models/
    ├── Document.ts                # Prisma model
    │   ├── id: String (PK)
    │   ├── title: String
    │   ├── content: String
    │   ├── workspaceId: String (FK)
    │   ├── ownerId: String (FK)
    │   ├── createdAt: DateTime
    │   └── updatedAt: DateTime
    │
    └── Operation.ts               # Prisma model
        ├── id: String (PK)
        ├── documentId: String (FK)
        ├── userId: String (FK)
        ├── type: String
        ├── position: Int
        ├── content: String
        └── timestamp: DateTime
```

---

## Shared Packages

### packages/shared-types/

```
packages/shared-types/
├── src/
│   ├── index.ts                   # Main export
│   │
│   ├── common/
│   │   ├── User.ts
│   │   ├── Workspace.ts
│   │   └── Pagination.ts
│   │
│   ├── document/
│   │   ├── Document.ts
│   │   ├── Operation.ts
│   │   └── CRDT.ts
│   │
│   ├── task/
│   │   ├── Task.ts
│   │   ├── TaskBoard.ts
│   │   └── TaskStatus.ts
│   │
│   ├── chat/
│   │   ├── Message.ts
│   │   ├── Channel.ts
│   │   └── Reaction.ts
│   │
│   ├── meeting/
│   │   └── Meeting.ts
│   │
│   ├── ai/
│   │   ├── AIPrediction.ts
│   │   ├── AISummary.ts
│   │   └── AISentiment.ts
│   │
│   └── api/
│       ├── GraphQLTypes.ts
│       ├── APIErrors.ts
│       └── APIResponses.ts
│
├── tsconfig.json
└── package.json
```

### packages/shared-utils/

```
packages/shared-utils/
├── src/
│   ├── index.ts
│   │
│   ├── logger/
│   │   ├── Logger.ts              # Winston logger
│   │   └── formatters.ts
│   │
│   ├── validators/
│   │   ├── email.ts
│   │   ├── document.ts
│   │   └── task.ts
│   │
│   ├── formatters/
│   │   ├── date.ts
│   │   ├── text.ts
│   │   └── number.ts
│   │
│   ├── crypto/
│   │   ├── jwt.ts
│   │   └── hash.ts
│   │
│   └── helpers/
│       ├── array.ts
│       ├── object.ts
│       └── string.ts
│
└── package.json
```

### packages/shared-hooks/

```
packages/shared-hooks/
├── src/
│   ├── useAuth.ts                 # Auth hook
│   ├── useWorkspace.ts            # Workspace hook
│   ├── useDocument.ts             # Document hook
│   ├── useTask.ts                 # Task hook
│   ├── useSocket.ts               # Socket.io hook
│   └── useRealtime.ts             # Real-time sync hook
│
└── package.json
```

---

## Configuration & Environment

### Root Configuration Files

**turbo.json**:
```json
{
  "globalDependencies": ["package.json"],
  "pipeline": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "outputs": ["dist/**"],
      "cache": true
    },
    "test": {
      "cache": false
    },
    "lint": {
      "cache": false
    },
    "type-check": {
      "cache": false
    }
  }
}
```

**tsconfig.json** (root):
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "lib": ["ES2020", "DOM"],
    "jsx": "react-jsx",
    "strict": true,
    "moduleResolution": "node",
    "resolveJsonModule": true,
    "baseUrl": ".",
    "paths": {
      "@collab-ai/*": ["packages/*/src"],
      "@/*": ["apps/web/src"]
    }
  }
}
```

### Environment Files

**.env.example** (root):
```bash
# Node environment
NODE_ENV=development

# API Gateway
API_GATEWAY_PORT=4000
API_GATEWAY_REDIS_URL=redis://localhost:6379

# Services
AUTH_SERVICE_PORT=4001
DOC_SERVICE_PORT=4002
TASK_SERVICE_PORT=4003
CHAT_SERVICE_PORT=4004
MEETING_SERVICE_PORT=4005
AI_SERVICE_PORT=4006
ANALYTICS_PORT=4007

# Databases
POSTGRES_URL=postgresql://collab:localdev@localhost:5432/collab_hub
MONGODB_URL=mongodb://collab:localdev@localhost:27017/collab_hub

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-secret-key-change-in-prod
JWT_EXPIRY=900

# Kafka
KAFKA_BROKERS=localhost:9092

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:4000/graphql
NEXT_PUBLIC_WS_URL=ws://localhost:4003/socket.io
```

---

## File Naming Conventions

### TypeScript Files
```
camelCase for files containing:
  • Services: DocumentService.ts
  • Utils: formatDate.ts
  • Hooks: useAuth.ts
  • Stores: authStore.ts

PascalCase for files containing:
  • Components: Button.tsx
  • Types: User.ts
  • Models: Document.ts
  • Classes: CRDTService.ts
```

### Test Files
```
✓ Same name as source + .test.ts
  Button.tsx → Button.test.tsx
  
✓ Same name as source + .spec.ts
  useAuth.ts → useAuth.spec.ts
```

### Directory Structure Rules
```
✓ Plural for collections: components/, services/, hooks/
✓ Feature folders: auth/, document/, task/
✓ Index files for exports: src/components/index.ts
```

### Example File Names

**Frontend**:
```
components/
  ├── Button.tsx
  ├── Button.module.css
  ├── Button.test.tsx
  └── index.ts

hooks/
  ├── useAuth.ts
  ├── useDocument.ts
  └── useSocket.ts

services/
  ├── api/
  │   └── graphql.ts
  └── socket/
      └── socketClient.ts
```

**Backend**:
```
services/
  ├── DocumentService.ts
  ├── CRDTService.ts
  └── SyncService.ts

resolvers/
  └── document.resolver.ts

models/
  ├── Document.ts
  └── Operation.ts

events/
  └── DocumentEvents.ts
```

---

## Folder Organization Examples

### Adding a New Feature (Task Management)

```
1. Create feature types
   packages/shared-types/src/task/Task.ts

2. Create feature service
   packages/task-service/src/services/TaskService.ts

3. Create GraphQL resolver
   packages/task-service/src/resolvers/task.resolver.ts

4. Create frontend components
   apps/web/src/components/task/
   ├── TaskBoard.tsx
   ├── TaskCard.tsx
   ├── TaskForm.tsx
   └── index.ts

5. Create frontend hooks
   packages/shared-hooks/src/useTask.ts

6. Create frontend store
   apps/web/src/store/taskStore.ts

7. Create tests
   packages/task-service/src/__tests__/
   apps/web/__tests__/components/task/
```

### Adding a Database Migration

```
packages/{service}/
├── db/
│   ├── migrations/
│   │   ├── 001_initial.sql
│   │   ├── 002_add_documents.sql
│   │   └── migration.lock
│   │
│   ├── seeds/
│   │   ├── development.ts
│   │   └── production.ts
│   │
│   ├── schema.prisma
│   └── client.ts
```

---

## Summary

This structure ensures:
- ✅ Clear separation of concerns
- ✅ Easy code navigation
- ✅ Scalable monorepo
- ✅ Shared code reuse
- ✅ Independent service deployment
- ✅ Type safety across packages
- ✅ Consistent conventions

**Key Benefits**:
- Single source of truth for types
- Shared utilities reduce duplication
- Each service is independently testable
- Frontend and backend clearly separated
- Infrastructure code organized together
