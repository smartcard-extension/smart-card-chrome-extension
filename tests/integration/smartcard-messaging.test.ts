import { initializeSmartCard, listReaders, monitorReaderState } from '../../src/smartCard';

// Create a test harness that simulates the full flow
describe('SmartCard Service Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  it('integrates initialize and list readers correctly', async () => {
    // Test the full flow from initialization to listing readers
    await initializeSmartCard();
    const readers = await listReaders();
    
    expect(readers).toEqual(['Test Reader 1', 'Test Reader 2']);
  });
  
  it('passes correct parameters from monitor to transmit functions', async () => {
    // Set up spies to verify function calls
    const SCardConnectSpy = jest.fn().mockResolvedValue({
      get: jest.fn((resolve) => resolve({cardHandle: 'test-card-handle', protocol: 1}))
    });
    
    const SCardTransmitSpy = jest.fn().mockResolvedValue({
      get: jest.fn((resolve) => resolve(null, [0x01, 0x02, 0x03, 0x90, 0x00]))
    });
    
    // Set up a specific mock for this test that returns the expected values
    const originalContext = (global.self as any).GoogleSmartCard.PcscLiteClient.Context;
    
    (global.self as any).GoogleSmartCard.PcscLiteClient.Context = jest.fn().mockImplementation(() => ({
      initialize: jest.fn(),
      addOnInitializedCallback: jest.fn(callback => {
        callback({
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
          SCardConnect: SCardConnectSpy,
          SCardTransmit: SCardTransmitSpy,
          SCardDisconnect: jest.fn().mockResolvedValue({
            get: jest.fn((resolve) => resolve())
          })
        });
      }),
      addOnDisposeCallback: jest.fn()
    }));
    
    try {
      // Initialize first
      await initializeSmartCard();
      
      // Monitor reader state with a test APDU
      const testApdu = [0x00, 0xA4, 0x04, 0x00];
      const response = await monitorReaderState('Test Reader 1', testApdu);
      
      // Verify response contains the expected data bytes
      expect(response).toBe('01 02 03');
      
      // Verify SCardConnect was called with the correct reader name
      expect(SCardConnectSpy).toHaveBeenCalledWith(
        'test-context', 
        'Test Reader 1', 
        expect.anything(), 
        expect.anything()
      );
      
      // Update this expectation to match the actual parameter format
      expect(SCardTransmitSpy).toHaveBeenCalledWith(
        {cardHandle: 'test-card-handle', protocol: 1}, 
        expect.anything(),
        testApdu
      );
    } finally {
      // Restore the original mock
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = originalContext;
    }
  });
  
  it('handles errors in the integration flow', async () => {
    // Create a specific error message for testing
    const testErrorMsg = 'Connection error';
    
    // Setup a mock that will fail on connect
    const originalContext = (global.self as any).GoogleSmartCard.PcscLiteClient.Context;
    
    (global.self as any).GoogleSmartCard.PcscLiteClient.Context = jest.fn().mockImplementation(() => ({
      initialize: jest.fn(),
      addOnInitializedCallback: jest.fn(callback => {
        callback({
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
          // This is the function that will fail with our test error
          SCardConnect: jest.fn().mockImplementation(() => {
            throw new Error(testErrorMsg);
          })
        });
      }),
      addOnDisposeCallback: jest.fn()
    }));
    
    try {
      // Re-initialize with our new mock
      await initializeSmartCard();
      
      // Attempt to use the reader - this should throw
      await monitorReaderState('Test Reader 1', [0x00, 0xA4, 0x04, 0x00]);
      
      // If we get here, the test failed
      fail('Should have thrown an error');
    } catch (error) {
      // Verify the error message is what we expect
      expect(error.message).toContain(testErrorMsg);
    } finally {
      // Restore the original mock
      (global.self as any).GoogleSmartCard.PcscLiteClient.Context = originalContext;
    }
  });
});