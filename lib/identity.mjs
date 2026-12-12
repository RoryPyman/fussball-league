import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export async function verifiedIdentity(token, project, keySet = keys) {
  const { payload } = await jwtVerify(token, keySet, {
    algorithms: ["RS256"],
    audience: project,
    issuer: "https://securetoken.google.com/" + project,
    requiredClaims: ["sub", "iat", "exp", "auth_time"],
  });
  const now = Date.now() / 1000;
  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.sub.length > 128 ||
    payload.iat > now ||
    typeof payload.auth_time !== "number" ||
    payload.auth_time > now ||
    payload.email_verified !== true ||
    typeof payload.email !== "string" ||
    !payload.email.trim() ||
    !["google.com", "password"].includes(payload.firebase?.sign_in_provider)
  )
    return null;
  return {
    user: "firebase:" + payload.sub,
    email: payload.email.trim().toLowerCase(),
  };
}
