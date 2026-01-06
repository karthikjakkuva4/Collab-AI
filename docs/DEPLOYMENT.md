# DEPLOYMENT.md - Production Deployment Guide

## 🚀 Deployment Architecture

CollabAI Hub deployment uses **Kubernetes (K8s)** for production with **Docker** for containerization.

---

## 📦 Docker Build & Push

### **Build Docker Images**

```bash
# Build frontend image
docker build -f docker/Dockerfile.web -t collab-ai/web:latest .
docker tag collab-ai/web:latest collab-ai/web:v1.0.0

# Build backend image
docker build -f docker/Dockerfile.server -t collab-ai/server:latest .
docker tag collab-ai/server:latest collab-ai/server:v1.0.0

# Build AI service image (if separate)
docker build -f docker/Dockerfile.ai -t collab-ai/ai:latest .
```

### **Example Dockerfile (Frontend)**

```dockerfile
# File: docker/Dockerfile.web

# Stage 1: Build
FROM node:25-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
COPY apps/web apps/web
COPY packages packages
RUN npm ci

# Build Next.js
WORKDIR /app/apps/web
RUN npm run build

# Stage 2: Runtime
FROM node:25-alpine

WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy built app
COPY --from=builder /app/apps/web/.next apps/web/.next
COPY --from=builder /app/apps/web/public apps/web/public
COPY apps/web/package.json apps/web/

EXPOSE 3000

CMD ["node", "apps/web/.next/standalone/server.js"]
```

### **Push to Registry**

```bash
# Login to Docker registry (Docker Hub, ECR, etc.)
docker login

# Push images
docker push collab-ai/web:latest
docker push collab-ai/web:v1.0.0
docker push collab-ai/server:latest
docker push collab-ai/server:v1.0.0
```

---

## ☸️ Kubernetes Deployment

### **Namespace Setup**

```bash
# Create namespace
kubectl create namespace collab-ai

# Set default namespace
kubectl config set-context --current --namespace=collab-ai
```

### **ConfigMaps & Secrets**

```bash
# Create ConfigMap for environment variables
kubectl create configmap app-config \
  --from-literal=API_URL=https://api.collab-ai.com \
  --from-literal=FRONTEND_URL=https://app.collab-ai.com \
  --namespace=collab-ai

# Create Secrets for sensitive data
kubectl create secret generic app-secrets \
  --from-literal=JWT_SECRET=$(openssl rand -base64 32) \
  --from-literal=DATABASE_URL=postgresql://... \
  --from-literal=MONGODB_URL=mongodb://... \
  --namespace=collab-ai
```

### **StatefulSets for Databases**

```yaml
# File: k8s/postgres-statefulset.yaml

apiVersion: v1
kind: PersistentVolume
metadata:
  name: postgres-pv
spec:
  capacity:
    storage: 100Gi
  accessModes:
    - ReadWriteOnce
  hostPath:
    path: /data/postgres

---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
  namespace: collab-ai
spec:
  serviceName: postgres
  replicas: 1
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
    spec:
      containers:
      - name: postgres
        image: postgres:18-alpine
        ports:
        - containerPort: 5432
        env:
        - name: POSTGRES_DB
          value: collab_ai_prod
        - name: POSTGRES_USER
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: DB_USER
        - name: POSTGRES_PASSWORD
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: DB_PASS
        volumeMounts:
        - name: postgres-storage
          mountPath: /var/lib/postgresql/data
        livenessProbe:
          exec:
            command:
            - /bin/sh
            - -c
            - pg_isready -U $POSTGRES_USER
          initialDelaySeconds: 30
          periodSeconds: 10
      volumeClaimTemplates:
      - metadata:
          name: postgres-storage
        spec:
          accessModes: ["ReadWriteOnce"]
          resources:
            requests:
              storage: 100Gi
```

### **Deployments for Services**

```yaml
# File: k8s/api-deployment.yaml

apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
  namespace: collab-ai
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api-server
  template:
    metadata:
      labels:
        app: api-server
    spec:
      containers:
      - name: api-server
        image: collab-ai/server:v1.0.0
        imagePullPolicy: Always
        ports:
        - containerPort: 3001
          name: http
        - containerPort: 3001
          name: websocket
        env:
        - name: NODE_ENV
          value: production
        - name: API_URL
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: API_URL
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: JWT_SECRET
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: DATABASE_URL
        resources:
          requests:
            cpu: 500m
            memory: 512Mi
          limits:
            cpu: 1000m
            memory: 1Gi
        livenessProbe:
          httpGet:
            path: /health
            port: 3001
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3001
          initialDelaySeconds: 10
          periodSeconds: 5

---
apiVersion: v1
kind: Service
metadata:
  name: api-server
  namespace: collab-ai
spec:
  selector:
    app: api-server
  ports:
  - port: 3001
    targetPort: 3001
    name: http
  type: ClusterIP
```

