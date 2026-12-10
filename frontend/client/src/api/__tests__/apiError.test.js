import { getApiErrorMessage } from "../apiError";

describe("getApiErrorMessage", () => {
    test("returns string error", () => {
        expect(
            getApiErrorMessage({ detail: "Invalid password" })
        ).toBe("Invalid password");
    });

    test("returns validation error", () => {
        expect(
            getApiErrorMessage({
                detail: [
                    {
                        loc: ["body", "email"],
                        msg: "Invalid email",
                    },
                ],
            })
        ).toBe("email: Invalid email");
    });

    test("returns fallback message", () => {
        expect(
            getApiErrorMessage({})
        ).toBe("Something went wrong");
    });
});