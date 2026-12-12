"use client";
import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { ArrowRight, MailCheck } from "lucide-react";

let auth, ready;
function connect(config) {
  if (!ready) {
    auth = getAuth(initializeApp(config));
    ready = setPersistence(auth, browserSessionPersistence).then(() =>
      auth.authStateReady(),
    );
  }
  return ready;
}
export async function leagueFetch(options) {
  const headers = new Headers(options.headers);
  if (auth?.currentUser?.emailVerified) {
    try {
      headers.set("X-League-Auth", await auth.currentUser.getIdToken());
    } catch {
      await signOut(auth);
      location.replace("/");
      throw Error();
    }
  }
  return fetch("/api/games", { ...options, headers });
}
export async function logout(e) {
  e.preventDefault();
  try {
    await signOut(auth);
  } finally {
    location.replace("/");
  }
}
const errors = {
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/popup-blocked": "Allow pop-ups to sign in with Google.",
  "auth/too-many-requests": "Please wait a few minutes before trying again.",
  "auth/network-request-failed": "Check your connection and try again.",
  "auth/weak-password": "Use a password with at least 15 characters.",
  "auth/password-does-not-meet-requirements": "Use a password with at least 15 characters.",
  "auth/email-already-in-use": "Try signing in or resetting your password.",
  "auth/invalid-email": "Check your email address.",
  "auth/invalid-credential": "Check your email and password.",
};
export function Login({ config, refresh }) {
  const [mode, change] = useState("login"),
    [email, address] = useState(""),
    [password, secret] = useState(""),
    [message, tell] = useState(""),
    [busy, wait] = useState(false),
    [active, enable] = useState(false);
  const signup = mode === "register",
    reset = mode === "reset",
    verify = mode === "verify";
  function switchTo(next) {
    change(next);
    secret("");
    tell("");
  }
  useEffect(() => {
    if (!config) return;
    let mounted = true;
    connect(config)
      .then(() => {
        if (!mounted) return;
        enable(true);
        if (auth.currentUser?.emailVerified) refresh();
        else if (auth.currentUser) {
          address(auth.currentUser.email);
          change("verify");
        }
      })
      .catch(() =>
        tell("Email sign-in is unavailable. Try ChatGPT."),
      );
    return () => {
      mounted = false;
    };
  }, [config?.projectId]);
  async function run(action) {
    wait(true);
    tell("");
    try {
      if (action === "back") {
        await signOut(auth);
        switchTo("login");
        return;
      }
      if (action === "reset") {
        await sendPasswordResetEmail(auth, email.trim()).catch((e) => {
          if (e.code !== "auth/user-not-found") throw e;
        });
        switchTo("login");
        tell(
          "If you have a password account, check your inbox for a reset link.",
        );
        return;
      }
      if (action === "check") {
        await auth.currentUser.reload();
        if (!auth.currentUser.emailVerified) {
          tell("Open the verification link in your inbox first.");
          return;
        }
        await auth.currentUser.getIdToken(true);
      } else if (action !== "resend") {
        if (action === "google")
          await signInWithPopup(auth, new GoogleAuthProvider());
        else
          await (
            signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword
          )(auth, email.trim(), password);
      }
      if (!auth.currentUser.emailVerified) {
        address(auth.currentUser.email);
        switchTo("verify");
        if (action === "register" || action === "resend") {
          await sendEmailVerification(auth.currentUser);
          tell("Verification email sent.");
        }
        return;
      }
      secret("");
      if ((await refresh()) !== "guest") return;
      tell("Couldn’t confirm your account. Please try signing in again.");
    } catch (e) {
      tell(errors[e.code] || "Couldn’t complete that step. Please try again.");
    } finally {
      wait(false);
    }
  }
  const chat = (
    <a
      className={config ? "provider" : "primary"}
      href="/signin-with-chatgpt?return_to=%2F"
      target="_top"
    >
      Sign in with ChatGPT
    </a>
  );
  if (!config) return chat;
  return (
    <div className="login">
      {verify ? (
        <>
          <strong>
            <MailCheck size={18} /> Verify your email
          </strong>
          <p>Open the link sent to {email}, then come back here.</p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => run("check")}
          >
            I’ve verified my email
          </button>
          <div>
            <button disabled={busy} onClick={() => run("resend")}>
              Resend email
            </button>
            <button disabled={busy} onClick={() => run("back")}>
              Use another account
            </button>
          </div>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(mode);
            }}
          >
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => address(e.target.value)}
              />
            </label>
            {!reset && (
              <label>
                Password
                <input
                  type="password"
                  autoComplete={signup ? "new-password" : "current-password"}
                  required
                  minLength={signup ? 15 : 1}
                  placeholder={signup ? "At least 15 characters" : ""}
                  value={password}
                  onChange={(e) => secret(e.target.value)}
                />
              </label>
            )}
            <button className="primary" disabled={!active || busy}>
              {busy
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : reset
                    ? "Send reset link"
                    : "Sign in"}{" "}
              <ArrowRight size={17} />
            </button>
          </form>
          <div>
            {signup || reset ? (
              <button disabled={busy} onClick={() => switchTo("login")}>
                Back to sign in
              </button>
            ) : (
              <>
                <button disabled={busy} onClick={() => switchTo("register")}>
                  Create account
                </button>
                <button disabled={busy} onClick={() => switchTo("reset")}>
                  Forgot password?
                </button>
              </>
            )}
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {!verify && (
        <>
          <span>or</span>
          {config.googleSignIn && (
            <button
              className="provider"
              disabled={!active || busy}
              onClick={() => run("google")}
            >
              Sign in with Google
            </button>
          )}
          {chat}
        </>
      )}
    </div>
  );
}
