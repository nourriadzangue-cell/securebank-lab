export interface AuthContext {
  userId: string;
  sessionId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  roles: string[];
  permissions: ReadonlySet<string>;
}
