# CollabAI Hub – Development Guide

## Table of Contents
1. [Local Environment Setup](#local-environment-setup)
2. [Dependencies Installation](#dependencies-installation)
3. [Development Workflow](#development-workflow)
4. [Branching Strategy](#branching-strategy)
5. [Commit Conventions](#commit-conventions)
6. [Code Review Process](#code-review-process)
7. [Testing Instructions](#testing-instructions)
8. [CI/CD Pipelines](#cicd-pipelines)
9. [Debugging Tips](#debugging-tips)
10. [Common Issues & Solutions](#common-issues--solutions)

---

## Local Environment Setup

### Prerequisites

- **Node.js**: v25.0.0 or higher
- **npm**: v10.5.0 or higher
- **Docker** & **Docker Compose**: Latest stable
- **Git**: v2.30.0 or higher
- **PostgreSQL 18**: For local database
- **MongoDB 8.0**: For local database
- **Redis**: For caching and sessions
- **Kafka** (optional): For event streaming

### Quick Start (5 minutes)

```bash
# 1. Clone repository
git clone https://github.com/yourusername/collab-ai-hub.git
cd collab-ai-hub

# 2. Switch to dev branch
git checkout dev

# 3. Install dependencies
npm install

# 4. Copy environment files
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp packages/auth-service/.env.example packages/auth-service/.env

# 5. Start local services (Docker Compose)
docker-compose up -d

# 6. Run database migrations
npm run migrate

# 7. Start development servers
npm run dev

# Expected output:
# ✅ Web app running on http://localhost:3000
# ✅ API Gateway on http://localhost:4000/graphql
# ✅ Auth Service on http://localhost:4001
# ✅ Document Service on http://localhost:4002
# etc.
```

### Manual Setup (Detailed)

#### 1. Node.js & npm

```bash
# Verify installation
node --version    # Should be v25.0.0+
npm --version     # Should be v10.5.0+

# Update npm if needed
npm install -g npm@latest
```

#### 2. PostgreSQL 18 (Docker)

```bash
docker run -d \
  --name collab-ai-postgres \
  -e POSTGRES_USER=collab \
  -e POSTGRES_PASSWORD=localdev \
  -e POSTGRES_DB=collab_hub \
  -p 5432:5432 \
  postgres:18
```

#### 3. MongoDB 8.0 (Docker)

```bash
docker run -d \
  --name collab-ai-mongo \
  -e MONGO_INITDB_ROOT_USERNAME=collab \
  -e MONGO_INITDB_ROOT_PASSWORD=localdev \
  -p 27017:27017 \
  mongo:8.0
```

#### 4. Redis (Docker)

```bash
docker run -d \
  --name collab-ai-redis \
  -p 6379:6379 \
  redis:7-alpine
```

#### 5. Kafka (Optional, Docker Compose)

See `docker-compose.yml` for full setup.

---

## Dependencies Installation

### Root Installation

```bash
npm install
# Installs workspaces dependencies managed by Turborepo
```

### Frontend (apps/web)

```bash
cd apps/web
npm install

# Key packages:
# - next@16.1.3
# - react@19.2.0
# - zustand (state management)
# - socket.io-client (real-time)
# - @apollo/client (GraphQL)
# - react-dnd (drag-drop)
# - recharts (analytics charts)
```

### Backend Services

Each service follows the same pattern:

```bash
cd packages/document-service
npm install

# Key packages:
# - apollo-server (GraphQL)
# - @grpc/grpc-js (gRPC)
# - prisma (PostgreSQL ORM)
# - kafka-node (event streaming)
# - bullmq (job queue)
# - socket.io (real-time)
```

### Shared Packages

```bash
cd packages/shared-types
npm install
# TypeScript definitions, interfaces, types

cd packages/shared-utils
npm install
# Logging, validation, error handling
```

---

## Development Workflow

### Daily Routine

```bash
# 1. Start the day
git checkout dev
git pull origin dev

# 2. Create feature branch
git checkout -b feature/user-authentication

# 3. Start development servers
npm run dev

# 4. Make changes, commit often
git add .
git commit -m "feat: implement JWT token validation"

# 5. Push regularly
git push origin feature/user-authentication

# 6. Create Pull Request on GitHub

# 7. After PR approval and CI passes
git checkout dev
git pull origin dev
git merge --squash feature/user-authentication
git push origin dev

# 8. Delete branch locally and remotely
git branch -d feature/user-authentication
git push origin --delete feature/user-authentication
```

### Monorepo Commands

```bash
# Run all development servers
npm run dev

# Run only specific services
npm run dev --filter=@collab-ai/web
npm run dev --filter=@collab-ai/document-service

# Build all packages
npm run build

# Build specific package
npm run build --filter=@collab-ai/auth-service

# Run tests across monorepo
npm test

# Run linting
npm run lint

# Type check
npm run type-check

# Format code
npm run format
```

### Environment Variables

Create `.env` file in root:

```bash
# Node environment
NODE_ENV=development

# API Gateway
API_GATEWAY_PORT=4000
API_GATEWAY_REDIS_URL=redis://localhost:6379

# Auth Service
AUTH_SERVICE_PORT=4001
JWT_SECRET=your-super-secret-key-change-in-prod
JWT_EXPIRY=900         # 15 minutes
REFRESH_TOKEN_EXPIRY=604800  # 7 days

# Document Service
DOC_SERVICE_PORT=4002
DOCUMENT_DB_URL=postgresql://collab:localdev@localhost:5432/collab_hub

# Chat Service
CHAT_SERVICE_PORT=4003
CHAT_DB_URL=mongodb://collab:localdev@localhost:27017/collab_hub

# Kafka
KAFKA_BROKERS=localhost:9092

# Redis
REDIS_URL=redis://localhost:6379

# AI Service
AI_SERVICE_PORT=4005
TENSORFLOW_JS_BACKEND=cpu  # or webgpu

# Analytics
ANALYTICS_PORT=4006

# Web Frontend
NEXT_PUBLIC_API_URL=http://localhost:4000/graphql
NEXT_PUBLIC_WS_URL=ws://localhost:4003/socket.io
```

---

## Branching Strategy

### Branch Naming Convention

```
feature/<feature-name>      # New feature
bugfix/<bug-name>           # Bug fix
hotfix/<hotfix-name>        # Production hotfix
refactor/<area>             # Code refactoring
docs/<topic>                # Documentation
test/<description>          # Test additions
chore/<task>                # Maintenance tasks
```

### Examples

```bash
feature/user-authentication
feature/document-real-time-sync
bugfix/crdt-conflict-resolution
hotfix/jwt-token-expiry
refactor/graphql-resolvers
docs/api-endpoints
test/document-editing-scenarios
chore/update-dependencies
```

### Branch Protection Rules

- `main` and `dev` branches are protected.
- Require:
  - PR review (minimum 1 approver).
  - All checks pass (lint, tests, build).
  - Up-to-date with base branch.

---

## Commit Conventions

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Type

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Code style (formatting, linting)
- `refactor`: Code refactoring
- `test`: Test additions/updates
- `chore`: Build, dependency updates
- `perf`: Performance improvement
- `ci`: CI/CD configuration

### Scope

Optional but recommended. Examples:

```
feat(document): implement real-time sync
fix(auth): resolve JWT token validation
docs(api): update GraphQL schema
refactor(task): simplify board state management
test(chat): add message ordering tests
```

### Subject

- Imperative mood: "add" not "adds" or "added"
- Don't capitalize first letter
- No period at end
- Maximum 50 characters

### Body

- Explain **what** and **why**, not how
- Wrap at 72 characters
- Separate from subject with blank line

### Footer

Reference related issues:

```
Closes #123
Related to #456
```

### Complete Example

```
feat(document): implement conflict-free real-time sync

Add CRDT-based synchronization for document editing.
Multiple users can now edit simultaneously without conflicts.
Operations are transformed on the server using Operational Transform (OT)
algorithm adapted for CRDT semantics.

This includes:
- Client-side local operation queuing
- Server-side CRDT state management
- Socket.io broadcast of transformed operations
- Offline support with operation merging

Closes #142
```

---

## Code Review Process

### Before Submitting PR

- [ ] Code follows project style guide
- [ ] Tests written and passing (`npm test`)
- [ ] Linting passes (`npm run lint`)
- [ ] Type checking passes (`npm run type-check`)
- [ ] Commit messages follow conventions
- [ ] Documentation updated if needed
- [ ] No breaking changes without discussion

### PR Checklist Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] New feature
- [ ] Bug fix
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests passing
- [ ] E2E tests passing (if applicable)

## Screenshots/Demo
(If UI changes)

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review performed
- [ ] Comments added for complex logic
- [ ] Documentation updated
- [ ] No new warnings generated
- [ ] Tests pass locally
```

### Review Expectations

**Reviewers should check**:
- Code correctness and logic
- Adherence to style guide
- Test coverage
- Performance implications
- Security concerns
- Documentation quality

**Approvals**:
- Minimum 1 approval required
- Lead/maintainer approval for major changes

---

## Testing Instructions

### Unit Tests (Jest)

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests for specific service
npm test --filter=@collab-ai/document-service

# Run tests with coverage
npm test -- --coverage

# Coverage thresholds
# - Lines: 80%
# - Functions: 80%
# - Branches: 75%
# - Statements: 80%
```

### Test File Structure

```
packages/document-service/
├── src/
│   ├── services/
│   │   ├── DocumentService.ts
│   │   └── DocumentService.test.ts
│   ├── resolvers/
│   │   ├── document.resolver.ts
│   │   └── document.resolver.test.ts
```

### Example Unit Test

```typescript
// document.service.test.ts
import { DocumentService } from './DocumentService';

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    service = new DocumentService();
  });

  describe('applyOperation', () => {
    it('should apply insert operation', () => {
      const doc = service.createDocument('Hello');
      const op = { type: 'insert', pos: 5, content: ' World' };
      
      service.applyOperation(doc, op);
      
      expect(service.getContent(doc)).toBe('Hello World');
    });

    it('should handle concurrent operations without conflicts', () => {
      const doc = service.createDocument('ab');
      const op1 = { type: 'insert', pos: 1, content: 'X' };
      const op2 = { type: 'insert', pos: 1, content: 'Y' };
      
      service.applyOperation(doc, op1);
      service.applyOperation(doc, op2);
      
      // Both operations applied, no conflict
      expect(service.getContent(doc)).toContain('X');
      expect(service.getContent(doc)).toContain('Y');
    });
  });
});
```

### Integration Tests

```bash
# Run integration tests
npm test -- integration

# Against local services
# Requires: Docker Compose services running
```

### E2E Tests (Playwright)

```bash
# Run E2E tests
npm run test:e2e

# Run specific test
npm run test:e2e -- --grep "document editing"

# Run in headed mode (visible browser)
npm run test:e2e -- --headed

# Debug mode
npm run test:e2e -- --debug
```

### Example E2E Test

```typescript
// document-editing.spec.ts
import { test, expect } from '@playwright/test';

test('two users can edit document simultaneously', async ({ browser }) => {
  const context1 = await browser.newContext();
  const context2 = await browser.newContext();
  
  const page1 = await context1.newPage();
  const page2 = await context2.newPage();
  
  // User 1 navigates to document
  await page1.goto('http://localhost:3000/docs/doc-123');
  
  // User 2 navigates to same document
  await page2.goto('http://localhost:3000/docs/doc-123');
  
  // User 1 types
  await page1.locator('[data-testid="editor"]').type('Hello');
  await page1.waitForTimeout(500);  // Let sync complete
  
  // User 2 should see the text
  const user2Content = await page2.locator('[data-testid="editor"]').textContent();
  expect(user2Content).toContain('Hello');
  
  // User 2 types at different position
  await page2.locator('[data-testid="editor"]').click({ position: { x: 0, y: 0 } });
  await page2.locator('[data-testid="editor"]').type('Hi ');
  await page2.waitForTimeout(500);
  
  // User 1 should see merged content
  const finalContent = await page1.locator('[data-testid="editor"]').textContent();
  expect(finalContent).toContain('Hi Hello');
});
```

### Performance Testing

```bash
# Load test with k6 (if installed)
k6 run infra/k6/load-test.js

# Metrics to monitor:
# - API response times (p95, p99)
# - Document sync latency
# - Real-time message throughput
# - Database query times
```

---

## CI/CD Pipelines

### GitHub Actions Workflow

```yaml
# .github/workflows/ci.yml
name: CI

on: [push, pull_request]

jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: 25
          cache: 'npm'
      
      - name: Install dependencies
        run: npm install
      
      - name: Lint
        run: npm run lint
      
      - name: Type check
        run: npm run type-check
      
      - name: Run tests
        run: npm test
      
      - name: Build
        run: npm run build
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        if: always()

  build-and-push:
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/dev'
    needs: lint-and-test
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2
      
      - name: Build Docker images
        run: |
          docker-compose build
          docker tag collab-ai-web:latest ghcr.io/${{ github.repository }}/web:latest
          docker tag collab-ai-api:latest ghcr.io/${{ github.repository }}/api:latest
      
      - name: Push to registry
        run: |
          echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin
          docker push ghcr.io/${{ github.repository }}/web:latest
          docker push ghcr.io/${{ github.repository }}/api:latest
```

### ArgoCD Deployment

```bash
# Install ArgoCD
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml

# Create application
kubectl apply -f infra/k8s/argocd-app.yaml

# Monitor deployments
kubectl logs -n argocd -f deployment/argocd-application-controller
```

---

## Debugging Tips

### Browser DevTools

- **Console**: Check for errors and logs
- **Network tab**: Monitor GraphQL/REST requests and Socket.io events
- **Storage**: Inspect IndexedDB (offline data), localStorage (session)

### Server-Side Debugging

```bash
# Enable debug logging
DEBUG=* npm run dev

# Node.js debugger
node --inspect apps/server/dist/index.js
# Open chrome://inspect in Chrome

# Specific service debugging
DEBUG=collab-ai:document-service npm run dev
```

### Docker Debugging

```bash
# View logs
docker-compose logs auth-service
docker-compose logs -f document-service

# Execute command in container
docker-compose exec postgres psql -U collab -d collab_hub
docker-compose exec mongo mongo -u collab -p localdev

# Check container health
docker-compose ps
```

### Database Debugging

```bash
# PostgreSQL
psql -h localhost -U collab -d collab_hub
SELECT * FROM documents LIMIT 10;

# MongoDB
mongo mongodb://collab:localdev@localhost:27017/collab_hub
db.tasks.find({})
```

### GraphQL Debugging

- Visit `http://localhost:4000/graphql` for Apollo Studio
- Inspect queries, variables, responses
- Test mutations interactively

### Socket.io Debugging

```javascript
// In browser console
io.socket.on('*', (event, data) => {
  console.log('Socket event:', event, data);
});
```

---

## Common Issues & Solutions

### Issue: Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>

# Or use different port
NEXT_PUBLIC_PORT=3001 npm run dev
```

### Issue: Database Connection Failed

```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Restart services
docker-compose down
docker-compose up -d

# Verify connection
psql -h localhost -U collab -d collab_hub -c "SELECT 1"
```

### Issue: Turbo Cache Issues

```bash
# Clear Turbo cache
rm -rf node_modules/.cache/turbo

# Or full reset
rm -rf node_modules .turbo
npm install
```

### Issue: Module Not Found

```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install

# Or specific workspace
npm install --workspace=@collab-ai/document-service
```

### Issue: Type Errors After Branch Switch

```bash
# Regenerate types
npm run type-check

# Rebuild everything
npm run build
```

---

## Summary

This development guide provides:
- ✅ Quick setup for new developers (5 minutes)
- ✅ Detailed manual setup for complex environments
- ✅ Clear branching and commit standards
- ✅ Comprehensive testing strategies
- ✅ CI/CD pipeline configurations
- ✅ Debugging techniques and common fixes

Follow these practices to maintain code quality, consistency, and collaboration across the team.
