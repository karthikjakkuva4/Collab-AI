# DATABASE.md - CollabAI Hub Database Schema & Design

## 📊 Database Architecture

CollabAI Hub uses **polyglot persistence**:
- **PostgreSQL 18**: Transactional data (users, documents, comments, audit logs)
- **MongoDB 8.0**: Flexible schema data (profiles, metadata, events)
- **Redis 7**: Caching, sessions, rate limiting

---

## 🗄️ PostgreSQL 18 Schema

### **Users Table**

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255), -- NULL for OAuth users
  oauth_provider VARCHAR(50), -- 'google', 'github', NULL
  oauth_id VARCHAR(255), -- OAuth user ID
  avatar_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP, -- Soft delete
  
  CONSTRAINT email_not_empty CHECK (email != ''),
  CONSTRAINT name_not_empty CHECK (name != '')
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_oauth ON users(oauth_provider, oauth_id);
CREATE INDEX idx_users_deleted ON users(deleted_at);
```

### **Documents Table**

```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(500) NOT NULL,
  content TEXT DEFAULT '',
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INT DEFAULT 1,
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'archived', 'deleted'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP,
  
  CONSTRAINT title_not_empty CHECK (title != ''),
  CONSTRAINT version_positive CHECK (version > 0)
) PARTITION BY RANGE (created_at) (
  PARTITION p_2026_01 VALUES FROM ('2026-01-01') TO ('2026-02-01'),
  PARTITION p_2026_02 VALUES FROM ('2026-02-01') TO ('2026-03-01'),
  -- ... future partitions
  PARTITION p_default VALUES FROM (MAXVALUE) TO (UNBOUNDED)
);

CREATE INDEX idx_docs_owner ON documents(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_docs_created ON documents(created_at DESC) WHERE status = 'active';
CREATE INDEX idx_docs_status ON documents(status);
CREATE INDEX idx_docs_updated ON documents(updated_at DESC);
```

**Partitioning Strategy**:
- Partition by `created_at` (monthly)
- Benefits: Faster queries on time ranges, easier archival
- Maintenance: Archive partitions older than 1 year

### **Collaborators Table**

```sql
CREATE TABLE collaborators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission VARCHAR(50) NOT NULL, -- 'owner', 'editor', 'viewer'
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT permission_check CHECK (permission IN ('owner', 'editor', 'viewer')),
  CONSTRAINT unique_collab UNIQUE (document_id, user_id)
);

