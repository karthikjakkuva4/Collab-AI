# CollabAI Hub – Database Schema Definitions

## PostgreSQL Schema

### Users Table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  passwordHash VARCHAR(255) NOT NULL,
  displayName VARCHAR(255),
  profileImageUrl TEXT,
  status VARCHAR(50) DEFAULT 'offline',  -- online, away, offline
  preferredLanguage VARCHAR(10) DEFAULT 'en',
  twoFactorEnabled BOOLEAN DEFAULT FALSE,
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  deletedAt TIMESTAMP NULL,
  
  CONSTRAINT email_format CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$'),
  INDEX (createdAt),
  INDEX (deletedAt)
);
```

### Workspaces Table
```sql
CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  ownerId UUID NOT NULL REFERENCES users(id),
  logo_url TEXT,
  maxMembers INT DEFAULT 1000,
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  deletedAt TIMESTAMP NULL,
  
  INDEX (ownerId),
  INDEX (createdAt)
);
```

### Documents Table
```sql
CREATE TABLE documents (
  id UUID PRIMARY KEY,
  workspaceId UUID NOT NULL REFERENCES workspaces(id),
  ownerId UUID NOT NULL REFERENCES users(id),
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  state JSONB NOT NULL DEFAULT '{}',  -- CRDT state
  status VARCHAR(50) DEFAULT 'active',  -- active, archived, deleted
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  deletedAt TIMESTAMP NULL,
  
  INDEX (workspaceId, status),
  INDEX (ownerId),
  INDEX (createdAt),
  FULLTEXT INDEX (content),
  CONSTRAINT doc_crdt_state CHECK (jsonb_typeof(state) = 'object')
);
```

### Operations Table
```sql
CREATE TABLE operations (
  id UUID PRIMARY KEY,
  documentId UUID NOT NULL REFERENCES documents(id),
  userId UUID NOT NULL REFERENCES users(id),
  type VARCHAR(50) NOT NULL,  -- INSERT, DELETE, FORMAT
  position INT NOT NULL,
  content TEXT,
  clientId VARCHAR(255),
  vector JSONB NOT NULL DEFAULT '{}',  -- Version vector for CRDT
  createdAt TIMESTAMP DEFAULT NOW(),
  
  INDEX (documentId, createdAt),
  INDEX (userId),
  CONSTRAINT valid_type CHECK (type IN ('INSERT', 'DELETE', 'FORMAT'))
);
```

### Tasks Table
```sql
CREATE TABLE tasks (
  id UUID PRIMARY KEY,
  workspaceId UUID NOT NULL REFERENCES workspaces(id),
  boardId UUID NOT NULL REFERENCES task_boards(id),
  creatorId UUID NOT NULL REFERENCES users(id),
  assigneeId UUID REFERENCES users(id),
  title VARCHAR(500) NOT NULL,
  description TEXT,
  priority VARCHAR(20) DEFAULT 'MEDIUM',  -- LOW, MEDIUM, HIGH, URGENT
  status VARCHAR(50) DEFAULT 'TODO',  -- TODO, IN_PROGRESS, DONE
  dueDate TIMESTAMP,
  position INT,
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  deletedAt TIMESTAMP NULL,
  
  INDEX (boardId, status),
  INDEX (assigneeId),
  INDEX (dueDate),
  CONSTRAINT valid_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'))
);
```

### TaskBoards Table
```sql
CREATE TABLE task_boards (
  id UUID PRIMARY KEY,
  workspaceId UUID NOT NULL REFERENCES workspaces(id),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  
  INDEX (workspaceId)
);
```

### Document Access Table
```sql
CREATE TABLE document_access (
  id UUID PRIMARY KEY,
  documentId UUID NOT NULL REFERENCES documents(id),
  userId UUID NOT NULL REFERENCES users(id),
  permission VARCHAR(50) NOT NULL,  -- view, edit, manage
  grantedAt TIMESTAMP DEFAULT NOW(),
  expiresAt TIMESTAMP,
  
  UNIQUE (documentId, userId),
  CONSTRAINT valid_permission CHECK (permission IN ('view', 'edit', 'manage'))
);
```

### Workspace Members Table
```sql
CREATE TABLE workspace_members (
  id UUID PRIMARY KEY,
  workspaceId UUID NOT NULL REFERENCES workspaces(id),
  userId UUID NOT NULL REFERENCES users(id),
  role VARCHAR(50) NOT NULL,  -- owner, admin, editor, viewer
  joinedAt TIMESTAMP DEFAULT NOW(),
  
  UNIQUE (workspaceId, userId),
  CONSTRAINT valid_role CHECK (role IN ('owner', 'admin', 'editor', 'viewer'))
);
```

---

## MongoDB Schema

### Messages Collection
```javascript
db.createCollection("messages", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["channelId", "userId", "content", "createdAt"],
      properties: {
        _id: { bsonType: "objectId" },
        channelId: { bsonType: "string" },
        userId: { bsonType: "string" },
        content: { bsonType: "string" },
        attachments: {
          bsonType: "array",
          items: {
            bsonType: "object",
            properties: {
              url: { bsonType: "string" },
              type: { bsonType: "string" },  // image, file, video
              size: { bsonType: "int" }
            }
          }
        },
        reactions: {
          bsonType: "object",
          additionalProperties: {
            bsonType: "array",
            items: { bsonType: "string" }
          }
        },
        thread: {
          bsonType: "object",
          properties: {
            replies: { bsonType: "int" },
            lastReplyAt: { bsonType: "date" }
          }
        },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" },
        deletedAt: { bsonType: ["date", "null"] }
      }
    }
  }
});

