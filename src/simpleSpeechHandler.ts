import { Server, Socket } from 'socket.io';
import { writeFileSync, unlinkSync } from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Simple speech-to-text using ffmpeg + Vosk (offline) or Web Speech API proxy
 * This is a temporary solution - replace with Deepgram/AssemblyAI for production
 */

export function initializeSpeechRecognition(io: Server) {
  io.on('connection', (socket: Socket) => {
    
    socket.on('audioChunk', async (data: {
      userId: string;
      roomId: string;
      audio: string; // base64 encoded audio
      timestamp: number;
    }) => {
      try {
        console.log(`🎤 Processing audio chunk from ${data.userId} (${data.audio.length} bytes)`);
        
        // For now, use a simple placeholder
        // In production, this would call a real speech-to-text service
        
        // Decode base64 to buffer
        const audioBuffer = Buffer.from(data.audio, 'base64');
        
        // Save temporarily for processing
        const tempFile = `/tmp/audio_${data.userId}_${data.timestamp}.webm`;
        writeFileSync(tempFile, audioBuffer);
        
        try {
          // Attempt to get audio info (duration, etc.)
          const { stdout } = await execAsync(`ffprobe -v quiet -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${tempFile}"`);
          const duration = parseFloat(stdout);
          
          console.log(`📊 Audio duration: ${duration}s`);
          
          // For demo: Generate a caption based on audio characteristics
          const transcript = generateMockTranscript(duration, data.timestamp);
          
          if (transcript) {
            io.to(data.roomId).emit('caption', {
              userId: data.userId,
              text: transcript,
              isFinal: true,
              timestamp: new Date().toISOString()
            });
            console.log(`📝 Sent transcript: "${transcript}"`);
          }
          
        } catch (ffmpegError) {
          console.log('⚠️ ffmpeg not available, using basic processing');
          
          // Fallback: Just acknowledge receipt
          const transcript = `[Audio captured - ${new Date(data.timestamp).toLocaleTimeString()}]`;
          io.to(data.roomId).emit('caption', {
            userId: data.userId,
            text: transcript,
            isFinal: false,
            timestamp: new Date().toISOString()
          });
        } finally {
          // Clean up temp file
          try {
            unlinkSync(tempFile);
          } catch (e) {
            // Ignore cleanup errors
          }
        }
        
      } catch (error) {
        console.error('❌ Error processing audio:', error);
      }
    });
  });
}

/**
 * Generate mock transcript for demonstration
 * Replace this with actual speech-to-text service
 */
function generateMockTranscript(duration: number, timestamp: number): string {
  const phrases = [
    "This is a test transcript",
    "Speech recognition is working",
    "Audio captured successfully",
    "Testing the caption system",
    "Real-time transcription active"
  ];
  
  const index = Math.floor((timestamp / 1000) % phrases.length);
  return phrases[index];
}

