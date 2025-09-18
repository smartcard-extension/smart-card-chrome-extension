import { byteArrayToHexString, logError, translateCardStatusCode } from "./utils";

// TypeScript declaration for the global object expected from the library
interface CustomWindowOrWorkerGlobalScope extends WindowOrWorkerGlobalScope {
  GoogleSmartCard?: any;
}
declare const self: CustomWindowOrWorkerGlobalScope;

let contextHandle: any = null;
let scopeHandle: any = null;

const SELECT_PIV_APPLET_APDU = [0x00, 0xA4, 0x04, 0x00, 0x09, 0xA0, 0x00, 0x00, 0x03, 0x08, 0x00, 0x00, 0x10, 0x00]; 

export async function initializeSmartCard(): Promise<void> {
  if (!self.GoogleSmartCard?.PcscLiteClient) {
    throw new Error("GoogleSmartCard library not available");
  }
  try {
    const clientContext = new self.GoogleSmartCard.PcscLiteClient.Context();
    //create context object for google smart card library
    contextHandle = await new Promise<any>((resolve) => {
      clientContext.addOnInitializedCallback((apiCtx: any) => resolve(apiCtx));
      clientContext.addOnDisposeCallback(() => {
        console.error("Smart Card Connector app might have been uninstalled or stopped.");
        contextHandle = null;
        scopeHandle = null;
      });
      clientContext.initialize();
    });
    scopeHandle = await establishContext();
  } catch (error: any) {
    logError("Smart card initialization failed", error);
    throw error;
  }
}

//create pcsc context using contextHandle
async function establishContext(): Promise<any> {
  if (!contextHandle) {
    const err = new Error("Smart Card Connector app is not installed or not running. Please install or start the Smart Card Connector app and reload the extension.");
    logError("Failed to establish contextHandle", err);
    throw err;
  }
  try {
    const result = await contextHandle.SCardEstablishContext(
      self.GoogleSmartCard.PcscLiteClient.API.SCARD_SCOPE_SYSTEM, null, null
    );
    return new Promise<any>((resolve, reject) => result.get(resolve, reject));
  } catch (error: any) {
    logError("Failed to establish context", error);
    throw error;
  }
}

export async function listReaders(): Promise<string[]> {
  if (!self.GoogleSmartCard?.PcscLiteClient) {
    throw new Error("GoogleSmartCard library not available");
  }
  if (!contextHandle) {
    const err = new Error("Smart Card Connector app is not installed or not running. Please install or start the Smart Card Connector app and reload the extension.");
    logError("Failed to list readers", err);
    throw err;
  }
  if (!scopeHandle) {
    const err = new Error("Please reinstall the Smart Card Connector app or reload the extension.");
    logError("Failed to list readers", err);
    throw err;
  }
  try {    
    const result = await contextHandle.SCardListReaders(scopeHandle, null);
    const readers = await new Promise<string[]>((resolve, reject) => result.get(resolve, reject));
    return readers;
  } catch (error: any) {
    logError("Failed to list readers", error);
    throw error;
  }
}

export async function monitorReaderState(
    readerName: string,
    apdu: number[],
    attempts = 0
  ): Promise<string | null> {
  if (!self.GoogleSmartCard?.PcscLiteClient) {
    throw new Error("GoogleSmartCard library not available");
  }
  if (!contextHandle) {
    const err = new Error("Smart Card Connector app is not installed or not running. Please install or start the Smart Card Connector app and reload the extension.");
    logError("Failed to monitor readers", err);
    throw err;
  }
  if (!scopeHandle) {
    const err = new Error("Smart Card Extension is not ready. Please reload the extension.");
    logError("Failed to monitor readers", err);
    throw err;
  }
  if (!readerName) {
    throw new Error("Missing reader name. Please provide a valid reader name.");
  }

  const readers = await listReaders();

  if (!readers.includes(readerName)) {
    throw new Error("Invalid reader name. Please check the reader name.");
  }
  console.log(`Starting to monitor reader: ${readerName}`);
  
  const states = [{ reader_name: readerName, current_state: self.GoogleSmartCard.PcscLiteClient.API.SCARD_STATE_UNAWARE }];

  try {
    const result = await contextHandle.SCardGetStatusChange(scopeHandle, self.GoogleSmartCard.PcscLiteClient.API.INFINITE, states);
    const newStates = await new Promise<any[]>((resolve, reject) => result.get(resolve, reject));
    const state = newStates[0];
    const cardPresentNow = !!(state.event_state & self.GoogleSmartCard.PcscLiteClient.API.SCARD_STATE_PRESENT);

    if (cardPresentNow) {
      return await handleApdu(readerName, apdu);
    }

    if (attempts >= 6) {
      throw new Error("Please remove and reinsert the card.");
    }

    return await monitorReaderState(readerName, apdu, attempts + 1);
  } catch (error: any) {
    console.log("Error monitoring reader state:", error);
    throw error;
  }
}

