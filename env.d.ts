declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ADMIN_EMAIL?: string;
    INVITED_EMAIL?: string;
    LOCAL_PREVIEW?: string;
  }
}
