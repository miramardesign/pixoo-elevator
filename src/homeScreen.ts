import { Capacitor, registerPlugin } from "@capacitor/core";

// The way out when the elevator is the phone's home screen
// (android/app/src/main/java/.../HomeScreenPlugin.java).
type HomeScreenPlugin = {
  exitToPhone(): Promise<void>;
  openHomeSettings(): Promise<void>;
};

export const HomeScreen = registerPlugin<HomeScreenPlugin>("HomeScreen");

// Only the phone app has a home screen to leave.
export const CAN_EXIT = Capacitor.isNativePlatform();
