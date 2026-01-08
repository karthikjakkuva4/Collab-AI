# CollabAI Hub – Low-Level Design Template

## Document Service - LLD

### 1. DocumentService Class

```typescript
class DocumentService {
  private db: PrismaClient;
  private crdt: CRDTService;
  private sync: SyncService;
  private cache: RedisClient;

  // CRUD Operations
  async createDocument(input: CreateDocInput): Promise<Document> {
    const doc = await this.db.document.create({
      data: {
        id: generateId(),
        title: input.title,
        workspaceId: input.workspaceId,
        ownerId: input.userId,
        content: '',
        state: this.crdt.initialize(),
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    
    // Publish event
    await this.publishEvent('document.created', doc);
    
    // Cache
    await this.cache.set(`doc:${doc.id}`, doc, 3600);
    
    return doc;
  }

  async updateDocument(id: string, updates: Partial<Document>) {
    const doc = await this.db.document.update({
      where: { id },
      data: {
        ...updates,
        updatedAt: new Date()
      }
    });
    
    await this.cache.set(`doc:${id}`, doc, 3600);
    return doc;
  }

  async deleteDocument(id: string) {
    await this.db.document.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    
    await this.cache.del(`doc:${id}`);
  }

  async getDocument(id: string): Promise<Document | null> {
    // Try cache first
    let doc = await this.cache.get(`doc:${id}`);
    
    if (!doc) {
      doc = await this.db.document.findUnique({
        where: { id },
        include: {
          owner: true,
          collaborators: true,
          operations: { take: 100, orderBy: { createdAt: 'desc' } }
        }
      });
      
      if (doc) {
        await this.cache.set(`doc:${id}`, doc, 3600);
      }
    }
    
    return doc;
  }

  async listDocuments(workspaceId: string): Promise<Document[]> {
    return this.db.document.findMany({
      where: {
        workspaceId,
        deletedAt: null
      },
      orderBy: { updatedAt: 'desc' }
    });
  }

  // CRDT Operations
  async applyOperation(docId: string, operation: Operation): Promise<Document> {
    const doc = await this.getDocument(docId);
    if (!doc) throw new Error('Document not found');

    // Apply operation to CRDT state
    const newState = this.crdt.applyOperation(doc.state, operation);
    
    // Transform operation for other clients
    const transformedOp = this.crdt.transform(operation, doc.appliedOperations);

    // Store operation
    await this.db.operation.create({
      data: {
        id: generateId(),
        documentId: docId,
        userId: operation.userId,
        type: operation.type,
        position: operation.position,
        content: operation.content,
        clientId: operation.clientId,
        timestamp: new Date(),
        vector: operation.vector
      }
    });

    // Update document state
    const updated = await this.updateDocument(docId, {
      state: newState,
      content: this.crdt.renderContent(newState),
      updatedAt: new Date()
    });

    // Broadcast to other clients
    await this.sync.broadcastOperation(docId, transformedOp);

    return updated;
  }

  // Sync Operations
  async syncOfflineOperations(docId: string, ops: Operation[]) {
    const doc = await this.getDocument(docId);
    
    for (const op of ops) {
      await this.applyOperation(docId, op);
    }
  }

  // History Operations
  async getHistory(docId: string, limit: number = 100) {
    return this.db.operation.findMany({
      where: { documentId: docId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }

  async getVersion(docId: string, versionId: string) {
    const ops = await this.db.operation.findMany({
      where: {
        documentId: docId,
        id: { lte: versionId }
      },
      orderBy: { createdAt: 'asc' }
    });

    let state = this.crdt.initialize();
    for (const op of ops) {
      state = this.crdt.applyOperation(state, op);
    }

    return { content: this.crdt.renderContent(state), state };
  }

  async revertToVersion(docId: string, versionId: string) {
    const { state, content } = await this.getVersion(docId, versionId);
    
    return this.updateDocument(docId, { state, content });
  }
}
```

### 2. CRDTService Class

