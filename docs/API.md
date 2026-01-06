# API.md - CollabAI Hub API Documentation

## 📡 API Overview

CollabAI Hub provides three API interfaces:

1. **GraphQL** (primary, client-facing)
2. **REST** (fallback, specific use cases)
3. **gRPC** (internal microservices)
4. **WebSocket** (real-time events via Socket.io)

---

## 🔴 GraphQL API (Apollo Federation)

### **Base URL**
```
http://localhost:3001/graphql
```

### **Authentication**
```
Header: Authorization: Bearer {accessToken}
Or: Cookie with httpOnly JWT
```

---

## **GraphQL Schema**

### **User Type**

```graphql
type User @key(fields: "id") {
  id: ID!
  email: String!
  name: String!
  avatar: String
  theme: String! # "light" | "dark"
  documents(limit: Int, offset: Int): [Document!]!
  collaborations: [Document!]!
  createdAt: DateTime!
  updatedAt: DateTime!
}

input UserCreateInput {
  email: String!
  name: String!
  password: String
}

input UserUpdateInput {
  name: String
  avatar: String
  theme: String
}
```

### **Document Type**

```graphql
type Document @key(fields: "id") {
  id: ID!
  title: String!
  content: String!
  owner: User!
  collaborators: [Collaborator!]!
  comments: [Comment!]!
  version: Int!
  status: String! # "active" | "archived"
  createdAt: DateTime!
  updatedAt: DateTime!
  lastActivityAt: DateTime
}

type Collaborator {
  user: User!
  permission: String! # "owner" | "editor" | "viewer"
  joinedAt: DateTime!
}

input DocumentCreateInput {
  title: String!
  description: String
}

input DocumentUpdateInput {
  title: String
  content: String
}
```

### **Comment Type**

```graphql
type Comment {
  id: ID!
  content: String!
  author: User!
  sentiment: SentimentResult!
  sentimentScore: Float! # 0-1
  document: Document!
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum SentimentResult {
  POSITIVE
  NEGATIVE
  NEUTRAL
}

input CommentCreateInput {
  documentId: ID!
  content: String!
  selectedText: String
}
```

---

## **GraphQL Queries**

### **Get Current User**

```graphql
query GetMe {
  me {
    id
    email
    name
    avatar
    documents(limit: 10) {
      id
      title
      updatedAt
    }
  }
}
```

**Response**:
```json
{
  "data": {
    "me": {
      "id": "user-123",
      "email": "user@example.com",
      "name": "John Doe",
      "avatar": "https://...",
      "documents": [
        {
          "id": "doc-1",
          "title": "Q1 Roadmap",
          "updatedAt": "2026-01-06T10:30:00Z"
        }
      ]
    }
  }
}
```

---

### **Get Document**

```graphql
query GetDocument($id: ID!) {
  getDocument(id: $id) {
    id
    title
    content
    version
    owner {
      id
      name
    }
    collaborators {
      user { id name }
      permission
    }
    comments {
      id
      content
      author { name }
      sentiment
    }
  }
}
```

**Variables**:
```json
{
  "id": "doc-456"
}
```

---

### **List Documents**

```graphql
query ListDocuments($limit: Int, $offset: Int) {
  listDocuments(limit: $limit, offset: $offset) {
    id
    title
    owner { name }
    version
    updatedAt
  }
}
```

---

### **Search Documents**

```graphql
query SearchDocuments($query: String!) {
  searchDocuments(query: $query) {
    id
    title
    content
    relevanceScore
  }
}
```

---

## **GraphQL Mutations**

### **Create Document**

```graphql
mutation CreateDocument($input: DocumentCreateInput!) {
  createDocument(input: $input) {
    id
    title
    createdAt
  }
}
```

**Variables**:
```json
{
  "input": {
    "title": "New Document",
    "description": "Document description"
  }
}
```

---

### **Update Document**

```graphql
mutation UpdateDocument($id: ID!, $input: DocumentUpdateInput!) {
  updateDocument(id: $id, input: $input) {
    id
    title
    content
    version
  }
}
```

---

### **Add Comment**

```graphql
mutation AddComment($input: CommentCreateInput!) {
  addComment(input: $input) {
    id
    content
    sentiment
    createdAt
  }
}
```

---

### **Share Document**

```graphql
mutation ShareDocument($documentId: ID!, $email: String!, $permission: String!) {
  shareDocument(documentId: $documentId, email: $email, permission: $permission) {
    success
    message
  }
}
```

---

## **GraphQL Subscriptions**

### **Document Changed (Real-time)**

```graphql
subscription OnDocumentChanged($id: ID!) {
  documentChanged(id: $id) {
    id
    title
    content
    version
    updatedAt
  }
}
```

---

### **User Presence (Active Users)**

```graphql
subscription OnUserPresence($docId: ID!) {
  userPresence(docId: $docId) {
    id
    name
    cursor {
      line
      column
    }
  }
}
```

---

## 🟦 REST API (Fallback)

### **Authentication Endpoints**

#### **POST /api/auth/register**

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "name": "John Doe",
    "password": "secure123"
  }'
