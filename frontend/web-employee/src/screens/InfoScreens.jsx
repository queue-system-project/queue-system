import React, { useState } from "react";
import { Image, View } from "react-native";
import { HoursList } from "../../../web/src/components/hours";
import InstitutionMap from "../../../web/src/components/InstitutionMap";
import { PageHeader } from "../../../web/src/components/Shell";
import { Avatar, Badge, Card, Col, Columns, Icon, Row, Search, T, Table } from "../../../web/src/components/ui";
import { useLanguage } from "../../../web/src/context/LanguageContext";
import { StatisticCards } from "../../../web/src/screens/EmployeesScreen";
import { C } from "../../../web/src/theme";
import { delay, fullName, matches, minutes } from "../../../web/src/utils/format";
import { isShiftActive } from "../../../client/src/utils/employee/shift";

export function StatisticScreen({ panel }) {
    const { t } = useLanguage();
    return (
        <>
            <PageHeader title={t.statisticTitle} sub={t.empStatisticSub}/>
            <StatisticCards employeeId={panel.employee.id} refreshKey={panel.entries.length}/>
        </>
    );
}

// Podgląd instytucji bez edycji: zmiany wprowadza administrator.
export function InstitutionScreen({ institution }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const contact = [["map-pin", institution.address], ["phone", institution.phone], ["mail", institution.email]].filter(([, value]) => value);
    return (
        <>
            <PageHeader title={t.navInstitution} sub={t.empInstitutionSub}/>
            <Columns>
                <Col>
                    <Card>
                        <Row style={{ gap: 20 }}>
                            {institution.photo_url ? <Image source={{ uri: institution.photo_url }} style={{ width: 88, height: 88, borderRadius: 44 }} alt=""/>
                                : <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: C.lavender, alignItems: "center", justifyContent: "center" }}><Icon name="briefcase" size={34} color={C.purple}/></View>}
                            <View style={{ flex: 1, gap: 8 }}>
                                <T size={22} weight="SemiBold">{institution.name}</T>
                                {!!institution.description && <T color={C.dark} style={{ lineHeight: 21 }}>{institution.description}</T>}
                            </View>
                        </Row>
                    </Card>
                    <Card title={t.adminServicesTitle} right={<Search value={search} onChange={setSearch} placeholder={t.searchForServices} width={240}/>}>
                        <Table rows={institution.services.filter(row => matches(row.name, search))} empty={t.adminNoServices}
                            columns={[
                                { label: t.webService, render: row => <View style={{ gap: 2 }}><T weight="SemiBold">{row.name}</T>{!!row.description && <T size={12} color={C.muted} numberOfLines={1}>{row.description}</T>}</View> },
                                { label: t.durationLabel, width: 74, render: row => minutes(row.standard_duration, t) },
                                { label: t.webRemaining, width: 100, render: row => <Badge label={row.max_queue_length == null ? "—" : `${row.spots} ${t.webSpots}`}/> },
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
        </>
    );
}

// Usługi i grafik ustala administrator, dlatego profil jest tylko do odczytu.
export function ProfileScreen({ panel, institution, user }) {
    const { t } = useLanguage();
    const { employee } = panel;
    const own = employee.working_hours.length > 0;
    return (
        <>
            <PageHeader title={t.empNavProfile} sub={t.empProfileSub}/>
            <Columns>
                <Col width={340}>
                    <Card style={{ alignItems: "center" }}>
                        <Avatar person={{ ...employee, profile_image: user.profile_image }} size={140}/>
                        {isShiftActive(employee) ? <Badge label={t.empStatusActive} color={C.green}/> : <Badge label={t.empStatusOffline} color={C.border}/>}
                        <T size={22} weight="SemiBold" style={{ textAlign: "center" }}>{fullName(employee)}</T>
                        {!!user.email && <Row style={{ gap: 8 }}><Icon name="mail" size={16} color={C.purple}/><T>{user.email}</T></Row>}
                        {!!user.phone && <Row style={{ gap: 8 }}><Icon name="phone" size={16} color={C.purple}/><T>{user.phone}</T></Row>}
                        {!!employee.room && <Row style={{ gap: 8 }}><Icon name="map-pin" size={16} color={C.purple}/><T>{t.adminRoom} {employee.room}</T></Row>}
                    </Card>
                    {institution && <Card title={t.navInstitution}><T size={15} weight="SemiBold">{institution.name}</T><T size={13} color={C.muted}>{institution.address}</T></Card>}
                </Col>
                <Col>
                    <Card title={t.employeeServices}>
                        {!employee.services.length && <T color={C.muted}>{t.webNoServices}</T>}
                        {employee.services.map(row => (
                            <View key={row.id} style={{ padding: 16, gap: 6, borderRadius: 16, borderWidth: 1, borderColor: C.border }}>
                                <Row style={{ justifyContent: "space-between" }}><T size={15} weight="SemiBold">{row.name}</T><T size={13} color={C.muted}>{minutes(row.standard_duration, t)}</T></Row>
                                {!!row.description && <T color={C.dark} style={{ lineHeight: 21 }}>{row.description}</T>}
                            </View>
                        ))}
                    </Card>
                    <Card title={t.workingHoursTitle} right={!own && <Badge label={t.webInherits} color={C.lavender}/>}>
                        <HoursList intervals={own ? employee.working_hours : institution?.working_hours ?? []} closedLabel={t.dayOff}/>
                    </Card>
                </Col>
            </Columns>
        </>
    );
}
