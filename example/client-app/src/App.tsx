import { useState, useCallback, useEffect, useRef } from 'react';
import { ClientComponent } from './ClientComponent';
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
  
  // Replace with your actual extension ID
  const EXTENSION_ID = 'npbhbillfifpgodpkblpgdkbgpmdaeng';
  
  const [signaling, setSignaling] = useState<SignalingData>({ clientIceCandidates: [], serverIceCandidates: [] });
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
          
          if (data.answer) {
            setSignaling(prev => ({ ...prev, answer: data.answer }));
          }
          if (data.serverIceCandidates) {
            setSignaling(prev => ({ ...prev, serverIceCandidates: [
              ...(prev.serverIceCandidates || []), 
              ...data.serverIceCandidates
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

  const handleClientSignaling = useCallback((data: { offer?: RTCSessionDescriptionInit, clientIceCandidate?: RTCIceCandidate }) => {
    const message: Partial<SignalingData> & {type?: string} = {};
    
    if (data.offer) {
      setSignaling(prev => ({ ...prev, offer: data.offer }));
      message.offer = data.offer;
      message.type = 'offer';
    }
    
    if (data.clientIceCandidate) {
      setSignaling(prev => ({ 
        ...prev, 
        clientIceCandidates: [...(prev.clientIceCandidates || []), data.clientIceCandidate!]
      }));
      message.clientIceCandidates = [data.clientIceCandidate];
      message.type = 'clientIceCandidate';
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
      <h1>Smart Card Extension Demo</h1>
      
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
          <ClientComponent 
            extensionId={EXTENSION_ID}
            onSignaling={handleClientSignaling}
            signaling={{
              answer: signaling.answer,
              serverIceCandidates: signaling.serverIceCandidates
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default App;