# Smart Card Extension: Partner Integration Guide

## Overview

This guide explains how partners can integrate the Smart Card Extension into their VDI/RDP solutions using the modular protocol handler architecture. The protocol handler provides a standardized way to route smart card commands and responses between web applications and remote sessions.

## Prerequisites

- Smart Card Connector app installed in the client browser
- Smart Card Extension installed in the client browser
- Smart Card Extension SDK integrated into your application

## Architecture

The solution uses a modular protocol handler approach that:

1. Separates smart card operations from transport protocol details
2. Allows partners to implement their own transport mechanisms
3. Enables bidirectional communication (client-to-server and server-to-client)

## Implementation Steps

### 1. Implement the Protocol Handler Interface

Create a custom class that implements the `ProtocolHandlerInterface`:

```typescript
import { ProtocolHandlerInterface } from 'smartcard-extension-sdk';

export class MyCustomProtocolHandler implements ProtocolHandlerInterface {
  private callback: ((message: any) => void) | null = null;

  // Send messages from client to server
  async sendMessageToServer(message: any): Promise<void> {
    // Implement your custom transport logic here:
    // - Convert message to appropriate format
    // - Send through your virtual channel
    // - Handle transport errors
  }

  // Register callback for messages from server to client
  registerReceiveCallback(callback: (message: any) => void): void {
    this.callback = callback;
  }

  // Call this method when messages arrive from your virtual channel
  handleMessageFromServer(rawMessage: any): void {
    if (this.callback) {
      this.callback(rawMessage);
    }
  }
}
```

### 2. Initialize the Smart Card API Client with Your Handler

```typescript
import { SmartCardAPIClient } from 'smartcard-extension-sdk';

// Create and initialize your custom protocol handler
const protocolHandler = new MyCustomProtocolHandler();

// Initialize the connection to your VDI/RDP server
await protocolHandler.initializeTransport();

// Create client with your custom protocol handler
const client = new SmartCardAPIClient('your-extension-id', protocolHandler);
```

### 3. Handle Virtual Channel Messages

When messages arrive through your virtual channel from the server, pass them to your protocol handler:

```typescript
// In your virtual channel message handler:
myVirtualChannel.onMessage = (data) => {
  // Parse data if needed
  const message = parseMessage(data);
  
  // Forward to protocol handler
  protocolHandler.handleMessageFromServer(message);
};
```

## Message Format

All messages must contain a `type` field and a `requestId` field for correlation:

```javascript
// Example: Server requests reader list
{
  "type": "listReaders",
  "requestId": "server-12345"
}

// Example: Client responds with readers
{
  "type": "readersResponse",
  "requestId": "server-12345",
  "readers": ["Reader 1", "Reader 2"]
}

// Example: Server sends APDU
{
  "type": "sendApdu",
  "requestId": "server-67890",
  "reader": "Reader 1",
  "apdu": [0x00, 0xA4, 0x04, 0x00, 0x06, 0xA0, 0x00, 0x00, 0x03, 0x08, 0x00]
}

// Example: Client responds with APDU result
{
  "type": "apduResponse",
  "requestId": "server-67890",
  "response": "90 00"
}
```

## Testing Your Implementation

1. Use the included `DummyProtocolHandler` as a reference
2. Test both client-initiated and server-initiated operations

## Example Implementation

Check the `example/` directory for a complete implementation.

