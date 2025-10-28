<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./assets/Logo.png">
    <img src="./assets/Logo.png" alt="Smart Card Chrome Extension Logo" width="320"/>
  </picture>
</p>


# Smart Card Chrome Extension 

An open-source Chrome extension that enables secure smart card redirection for web-based VDI/RDP clients on ChromeOS.

## Overview

The **Smart Card Chrome Extension** acts as a bridge between web-based client applications (PWAs) and the **Smart Card Connector App** on ChromeOS.  
It enables seamless smart card access, allowing web client apps to read certificates, send APDU commands, and perform secure operations through connected card readers.

This open-source project serves as a **reference implementation** demonstrating how smart card redirection can be achieved within ChromeOS environments.

Its modular design allows partners to extend the solution with their own protocol handler modules to support different virtualization platforms (e.g., Citrix, Amazon Workspaces, VMware).


## Features

- Secure smart card communication via the Smart Card Connector App
- JavaScript SDK for easy integration
- Example apps demonstrating full end-to-end smart card flow  
- ChromeOS-optimized and PIV-compatible  

## Architecture Summary 

![Smart Card Extension Architecture](./assets/Architecture_Flow.gif)

## Prerequisites 
- [Smart Card Connector app](https://chrome.google.com/webstore/detail/smart-card-connector/khpfeaanjngmcnplbdlpegiifgpfgdco) (must be installed and running)
- A PCSC, PIV support smart card reader and card.

## Development Setup Requirements
- Node.js ≥ **18.18.0** (20.x LTS recommended)
- npm ≥ **9.0.0**

### Getting Started

#### 1. Clone the repository

```sh
git clone <repo-url>
```
Navigate to the project directory

#### 2. Install dependencies

```sh
npm install
```

#### 3. Build the extension

```sh
npm run build
```

#### 4. Load as an extension

1. Open your browser (Chrome or Chromium-based).
2. Go to `chrome://extensions/`.
3. Enable "Developer mode".
4. Click "Load unpacked" and select the `dist` folder located in your project directory.

#### 5. Usage

- Ensure the Smart Card Connector app is running
- Insert your smart card into a reader
- Click the extension icon to:
  - View available readers
  - Send APDUs to your smart card
  - Test different certificate slots (PIV Authentication, Digital Signature, etc.)

## SDK Integration

The extension includes an SDK that enables web applications to access smart card functionality:

> **Note:** The SDK is not published as an npm package.
It is included within this repository under the /sdk directory and can be imported or referenced directly from source.

### Usage with the SDK

1. **Install the SDK** :
   ```sh
   npm install smartcard-extension-sdk
   ```

2. #### Basic Usage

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


## 📚 Notes

The Smart Card Connector App must be installed and running.

Reload the extension after each build during development.

Common smart card errors are handled gracefully (see logs for details).

## 🔍 References

- [Smart Card Connector App](https://chromewebstore.google.com/detail/smart-card-connector/khpfeaanjngmcnplbdlpegiifgpfgdco) on the Chrome Web Store (must be installed and running)

- For PCSC API error codes and details, see the official documentation: [PCSC Error Codes](https://pcsclite.apdu.fr/api/group__ErrorCodes.html)


- GoogleChromeLabs / chromeos_smart_card_connector

## 📜 License

Licensed under the Apache License 2.0.
See the LICENSE 
 and NOTICE
 files for details.

## 💬 Support

For questions, security, or support requests:
📧 smartcard-extension@codimite.com
