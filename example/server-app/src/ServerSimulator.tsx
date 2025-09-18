import { useState, useEffect, useRef } from 'react';

interface ServerSimulatorProps {
  onSignaling: (data: { answer?: RTCSessionDescriptionInit, serverIceCandidate?: RTCIceCandidate }) => void;
  signaling: {
    offer?: RTCSessionDescriptionInit;
    clientIceCandidates?: RTCIceCandidate[];
  };
}

export function ServerSimulator({ onSignaling, signaling }: ServerSimulatorProps) {
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const iceCandidateQueue = useRef<RTCIceCandidate[]>([]);
  const remoteDescriptionSet = useRef<boolean>(false);
  const [messages, setMessages] = useState<any[]>([]);
  const readerIdRef = useRef<string>("");
  const [connectionState, setConnectionState] = useState<string>("new");
  const [status, setStatus] = useState<string>("Initializing...");
  const [selectedApdu, setSelectedApdu] = useState<number>(0);
  const [availableReaders, setAvailableReaders] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const offerProcessed = useRef<boolean>(false);
  const initialized = useRef<boolean>(false);
  const pendingTimeoutsRef = useRef<{[requestId: string]: number}>({});


  // APDU selection options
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

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    
    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      
      // Store the peer connection in a ref
      peerConnectionRef.current = pc;
      
      // Set up ICE candidate handling
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          onSignaling({ serverIceCandidate: event.candidate });
        }
      };
      
      // Log connection state changes
      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);
        if (pc.connectionState === 'connected') {
          setStatus("WebRTC Connected!");
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setStatus(`Connection ${pc.connectionState}`);
        }
      };
      
      pc.oniceconnectionstatechange = () => {
        if (!pc.connectionState) {
          setConnectionState(pc.iceConnectionState);
        }
      };
      
      // Handle data channel from client
      pc.ondatachannel = (event) => {
        const channel = event.channel;
        dataChannelRef.current = channel;
        setDataChannel(channel);
        setStatus("Data channel received");
        
        channel.onopen = () => {
          setStatus("Data channel opened, ready to communicate");
        };
        
        channel.onmessage = (e) => {
          try {
            const message = JSON.parse(e.data);
            setMessages(prev => [...prev, { direction: "received", content: message }]);

            if (message.requestId && pendingTimeoutsRef.current[message.requestId]) {
              clearTimeout(pendingTimeoutsRef.current[message.requestId]);
              delete pendingTimeoutsRef.current[message.requestId];
              
            }
            
            // Handle error messages
            if (message.type === "error") {
              setError(`${message.error}`);
              setStatus(`${message.error}`);
              
              // Provide more specific error messages
              if (message.error.includes("No callback registered")) {
                setError("Protocol handler not properly registered on the client.");
              }
              return;
            }
            
            if (message.type === "readersResponse" && message.readers?.length) {
              setAvailableReaders(message.readers);
              setStatus("Reader list received");
              if (readerIdRef.current === "" && message.readers.length > 0) {
                readerIdRef.current = message.readers[0];
              }
            } else if (message.type === "apduResponse") {
              setStatus("APDU response received");
            }
          } catch (error) {
            setError("Failed to parse message from client", );
            throw new Error(`Failed to parse message from client: ${error instanceof Error ? error.message : String(error)}`);
          }
        };
        
        channel.onclose = () => {
          setStatus("Connection closed");
        };
      };
      
      setStatus("Waiting for client offer...");
    } catch (error) {
      setStatus(`Error: ${error instanceof Error ? error.message : String(error)}`);
    }
    
    return () => {
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }
      if (dataChannelRef.current) {
        dataChannelRef.current.close();
        dataChannelRef.current = null;
      }
      initialized.current = false;
    };
  }, [onSignaling]);

  // Handle offer from client
  useEffect(() => {
    const pc = peerConnectionRef.current;
    if (!pc || !signaling.offer || offerProcessed.current) return;
    
    const handleOffer = async () => {
      try {
        setStatus("Processing offer...");
        
        // Mark as processed to prevent reprocessing
        offerProcessed.current = true;
        
        // Set the remote description (client's offer)
        await pc.setRemoteDescription(new RTCSessionDescription(signaling.offer!));
        remoteDescriptionSet.current = true;
        console.log("ServerSimulator: Remote description set successfully");

        // Process queued candidates
        if (iceCandidateQueue.current.length > 0) {
            for (const candidate of iceCandidateQueue.current) {
                await pc.addIceCandidate(candidate);
            }
            iceCandidateQueue.current = [];
        }
        
        // Create an answer
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        
        // Send the answer back
        onSignaling({ answer });
        setStatus("Answer sent, establishing connection...");
      } catch (error) {
        setStatus(`Error: ${error instanceof Error ? error.message : String(error)}`);
        // Reset the processed flag on error to allow retry
        offerProcessed.current = false;
      }
    };
    
    handleOffer();
  }, [signaling.offer, onSignaling]);

  // Handle ICE candidates from client
  useEffect(() => {
    const pc = peerConnectionRef.current;
    if (!pc || !signaling.clientIceCandidates || signaling.clientIceCandidates.length === 0) return;
    
    const handleIceCandidates = async () => {
      for (const candidate of signaling.clientIceCandidates!) {
        try {
          if (remoteDescriptionSet.current) {
            await pc.addIceCandidate(candidate);
            console.log("ServerSimulator: Added client ICE candidate");
          } else {
            console.log("ServerSimulator: Queueing client ICE candidate");
            iceCandidateQueue.current.push(candidate);
          }
        } catch (error) {
          console.error("ServerSimulator: Error adding ICE candidate:", error);
        }
      }
    };
    
    handleIceCandidates();
  }, [signaling.clientIceCandidates]);

  // Helper function to set data channel (needed because of the ref)
  const setDataChannel = (channel: RTCDataChannel | null) => {
    dataChannelRef.current = channel;
  };

  // Simulate server requesting reader list
  const requestReaders = () => {
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== 'open') {
      console.warn("ServerSimulator: Cannot request readers - data channel not open");
      setError("Data channel not open");
      return;
    }
    
    // Clear previous error
    setError(null);

    try {
      const requestId = "server-" + Date.now();
      const message = {
        type: "listReaders",
        requestId: requestId
      };
      
      const timeoutId = window.setTimeout(() => {
        console.warn(`Request ${requestId} timed out after 10 seconds`);
        setError("Request timeout, No response received.");
        setStatus("Request timed out");

        // Delete the timeout reference
        delete pendingTimeoutsRef.current[requestId];
        
      }, 10000); 
      
        pendingTimeoutsRef.current[requestId] = timeoutId;
        
        channel.send(JSON.stringify(message));
        setMessages(prev => [...prev, { direction: "sent", content: message }]);
        setStatus("Reader list requested");
    } catch (error: any) {
      console.error("ServerSimulator: Error requesting readers:", error);
      setError(error.message);
      setStatus(`Error: ${error.message}`);
    }
  };

  // Simulate server sending APDU
  const sendApdu = () => {
    if (readerIdRef.current === "") {
      setError("No reader available. Request reader list first.");
      return;
    }
    
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== 'open') {
      console.warn("ServerSimulator: Cannot send APDU - data channel not open");
      setError("Data channel not open");
      return;
    }
  
    setError(null);
    
    try {
      const requestId = "server-apdu-" + Date.now();
      const selectedApduCommand = availableApdus[selectedApdu];
      
      const message = {
        type: "sendApdu",
        requestId: requestId,
        reader: readerIdRef.current,
        apdu: selectedApduCommand.apdu
      };
      
      // Set timeout to detect if response never comes back
      const timeoutId = window.setTimeout(() => {
        console.warn(`APDU request ${requestId} timed out after 15 seconds`);
        setError("No response received for APDU command. The card might be slow to respond or the extension might be experiencing issues.");
        setStatus("APDU request timed out");

        // Delete the timeout reference
        delete pendingTimeoutsRef.current[requestId];
        
      }, 10000);
      
      pendingTimeoutsRef.current[requestId] = timeoutId;
      
      channel.send(JSON.stringify(message));
      setMessages(prev => [...prev, { direction: "sent", content: message }]);
      setStatus(`Sending ${selectedApduCommand.name} command to card...`);
    } catch (error: any) {
      console.error("ServerSimulator: Error sending APDU:", error);
      setError(error.message);
      setStatus(`Error: ${error.message}`);
    }
  };

  // Clear errors when connection state changes to connected
  useEffect(() => {
    if (connectionState === 'connected') {
      setError(null);
    }
  }, [connectionState]);

  return (
    <div className="server-simulator">
      <h2>Server Simulator</h2>
      
      <div className="status">Status: {status}</div>
      
      <div className="connection-info">
        <div>Connection State: <span className={connectionState === 'connected' ? 'connected' : ''}>{connectionState}</span></div>
        <div>Data Channel: {dataChannelRef.current ? `Created (${dataChannelRef.current.readyState})` : 'Not Created'}</div>
      </div>
      
      {error && <div className="error">Error: {error}</div>}
      
      <div className="controls">
        <button 
          onClick={requestReaders} 
          disabled={!dataChannelRef.current || dataChannelRef.current.readyState !== 'open'}
        >
          Request Readers
        </button>
        
        {availableReaders.length > 0 && (
          <div className="reader-selection">
          <h3>Available Readers:</h3>
            <select
              value={readerIdRef.current}
              onChange={(e) => readerIdRef.current = e.target.value}
              disabled={!dataChannelRef.current || dataChannelRef.current.readyState !== 'open'}
            >
              <option value="" disabled>Select a reader</option>
              {availableReaders.map((reader) => (
                <option key={reader} value={reader}>{reader}</option>
              ))}
            </select>
          </div>
        )}
        
        <div className="apdu-controls">
          <select 
            value={selectedApdu} 
            onChange={(e) => setSelectedApdu(parseInt(e.target.value))}
            disabled={readerIdRef.current === "" || !dataChannelRef.current || dataChannelRef.current.readyState !== 'open'}
          >
            {availableApdus.map((apdu, index) => (
              <option key={index} value={index}>{apdu.name}</option>
            ))}
          </select>
          
          <button 
            onClick={sendApdu} 
            disabled={readerIdRef.current === "" || !dataChannelRef.current || dataChannelRef.current.readyState !== 'open'}
          >
            Send APDU to Card
          </button>
        </div>
      </div>
      
      <div className="message-log">
        <h3>Message Log:</h3>
        {messages.length === 0 ? (
          <div className="no-messages">No messages yet</div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`message ${msg.direction}`}>
              <strong style={{textTransform: 'capitalize'}}>{msg.direction}:</strong>
              <pre>{JSON.stringify(msg.content, null, 2)}</pre>
            </div>
          ))
        )}
      </div>
    </div>
  );
}