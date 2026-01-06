# ARCHITECTURE.md - CollabAI Hub System Design

## 🏗️ System Architecture Overview

CollabAI Hub is built as a **microservices-based, event-driven architecture** with a clear separation of concerns across 5 independent services, communicating via gRPC (internal) and GraphQL (client-facing).

---

## 📊 High-Level System Diagram

```
                          ┌─────────────────┐
                          │  Web Browser    │
                          │ (Next.js Client)│
                          └────────┬────────┘
                                   │
                    ┌──────────────┼──────────────┐
                    │              │              │
              (HTTP/REST)   (WebSocket)    (GraphQL)
                    │              │              │
         ┌──────────▼──────────────▼──────────────▼─────────┐
         │         API Gateway (Express/Fastify)            │
         │  ├─ REST routes                                   │
         │  ├─ GraphQL endpoint (Apollo Federation)          │
         │  ├─ WebSocket gateway (Socket.io)                │
         │  └─ gRPC gateway                                  │
         └──────────┬──────────────┬──────────────┬──────────┘
                    │              │              │
           (gRPC)   │              │              │
    ┌───────────────┼──────────────┼──────────────┼────────┐
    │               │              │              │         │
┌───▼──┐  ┌────────▼───┐  ┌──────▼────┐  ┌────▼─────┐  ┌──▼───┐
│ Auth │  │ Document   │  │ Real-Time  │  │    AI    │  │  Ana-│
│Svc   │  │ Service    │  │  Service   │  │ Service  │  │ lytics│
└───┬──┘  └────────┬───┘  └──────┬────┘  └────┬─────┘  └──┬───┘
    │             │             │             │          │
    └─────────────┼─────────────┼─────────────┼──────────┘
                  │ (Internal Communication)  │
         ┌────────▼─────────────────────────▼────────┐
         │   PostgreSQL 18 + MongoDB 8.0 + Redis    │
         │  (Polyglot Persistence Layer)             │
         └────────┬─────────────────────────┬────────┘
                  │                         │
         (Event Streaming)        (Caching)
                  │
         ┌────────▼─────────────────────────┐
         │  Kafka + Zookeeper               │
         │  (Event Sourcing & CQRS)         │
         └─────────────────────────────────┘
```

---

## 🔄 Detailed Service Architecture

### **1. Auth Service**

**Responsibilities**:
- User authentication (OAuth2, JWT)
- Token management (access, refresh tokens)
- Role-based access control (RBAC)
- User session management

**API Endpoints**:
```
POST /auth/register
POST /auth/login
POST /auth/refresh-token
POST /auth/logout
GET  /auth/me (current user)
```

**Tech**:
- Express middleware
- JWT (RS256 signing)
- bcryptjs for password hashing
- Redis for token blacklisting

**Security**:
- HTTPOnly cookies for tokens
- Secure CORS policy
- Rate limiting (5 attempts/min)
- JWT expiration (15min access, 7d refresh)

---

### **2. Document Service**

**Responsibilities**:
- CRUD operations on documents
- Document versioning & history
- Collaborative access control
- Advisory locking (prevent concurrent overwrites)

**API Endpoints**:
```
POST   /documents (create)
GET    /documents (list)
GET    /documents/:id (fetch)
PATCH  /documents/:id (update)
DELETE /documents/:id (delete)
GET    /documents/:id/versions (history)
POST   /documents/:id/share (invite collaborators)
```

**Tech**:
- Prisma ORM for database access
- PostgreSQL for ACID transactions
- Advisory locks for optimistic concurrency control
- Event sourcing (Kafka events)

**Key Features**:
- Optimistic locking with version numbers
- Soft deletes (archive instead of delete)
- Full-text search (PostgreSQL tsvector)
- Document versioning (store deltas)

---

### **3. Real-Time Service**

