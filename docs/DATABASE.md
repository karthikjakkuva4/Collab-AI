# CollabAI Hub – Database Design

## Overview

CollabAI Hub uses a polyglot persistence approach:
- **PostgreSQL 18**: Structured data (documents, tasks, users)
- **MongoDB 8.0**: Semi-structured data (messages, notifications)
- **Redis**: Caching, sessions, real-time data

---

## PostgreSQL 18 Strategy

### Connection Pool
```
Max connections: 100
Min idle: 10
Connection timeout: 5s
Idle timeout: 30min
```

### Query Optimization
```
- Index frequently queried columns
- Denormalize for read-heavy operations
- Use materialized views for aggregations
- Partition large tables by workspace
```

### Backup Strategy
```
- Daily incremental backups
- Weekly full backups
- 30-day retention
- Point-in-time recovery enabled
- Cross-region replication
```

### Indexes
```
Users:
  - PRIMARY KEY (id)
  - UNIQUE (email)
  - INDEX (workspaceId, createdAt)

Documents:
  - PRIMARY KEY (id)
  - INDEX (workspaceId, status)
  - INDEX (ownerId)
  - INDEX (createdAt)
  - FULLTEXT (content)

Tasks:
  - PRIMARY KEY (id)
  - INDEX (boardId, status)
  - INDEX (assigneeId)
  - INDEX (dueDate)

Operations:
  - PRIMARY KEY (id)
  - INDEX (documentId, createdAt)
  - INDEX (userId)
  - CLUSTER BY (documentId)
```

### Row-Level Security (RLS)
```sql
-- Documents table
CREATE POLICY doc_access ON documents FOR SELECT
  USING (
    ownerId = current_user_id OR
    id IN (
      SELECT documentId FROM document_access 
      WHERE userId = current_user_id
    )
  );

-- Tasks table
CREATE POLICY task_access ON tasks FOR SELECT
  USING (
    boardId IN (
      SELECT id FROM task_boards 
      WHERE workspaceId = current_workspace_id
    )
  );
```

---

## MongoDB Collections

### Design Principles
- Embedded documents for related data
- Denormalize for read performance
- TTL indexes for auto-expiry
- Change streams for real-time updates

### Collection Examples

**Messages Collection**
```json
{
  "_id": ObjectId,
  "channelId": String,
  "userId": String,
  "content": String,
  "attachments": [
    { "url": String, "type": String, "size": Number }
  ],
  "reactions": {
    "👍": ["userId1", "userId2"],
    "❤️": ["userId3"]
  },
  "thread": {
    "replies": Number,
    "lastReplyAt": Date
  },
  "createdAt": Date,
  "updatedAt": Date,
  "deletedAt": Date
}
```

**Notifications Collection**
```json
{
  "_id": ObjectId,
  "userId": String,
  "type": String,
  "title": String,
  "content": String,
  "actionUrl": String,
  "read": Boolean,
  "createdAt": Date,
  "expiresAt": Date  // TTL index on this field
}
```

**Sessions Collection**
```json
{
  "_id": String,
  "userId": String,
  "data": {
    "lastActivity": Date,
    "ipAddress": String,
    "userAgent": String
  },
  "createdAt": Date,
  "expiresAt": Date  // TTL: 7 days
}
```

### Indexes
```
Messages:
  - {channelId: 1, createdAt: -1}
  - {userId: 1, createdAt: -1}
  - {channelId: 1, _id: 1, ttl: 2592000}  // 30 days auto-delete

Notifications:
  - {userId: 1, read: 1}
  - {createdAt: 1, ttl: 2592000}  // 30 days auto-delete

Sessions:
  - {userId: 1}
  - {expiresAt: 1, ttl: 0}  // Auto-delete expired
```

### Change Streams
```javascript
// Real-time message updates
const changeStream = db.collection('messages').watch([
  {
    $match: {
      'operationType': { $in: ['insert', 'update'] },
      'fullDocument.channelId': channelId
    }
  }
]);

changeStream.on('change', (change) => {
  io.to(`channel:${channelId}`).emit('message', change.fullDocument);
});
```

---

## Redis Strategy

### Data Structure
```
Session Data:
  - session:{sessionId} → {userId, data} (TTL: 7 days)
  
User Presence:
  - presence:{userId} → {status, lastSeen} (TTL: 1 hour)
  
Document Locks:
  - lock:{documentId} → {userId, timestamp} (TTL: 5 min)
  
Real-Time Counts:
  - online_users:{workspaceId} → Set of userId
  - doc_watchers:{documentId} → Set of userId
  
Cache:
  - doc:{documentId} → Document object (TTL: 1 hour)
  - user:{userId} → User object (TTL: 30 min)
  - tasks:{boardId} → Tasks array (TTL: 5 min)

Pub/Sub:
  - document:updates:{documentId}
  - task:updates:{boardId}
  - chat:messages:{channelId}
```

