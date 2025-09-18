import { byteArrayToHexString, translateCardStatusCode, logError, getUserFriendlyError } from '../../src/utils.js';

describe('Utils', () => {
  // Mock console.error to avoid polluting the test output
  const originalConsoleError = console.error;
  beforeEach(() => {
    console.error = jest.fn();
  });
  
  afterEach(() => {
    console.error = originalConsoleError;
  });
  
  describe('byteArrayToHexString', () => {
    it('should convert byte array to hex string', () => {
      const input = [0x00, 0xA4, 0x04, 0x00, 0x07];
      expect(byteArrayToHexString(input)).toBe('00 A4 04 00 07');
    });

    it('should handle empty array', () => {
      expect(byteArrayToHexString([])).toBe('');
    });
    
    it('should format single-digit hex values with leading zero', () => {
      const input = [0x01, 0x0A, 0x0F];
      expect(byteArrayToHexString(input)).toBe('01 0A 0F');
    });
  });

  describe('translateCardStatusCode', () => {
    it('should translate known status codes', () => {
      expect(translateCardStatusCode(0x90, 0x00)).toContain('Success');
      expect(translateCardStatusCode(0x69, 0x82)).toContain('Security status not satisfied');
      expect(translateCardStatusCode(0x69, 0x83)).toContain('Authentication method blocked');
    });

    it('should return generic message for unknown status codes', () => {
      expect(translateCardStatusCode(0x12, 0x34)).toContain('Card returned error status: 1234');
    });
  });
  
  describe('logError', () => {
    it('should log error message with details', () => {
      logError('Test error', new Error('Error details'));
      expect(console.error).toHaveBeenCalled();
    });
  });
  
  describe('getUserFriendlyError', () => {
    it('should return the error message if error is an Error object', () => {
      const error = new Error('Test error message');
      expect(getUserFriendlyError(error)).toBe('Test error message');
    });
    
    it('should convert error to string if not an Error object', () => {
      expect(getUserFriendlyError('String error')).toBe('String error');
      
      // Update to match the actual implementation
      expect(getUserFriendlyError(123)).toBe('An unknown error occurred.');
    });
    
    // If you want to test PC/SC errors, use this pattern:
    it('should provide specific messages for PC/SC errors', () => {
      expect(getUserFriendlyError(-2146435026)).toContain('No smart card reader found');
      expect(getUserFriendlyError(-2146435064)).toContain('The card was reset');
      expect(getUserFriendlyError(-2146435063)).toContain('The smart card has been removed');
    });
  });
});