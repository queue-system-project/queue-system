import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { registerPushDevice } from "../api/notifications/pushApi";

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

export async function registerForPushNotifications() {
    if (Platform.OS !== "android") {
        return null;
    }

    await Notifications.setNotificationChannelAsync("default", {
        name: "Notifications",
        importance: Notifications.AndroidImportance.HIGH,
    });

    let { status } = await Notifications.getPermissionsAsync();

    if (status !== "granted") {
        const permission =
            await Notifications.requestPermissionsAsync();

        status = permission.status;
    }

    if (status !== "granted") {
        return null;
    }

    const deviceToken =
        await Notifications.getDevicePushTokenAsync();

    return registerPushDevice(deviceToken.data, "android");
}