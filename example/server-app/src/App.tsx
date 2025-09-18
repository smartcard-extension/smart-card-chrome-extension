import { useState, useCallback, useEffect, useRef } from 'react';
import { ServerSimulator } from './ServerSimulator';
import './App.css';

// Define interface for signaling data
interface SignalingData {
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  clientIceCandidates?: RTCIceCandidate[];
  serverIceCandidates?: RTCIceCandidate[];
}

const SIGNALING_SERVER_URL = 'ws://localhost:8080';
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_DELAY = 2000;

function App() {
  const [signaling, setSignaling] = useState<SignalingData>({ serverIceCandidates: [] });
  const [connectionStatus, setConnectionStatus] = useState<string>('disconnected');
  const ws = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef<number>(0);
  const pendingMessages = useRef<any[]>([]);

  // Connect or reconnect to WebSocket server
  const connectWebSocket = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) return;
    
    try {
      ws.current = new WebSocket(SIGNALING_SERVER_URL);
      
      ws.current.onopen = () => {
        console.log('Connected to signaling server');
        setConnectionStatus('connected');
        reconnectAttempts.current = 0;
        
        // Send any pending messages
        while (pendingMessages.current.length > 0) {
          const message = pendingMessages.current.shift();
          if (ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify(message));
          }
        }
      };

      ws.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('Received message from signaling server:', data);
          
          if (data.offer) {
            setSignaling(prev => ({ ...prev, offer: data.offer }));
          }
          if (data.clientIceCandidates) {
            setSignaling(prev => ({ ...prev, clientIceCandidates: [
              ...(prev.clientIceCandidates || []), 
              ...data.clientIceCandidates
            ] }));
          }
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      };

      ws.current.onclose = () => {
        console.log('Disconnected from signaling server');
        setConnectionStatus('disconnected');
        
        // Attempt to reconnect
        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts.current += 1;
          console.log(`Attempting to reconnect (${reconnectAttempts.current}/${MAX_RECONNECT_ATTEMPTS})...`);
          setTimeout(connectWebSocket, RECONNECT_DELAY);
        }
      };

      ws.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setConnectionStatus('error');
      };
    } catch (error) {
      console.error('Error creating WebSocket:', error);
      setConnectionStatus('error');
    }
  }, []);

  // Initialize WebSocket connection
  useEffect(() => {
    connectWebSocket();
    
    return () => {
      if (ws.current) {
        ws.current.close();
        ws.current = null;
      }
    };
  }, [connectWebSocket]);

  const handleServerSignaling = useCallback((data: { answer?: RTCSessionDescriptionInit, serverIceCandidate?: RTCIceCandidate }) => {
    const message: Partial<SignalingData> & {type?: string} = {};
    
    if (data.answer) {
      setSignaling(prev => ({ ...prev, answer: data.answer }));
      message.answer = data.answer;
      message.type = 'answer';
    }
    
    if (data.serverIceCandidate) {
      setSignaling(prev => ({
        ...prev,
        serverIceCandidates: [...(prev.serverIceCandidates || []), data.serverIceCandidate!]
      }));
      message.serverIceCandidates = [data.serverIceCandidate];
      message.type = 'serverIceCandidate';
    }
    
    // Send message or queue it if connection is not ready
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
    } else {
      pendingMessages.current.push(message);
      // Try to connect if not already connected
      if (ws.current?.readyState !== WebSocket.CONNECTING) {
        connectWebSocket();
      }
    }
  }, [connectWebSocket]);

  return (
    <div className="app">
      <h1>Smart Card Server Simulator</h1>
      <div className="signaling-area">
        <div className="signaling-area-content">
          <span>Signaling Server:</span> 
          <span className={connectionStatus}>{connectionStatus}</span>
          {connectionStatus === 'disconnected' && (
            <button onClick={connectWebSocket}>Reconnect</button>
          )}
        </div>
      </div>

      <div className="demo-components">
        <div className="component-container">
          <ServerSimulator 
            onSignaling={handleServerSignaling}
            signaling={{
              offer: signaling.offer,
              clientIceCandidates: signaling.clientIceCandidates
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default App;