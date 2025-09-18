import { useState, useEffect, useCallback, useRef } from 'react';

interface BaseResponse {
  success: boolean;
  error?: string;
}

interface ListReadersResponse extends BaseResponse {
  readers?: string[];
}

interface SendApduResponse extends BaseResponse {
  apdu?: string;
}

const SLOT_OPTIONS = [
  {
    label: "Select PIV Applet",
    value: [0x00, 0xA4, 0x04, 0x00, 0x09, 0xA0, 0x00, 0x00, 0x03, 0x08, 0x00, 0x00, 0x10, 0x00],
  },
  {
    label: "PIV Authentication (9A)",
    value: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05],
  },
  {
    label: "Digital Signature (9C)",
    value: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x0A],
  },
  {
    label: "Key Management (9D)",
    value: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x0B],
  },
  {
    label: "Card Authentication (9E)",
    value: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x01],
  },
  //add any APDU options here
];


const Popup = () => {
  const [readers, setReaders] = useState<string[]>([]);
  const [selectedReader, setSelectedReader] = useState<string>("");
  const [selectedApdu, setSelectedApdu] = useState<number[]>([0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05]); // Default to PIV Authentication
  const [apdu, setApdu] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  const isPopulatingRef = useRef(false);
  const [isPopulatingUI, setIsPopulatingUI] = useState<boolean>(false);

  const showError = (message: string) => {
    setError(message);
    setApdu(""); 
  };

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const populateReaders = useCallback(async () => {
    if (isPopulatingRef.current) return;
    isPopulatingRef.current = true;
    setIsPopulatingUI(true);

    try {
      const response = await chrome.runtime.sendMessage({ type: "listReaders" }) as ListReadersResponse | undefined;
      if (!response) {
        showError("Could not connect to the Smart Card Connector service. Please ensure the Smart Card Connector app is installed and running, then try again.");
        setReaders([]);
        setSelectedReader("");
        return;
      }
      if (response.success && response.readers) {
        setReaders(response.readers);
        if (response.readers.length > 0) {
          setSelectedReader(prevSelectedReader => {
            const readersArr = response.readers ?? [];
            if (!prevSelectedReader || !readersArr.includes(prevSelectedReader)) {
              return readersArr[0] ?? "";
            }
            return prevSelectedReader;
          });
        } else {
          setSelectedReader("");
          showError("No readers available.");
        }
      } else {
        showError(response.error || "Failed to list readers.");
        setReaders([]);
        setSelectedReader("");
      }
    } catch (e: any) {
      showError(`Error listing readers: ${e.message || e}`);
      setReaders([]);
      setSelectedReader("");
    } finally {
      isPopulatingRef.current = false;
      setIsPopulatingUI(false);
    }
  }, []);

  useEffect(() => {
    populateReaders();
    const intervalId = setInterval(populateReaders, 5000); 
    return () => clearInterval(intervalId);
  }, [populateReaders]); 

  useEffect(() => {
    clearError();
  }, [selectedReader, clearError]);

  const handleSendApdu = async () => {
    if (!selectedReader) {
      showError("Please select a reader.");
      return;
    }
    setIsLoading(true);
    clearError(); 
    setApdu("");

    console.log("Sending apdu", selectedApdu.length)

    try {
      const response = await chrome.runtime.sendMessage({
        type: "sendApdu",
        readerName: selectedReader,
        apdu: selectedApdu
      }) as SendApduResponse;
      if (response.success && response.apdu) {
        setApdu(response.apdu);
      } else {
        showError(response.error || "Failed to fetch apdu.");
      }
    } catch (e: any) {
      showError(`Error fetching apdu: ${e.message || e}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: "10px", minWidth: "300px" }}>
      <h1>Smart Card Extension</h1>
      <div style={{ marginBottom: "10px" }}>
        <label htmlFor="readerSelect" style={{ marginRight: "5px" }}>Select Reader:</label>
        <select
          id="readerSelect"
          value={selectedReader}
          onChange={(e) => setSelectedReader(e.target.value)}
          disabled={readers.length === 0 || isLoading || isPopulatingUI} 
          style={{ 
            width: "100%", 
            padding: "5px", 
            borderRadius: "4px", 
            appearance: "none",
            backgroundImage: `url("data:image/svg+xml;utf8,<svg fill='black' height='16' viewBox='0 0 24 24' width='16' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/></svg>")`,
            backgroundPosition: "right 5px center", 
            backgroundRepeat: "no-repeat",
          }}
        >
          {readers.length === 0 && !isPopulatingUI ? ( 
            <option value="">No readers available</option>
          ) : (
            isPopulatingUI && readers.length === 0 ? ( 
              <option value="">Loading readers...</option>
            ) : (
              readers.map(reader => <option key={reader} value={reader}>{reader}</option>)
            )
          )}
        </select>
      </div>
      <div style={{ marginBottom: "10px" }}>
        <label htmlFor="slotSelect" style={{ marginRight: "5px" }}>Select PIV Slot:</label>
        <select
          id="slotSelect"
          value={JSON.stringify(selectedApdu)}
          onChange={e => {
            try {
              setSelectedApdu(JSON.parse(e.target.value));
            } catch {
              setSelectedApdu([]);
            }
          }}
          disabled={isLoading}
          style={{ 
            width: "100%", 
            padding: "5px", 
            borderRadius: "4px", 
            appearance: "none",
            backgroundImage: `url("data:image/svg+xml;utf8,<svg fill='black' height='16' viewBox='0 0 24 24' width='16' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/></svg>")`,
            backgroundPosition: "right 5px center", 
            backgroundRepeat: "no-repeat",
          }}
        >
          {SLOT_OPTIONS.map(opt => (
            <option key={JSON.stringify(opt.value)} value={JSON.stringify(opt.value)}>{opt.label}</option>
          ))}
        </select>
      </div>
      <button
        onClick={handleSendApdu}
        disabled={isLoading || !selectedReader || isPopulatingUI} 
        style={{ padding: "8px 15px", marginBottom: "10px", borderRadius: "4px", backgroundColor: !selectedReader ?  "#7e7f80" : "#007bff", color: "#fff", border: "none", cursor: isLoading || !selectedReader ? "not-allowed" : "pointer" }}
      >
        {isLoading ? "Sending Apdu..." : "Send apdu"}
      </button>
      <div style={{ marginBottom: "10px" }}>
        <label>Response APDU:</label>
        <textarea
          id="apduOutput"
          value={apdu}
          readOnly
          rows={10}
          style={{ width: "calc(100% - 12px)", padding: "5px", resize: "vertical", borderRadius: "4px"}}
        />
      </div>
      {error && <p style={{ color: "red", marginTop: "5px", wordBreak: "break-word" }}>Error: {error}</p>}
    </div>
  );
}

export default Popup;


