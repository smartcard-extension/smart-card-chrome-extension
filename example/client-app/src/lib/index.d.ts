export interface ProtocolHandlerInterface {
    sendMessageToServer(message: any): Promise<void>;
    registerReceiveCallback(callback: (message: any) => void): void;
}
export declare class SmartCardAPIClient {
    private extensionId;
    private protocolHandler?;
    constructor(extensionId: string, protocolHandler?: ProtocolHandlerInterface);
    setProtocolHandler(handler: ProtocolHandlerInterface): void;
    private handleServerMessage;
    sendToServer(message: any): Promise<void>;
    listReaders(): Promise<string[]>;
    sendApdu(readerName: string, apdu: number[] | string): Promise<string>;
    private sendMessage;
}
