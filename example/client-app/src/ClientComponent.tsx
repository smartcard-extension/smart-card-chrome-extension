import { useState, useEffect, useRef } from 'react';
import { SmartCardAPIClient } from './lib/index';
import { DummyProtocolHandler } from './protocol-handler/dummy-protocol-handler';

interface ClientComponentProps {
  extensionId: string;
  onSignaling: (data: { offer?: RTCSessionDescriptionInit, clientIceCandidate?: RTCIceCandidate }) => void;
  signaling: {
    answer?: RTCSessionDescriptionInit;
    serverIceCandidates?: RTCIceCandidate[];
  };
}

export function ClientComponent({ extensionId, onSignaling, signaling }: ClientComponentProps) {
  const protocolHandlerRef = useRef<DummyProtocolHandler | null>(null);
  const clientRef = useRef<SmartCardAPIClient | null>(null);
  const initializedRef = useRef<boolean>(false);
  
  const [readers, setReaders] = useState<string[]>([]);
  const [selectedReader, setSelectedReader] = useState<string>("");
  const [apduResponse, setApduResponse] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<string>("new");
  const [status, setStatus] = useState<string>("Initializing...");
  const [error, setError] = useState<string | null>(null);
  const [selectedApdu, setSelectedApdu] = useState<number>(0);
  const [customApdu, setCustomApdu] = useState<string>("");
  const [useCustomApdu, setUseCustomApdu] = useState<boolean>(false);

  const availableApdus = [
    {
      name: "Select PIV Applet",
      apdu: [0x00, 0xA4, 0x04, 0x00, 0x09, 0xA0, 0x00, 0x00, 0x03, 0x08, 0x00, 0x00, 0x10, 0x00],
    },
    {
      name: "PIV Authentication (9A)",
      apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05],
    },
    {
      name: "Digital Signature (9C)",
      apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x0A],
    },
    {
      name: "Key Management (9D)",
      apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x0B],
    },
    {
      name: "Card Authentication (9E)",
      apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x01],
    },
  ];

  // Initialize the client and protocol handler
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    
    const initialize = async () => {
      try {
        // Initialize the protocol handler
        const handler = new DummyProtocolHandler((candidate) => {
          onSignaling({ clientIceCandidate: candidate });
        });
        protocolHandlerRef.current = handler;
        
        // Initialize the WebRTC connection
        const offer = await handler.initializeWebRTC();
        
        // Initialize the client with the protocol handler
        const apiClient = new SmartCardAPIClient(extensionId, handler);
        clientRef.current = apiClient;
        
        // Send the offer to the parent component
        onSignaling({ offer });
        
        setStatus("Offer sent, waiting for answer...");
        
      } catch (err: any) {
        console.error("ClientComponent: Error initializing:", err);
        setError(err.message);
        setStatus(`Error: ${err.message}`);
      }
    };
    
    initialize();
    
    // Cleanup
    return () => {
      if (protocolHandlerRef.current) {
        protocolHandlerRef.current.cleanup();
        protocolHandlerRef.current = null;
      }
      initializedRef.current = false;
    };
  }, [extensionId, onSignaling]);

  // Handle server answer when available
  useEffect(() => {
    const handler = protocolHandlerRef.current;
    if (!handler || !signaling.answer) return;

    const handleAnswer = async () => {
      try {
        await handler.acceptAnswer(signaling.answer!);
      } catch (err: any) {
        setError(err.message);
      }
    };

    handleAnswer();
  }, [signaling.answer]);

  // Handle ICE candidates from the server
  useEffect(() => {
    const handler = protocolHandlerRef.current;
    if (!handler || !signaling.serverIceCandidates || signaling.serverIceCandidates.length === 0) return;

    const handleIceCandidates = async () => {
      for (const candidate of signaling.serverIceCandidates!) {
        try {
          await handler.addIceCandidate(candidate);
        } catch (err: any) {
          throw new Error(`Failed to add ICE candidate: ${err.message}`);
        }
      }
    };

    handleIceCandidates();
  }, [signaling.serverIceCandidates]);

  // Monitor connection state
  useEffect(() => {
    const handler = protocolHandlerRef.current;
    if (!handler) return;
    
    const intervalId = setInterval(() => {
      // @ts-expect-error - accessing a private field
      const pc = handler.peerConnection;
      if (pc) {
        const newState = pc.connectionState || pc.iceConnectionState || 'unknown';
        if (newState !== connectionState) {
          setConnectionState(newState);
        }
        
        if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected') {
          setStatus("WebRTC connection established");
          clearInterval(intervalId);
        }
      }
    }, 1000);
    
    return () => clearInterval(intervalId);
  }, [connectionState]);

  // Clear errors when connection state changes to connected
  useEffect(() => {
    if (connectionState === 'connected') {
      setError(null);
    }
  }, [connectionState]);

  // Function to list readers
  const listReaders = async () => {
    const client = clientRef.current;
    if (!client) return;
    
    // Clear previous error
    setError(null);
    
    try {
      setStatus("Fetching readers...");
      const readerList = await client.listReaders();
      setReaders(readerList);
      setApduResponse(null);
      setStatus("Readers retrieved");
      if (readerList.length > 0) {
        setSelectedReader(readerList[0]);
      }
    } catch (err: any) {
      setError(err.message);
      setStatus(`Error: ${err.message}`);
    }
  };

  // Function to parse custom APDU from hex string
  const parseCustomApdu = (input: string): number[] => {
    // Remove spaces, handle 0x prefix if present
    const cleaned = input.replace(/\s+/g, '').replace(/^0x/i, '');
    
    // Check if the input is a valid hex string
    if (!/^[0-9A-Fa-f]+$/.test(cleaned) || cleaned.length % 2 !== 0) {
      throw new Error("Invalid hex string format. Must be even length and contain only hex characters.");
    }
    
    // Convert hex string to byte array
    const result = [];
    for (let i = 0; i < cleaned.length; i += 2) {
      result.push(parseInt(cleaned.substring(i, i + 2), 16));
    }
    return result;
  };

  // Function to send APDU
  const sendApdu = async () => {
    const client = clientRef.current;
    if (!client || !selectedReader) return;
    
    // Clear previous error
    setError(null);
    
    try {
      setStatus("Sending APDU...");
      
      let apdu;
      if (useCustomApdu) {
        try {
          apdu = parseCustomApdu(customApdu);
        } catch (err: any) {
          setError(err.message);
          setStatus("Invalid custom APDU format");
          return;
        }
      } else {
        apdu = availableApdus[selectedApdu].apdu;
      }
      
      const response = await client.sendApdu(selectedReader, apdu);
      setApduResponse(response);
      setStatus("APDU response received");
    } catch (err: any) {
      setError(err.message);
      setApduResponse(null);
      setStatus("Failed to send APDU");
    }
  };

  return (
    <div className="client-component">
      <h2>Smart Card Client</h2>
      <div className="status">Status: {status}</div>
      <div className="connection-info">
        <div>Connection State: <span className={connectionState === 'connected' ? 'connected' : ''}>{connectionState}</span></div>
      </div>
      {error && <div className="error">Error: {error}</div>}
      
      <div className="controls">
        <div className="reader-controls">
          <div className="button-container">
            <button
              onClick={listReaders} 
              disabled={connectionState !== 'connected'}
            >
              List Readers
            </button>
          </div>
          
          {readers.length > 0 && (
            <div className="readers-list">
              <h3>Available Readers:</h3>
              
              <select 
                value={selectedReader} 
                onChange={(e) => setSelectedReader(e.target.value)}
                style={{marginTop: "12px"}}
              >
                {readers.map(reader => (
                  <option key={reader} value={reader}>{reader}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        
        {readers.length > 0 && (
          <div className="apdu-controls">
            <div>
              <label>
                <input 
                  type="checkbox" 
                  checked={useCustomApdu} 
                  onChange={() => setUseCustomApdu(!useCustomApdu)}
                  disabled={readers.length === 0 || connectionState !== 'connected'}
                />
                Use Custom APDU
              </label>
            </div>
            
            {!useCustomApdu ? (
              <select 
                value={selectedApdu} 
                onChange={(e) => setSelectedApdu(parseInt(e.target.value))}
                disabled={readers.length === 0 || connectionState !== 'connected'}
              >
                {availableApdus.map((apdu, index) => (
                  <option key={index} value={index}>{apdu.name}</option>
                ))}
              </select>
            ) : (
              <div className="custom-apdu-input">
                <input 
                  type="text" 
                  value={customApdu} 
                  onChange={(e) => setCustomApdu(e.target.value)}
                  placeholder="Enter APDU as hex string (e.g., 00 A4 04 00 07 A0...)"
                  disabled={!useCustomApdu || readers.length === 0 || connectionState !== 'connected'}
                />
                <div className="hint">
                  Format: space-separated hex bytes or continuous hex string
                </div>
              </div>
            )}
            
            <div className="button-container">
              <button 
                onClick={sendApdu} 
                disabled={!selectedReader || connectionState !== 'connected' || (useCustomApdu && !customApdu)}
              >
                Send APDU
              </button>
            </div>
          </div>
        )}
      </div>
      
      {apduResponse && (
        <div className="response">
          <h3>APDU Response:</h3>
          <pre style={{
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
            maxWidth: '100%',
            overflow: 'auto',
            padding: '10px',
            border: '1px solid #ddd',
            borderRadius: '4px'
          }}>{apduResponse}</pre>
        </div>
      )}
    </div>
  );
}