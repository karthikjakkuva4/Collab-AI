import { useEffect, useState } from 'react';
import io, { Socket } from 'socket.io-client';

export const useSocket = () => {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const socket = io('http://localhost:3001', {
      autoConnect: true,
      transports: ['websocket']
    });

    socket.on('connect', () => {
      console.log('✅ Connected to CollabAI WebSocket');
    });

    setSocket(socket);

    return () => {
      socket.disconnect();
    };
  }, []);

  return socket;
};