CREATE INDEX idx_collab_doc ON collaborators(document_id);
CREATE INDEX idx_collab_user ON collaborators(user_id);
CREATE INDEX idx_collab_perm ON collaborators(permission);
```

### **Comments Table**

```sql
CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  selected_text VARCHAR(500),
  sentiment_label VARCHAR(20), -- 'POSITIVE', 'NEGATIVE', 'NEUTRAL'
  sentiment_score FLOAT CHECK (sentiment_score >= 0 AND sentiment_score <= 1),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_comments_doc ON comments(document_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_user ON comments(user_id);
CREATE INDEX idx_comments_sentiment ON comments(sentiment_label);
CREATE INDEX idx_comments_created ON comments(created_at DESC);
```

### **CRDT Operations Log (Event Sourcing)**

```sql
CREATE TABLE crdt_operations (
  id BIGSERIAL PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  operation JSONB NOT NULL, -- { type: 'insert', pos: 0, text: 'Hello', clientId: '...' }
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) PARTITION BY RANGE (timestamp) (
  PARTITION crdt_2026_01 VALUES FROM ('2026-01-01') TO ('2026-02-01'),
  PARTITION crdt_2026_02 VALUES FROM ('2026-02-01') TO ('2026-03-01'),
  PARTITION crdt_default VALUES FROM (MAXVALUE) TO (UNBOUNDED)
);

CREATE INDEX idx_ops_doc_time ON crdt_operations(document_id, timestamp DESC);
CREATE INDEX idx_ops_user ON crdt_operations(user_id);
CREATE INDEX idx_ops_op_type ON crdt_operations USING GIN((operation->'type'));
```

**Operation Schema**:
```json
{
  "type": "insert|delete|format",
  "pos": 0,
  "text": "Hello",
  "clientId": "unique-client-id",
  "timestamp": 1704537600000,
  "yjs_state": "binary..." // Yjs internal state
}
```

### **Audit Trail Table**

```sql
CREATE TABLE audit_trail (
  id BIGSERIAL PRIMARY KEY,
  entity_type VARCHAR(50), -- 'document', 'comment', 'user'
  entity_id UUID NOT NULL,
  action VARCHAR(50), -- 'create', 'update', 'delete'
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  changes JSONB, -- { field: { old: value, new: value } }
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) PARTITION BY RANGE (created_at);

CREATE INDEX idx_audit_entity ON audit_trail(entity_type, entity_id);
CREATE INDEX idx_audit_user ON audit_trail(user_id);
CREATE INDEX idx_audit_time ON audit_trail(created_at DESC);
```

### **Invites Table**

```sql
CREATE TABLE invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_email VARCHAR(255) NOT NULL,
  permission VARCHAR(50) NOT NULL, -- 'editor', 'viewer'
  token VARCHAR(255) UNIQUE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'accepted', 'declined'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '7 days'),
  
  CONSTRAINT permission_check CHECK (permission IN ('editor', 'viewer'))
);

CREATE INDEX idx_invites_doc ON invites(document_id);
CREATE INDEX idx_invites_status ON invites(status);
CREATE INDEX idx_invites_token ON invites(token);
CREATE INDEX idx_invites_expires ON invites(expires_at);
```

---

## 📁 MongoDB 8.0 Collections

### **User Profiles Collection**

```javascript
db.createCollection("user_profiles");

db.user_profiles.insertOne({
  _id: ObjectId("..."),
  userId: "uuid",
  theme: "light", // "light" | "dark"
  notifications: {
    email: true,
    inApp: true,
    mentions: true,
    collaboratorJoined: true
  },
  aiPreferences: {
    textGeneration: true,
    summarization: true,
    sentiment: true,
    recommendations: true,
    imageTags: true
  },
  preferences: {
    language: "en",
    timezone: "UTC",
    defaultPermission: "editor"
  },
  updatedAt: ISODate("2026-01-06T...")
});

db.user_profiles.createIndex({ userId: 1 }, { unique: true });
```

### **Document Metadata Collection**

```javascript
db.createCollection("document_metadata");

db.document_metadata.insertOne({
  _id: ObjectId("..."),
  documentId: "uuid",
  tags: ["project", "Q1", "planning"],
  category: "roadmap",
  description: "Q1 2026 product roadmap and priorities",
  customMetadata: {
    department: "Product",
    priority: "high",
    status: "in-progress"
  },
  statistics: {
    totalEdits: 245,
    totalComments: 18,
    lastActivityAt: ISODate("2026-01-06T..."),
    mostActiveContributor: "user-id"
  },
  updatedAt: ISODate("2026-01-06T...")
});

db.document_metadata.createIndex({ documentId: 1 }, { unique: true });
db.document_metadata.createIndex({ tags: 1 });
db.document_metadata.createIndex({ category: 1 });
```

### **Analytics Events Collection** (TTL: 30 days)

```javascript
db.createCollection("analytics_events", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["eventType", "userId", "timestamp"],
      properties: {
        eventType: { enum: ["document.created", "edit", "comment.added", "invite.sent", "user.joined"] },
        userId: { bsonType: "string" },
        documentId: { bsonType: "string" },
        timestamp: { bsonType: "date" },
        context: { bsonType: "object" }
      }
    }
  }
});

