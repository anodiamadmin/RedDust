// RedDust Step 19D.8.11 — original implementation (inactive reference).
// Each original line is line-commented to preserve nested block comments.
// import { useRef, useState } from "react";
// import { Button, PermissionsAndroid, Platform, Text, View } from "react-native";
//
// import InCallManager from "react-native-incall-manager";
//
// import {
//   mediaDevices,
//   MediaStream,
//   RTCPeerConnection,
//   RTCSessionDescription,
// } from "react-native-webrtc";
//
// import { GATEWAY_BASE } from "@/config/endpoints";
//
// /*
//  * react-native-webrtc@124.x has a TypeScript typing issue where
//  * RTCPeerConnection's event methods are not exposed correctly.
//  *
//  * The methods exist at runtime, so we define only the event API
//  * that RedDust currently needs.
//  */
// type WebRTCTrackEvent = {
//   streams: MediaStream[];
//
//   track?: {
//     kind?: string;
//     id?: string;
//   };
// };
//
// interface WebRTCPeerConnectionEventTarget {
//   addEventListener(
//     type:
//       | "iceconnectionstatechange"
//       | "connectionstatechange"
//       | "icegatheringstatechange",
//     listener: () => void,
//   ): void;
//
//   addEventListener(
//     type: "track",
//     listener: (event: WebRTCTrackEvent) => void,
//   ): void;
//
//   removeEventListener(
//     type: "icegatheringstatechange",
//     listener: () => void,
//   ): void;
// }
//
// export default function HomeScreen() {
//   const [status, setStatus] = useState("Microphone not started");
//
//   const [stream, setStream] = useState<MediaStream | null>(null);
//
//   const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
//
//   const remoteStreamRef = useRef<MediaStream | null>(null);
//
//   const [speakerOn, setSpeakerOn] = useState(true);
//
//   /*
//    * Step 19A — toggle the WebRTC call audio
//    * between the loudspeaker and the earpiece.
//    */
//   const toggleSpeakerRoute = () => {
//     const nextSpeakerOn = !speakerOn;
//
//     InCallManager.setForceSpeakerphoneOn(nextSpeakerOn);
//
//     setSpeakerOn(nextSpeakerOn);
//
//     console.log("Audio output:", nextSpeakerOn ? "LOUDSPEAKER" : "EARPIECE");
//
//     setStatus(
//       nextSpeakerOn ? "Audio output: Loudspeaker" : "Audio output: Earpiece",
//     );
//   };
//
//   /*
//    * Request microphone permission.
//    *
//    * Android:
//    * Explicitly requests RECORD_AUDIO.
//    *
//    * iOS:
//    * getUserMedia() triggers the native iOS
//    * microphone permission dialog.
//    *
//    * NSMicrophoneUsageDescription must already
//    * exist in app.json / Info.plist.
//    */
//   const requestMicrophonePermission = async () => {
//     if (Platform.OS === "android") {
//       const result = await PermissionsAndroid.request(
//         PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
//         {
//           title: "Microphone Permission",
//
//           message:
//             "RedDust needs microphone access for real-time voice conversations.",
//
//           buttonPositive: "Allow",
//
//           buttonNegative: "Cancel",
//         },
//       );
//
//       return result === PermissionsAndroid.RESULTS.GRANTED;
//     }
//
//     if (Platform.OS === "ios") {
//       return true;
//     }
//
//     return false;
//   };
//
//   /*
//    * Step 11 + Step 16
//    *
//    * Create the RTCPeerConnection and install
//    * WebRTC state monitoring.
//    */
//   const createPeerConnection = () => {
//     const turnUsername = process.env.EXPO_PUBLIC_TURN_USERNAME;
//     const turnCredential = process.env.EXPO_PUBLIC_TURN_CREDENTIAL;
//
//     const pc = new RTCPeerConnection({
//       iceServers: [
//         {
//           urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_1 as string,
//         },
//         {
//           urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_2 as string,
//           username: turnUsername,
//           credential: turnCredential,
//         },
//         {
//           urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_3 as string,
//           username: turnUsername,
//           credential: turnCredential,
//         },
//         {
//           urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_4 as string,
//           username: turnUsername,
//           credential: turnCredential,
//         },
//         {
//           urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_5 as string,
//           username: turnUsername,
//           credential: turnCredential,
//         },
//       ],
//     });
//
//     /*
//      * TypeScript adapter for the event methods that
//      * react-native-webrtc provides at runtime.
//      */
//     const eventPc = pc as unknown as WebRTCPeerConnectionEventTarget;
//
//     peerConnectionRef.current = pc;
//
//     console.log("RTCPeerConnection created");
//
//     /*
//      * Step 16 — initial states.
//      *
//      * Event handlers only fire when the state changes,
//      * so log the starting values explicitly.
//      */
//     console.log("Initial ICE connection state:", pc.iceConnectionState);
//
//     console.log("Initial PeerConnection state:", pc.connectionState);
//
//     /*
//      * Step 16 — monitor ICE connectivity.
//      *
//      * This tells us whether the phone and
//      * FastAPI/aiortc gateway can find a working
//      * network path.
//      */
//     eventPc.addEventListener("iceconnectionstatechange", () => {
//       console.log("ICE:", pc.iceConnectionState);
//
//       if (pc.iceConnectionState === "checking") {
//         setStatus("WebRTC ICE connection checking...");
//       }
//
//       if (
//         pc.iceConnectionState === "connected" ||
//         pc.iceConnectionState === "completed"
//       ) {
//         setStatus(`ICE connected: ${pc.iceConnectionState}`);
//       }
//
//       if (pc.iceConnectionState === "failed") {
//         setStatus("WebRTC ICE connection failed");
//       }
//
//       if (pc.iceConnectionState === "disconnected") {
//         setStatus("WebRTC ICE connection disconnected");
//       }
//
//       if (pc.iceConnectionState === "closed") {
//         console.log("ICE connection closed");
//       }
//     });
//
//     /*
//      * Step 16 — monitor the overall
//      * RTCPeerConnection state.
//      *
//      * Main success target:
//      *
//      * new
//      *   ↓
//      * connecting
//      *   ↓
//      * connected
//      */
//     eventPc.addEventListener("connectionstatechange", () => {
//       console.log("Connection:", pc.connectionState);
//
//       if (pc.connectionState === "connecting") {
//         setStatus("WebRTC connection establishing...");
//       }
//
//       if (pc.connectionState === "connected") {
//         setStatus("WebRTC connection connected");
//       }
//
//       if (pc.connectionState === "failed") {
//         setStatus("WebRTC connection failed");
//       }
//
//       if (pc.connectionState === "disconnected") {
//         setStatus("WebRTC connection disconnected");
//       }
//
//       if (pc.connectionState === "closed") {
//         console.log("PeerConnection closed");
//       }
//     });
//
//     /*
//      * Step 17 — receive the remote
//      * audio track from the gateway.
//      */
//     eventPc.addEventListener("track", (event) => {
//       console.log("Remote WebRTC track received");
//
//       console.log("Remote track kind:", event.track?.kind);
//
//       console.log("Remote streams:", event.streams);
//
//       const remoteStream = event.streams[0];
//
//       if (!remoteStream) {
//         console.log("Remote track arrived but no MediaStream was provided");
//
//         return;
//       }
//
//       remoteStreamRef.current = remoteStream;
//
//       const remoteAudioTracks = remoteStream.getAudioTracks();
//
//       console.log("Remote audio tracks:", remoteAudioTracks);
//
//       console.log("Remote audio track count:", remoteAudioTracks.length);
//
//       setStatus(`Remote audio received. Tracks: ${remoteAudioTracks.length}`);
//     });
//
//     return pc;
//   };
//
//   /*
//    * We are currently NOT using trickle ICE.
//    *
//    * Therefore, after setLocalDescription(),
//    * wait until ICE gathering is complete before
//    * sending the SDP offer to FastAPI.
//    */
//   const waitForIceGatheringComplete = async (pc: RTCPeerConnection) => {
//     if (pc.iceGatheringState === "complete") {
//       console.log("ICE gathering already complete");
//
//       return;
//     }
//
//     const eventPc = pc as unknown as WebRTCPeerConnectionEventTarget;
//
//     await new Promise<void>((resolve) => {
//       const checkState = () => {
//         console.log("ICE gathering state:", pc.iceGatheringState);
//
//         if (pc.iceGatheringState === "complete") {
//           eventPc.removeEventListener("icegatheringstatechange", checkState);
//
//           resolve();
//         }
//       };
//
//       eventPc.addEventListener("icegatheringstatechange", checkState);
//     });
//   };
//
//   const startMicrophone = async () => {
//     try {
//       /*
//        * Prevent multiple microphone streams /
//        * PeerConnections from repeated taps.
//        */
//       if (stream) {
//         setStatus("Microphone is already running");
//
//         return;
//       }
//
//       /*
//        * Request microphone permission.
//        */
//       const hasPermission = await requestMicrophonePermission();
//
//       if (!hasPermission) {
//         setStatus("Microphone permission denied");
//
//         return;
//       }
//
//       /*
//        * Step 19A — initialise call audio routing.
//        *
//        * RedDust defaults to the loudspeaker.
//        */
//       InCallManager.start({
//         media: "audio",
//       });
//
//       InCallManager.setForceSpeakerphoneOn(true);
//
//       setSpeakerOn(true);
//
//       console.log("Audio routing started: LOUDSPEAKER");
//
//       setStatus("Starting microphone...");
//
//       /*
//        * Capture microphone audio.
//        */
//       const localStream = await mediaDevices.getUserMedia({
//         audio: true,
//         video: false,
//       });
//
//       setStream(localStream);
//
//       /*
//        * Verify that the microphone produced
//        * an audio track.
//        */
//       const audioTracks = localStream.getAudioTracks();
//
//       console.log("Audio tracks:", audioTracks);
//
//       /*
//        * Create the WebRTC PeerConnection.
//        *
//        * Step 16 state listeners are installed
//        * inside createPeerConnection().
//        */
//       const pc = createPeerConnection();
//
//       /*
//        * Step 12 — attach the microphone
//        * track to the PeerConnection.
//        */
//       localStream.getTracks().forEach((track) => {
//         pc.addTrack(track, localStream);
//       });
//
//       console.log("Microphone track added to RTCPeerConnection");
//
//       /*
//        * Step 13 — create the WebRTC offer.
//        */
//       const offer = await pc.createOffer();
//
//       console.log("WebRTC offer created");
//
//       console.log("Offer type:", offer.type);
//
//       console.log("Initial Offer SDP:", offer.sdp);
//
//       /*
//        * Adopt the offer locally.
//        *
//        * This also begins ICE candidate gathering.
//        */
//       await pc.setLocalDescription(offer);
//
//       console.log("Local description set");
//
//       /*
//        * Because we are using one-shot HTTP
//        * signaling instead of trickle ICE,
//        * wait for all ICE candidates.
//        */
//       setStatus("Gathering ICE candidates...");
//
//       await waitForIceGatheringComplete(pc);
//
//       console.log("ICE gathering complete");
//
//       /*
//        * pc.localDescription now contains
//        * the completed offer including ICE
//        * candidates.
//        */
//       const localDescription = pc.localDescription;
//
//       if (!localDescription) {
//         throw new Error("PeerConnection has no local description");
//       }
//
//       console.log("Final local description type:", localDescription.type);
//
//       console.log("Final local SDP:", localDescription.sdp);
//
//       /*
//        * Step 16C — obtain the RedDust Gateway URL
//        * from the developer's local Expo environment.
//        *
//        * Each developer has their own:
//        *
//        * .env.local
//        *
//        * Example:
//        *
//        * EXPO_PUBLIC_GATEWAY_URL=http://192.168.1.8:8000
//        *
//        * .env.local is NOT committed to Git.
//        */
//       // const gatewayUrl = process.env.EXPO_PUBLIC_GATEWAY_URL;
//       // In the existing call function, replace the URL assignment:
//       const gatewayUrl = GATEWAY_BASE;
//
//       /*
//        * Stop immediately if the developer
//        * has not configured their local gateway URL.
//        */
//       if (!gatewayUrl) {
//         throw new Error("EXPO_PUBLIC_GATEWAY_URL is not configured");
//       }
//
//       console.log("Gateway URL:", gatewayUrl);
//
//       /*
//        * Step 14 — send the completed offer
//        * to FastAPI / aiortc.
//        */
//       setStatus("Sending WebRTC offer to gateway...");
//
//       const response = await fetch(`${gatewayUrl}/offer`, {
//         method: "POST",
//
//         headers: {
//           "Content-Type": "application/json",
//         },
//
//         body: JSON.stringify({
//           sdp: localDescription.sdp,
//           type: localDescription.type,
//         }),
//       });
//
//       /*
//        * Stop if FastAPI returns an HTTP error.
//        */
//       if (!response.ok) {
//         throw new Error(`Gateway returned HTTP ${response.status}`);
//       }
//
//       /*
//        * FastAPI returns:
//        *
//        * {
//        *   "sdp": "...",
//        *   "type": "answer"
//        * }
//        */
//       const answer = await response.json();
//
//       console.log("Gateway answer received");
//
//       console.log("Answer type:", answer.type);
//
//       console.log("Answer SDP:", answer.sdp);
//
//       /*
//        * Step 15 — apply the gateway's
//        * answer to the phone PeerConnection.
//        */
//       setStatus("Applying gateway WebRTC answer...");
//
//       await pc.setRemoteDescription(new RTCSessionDescription(answer));
//
//       console.log("Remote description set");
//
//       /*
//        * Step 15 is complete.
//        *
//        * Step 16 listeners now continue watching
//        * for:
//        *
//        * ICE: connected/completed
//        * Connection: connected
//        *
//        * Do not overwrite the status here,
//        * because one of those state events may
//        * already have updated it.
//        */
//       console.log(
//         `WebRTC signaling complete. Audio tracks: ${audioTracks.length}`,
//       );
//     } catch (error) {
//       console.error("Microphone/WebRTC error:", error);
//
//       setStatus(`Microphone/WebRTC error: ${String(error)}`);
//     }
//   };
//
//   const stopMicrophone = () => {
//     /*
//      * Stop the local microphone tracks.
//      */
//     if (stream) {
//       stream.getTracks().forEach((track) => {
//         track.stop();
//       });
//
//       setStream(null);
//     }
//
//     /*
//      * Close the current WebRTC PeerConnection.
//      */
//     if (peerConnectionRef.current) {
//       peerConnectionRef.current.close();
//
//       peerConnectionRef.current = null;
//     }
//
//     remoteStreamRef.current = null;
//
//     /*
//      * Step 19A — restore the phone's normal
//      * audio-routing state.
//      */
//     InCallManager.stop();
//
//     setSpeakerOn(true);
//
//     setStatus("Microphone and PeerConnection stopped");
//   };
//
//   return (
//     <View
//       style={{
//         flex: 1,
//         justifyContent: "center",
//         alignItems: "center",
//         padding: 24,
//         gap: 20,
//       }}
//     >
//       <Text
//         style={{
//           fontSize: 22,
//           fontWeight: "bold",
//         }}
//       >
//         RedDust WebRTC Test
//       </Text>
//
//       <Text>{status}</Text>
//
//       <Button
//         title="Start Microphone"
//         onPress={startMicrophone}
//         disabled={stream !== null}
//       />
//
//       <Button
//         title="Stop Microphone"
//         onPress={stopMicrophone}
//         disabled={stream === null}
//       />
//
//       <View
//         style={{
//           position: "absolute",
//           left: 24,
//           right: 24,
//           bottom: 32,
//         }}
//       >
//         <Button
//           title={
//             speakerOn ? "Audio Output: Loudspeaker" : "Audio Output: Earpiece"
//           }
//           onPress={toggleSpeakerRoute}
//           disabled={stream === null}
//         />
//       </View>
//     </View>
//   );
// }

