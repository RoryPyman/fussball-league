import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { firebaseIdentity } from "./lib/identity.mjs";
const project = "test-league";
const { privateKey, publicKey } = await generateKeyPair("RS256");
async function check(fields) {
  const token = await new SignJWT({
    email: "Member@example.test",
    email_verified: true,
    auth_time: Math.floor(Date.now() / 1000),
    firebase: { sign_in_provider: "password" },
    ...fields,
  })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .setIssuer("https://securetoken.google.com/" + project)
    .setSubject("member")
    .setAudience(project)
    .sign(privateKey);
  return firebaseIdentity(token, project, publicKey);
}
test("Verified email and Google accounts resolve to the same league email", async () => {
  for (const provider of ["google.com", "password"]) {
    assert.deepEqual(
      await check({ firebase: { sign_in_provider: provider } }),
      { email: "member@example.test", user: "firebase:member", emailVerified: true },
    );
  }
});
test("Password accounts can sign in before verifying their address", async () => {
  assert.deepEqual(await check({ email_verified: false }), {
    email: "member@example.test", user: "firebase:member", emailVerified: false,
  });
  assert.equal((await check({ email_verified: undefined })).emailVerified, false);
});
test("Other sign-in methods require a supported provider and verified address", async () => {
  assert.equal(await check({ email_verified: false, firebase: { sign_in_provider: "google.com" } }), null);
  assert.equal(
    await check({ firebase: { sign_in_provider: "anonymous" } }),
    null,
  );
});
