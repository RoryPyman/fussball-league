import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { verifiedIdentity } from "./lib/identity.mjs";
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
  return verifiedIdentity(token, project, publicKey);
}
test("Verified email and Google accounts resolve to the same league email", async () => {
  for (const provider of ["google.com", "password"]) {
    assert.deepEqual(
      await check({ firebase: { sign_in_provider: provider } }),
      { email: "member@example.test", user: "firebase:member" },
    );
  }
});
test("Only verified addresses from enabled sign-in methods are accepted", async () => {
  assert.equal(await check({ email_verified: false }), null);
  assert.equal(
    await check({ firebase: { sign_in_provider: "anonymous" } }),
    null,
  );
});