// ===== ACTIVE IMPLEMENTATION — Step 19D.8.11 / Expo SDK 56 =====

import { useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform } from "react-native";

import InCallManager from "react-native-incall-manager";

import {
  mediaDevices,
  MediaStream,
  RTCPeerConnection,
  RTCSessionDescription,
} from "react-native-webrtc";

import { GATEWAY_BASE } from "@/config/endpoints";
import { useAuth } from "@/features/auth/AuthProvider";
import { CallScreen } from "@/ui/CallScreen";
// Step 19D.13A.3 K — EDIT 1: authenticated call lifecycle API.
import { createCall, endCall } from "@/features/calls/callApi";

/*
 * react-native-webrtc@124.x has a TypeScript typing issue where
 * RTCPeerConnection's event methods are not exposed correctly.
 *
 * The methods exist at runtime, so we define only the event API
 * that RedDust currently needs.
 */
type WebRTCTrackEvent = {
  streams: MediaStream[];

  track?: {
    kind?: string;
    id?: string;
  };
};

interface WebRTCPeerConnectionEventTarget {
  addEventListener(
    type:
      | "iceconnectionstatechange"
      | "connectionstatechange"
      | "icegatheringstatechange",
    listener: () => void,
  ): void;

  addEventListener(
    type: "track",
    listener: (event: WebRTCTrackEvent) => void,
  ): void;