// Indexes
db.messages.createIndex({ channelId: 1, createdAt: -1 });
db.messages.createIndex({ userId: 1, createdAt: -1 });
db.messages.createIndex({ createdAt: 1 }, { expireAfterSeconds: 7776000 });  // 90 days
```

### Channels Collection
```javascript
db.createCollection("channels", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["workspaceId", "name"],
      properties: {
        _id: { bsonType: "objectId" },
        workspaceId: { bsonType: "string" },
        name: { bsonType: "string" },
        description: { bsonType: "string" },
        type: { bsonType: "string", enum: ["public", "private"] },
        creatorId: { bsonType: "string" },
        members: {
          bsonType: "array",
          items: { bsonType: "string" }
        },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" }
      }
    }
  }
});

db.channels.createIndex({ workspaceId: 1 });
db.channels.createIndex({ name: 1, workspaceId: 1 }, { unique: true });
```

### Notifications Collection
```javascript
db.createCollection("notifications", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["userId", "type", "title"],
      properties: {
        _id: { bsonType: "objectId" },
        userId: { bsonType: "string" },
        type: { bsonType: "string" },  // mention, assignment, comment
        title: { bsonType: "string" },
        content: { bsonType: "string" },
        actionUrl: { bsonType: "string" },
        read: { bsonType: "bool", default: false },
        createdAt: { bsonType: "date" },
        expiresAt: { bsonType: "date" }
      }
    }
  }
});

// TTL index - auto-delete after 30 days
db.notifications.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
db.notifications.createIndex({ userId: 1, read: 1 });
```

### Sessions Collection
```javascript
db.createCollection("sessions", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["userId", "createdAt"],
      properties: {
        _id: { bsonType: "string" },  // sessionId
        userId: { bsonType: "string" },
        data: {
          bsonType: "object",
          properties: {
            lastActivity: { bsonType: "date" },
            ipAddress: { bsonType: "string" },
            userAgent: { bsonType: "string" }
          }
        },
        createdAt: { bsonType: "date" },
        expiresAt: { bsonType: "date" }
      }
    }
  }
});

// TTL index - auto-delete after 7 days
db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
db.sessions.createIndex({ userId: 1 });
```

---

## Redis Key Schema

```
// Sessions
session:{sessionId} = {userId, data}

// User presence
presence:{userId} = {status, lastSeen}

// Document locks
lock:{documentId} = {userId, timestamp}

// Real-time counts
online_users:{workspaceId} = Set[userId]
doc_watchers:{documentId} = Set[userId]

// Caching
doc:{documentId} = Document
user:{userId} = User
tasks:{boardId} = [Task]

// Pub/Sub
document:updates:{documentId}
task:updates:{boardId}
chat:messages:{channelId}
```

---

## Example Queries & Usage

### PostgreSQL Queries

**Get document with all metadata**:
```sql
SELECT 
  d.id, d.title, d.content,
  u.displayName as ownerName,
  COUNT(DISTINCT op.id) as operationCount
FROM documents d
JOIN users u ON d.ownerId = u.id
LEFT JOIN operations op ON d.id = op.documentId
WHERE d.id = $1
GROUP BY d.id, u.displayName;
```

**Get user's tasks due this week**:
```sql
SELECT * FROM tasks
WHERE assigneeId = $1
  AND dueDate >= NOW()
  AND dueDate <= NOW() + INTERVAL '7 days'
ORDER BY dueDate ASC;
```

### MongoDB Queries

**Get recent channel messages**:
```javascript
db.messages.find({ channelId: "channel-123" })
  .sort({ createdAt: -1 })
  .limit(50);
```

**Get user notifications**:
```javascript
db.notifications.aggregate([
  { $match: { userId: userId, read: false } },
  { $sort: { createdAt: -1 } },
  { $limit: 20 }
]);
```

---

## Performance Optimization Tips

1. **Use indexes on frequently filtered columns**
2. **Denormalize for read-heavy operations**
3. **Partition large tables by workspace**
4. **Use caching for frequently accessed data**
5. **Monitor slow queries**
6. **Regular index maintenance and analysis**
7. **Archive old data periodically**

---

This schema design ensures:
✅ Data integrity
✅ Query performance
✅ Scalability
✅ Compliance (GDPR)
✅ Real-time capabilities
✅ Flexible data structures
