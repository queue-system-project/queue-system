import { clientName } from "../names";
import { employeeWebTranslations } from "../translations/employeeWebTranslations";

const t = { clientInQueue: "Client #{n}" };

test("klient bez danych jest pokazany numerem w kolejce", () => {
    expect(clientName({ client: { first_name: "Anna", last_name: "Nowak" } }, t)).toBe("Anna Nowak");
    expect(clientName({ client: {}, position: 3 }, t)).toBe("Client #3");
    expect(clientName({ client: null }, t)).toBe("Client #–");
});

test("każdy tekst panelu pracownika ma wersję angielską i polską", () => {
    for (const source of employeeWebTranslations) {
        const missing = Object.keys(source.en).filter(key => source.en[key] == null || source.pl[key] == null);
        expect(missing).toEqual([]);
    }
});
