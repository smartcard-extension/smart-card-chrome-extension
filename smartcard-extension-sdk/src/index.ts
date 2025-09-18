export interface ProtocolHandlerInterface {
  // Method for sending messages to VDI/RDP server through the virtual channel
  sendMessageToServer(message: any): Promise<void>;
  
  // Method to register a callback for receiving messages from the server
  registerReceiveCallback(callback: (message: any) => void): void;
}

interface ListReadersResponse {
  success: boolean;
  readers?: string[];
  error?: string;
}

interface SendApduResponse {
  success: boolean;
  apdu?: string | null;
  error?: string;
}

export class SmartCardAPIClient {
  private extensionId: string;
  private protocolHandler?: ProtocolHandlerInterface;

 constructor(extensionId: string, protocolHandler?: ProtocolHandlerInterface) {
  this.extensionId = extensionId;
    if (!extensionId || typeof extensionId !== 'string') {
            throw new Error("Invalid extension ID: Extension ID must be a non-empty string");
    }
    if (protocolHandler) {
      try {
        this.setProtocolHandler(protocolHandler);
      } catch (error) {
        console.error("SmartCardAPIClient: Error setting protocol handler:", error);
      }
    }
  }

  setProtocolHandler(handler: ProtocolHandlerInterface): void {
    if (!handler) {
      throw new Error("Invalid protocol handler: Handler cannot be null");
    }
    
    if (!handler.sendMessageToServer || typeof handler.sendMessageToServer !== 'function' ||
        !handler.registerReceiveCallback || typeof handler.registerReceiveCallback !== 'function') {
      throw new Error("Invalid protocol handler: Handler must implement sendMessageToServer and registerReceiveCallback methods");
    }
    
    this.protocolHandler = handler;
    try {
      this.protocolHandler.registerReceiveCallback(this.handleServerMessage.bind(this));
      console.log("SmartCardAPIClient: Receive callback registered successfully");
    } catch (error) {
      console.error("SmartCardAPIClient: Failed to register receive callback:", error);
      throw new Error("Failed to register receive callback with protocol handler");
    }
  }

  private handleServerMessage(message: any): void {
    // Process messages from server
    
    if (!message || !message.type) {
      console.warn("SmartCardAPIClient: Received empty message from server");
      this.sendToServer({
        type: "error",
        requestId: message?.requestId || "unknown",
        error: "Invalid message format",
        originalMessage: message
      }).catch(err => {
        console.error("Failed to send error response for invalid message:", err);
      });
      return;
    }

    // Handle listReaders request from server
    if (message.type === "listReaders") {
      this.listReaders()
        .then(readers => {
          this.sendToServer({
            type: "readersResponse",
            requestId: message.requestId,
            readers: readers
          });
        })
        .catch(error => {
          this.sendToServer({
            type: "error",
            requestId: message.requestId,
            error: error.message
          });
        });
    }
    
    // Handle sendApdu request from server
    if (message.type === "sendApdu" && message.reader) {
      this.sendApdu(message.reader, message.apdu)
        .then(response => {
          // Send result back to server
          this.sendToServer({
            type: "apduResponse",
            requestId: message.requestId,
            response: response
          });
        })
        .catch(error => {
          this.sendToServer({
            type: "error",
            requestId: message.requestId,
            error: error.message
          });
        });
    }
  }

  // Method to send a message to the server via protocol handler
  async sendToServer(message: any): Promise<void> {
    try{
      if (!this.protocolHandler) {
        throw new Error("Protocol handler not set. Please set a protocol handler before sending messages.");
      }
      if (!message || typeof message !== 'object') {
        throw new Error("Invalid message format: Message must be a non-null object");
      }
      const timeoutPromise = new Promise<void>((_, reject) => {
        setTimeout(() => reject(new Error("Send operation timed out after 5s")), 5000);
      });
      
      await Promise.race([
        this.protocolHandler.sendMessageToServer(message),
        timeoutPromise
    ]);
    }catch (error: any) {
      console.error("Error sending message to server:", error);
      throw new Error("Failed to send message to server: " + error.message);
    }
  }

  async listReaders(): Promise<string[]> {
    const response: ListReadersResponse = await this.sendMessage({ type: "listReaders" });
    if (!response.success) throw new Error(response.error || "Failed to list readers");
    return response.readers || [];
  }

  async sendApdu(readerName: string, apdu: number[] | string): Promise<string> {
    const response: SendApduResponse = await this.sendMessage({
      type: "sendApdu",
      readerName,
      apdu: apdu
    });

    if (!response.success || !response.apdu) {
      throw new Error(response.error || "Failed to send APDU");
    }
    return response.apdu;
  }

  private sendMessage(message: any): Promise<any> {
    return new Promise((resolve, reject) => {
      
      if (typeof chrome === "undefined") {
          return reject(new Error(
              "Chrome API not available. Please ensure you are using Google Chrome browser."
          ));
      }
        if (!chrome.runtime) {
          return reject(new Error(
              "Chrome runtime API not available. This typically indicates that either:" +
              "The extension is not installed or is disabled or Please check extension external connetable settings in manifest.json."
          ));
      }

      try {
        console.log("Sending message to server:", message);
        chrome.runtime.sendMessage(this.extensionId, message, (response) => {
          const err = chrome.runtime.lastError;
          if (err) {
            if (err.message && err.message.includes(" Receiving end does not exist.")) {
              return reject(new Error("Invalid extension ID: Please check your extension ID." + this.extensionId));
            }
            return reject(new Error("Chrome runtime error: " + err.message));
          }
          if (!response) {
            return reject(new Error("No response received from extension."));
          }
          resolve(response);
        });
      } catch (error: any) {
        if (
          error &&
          error.message
        ) {
          return reject(new Error("Chrome runtime error: " + error.message));
        }
        return reject(error);
      }
    });
  }
}
