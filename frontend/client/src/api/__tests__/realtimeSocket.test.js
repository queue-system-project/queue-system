import { openRealtimeSocket } from "../realtime/realtimeSocket";
import { getFreshAccessToken } from "../authorizedRequest";
jest.mock("../auth/authApi", () => ({ API_URL: "http://localhost:8000" }));
jest.mock("../auth/tokenStorage", () => ({ getAccessToken: jest.fn(async () => "token") }));
jest.mock("../authorizedRequest", () => ({ getFreshAccessToken: jest.fn(async () => "fresh") }));

test("odmowa autoryzacji odnawia sesję raz i nie zapętla połączeń", async () => {
    jest.useFakeTimers();
    const instances = [];
    const original = global.WebSocket;
    global.WebSocket = class {
        constructor() { instances.push(this); }
        close() {}
        send() {}
    };
    const close = openRealtimeSocket("/ws/queue/service", jest.fn());
    await Promise.resolve();
    await instances[0].onclose({ code: 1008 });
    await jest.advanceTimersByTimeAsync(3000);
    expect(instances).toHaveLength(2);
    await instances[1].onclose({ code: 1008 });
    await jest.advanceTimersByTimeAsync(6000);
    expect(instances).toHaveLength(2);
    expect(getFreshAccessToken).toHaveBeenCalledTimes(1);
    close(); global.WebSocket = original; jest.useRealTimers();
});
