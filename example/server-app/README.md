# Smart Card Server Simulator Application

This application acts as the server in the smart card communication flow. It accepts a WebRTC offer from the client application and generates an answer.

### Installation

```bash
# Install dependencies
npm install
```

### Running the Application

To run the application:

1. **Start the signaling server first:**
```sh
node signaling-server.js
```
2. **In a new terminal, start the remote application:**
```sh
npm install
npm run dev
```
3. **In another terminal, run the client application:**
```sh
cd ../client-app
npm install
npm run dev
```
4. Open the remote app at http://localhost:5173 and the client app (PWA) at http://localhost:5174 in separate browser windows.

5.  The two applications will automatically connect via the signaling server and establish a WebRTC connection.

## Usage

Once the connection is established, you can use the "Request Readers" and "Send APDU to Card" buttons to interact with the smart card.