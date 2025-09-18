import { WebSocketServer, WebSocket } from 'ws';

const PORT = 8080;
const server = new WebSocketServer({ port: PORT });

console.log(`WebSocket signaling server running on port ${PORT}`);

// Keep track of connected clients
const clients = new Set();

server.on('connection', (socket) => {
  console.log('New client connected');
  clients.add(socket);

  socket.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('Received message:', data.type || 'unknown type');
      
      // Broadcast to all other clients
      clients.forEach((client) => {
        if (client !== socket && client.readyState === WebSocket.OPEN) {
          client.send(message.toString());
        }
      });
    } catch (err) {
      console.error('Error processing message:', err);
    }
  });

  socket.on('close', () => {
    console.log('Client disconnected');
    clients.delete(socket);
  });
  
  socket.on('error', (error) => {
    console.error('WebSocket error:', error);
    clients.delete(socket);
  });
});

// Keep server alive
process.on('SIGINT', () => {
  console.log('Shutting down signaling server...');
  server.close();
  process.exit(0);
});