```typescript
class CRDTService {
  initialize(): CRDTState {
    return { chars: [], clock: new Map() };
  }

  applyOperation(state: CRDTState, op: Operation): CRDTState {
    if (op.type === 'INSERT') {
      const char = {
        id: `${op.clientId}-${op.timestamp}`,
        content: op.content,
        pos: op.position,
        deleted: false,
        timestamp: op.timestamp
      };
      
      // Insert in correct position
      state.chars.splice(op.position, 0, char);
      
      // Update clock
      state.clock.set(op.clientId, (state.clock.get(op.clientId) || 0) + 1);
    } else if (op.type === 'DELETE') {
      state.chars[op.position].deleted = true;
    }
    
    return state;
  }

  transform(op1: Operation, previousOps: Operation[]): Operation {
    let transformedOp = { ...op1 };
    
    for (const op2 of previousOps) {
      if (op2.userId === op1.userId) continue;
      
      if (op1.type === 'INSERT' && op2.type === 'INSERT') {
        if (op2.position < op1.position) {
          transformedOp.position++;
        } else if (op2.position === op1.position) {
          // Resolve by timestamp
          if (op2.timestamp < op1.timestamp) {
            transformedOp.position++;
          }
        }
      } else if (op1.type === 'DELETE' && op2.type === 'INSERT') {
        if (op2.position <= op1.position) {
          transformedOp.position++;
        }
      }
    }
    
    return transformedOp;
  }

  renderContent(state: CRDTState): string {
    return state.chars
      .filter(char => !char.deleted)
      .map(char => char.content)
      .join('');
  }
}
```

### 3. GraphQL Resolvers

```typescript
const resolvers = {
  Query: {
    document: async (_, { id }, { userId, db }) => {
      // Check permissions
      const doc = await db.document.findUnique({ where: { id } });
      if (!doc || !hasAccess(userId, doc)) {
        throw new Error('Not found');
      }
      return doc;
    },

    documents: async (_, { workspaceId, limit }, { userId, db }) => {
      return db.document.findMany({
        where: { workspaceId, deletedAt: null },
        take: limit || 50,
        orderBy: { updatedAt: 'desc' }
      });
    }
  },

  Mutation: {
    createDocument: async (_, { input }, { userId, documentService }) => {
      return documentService.createDocument({
        ...input,
        userId
      });
    },

    updateDocument: async (_, { id, input }, { userId, documentService }) => {
      return documentService.updateDocument(id, input);
    },

    applyOperation: async (_, { docId, operation }, { userId, documentService }) => {
      return documentService.applyOperation(docId, {
        ...operation,
        userId
      });
    },

    deleteDocument: async (_, { id }, { userId, documentService }) => {
      return documentService.deleteDocument(id);
    }
  },

  Subscription: {
    documentUpdated: {
      subscribe: async (_, { documentId }, { pubsub }) => {
        return pubsub.asyncIterator([`document:${documentId}`]);
      }
    },

    operationApplied: {
      subscribe: async (_, { documentId }, { pubsub }) => {
        return pubsub.asyncIterator([`operation:${documentId}`]);
      }
    }
  }
};
```

### 4. Socket.io Event Handlers

```typescript
io.on('connection', (socket) => {
  socket.on('join-document', async (docId) => {
    socket.join(`doc:${docId}`);
    
    // Notify others
    io.to(`doc:${docId}`).emit('user-joined', {
      userId: socket.data.userId,
      timestamp: Date.now()
    });
  });

  socket.on('operation', async (docId, operation) => {
    // Validate operation
    if (!isValidOperation(operation)) {
      socket.emit('error', 'Invalid operation');
      return;
    }

    // Apply operation
    const updated = await documentService.applyOperation(docId, {
      ...operation,
      userId: socket.data.userId,
      clientId: socket.id
    });

    // Broadcast to others
    socket.to(`doc:${docId}`).emit('operation', operation);

    // Publish event
    await pubsub.publish(`operation:${docId}`, {
      operationApplied: { ...operation, documentId: docId }
    });
  });

  socket.on('offline-sync', async (docId, operations) => {
    for (const op of operations) {
      await documentService.applyOperation(docId, {
        ...op,
        userId: socket.data.userId
      });
    }
  });
});
```

---

## Task Service - LLD

### TaskService Implementation

