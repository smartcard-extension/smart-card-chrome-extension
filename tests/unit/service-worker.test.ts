import { initializeSmartCard, listReaders, monitorReaderState } from '../../src/smartCard.js';

// Mock the smartCard.js module
jest.mock('../../src/smartCard.js', () => ({
  initializeSmartCard: jest.fn().mockResolvedValue(undefined),
  listReaders: jest.fn().mockResolvedValue(['Test Reader 1', 'Test Reader 2']),
  monitorReaderState: jest.fn().mockResolvedValue('01 02 03')
}));

// Define proper types for message handlers
type MessageHandler = (
  message: { type: string; [key: string]: any }, 
  sender: any, 
  sendResponse: jest.Mock
) => boolean | void;

describe('Service Worker', () => {
  let messageHandler: MessageHandler;
  let externalMessageHandler: MessageHandler;
  let sendResponse: jest.Mock;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset global mocks
    global.self = {
      addEventListener: jest.fn(),
      GoogleSmartCard: {} // Minimal mock
    } as any;
    
    global.chrome = {
      runtime: {
        onMessage: { addListener: jest.fn() },
        onMessageExternal: { addListener: jest.fn() }
      }
    } as any;
    
    sendResponse = jest.fn();
    
    // Import service worker to register handlers
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('../../src/service-worker.js');
    });
    
    // Get the registered message handlers
    messageHandler = (global.chrome.runtime.onMessage.addListener as jest.Mock).mock.calls[0][0];
    externalMessageHandler = (global.chrome.runtime.onMessageExternal.addListener as jest.Mock).mock.calls[0][0];
  });
  
  describe('Activation', () => {
    it('should initialize smart card on activate', async () => {
      // Find the activate listener
      const activateListener = (global.self.addEventListener as jest.Mock).mock.calls.find(
        call => call[0] === 'activate'
      )[1];
      
      // Call the activate handler
      await activateListener();
      
      // Verify initializeSmartCard was called
      expect(initializeSmartCard).toHaveBeenCalled();
    });
  });
  
  describe('Message handling', () => {
    it('should handle listReaders message', async () => {
      // Call the handler with a listReaders request
      const result = messageHandler({ type: 'listReaders' }, {}, sendResponse);
      
      // Should return true for async response
      expect(result).toBe(true);
      
      // Wait for async operations to complete
      await new Promise(process.nextTick);
      
      // Verify listReaders was called
      expect(listReaders).toHaveBeenCalled();
      
      // Verify response was sent
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        readers: ['Test Reader 1', 'Test Reader 2']
      });
    });
    
    it('should handle sendApdu message', async () => {
      // Test data
      const request = { 
        type: 'sendApdu', 
        readerName: 'Test Reader 1', 
        apdu: [0x00, 0xA4, 0x04, 0x00] 
      };
      
      // Call the handler
      const result = messageHandler(request, {}, sendResponse);
      
      // Should return true for async response
      expect(result).toBe(true);
      
      // Wait for async operations to complete
      await new Promise(process.nextTick);
      
      // Verify monitorReaderState was called with correct params
      expect(monitorReaderState).toHaveBeenCalledWith('Test Reader 1', [0x00, 0xA4, 0x04, 0x00]);
      
      // Verify response was sent
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        apdu: '01 02 03'
      });
    });
    
    it('should validate required parameters for sendApdu', async () => {
      // Missing reader name
      const missingReaderRequest = { 
        type: 'sendApdu', 
        readerName: '', 
        apdu: [0x00, 0xA4, 0x04, 0x00] 
      };
      
      messageHandler(missingReaderRequest, {}, sendResponse);
      await new Promise(process.nextTick);
      
      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Reader name not provided')
      });
      
      // Reset mock
      sendResponse.mockClear();
      
      // Missing APDU
      const missingApduRequest = { 
        type: 'sendApdu', 
        readerName: 'Test Reader 1', 
        apdu: [] 
      };
      
      messageHandler(missingApduRequest, {}, sendResponse);
      await new Promise(process.nextTick);
      
      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Apdu command is not provided.')
      });
    });
    
    it('should handle errors in listReaders', async () => {
      // Make listReaders throw an error
      (listReaders as jest.Mock).mockRejectedValueOnce(new Error('Test error'));
      
      // Call the handler
      messageHandler({ type: 'listReaders' }, {}, sendResponse);
      await new Promise(process.nextTick);
      
      // Verify error response
      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Test error')
      });
    });
    
    it('should handle errors in monitorReaderState', async () => {
      // Make monitorReaderState throw an error
      (monitorReaderState as jest.Mock).mockRejectedValueOnce(new Error('Card error'));
      
      // Call the handler
      const request = { 
        type: 'sendApdu', 
        readerName: 'Test Reader 1', 
        apdu: [0x00, 0xA4, 0x04, 0x00] 
      };
      
      messageHandler(request, {}, sendResponse);
      await new Promise(process.nextTick);
      
      // Verify error response
      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Card error')
      });
    });
    
    it('should handle unknown message types', async () => {
      // Call with unknown message type
      messageHandler({ type: 'unknownType' }, {}, sendResponse);
      await new Promise(process.nextTick);
      
      // Verify error response
      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Unknown request type.'
      });
    });
  });
  
  describe('External message handling', () => {
    it('should handle external listReaders message', async () => {
      // Call the external handler
      const result = externalMessageHandler({ type: 'listReaders' }, {}, sendResponse);
      
      // Should return true for async response
      expect(result).toBe(true);
      
      // Wait for async operations to complete
      await new Promise(process.nextTick);
      
      // Verify listReaders was called
      expect(listReaders).toHaveBeenCalled();
      
      // Verify response was sent
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        readers: ['Test Reader 1', 'Test Reader 2']
      });
    });
    
    it('should handle external sendApdu message', async () => {
      // Test data
      const request = { 
        type: 'sendApdu', 
        readerName: 'Test Reader 1', 
        apdu: [0x00, 0xA4, 0x04, 0x00] 
      };
      
      // Call the handler
      const result = externalMessageHandler(request, {}, sendResponse);
      
      // Should return true for async response
      expect(result).toBe(true);
      
      // Wait for async operations to complete
      await new Promise(process.nextTick);
      
      // Verify monitorReaderState was called with correct params
      expect(monitorReaderState).toHaveBeenCalledWith('Test Reader 1', [0x00, 0xA4, 0x04, 0x00]);
      
      // Verify response was sent
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        apdu: '01 02 03'
      });
    });
  });
});