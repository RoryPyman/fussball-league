import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export async function firebaseIdentity(token, project, keySet = keys) {
  const { payload } = await jwtVerify(token, keySet, {
    algorithms: ["RS256"],
    audience: project,
    issuer: "https://securetoken.google.com/" + project,
    requiredClaims: ["sub", "iat", "exp", "auth_time"],
  });
  const now = Date.now() / 1000;
  const provider = payload.firebase?.sign_in_provider;
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const emailVerified = payload.email_verified === true;
  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.sub.length > 128 ||
    payload.iat > now ||
    typeof payload.auth_time !== "number" ||
    payload.auth_time > now ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+$/.test(email) ||
    (provider !== "password" && (provider !== "google.com" || !emailVerified))
  )
    return null;
  return {
    user: "firebase:" + payload.sub,
    email,
    emailVerified,
  };
}