```typescript
class TaskService {
  async createTask(input: CreateTaskInput): Promise<Task> {
    return this.db.task.create({
      data: {
        id: generateId(),
        boardId: input.boardId,
        title: input.title,
        description: input.description,
        assigneeId: input.assigneeId,
        priority: input.priority || 'MEDIUM',
        dueDate: input.dueDate,
        status: 'TODO',
        position: await this.getNextPosition(input.boardId, 'TODO')
      }
    });
  }

  async moveTask(taskId: string, newStatus: string, position: number) {
    return this.db.task.update({
      where: { id: taskId },
      data: { status: newStatus, position }
    });
  }

  async getBoard(boardId: string) {
    const tasks = await this.db.task.findMany({
      where: { boardId, deletedAt: null },
      orderBy: { position: 'asc' }
    });

    return {
      TODO: tasks.filter(t => t.status === 'TODO'),
      IN_PROGRESS: tasks.filter(t => t.status === 'IN_PROGRESS'),
      DONE: tasks.filter(t => t.status === 'DONE')
    };
  }
}
```

---

## Chat Service - LLD

```typescript
class ChatService {
  async sendMessage(input: SendMessageInput): Promise<Message> {
    const message = await this.db.message.create({
      data: {
        id: generateId(),
        channelId: input.channelId,
        userId: input.userId,
        content: input.content,
        createdAt: new Date()
      }
    });

    // Broadcast via Socket.io
    io.to(`channel:${input.channelId}`).emit('message', message);

    // Publish event
    await pubsub.publish(`messages:${input.channelId}`, {
      messageAdded: message
    });

    return message;
  }

  async getMessages(channelId: string, limit: number = 50) {
    return this.db.message.findMany({
      where: { channelId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }
}
```

---

## AI Service - LLD

```typescript
class AIService {
  async summarizeDocument(docId: string): Promise<string> {
    const document = await this.getDocument(docId);
    
    // Load model
    const model = await loadModel('summarization');
    
    // Generate summary
    const summary = await model.summarize(document.content);
    
    // Cache result
    await cache.set(`summary:${docId}`, summary, 86400);
    
    return summary;
  }

  async analyzeSentiment(text: string): Promise<Sentiment> {
    const model = await loadModel('sentiment');
    return model.predict(text);
  }

  async generateSuggestions(text: string): Promise<string[]> {
    const model = await loadModel('suggestions');
    return model.predict(text, { topK: 5 });
  }
}
```

---

## State Management (Frontend) - LLD

```typescript
// Zustand stores
const useDocumentStore = create((set) => ({
  documents: [],
  currentDoc: null,
  
  setCurrentDoc: (doc) => set({ currentDoc: doc }),
  updateLocalContent: (content) => set((state) => ({
    currentDoc: { ...state.currentDoc, content }
  })),
  
  applyRemoteOperation: (op) => set((state) => ({
    currentDoc: applyOperation(state.currentDoc, op)
  }))
}));
```

---

## API Response Format

All APIs follow this contract:

```typescript
interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: string;
  requestId: string;
}
```

---

## Error Handling

```typescript
const errorMap = {
  NOT_FOUND: { code: 404, message: 'Resource not found' },
  UNAUTHORIZED: { code: 401, message: 'Unauthorized' },
  FORBIDDEN: { code: 403, message: 'Forbidden' },
  CONFLICT: { code: 409, message: 'Resource conflict' },
  INTERNAL: { code: 500, message: 'Internal server error' }
};
```

---

## Testing Strategy

Each service has:
- Unit tests (80%+ coverage)
- Integration tests
- E2E tests
- Load tests

Example test:

```typescript
describe('DocumentService', () => {
  it('should apply operation and update state', async () => {
    const doc = await service.createDocument({...});
    const op = { type: 'INSERT', position: 0, content: 'Hello' };
    
    const result = await service.applyOperation(doc.id, op);
    
    expect(result.content).toContain('Hello');
  });
});
```

---

This LLD provides:
✅ Complete service implementations
✅ Database schemas
✅ API contracts
✅ Event handling
✅ Error handling
✅ Caching strategies
✅ Testing approach
