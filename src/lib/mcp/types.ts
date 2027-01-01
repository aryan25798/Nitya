export type McpDomain =
  | 'scripture'
  | 'personal_library'
  | 'panchang'
  | 'japamala'
  | 'puja'
  | 'reminder';

export interface ActorContext {
  actorType: 'guest' | 'user' | 'admin' | 'system';
  userId?: string;
  adminId?: string;
  guestSessionId?: string;
  correlationId: string;
}

export interface McpToolMetadata {
  name: string;
  domain: McpDomain;
  description: string;
  requiresAuth: boolean;
  isMutating: boolean;
  jsonSchema: Record<string, unknown>;
}
