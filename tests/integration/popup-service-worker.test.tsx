import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Popup from '../../src/Popup';
import '../mocks/chrome';  // Import the shared chrome mock

// Define message types to match your application
interface ListReadersMessage {
  type: 'listReaders';
}

interface SendApduMessage {
  type: 'sendApdu';
  readerName: string;
  apdu: number[];
}

type ChromeMessage = ListReadersMessage | SendApduMessage;

// Create a spy on chrome.runtime.sendMessage with proper typing
const sendMessageSpy = jest.spyOn(chrome.runtime, 'sendMessage');


describe('Popup to Service Worker Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  it('sends correct message to service worker when requesting readers', async () => {
    // Use type assertion to make TypeScript happy with our mock implementation
    sendMessageSpy.mockImplementation((message: any) => {
      // Here we can safely cast message to ChromeMessage since we control what's passed in the test
      const typedMessage = message as ChromeMessage;
      
      if (typedMessage.type === 'listReaders') {
        return Promise.resolve({
          success: true,
          readers: ['Integrated Card Reader', 'USB CCID Reader']
        });
      }
      return Promise.resolve({ success: false });
    });
    
    render(<Popup />);
    
    // Verify the message was sent with correct format
    expect(sendMessageSpy).toHaveBeenCalledWith({ type: 'listReaders' });
    
    // Verify UI was updated with the response
    await waitFor(() => {
      const select = screen.getByLabelText(/Select Reader:/i);
      const options = Array.from(select.querySelectorAll('option'));
      expect(options).toHaveLength(2);
      expect(options[0].textContent).toBe('Integrated Card Reader');
      expect(options[1].textContent).toBe('USB CCID Reader');
    });
  });
  
  it('sends correct APDU message when user clicks Send APDU', async () => {
    // Mock responses with type assertion
    sendMessageSpy.mockImplementation((message: any) => {
      const typedMessage = message as ChromeMessage;
      
      if (typedMessage.type === 'listReaders') {
        return Promise.resolve({
          success: true,
          readers: ['Test Reader']
        });
      }
      if (typedMessage.type === 'sendApdu') {
        return Promise.resolve({
          success: true,
          apdu: '90 00'
        });
      }
      return Promise.resolve({ success: false });
    });
    
    render(<Popup />);
    
    // Wait for readers to load
    await waitFor(() => {
      const select = screen.getByLabelText(/Select Reader:/i);
      expect(select).not.toBeDisabled();
    });
    
    // Reset spy to only track APDU request
    sendMessageSpy.mockClear();
    
    // Click send button
    const sendButton = screen.getByRole('button', { name: /Send apdu/i });
    fireEvent.click(sendButton);
    
    // Verify correct message was sent to service worker
    expect(sendMessageSpy).toHaveBeenCalledWith({
      type: 'sendApdu',
      readerName: 'Test Reader',
      apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05]  // PIV Authentication
    });
    
    // Verify response was displayed correctly
    await waitFor(() => {
      const responseTextbox = screen.getByRole('textbox');
      expect(responseTextbox).toHaveValue('90 00');
    });
  });
  
  it('handles error responses correctly', async () => {
    // Mock error response
    sendMessageSpy.mockImplementation(() => {
      return Promise.resolve({
        success: false,
        error: 'No card readers found'
      });
    });
    
    render(<Popup />);
    
    // Verify error is displayed
    await waitFor(() => {
      expect(screen.getByText(/Error: No card readers found/i)).toBeInTheDocument();
    });
  });
});