### **Ingress Configuration**

```yaml
# File: k8s/ingress.yaml

apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: collab-ai-ingress
  namespace: collab-ai
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  ingressClassName: nginx
  tls:
  - hosts:
    - app.collab-ai.com
    - api.collab-ai.com
    secretName: collab-ai-tls
  rules:
  - host: app.collab-ai.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-frontend
            port:
              number: 3000
  - host: api.collab-ai.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api-server
            port:
              number: 3001
```

---

## 🔄 CI/CD with GitHub Actions

### **Workflow File**

```yaml
# File: .github/workflows/deploy.yml

name: Deploy to Production

on:
  push:
    branches: [main]
  workflow_dispatch:

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write

    steps:
    - uses: actions/checkout@v4

    - name: Set up Docker Buildx
      uses: docker/setup-buildx-action@v2

    - name: Log in to Container Registry
      uses: docker/login-action@v2
      with:
        registry: ${{ env.REGISTRY }}
        username: ${{ github.actor }}
        password: ${{ secrets.GITHUB_TOKEN }}

    - name: Extract metadata
      id: meta
      uses: docker/metadata-action@v4
      with:
        images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
        tags: |
          type=ref,event=branch
          type=semver,pattern={{version}}

    - name: Build and push backend
      uses: docker/build-push-action@v4
      with:
        context: .
        file: ./docker/Dockerfile.server
        push: true
        tags: ${{ steps.meta.outputs.tags }}-server
        cache-from: type=registry,ref=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:buildcache

    - name: Build and push frontend
      uses: docker/build-push-action@v4
      with:
        context: .
        file: ./docker/Dockerfile.web
        push: true
        tags: ${{ steps.meta.outputs.tags }}-web
        cache-from: type=registry,ref=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}:buildcache

  deploy:
    needs: build-and-push
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4

    - name: Set up kubectl
      uses: azure/setup-kubectl@v3
      with:
        version: v1.28.0

    - name: Deploy to Kubernetes
      run: |
        mkdir -p $HOME/.kube
        echo "${{ secrets.KUBE_CONFIG }}" | base64 -d > $HOME/.kube/config
        chmod 600 $HOME/.kube/config
        
        kubectl set image deployment/api-server \
          api-server=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-server:main \
          -n collab-ai
        
        kubectl set image deployment/web-frontend \
          web-frontend=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-web:main \
          -n collab-ai
        
        kubectl rollout status deployment/api-server -n collab-ai
        kubectl rollout status deployment/web-frontend -n collab-ai
```

---

## 📊 Monitoring & Logging

### **Prometheus Metrics**

```yaml
# File: k8s/prometheus-config.yaml

apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-config
  namespace: collab-ai
data:
  prometheus.yml: |
    global:
      scrape_interval: 15s
    scrape_configs:
    - job_name: 'collab-ai'
      static_configs:
      - targets: ['api-server:3001', 'web-frontend:3000']
```

### **Grafana Dashboards**

- API latency (p50, p95, p99)
- Throughput (requests/sec)
- Error rate
- Database query time
- Memory/CPU usage

### **Logging with ELK Stack**

```yaml
# Elasticsearch for centralized logging
apiVersion: apps/v1
kind: Deployment
metadata:
  name: elasticsearch
  namespace: collab-ai
spec:
  # ... deployment config
```

---

## 🔐 Security Checklist

- [ ] HTTPS/TLS enabled
- [ ] Secrets encrypted at rest
- [ ] Network policies applied
- [ ] RBAC configured
- [ ] Container security scanning enabled
- [ ] Pod security policies enforced
- [ ] Regular vulnerability scans
- [ ] DDoS protection (CloudFlare, AWS Shield)

---

## 📈 Auto-Scaling

```yaml
# File: k8s/hpa.yaml

apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-server-hpa
  namespace: collab-ai
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-server
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

---

## 🚀 Deployment Checklist

Before deploying to production:

- [ ] All tests passing (80%+ coverage)
- [ ] Security audit complete
- [ ] Load testing passed (1000+ concurrent users)
- [ ] Database migrations tested
- [ ] Rollback plan documented
- [ ] Monitoring dashboards configured
- [ ] Alerts configured
- [ ] Team trained on deployment process
- [ ] Maintenance window scheduled (if needed)
- [ ] Backup verified

---

## 📋 Rollback Process

```bash
# View deployment history
kubectl rollout history deployment/api-server -n collab-ai

# Rollback to previous version
kubectl rollout undo deployment/api-server -n collab-ai

# Rollback to specific revision
kubectl rollout undo deployment/api-server -n collab-ai --to-revision=2
```

---

**Last Updated**: January 6, 2026  
**Version**: 1.0