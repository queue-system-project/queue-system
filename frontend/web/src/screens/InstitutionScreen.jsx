import React, { useState } from "react";
import { Image, View } from "react-native";
import * as api from "../../../client/src/api/admin/adminApi";
import { HoursEditor, HoursList } from "../components/hours";
import InstitutionMap from "../components/InstitutionMap";
import { PageHeader } from "../components/Shell";
import { Badge, Button, Card, Chip, Col, Columns, ConfirmDialog, Dialog, Field, FieldRow, Icon, IconButton, KeyValue, Person, Row, Search, Select, Stat, Stats, T, Table, Toggle } from "../components/ui";
import { useLanguage } from "../context/LanguageContext";
import { useMessage } from "../context/MessageContext";
import { useAdminMutation } from "../hooks/useAdminMutation";
import { go } from "../router";
import { C, EMPLOYEE_STATUS } from "../theme";
import { normalizeIntervals, validateIntervals } from "../../../client/src/utils/adminSchedule";
import { delay, fullName, isValidEmail, matches, minutes, withCurrent } from "../utils/format";

const MAX_QUEUE = Array.from({ length: 100 }, (_, i) => i + 1);
const DURATIONS = Array.from({ length: 36 }, (_, i) => (i + 1) * 5);
const options = (values, current) => withCurrent(values, current).map(value => ({ value, label: String(value) }));

// service = null: nowa usługa.
function ServiceDialog({ panel, service, onClose }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const [name, setName] = useState(service?.name ?? "");
    const [description, setDescription] = useState(service?.description ?? "");
    const [duration, setDuration] = useState(service?.standard_duration ?? 15);
    const [max, setMax] = useState(service?.max_queue_length ?? 20);
    const [error, setError] = useState(null);
    const save = () => {
        if (!name.trim()) return setError(t.editServiceMissingName);
        return mutate(async () => {
            await api.saveService(panel.institution.id, service?.id ?? null, { name: name.trim(), description: description.trim(), standard_duration: duration, max_queue_length: max });
            showMessage(service ? t.editServiceSaved : t.createServiceSaved);
            onClose();
        });
    };
    return (
        <Dialog title={service ? t.editServiceTitle : t.createServiceTitle} onClose={onClose}>
            <FieldRow>
                <Select label={t.maxQueueLength} value={max} onChange={setMax} options={options(MAX_QUEUE, max)}/>
                <Select label={`${t.durationLabel}, ${t.min}`} value={duration} onChange={setDuration} options={options(DURATIONS, duration)}/>
            </FieldRow>
            <Field label={t.formName} value={name} error={error} onChangeText={value => { setName(value); setError(null); }}/>
            <Field label={t.formDescription} value={description} onChangeText={setDescription} multiline/>
            <Row style={{ justifyContent: "flex-end" }}><Button kind="secondary" title={t.cancel} onPress={onClose}/><Button title={service ? t.adminSave : t.adminCreate} onPress={save}/></Row>
        </Dialog>
    );
}

