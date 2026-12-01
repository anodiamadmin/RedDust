import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { Platform } from "react-native";
import { IOS_CLIENT_ID, WEB_CLIENT_ID } from "../../config/endpoints";
import { exchangeGoogleIdToken, type SessionResponse } from "./authApi";
import { getInstallationId } from "./installationId";

let configured = false;
function configureOnce(): void {
  if (configured) return;
  if (Platform.OS === "ios" && !IOS_CLIENT_ID) {
    throw new Error("GOOGLE_IOS_CLIENT_ID_MISSING");
  }
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    offlineAccess: false,
    ...(Platform.OS === "ios" ? { iosClientId: IOS_CLIENT_ID } : {}),
  });
  configured = true;
}

export async function performGoogleLogin(): Promise<SessionResponse | null> {
  const platform = Platform.OS;
  if (platform !== "android" && platform !== "ios") {
    throw new Error("NATIVE_LOGIN_ONLY");
  }
  configureOnce();
  if (platform === "android") await GoogleSignin.hasPlayServices();
  const outcome = await GoogleSignin.signIn();
  if (outcome.type !== "success") return null; // cancelled: no Auth API call
  const idToken = outcome.data.idToken;
  if (!idToken) throw new Error("GOOGLE_ID_TOKEN_MISSING");
  return exchangeGoogleIdToken(idToken, await getInstallationId(), platform);
}
