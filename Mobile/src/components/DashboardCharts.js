import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { colors, radius, typography } from '../theme';
import { money } from '../screens/adminShared';

function niceMax(value) {
  if (!value || value <= 0) return 4000;
  const step = Math.pow(10, Math.floor(Math.log10(value)));
  const scaled = Math.ceil(value / step) * step;
  return Math.max(4, scaled);
}

export function RevenueBarChart({ data = [] }) {
  const [width, setWidth] = useState(320);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const height = 210;
  const pad = { top: 14, right: 10, bottom: 26, left: 42 };
  const plotW = Math.max(120, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    const rawMax = Math.max(0, ...data.map((d) => Number(d.revenue || 0)));
    return niceMax(rawMax);
  }, [data]);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));
  const stepX = data.length ? plotW / data.length : plotW;
  const barW = Math.max(10, Math.min(28, stepX * 0.56));
  const activeItem = selectedIndex !== null ? data[selectedIndex] : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Daily Revenue Analytics</Text>
          <Text style={styles.subtitle}>Pro-rata room &amp; folio revenue across active stays</Text>
        </View>
        <Text style={styles.unit}>INR</Text>
      </View>

      {activeItem && (
        <View style={styles.tooltipPill}>
          <Text style={styles.tooltipText}>
            {activeItem.date}: {money(activeItem.revenue)} ({activeItem.bookings} active stay{activeItem.bookings === 1 ? '' : 's'})
          </Text>
        </View>
      )}

      <View onLayout={(e) => setWidth(Math.max(220, Math.floor(e.nativeEvent.layout.width)))}>
        <Svg width={width} height={height}>
          {ticks.map((tick) => {
            const y = pad.top + plotH - (tick / maxVal) * plotH;
            return (
              <React.Fragment key={tick}>
                <Line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#EFECE4"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <SvgText
                  x={pad.left - 6}
                  y={y + 3}
                  fontSize="9"
                  fill="#6B655C"
                  textAnchor="end"
                >
                  {tick}
                </SvgText>
              </React.Fragment>
            );
          })}

          <Line
            x1={pad.left}
            y1={pad.top + plotH}
            x2={pad.left + plotW}
            y2={pad.top + plotH}
            stroke="#D6CFC2"
            strokeWidth={1}
          />

          {data.map((d, idx) => {
            const val = Math.max(0, Number(d.revenue || 0));
            const barH = maxVal > 0 ? Math.max(val > 0 ? 3 : 0, (val / maxVal) * plotH) : 0;
            const x = pad.left + idx * stepX + (stepX - barW) / 2;
            const y = pad.top + plotH - barH;
            const showLabel = data.length <= 8 || idx % 2 === 0 || idx === data.length - 1;
            return (
              <React.Fragment key={d.date || idx}>
                {barH > 0 && (
                  <Rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    fill={selectedIndex === idx ? '#7A3E48' : colors.wine}
                  />
                )}
                {showLabel && (
                  <SvgText
                    x={pad.left + idx * stepX + stepX / 2}
                    y={height - 6}
                    fontSize="9"
                    fill="#6B655C"
                    textAnchor="middle"
                  >
                    {d.date}
                  </SvgText>
                )}
              </React.Fragment>
            );
          })}
        </Svg>

        <View style={[StyleSheet.absoluteFill, styles.touchOverlay, { paddingLeft: pad.left, paddingRight: pad.right }]}>
          {data.map((d, idx) => (
            <Pressable
              key={d.date || idx}
              style={{ flex: 1, height: '100%' }}
              onPress={() => setSelectedIndex((prev) => (prev === idx ? null : idx))}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

export function OccupancyLineChart({ data = [], cancelledCount = 0 }) {
  const [width, setWidth] = useState(320);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const height = 210;
  const pad = { top: 14, right: 12, bottom: 26, left: 34 };
  const plotW = Math.max(120, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const ticks = [0, 25, 50, 75, 100];

  const points = useMemo(() => {
    if (!data.length) return [];
    return data.map((d, idx) => {
      const occ = Math.max(0, Math.min(100, Number(d.occupancy || 0)));
      const x = data.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (data.length - 1)) * plotW;
      const y = pad.top + plotH - (occ / 100) * plotH;
      return { ...d, occ, x, y };
    });
  }, [data, plotW, plotH, pad.left, pad.top]);

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const activeItem = selectedIndex !== null ? points[selectedIndex] : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Occupancy Rate &amp; Trends</Text>
          <Text style={styles.subtitle}>
            Cancellations in range: <Text style={styles.bold}>{cancelledCount}</Text>
          </Text>
        </View>
        <Text style={styles.unit}>% OCC</Text>
      </View>

      {activeItem && (
        <View style={styles.tooltipPill}>
          <Text style={styles.tooltipText}>
            {activeItem.date}: {activeItem.occ}% occupancy ({activeItem.bookings} room{activeItem.bookings === 1 ? '' : 's'})
          </Text>
        </View>
      )}

      <View onLayout={(e) => setWidth(Math.max(220, Math.floor(e.nativeEvent.layout.width)))}>
        <Svg width={width} height={height}>
          {ticks.map((tick) => {
            const y = pad.top + plotH - (tick / 100) * plotH;
            return (
              <React.Fragment key={tick}>
                <Line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#EFECE4"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <SvgText
                  x={pad.left - 6}
                  y={y + 3}
                  fontSize="9"
                  fill="#6B655C"
                  textAnchor="end"
                >
                  {tick}
                </SvgText>
              </React.Fragment>
            );
          })}

          {points.length > 1 && (
            <Polyline
              fill="none"
              stroke="#B6914F"
              strokeWidth={2.5}
              points={polylinePoints}
            />
          )}

          {points.map((p, idx) => {
            const showLabel = points.length <= 8 || idx % 2 === 0 || idx === points.length - 1;
            return (
              <React.Fragment key={p.date || idx}>
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={selectedIndex === idx ? 5 : 3.2}
                  fill={colors.wine}
                  stroke={colors.white}
                  strokeWidth={1}
                />
                {showLabel && (
                  <SvgText
                    x={p.x}
                    y={height - 6}
                    fontSize="9"
                    fill="#6B655C"
                    textAnchor="middle"
                  >
                    {p.date}
                  </SvgText>
                )}
              </React.Fragment>
            );
          })}
        </Svg>

        <View style={[StyleSheet.absoluteFill, styles.touchOverlay, { paddingLeft: pad.left, paddingRight: pad.right }]}>
          {points.map((p, idx) => (
            <Pressable
              key={p.date || idx}
              style={{ flex: 1, height: '100%' }}
              onPress={() => setSelectedIndex((prev) => (prev === idx ? null : idx))}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E6E0D4',
    borderRadius: radius.lg,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontFamily: typography.heading,
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1917',
  },
  subtitle: {
    fontFamily: typography.sans,
    fontSize: 12,
    color: '#6B655C',
    marginTop: 2,
  },
  bold: {
    fontWeight: '700',
    color: '#1C1917',
  },
  unit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#78716C',
    marginTop: 4,
  },
  tooltipPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FAF4EB',
    borderWidth: 1,
    borderColor: '#E6DEC8',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 6,
  },
  tooltipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.wine,
  },
  touchOverlay: {
    flexDirection: 'row',
  },
});
