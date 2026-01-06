# CONTRIBUTING.md - Development Guidelines

## 🎯 Contributing to CollabAI Hub

Thank you for contributing! Follow these guidelines to maintain code quality, consistency, and collaboration standards.

---

## 📋 Getting Started

### **Prerequisites**

- Node.js 25.x
- Docker & Docker Compose
- Git
- Visual Studio Code (recommended)

### **Development Setup**

```bash
# 1. Clone repository
git clone https://github.com/yourusername/collab-ai.git
cd collab-ai

# 2. Install dependencies
npm install

# 3. Start Docker services
docker-compose -f docker/docker-compose.yml up -d

# 4. Run database migrations
cd apps/server
npx prisma migrate dev
cd ../..

# 5. Start development
npm run dev
```

---

## 🌿 Git Workflow

### **Branch Naming**

```
feature/{feature-name}    # New feature
fix/{bug-name}           # Bug fix
docs/{doc-name}          # Documentation
chore/{task-name}        # Non-feature task
refactor/{area}          # Code refactoring
```

**Examples**:
```
feature/real-time-cursor-sync
fix/crdt-conflict-resolution
docs/database-schema
chore/update-dependencies
refactor/extract-socket-logic
```

### **Commit Messages**

Follow **Conventional Commits**:

```
<type>(<scope>): <description>

<body>

<footer>
```

**Types**:
- `feat` – New feature
- `fix` – Bug fix
- `docs` – Documentation
- `style` – Code style (formatting, semicolons)
- `refactor` – Code refactoring
- `perf` – Performance improvement
- `test` – Add/update tests
- `chore` – Maintenance, dependencies

**Scopes**:
- `editor` – Editor component
- `realtime` – Real-time sync
- `auth` – Authentication
- `db` – Database
- `api` – API endpoints
- `ai` – AI integration

**Examples**:
```
feat(realtime): implement CRDT conflict resolution

- Add Yjs conflict-free algorithms
- Handle concurrent edits from multiple users
- Broadcast operations via Socket.io

Closes #42
```

```
fix(auth): prevent JWT token expiration race condition

Fixes issue where refresh token request and normal request
race and both attempt to refresh.

Closes #15
```

### **Pull Request Process**

1. **Create branch**
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feature/your-feature
   ```

2. **Make changes**
   ```bash
   # Write code, commit frequently
   git add .
   git commit -m "feat(scope): description"
   ```

3. **Push and create PR**
   ```bash
   git push origin feature/your-feature
   # Go to GitHub, create Pull Request
   ```

4. **PR Checklist**
   - [ ] Branch is up-to-date with develop
   - [ ] ESLint passes: `npm run lint`
   - [ ] TypeScript strict: `npm run type-check`
   - [ ] Tests pass: `npm run test`
   - [ ] Coverage ≥ 80%: `npm run test:coverage`
   - [ ] No console errors/warnings
   - [ ] Documentation updated
   - [ ] Database migrations included (if needed)
   - [ ] Commit messages follow convention
   - [ ] No commented-out code

5. **Code Review**
   - Respond to reviewer feedback within 24h
   - Make requested changes
   - Re-request review

6. **Merge**
   - Squash commits: `Squash and merge`
   - Delete branch after merge

---

## 💻 Code Style

### **TypeScript Strict Mode**

All code must pass TypeScript strict mode:

```bash
npm run type-check
```

**No** `any` types unless absolutely necessary (document with comment).

```typescript
// ❌ Avoid
const data: any = response.data;

// ✅ Preferred
interface ResponseData {
  id: string;
  name: string;
}
const data: ResponseData = response.data;
```

### **ESLint & Prettier**

```bash
# Format code
npm run format

# Check linting
npm run lint

# Fix linting errors
npx eslint --fix
```

**Configuration** in `.eslintrc.json` and `.prettierrc.json`.

### **Naming Conventions**

```typescript
// Variables & functions: camelCase
const documentId = '...';
const calculateHash = () => {};

// Classes & Types: PascalCase
class DocumentService {}
interface User {}
type Permission = 'owner' | 'editor' | 'viewer';

// Constants: UPPER_SNAKE_CASE
const MAX_COLLABORATORS = 100;
const DEFAULT_TIMEOUT = 5000;

// React components: PascalCase
const DocumentEditor = () => {};
const CommentThread = () => {};

// Private methods: _leading underscore
private _validateToken() {}

// Boolean variables: is/has prefix
const isLoading = false;
const hasPermission = true;
```

### **File Organization**

```
components/
├── Editor/
│   ├── Editor.tsx (component)
│   ├── Editor.test.tsx (tests)
│   ├── Editor.styles.ts (styled components)
│   ├── useEditor.ts (custom hook)
│   └── types.ts (types for this component)
├── Dashboard.tsx
└── index.ts (exports)

hooks/
├── useDocumentSync.ts
├── useCollaborators.ts
└── useAI.ts

lib/
├── api.ts
├── socket.ts
└── validators.ts

