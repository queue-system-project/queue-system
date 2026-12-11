import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from "react-native-svg";
import { C } from "../theme";
import { Row, T } from "./ui";

const H = 250, TOP = 34, BOTTOM = 34, SIDE = 24;

export function LineChart({ data, label }) {
    const [width, setWidth] = useState(0);
    const max = Math.max(...data.map(item => item.value), 1);
    const base = H - BOTTOM;
    const points = data.map((item, i) => ({ ...item,
        x: SIDE + (i * (width - SIDE * 2)) / Math.max(data.length - 1, 1),
        y: base - (item.value / max) * (base - TOP) }));
    const line = points.map(point => `${point.x},${point.y}`).join(" ");
    // Na wąskim wykresie podpisujemy co drugą lub co trzecią godzinę.
    const step = Math.max(1, Math.ceil((data.length * 46) / Math.max(width, 1)));
    const summary = data.filter(item => item.value).map(item => `${item.label} – ${item.value}`).join(", ") || "0";
    return (
        <View role="img" aria-label={`${label}: ${summary}`} style={{ height: H }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && (
                <Svg width={width} height={H}>
                    {[0, 0.5, 1].map(part => <Line key={part} x1={0} x2={width} y1={base - part * (base - TOP)} y2={base - part * (base - TOP)} stroke={C.border}/>)}
                    <Polygon points={`${points[0].x},${base} ${line} ${points.at(-1).x},${base}`} fill={C.purple} fillOpacity={0.08}/>
                    <Polyline points={line} fill="none" stroke={C.purple} strokeWidth={2.5} strokeLinejoin="round"/>
                    {points.map((point, i) => (
                        <React.Fragment key={point.label}>
                            <Circle cx={point.x} cy={point.y} r={4} fill={C.white} stroke={C.purple} strokeWidth={2.5}/>
                            {point.value > 0 && <SvgText x={point.x} y={point.y - 12} fontSize={12} fontFamily="Montserrat-SemiBold" fill={C.purple} textAnchor="middle">{point.value}</SvgText>}
                            {i % step === 0 && <SvgText x={point.x} y={H - 8} fontSize={11} fontFamily="Montserrat-Regular" fill={C.muted} textAnchor="middle">{point.label}</SvgText>}
                        </React.Fragment>
                    ))}
                </Svg>
            )}
        </View>
    );
}

// rows: [{ key, label, value, text, color }]; max: wspólna skala, domyślnie największa wartość.
export function Bars({ rows, labelWidth = 120, textColor = C.black, max }) {
    const top = max ?? Math.max(...rows.map(row => row.value || 0), 1);
    return (
        <View style={{ gap: 10 }}>
            {rows.map(row => (
                <Row key={row.key} style={{ minHeight: 18 }}>
                    <T size={12} weight="Medium" color={textColor} numberOfLines={1} style={{ width: labelWidth }}>{row.label}</T>
                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
                        {row.value > 0 && <View style={{ width: `${(row.value / top) * 85}%`, minWidth: 12, height: 12, borderRadius: 6, backgroundColor: row.color ?? C.purple }}/>}
                        <T size={12} weight="SemiBold" color={textColor}>{row.text ?? row.value}</T>
                    </View>
                </Row>
            ))}
        </View>
    );
}
