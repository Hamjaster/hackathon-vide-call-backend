import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';

// Load environment variables from .env file
dotenv.config();

const app = express();

// Access environment variables using process.env.VARIABLE_NAME
// Always provide a fallback value using || operator
const PORT = process.env.PORT || 3000;
const SOCKET_PORT = process.env.SOCKET_PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'testing';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req: Request, res: Response) => {
  res.json({ 
    message: 'Welcome to Express.js with TypeScript!',
    status: 'Server is running successfully',
    environment: NODE_ENV
  });
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'OK',
    timestamp: new Date().toISOString()
  });
});

// Create HTTP server for Socket.io
const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Handle room joining
  socket.on('joinRoom', (data: { roomId: string; userId: string }) => {
    socket.join(data.roomId);
    console.log(`User ${data.userId} (${socket.id}) joined room ${data.roomId}`);
    
    // Notify others in the room
    socket.to(data.roomId).emit('userJoined', {
      userId: data.userId,
      socketId: socket.id
    });
  });

  // Handle speech chunks from clients (text-based from Web Speech API)
  socket.on('speechChunk', (data: { 
    userId: string; 
    roomId: string; 
    text: string; 
    isFinal: boolean;
  }) => {
    // Broadcast to ALL clients in the same room (including sender for consistency)
    io.to(data.roomId).emit('caption', {
      userId: data.userId,
      text: data.text,
      isFinal: data.isFinal,
      timestamp: new Date().toISOString()
    });
    console.log(`Caption from ${data.userId} in room ${data.roomId}: ${data.text}`);
  });

  // Handle audio chunks from clients (binary audio from MediaRecorder)
  socket.on('audioChunk', async (data: {
    userId: string;
    roomId: string;
    audio: string; // base64 encoded audio
    timestamp: number;
  }) => {
    try {
      console.log(`🎤 Received audio chunk from ${data.userId} in room ${data.roomId}`);
      console.log(`📦 Audio chunk size: ${data.audio.length} bytes (base64)`);
      
      // For now, broadcast the audio to other clients for client-side recognition
      // This is a temporary solution - replace with server-side STT for production
      socket.to(data.roomId).emit('audioChunkForRecognition', {
        userId: data.userId,
        audio: data.audio,
        timestamp: data.timestamp
      });
      
      console.log(`📤 Broadcasting audio to other clients for recognition`);
      
      // Note: To implement real speech-to-text, install one of these:
      // npm install @deepgram/sdk       (Recommended - fastest, $200 free)
      // npm install assemblyai           (Easiest - 5 hours/month free)
      // npm install @google-cloud/speech (Best accuracy - 60 min/month free)
      
    } catch (error) {
      console.error('❌ Error processing audio chunk:', error);
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Start Express server
app.listen(PORT, () => {
  console.log(`🚀 Express server is running on http://localhost:${PORT}`);
  console.log(`📝 Environment: ${NODE_ENV}`);
});

// Start Socket.io server
httpServer.listen(SOCKET_PORT, () => {
  console.log(`🔌 Socket.io server is running on http://localhost:${SOCKET_PORT}`);
});

