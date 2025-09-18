# SmartCard Extension SDK

A JavaScript/TypeScript client for accessing smart card data via a Chrome Extension.

## Features

- List available smart card readers
- Send APDUs to smart cards
- Support for remote smart card access through protocol handlers


## Installation

```sh
npm install smartcard-extension-sdk
```

Or, for local development:

```sh
npm install /path/to/smartcard-extension-sdk
```
## Prerequisites

Before using this SDK, you must have the following installed and running:

- **Smart Card Connector App**  
  (Install from the [Chrome Web Store](https://chrome.google.com/webstore/detail/smart-card-connector/khpfeaanjngmcnplbdlpegiifgpfgdco))

- **Smart Card Extension**  
  (Install Smart Card Chrome Extension that communicates with the Smart Card Connector)

## Usage

> **Note:** This SDK requires the Chrome Extension APIs (`chrome.runtime`).  
> It works in Chrome Extension contexts.

## Protocol Handler Interface

Implement this interface to create your own protocol handler:

```typescript
interface ProtocolHandlerInterface {
  // Send a message to the server
  sendMessageToServer(message: any): Promise<void>;
  
  // Register a callback for messages from the server
  registerReceiveCallback(callback: (message: any) => void): void;
}
```

## Demo Application

A complete demo application is included in the `example/` directory that demonstrates:
  - A "Web client PWA" application with direct access to the extension. `example/client-app`
  - A "Remote Client" application that accesses smart cards through the WebRTC connection. `example/server-app`
  - Communication happens over peer-to-peer WebRTC transport
  - WebSocket signaling server for automatic connection setup


## Development

Build the SDK:

```sh
npm run build
```

## License