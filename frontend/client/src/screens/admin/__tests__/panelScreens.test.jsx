import React from "react";
import { act, create } from "react-test-renderer";
import { authorizedRequest } from "../../../api/authorizedRequest";

jest.setTimeout(30000);
// Prawdziwy authorizedRequest jest asynchroniczny; ekrany mogą wywołać .then na wyniku.
jest.mock("../../../api/authorizedRequest", () => ({ authorizedRequest: jest.fn(() => Promise.resolve([])) }));

jest.mock("../../../context/LanguageContext", () => ({ useLanguage: () => ({ t: new Proxy({ locale: "pl-PL" }, { get: (obj, key) => obj[key] ?? key }) }) }));
jest.mock("../../../context/AuthContext", () => ({ useAuth: () => ({ user: { id: "user", role: "admin" } }) }));
const mockShowMessage = jest.fn();
jest.mock("../../../context/MessageContext", () => ({ useMessage: () => ({ showMessage: mockShowMessage }) }));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => false }));
jest.mock("../../../store/adminPanelStore", () => ({
    useAdminPanel: () => mockPanel, loadAdminPanel: jest.fn(), refreshAdminPanel: jest.fn(async () => {}),
}));
jest.mock("../../../hooks/useEmployeeDailyStats", () => ({
    useEmployeeDailyStats: () => ({ data: {}, loading: true, error: null }),
    calendarKey: date => date.toISOString().slice(0, 10),
}));
jest.mock("../../../components/InstitutionMap/InstitutionMap", () => "InstitutionMap");

const employee = { id: "employee", first_name: "Jan", last_name: "Kowalski", service_ids: ["service"], working_hours: [], status: "idle" };
const service = { id: "service", name: "Badanie", standard_duration: 15, max_queue_length: 10, queue: 1, spots: 9, delay: 0 };
const institution = { id: "institution", name: "Przychodnia", working_hours: [], schedule: { enabled: true, intervals: [], holidays: [] } };
const queue = { id: "service", service, employee, queue: 1, spots: 9, stats: { waiting: 1, inService: 0, missed: 0, cancelled: 0, maxQueueLength: 10 } };
const appointment = { id: "entry", queue_id: "service", service, employee_id: "employee", client: { first_name: "Anna" }, status: "confirmed", start: "2026-12-10T09:00:00Z" };
const mockPanel = { status: "ready", memberships: [], institution, employees: [employee], services: [service], queues: [queue], appointments: [appointment], categories: [], settings: { confirmation_time_minutes: 20, client_response_minutes: 2 },
    dashboard: { institution, date: "2026-12-10", clients: {}, employees: {}, appointments: {}, services: {}, appointmentsOverTime: [], employeeLoad: [] } };

// Montowanie ekranów wychwytuje błędy renderowania, których samo bundlowanie nie wykrywa.
test.each(["AdminHomeScreen", "AdminEmployeesScreen", "AdminEmployeeDetailsScreen", "AdminEditEmployeeScreen",
    "AdminInstitutionScreen", "AdminInstitutionDetailsScreen", "AdminEditInstitutionScreen", "AdminEditServiceScreen",
    "AdminServiceDetailsScreen", "AdminHolidayScreen", "AdminOfferSettingsScreen", "AdminQueuesScreen",
    "AdminQueueDetailsScreen", "AdminAppointmentsScreen", "AdminAppointmentDetailsScreen", "AdminEmployeeStatisticScreen"])("%s renderuje dane API lub stan ładowania", async name => {
    const Screen = require(`../${name}`).default;
    let tree;
    await act(async () => { tree = create(<Screen navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
        route={{ params: { employee, service, institution, queue, appointment } }} />); });
    expect(tree.toJSON()).not.toBeNull();
    await act(async () => tree.unmount());
});

test("odrzucony zapis usługi nie pokazuje komunikatu sukcesu", async () => {
    const Screen = require("../AdminEditServiceScreen").default;
    const Header = require("../../../components/admin/AdminBackHeader").default;
    authorizedRequest.mockRejectedValueOnce(new Error("Active queue prevents this change"));
    mockShowMessage.mockClear();
    const navigation = { goBack: jest.fn() };
    let tree;
    await act(async () => { tree = create(<Screen navigation={navigation} route={{ params: { service } }} />); });
    await act(async () => { tree.root.findByType(Header).props.onAction(); });
    expect(mockShowMessage).toHaveBeenCalledWith("Active queue prevents this change", "error");
    expect(navigation.goBack).not.toHaveBeenCalled();
    await act(async () => tree.unmount());
});

test("nowy pracownik to wyszukane po e-mailu istniejące konto", async () => {
    const Screen = require("../AdminEditEmployeeScreen").default;
    const Header = require("../../../components/admin/AdminBackHeader").default;
    const { TextInput, TouchableOpacity } = require("react-native");
    authorizedRequest.mockReset()
        .mockResolvedValueOnce({ id: "user-2", first_name: "Ola", last_name: "Nowak", already_employee: false })
        .mockResolvedValueOnce({ id: "new-employee" })
        .mockResolvedValue({});
    const navigation = { goBack: jest.fn() };
    let tree;
    await act(async () => { tree = create(<Screen navigation={navigation} route={{ params: { mode: "create" } }} />); });
    await act(async () => { tree.root.findAllByType(TextInput)[0].props.onChangeText("ola@example.com"); });
    await act(async () => { tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityRole === "button").props.onPress(); });
    expect(authorizedRequest).toHaveBeenCalledWith("/api/institutions/institution/user-lookup?email=ola%40example.com");
    await act(async () => { tree.root.findByType(Header).props.onAction(); });
    expect(authorizedRequest).toHaveBeenCalledWith("/api/employees", "POST",
        { user_id: "user-2", institution_id: "institution", service_ids: [], room: null });
    expect(authorizedRequest).toHaveBeenCalledWith("/api/employees/new-employee/working-hours", "PUT", expect.any(Object));
    expect(navigation.goBack).toHaveBeenCalled();
    await act(async () => tree.unmount());
});

test("zapis godzin instytucji zachowuje dni wolne", async () => {
    const Screen = require("../AdminEditInstitutionScreen").default;
    const Header = require("../../../components/admin/AdminBackHeader").default;
    const holiday = { holiday_date: "2026-12-25", description: "Święto" };
    institution.schedule.holidays = [holiday];
    authorizedRequest.mockReset().mockResolvedValue({});
    let tree;
    await act(async () => { tree = create(<Screen navigation={{ goBack: jest.fn() }} route={{ params: { institution } }} />); });
    await act(async () => { tree.root.findByType(Header).props.onAction(); });
    expect(authorizedRequest).toHaveBeenCalledWith("/api/institutions/institution/working-hours", "PUT", { enabled: true, intervals: [], holidays: [holiday] });
    await act(async () => tree.unmount());
    institution.schedule.holidays = [];
});