```

**Response** (201):
```json
{
  "user": {
    "id": "user-123",
    "email": "user@example.com",
    "name": "John Doe"
  },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```

---

#### **POST /api/auth/login**

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "secure123"
  }'
```

---

#### **POST /api/auth/oauth/google**

```bash
curl -X POST http://localhost:3001/api/auth/oauth/google \
  -H "Content-Type: application/json" \
  -d '{
    "code": "authorization_code_from_google",
    "redirectUri": "http://localhost:3000/auth/callback"
  }'
```

---

### **Document Endpoints**

#### **GET /api/documents**

```bash
curl -X GET "http://localhost:3001/api/documents?limit=10&offset=0" \
  -H "Authorization: Bearer {token}"
```

**Response** (200):
```json
{
  "documents": [
    {
      "id": "doc-1",
      "title": "Q1 Roadmap",
      "owner": { "id": "user-1", "name": "John" },
      "version": 5,
      "updatedAt": "2026-01-06T..."
    }
  ],
  "total": 42,
  "hasMore": true
}
```

---

#### **POST /api/documents**

```bash
curl -X POST http://localhost:3001/api/documents \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "New Document",
    "description": "..."
  }'
```

---

#### **GET /api/documents/:id**

```bash
curl -X GET http://localhost:3001/api/documents/doc-123 \
  -H "Authorization: Bearer {token}"
```

---

#### **PATCH /api/documents/:id**

```bash
curl -X PATCH http://localhost:3001/api/documents/doc-123 \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Updated Title",
    "content": "New content"
  }'
```

---

### **Comment Endpoints**

#### **POST /api/documents/:docId/comments**

```bash
curl -X POST http://localhost:3001/api/documents/doc-123/comments \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Great idea!",
    "selectedText": "collaborative workspace"
  }'
```

---

#### **GET /api/documents/:docId/comments**

```bash
curl -X GET "http://localhost:3001/api/documents/doc-123/comments?limit=20" \
  -H "Authorization: Bearer {token}"
```

---

### **Share/Invite Endpoints**

#### **POST /api/documents/:id/share**

```bash
curl -X POST http://localhost:3001/api/documents/doc-123/share \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "colleague@example.com",
    "permission": "editor"
  }'
```

---

## 🟦 WebSocket API (Socket.io)

### **Connection**

```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3001', {
  auth: { token: accessToken }
});

socket.on('connect', () => {
  console.log('Connected');
});
```

---

### **Document Events**

#### **Join Document**

```javascript
socket.emit('document:join', {
  documentId: 'doc-123'
});

socket.on('user:joined', (data) => {
  console.log(`${data.user.name} joined`);
});
```

---

#### **Edit Event (CRDT)**

```javascript
socket.emit('crdt:operation', {
  documentId: 'doc-123',
  operation: {
    type: 'insert',
    pos: 0,
    text: 'Hello',
    clientId: 'unique-id'
  }
});

socket.on('crdt:operation', (op) => {
  // Apply CRDT operation
  applyYjsOperation(op);
});
```

---

#### **Cursor Position**

```javascript
socket.emit('cursor:move', {
  documentId: 'doc-123',
  line: 5,
  column: 10
});

socket.on('cursor:update', (data) => {
  console.log(`${data.user.name} cursor at ${data.line}:${data.column}`);
});
```

---

#### **Add Comment (Real-time)**

```javascript
socket.emit('comment:add', {
  documentId: 'doc-123',
  content: 'This is great!',
  sentiment: 'POSITIVE'
});

socket.on('comment:added', (comment) => {
  // Display new comment
});
```

---

## 🟨 gRPC API (Internal Microservices)

### **Service Definitions** (protobuf)

```protobuf
syntax = "proto3";

package collab_ai;

service AuthService {
  rpc ValidateToken (ValidateTokenRequest) returns (ValidateTokenResponse);
  rpc GetUser (GetUserRequest) returns (User);
}

service DocumentService {
  rpc GetDocument (GetDocumentRequest) returns (Document);
  rpc UpdateDocument (UpdateDocumentRequest) returns (Document);
  rpc ListDocuments (ListDocumentsRequest) returns (ListDocumentsResponse);
}

service AIService {
  rpc GenerateText (GenerateTextRequest) returns (GenerateTextResponse);
  rpc AnalyzeSentiment (AnalyzeSentimentRequest) returns (AnalyzeSentimentResponse);
  rpc TagImage (TagImageRequest) returns (TagImageResponse);
}

message ValidateTokenRequest {
  string token = 1;
}

message ValidateTokenResponse {
  bool valid = 1;
  string user_id = 2;
  string email = 3;
}

message Document {
  string id = 1;
  string title = 2;
  string content = 3;
  string owner_id = 4;
  int32 version = 5;
}

message GenerateTextRequest {
  string prompt = 1;
  int32 maxTokens = 2;
}

message GenerateTextResponse {
  string text = 1;
  float confidence = 2;
}
```

---

## ⚠️ Error Handling

### **HTTP Status Codes**

| Code | Meaning | Example |
|------|---------|---------|
| 200 | OK | Successful request |
| 201 | Created | Document created |
| 400 | Bad Request | Invalid input |
| 401 | Unauthorized | Missing token |
| 403 | Forbidden | No permission |
| 404 | Not Found | Document not found |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Server Error | Internal error |

---

### **Error Response Format**

```json
{
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "Document with ID 'doc-xyz' not found",
    "details": {
      "documentId": "doc-xyz"
    }
  }
}
```

---

## 🔐 Rate Limiting

- **Unauthenticated**: 10 requests/minute
- **Authenticated**: 100 requests/minute
- **API key**: 1000 requests/minute

**Headers**:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1704537600
```

---

## 📊 Pagination

### **Cursor-Based Pagination**

```graphql
query ListDocuments($after: String, $first: Int) {
  documents(after: $after, first: $first) {
    edges {
      node { id title }
      cursor
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

---

## 🎯 Caching

- **Queries**: CDN cache (static assets)
- **GraphQL**: Apollo Client caching
- **API responses**: Redis cache (5 min)
- **Documents**: Redis cache (updated on edit)

---

**Last Updated**: January 6, 2026  
**Version**: 1.0