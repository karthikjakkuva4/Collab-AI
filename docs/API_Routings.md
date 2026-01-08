# CollabAI Hub – API Routings (GraphQL, REST, gRPC)

## GraphQL API

### Schema Overview
```graphql
# Types
type User {
  id: ID!
  email: String!
  displayName: String!
  status: UserStatus!
  profileImageUrl: String
  workspaces: [Workspace!]!
  createdAt: DateTime!
}

type Workspace {
  id: ID!
  name: String!
  owner: User!
  members: [WorkspaceMember!]!
  documents: [Document!]!
  tasks: [Task!]!
  channels: [Channel!]!
  createdAt: DateTime!
}

type Document {
  id: ID!
  title: String!
  content: String!
  owner: User!
  collaborators: [User!]!
  operations: [Operation!]!
  status: DocumentStatus!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Task {
  id: ID!
  title: String!
  description: String
  board: TaskBoard!
  assignee: User
  priority: TaskPriority!
  status: TaskStatus!
  dueDate: DateTime
  comments: [TaskComment!]!
  createdAt: DateTime!
}

type Message {
  id: ID!
  channel: Channel!
  author: User!
  content: String!
  attachments: [Attachment!]!
  reactions: [Reaction!]!
  createdAt: DateTime!
  updatedAt: DateTime
}
```

### Queries

```graphql
type Query {
  # User queries
  me: User!
  user(id: ID!): User
  
  # Workspace queries
  workspace(id: ID!): Workspace
  workspaces: [Workspace!]!
  
  # Document queries
  document(id: ID!): Document
  documents(workspaceId: ID!, limit: Int): [Document!]!
  searchDocuments(query: String!, workspaceId: ID!): [Document!]!
  
  # Task queries
  taskBoard(id: ID!): TaskBoard
  tasks(boardId: ID!): [Task!]!
  tasksByAssignee(userId: ID!): [Task!]!
  
  # Chat queries
  channel(id: ID!): Channel
  channels(workspaceId: ID!): [Channel!]!
  messages(channelId: ID!, limit: Int): [Message!]!
  
  # Meeting queries
  meeting(id: ID!): Meeting
  meetings(workspaceId: ID!): [Meeting!]!
  
  # Analytics queries
  workspaceStats(workspaceId: ID!): WorkspaceStats!
  userActivity(userId: ID!, days: Int): [ActivityData!]!
}
```

### Mutations

```graphql
type Mutation {
  # Auth mutations
  signup(email: String!, password: String!, name: String!): AuthPayload!
  login(email: String!, password: String!): AuthPayload!
  logout: Boolean!
  
  # Workspace mutations
  createWorkspace(name: String!, description: String): Workspace!
  updateWorkspace(id: ID!, input: WorkspaceInput!): Workspace!
  inviteUser(workspaceId: ID!, email: String!, role: String!): WorkspaceMember!
  
  # Document mutations
  createDocument(workspaceId: ID!, title: String!): Document!
  updateDocument(id: ID!, title: String, content: String): Document!
  deleteDocument(id: ID!): Boolean!
  shareDocument(documentId: ID!, userId: ID!, permission: String!): DocumentAccess!
  applyOperation(documentId: ID!, operation: OperationInput!): Document!
  
  # Task mutations
  createTask(boardId: ID!, input: TaskInput!): Task!
  updateTask(id: ID!, input: TaskInput!): Task!
  deleteTask(id: ID!): Boolean!
  moveTask(id: ID!, status: String!, position: Int!): Task!
  assignTask(id: ID!, userId: ID!): Task!
  
  # Chat mutations
  createChannel(workspaceId: ID!, name: String!, type: String!): Channel!
  sendMessage(channelId: ID!, content: String!, attachments: [Upload]): Message!
  editMessage(id: ID!, content: String!): Message!
  deleteMessage(id: ID!): Boolean!
  addReaction(messageId: ID!, emoji: String!): Message!
  
  # Meeting mutations
  createMeeting(workspaceId: ID!, participants: [ID!]!, title: String): Meeting!
  endMeeting(id: ID!): Boolean!
  recordMeeting(id: ID!): Boolean!
  
  # AI mutations
  summarizeDocument(documentId: ID!): String!
  suggestImprovements(text: String!): [Suggestion!]!
}
```

