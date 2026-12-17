// Fusionnez avec votre déclaration existante : ne dupliquez pas requestId / auth.
declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: { userId: string; sessionId: string; role: string };
    }
  }
}
export {};