**Responsibilities**:
- WebSocket connection management (Socket.io)
- Broadcasting document changes
- CRDT operation reconciliation
- Presence tracking (who's editing)

**WebSocket Events**:
```
document:join         (user joins editing)
document:leave        (user leaves)
content:edit          (CRDT operation)
content:sync          (full document sync)
comment:add           (new comment)
cursor:move           (cursor position)
presence:update       (active users)
```

**Tech**:
- Socket.io for WebSocket transport
- Yjs library for CRDT (Conflict-free Replicated Data Type)
- In-memory store for active connections
- Kafka producer for event logging

**Key Algorithms**:
- **CRDT (Yjs)**: Enables simultaneous edits without conflicts
  - Operation: `Insert("Hello", 0)` creates a unique ID
  - Concurrent ops automatically ordered correctly
  - No manual merging required
- **Optimistic updates**: UI updates immediately, server reconciles

---

### **4. AI Service**

**Responsibilities**:
- Model inference (text gen, summarization, etc.)
- Sentiment analysis on comments
- Image tagging/detection
- Recommendation generation

**Endpoints**:
```
POST /ai/generate-text (text generation)
POST /ai/summarize (summarization)
POST /ai/analyze-sentiment (sentiment)
POST /ai/tag-image (image detection)
POST /ai/recommendations (collaborators)
```

**Tech**:
- TensorFlow.js 4.22 (client-side & server-side)
- Transformers.js (GPT-2, DistilBERT, T5)
- ml5.js (COCO-SSD for image detection)
- Brain.js (time-series forecasting)

**Models**:
1. **Text Generation**: Xenova/gpt2 (browser inference)
2. **Sentiment**: Xenova/distilbert-base-uncased-finetuned-sst-2 (browser)
3. **Summarization**: Xenova/t5-small (browser or server)
4. **Image Detection**: Xenova/coco-ssd (browser)
5. **Recommendations**: Custom Brain.js network (server)

---

### **5. Analytics Service**

**Responsibilities**:
- Aggregating events from Kafka
- Computing team productivity metrics
- Generating predictive insights
- Providing data for dashboards

**Aggregations**:
```
Total edits per user/day
Most active hours
Collaboration patterns
Document popularity
Team performance scores
Predictive productivity forecast
```

**Tech**:
- Kafka consumer (subscribe to events)
- PostgreSQL aggregation queries (window functions, CTEs)
- Brain.js for time-series forecasting
- Recharts for visualization

---

## 📡 Data Flow

### **Example: User Types "Hello"**

```
1. Frontend (User types "Hello")
   ├─ React onChange handler fires
   ├─ Yjs creates operation: Insert("Hello", 0)
   ├─ Optimistic update: display "Hello" immediately
   └─ Socket.io emit: { type: 'content:edit', op: {...} }

2. Real-Time Service (WebSocket)
   ├─ Receive operation
   ├─ Broadcast to all in room (except sender)
   ├─ Publish to Kafka (document.events topic)
   └─ Store operation in PostgreSQL

3. Other Clients (receive broadcast)
   ├─ Socket.io listener: 'content:edit'
   ├─ Yjs applies via CRDT
   ├─ No conflicts (automatic merge)
   └─ Display "Hello" in real-time ✅

4. Kafka Consumers (async)
   ├─ Analytics: log event, update aggregations
   ├─ Document Service: update version counter
   └─ Audit log: record change with timestamp

5. Database (eventual consistency)
   ├─ PostgreSQL: version = 2, content = "Hello"
   ├─ MongoDB: store event in analytics_events
   └─ Redis: cache invalidated
```

---

## 🗄️ Database Schema (Simplified)

### **PostgreSQL 18**

```sql
-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE,
  name VARCHAR(255),
  password_hash VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY,
  title VARCHAR(255),
  content TEXT,
  owner_id UUID REFERENCES users(id),
  version INT DEFAULT 1,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  CONSTRAINT version_check CHECK (version >= 1)
) PARTITION BY RANGE (created_at);

-- Document Collaborators
CREATE TABLE collaborators (
  id UUID PRIMARY KEY,
  document_id UUID REFERENCES documents(id),
  user_id UUID REFERENCES users(id),
  permission VARCHAR(50), -- 'owner', 'editor', 'viewer'
  joined_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_collab UNIQUE (document_id, user_id)
);

-- Comments
CREATE TABLE comments (
  id UUID PRIMARY KEY,
  document_id UUID REFERENCES documents(id),
  user_id UUID REFERENCES users(id),
  content TEXT,
  sentiment_score FLOAT,
  sentiment_label VARCHAR(20), -- 'POSITIVE', 'NEGATIVE', 'NEUTRAL'
  created_at TIMESTAMP DEFAULT NOW()
);

-- CRDT Operations Log (Event Sourcing)
CREATE TABLE crdt_operations (
  id BIGSERIAL PRIMARY KEY,
  document_id UUID REFERENCES documents(id),
  user_id UUID REFERENCES users(id),
  operation JSONB, -- { type: 'insert', pos: 0, text: 'Hello' }
  timestamp TIMESTAMP DEFAULT NOW()
) PARTITION BY RANGE (timestamp);

-- Indexes
CREATE INDEX idx_docs_owner ON documents(owner_id);
CREATE INDEX idx_collab_doc ON collaborators(document_id);
CREATE INDEX idx_comments_doc ON comments(document_id);
CREATE INDEX idx_ops_doc_time ON crdt_operations(document_id, timestamp);
CREATE INDEX idx_comments_sentiment ON comments USING GIN(sentiment_label);
```

### **MongoDB 8.0**

```javascript
// User Profiles
db.createCollection("user_profiles", {
  schema: {
    userId: ObjectId,
    theme: "light|dark",
    notifications: {
      email: Boolean,
      inApp: Boolean
    },
    aiPreferences: {
      textGeneration: Boolean,
      sentiment: Boolean,
      recommendations: Boolean
    }
  }
});

// Document Metadata
db.createCollection("document_metadata", {
  schema: {
    documentId: ObjectId,
    tags: [String],
    category: String,
    description: String,
    customMetadata: Object
  }
});

// Analytics Events
db.createCollection("analytics_events", {
  schema: {
    eventType: String, // 'document.created', 'edit', 'comment.added'
    userId: ObjectId,
    documentId: ObjectId,
    timestamp: Date,
    context: Object
  },
  options: {
    expireAfterSeconds: 2592000 // 30 days TTL
  }
});

// Indexes
db.analytics_events.createIndex({ userId: 1, timestamp: -1 });
db.document_metadata.createIndex({ documentId: 1 });
```

### **Redis 7**

```
Sessions:        session:${sessionId} → user data (TTL: 7 days)
Token Blacklist: blacklist:${token} → true (TTL: token expiration)
Document Cache:  doc:${docId} → { id, title, content, version } (TTL: 5 min)
Rate Limit:      ratelimit:${userId}:${endpoint} → count (TTL: 60 sec)
Presence:        presence:${docId} → set(${userId}) (TTL: session)
```

---

## 📨 Event Streaming (Kafka)

### **Topics & Schemas**

**`document.events`**
```json
{
  "type": "document.created|updated|deleted",
  "documentId": "uuid",
  "userId": "uuid",
  "timestamp": "2026-01-06T...",
  "changes": { "field": "value" }
}
```

**`user.events`**
```json
{
  "type": "user.joined|left|invited",
  "documentId": "uuid",
  "userId": "uuid",
  "timestamp": "2026-01-06T..."
}
```

**`analytics.events`**
```json
{
  "type": "metric",
  "metric": "edits|comments|invites",
  "value": 1,
  "userId": "uuid",
  "documentId": "uuid",
  "timestamp": "2026-01-06T..."
}
```

### **Consumer Groups**

| Consumer | Topic | Purpose |
|----------|-------|---------|
| **Analytics Aggregator** | `document.events`, `analytics.events` | Compute metrics |
| **Audit Logger** | all topics | Maintain audit trail |
| **Cache Invalidator** | `document.events` | Invalidate Redis cache |
| **Notification Service** | `document.events` | Send notifications |

---

## 🔀 API Gateway (Apollo Federation)

The GraphQL gateway stitches together all microservices:

```graphql
# Federation setup
type User @key(fields: "id") {
  id: ID!
  email: String!
  name: String!
  documents: [Document!]!
}

type Document @key(fields: "id") {
  id: ID!
  title: String!
  content: String!
  owner: User!
  collaborators: [User!]!
  comments: [Comment!]!
  version: Int!
}

type Comment {
  id: ID!
  content: String!
  sentiment: SentimentResult!
  author: User!
}

enum SentimentResult {
  POSITIVE
  NEGATIVE
  NEUTRAL
}

type Query {
  getDocument(id: ID!): Document
  listDocuments: [Document!]!
  me: User
}

type Mutation {
  createDocument(title: String!): Document
  updateDocument(id: ID!, content: String!): Document
  addComment(docId: ID!, content: String!): Comment
}

type Subscription {
  documentChanged(id: ID!): Document!
  userPresence(docId: ID!): [User!]!
}
```

---

## 🔐 Security Architecture

### **Authentication Flow**

```
1. User clicks "Sign up with Google"
   ↓
2. Frontend redirects to Google OAuth
   ↓
3. Google redirects back with authorization code
   ↓
4. Auth Service exchanges code for ID token
   ↓
5. Create JWT (access + refresh tokens)
   ↓
6. Store in httpOnly cookie
   ↓
7. Include in all subsequent requests
```

### **Authorization (RBAC)**

```
Document Permissions:
├─ owner: full CRUD + share
├─ editor: read + write
└─ viewer: read-only

Enforced via:
├─ PostgreSQL row-level security (RLS)
├─ Express middleware validation
└─ GraphQL directive (@requiresAuth)
```

---

## 🚀 Deployment Architecture

### **Local Development (Docker Compose)**

```yaml
Services:
├─ Frontend: http://localhost:3000
├─ Backend: http://localhost:3001
├─ PostgreSQL: localhost:5432
├─ MongoDB: localhost:27017
├─ Redis: localhost:6379
└─ Kafka: localhost:9092
```

### **Production (Kubernetes)**

```yaml
Namespace: collab-ai

Deployments:
├─ frontend (replicas: 3)
├─ backend-api (replicas: 2)
├─ auth-service (replicas: 2)
├─ document-service (replicas: 2)
├─ realtime-service (replicas: 3) # high traffic
├─ ai-service (replicas: 2)
└─ analytics-service (replicas: 1)

StatefulSets:
├─ PostgreSQL (1 replica)
├─ MongoDB (1 replica)
├─ Redis (1 replica)
└─ Kafka (3 replicas)

Services:
├─ LoadBalancer (frontend)
├─ ClusterIP (backend services)
└─ Headless (StatefulSets)

ConfigMaps:
├─ environment variables
└─ application configs

Secrets:
├─ JWT keys
├─ Database credentials
└─ OAuth secrets
```

---

## 📈 Performance Considerations

| Component | Optimization |
|-----------|--------------|
| **Frontend** | Code splitting, lazy loading, Suspense boundaries |
| **API** | GraphQL caching, cursor pagination, field pruning |
| **Database** | Indexes, partitioning, query optimization |
| **Real-Time** | Debouncing (300ms), throttling (100ms) |
| **Caching** | Redis, CDN for static assets |
| **CRDT** | Efficient delta encoding in Yjs |

---

## 🧪 Testing Strategy

| Level | Tools | Coverage |
|-------|-------|----------|
| **Unit** | Jest | 80%+ functions |
| **Integration** | Jest + Supertest | 70%+ endpoints |
| **E2E** | Playwright | Critical user flows |
| **Load** | k6 | 1000 concurrent users |
| **Security** | OWASP ZAP | OWASP Top 10 |

---

## 📋 Monitoring & Observability

### **Logging**

- **Winston**: Structured logging (JSON)
- **ELK Stack**: Elasticsearch, Logstash, Kibana (production)
- **Levels**: ERROR, WARN, INFO, DEBUG

### **Metrics**

- **Prometheus**: Time-series metrics
- **Grafana**: Dashboards and alerting
- **Key metrics**:
  - API latency (p50, p95, p99)
  - Throughput (requests/sec)
  - Error rate
  - Database query time
  - WebSocket connections

### **Tracing**

- **Jaeger**: Distributed tracing
- **Traces** CRDT operations, API calls, database queries

---

This architecture supports **1000+ concurrent users, 10,000+ documents, and millions of edits/day** while maintaining <50ms edit latency and <100ms broadcast time.

---

**Last Updated**: January 6, 2026  
**Version**: 1.0  
**Status**: Week 1 – Architecture Design Complete