### Cache Invalidation
```
On document update:
  1. Update database
  2. Invalidate cache: DEL doc:{documentId}
  3. Publish event: PUBLISH document:updates:{documentId}
  4. Socket.io broadcast

On task move:
  1. Update database
  2. Invalidate cache: DEL tasks:{boardId}
  3. Publish event: PUBLISH task:updates:{boardId}
```

---

## Data Consistency

### ACID Transactions (PostgreSQL)
```typescript
await db.$transaction(async (tx) => {
  // Create document
  const doc = await tx.document.create({ data: {...} });
  
  // Create initial operation
  await tx.operation.create({
    data: {
      documentId: doc.id,
      type: 'CREATE',
      ...
    }
  });
  
  // Update user stats
  await tx.user.update({
    where: { id: userId },
    data: { docsCreated: { increment: 1 } }
  });
});
```

### Eventual Consistency (MongoDB)
```
MongoDB writes are eventually consistent across replicas.
Acceptable for: messages, notifications, sessions.
Read concern: "majority" for critical operations.
Write concern: "majority" for important writes.
```

---

## Example Queries

### PostgreSQL

```sql
-- Get all documents in workspace with permissions
SELECT d.* FROM documents d
JOIN document_access da ON d.id = da.documentId
WHERE d.workspaceId = $1 AND da.userId = $2
ORDER BY d.updatedAt DESC;

-- Count operations per user in document
SELECT userId, COUNT(*) as count
FROM operations
WHERE documentId = $1
GROUP BY userId;

-- Get tasks due today
SELECT * FROM tasks
WHERE DATE(dueDate) = CURRENT_DATE
AND status != 'DONE'
ORDER BY priority DESC;

-- Document timeline with user names
SELECT 
  o.id,
  o.type,
  o.content,
  u.displayName,
  o.createdAt
FROM operations o
JOIN users u ON o.userId = u.id
WHERE o.documentId = $1
ORDER BY o.createdAt DESC;
```

### MongoDB

```javascript
// Get recent messages with user info
db.messages.aggregate([
  { $match: { channelId: ObjectId(channelId) } },
  { $sort: { createdAt: -1 } },
  { $limit: 50 },
  {
    $lookup: {
      from: "users",
      localField: "userId",
      foreignField: "_id",
      as: "user"
    }
  },
  { $unwind: "$user" },
  { $project: { content: 1, "user.displayName": 1, createdAt: 1 } }
]);

// Get notifications grouped by type
db.notifications.aggregate([
  { $match: { userId: ObjectId(userId), read: false } },
  {
    $group: {
      _id: "$type",
      count: { $sum: 1 },
      latest: { $max: "$createdAt" }
    }
  }
]);
```

---

## Performance Tuning

### Query Optimization
```
1. Use EXPLAIN ANALYZE to identify bottlenecks
2. Create indexes on filtered columns
3. Denormalize for read-heavy workloads
4. Use materialized views for aggregations
5. Cache frequently accessed data
```

### Connection Pooling
```
- pgBouncer for PostgreSQL (transaction pooling)
- Connection pool size: 10-50
- Max overflow: 20
- Recycle connections: 3600 seconds
```

### Monitoring
```
- Monitor slow queries (log queries > 100ms)
- Track index usage
- Monitor replication lag
- Monitor cache hit rates
- Alert on disk usage > 80%
```

---

## Disaster Recovery

### Backup Schedule
```
- Hourly snapshots (keep 7 days)
- Daily full backups (keep 30 days)
- Weekly backups (keep 3 months)
- Monthly archives (keep 1 year)
```

### Recovery Procedure
```
1. Restore from latest backup
2. Apply WAL logs to current time
3. Validate data integrity
4. Run consistency checks
5. Notify users of recovery
6. Monitor for issues
```

### Testing
```
- Monthly restore tests
- Quarterly full disaster recovery drills
- Annual failover testing
```

---

## Data Retention & Compliance

### Data Retention Policy
```
Users:
  - Active: Keep indefinitely
  - Deleted: Keep 90 days, then purge

Documents:
  - Active: Keep indefinitely
  - Deleted: Keep 30 days (soft delete), then purge
  - Archived: Keep 1 year, then purge

Messages:
  - Keep: 2 years in MongoDB
  - Archive: After 2 years, move to cold storage

Logs:
  - Keep: 30 days in ELK
  - Archive: Move to S3 after 30 days
  - Retain: 1 year total
```

### GDPR Compliance
```
- Right to be forgotten: Delete all user data (hard delete)
- Data export: Provide user's data in JSON format
- Data portability: Support export to third parties
- Consent tracking: Log all consent decisions
- DPA processing: Document data processing activities
```

---

This database design ensures:
✅ Scalability
✅ Performance
✅ Data consistency
✅ Security (RLS)
✅ Compliance (GDPR)
✅ Disaster recovery
✅ Monitoring & alerting
