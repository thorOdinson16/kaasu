import "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    /** connection string of the throwaway test database, or null when none is available */
    dbUrl: string | null;
  }
}
