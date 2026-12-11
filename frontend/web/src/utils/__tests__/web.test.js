import { parseRoute } from "../../router";
import { formatTime, normalizeLogin } from "../format";

test("adres strony daje części trasy", () => {
    expect(parseRoute("")).toEqual([]);
    expect(parseRoute("#/employee/abc/edit")).toEqual(["employee", "abc", "edit"]);
});

test("login telefoniczny dostaje polski prefiks", () => {
    expect(normalizeLogin(" a@b.pl ")).toBe("a@b.pl");
    expect(normalizeLogin("123 456 789")).toBe("+48123456789");
    expect(normalizeLogin("+49 123")).toBe("+49123");
});

test("czas z API jest liczony jako UTC", () => {
    expect(formatTime("2026-07-01T10:00:00", { locale: "pl-PL" })).toBe("12:00");
    expect(formatTime(null, {})).toBe("—");
});