types/
├── user.ts
├── document.ts
└── events.ts
```

---

## 🧪 Testing Standards

### **Target Coverage**: 80%+

```bash
npm run test              # Run tests
npm run test:watch       # Watch mode
npm run test:coverage    # Coverage report
```

### **Test Structure**

```typescript
// ✅ Good test
describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    service = new DocumentService();
  });

  describe('createDocument', () => {
    it('should create a document with valid input', async () => {
      const result = await service.createDocument({
        title: 'Test Document'
      });
      expect(result.id).toBeDefined();
      expect(result.title).toBe('Test Document');
    });

    it('should throw error on empty title', async () => {
      await expect(
        service.createDocument({ title: '' })
      ).rejects.toThrow('Title cannot be empty');
    });
  });
});
```

### **Test Types**

| Type | Tool | Purpose |
|------|------|---------|
| **Unit** | Jest | Individual functions |
| **Integration** | Jest + Supertest | API endpoints |
| **E2E** | Playwright | User workflows |
| **Visual** | Chromatic | Component appearance |

---

## 📝 Documentation

### **Code Comments**

Write comments for **why**, not **what**:

```typescript
// ❌ Bad - says what code does
const x = y + z; // Add y and z

// ✅ Good - explains reasoning
// Use UTC+0 for consistency across timezones
const utcTimestamp = localTimestamp + timezoneOffset;

// ✅ JSDoc for public APIs
/**
 * Applies a CRDT operation to the document
 * @param operation - The operation to apply
 * @returns Updated document state
 * @throws {InvalidOperationError} If operation is malformed
 */
function applyOperation(operation: CRDTOperation): DocumentState {
  // ...
}
```

### **README in Folders**

Include `README.md` for complex modules:

```markdown
# Document Service

Handles document CRUD, versioning, and collaborative access.

## Architecture
- Uses PostgreSQL for storage
- Advisory locks for concurrency control
- Kafka for event publishing

## Key Files
- `service.ts` – Main service
- `types.ts` – Type definitions
- `repository.ts` – Database access
```

### **Commit Documentation**

Use commit bodies for detailed explanations:

```bash
git commit -m "feat(realtime): add cursor sync

Implement real-time cursor position tracking for remote collaborators.
Users can now see where others are editing in real-time.

Technical details:
- Uses Socket.io event: 'cursor:move'
- Debounced at 100ms to reduce network traffic
- Client stores cursor positions in in-memory map

Testing:
- Added integration tests for multi-user scenarios
- Tested with 10 concurrent users

Closes #123"
```

---

## 🔒 Security Guidelines

### **Input Validation**

Always validate and sanitize user input:

```typescript
// ❌ Unsafe
const docId = req.params.id; // Could be malicious

// ✅ Safe
import { z } from 'zod';

const docIdSchema = z.string().uuid();
const docId = docIdSchema.parse(req.params.id); // Throws if invalid
```

### **Secrets Management**

- Never commit `.env` files
- Use environment variables for secrets
- Rotate keys regularly
- Use `dotenv` for local development

### **CORS & CSRF**

- Always set explicit CORS origins
- Use CSRF tokens for state-changing requests
- HttpOnly cookies for sensitive tokens

---

## 🚀 Performance Guidelines

### **Bundle Size**

Keep bundle size under 1MB:

```bash
npm run build
# Check: dist/ size
```

### **Code Splitting**

Use dynamic imports for large components:

```typescript
// ✅ Code splitting
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Skeleton />,
  ssr: false
});
```

### **Debouncing**

Debounce frequent events:

```typescript
// ✅ Debounced cursor sync
const debouncedCursorSync = debounce((pos) => {
  socket.emit('cursor:move', pos);
}, 100);

editor.on('cursorMove', (pos) => {
  debouncedCursorSync(pos);
});
```

---

## 📦 Dependency Management

### **Adding Dependencies**

```bash
# Install
npm install --workspace=@collab-ai/web package-name

# Prefer: smaller, well-maintained packages
# Avoid: large monolith libraries
```

### **Dependency Review Checklist**

- [ ] Package size < 50KB (gzipped)
- [ ] Active maintenance (commits < 3 months old)
- [ ] Strong security record (check npm audit)
- [ ] Required by at least 2 features
- [ ] Licensed under MIT or compatible

---

## 🐛 Debugging

### **Browser DevTools**

- Redux/Zustand DevTools
- React DevTools
- Network tab for API calls
- Console for errors/warnings

### **Server Debugging**

```bash
# Debug Node.js
node --inspect=9229 apps/server/dist/index.js

# Then open: chrome://inspect
```

### **Logging**

```typescript
import logger from '@collab-ai/logger';

logger.info('Document created', { documentId, userId });
logger.error('Failed to sync CRDT', error, { documentId });
```

---

## 📞 Getting Help

- **Questions**: GitHub Discussions
- **Bug Reports**: GitHub Issues
- **Chat**: Slack/Discord channel
- **Mentor**: Reach out to project lead

---

## 📊 Code Review Checklist

Reviewers should verify:

- [ ] Code follows style guide
- [ ] No security vulnerabilities
- [ ] Tests added/updated (80%+ coverage)
- [ ] TypeScript strict mode passes
- [ ] Documentation updated
- [ ] No commented-out code
- [ ] No hardcoded values
- [ ] Performance impact assessed
- [ ] Breaking changes documented
- [ ] Accessible (WCAG 2.1 AA)

---

## 🎓 Learning Resources

- [Conventional Commits](https://www.conventionalcommits.org/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Testing Library](https://testing-library.com/)
- [React Best Practices](https://react.dev/)
- [OWASP Security](https://owasp.org/www-project-top-ten/)

---

**Thank you for contributing to CollabAI Hub!** 🚀

