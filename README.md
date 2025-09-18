# Smart Card Extension

A simple chrome extension for reading certificates from smart cards using the Smart Card Connector app.

## What is this?

This extension allows you to interact with smart cards, fetch smartcard details using APDU commands, and integrate with the [Smart Card Connector app](https://chrome.google.com/webstore/detail/smart-card-connector/khpfeaanjngmcnplbdlpegiifgpfgdco).

## Prerequisites

- [Smart Card Connector app](https://chrome.google.com/webstore/detail/smart-card-connector/khpfeaanjngmcnplbdlpegiifgpfgdco) (must be installed and running)
- A PCSC, PIV support smart card reader and card.

## Development Setup Requirements

- Node.js 18.18.0 or higher (20.x LTS recommended)
- npm 9.0.0 or higher 

### 1. Clone the repository

```sh
git clone <repo-url>
```
Navigate to the project directory

### 2. Install dependencies

```sh
npm install
```

### 3. Build the extension

```sh
npm run build
```

### 4. Load as an extension

1. Open your browser (Chrome or Chromium-based).
2. Go to `chrome://extensions/`.
3. Enable "Developer mode".
4. Click "Load unpacked" and select the `dist` folder located in your project directory.

### 5. Usage

- Ensure the Smart Card Connector app is running
- Insert your smart card into a reader
- Click the extension icon to:
  - View available readers
  - Send APDUs to your smart card
  - Test different certificate slots (PIV Authentication, Digital Signature, etc.)

## SDK Integration

The extension includes an SDK that enables web applications to access smart card functionality:

### Usage with the SDK

1. **Install the SDK** :
   ```sh
   npm install smartcard-extension-sdk
   ```

2. ### Basic Usage

  ```typescript
  import { SmartCardAPIClient } from 'smartcard-extension-sdk';
  import { MyProtocolHandler } from './my-protocol-handler';

  // Create your protocol handler that implements ProtocolHandlerInterface
  const protocolHandler = new MyProtocolHandler();

  // Initialize your protocol handler
  await protocolHandler.initialize();

  // Create client with protocol handler
  const client = new SmartCardAPIClient('your-extension-id', protocolHandler);
  ```

> **Note:** You must replace 'your-extension-id' with your actual extension ID. You can find your extension ID in the Chrome Extensions page (chrome://extensions) when Developer Mode is enabled.

## Demo Application

A complete demo application is included in the `example/` directory that demonstrates:
  - A "Web client PWA" application with direct access to the extension. `example/client-app`
  - A "Remote Client" application that accesses smart cards through the WebRTC connection. `example/server-app`
  - Communication happens over peer-to-peer WebRTC transport
  - WebSocket signaling server for automatic connection setup


## Protocol Handler Interface

Partners can implement the `ProtocolHandlerInterface` to enable smart card operations over their proprietary protocols:

```typescript
interface ProtocolHandlerInterface {
  sendMessageToServer(message: any): Promise<void>;
  registerReceiveCallback(callback: (message: any) => void): void;
}
```

See `examples/client-app/protocol-handler/dummy-protocol-handler.ts` for a reference implementation using WebRTC.

## Notes

- The Smart Card Connector app must be installed and running.
- Reload the extension after each build during development.
- Error code handling is implemented for common smart card status words.

## References

- For PCSC API error codes and details, see the official documentation: [PCSC Error Codes](https://pcsclite.apdu.fr/api/group__ErrorCodes.html)