export default function InstitutionScreen({ panel, creating }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const { institution } = panel;
    const staff = service => panel.employees.filter(row => row.service_ids.includes(service.id)).map(fullName).join(", ");
    const contact = [["map-pin", institution.address], ["phone", institution.phone], ["mail", institution.email]].filter(([, value]) => value);
    return (
        <>
            <PageHeader title={t.navInstitution}><Button kind="secondary" icon="edit-2" title={t.webEdit} onPress={() => go("institution/edit")}/></PageHeader>
            <Columns>
                <Col>
                    <Card>
                        <Row style={{ gap: 20 }}>
                            {institution.photo_url ? <Image source={{ uri: institution.photo_url }} style={{ width: 88, height: 88, borderRadius: 44 }} alt=""/>
                                : <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: C.lavender, alignItems: "center", justifyContent: "center" }}><Icon name="briefcase" size={34} color={C.purple}/></View>}
                            <View style={{ flex: 1, gap: 8 }}>
                                {!!institution.category && <Badge label={institution.category}/>}
                                <T size={22} weight="SemiBold">{institution.name}</T>
                                {!!institution.description && <T color={C.dark} style={{ lineHeight: 21 }}>{institution.description}</T>}
                            </View>
                        </Row>
                    </Card>
                    <Card title={t.adminServicesTitle} right={<Row style={{ flexWrap: "wrap" }}><Search value={search} onChange={setSearch} placeholder={t.searchForServices} width={220}/><Button icon="plus" title={t.adminCreate} onPress={() => go("institution/new")}/></Row>}>
                        <Table rows={panel.services.filter(row => matches(row.name, search))} empty={t.adminNoServices} onRowPress={row => go(`service/${row.id}`)} rowLabel={row => `${t.serviceDetailsTitle}: ${row.name}`}
                            columns={[
                                { label: t.webService, render: row => <View style={{ gap: 2 }}><T weight="SemiBold">{row.name}</T><T size={12} color={C.muted} numberOfLines={1}>{staff(row)}</T></View> },
                                { label: t.durationLabel, width: 74, render: row => minutes(row.standard_duration, t) },
                                { label: t.webRemaining, width: 100, render: row => <Badge label={row.spots == null ? "—" : `${row.spots} ${t.webSpots}`}/> },
                                { label: t.webQueue, width: 56, render: row => <Badge label={String(row.queue)} color={row.queue > 7 ? C.yellow : C.green}/> },
                                { label: t.webDelay, width: 84, render: row => <Badge label={delay(row.delay, t)} color={row.delay > 0 ? C.red : C.green}/> },
                            ]}/>
                    </Card>
                </Col>
                <Col width={320}>
                    <Card title={t.webContact}>
                        {contact.map(([icon, value]) => <Row key={icon} style={{ gap: 10 }}><Icon name={icon} color={C.purple}/><T style={{ flexShrink: 1 }}>{value}</T></Row>)}
                        <InstitutionMap institution={institution} height={170}/>
                    </Card>
                    <Card title={t.webOpeningHours}><HoursList intervals={institution.working_hours} closedLabel={t.webClosed}/></Card>
                </Col>
            </Columns>
            {creating && <ServiceDialog panel={panel} service={null} onClose={() => go("institution")}/>}
        </>
    );
}

export function EditInstitutionScreen({ panel }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const { institution } = panel;
    const [category, setCategory] = useState(institution.category_id ?? null);
    const [form, setForm] = useState(() => Object.fromEntries(["name", "address", "description", "phone", "email"].map(key => [key, institution[key] ?? ""])));
    const [intervals, setIntervals] = useState(() => normalizeIntervals(institution.working_hours ?? []));
    const [enabled, setEnabled] = useState(institution.schedule.enabled);
    const input = (key, label, props) => <Field label={label} value={form[key]} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} {...props}/>;

    const save = () => {
        const text = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
        if (!text.name) return showMessage(t.editInstitutionMissingName, "error");
        if (text.email && !isValidEmail(text.email)) return showMessage(t.invalidEmailAddress, "error");
        try { validateIntervals(intervals, t); } catch (error) { return showMessage(error.message, "error"); }
        return mutate(async () => {
            // Najpierw grafik: konflikt z rezerwacją nie zmienia danych kontaktowych.
            await api.saveSchedule(institution.id, { ...institution.schedule, enabled, intervals,
                holidays: institution.schedule.holidays.map(({ holiday_date, description }) => ({ holiday_date, description })) });
            // Współrzędnych nie wysyłamy: PATCH pozostawia je bez zmian.
            try { await api.saveInstitution(institution.id, { ...text, category_id: category }); }
            catch (error) { throw new Error(`${t.institutionDataNotSaved}${error.message}`); }
            showMessage(t.editInstitutionSaved);
            go("institution");
        });
    };
    return (
        <>
            <PageHeader title={t.editInstitutionTitle} back={t.navInstitution} backPath="institution">
                <Button kind="secondary" title={t.cancel} onPress={() => go("institution")}/><Button icon="check" title={t.adminSave} onPress={save}/>
            </PageHeader>
            <Columns>
                <Col>
                    <Card title={t.webGeneral}>
                        <FieldRow>
                            {input("name", t.formName)}
                            <Select label={t.institutionCategory} placeholder={t.chooseCategory} value={category} onChange={setCategory} options={panel.categories.map(row => ({ value: row.id, label: row.name }))}/>
                        </FieldRow>
                        {input("address", t.institutionLocation, { icon: "map-pin" })}
                        {input("description", t.formDescription, { multiline: true })}
                        <FieldRow>{input("phone", t.institutionPhone)}{input("email", t.institutionEmail)}</FieldRow>
                        <InstitutionMap institution={institution} height={160}/>
                    </Card>
                </Col>
                <Col width={440}>
                    <Card title={t.webOpeningHours}>
                        <Toggle label={t.institutionCalendarEnabled} value={enabled} onChange={setEnabled}/>
                        <HoursEditor value={intervals} onChange={setIntervals} closedLabel={t.webClosed}/>
                    </Card>
                </Col>
            </Columns>
        </>
    );
}

