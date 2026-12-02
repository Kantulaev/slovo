/** Centralized Firestore collection paths — avoids scattered string literals across services. */
export const FIRESTORE_COLLECTIONS = {
  USERS: 'users',
  PUBLIC_PROFILES: 'publicProfiles',
  FRIEND_REQUESTS: 'friendRequests',
  HEALTHCHECK: 'test',
} as const;
