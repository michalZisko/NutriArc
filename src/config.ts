// App configuration
// Set to 'dev' for testing AI features without API key
// Set to 'prod' for production mode (requires API key)

export type AppMode = "dev" | "prod";

// ============================================
// CHANGE THIS TO 'dev' FOR TESTING
// ============================================
export const APP_MODE: AppMode = "prod";

export const APP_VERSION = "1.5.5";

export function isDevMode(): boolean {
    return APP_MODE === "dev";
}

export function getDisplayVersion(): string {
    if (isDevMode()) {
        return "DEV";
    }
    return APP_VERSION;
}
