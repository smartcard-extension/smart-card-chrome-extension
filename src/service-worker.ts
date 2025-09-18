importScripts('google-smart-card-client-library.js');
import {initializeSmartCard,listReaders, monitorReaderState} from "./smartCard";
import {getUserFriendlyError} from "./utils";

interface ListReadersRequest { type: "listReaders"; }
interface SendApduRequest { type: "sendApdu"; readerName: string; apdu: number[]}
type PopupRequest = ListReadersRequest | SendApduRequest;

interface BaseResponse { success: boolean; error?: string; }
interface ListReadersResponse extends BaseResponse { readers?: string[]; }
interface SendApduResponse extends BaseResponse { apdu?: number[] | string | null; }

self.addEventListener("install", () => {
  console.log("Service Worker : Installed event."); 
});

self.addEventListener("activate", async () => {
  console.log("Service Worker : Activated event.");
  
  // Try to initialize with retries
  const maxRetries = 3;
  let retryCount = 0;
  let initialized = false;
  
  while (!initialized && retryCount < maxRetries) {
    try {
      await initializeSmartCard();
      initialized = true;
    } catch (error: any) {
      retryCount++;
      console.error(`Smart Card initialization failed: ${error.message}`);
      
      if (retryCount < maxRetries) {
        // Wait a bit before retrying (exponential backoff)
        const delay = 1000 * Math.pow(2, retryCount - 1);
        console.log(`Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error("Failed to initialize Smart Card after multiple attempts");
        throw new Error(`Smart Card initialization failed after ${maxRetries} attempts: ${error.message}`);
      }
    }
  }
});

chrome.runtime.onMessage.addListener((request: PopupRequest, _sender, sendResponse: (response: BaseResponse) => void) => {
  if (request.type === "listReaders") {
    (async () => {
      try {
        const readers = await listReaders();
        sendResponse({ success: true, readers } as ListReadersResponse);
      } catch (error: any) {
        console.error("Error listing readers:", error);
        sendResponse({ success: false, error: getUserFriendlyError(error) } as ListReadersResponse);
      }
    })(); 
    return true;
  } else if (request.type === "sendApdu") {
      (async () => {
        if (!request.readerName) {
          sendResponse({ success: false, error: "Reader name not provided for send apdu." } as SendApduResponse);
        } else if (!request.apdu || !Array.isArray(request.apdu) || request.apdu.length === 0) {
          sendResponse({ success: false, error: "Apdu command is not provided." })
        } else {
          try {
            const apdu = await monitorReaderState(request.readerName, request.apdu);
            sendResponse({ success: true, apdu } as SendApduResponse);
          } catch (error: any) {
            sendResponse({ success: false, error: getUserFriendlyError(error) } as SendApduResponse);
          }
        }
      })();
      return true;
  } else {
    console.error("Unknown request type received:", request);
    sendResponse({ success: false, error: "Unknown request type." });
  }
  return true;

});

chrome.runtime.onMessageExternal.addListener((request: PopupRequest, _sender, sendResponse: (response: BaseResponse) => void) => {
  if (request.type === "listReaders") {
    (async () => {
      try {
        const readers = await listReaders();
        sendResponse({ success: true, readers } as ListReadersResponse);
      } catch (error: any) {
        console.error("Error listing readers:", error);
        sendResponse({ success: false, error: getUserFriendlyError(error) } as ListReadersResponse);
      }
    })();
    return true;
  } else if (request.type === "sendApdu") {
      (async () => {
        if (!request.readerName) {
          sendResponse({ success: false, error: "Reader name not provided for send apdu." } as SendApduResponse);
        } else if (!request.apdu || !Array.isArray(request.apdu)|| request.apdu.length === 0) {
          sendResponse({ success: false, error: "Apdu command is not provided." })
        } else {
          try {
            const apdu = await monitorReaderState(request.readerName, request.apdu);
            sendResponse({ success: true, apdu } as SendApduResponse);
          } catch (error: any) {
            sendResponse({ success: false, error: getUserFriendlyError(error) } as SendApduResponse);
          }
        }
      })();
      return true;
  } else {
    console.error("Unknown request type received:", request);
    sendResponse({ success: false, error: "Unknown request type." });
  }
  return true;
});