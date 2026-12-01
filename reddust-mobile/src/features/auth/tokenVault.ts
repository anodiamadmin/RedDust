import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "reddust.refresh-token.v1";
async function requireVault(): Promise<void> {
  if (Platform.OS !== "android" && Platform.OS !== "ios") {
    throw new Error("NATIVE_VAULT_ONLY");
  }
  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error("SECURE_STORAGE_UNAVAILABLE");
  }
}
export async function readRefreshToken(): Promise<string | null> {
  await requireVault();
  return SecureStore.getItemAsync(KEY);
}
export async function writeRefreshToken(token: string): Promise<void> {
  await requireVault();
  if (!token || /\s/.test(token) || token.length > 512) {
    throw new Error("INVALID_REFRESH_CREDENTIAL");
  }
  await SecureStore.setItemAsync(KEY, token);
  if ((await SecureStore.getItemAsync(KEY)) !== token) {
    throw new Error("REFRESH_WRITE_UNVERIFIED");
  }
}
export async function deleteRefreshToken(): Promise<void> {
  await requireVault();
  await SecureStore.deleteItemAsync(KEY);
  if ((await SecureStore.getItemAsync(KEY)) !== null) {
    throw new Error("REFRESH_DELETE_UNVERIFIED");
  }
}
