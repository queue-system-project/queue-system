import { getFreshAccessToken } from "../authorizedRequest";
import { getRefreshToken, saveAuthData, clearAuthData } from "../auth/tokenStorage";
jest.mock("../auth/authApi", () => ({ API_URL: "http://localhost:8000" }));
jest.mock("../auth/tokenStorage", () => ({ getRefreshToken: jest.fn(), saveAuthData: jest.fn(), clearAuthData: jest.fn() }));

test.each([true, false])("spóźnione odświeżenie nie zmienia nowej sesji (odpowiedź poprawna: %s)", async ok => {
    jest.clearAllMocks();
    const original = global.fetch;
    global.fetch = jest.fn(async () => ({ ok, json: async () => ({ access_token: "old-session-token" }) }));
    getRefreshToken.mockResolvedValueOnce("old-refresh").mockResolvedValueOnce("new-refresh");
    await expect(getFreshAccessToken()).rejects.toThrow("Session changed");
    expect(saveAuthData).not.toHaveBeenCalled();
    expect(clearAuthData).not.toHaveBeenCalled();
    global.fetch = original;
});
