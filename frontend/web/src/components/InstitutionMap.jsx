import React from "react";

const DELTA = 0.006;

// Ta sama mapa OpenStreetMap co w InstitutionMap.web.jsx aplikacji mobilnej.
export default function InstitutionMap({ institution, height = 190 }) {
    if (institution.latitude == null || institution.longitude == null) return null;
    const lat = Number(institution.latitude), lon = Number(institution.longitude);
    const bbox = [lon - DELTA, lat - DELTA, lon + DELTA, lat + DELTA].join(",");
    return <iframe title={institution.name} loading="lazy" style={{ width: "100%", height, border: 0, borderRadius: 16 }}
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`}/>;
}
