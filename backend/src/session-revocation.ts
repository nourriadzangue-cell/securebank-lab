export function revokeSession(session: { destroy(callback: (error?: unknown) => void): unknown }) {
  return new Promise<void>((resolve, reject) => {
    session.destroy(error => error ? reject(error) : resolve());
  });
}
