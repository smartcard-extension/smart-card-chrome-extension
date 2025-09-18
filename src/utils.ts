
// PCSC error codes mapping for better error messages
const PCSC_ERROR_CODES: Record<number, string> = {
  [-2146435026]: "SCARD_E_NO_READERS_AVAILABLE",
  [-2146435063]: "SCARD_W_REMOVED_CARD",
  [-2146435064]: "SCARD_W_RESET_CARD",
  // Add more as needed
};

export function byteArrayToHexString(bytes: number[]): string {
  return bytes.map(b => (b & 0xFF).toString(16).padStart(2, "0").toUpperCase()).join(" ");
}

export function getUserFriendlyError(error: any): string {
  const codeName = getPcscErrorName(error);
  if (codeName === "SCARD_E_NO_READERS_AVAILABLE") {
    return "No smart card reader found. Please connect a reader.";
  }
  if (codeName === "SCARD_W_RESET_CARD") {
    return "The card was reset. Please remove and re-insert your smart card.";
  }
  if (codeName === "SCARD_W_REMOVED_CARD") {
    return "The smart card has been removed, so further communication is not possible.";
  }
  if (typeof error?.message === "string") {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "An unknown error occurred.";
}

// for consistent error logging
export function logError(context: string, error: any) {
  const codeName = getPcscErrorName(error);
  const message = error.message || error;
  if (codeName) {
    console.error(`${context}: ${message} (${codeName})`);
  } else {
    console.error(`${context}: ${message}`);
  }
}

function getPcscErrorName(code: number | undefined): string | undefined {
  if (typeof code !== "number") return undefined;
  return PCSC_ERROR_CODES[code];
}


export function translateCardStatusCode(sw1: number, sw2: number): string {
  const statusHex = `${sw1.toString(16).padStart(2, '0')}${sw2.toString(16).padStart(2, '0')}`;
  
  // Common PIV/smart card error codes
  const statusMessages: Record<string, string> = {
    "6982": "Security status not satisfied. Card is locked or requires PIN verification.",
    "6983": "Authentication method blocked. PIN is locked due to too many incorrect attempts.",
    "6984": "Invalid apdu request.",
    "6985": "Conditions of use not satisfied. The operation is not allowed.",
    "6986": "Command not allowed. Current authentication state doesn't permit this operation.",
    "6a80": "Incorrect parameters in the command data.",
    "6a81": "Function not supported or invalid certificate.",
    "6a82": "File or application not found. Make sure the PIV applet is selected.",
    "6a84": "Not enough memory on card.",
    "6a83": "The requested record was not found on the smart card.",
    "6a88": "Referenced data not found. The requested certificate might not exist.",
    "6d00": "Instruction code not supported or invalid.",
    "6e00": "Class not supported.",
    "6f00": "Unknown error occurred on the card.",
    "9000": "Success."
  };

  return statusMessages[statusHex] || `Card returned error status: ${statusHex} (unknown error)`;
}