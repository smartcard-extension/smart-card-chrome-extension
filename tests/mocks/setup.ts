
// Mock the global self object and the GoogleSmartCard library
(global.self as any).GoogleSmartCard = {
  PcscLiteClient: {
    Context: jest.fn().mockImplementation(() => ({
      initialize: jest.fn(),
      addOnInitializedCallback: jest.fn((callback) => callback({
        SCardEstablishContext: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve('test-context'))
        }),
        SCardListReaders: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve(['Test Reader 1', 'Test Reader 2']))
        }),
        SCardGetStatusChange: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve([{ 
            reader_name: 'Test Reader 1', 
            event_state: 0x20 // SCARD_STATE_PRESENT
          }]))
        }),
        SCardConnect: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve('test-card-handle', 1))
        }),
        SCardTransmit: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve(null, [0x90, 0x00]))
        }),
        SCardDisconnect: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve())
        }),
        SCardReleaseContext: jest.fn().mockResolvedValue({
          get: jest.fn((resolve) => resolve())
        })
      })),
      addOnDisposeCallback: jest.fn()
    })),
    API: {
      SCARD_SCOPE_SYSTEM: 2,
      SCARD_PROTOCOL_ANY: 3,
      SCARD_SHARE_SHARED: 2,
      SCARD_STATE_UNAWARE: 0,
      SCARD_STATE_PRESENT: 0x20,
      INFINITE: -1,
      SCARD_PCI_T0: {},
      SCARD_PCI_T1: {},
      SCARD_PROTOCOL_T0: 1,
      SCARD_PROTOCOL_T1: 2,
      SCARD_UNPOWER_CARD: 1
    }
  }
} as any;

// Mock importScripts
global.importScripts = jest.fn();

// Make console.error silent during tests
const originalConsoleError = console.error;
console.error = jest.fn();

afterAll(() => {
  // Restore console.error after tests
  console.error = originalConsoleError;
});