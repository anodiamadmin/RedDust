// src/features/auth/installationId.ts
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const INSTALL_KEY = "reddust.installation-id.v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
let pending: Promise<string> | undefined;

async function loadOrCreate(): Promise<string> {
  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error("INSTALLATION_STORAGE_UNAVAILABLE");
  }
  const current = await SecureStore.getItemAsync(INSTALL_KEY);
  if (current !== null) {
    if (current.length !== 36 || !UUID.test(current)) {
      throw new Error("INSTALLATION_ID_INVALID");
    }
    return current;
  }
  const generated = Crypto.randomUUID().toLowerCase();
  if (generated.length !== 36 || !UUID.test(generated)) {
    throw new Error("INSTALLATION_ID_INVALID");
  }
  await SecureStore.setItemAsync(INSTALL_KEY, generated);
  return generated;
}

export function getInstallationId(): Promise<string> {
  if (!pending) {
    pending = loadOrCreate().finally(() => {
      pending = undefined;
    });
  }
  return pending;
}

// TEMPORARY TEST - remove after verification.
// export async function checkInstallationId() {
//   const [a, b] = await Promise.all([getInstallationId(), getInstallationId()]);
//   if (a !== b || a.length !== 36 || !UUID.test(a)) {
//     throw new Error("INSTALLATION_ID_TEST_FAILED");
//   }
//   console.log("Installation ID check: PASS");
//   return a; // Inspect locally in debugger only.
// }
