import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
const app = express();
// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json());
// Health check endpoint
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});
// Root endpoint
app.get('/', (_req, res) => {
    res.json({
        message: 'CollabAI Hub API Server',
        version: '0.1.0',
        endpoints: {
            health: '/health',
            docs: '/docs',
        },
    });
});
// Create HTTP server
const server = http.createServer(app);
// Socket.io setup
const io = new SocketIOServer(server, {
    cors: {
        origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
        methods: ['GET', 'POST'],
    },
});
// Socket.io connection handler
io.on('connection', (socket) => {
    // eslint-disable-next-line no-console
    console.log(`Client connected: ${socket.id}`);
    // Ping-pong for connection keep-alive
    socket.on('ping', () => {
        socket.emit('pong');
    });
    // Disconnect handler
    socket.on('disconnect', () => {
        // eslint-disable-next-line no-console
        console.log(`Client disconnected: ${socket.id}`);
    });
    // Error handler
    socket.on('error', (error) => {
        // eslint-disable-next-line no-console
        console.error(`Socket error from ${socket.id}:`, error);
    });
});
// Start server
const PORT = process.env.PORT ?? 3001;
server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`✅ API & WebSocket server running on http://localhost:${PORT}`);
    // eslint-disable-next-line no-console
    console.log(`✅ Frontend expected at ${process.env.FRONTEND_URL ?? 'http://localhost:3000'}`);
});
// Graceful shutdown
process.on('SIGTERM', () => {
    // eslint-disable-next-line no-console
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        // eslint-disable-next-line no-console
        console.log('Server closed');
        process.exit(0);
    });
});
//# sourceMappingURL=index.js.map