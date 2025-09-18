import { initializeSmartCard, listReaders, monitorReaderState } from '../../src/smartCard.js';

describe('Smart Card', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initializeSmartCard', () => {
    it('should initialize successfully', async () => {
      await initializeSmartCard();
      
      // Verify Context was created
      expect((global.self as any).GoogleSmartCard.PcscLiteClient.Context).toHaveBeenCalled();
    });

    it('should throw error if GoogleSmartCard is not available', async () => {
      // Temporarily remove GoogleSmartCard
      const originalGoogleSmartCard = (global.self as any).GoogleSmartCard;
      (global.self as any).GoogleSmartCard = undefined;
      
      await expect(initializeSmartCard()).rejects.toThrow('GoogleSmartCard library not available');
      
      // Restore GoogleSmartCard
      (global.self as any).GoogleSmartCard = originalGoogleSmartCard;
    });
  });

  describe('listReaders', () => {
    it('should return list of readers', async () => {
      // Initialize first
      await initializeSmartCard();
      
      // Test the output without relying on mock implementation details
      const readers = await listReaders();
      
      // Should return our mock readers
      expect(readers).toEqual(['Test Reader 1', 'Test Reader 2']);
    });

    it('should throw error if reader listing fails', async () => {
      // Use a different approach for this test
      const originalContext = (global.self as any).GoogleSmartCard.PcscLiteClient.Context;
      
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = jest.fn().mockImplementation(() => ({
        initialize: jest.fn(),
        addOnInitializedCallback: jest.fn(callback => {
          callback({
            SCardEstablishContext: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve('mock-scope-handle'))
            }),
            SCardListReaders: jest.fn().mockRejectedValue(new Error('Failed to list readers'))
          });
        }),
        addOnDisposeCallback: jest.fn()
      }));
      
      // Re-initialize
      await initializeSmartCard();
      
      // Now listReaders should throw
      await expect(listReaders()).rejects.toThrow();
      
      // Restore the original mock
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = originalContext;
    });
  });

  describe('monitorReaderState', () => {
    it('should send APDU and return response', async () => {
      // Setup a specific mock for this test
      const originalContext = (global.self as any).GoogleSmartCard.PcscLiteClient.Context;
      
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = jest.fn().mockImplementation(() => ({
        initialize: jest.fn(),
        addOnInitializedCallback: jest.fn(callback => {
          callback({
            SCardEstablishContext: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve('mock-scope-handle'))
            }),
            SCardListReaders: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve(['Test Reader 1', 'Test Reader 2']))
            }),
            SCardGetStatusChange: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve([{ 
                reader_name: 'Test Reader 1', 
                event_state: 32 // SCARD_STATE_PRESENT
              }]))
            }),
            SCardConnect: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve({cardHandle: 'test-card-handle', protocol: 1}))
            }),
            SCardTransmit: jest.fn().mockResolvedValue({
              // Return data bytes + status words
              get: jest.fn((resolve) => resolve(null, [0x01, 0x02, 0x03, 0x90, 0x00]))
            }),
            SCardDisconnect: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve())
            }),
            SCardReleaseContext: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve())
            })
          });
        }),
        addOnDisposeCallback: jest.fn()
      }));
      
      // Re-initialize with our complete mock
      await initializeSmartCard();
      
      // Test the function with a dummy APDU
      const response = await monitorReaderState('Test Reader 1', [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05]);
      
      // Should return hex string of the data bytes only (status words are not included in the result)
      expect(response).toBe('01 02 03');
      
      // Restore the original mock
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = originalContext;
    });
    
    it('should handle card connection errors', async () => {
      // Setup a mock that fails on connect
      const originalContext = (global.self as any).GoogleSmartCard.PcscLiteClient.Context;
      
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = jest.fn().mockImplementation(() => ({
        initialize: jest.fn(),
        addOnInitializedCallback: jest.fn(callback => {
          callback({
            SCardEstablishContext: jest.fn().mockResolvedValue({
              get: jest.fn((resolve) => resolve('mock-scope-handle'))
            }),
            SCardConnect: jest.fn().mockRejectedValue(new Error('Connection failed'))
          });
        }),
        addOnDisposeCallback: jest.fn()
      }));
      
      // Re-initialize
      await initializeSmartCard();
      
      // Should throw an error
      await expect(monitorReaderState('Test Reader 1', [0x00, 0xA4, 0x04, 0x00])).rejects.toThrow();
      
      // Restore the original mock
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = originalContext;
    });
  });
});