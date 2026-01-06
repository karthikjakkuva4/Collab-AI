import http from 'http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';

const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json());

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*' }
});

io.on('connection', (socket) => {
  // reusable minimal real-time contract
  socket.on('ping', () => {
    socket.emit('pong');
  });
});

const PORT = process.env.PORT ?? 3001;

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API & WebSocket server running on http://localhost:${PORT}`);
});