  removeEventListener(
    type: "icegatheringstatechange",
    listener: () => void,
  ): void;
}

export default function HomeScreen() {
  // Step 19D.13A.3 K — EDIT 2: obtain the memory-only RedDust JWT accessor.
  const { user, signOut, getAccessToken } = useAuth();
  const localStreamRef = useRef<MediaStream | null>(null);
  const callAttemptRef = useRef(0);
  const startingRef = useRef(false);
  const logoutPendingRef = useRef(false);
  const callAbortRef = useRef<AbortController | null>(null);
  // Step 19D.13A.3 K — EDIT 3: track the server-side call UUID.
  const callIdRef = useRef<string | null>(null);
  // Share an in-progress remote end operation with sign-out.
  const stopPendingRef = useRef<Promise<void> | null>(null);
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [status, setStatus] = useState("Microphone not started");

  const [stream, setStream] = useState<MediaStream | null>(null);

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);

  const remoteStreamRef = useRef<MediaStream | null>(null);

  const [speakerOn, setSpeakerOn] = useState(false);
  const speakerRouteRef = useRef(false);

  /*
   * Step 19A — toggle the WebRTC call audio
   * between the loudspeaker and the earpiece.
   */
  const toggleSpeakerRoute = () => {
    if (!localStreamRef.current || logoutPendingRef.current) return;
    const nextSpeakerOn = !speakerRouteRef.current;

    InCallManager.setForceSpeakerphoneOn(nextSpeakerOn);

    speakerRouteRef.current = nextSpeakerOn;
    setSpeakerOn(nextSpeakerOn);

    console.log("Audio output:", nextSpeakerOn ? "LOUDSPEAKER" : "EARPIECE");

    setStatus(
      nextSpeakerOn ? "Audio output: Loudspeaker" : "Audio output: Earpiece",
    );
  };

  /*
   * Request microphone permission.
   *
   * Android:
   * Explicitly requests RECORD_AUDIO.
   *
   * iOS:
   * getUserMedia() triggers the native iOS
   * microphone permission dialog.
   *
   * NSMicrophoneUsageDescription must already
   * exist in app.json / Info.plist.
   */
  const requestMicrophonePermission = async () => {
    if (Platform.OS === "android") {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: "Microphone Permission",

          message:
            "RedDust needs microphone access for real-time voice conversations.",

          buttonPositive: "Allow",

          buttonNegative: "Cancel",
        },
      );

      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    if (Platform.OS === "ios") {
      return true;
    }

    return false;
  };

  /*
   * Step 11 + Step 16
   *
   * Create the RTCPeerConnection and install
   * WebRTC state monitoring.
   */
  const createPeerConnection = (attempt: number) => {
    const turnUsername = process.env.EXPO_PUBLIC_TURN_USERNAME;
    const turnCredential = process.env.EXPO_PUBLIC_TURN_CREDENTIAL;

    const pc = new RTCPeerConnection({
      iceServers: [
        {
          urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_1 as string,
        },
        {
          urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_2 as string,
          username: turnUsername,
          credential: turnCredential,
        },
        {
          urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_3 as string,
          username: turnUsername,
          credential: turnCredential,
        },
        {
          urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_4 as string,
          username: turnUsername,
          credential: turnCredential,
        },
        {
          urls: process.env.EXPO_PUBLIC_TURN_SERVER_URL_5 as string,
          username: turnUsername,
          credential: turnCredential,
        },
      ],
    });

    /*
     * TypeScript adapter for the event methods that
     * react-native-webrtc provides at runtime.
     */
    const eventPc = pc as unknown as WebRTCPeerConnectionEventTarget;

    peerConnectionRef.current = pc;

    console.log("RTCPeerConnection created");

    // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #1 Start
    // const iceDiagnosticStart = Date.now();

    // (pc as any).addEventListener("icecandidate", (event: any) => {
    //   if (
    //     attempt !== callAttemptRef.current ||
    //     peerConnectionRef.current !== pc
    //   )
    //     return;

    //   const candidate: string | undefined = event?.candidate?.candidate;

    //   if (!candidate) {
    //     console.log(
    //       "[ICE-DIAG] end-of-candidates",
    //       Date.now() - iceDiagnosticStart,
    //     );
    //     return;
    //   }

    //   const kind =
    //     /\btyp (host|srflx|relay|prflx)\b/.exec(candidate)?.[1] ?? "unknown";

    //   const protocol =
    //     /^candidate:\S+ \d+ (udp|tcp) /i.exec(candidate)?.[1] ?? "unknown";

    //   console.log("[ICE-DIAG] candidate", {
    //     kind,
    //     protocol,
    //     elapsedMs: Date.now() - iceDiagnosticStart,
    //   });
    // });
    // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #1 End

    /*
     * Step 16 — initial states.
     *
     * Event handlers only fire when the state changes,
     * so log the starting values explicitly.
     */
    console.log("Initial ICE connection state:", pc.iceConnectionState);

    console.log("Initial PeerConnection state:", pc.connectionState);

    /*
     * Step 16 — monitor ICE connectivity.
     *
     * This tells us whether the phone and
     * FastAPI/aiortc gateway can find a working
     * network path.
     */
    eventPc.addEventListener("iceconnectionstatechange", () => {
      if (
        attempt !== callAttemptRef.current ||
        peerConnectionRef.current !== pc
      )
        return;
      console.log("ICE:", pc.iceConnectionState);

      if (pc.iceConnectionState === "checking") {
        setStatus("WebRTC ICE connection checking...");
      }

      if (
        pc.iceConnectionState === "connected" ||
        pc.iceConnectionState === "completed"
      ) {
        setStatus(`ICE connected: ${pc.iceConnectionState}`);
      }

      if (pc.iceConnectionState === "failed") {
        setStatus("WebRTC ICE connection failed");
      }

      if (pc.iceConnectionState === "disconnected") {
        setStatus("WebRTC ICE connection disconnected");
      }

      if (pc.iceConnectionState === "closed") {
        console.log("ICE connection closed");
      }
    });

    /*
     * Step 16 — monitor the overall
     * RTCPeerConnection state.
     *
     * Main success target:
     *
     * new
     *   ↓
     * connecting
     *   ↓
     * connected
     */
    eventPc.addEventListener("connectionstatechange", () => {
      if (
        attempt !== callAttemptRef.current ||
        peerConnectionRef.current !== pc
      )
        return;
      console.log("Connection:", pc.connectionState);

      if (pc.connectionState === "connecting") {
        setStatus("WebRTC connection establishing...");
      }

      if (pc.connectionState === "connected") {
        setStatus("WebRTC connection connected");
      }

      if (pc.connectionState === "failed") {
        setStatus("WebRTC connection failed");
      }

      if (pc.connectionState === "disconnected") {
        setStatus("WebRTC connection disconnected");
      }

      if (pc.connectionState === "closed") {
        console.log("PeerConnection closed");
      }
    });

    /*
     * Step 17 — receive the remote
     * audio track from the gateway.
     */
    eventPc.addEventListener("track", (event) => {
      if (
        attempt !== callAttemptRef.current ||
        peerConnectionRef.current !== pc
      )
        return;
      console.log("Remote WebRTC track received");

      console.log("Remote track kind:", event.track?.kind);

      const remoteStream = event.streams[0];

      if (!remoteStream) {
        console.log("Remote track arrived but no MediaStream was provided");

        return;
      }

      remoteStreamRef.current = remoteStream;

      const remoteAudioTracks = remoteStream.getAudioTracks();

      console.log("Remote audio track count:", remoteAudioTracks.length);

      setStatus(`Remote audio received. Tracks: ${remoteAudioTracks.length}`);
    });

    return pc;
  };

  /*
   * We are currently NOT using trickle ICE.
   *
   * Therefore, after setLocalDescription(),
   * wait until ICE gathering is complete before
   * sending the SDP offer to FastAPI.
   */
  // const waitForIceGatheringComplete = async (
  //   pc: RTCPeerConnection,
  //   signal: AbortSignal,
  // ): Promise<void> => {
  //   if (signal.aborted) throw new Error("CALL_CANCELLED");
  //   if (pc.iceGatheringState === "complete") return;
  //   const eventPc = pc as unknown as WebRTCPeerConnectionEventTarget;
  //   await new Promise<void>((resolve, reject) => {
  //     let finished = false;
  //     let timer: ReturnType<typeof setTimeout>;
  //     const finish = (error?: Error) => {
  //       if (finished) return;
  //       finished = true;
  //       clearTimeout(timer);
  //       eventPc.removeEventListener("icegatheringstatechange", check);
  //       signal.removeEventListener("abort", onAbort);
  //       if (error) reject(error);
  //       else resolve();
  //     };
  //     const onAbort = () => finish(new Error("CALL_CANCELLED"));
  //     const check = () => {
  //       if (pc.iceGatheringState === "complete") finish();
  //     };
  //     timer = setTimeout(
  //       () => finish(new Error("ICE_GATHERING_TIMEOUT")),
  //       20000,
  //     );
  //     eventPc.addEventListener("icegatheringstatechange", check);
  //     signal.addEventListener("abort", onAbort, { once: true });
  //     if (signal.aborted) onAbort();
  //     else check();
  //   });
  // };

  const waitForIceGatheringComplete = async (
    pc: RTCPeerConnection,
    signal: AbortSignal,
  ): Promise<void> => {
    if (signal.aborted) {
      throw new Error("CALL_CANCELLED");
    }

    console.log("Initial ICE gathering state:", pc.iceGatheringState);

    if (pc.iceGatheringState === "complete") {
      console.log("ICE gathering already complete");
      return;
    }

    const eventPc = pc as unknown as WebRTCPeerConnectionEventTarget;
    const startedAt = Date.now();

    await new Promise<void>((resolve, reject) => {
      let finished = false;
      let timer: ReturnType<typeof setTimeout>;
      let pollTimer: ReturnType<typeof setInterval>;

      const finish = (error?: Error) => {
        if (finished) return;

        finished = true;

        clearTimeout(timer);
        clearInterval(pollTimer);

        eventPc.removeEventListener("icegatheringstatechange", check);

        signal.removeEventListener("abort", onAbort);

        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };

      const onAbort = () => {
        console.log("ICE gathering cancelled");
        finish(new Error("CALL_CANCELLED"));
      };

      const check = () => {
        console.log(
          "ICE gathering state:",
          pc.iceGatheringState,
          "Elapsed seconds:",
          Math.round((Date.now() - startedAt) / 1000),
        );

        if (pc.iceGatheringState === "complete") {
          finish();
        }
      };

      // Temporary diagnostic timeout: 60 seconds.
      timer = setTimeout(() => {
        console.warn(
          "ICE gathering timeout. Final state:",
          pc.iceGatheringState,
        );

        finish(new Error("ICE_GATHERING_TIMEOUT"));
      }, 60000);

      // Diagnostic fallback if the native event is missed.
      pollTimer = setInterval(check, 2000);

      eventPc.addEventListener("icegatheringstatechange", check);

      signal.addEventListener("abort", onAbort, {
        once: true,
      });

      if (signal.aborted) {
        onAbort();
      } else {
        check();
      }
    });
  };

  const cleanupCallResources = () => {
    callAbortRef.current?.abort();
    callAbortRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    // Detach the ref before close so stale events cannot update the UI.
    const pc = peerConnectionRef.current;
    peerConnectionRef.current = null;
    pc?.close();
    remoteStreamRef.current = null;
    speakerRouteRef.current = false;
    InCallManager.stop();
  };

  const startMicrophone = async () => {
    if (
      startingRef.current ||
      stopPendingRef.current ||
      localStreamRef.current ||
      logoutPendingRef.current
    )
      return;
    startingRef.current = true;
    setStarting(true);
    setStatus("Requesting microphone permission…");
    const attempt = ++callAttemptRef.current;
    const controller = new AbortController();
    callAbortRef.current = controller;
    let offerTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      /*
       * Request microphone permission.
       */
      const hasPermission = await requestMicrophonePermission();
      if (attempt !== callAttemptRef.current) return;

      if (!hasPermission) {
        setStatus("Microphone permission denied");

        return;
      }

      // Step 19D.13A.3 K — EDIT 4: create the authoritative call before
      // starting native audio routing or allocating a local peer.
      const createToken = await getAccessToken();
      if (attempt !== callAttemptRef.current || controller.signal.aborted)
        return;
      const newCall = await createCall(createToken, controller.signal);
      if (attempt !== callAttemptRef.current || controller.signal.aborted) {
        // A late create response must not resurrect a cancelled call.
        void endCall(createToken, newCall.id, "error").catch(() => undefined);
        return;
      }
      callIdRef.current = newCall.id;

      /*
       * Step 19A — initialise call audio routing.
       *
       * RedDust requests the earpiece by default.
       */
      InCallManager.start({
        media: "audio",
      });

      InCallManager.setForceSpeakerphoneOn(false);
      speakerRouteRef.current = false;
      setSpeakerOn(false);
      console.log("Requested audio route: EARPIECE");

      setStatus("Starting microphone...");

      /*
       * Capture microphone audio.
       */
      const localStream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      if (attempt !== callAttemptRef.current) {
        localStream.getTracks().forEach((track) => track.stop());
        return;
      }
      localStreamRef.current = localStream;
      setStream(localStream);

      /*
       * Verify that the microphone produced
       * an audio track.
       */
      const audioTracks = localStream.getAudioTracks();

      /*
       * Create the WebRTC PeerConnection.
       *
       * Step 16 state listeners are installed
       * inside createPeerConnection().
       */
      const pc = createPeerConnection(attempt);

      /*
       * Step 12 — attach the microphone
       * track to the PeerConnection.
       */
      localStream.getTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });

      console.log("Microphone track added to RTCPeerConnection");

      /*
       * Step 13 — create the WebRTC offer.
       */
      const offer = await pc.createOffer();
      if (attempt !== callAttemptRef.current) return;

      console.log("WebRTC offer created");

      console.log("Offer type:", offer.type);

      /*
       * Adopt the offer locally.
       *
       * This also begins ICE candidate gathering.
       */
      await pc.setLocalDescription(offer);
      if (attempt !== callAttemptRef.current) return;

      console.log("Local description set");

      /*
       * Because we are using one-shot HTTP
       * signaling instead of trickle ICE,
       * wait for all ICE candidates.
       */
      setStatus("Gathering ICE candidates...");

      await waitForIceGatheringComplete(pc, controller.signal);
      if (attempt !== callAttemptRef.current) return;

      console.log("ICE gathering complete");

      /*
       * pc.localDescription now contains
       * the completed offer including ICE
       * candidates.
       */
      const localDescription = pc.localDescription;

      if (!localDescription) {
        throw new Error("PeerConnection has no local description");
      }

      console.log("Final local description type:", localDescription.type);

      /*
       * Step 16C — obtain the RedDust Gateway URL
       * from the developer's local Expo environment.
       *
       * Each developer has their own:
       *
       * .env.local
       *
       * Example:
       *
       * EXPO_PUBLIC_GATEWAY_URL=http://192.168.1.8:8000
       *
       * .env.local is NOT committed to Git.
       */
      // const gatewayUrl = process.env.EXPO_PUBLIC_GATEWAY_URL;
      // In the existing call function, replace the URL assignment:
      const gatewayUrl = GATEWAY_BASE;

      /*
       * Stop immediately if the developer
       * has not configured their local gateway URL.
       */
      if (!gatewayUrl) {
        throw new Error("EXPO_PUBLIC_GATEWAY_URL is not configured");
      }

      console.log("Gateway URL:", gatewayUrl);

      /*
       * Step 14 — send the completed offer
       * to FastAPI / aiortc.
       */
      setStatus("Sending WebRTC offer to gateway...");

      // Step 19D.13A.3 K — EDIT 5: send the user JWT and call UUID.
      // Never transmit bearer credentials over plain HTTP.
      if (!gatewayUrl.startsWith("https://")) {
        throw new Error("GATEWAY_HTTPS_REQUIRED");
      }
      const offerToken = await getAccessToken();
      if (attempt !== callAttemptRef.current || controller.signal.aborted)
        return;
      const callId = callIdRef.current;
      if (!callId) throw new Error("CALL_ID_UNAVAILABLE");

      // Bound signaling (including response body); never retry automatically.
      offerTimer = setTimeout(() => controller.abort(), 30000);
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #2 Start: HTTPS offer timing
      // const offerStartedAt = Date.now();
      // console.log("[ICE-DIAG] HTTPS offer started");
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #2 End: HTTPS offer timing
      const response = await fetch(`${gatewayUrl}/offer`, {
        method: "POST",
        signal: controller.signal,
        redirect: "error",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${offerToken}`,
        },

        body: JSON.stringify({
          call_id: callId,
          sdp: localDescription.sdp,
          type: localDescription.type,
        }),
      });
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #3 Start: HTTPS response headers
      // console.log("[ICE-DIAG] HTTPS response headers", {
      //   elapsedMs: Date.now() - offerStartedAt,
      //   status: response.status,
      // });
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #3 End: HTTPS response headers

      if (attempt !== callAttemptRef.current) return;

      /*
       * Stop if FastAPI returns an HTTP error.
       */
      if (!response.ok) {
        throw new Error(`Gateway returned HTTP ${response.status}`);
      }

      /*
       * FastAPI returns:
       *
       * {
       *   "sdp": "...",
       *   "type": "answer"
       * }
       */
      // Step 19D.13A.3 K — EDIT 6: the protected answer also carries call_id.
      const answer: unknown = await response.json();
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #4 Start: HTTPS response body
      // console.log("[ICE-DIAG] HTTPS answer fully received", {
      //   elapsedMs: Date.now() - offerStartedAt,
      // });
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #4 End: HTTPS response body
      if (attempt !== callAttemptRef.current) return;
      clearTimeout(offerTimer);
      offerTimer = undefined;
      if (controller.signal.aborted) throw new Error("OFFER_TIMEOUT");

      if (!answer || typeof answer !== "object")
        throw new Error("INVALID_ANSWER");
      const parsed = answer as Record<string, unknown>;
      if (
        parsed.call_id !== callIdRef.current ||
        parsed.call_id !== callId ||
        parsed.type !== "answer" ||
        typeof parsed.sdp !== "string" ||
        !parsed.sdp
      ) {
        throw new Error("INVALID_GATEWAY_ANSWER");
      }
      console.log("Gateway answer received");

      console.log("Answer type:", parsed.type);

      /*
       * Step 15 — apply the gateway's
       * answer to the phone PeerConnection.
       */
      setStatus("Applying gateway WebRTC answer...");

      // Step 19D.13A.3 K — EDIT 7: apply only verified SDP and type.
      // const remoteDescriptionStartedAt = Date.now();
      await pc.setRemoteDescription(
        new RTCSessionDescription({
          type: "answer",
          sdp: parsed.sdp as string,
        }),
      );
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #5 Start: Remote description applied
      // console.log("[ICE-DIAG] Remote description applied", {
      //   elapsedMs: Date.now() - remoteDescriptionStartedAt,
      //   totalSinceOfferMs: Date.now() - offerStartedAt,
      // });
      // Step 19D.22.2.5 — Temporary ICE candidate diagnostics #5 End: Remote description applied
      if (attempt !== callAttemptRef.current) return;

      console.log("Remote description set");

      /*
       * Step 15 is complete.
       *
       * Step 16 listeners now continue watching
       * for:
       *
       * ICE: connected/completed
       * Connection: connected
       *
       * Do not overwrite the status here,
       * because one of those state events may
       * already have updated it.
       */
      console.log(
        `WebRTC signaling complete. Audio tracks: ${audioTracks.length}`,
      );
      // } catch {
      //   if (attempt === callAttemptRef.current) {
      //     stopMicrophone();
      //     setStatus("Microphone/WebRTC operation failed");
      //   }
      // } finally {
    } catch (error) {
      if (attempt === callAttemptRef.current) {
        const iceTimedOut =
          error instanceof Error && error.message === "ICE_GATHERING_TIMEOUT";

        console.warn(
          iceTimedOut ? "ICE_GATHERING_TIMEOUT" : "WEBRTC_OPERATION_FAILED",
        );

        // Step 19D.13A.3 K — EDIT 9: clean up local media and end failed call.
        void stopMicrophone("error");

        setStatus(
          iceTimedOut
            ? "ICE gathering timed out. Check STUN/TURN connectivity."
            : "Microphone/WebRTC operation failed",
        );
      }
    } finally {
      if (offerTimer !== undefined) clearTimeout(offerTimer);
      if (attempt === callAttemptRef.current) {
        startingRef.current = false;
        setStarting(false);
        if (callAbortRef.current === controller) callAbortRef.current = null;
      }
    }
  };

  // Step 19D.13A.3 K — EDIT 8: local teardown first, then authenticated
  // server-side end. Reuse any in-flight stop so logout can await it.
  const stopMicrophone = async (
    reason: "user_hangup" | "error" = "user_hangup",
  ): Promise<void> => {
    if (stopPendingRef.current) return stopPendingRef.current;
    const stoppedAttempt = ++callAttemptRef.current;
    startingRef.current = false;
    const callId = callIdRef.current;
    callIdRef.current = null;
    cleanupCallResources();
    setStarting(false);
    setStream(null);
    setSpeakerOn(false);
    setStatus("Microphone and PeerConnection stopped");

    if (!callId) return;
    setEnding(true);
    const task = (async () => {
      try {
        const token = await getAccessToken();
        await endCall(token, callId, reason);
      } catch {
        if (stoppedAttempt === callAttemptRef.current) {
          setStatus("Local media stopped; remote call end unconfirmed");
        }
      }
    })();
    stopPendingRef.current = task;
    try {
      await task;
    } finally {
      if (stopPendingRef.current === task) {
        stopPendingRef.current = null;
        setEnding(false);
      }
    }
  };

  // Step 19D.13A.3 K — additional unmount cleanup: invalidate late
  // callbacks, clear the call UUID, close media, then best-effort end.
  useEffect(() => {
    return () => {
      callAttemptRef.current += 1;
      const orphan = callIdRef.current;
      callIdRef.current = null;
      cleanupCallResources();
      if (orphan) {
        void getAccessToken()
          .then((token) => endCall(token, orphan, "error"))
          .catch(() => undefined);
      }
    };
  }, [getAccessToken]);

  const handleSignOut = async () => {
    if (logoutPendingRef.current) return;
    logoutPendingRef.current = true;
    setLogoutPending(true);
    try {
      // Step 19D.13A.3 K — EDIT 10: end call before revoking user session.
      await stopMicrophone();
      await signOut();
    } catch {
      setStatus("Signed out; local credential cleanup needs review");
    } finally {
      logoutPendingRef.current = false;
      setLogoutPending(false);
    }
  };

  return (
    <CallScreen
      name={user?.display_name || "RedDust user"}
      status={status}
      starting={starting}
      ending={ending}
      hasStream={stream !== null}
      speakerOn={speakerOn}
      logoutPending={logoutPending}
      onStart={() => {
        void startMicrophone();
      }}
      onStop={() => {
        void stopMicrophone();
      }}
      onSpeaker={toggleSpeakerRoute}
      onSignOut={() => {
        void handleSignOut();
      }}
    />
  );
}
