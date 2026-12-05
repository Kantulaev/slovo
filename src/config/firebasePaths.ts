/** Centralized Firestore collection paths — avoids scattered string literals across services. */
export const FIRESTORE_COLLECTIONS = {
  USERS: 'users',
  CUSTOM_FLASHCARDS: 'customFlashcards',
  PUBLIC_PROFILES: 'publicProfiles',
  FRIEND_REQUESTS: 'friendRequests',
  HEALTHCHECK: 'test',
} as const;
