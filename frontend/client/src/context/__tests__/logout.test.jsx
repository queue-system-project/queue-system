import React from "react";
import { act, create } from "react-test-renderer";
import { AuthProvider, useAuth } from "../AuthContext";
import { resetEmployeePanel } from "../../store/employeePanelStore";
import { resetAdminPanel } from "../../store/adminPanelStore";

const mockCalls = [];
jest.mock("../../api/auth/tokenStorage", () => ({
    getAccessToken: jest.fn(async () => null), getUserId: jest.fn(async () => null),
    clearAuthData: jest.fn(async () => { mockCalls.push("clear"); }),
}));
jest.mock("../../api/user/userApi", () => ({ getUser: jest.fn() }));
jest.mock("../../services/pushNotifications", () => ({ registerForPushNotifications: jest.fn(async () => ({ id: "device" })) }));
jest.mock("../../api/notifications/pushApi", () => ({ removePushDevice: jest.fn(async () => { mockCalls.push("push"); }) }));
jest.mock("../../api/authorizedRequest", () => ({ authorizedRequest: jest.fn(async () => { mockCalls.push("logout"); }) }));
jest.mock("../../store/employeePanelStore", () => ({ resetEmployeePanel: jest.fn() }));
jest.mock("../../store/adminPanelStore", () => ({ resetAdminPanel: jest.fn() }));

test("wylogowanie usuwa push przed sesją i czyści oba panele", async () => {
    let auth;
    function Probe() { auth = useAuth(); return null; }
    let tree;
    await act(async () => { tree = create(<AuthProvider><Probe /></AuthProvider>); });
    await act(async () => { auth.signIn({ id: "user", role: "employee" }); });
    mockCalls.length = 0;
    await act(async () => { await auth.signOut(); });
    expect(mockCalls).toEqual(["push", "logout", "clear"]);
    expect(auth.user).toBeNull();
    expect(resetEmployeePanel).toHaveBeenCalled();
    expect(resetAdminPanel).toHaveBeenCalled();
    await act(async () => tree.unmount());
});
