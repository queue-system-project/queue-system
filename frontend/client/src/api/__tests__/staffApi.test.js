import { authorizedRequest } from "../authorizedRequest";
import { getEmployeeAppointments } from "../employee/employeeApi";
import { readAppointments, saveService, saveEmployee } from "../admin/adminApi";
jest.mock("../authorizedRequest", () => ({ authorizedRequest: jest.fn() }));

beforeEach(() => authorizedRequest.mockReset());
test.each([getEmployeeAppointments, readAppointments])("lista wizyt pobiera również rekordy powyżej setnego", async read => {
    authorizedRequest.mockResolvedValueOnce(Array.from({ length: 100 }, (_, id) => ({ id }))).mockResolvedValueOnce([{ id: 100 }]);
    expect(await read("id", "2026-12-10")).toHaveLength(101);
    expect(authorizedRequest.mock.calls[1][0]).toContain("offset=100");
});
test("formularz usługi nie wysyła wyliczonej pojemności ani statystyk", async () => {
    await saveService("institution", "service", { name: "Badanie", standard_duration: 15, max_queue_length: 20, spots: 7, metrics: {} });
    expect(authorizedRequest).toHaveBeenCalledWith("/api/services/service", "PUT", { name: "Badanie", standard_duration: 15, max_queue_length: 20 });
});
test("edycja przypisania nie zmienia tożsamości konta użytkownika", async () => {
    await saveEmployee("employee", { employee_status: "active", service_ids: [], room: "1", email: "private@example.test" });
    expect(authorizedRequest.mock.calls[0][2]).toEqual({ employee_status: "active", service_ids: [], room: "1" });
});
