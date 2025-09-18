# Smart Card Client Application

This application acts as the client in the smart card communication flow. It connects to the smart card extension and communicates with the server application over WebRTC.

## Getting Started

### Installation

```bash
# Install dependencies
npm install
```

### Running the Application

Before running the demo, you need to configure your extension ID:

1. Find your extension ID in Chrome Extensions page (chrome://extensions) with Developer Mode enabled
2. Open `src/App.tsx` and replace the extension ID in this line:
   ```typescript
   // Replace with your actual extension ID
   const EXTENSION_ID = 'npbhbillfifpgodpkblpgdkbgpmdaeng';
    ```
To run the application:

1. **Start the signaling server first:**
```sh
cd ../server-app
node signaling-server.js
```
2. **In a new terminal, start the remote application:**
```sh
cd ../server-app
npm install
npm run dev
```
3. **In another terminal, run the client application:**
```sh
npm install
npm run dev
```
4. Open the remote app at http://localhost:5173 and the client app (PWA) at http://localhost:5174 in separate browser windows.

5.  The two applications will automatically connect via the signaling server and establish a WebRTC connection.

## Usage

Once the connection is established, you can use the "List Readers" and "Send APDU" buttons to interact with the smart card.

This is a PWA, so you can install it as a desktop application.