db.analytics_events.insertOne({
  _id: ObjectId("..."),
  eventType: "edit",
  userId: "user-123",
  documentId: "doc-456",
  timestamp: ISODate("2026-01-06T..."),
  context: {
    charactersAdded: 5,
    operationType: "insert"
  }
});

// TTL Index (auto-delete after 30 days)
db.analytics_events.createIndex({ timestamp: 1 }, { expireAfterSeconds: 2592000 });

// Query indexes
db.analytics_events.createIndex({ userId: 1, timestamp: -1 });
db.analytics_events.createIndex({ documentId: 1, timestamp: -1 });
db.analytics_events.createIndex({ eventType: 1, timestamp: -1 });
```

### **AI Suggestions Collection**

```javascript
db.createCollection("ai_suggestions");

db.ai_suggestions.insertOne({
  _id: ObjectId("..."),
  documentId: "uuid",
  userId: "uuid",
  selectedText: "collaborative workspace",
  suggestedText: "A platform for instant team collaboration",
  model: "gpt2",
  confidence: 0.87,
  accepted: true,
  createdAt: ISODate("2026-01-06T..."),
  expiresAt: ISODate("2026-01-13T...")
});

// TTL for suggestions (keep 7 days for analytics)
db.ai_suggestions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
db.ai_suggestions.createIndex({ documentId: 1, createdAt: -1 });
```

---

## 🔴 Redis 7 Key Schema

### **Session Management**

```
session:{sessionId} → JSON
{
  "userId": "uuid",
  "email": "user@example.com",
  "name": "User Name",
  "permissions": ["read", "write"],
  "expiresAt": 1704624000
}
TTL: 7 days
```

### **Token Blacklist**

```
blacklist:{token} → "true"
TTL: token expiration time (e.g., 24 hours)
```

### **Document Cache**

```
doc:{documentId} → JSON
{
  "id": "uuid",
  "title": "Document Title",
  "content": "...",
  "version": 5,
  "updatedAt": "2026-01-06T..."
}
TTL: 5 minutes
```

### **Rate Limiting**

```
ratelimit:{userId}:{endpoint} → count (integer)
Example: ratelimit:user-123:/api/documents → 5
TTL: 60 seconds (sliding window)
```

### **Active Presence**

```
presence:{documentId} → SET
Set members: {userId1, userId2, userId3}
TTL: user session timeout (7 days)

Example:
presence:doc-456 → {user-123, user-456, user-789}
```

### **Document Locks**

```
lock:{documentId} → JSON
{
  "userId": "uuid",
  "acquiredAt": "2026-01-06T...",
  "expiresAt": "2026-01-06T..."
}
TTL: 30 seconds (prevents stale locks)
```

---

## 🔒 Row-Level Security (PostgreSQL)

```sql
-- Enable RLS
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- Policy: Users can see documents they own or collaborate on
CREATE POLICY doc_access_policy ON documents
  FOR SELECT
  USING (
    owner_id = CURRENT_USER_ID 
    OR id IN (
      SELECT document_id 
      FROM collaborators 
      WHERE user_id = CURRENT_USER_ID
    )
  );

-- Policy: Users can only edit documents they have permission for
CREATE POLICY doc_update_policy ON documents
  FOR UPDATE
  USING (
    owner_id = CURRENT_USER_ID
    OR (
      id IN (
        SELECT document_id 
        FROM collaborators 
        WHERE user_id = CURRENT_USER_ID 
        AND permission IN ('owner', 'editor')
      )
    )
  );
```

---

## 📈 Indexing Strategy

### **High-Priority Indexes** (Create immediately)

| Table | Columns | Type | Reason |
|-------|---------|------|--------|
| documents | owner_id | B-tree | List user's documents |
| documents | created_at | B-tree | Time-range queries, pagination |
| collaborators | document_id | B-tree | Find collaborators |
| comments | document_id | B-tree | Load document comments |
| crdt_operations | (document_id, timestamp) | B-tree | Sync operations |
| analytics_events | (userId, timestamp) | B-tree | User analytics |

### **Covering Indexes** (Include frequently selected columns)

```sql
-- Covering index for document list queries
CREATE INDEX idx_docs_list_covering ON documents(owner_id, created_at DESC)
  INCLUDE (title, version, updated_at);