export function ServiceScreen({ panel, id }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const service = panel.services.find(row => row.id === id);
    const employees = panel.employees.filter(row => row.service_ids.includes(id));
    const assigned = employees.map(row => row.id);
    const [selected, setSelected] = useState(assigned);
    const [search, setSearch] = useState("");
    const [dialog, setDialog] = useState(null);
    if (!service) return <PageHeader title={t.webNotFound} back={t.navInstitution} backPath="institution"/>;

    const dirty = selected.length !== assigned.length || selected.some(item => !assigned.includes(item));
    const saveEmployees = ids => mutate(async () => {
        // Każde przypisanie to osobny zapis; po błędzie stan jest ponownie czytany z serwera.
        for (const row of panel.employees) {
            const should = ids.includes(row.id);
            if (should !== row.service_ids.includes(id)) await api.saveEmployeeServices(row.id, should ? [...row.service_ids, id] : row.service_ids.filter(item => item !== id));
        }
        setSelected(ids);
        showMessage(t.serviceEmployeesSaved);
    });
    const remove = () => {
        setDialog(null);
        mutate(async () => {
            await api.deleteService(id);
            showMessage(t.serviceDeleted);
            go("institution");
        });
    };
    return (
        <>
            <PageHeader title={service.name} back={`${t.navInstitution} / ${t.adminServicesTitle}`} backPath="institution">
                <Button kind="danger" icon="trash-2" title={t.deleteService} onPress={() => setDialog("delete")}/><Button icon="edit-2" title={t.webEdit} onPress={() => setDialog("edit")}/>
            </PageHeader>
            <Columns>
                <Col>
                    <Stats><Stat label={t.maxQueueLength} value={service.max_queue_length}/><Stat label={t.durationLabel} value={minutes(service.standard_duration, t)}/><Stat label={t.webEmployees} value={employees.length}/></Stats>
                    <Card title={t.webService}><KeyValue label={t.formName}>{service.name}</KeyValue><KeyValue label={t.formDescription}>{service.description}</KeyValue></Card>
                    <Card title={t.webEmployees}>
                        <Table rows={employees} empty={t.adminNoEmployees} columns={[
                            { label: t.webEmployee, render: row => <Person person={row} name={fullName(row)}/> },
                            { label: t.adminRoom, width: 100, render: row => row.room || "—" },
                            { label: t.appointmentStatus, width: 120, render: row => <Badge label={t[EMPLOYEE_STATUS[row.status].label]} color={EMPLOYEE_STATUS[row.status].color}/> },
                            { label: "", width: 44, render: row => <IconButton plain icon="x" label={`${t.webRemove}: ${fullName(row)}`} onPress={() => saveEmployees(assigned.filter(item => item !== row.id))}/> },
                        ]}/>
                    </Card>
                </Col>
                <Col width={360}>
                    <Card title={t.webAssign}>
                        <T color={C.muted} style={{ lineHeight: 21 }}>{t.webAssignHint}</T>
                        <Search value={search} onChange={setSearch} placeholder={t.searchForEmployee} width="100%"/>
                        <Row style={{ flexWrap: "wrap", gap: 8 }}>
                            {panel.employees.filter(row => matches(fullName(row), search)).map(row => {
                                const on = selected.includes(row.id);
                                return <Chip key={row.id} label={fullName(row)} checked={on} onPress={() => setSelected(on ? selected.filter(item => item !== row.id) : [...selected, row.id])}/>;
                            })}
                        </Row>
                        <Button icon="check" title={t.adminSave} disabled={!dirty} onPress={() => saveEmployees(selected)}/>
                    </Card>
                </Col>
            </Columns>
            {dialog === "edit" && <ServiceDialog panel={panel} service={service} onClose={() => setDialog(null)}/>}
            {dialog === "delete" && <ConfirmDialog title={t.deleteService} text={`${service.name} ${t.webDeleteServiceText}`} confirm={t.deleteService} onConfirm={remove} onClose={() => setDialog(null)}/>}
        </>
    );
}
