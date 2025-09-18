import type { ProtocolHandlerInterface } from '../lib/index.js';

export class DummyProtocolHandler implements ProtocolHandlerInterface {
  private callback: ((message: any) => void) | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private iceCandidates: RTCIceCandidate[] = [];
  private remoteDescriptionSet: boolean = false;
  private onIceCandidateCallback: ((candidate: RTCIceCandidate) => void) | null = null;

  constructor(onIceCandidate?: (candidate: RTCIceCandidate) => void) {
    if (onIceCandidate) {
      this.onIceCandidateCallback = onIceCandidate;
    }
  }

  // Creates a new WebRTC connection and returns an offer
  async initializeWebRTC(): Promise<RTCSessionDescriptionInit> {
    // Clean up any existing connection first
    this.cleanup();
    
    // Create a new RTCPeerConnection
    this.peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate && this.onIceCandidateCallback) {
        this.onIceCandidateCallback(event.candidate);
      }
    };

    // Log only important connection state changes
    this.peerConnection.onconnectionstatechange = () => {
      if (this.peerConnection?.connectionState === 'connected' || 
          this.peerConnection?.connectionState === 'failed') {
        console.log("Connection state:", this.peerConnection?.connectionState);
      }
    };

    this.peerConnection.oniceconnectionstatechange = () => {
      if (this.peerConnection?.iceConnectionState === 'connected' || 
          this.peerConnection?.iceConnectionState === 'failed') {
        console.log("ICE connection state:", this.peerConnection?.iceConnectionState);
      }
    };

    // Create a data channel
    this.dataChannel = this.peerConnection.createDataChannel('smartcard-channel');
    
    // Set up data channel event handlers
    this.setupDataChannel(this.dataChannel);

    // Create an offer
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
    
    return offer;
  }

  // Accepts an answer from the server
  async acceptAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection) {
      throw new Error("No peer connection available");
    }
    
    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    this.remoteDescriptionSet = true;

    // Process any queued candidates
    if (this.iceCandidates.length > 0) {
      for (const candidate of this.iceCandidates) {
        try {
          await this.peerConnection.addIceCandidate(candidate);
        } catch (e) {
          console.error("Error adding queued ICE candidate:", e);
        }
      }
      this.iceCandidates = []; // Clear the queue
    }
  }

  // Sets up event handlers for the data channel
  private setupDataChannel(channel: RTCDataChannel): void {
    channel.onopen = () => {
      console.log("Data channel opened");
    };

    channel.onclose = () => {
      console.log("Data channel closed");
    };

    channel.onerror = (error) => {
      console.error("Data channel error:", error);
    };

    channel.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (this.callback) {
          this.callback(message);
        } else {
          throw new Error("No callback registered to handle received messages");
        }
      } catch (error: any) {
        console.error("Error handling received message:", error.message || error);
    
        if (channel.readyState === 'open') {
          const errorResponse = {
            type: "error",
            requestId: JSON.parse(event.data)?.requestId || "unknown",
            error: `Failed to process message: ${error.message || error}`
          };
          channel.send(JSON.stringify(errorResponse));
        }
      }
    };
  }

  // Adds an ICE candidate from the server
  async addIceCandidate(candidate: RTCIceCandidate): Promise<void> {
    if (!this.peerConnection) return;

    try {
      if (this.remoteDescriptionSet) {
        await this.peerConnection.addIceCandidate(candidate);
      } else {
        this.iceCandidates.push(candidate);
      }
    } catch (error) {
      console.error("Error adding ICE candidate:", error);
    }
  }

  // Implementation of ProtocolHandlerInterface
  async sendMessageToServer(message: any): Promise<void> {
    if (!message) {
      throw new Error("Cannot send empty message");
    }
    
    if (!this.dataChannel) {
      throw new Error("Data channel not available");
    }
    
    if (this.dataChannel.readyState !== 'open') {
      throw new Error(`Data channel not open (state: ${this.dataChannel.readyState})`);
    }
    
    try {
      this.dataChannel.send(JSON.stringify(message));
    } catch (error: any) {
      throw new Error(`Failed to send message: ${error.message || error}`);
    }
  }

  // Register callback for receiving messages
  registerReceiveCallback(callback: (message: any) => void): void {
    console.log("Registering receive callback");
    if (!callback || typeof callback !== 'function') {
      console.error("Invalid callback provided. Expected a function.");
      return;
    }
    this.callback = callback;
  }

  // Clean up resources
  cleanup(): void {
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }
    
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    
    this.iceCandidates = [];
    this.remoteDescriptionSet = false;
  }
}