### Subscriptions

```graphql
type Subscription {
  # Document subscriptions
  documentUpdated(id: ID!): Document!
  operationApplied(documentId: ID!): Operation!
  
  # Task subscriptions
  taskUpdated(boardId: ID!): Task!
  taskMoved(boardId: ID!): TaskMoveEvent!
  
  # Chat subscriptions
  messageAdded(channelId: ID!): Message!
  typingIndicator(channelId: ID!): TypingIndicator!
  userPresence(workspaceId: ID!): PresenceUpdate!
  
  # Meeting subscriptions
  meetingParticipantJoined(meetingId: ID!): User!
  meetingParticipantLeft(meetingId: ID!): User!
  
  # Notification subscriptions
  notificationReceived(userId: ID!): Notification!
}
```

---

## REST API (Fallback)

### Health & Info
```
GET /api/health
Response: { status: "ok", uptime: 12345 }

GET /api/version
Response: { version: "1.0.0", buildDate: "2024-01-07" }
```

### Authentication
```
POST /api/auth/signup
Body: { email, password, displayName }
Response: { accessToken, refreshToken, user }

POST /api/auth/login
Body: { email, password }
Response: { accessToken, refreshToken, user }

POST /api/auth/refresh
Body: { refreshToken }
Response: { accessToken }

POST /api/auth/logout
Response: { success: true }
```

### Documents
```
GET /api/documents/:id
Response: Document object

GET /api/documents?workspaceId=x&limit=50
Response: [Document]

POST /api/documents
Body: { workspaceId, title, content }
Response: Document

PATCH /api/documents/:id
Body: { title?, content? }
Response: Document

DELETE /api/documents/:id
Response: { success: true }

POST /api/documents/:id/operations
Body: { type, position, content }
Response: { success: true, document: Document }
```

### Tasks
```
GET /api/tasks/:id
Response: Task object

GET /api/tasks?boardId=x
Response: [Task]

POST /api/tasks
Body: { boardId, title, description, assigneeId, priority, dueDate }
Response: Task

PATCH /api/tasks/:id
Body: { title?, status?, priority? }
Response: Task

DELETE /api/tasks/:id
Response: { success: true }

PATCH /api/tasks/:id/move
Body: { status, position }
Response: Task
```

### Messages
```
GET /api/messages?channelId=x&limit=50
Response: [Message]

POST /api/messages
Body: { channelId, content, attachments? }
Response: Message

PATCH /api/messages/:id
Body: { content }
Response: Message

DELETE /api/messages/:id
Response: { success: true }

POST /api/messages/:id/reactions
Body: { emoji }
Response: Message
```

---

## gRPC Services

### Document Service (document.proto)
```protobuf
service DocumentService {
  rpc GetDocument(GetDocumentRequest) returns (Document);
  rpc ApplyOperation(ApplyOperationRequest) returns (Document);
  rpc SyncOfflineOperations(SyncRequest) returns (SyncResponse);
  rpc GetOperationHistory(HistoryRequest) returns (stream Operation);
}

message GetDocumentRequest {
  string document_id = 1;
}

message ApplyOperationRequest {
  string document_id = 1;
  Operation operation = 2;
}

message Operation {
  string type = 1;  // INSERT, DELETE, FORMAT
  int32 position = 2;
  string content = 3;
  int64 timestamp = 4;
}
```

### Task Service (task.proto)
```protobuf
service TaskService {
  rpc GetTask(GetTaskRequest) returns (Task);
  rpc ListTasks(ListTasksRequest) returns (ListTasksResponse);
  rpc MoveTask(MoveTaskRequest) returns (Task);
  rpc UpdateTask(UpdateTaskRequest) returns (Task);
}

message Task {
  string id = 1;
  string title = 2;
  string status = 3;
  string priority = 4;
  string assignee_id = 5;
}
```

### Chat Service (chat.proto)
```protobuf
service ChatService {
  rpc SendMessage(SendMessageRequest) returns (Message);
  rpc GetMessages(GetMessagesRequest) returns (stream Message);
  rpc SubscribeToChannel(SubscribeRequest) returns (stream Message);
}

message Message {
  string id = 1;
  string channel_id = 2;
  string author_id = 3;
  string content = 4;
  int64 created_at = 5;
}
```