async function handleApdu(readerName: string, apdu: number[]): Promise<string | null> {
  let localScopeCtx: any = null;
  let localCardHandle: any = null;
  try {
    localScopeCtx = await establishContext();
    const { cardHandle, protocol } = await connectCard(localScopeCtx, readerName);
    localCardHandle = cardHandle;

    let apdus: number[][];
    
    if (!arraysEqual(apdu, SELECT_PIV_APPLET_APDU)) {
      apdus = [SELECT_PIV_APPLET_APDU, apdu];  
    } else {
      apdus = [apdu];
    }

    let lastResponse: string | null = null;

    // Execute each APDU in sequence
    for (const currentApduCommand of apdus) {
      let fullResponse: number[] = [];
      let moreData = true;
      let currentApdu = [...currentApduCommand];

      while (moreData) {
        const response = await transmitApdu(localCardHandle, protocol, currentApdu);

        if (!response || response.length < 2) {
          throw new Error("Invalid response received from card: " + (response ? JSON.stringify(response) : "undefined"));
        }

        const sw1 = response[response.length - 2];
        const sw2 = response[response.length - 1];
        const data = response.slice(0, -2);

        if (data.length > 0) {
          fullResponse = fullResponse.concat(data);
        }

        if (sw1 === 0x61) {
          currentApdu = [0x00, 0xC0, 0x00, 0x00, sw2];
        } else if (sw1 === 0x90 && sw2 === 0x00) {
          moreData = false;
        } else {
          throw new Error(translateCardStatusCode(sw1, sw2));
        }
      }
      
      // Store the response (only the last one will be returned)
      lastResponse = byteArrayToHexString(fullResponse);
    }
    return lastResponse;
  } catch (error: any) {
    console.error("APDU handling error:", error);
    throw error;
  } finally {
    if (localCardHandle) {
      try { await disconnectCard(localCardHandle); }
      catch (disconnectError: any) { logError(`Error disconnecting card for ${readerName}`, disconnectError); }
    }
    if (localScopeCtx) {
      try { await releaseContext(localScopeCtx); }
      catch (releaseError: any) { logError(`Error releasing context for ${readerName}`, releaseError); }
    }
  }
}

async function connectCard(ctx: any, readerName: string): Promise<{ cardHandle: any; protocol: any }> {
  try {
    const result = await contextHandle.SCardConnect(
      ctx, readerName,
      self.GoogleSmartCard.PcscLiteClient.API.SCARD_SHARE_SHARED,
      self.GoogleSmartCard.PcscLiteClient.API.SCARD_PROTOCOL_ANY
    );
    return new Promise<{ cardHandle: any; protocol: any }>((resolve, reject) => {
      result.get((handle: any, protocolNum: any) => resolve({ cardHandle: handle, protocol: protocolNum }), reject);
    });
  } catch (error: any) {
    console.log(`Failed to connect card in reader ${readerName}`, error);
    throw error instanceof Error ? error : new Error(String(error));
  }
}

function arraysEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((val, i) => val === b[i]);
}

async function transmitApdu(handle: any, protocol: any, apdu: number[]): Promise<number[]> {
  try {
    const pci = protocol === self.GoogleSmartCard.PcscLiteClient.API.SCARD_PROTOCOL_T0
      ? self.GoogleSmartCard.PcscLiteClient.API.SCARD_PCI_T0
      : self.GoogleSmartCard.PcscLiteClient.API.SCARD_PCI_T1;
    const transmitResult = await contextHandle.SCardTransmit(handle, pci, apdu);
    return new Promise<number[]>((resolve, reject) => transmitResult.get((_s: any, response: number[]) => resolve(response), reject));
  } catch (error: any) {
    logError("APDU transmission failed", error);
    throw error instanceof Error ? error : new Error(String(error));
  }
}

async function disconnectCard(handle: any): Promise<void> {
  try {
    const result = await contextHandle.SCardDisconnect(handle, self.GoogleSmartCard.PcscLiteClient.API.SCARD_UNPOWER_CARD);
    return new Promise<void>((resolve, reject) => result.get(resolve, reject));
  } catch (error: any) {
    console.log("Failed to disconnect card", error);
    throw error instanceof Error ? error : new Error(String(error));
  }
}

async function releaseContext(ctx: any): Promise<void> {
  try {
    const result = await contextHandle.SCardReleaseContext(ctx);
    return new Promise<void>((resolve, reject) => result.get(resolve, reject));
  } catch (error: any) {
    logError("Failed to release context", error);
    throw error instanceof Error ? error : new Error(String(error));
  }
}



