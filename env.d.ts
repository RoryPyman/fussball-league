declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ADMIN_EMAIL?: string;
    INVITED_EMAIL?: string;
    FIREBASE_PROJECT_ID?: string;
    FIREBASE_API_KEY?: string;
    FIREBASE_APP_ID?: string;
    LOCAL_PREVIEW?: string;
  }
}