---

## Error Handling

### Status Codes
```
200 OK              - Success
201 Created         - Resource created
204 No Content      - Success, no response body
400 Bad Request     - Invalid input
401 Unauthorized    - Not authenticated
403 Forbidden       - Not authorized
404 Not Found       - Resource not found
409 Conflict        - Resource conflict
429 Too Many Requests - Rate limited
500 Internal Error  - Server error
502 Bad Gateway     - Service unavailable
503 Service Unavailable
```

### Error Response Format
```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Title is required",
    "details": {
      "field": "title",
      "reason": "required"
    }
  },
  "requestId": "abc-123-xyz",
  "timestamp": "2024-01-07T12:00:00Z"
}
```

### GraphQL Errors
```json
{
  "errors": [
    {
      "message": "Unauthorized",
      "extensions": {
        "code": "UNAUTHENTICATED"
      }
    }
  ]
}
```

---

## Authentication & Authorization

### JWT Token Format
```
Header: { alg: "HS256", typ: "JWT" }
Payload: {
  sub: "user-id",
  email: "user@example.com",
  workspaces: ["ws-1", "ws-2"],
  iat: 1234567890,
  exp: 1234571490  // 1 hour
}
```

### OAuth2 Integration
```
Providers: Google, GitHub
Callback: /api/auth/oauth/callback
Scopes: email, profile, (optional: workspace access)
```

### Rate Limiting
```
Default: 100 requests/minute per user
Burst: 10 requests/second
Endpoints:
  - Auth: 5 requests/minute per IP
  - API: 100 requests/minute per user
  - Upload: 10 uploads/minute per user
  
Headers:
  - X-RateLimit-Limit: 100
  - X-RateLimit-Remaining: 95
  - X-RateLimit-Reset: 1234567890
```

---

## Pagination

### Cursor-Based Pagination
```
GET /api/documents?first=20&after=cursor123

Response:
{
  "data": [Document],
  "pageInfo": {
    "hasNextPage": true,
    "endCursor": "cursor456"
  }
}
```

### Offset Pagination
```
GET /api/messages?limit=50&offset=100

Response:
{
  "data": [Message],
  "pagination": {
    "total": 500,
    "limit": 50,
    "offset": 100,
    "hasMore": true
  }
}
```

---

## Request/Response Examples

### Create Document
```bash
curl -X POST https://api.collab-ai.hub/graphql \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation { createDocument(workspaceId: \"ws-1\", title: \"New Doc\") { id title } }"
  }'

Response:
{
  "data": {
    "createDocument": {
      "id": "doc-123",
      "title": "New Doc"
    }
  }
}
```

### Apply Operation
```bash
curl -X POST https://api.collab-ai.hub/graphql \
  -H "Authorization: Bearer TOKEN" \
  -d '{
    "query": "mutation { applyOperation(documentId: \"doc-123\", operation: {type: \"INSERT\", position: 0, content: \"Hello\"}) { id content } }"
  }'
```

### Get Messages (with subscription)
```javascript
const subscription = gql`
  subscription onMessageAdded($channelId: ID!) {
    messageAdded(channelId: $channelId) {
      id
      author { displayName }
      content
      createdAt
    }
  }
`;

client.subscribe({
  query: subscription,
  variables: { channelId: "ch-123" }
}).subscribe({
  next: (data) => console.log(data.data.messageAdded),
  error: (err) => console.error(err)
});
```

---

## API Documentation

- **GraphQL Playground**: https://api.collab-ai.hub/graphql
- **API Documentation**: https://docs.collab-ai.hub/api
- **SDK Documentation**: https://docs.collab-ai.hub/sdk
- **Webhook Documentation**: https://docs.collab-ai.hub/webhooks

---

This API design ensures:
✅ Flexibility (GraphQL, REST, gRPC)
✅ Security (JWT, OAuth2, RBAC)
✅ Scalability (proper pagination, caching)
✅ Developer experience (clear contracts, examples)
✅ Real-time capabilities (subscriptions, events)
✅ Error handling (consistent format)