```

### **Partial Indexes** (For filtered queries)

```sql
-- Only active documents
CREATE INDEX idx_docs_active ON documents(created_at DESC)
  WHERE status = 'active' AND deleted_at IS NULL;

-- Only non-deleted comments
CREATE INDEX idx_comments_active ON comments(document_id)
  WHERE deleted_at IS NULL;
```

### **Full-Text Search Indexes**

```sql
-- PostgreSQL full-text search on documents
ALTER TABLE documents ADD COLUMN search_vector tsvector;

CREATE INDEX idx_docs_search ON documents USING GIN(search_vector);

-- Trigger to auto-update search_vector
CREATE TRIGGER update_search_vector BEFORE INSERT OR UPDATE ON documents
  FOR EACH ROW EXECUTE PROCEDURE
    tsvector_update_trigger(search_vector, 'pg_catalog.english', title, content);
```

---

## 🔄 Database Migrations

### **Migration Tool**: Prisma

```bash
# Create migration
npx prisma migrate dev --name add_sentiment_column

# Apply migrations
npx prisma migrate deploy

# View migration history
npx prisma migrate status
```

### **Example Migration**

```sql
-- File: prisma/migrations/20260106000000_initial_schema/migration.sql

-- CreateTable users
CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" VARCHAR(255) NOT NULL UNIQUE,
  "name" VARCHAR(255) NOT NULL,
  "password_hash" VARCHAR(255),
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

-- CreateTable documents
CREATE TABLE "documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "title" VARCHAR(500) NOT NULL,
  "content" TEXT NOT NULL DEFAULT '',
  "owner_id" UUID NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  FOREIGN KEY ("owner_id") REFERENCES "users" ("id") ON DELETE CASCADE
);
```

---

## 🗑️ Backup & Recovery

### **Backup Strategy**

```bash
# PostgreSQL backup (daily)
pg_dump collab_ai_dev > backup_$(date +%Y%m%d).sql

# Restore
psql collab_ai_dev < backup_20260106.sql

# MongoDB backup
mongodump --uri="mongodb://localhost:27017/collab_ai_dev" --out=backup/

# Restore
mongorestore --uri="mongodb://localhost:27017" backup/
```

---

## 📊 Query Optimization

### **Slow Query Monitoring**

```sql
-- Enable query logging
SET log_min_duration_statement = 1000; -- Log queries > 1 second

-- EXPLAIN ANALYZE slow query
EXPLAIN ANALYZE
SELECT * FROM documents 
WHERE owner_id = 'uuid' 
  AND created_at > NOW() - INTERVAL '30 days'
ORDER BY created_at DESC
LIMIT 20;
```

### **Common Slow Queries & Solutions**

| Query | Issue | Solution |
|-------|-------|----------|
| `SELECT * FROM documents` | No index | Add index on `created_at` |
| `JOIN` without index | N+1 problem | Add index on FK columns |
| Full-text search | Seq scan | Use GIN index for `tsvector` |

---

## 🎯 Data Retention Policies

| Data | Retention | Action |
|------|-----------|--------|
| **Deleted documents** | 30 days | Soft delete, then purge |
| **Analytics events** | 30 days | Auto-delete (MongoDB TTL) |
| **CRDT operations** | 90 days | Archive to cold storage |
| **Audit trail** | 1 year | Archive to S3 |
| **Inactive sessions** | 7 days | Auto-expire (Redis TTL) |

---

**Last Updated**: January 6, 2026  
**Version**: 1.0  
**Status**: Week 1 – Database Design Complete