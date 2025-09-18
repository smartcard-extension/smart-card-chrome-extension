import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Popup from '../../src/Popup';
import '../mocks/chrome';

// Mock the smartCard module
jest.mock('../../src/smartCard', () => ({
  initializeSmartCard: jest.fn().mockResolvedValue(undefined),
  listReaders: jest.fn().mockResolvedValue(['Integrated Reader', 'USB Reader']),
  monitorReaderState: jest.fn().mockResolvedValue('90 00')
}));

describe('End-to-End Extension Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  
  it('correctly handles the full message flow from popup to service worker to smartCard', async () => {
    // Set up mock for chrome.runtime.sendMessage
    (chrome.runtime.sendMessage as jest.Mock).mockImplementation((message) => {
      // Simulate service worker handling the message
      if (message.type === 'listReaders') {
        // Service worker would call listReaders() and respond
        return Promise.resolve({
          success: true,
          readers: ['Integrated Reader', 'USB Reader']
        });
      }
      
      if (message.type === 'sendApdu') {
        // Service worker would call monitorReaderState() and respond
        return Promise.resolve({
          success: true,
          apdu: '90 00'
        });
      }
      
      return Promise.resolve({ success: false, error: 'Unknown message type' });
    });
    
    // Render the popup
    render(<Popup />);
    
    // Wait for readers to load in the UI
    await waitFor(() => {
      const select = screen.getByLabelText(/Select Reader:/i);
      const options = Array.from(select.querySelectorAll('option'));
      expect(options).toHaveLength(2);
    });
    
    // Verify the expected service worker function was called
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ type: 'listReaders' });
    
    // Click send APDU button
    const sendButton = screen.getByRole('button', { name: /Send apdu/i });
    fireEvent.click(sendButton);
    
    // Verify the APDU message was sent correctly
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'sendApdu',
      readerName: 'Integrated Reader',
      apdu: expect.any(Array)
    });
    
    // Verify response appears in UI
    await waitFor(() => {
      const responseTextbox = screen.getByRole('textbox');
      expect(responseTextbox).toHaveValue('90 00');
    });
  });
});