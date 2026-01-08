# CollabAI Hub – System Architecture

## Table of Contents
1. [Executive Overview](#executive-overview)
2. [High-Level Architecture](#high-level-architecture)
3. [System Components](#system-components)
4. [Data Flow](#data-flow)
5. [Microservices Architecture](#microservices-architecture)
6. [Real-Time Engine](#real-time-engine)
7. [Event-Driven Design](#event-driven-design)
8. [Real-Time Sync Model (CRDT/OT)](#real-time-sync-model)
9. [Offline-First Strategy](#offline-first-strategy)
10. [Scalability & Performance](#scalability--performance)

---

## Executive Overview

**CollabAI Hub** is an open-source, real-time collaborative workspace combining:
- Real-time document editing (Google Docs)
- Task & workflow management (Jira)
- Messaging & discussions (Slack)
- Meeting scheduling & notes
- AI-powered insights and summaries
- Productivity analytics

The system is built on a **microservices architecture** with:
- **Frontend**: Next.js 16.1 + React 19.2 + TypeScript
- **Backend**: Node.js 25 + GraphQL Federation + gRPC
- **Databases**: PostgreSQL 18, MongoDB 8.0, Redis
- **Real-Time**: Socket.io + Kafka + BullMQ
- **AI**: TensorFlow.js, Transformers.js, ml5.js

---

## High-Level Architecture

### 3-Tier Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER (Browser)                   │
│        Next.js 16.1 + React 19.2 + TypeScript               │
│    Zustand | RTK Query | React DnD | Socket.io Client       │
└─────────────────────────────────┬───────────────────────────┘
                                  │
                    ┌─────────────┴──────────────┐
                    │ GraphQL + Socket.io        │
                    │ WebSocket                  │
                    │                            │
┌───────────────────▼──────────────────────────▼──────────────┐
│              API GATEWAY LAYER                               │
│   Apollo Federation Gateway (GraphQL)                        │
│   JWT Auth | Rate Limiting | Request Logging                │
└─┬────────────────┬─────────────────┬──────────────┬────────┬┘
  │                │                 │              │        │
  │ gRPC           │ gRPC            │ gRPC         │ gRPC   │
  │                │                 │              │        │
┌─▼──────┐  ┌──────▼────┐  ┌────────▼────┐  ┌──────▼─┐  ┌──▼────────┐
│  Auth   │  │ Document  │  │    Task     │  │ Chat   │  │ Analytics │
│Service  │  │ Service   │  │  Service    │  │Service │  │ Service   │
└────┬────┘  └──────┬────┘  └────────┬────┘  └──────┬─┘  └──┬────────┘
     │              │               │             │        │
     │ PostgreSQL   │ PostgreSQL    │ MongoDB    │        │
     │              │ + JSONB       │            │        │
┌────▼──────────────▼───────────────▼────────────▼────────▼────────┐
│                    DATA LAYER                                     │
│  PostgreSQL 18 | MongoDB 8 | Redis (Caching, Sessions, PubSub)   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│              REAL-TIME & EVENT LAYER                        │
│  Socket.io Gateway | Kafka (Event Sourcing) | Redis Streams │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│         BACKGROUND PROCESSING & AI LAYER                    │
│  BullMQ Workers | AI Service (TensorFlow.js) | Kafka Consumers
└─────────────────────────────────────────────────────────────┘
```

---

## System Components

### Frontend (Next.js 16.1)
- **Purpose**: User-facing web application
- **Tech Stack**: React 19.2, TypeScript, Zustand, RTK Query, Socket.io-client
- **Responsibilities**:
  - Rendering UI for all pages (dashboard, documents, tasks, chat, etc.)
  - Client-side state management (user context, workspace, real-time presence)
  - Real-time socket connections
  - Offline-first capability with IndexedDB
  - Conflict-free document editing (CRDT replica)

### API Gateway (Apollo Federation Gateway)
- **Purpose**: Single entry point for all client requests
- **Tech Stack**: Node.js 25, Apollo Server, GraphQL Federation
- **Responsibilities**:
  - Federate GraphQL schemas from all microservices
  - Route queries/mutations to appropriate services
  - Centralized authentication/authorization
  - Rate limiting and request logging
  - WebSocket upgrade for Socket.io connections

### Microservices (Node.js 25)
Each service exposes:
- GraphQL subgraph for federation
- gRPC interface for internal service-to-service communication
- REST endpoints (fallback/health checks)

**Core Services**:
1. **Auth Service**: User authentication, roles, permissions
2. **Document Service**: Real-time document collaboration, CRDT logic
3. **Task Service**: Task boards, sprints, dependencies
4. **Chat Service**: Channels, threads, real-time messaging
5. **Meeting Service**: Meeting scheduling, notes, agendas
6. **AI Service**: TensorFlow.js inference, summaries, sentiment detection
7. **Analytics Service**: Event aggregation, metrics, predictions

### Data Layer
- **PostgreSQL 18**: Structured data (users, workspaces, documents, metadata)
- **MongoDB 8.0**: Semi-structured data (tasks, chats, meetings, versions)
- **Redis**: Caching, sessions, real-time state, pub/sub

### Real-Time Engine
- **Socket.io**: Bidirectional client-server communication
- **Kafka**: Event sourcing and distributed event streaming
- **Redis Streams**: Alternative to Kafka for lower-scale deployments

### Background Processing
- **BullMQ**: Job queue for heavy operations (analytics, notifications)
- **Workers**: Dedicated processes for async work

---

## Data Flow

### 1. User Edits Document

```
User Types in Document Editor
    ↓
Client-side CRDT captures operation (insert/delete/format)
    ↓
Zustand updates local state (optimistic)
    ↓
Socket.io sends { op, userId, timestamp } to Document Service
    ↓
Document Service applies CRDT transformation
    ↓
PostgreSQL updated (JSONB content + version)
    ↓
Kafka event emitted: { DOCUMENT_EDIT_APPLIED, ... }
    ↓
Socket.io broadcasts to all connected clients
    ↓
Clients apply CRDT ops → UI updates
    ↓
Analytics Service consumes event → updates metrics
    ↓
AI Service consumes event → triggers analysis (if configured)
```

### 2. User Moves Task Card

```
User drags task card to "Done" column
    ↓
React DnD handler triggers update mutation
    ↓
RTK Query optimistic UI update
    ↓
GraphQL mutation sent to Task Service
    ↓
Task Service validates (auth, board membership, dependencies)
    ↓
MongoDB task document updated
    ↓
Kafka event: { TASK_MOVED, ... }
    ↓
Socket.io notifies all members of workspace
    ↓
Analytics updates board metrics
    ↓
(Optional) AI detects completion → updates predictive model
```

### 3. AI Generates Summary

```
User clicks "Summarize" on document
    ↓
Client sends GraphQL mutation with document context
    ↓
API Gateway routes to AI Service
    ↓
AI Service fetches full document content + revision history
    ↓
TensorFlow.js / Transformers.js runs summarization model
    ↓
Result stored in PostgreSQL (ai_results table)
    ↓
GraphQL subscription pushes result to client
    ↓
User sees suggestion in UI; can accept/reject
    ↓
Accepted suggestions logged to Kafka (audit trail)
```

---

## Microservices Architecture

### Separation of Concerns

```
┌────────────────────────────────────────────────┐
│     API Gateway (GraphQL Federation)           │
│     - Federated schema stitching               │
│     - Auth middleware                          │
│     - Rate limiting, logging                   │
└─────────────┬──────────────────────────────────┘
              │
    ┌─────────┴─────────────┬────────────┬──────────────────┐
    │                       │            │                  │
┌───▼────────────┐  ┌───────▼──────┐ ┌──▼────────────┐ ┌───▼──────────────┐
│  Auth Service  │  │ Document Svc │ │  Task Service │ │  Chat Service    │
│                │  │              │ │               │ │                  │
│ Responsibilities:
│ - User signup  │  │ - CRDT sync  │ │ - Boards      │ │ - Channels       │
│ - Login        │  │ - Versions   │ │ - Sprints     │ │ - Threads        │
│ - OAuth2       │  │ - Comments   │ │ - Dependencies│ │ - Mentions       │
│ - Roles, perms │  │ - FTS search │ │ - Analytics   │ │ - Notifications  │
└───────────────┘  └──────────────┘ └───────────────┘ └──────────────────┘
     PostgreSQL        PostgreSQL      MongoDB         MongoDB + Redis
     (users,roles)     (docs,meta)     (tasks,boards)  (messages,cache)

┌────────────────────┐  ┌─────────────────┐  ┌──────────────────┐
│ Meeting Service    │  │  AI Service     │  │ Analytics Service│
│                    │  │                 │  │                  │
│ - Scheduling       │  │ - Summarization │  │ - Event consume  │
│ - Notes, agendas   │  │ - Sentiment     │  │ - Aggregation    │
│ - Action items     │  │ - Suggestions   │  │ - Predictions    │
│ - Transcripts      │  │ - Analysis      │  │ - Reports        │
└────────────────────┘  └─────────────────┘  └──────────────────┘
  PostgreSQL             TensorFlow.js         PostgreSQL
  (meetings, notes)      (in-memory models)    (materialized views)
```

### Service Communication

**Internal (gRPC)**:
- High-throughput, low-latency.
- Auth Service → Document Service (verify user permissions).
- Document Service → AI Service (prepare inference context).

**External (GraphQL)**:
- Federation via Apollo Gateway.
- Client applications consume stitched schema.

**Async (Kafka)**:
- Events for audit trails and eventual consistency.
- Analytics and AI services consume events independently.

---

## Real-Time Engine

### Socket.io Gateway

```
┌─────────────────────────────────────────────────────────┐
│         Socket.io Connection Handler                    │
│  ws://localhost:3001/socket.io (or wss:// in prod)     │
└────────────┬────────────────────────────────────────────┘
             │
    ┌────────┴──────────┬───────────────┬─────────────┐
    │                   │               │             │
  Namespace:          Namespace:      Namespace:    Namespace:
  /documents          /tasks          /chat         /presence
  - joinDoc           - boardJoined   - chatJoined  - userOnline
  - leaveDoc          - taskMoved     - messageSent - userOffline
  - documentOp        - taskCreated   - typing      - userIdleTimeout
  - cursorMove        - taskDeleted   - reaction
  - comment           - sprintUpdated
```

### Room Management

```
Socket.io Rooms:
- workspace:<workspaceId>      → all workspace members
- document:<documentId>        → all editing this document
- board:<boardId>              → all viewing this board
- channel:<channelId>          → all in this channel
- user:<userId>                → user's presence broadcast
```

### Message Buffering & Acknowledgment

```
Client sends:
{
  "event": "documentOp",
  "data": { "op": {...}, "clientId": "uuid" }
}
            ↓
Server receives, applies CRDT
            ↓
Server responds with:
{
  "ack": true,
  "clientId": "uuid",
  "serverVersion": 42
}
            ↓
Client marks operation as confirmed
```

---

## Event-Driven Design

### Kafka Topics & Partitioning

| Topic | Partitions | Key | Purpose |
|-------|-----------|-----|---------|
| `document.events` | workspace_id | document_id | Document edit audit |
| `task.events` | workspace_id | task_id | Task lifecycle |
| `chat.events` | workspace_id | channel_id | Message audit |
| `ai.requests` | document_id | ai_type | AI inference requests |
| `ai.responses` | workspace_id | ai_id | AI inference results |
| `analytics.events` | workspace_id | metric_type | Aggregation input |
| `audit.events` | workspace_id | user_id | Security audit |

### Event Envelope Standard

```json
{
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "eventType": "DOCUMENT_EDIT_APPLIED",
  "version": 1,
  "timestamp": "2026-01-07T12:00:00Z",
  "workspaceId": "workspace-123",
  "userId": "user-456",
  "correlationId": "req-789",
  "aggregateId": "document-xyz",
  "aggregateType": "Document",
  "payload": {
    "documentId": "document-xyz",
    "operation": {
      "type": "insert",
      "content": "Hello",
      "position": 42
    },
    "version": 100
  },
  "metadata": {
    "ipAddress": "192.168.1.1",
    "userAgent": "Mozilla/5.0..."
  }
}
```

### Consumer Pattern (Dead-Letter Queue)

```
┌──────────────────────┐
│  Kafka Topic         │
└──────────┬───────────┘
           │
    ┌──────▼────────┐
    │  Consumer     │
    │  Group: xyz   │
    └──────┬────────┘
           │
    ┌──────▼──────────────────┐
    │  Process Event          │
    │  - Parse + Validate     │
    │  - Transform            │
    │  - Store/Update DB      │
    └──────┬───────────────────┘
           │
        Success?
        /    \
      Yes    No
      /        \
     ✓        Retry
              (exponential backoff)
              /    \
          Retry Exhausted?
          /           \
        No             Yes
        /               \
     Retry          Dead-Letter Topic
                    (dlq.xyz)
                         │
                    (Manual review)
```

---

## Real-Time Sync Model (CRDT/OT)

### Conflict-Free Replicated Data Type (CRDT)

**Approach**: Yjs library or custom CRDT implementation.

```
Client A                          Client B
─────────                         ─────────
Local state: "Hello"              Local state: "Hello"
        │                                │
        ├─→ Insert "X" at pos 3         │
        │   Local: "HelXlo"             │
        │                               ├─→ Insert "Y" at pos 2
        │                               │   Local: "HeYllo"
        │
    Send Op                        Send Op
    ("Ins", 3, "X")                ("Ins", 2, "Y")
        │                               │
        ├──────────────┬────────────────┤
        │              │                │
        ▼              ▼                ▼
    [Server CRDT Engine]
    - Transform both ops via CRDT function
    - Merge: resulting state = "HeYXllo"
    - Broadcast to all clients
        │
        ├─────────────┬──────────────┤
        │             │              │
        ▼             ▼              ▼
    Client A      Client B      Client C
    "HeYXllo"     "HeYXllo"     "HeYXllo"
    
✓ No conflicts
✓ Consistent state
✓ Commutative operations
```

### Operation Types

```typescript
interface CRDT_Op {
  type: 'insert' | 'delete' | 'format';
  position: number;
  content?: string;
  format?: { bold?: boolean; italic?: boolean };
  clientId: string;
  timestamp: number;
  parentOpId?: string;  // for causal ordering
}
```

### Offline Sync on Reconnect

```
User offline (browser detects connection loss)
    ↓
Client queues all operations in IndexedDB:
[Op1, Op2, Op3, ...]
    ↓
Connection restored
    ↓
Client fetches server version number
    ↓
Client compares local vs server:
  - Already applied: [Op1, Op2]
  - Not yet applied: [Op3, Op4]
    ↓
Client sends [Op3, Op4] to server
    ↓
Server applies CRDT transform + merges
    ↓
Server responds with merged state + acks
    ↓
Client syncs local state
    ↓
✓ No data loss, conflicts resolved
```

---

## Offline-First Strategy

### Local Storage Layers

1. **IndexedDB**:
   - Full document CRDT state.
   - Task board cache.
   - Chat message history.
   - Pending operations queue.

2. **localStorage**:
   - Session token (if using token auth).
   - User preferences.
   - UI state (collapsed panels, etc.).

### Sync Protocol

```
Phase 1: Detect Offline
- SW detects connection loss or explicit offline mode
- Queue all user operations locally

Phase 2: Continue Working
- Document edits queued in IndexedDB
- Task moves cached locally
- Messages stored in memory/IndexedDB

Phase 3: Reconnect Detection
- SW detects connection restored
- Emit "sync_start" event

Phase 4: Reconciliation
- Client fetches server state (version, lastSync)
- Compare local vs remote
  - If remote newer: fetch delta and merge
  - If local newer: push local ops with CRDT resolution

Phase 5: Sync Complete
- All ops applied or resolved
- Emit "sync_complete" event
- UI updates from authoritative state
```

### Example: Document Offline Editing

```typescript
// Client (offline)
const localOps = [];

function editDocument(text: string) {
  const op = { type: 'insert', content: text, pos: cursor };
  localOps.push(op);
  indexedDB.save('pending_ops', localOps);
  // Apply to local CRDT
  applyLocalOp(op);
}

// Reconnect handler
async function handleReconnect() {
  const serverState = await fetchServerState(docId);
  const lastSyncVersion = await indexedDB.get('lastSyncVersion', docId);
  
  if (serverState.version > lastSyncVersion) {
    // Remote changed: fetch delta
    const delta = await fetchDocumentDelta(docId, lastSyncVersion);
    mergeWithLocalOps(delta, localOps);
  }
  
  // Push local ops to server
  await uploadOps(docId, localOps);
  
  // Clear queue
  localOps = [];
  await indexedDB.clear('pending_ops');
}
```

---

## Scalability & Performance

### Horizontal Scaling

- **Stateless services**: Each microservice can scale horizontally behind load balancers.
- **Socket.io adapter**: Redis adapter enables Socket.io to scale across multiple gateway instances.
- **Database replication**: PostgreSQL replicas for read-heavy queries.
- **Kafka partitioning**: By `workspace_id` ensures even load distribution.

### Performance Targets

| Metric | Target | Mechanism |
|--------|--------|-----------|
| GraphQL query p95 | <100ms | Query batching, DataLoader, Redis caching |
| Document sync latency | <200ms | Socket.io, CRDT local application |
| Task board load | <500ms | Pagination, lazy loading, caching |
| AI inference latency | <2s | Client-side TensorFlow.js, model caching |
| Kafka event latency | <1s | Partitioning, consumer optimization |

### Caching Strategy

```
┌─────────────────────────────────────────────┐
│  Redis Cache Layers                         │
├─────────────────────────────────────────────┤
│ L1: Session cache                           │
│     Key: session:<sessionId>                │
│     TTL: 24 hours                           │
│     Pattern: Read-through cache             │
│                                             │
│ L2: Workspace metadata cache                │
│     Key: workspace:<id>:metadata            │
│     TTL: 1 hour                             │
│     Pattern: Write-through on mutations     │
│                                             │
│ L3: Document snapshot cache                 │
│     Key: doc:<id>:snapshot                  │
│     TTL: 30 minutes                         │
│     Pattern: Invalidated on edit            │
│                                             │
│ L4: User presence cache                     │
│     Key: workspace:<id>:presence            │
│     TTL: 5 minutes (sliding)                │
│     Pattern: Real-time via Socket.io        │
└─────────────────────────────────────────────┘
```

### Database Query Optimization

**PostgreSQL**:
- Full-text search indexes (GIN, GIST).
- Partitioning on high-volume tables (by date, workspace_id).
- Materialized views for analytics aggregations.
- Prepared statements to prevent SQL injection.

**MongoDB**:
- Text indexes for search.
- Compound indexes on frequently filtered fields.
- TTL indexes for automatic cleanup.
- Aggregation pipeline optimization.

---

## Architecture Diagrams (Mermaid)

### Component Interaction

```mermaid
graph LR
    A["Browser Client\n(Next.js + React)"] -->|GraphQL| B["API Gateway\n(Apollo Federation)"]
    A -->|Socket.io| C["Socket.io Gateway"]
    B -->|gRPC| D["Auth Service"]
    B -->|gRPC| E["Document Service"]
    B -->|gRPC| F["Task Service"]
    E -->|Kafka| G["Kafka Broker"]
    F -->|Kafka| G
    C -->|Kafka| G
    G -->|Consume| H["Analytics Service"]
    G -->|Consume| I["AI Service"]
    D -->|PostgreSQL| J[("PostgreSQL\n(Auth, Users)")]
    E -->|PostgreSQL| K[("PostgreSQL\n(Documents)")]
    F -->|MongoDB| L[("MongoDB\n(Tasks)")]
    H -->|PostgreSQL| M[("PostgreSQL\n(Analytics)")]
    C -->|Redis| N[("Redis\n(Cache, Sessions)")]
    I -->|TensorFlow.js| O["AI Models"]
```

### Request Flow (Document Edit)

```mermaid
sequenceDiagram
    Client->>+Document Service: POST /graphql (updateContent mutation)
    Document Service->>Document Service: Validate CRDT ops
    Document Service->>+PostgreSQL: Update JSONB content
    PostgreSQL-->>-Document Service: ACK
    Document Service->>+Kafka: Emit DOCUMENT_EDIT_APPLIED event
    Kafka-->>-Document Service: ACK
    Document Service-->>-Client: Return updated document + version
    Client->>-Client: Apply optimistic UI update
    Kafka->>Analytics Service: Deliver event
    Kafka->>AI Service: Deliver event (if configured)
    Socket.io Gateway->>+All Clients: Broadcast document update (Socket.io)
    All Clients-->>-Socket.io Gateway: ACK
```

---

## Summary

CollabAI Hub's architecture is:
- **Modular**: Independent microservices with clear boundaries.
- **Real-time**: Socket.io for instant updates, CRDT for conflict-free sync.
- **Scalable**: Horizontally scalable services, Kafka for event distribution.
- **Resilient**: Offline-first support, idempotent event handlers, retry mechanisms.
- **Observable**: Event sourcing for audit trails, structured logging, metrics collection.

This foundation enables a production-grade collaborative workspace that scales to tens of thousands of concurrent users while maintaining data consistency and responsiveness.
