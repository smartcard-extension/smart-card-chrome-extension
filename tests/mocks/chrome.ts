type MessageListener = (
  message: unknown, 
  sender: unknown, 
  sendResponse: (response?: unknown) => void
) => boolean | void;

type ConnectListener = (port: unknown) => void;

const listeners = {
  message: [] as MessageListener[],
  externalMessage: [] as MessageListener[],
  connect: [] as ConnectListener[],
};

global.chrome = {
  runtime: {
    sendMessage: jest.fn(),
    onMessage: {
      addListener: jest.fn((listener: MessageListener) => {
        listeners.message.push(listener);
      }),
      removeListener: jest.fn((listener: MessageListener) => {
        const index = listeners.message.indexOf(listener);
        if (index !== -1) listeners.message.splice(index, 1);
      })
    },
    onMessageExternal: {
      addListener: jest.fn((listener: MessageListener) => {
        listeners.externalMessage.push(listener);
      }),
      removeListener: jest.fn((listener: MessageListener) => {
        const index = listeners.externalMessage.indexOf(listener);
        if (index !== -1) listeners.externalMessage.splice(index, 1);
      })
    },
    onConnect: {
      addListener: jest.fn((listener: ConnectListener) => {
        listeners.connect.push(listener);
      })
    }
  }
} as any;

// Helper functions to trigger events
export const triggerMessage = (
  message: unknown, 
  sender: unknown = {}, 
  sendResponse: (response?: unknown) => void = jest.fn()
) => {
  listeners.message.forEach(listener => listener(message, sender, sendResponse));
  return sendResponse;
};

export const triggerExternalMessage = (
  message: unknown, 
  sender: unknown = {}, 
  sendResponse: (response?: unknown) => void = jest.fn()
) => {
  listeners.externalMessage.forEach(listener => listener(message, sender, sendResponse));
  return sendResponse;
};

// Reset all listeners
export const resetListeners = () => {
  listeners.message.length = 0;
  listeners.externalMessage.length = 0;
  listeners.connect.length = 0;
};