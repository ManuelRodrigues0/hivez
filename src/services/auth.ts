import { auth, googleProvider } from "../firebase/firebase";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";

import { createUserDocument } from "./user";
import { recordSignIn } from "./signInHistory";

export async function signup(email: string, password: string) {
  const result = await createUserWithEmailAndPassword(auth, email, password);

  await createUserDocument(result.user);
  void recordSignIn(result.user, "Email and password · account created");

  return result;
}

export async function login(email: string, password: string) {
  const result = await signInWithEmailAndPassword(auth, email, password);
  void recordSignIn(result.user, "Email and password");
  return result;
}

export async function googleLogin() {
  const result = await signInWithPopup(auth, googleProvider);

  await createUserDocument(result.user);
  void recordSignIn(result.user, "Google");

  return result;
}

export async function logout() {
  return signOut(auth);
}
