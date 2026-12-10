import { authorizedRequest } from "../authorizedRequest";

export async function registerPushDevice(token, deviceType) {
    return authorizedRequest(
        "/api/notifications/devices",
        "POST",
        {
            token,
            device_type: deviceType,
        }
    );
}

export async function removePushDevice(deviceId) {
    return authorizedRequest(
        `/api/notifications/devices/${deviceId}`,
        "DELETE"
    );
}