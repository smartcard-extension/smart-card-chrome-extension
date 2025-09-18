import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Popup from '../../src/Popup';

// Mock chrome.runtime.sendMessage with a proper Promise implementation
const mockSendMessage = jest.fn();
global.chrome = {
  runtime: {
    sendMessage: mockSendMessage
  }
} as any;

describe('Popup Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default implementation for successful responses
    mockSendMessage.mockImplementation((message) => {
      if (message.type === 'listReaders') {
        // Return a Promise that resolves with the response object
        return Promise.resolve({
          success: true,
          readers: ['Reader 1', 'Reader 2']
        });
      }
      
      if (message.type === 'sendApdu') {
        return Promise.resolve({
          success: true,
          apdu: '90 00'
        });
      }
      
      return Promise.resolve({ success: false, error: 'Unknown message type' });
    });
  });
  
  it('renders the main UI elements', () => {
    render(<Popup />);
    
    // Check that main UI elements are rendered
    expect(screen.getByText('Smart Card Extension')).toBeInTheDocument();
    expect(screen.getByLabelText(/Select Reader:/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Select PIV Slot:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send apdu/i })).toBeInTheDocument();
    expect(screen.getByText(/Response APDU:/)).toBeInTheDocument();
  });

  it('fetches reader list on mount', () => {
    render(<Popup />);
    
    // Check that chrome.runtime.sendMessage was called with correct parameters
    expect(mockSendMessage).toHaveBeenCalledWith(
      { type: 'listReaders' }
    );
  });

  it('shows readers when available', async () => {
    render(<Popup />);
    
    // Wait for readers to be displayed in the select element
    await waitFor(() => {
      // First find the select element
      const select = screen.getByLabelText(/Select Reader:/i);
      // Then find all options within that select
      const options = Array.from(select.querySelectorAll('option'));
      
      // Check we have two options with the expected content
      expect(options).toHaveLength(2);
      expect(options[0].textContent).toBe('Reader 1');
      expect(options[1].textContent).toBe('Reader 2');
    });
    
    // Check that reader select is no longer disabled
    const select = screen.getByLabelText(/Select Reader:/);
    expect(select).not.toBeDisabled();
  });
  
  it('shows error message when no readers are available', async () => {
    // Override the mock for this specific test
    mockSendMessage.mockImplementation(() => {
      return Promise.resolve({ success: true, readers: [] });
    });
    
    render(<Popup />);
    
    // Wait for error message to appear
    await waitFor(() => {
      expect(screen.getByText(/Error:.*No readers available/)).toBeInTheDocument();
    });
  });

  it('sends APDU when button is clicked', async () => {
    render(<Popup />);
    
    // Wait for readers to load and button to be enabled
    await waitFor(() => {
      const select = screen.getByLabelText(/Select Reader:/i);
      const options = Array.from(select.querySelectorAll('option'));
      expect(options[0].textContent).toBe('Reader 1');
      
      const button = screen.getByRole('button', { name: /Send apdu/i });
      expect(button).not.toBeDisabled();
    });
    
    // Reset the mock to track new calls
    mockSendMessage.mockClear();
    
    // Click send button
    const sendButton = screen.getByRole('button', { name: /Send apdu/i });
    fireEvent.click(sendButton);
    
    // Wait for response to be displayed
    await waitFor(() => {
      const responseTextbox = screen.getByRole('textbox');
      expect(responseTextbox).toHaveValue('90 00');
    });
    
    // Verify APDU was sent with correct parameters
    expect(mockSendMessage).toHaveBeenCalledWith(
      {
        type: 'sendApdu',
        readerName: 'Reader 1',
        apdu: [0x00, 0xCB, 0x3F, 0xFF, 0x05, 0x5C, 0x03, 0x5F, 0xC1, 0x05] // Default PIV Authentication
      }
    );
  });
});