import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {
  Clock,
  ShieldCheck,
  Building2,
  BookOpen,
  Cpu,
  GraduationCap,
  Wrench,
  Trophy,
  Navigation,
  Car,
  MapPin,
  CheckCircle2,
  DoorOpen,
  Calendar,
  Layers,
} from 'lucide-react-native';
import { BUILDING_MAP } from '@/lib/buildingLogic';
import { theme } from '@/lib/theme';
import type { EntryRecord } from '@/lib/types';
import { useProfile } from '@/lib/useProfile';

type FilterType = 'all' | 'buildings' | 'gate' | 'active';

export default function HistoryScreen() {
  const { profile, loading, reload } = useProfile();
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  if (loading || !profile) {
    return (
      <View style={styles.loadingScreen}>
        <ShieldCheck size={36} color={theme.accent} />
        <ActivityIndicator color={theme.accent} style={{ marginTop: 12 }} />
        <Text style={styles.loadingText}>Loading Campus Logs...</Text>
      </View>
    );
  }

  const entries = profile.entries || [];

  // Filter entries according to selected tab
  const filteredEntries = entries.filter((entry) => {
    const isGate =
      entry.type === 'gate' ||
      entry.buildingCode?.toLowerCase().includes('gate') ||
      entry.buildingName?.toLowerCase().includes('gate');

    if (activeFilter === 'active') return !entry.exitTime;
    if (activeFilter === 'gate') return isGate;
    if (activeFilter === 'buildings') return !isGate;
    return true; // 'all'
  });

  // Calculate stats
  const activeSession = entries.find((e) => !e.exitTime);
  const distinctLocations = new Set(
    entries.map((e) => e.buildingCode || e.buildingName || 'Main Gate')
  ).size;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.accent} />
        }
      >
        {/* Header Block */}
        <View style={styles.header}>
          <Text style={styles.headerSub}>SVSU ACCESS AUDIT</Text>
          <Text style={styles.headerTitle}>Campus & Building History</Text>
          <Text style={styles.headerDesc}>
            Access logs across academic blocks, labs, library & perimeter gates.
          </Text>
        </View>

        {/* 3-Column Metrics Ribbon */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricNumber}>{entries.length}</Text>
            <Text style={styles.metricLabel}>Total Scans</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricNumber}>{distinctLocations}</Text>
            <Text style={styles.metricLabel}>Locations</Text>
          </View>

          <View style={[styles.metricCard, activeSession && styles.activeMetricCard]}>
            <View style={styles.statusIndicatorRow}>
              <View style={[styles.pulseDot, { backgroundColor: activeSession ? theme.success : '#71717a' }]} />
              <Text
                style={[
                  styles.metricStatusText,
                  { color: activeSession ? theme.success : theme.textMuted },
                ]}
                numberOfLines={1}
              >
                {activeSession ? (activeSession.buildingCode || 'Active') : 'Exited'}
              </Text>
            </View>
            <Text style={styles.metricLabel}>
              {activeSession ? 'Inside Now' : 'Off-Campus'}
            </Text>
          </View>
        </View>

        {/* Filter Chips Bar */}
        <View style={styles.filterBar}>
          <FilterChip
            label="All Scans"
            count={entries.length}
            active={activeFilter === 'all'}
            onPress={() => setActiveFilter('all')}
          />
          <FilterChip
            label="🏢 Buildings"
            count={entries.filter((e) => e.type !== 'gate' && !e.buildingName?.includes('Gate')).length}
            active={activeFilter === 'buildings'}
            onPress={() => setActiveFilter('buildings')}
          />
          <FilterChip
            label="🚪 Main Gates"
            count={entries.filter((e) => e.type === 'gate' || e.buildingName?.includes('Gate')).length}
            active={activeFilter === 'gate'}
            onPress={() => setActiveFilter('gate')}
          />
          <FilterChip
            label="🟢 Active"
            count={entries.filter((e) => !e.exitTime).length}
            active={activeFilter === 'active'}
            onPress={() => setActiveFilter('active')}
          />
        </View>

        {/* Entries List */}
        {filteredEntries.length > 0 ? (
          <View style={{ gap: 12 }}>
            {filteredEntries.map((entry) => (
              <BuildingEntryCard key={entry.id} entry={entry} />
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Clock size={32} color={theme.textMuted} style={{ marginBottom: 10, opacity: 0.5 }} />
            <Text style={styles.emptyText}>No matching logs</Text>
            <Text style={styles.emptySubText}>
              {activeFilter === 'active'
                ? 'You are not checked into any building or gate right now.'
                : 'No access scans found for this category.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function FilterChip({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.filterChip, active && styles.filterChipActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
        {label}
      </Text>
      <View style={[styles.filterBadge, active && styles.filterBadgeActive]}>
        <Text style={[styles.filterBadgeText, active && styles.filterBadgeTextActive]}>
          {count}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function BuildingEntryCard({ entry }: { entry: EntryRecord }) {
  const isInside = !entry.exitTime;

  // Resolve metadata: name, code, location, icon
  const info = resolveBuildingMeta(entry);

  // Time & Duration
  const entryDate = new Date(entry.entryTime);
  const formattedDate = entryDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const inTime = entryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const outTime = entry.exitTime
    ? new Date(entry.exitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  const durationStr = formatDuration(entry.entryTime, entry.exitTime);

  return (
    <View style={[styles.card, isInside && styles.activeCard]}>
      {/* Top Row: Icon + Building Name + Status */}
      <View style={styles.cardTopRow}>
        <View style={styles.cardHeaderLeft}>
          <View style={[styles.locationIconWrap, { backgroundColor: info.accentColor + '18' }]}>
            {info.icon}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.buildingNameText} numberOfLines={1}>
                {info.name}
              </Text>
              <View style={[styles.codeTag, { borderColor: info.accentColor + '55' }]}>
                <Text style={[styles.codeTagText, { color: info.accentColor }]}>{info.code}</Text>
              </View>
            </View>
            <Text style={styles.locationSubtitle} numberOfLines={1}>
              {info.location}
            </Text>
          </View>
        </View>

        {/* Live Status Tag */}
        <View
          style={[
            styles.statusTag,
            isInside ? styles.statusTagInside : styles.statusTagCompleted,
          ]}
        >
          {isInside && <View style={styles.pulseDotGreen} />}
          <Text style={[styles.statusTagText, { color: isInside ? '#4ade80' : theme.textMuted }]}>
            {isInside ? 'INSIDE' : 'EXITED'}
          </Text>
        </View>
      </View>

      {/* Middle: In / Out Timing Details */}
      <View style={styles.timingStrip}>
        <View style={styles.timingCol}>
          <Text style={styles.timingLabel}>CHECK-IN</Text>
          <Text style={styles.timingValue}>{inTime}</Text>
        </View>

        <View style={styles.timingDivider} />

        <View style={styles.timingCol}>
          <Text style={styles.timingLabel}>CHECK-OUT</Text>
          <Text style={[styles.timingValue, !outTime && { color: '#4ade80' }]}>
            {outTime || 'Currently Inside'}
          </Text>
        </View>

        <View style={styles.timingDivider} />

        <View style={styles.timingCol}>
          <Text style={styles.timingLabel}>DURATION</Text>
          <Text style={styles.timingValueSmall}>{durationStr}</Text>
        </View>
      </View>

      {/* Bottom Footer: Date & Registered Vehicle */}
      <View style={styles.cardFooter}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Calendar size={11} color={theme.textMuted} />
          <Text style={styles.footerDateText}>{formattedDate}</Text>
        </View>

        {entry.vehicleNo ? (
          <View style={styles.vehicleBadge}>
            <Car size={10} color="#60a5fa" />
            <Text style={styles.vehicleBadgeText}>{entry.vehicleNo}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Resolves building name, code, specific location, and stylized Lucide icon.
 */
function resolveBuildingMeta(entry: EntryRecord) {
  const code = (entry.buildingCode || entry.buildingId || entry.building?.code || '').trim();
  const name = (entry.buildingName || entry.building?.name || '').trim();

  // 1. Campus Gate Check
  if (
    entry.type === 'gate' ||
    code.toLowerCase().includes('gate') ||
    name.toLowerCase().includes('gate')
  ) {
    return {
      name: name || 'Campus Main Gate (North)',
      code: code || 'GATE 1',
      location: entry.location || 'Perimeter Vehicle & Pedestrian Checkpoint',
      icon: <Navigation size={16} color="#60a5fa" />,
      accentColor: '#3b82f6',
    };
  }

  // 2. Library
  if (code.toLowerCase() === 'library' || name.toLowerCase().includes('library')) {
    return {
      name: name || 'Central Library',
      code: 'LIBRARY',
      location: entry.location || 'Central Knowledge Wing • Reading Halls',
      icon: <BookOpen size={16} color="#38bdf8" />,
      accentColor: '#38bdf8',
    };
  }

  // 3. Workshop Block
  if (code.toLowerCase() === 'workshop' || name.toLowerCase().includes('workshop')) {
    return {
      name: name || 'Workshop & Innovation Lab',
      code: 'WORKSHOP',
      location: entry.location || 'Mechanical & Robotics Floor',
      icon: <Wrench size={16} color="#f59e0b" />,
      accentColor: '#f59e0b',
    };
  }

  // 4. Gymnasium / Sports
  if (code.toLowerCase() === 'gym' || code.toLowerCase() === 'gymnasium' || name.toLowerCase().includes('gym')) {
    return {
      name: name || 'Sports Complex & Gymnasium',
      code: 'GYM',
      location: entry.location || 'Indoor Fitness & Badminton Court',
      icon: <Trophy size={16} color="#fb923c" />,
      accentColor: '#fb923c',
    };
  }

  // 5. Building 2 East (Engineering & Tech)
  if (code === '2E' || name.includes('2 East')) {
    return {
      name: name || 'Building 2 East',
      code: '2E',
      location: entry.location || 'Engineering & Technology Wing',
      icon: <Cpu size={16} color="#34d399" />,
      accentColor: '#34d399',
    };
  }

  // 6. Building 1 East (Admin)
  if (code === '1E' || code === 'Admin' || name.includes('1 East') || name.includes('Admin')) {
    return {
      name: name || 'Building 1 East',
      code: '1E',
      location: entry.location || 'Administrative & Registrar Block',
      icon: <Building2 size={16} color="#c084fc" />,
      accentColor: '#c084fc',
    };
  }

  // 7. Building 2 West / 3W / 3E lookup from BUILDING_MAP
  const mapItem = BUILDING_MAP.find((b) => b.code === code);
  if (mapItem) {
    return {
      name: mapItem.name,
      code: mapItem.code,
      location: entry.location || 'Academic & Lecture Block',
      icon: <GraduationCap size={16} color="#a78bfa" />,
      accentColor: '#a78bfa',
    };
  }

  // Fallback generic block
  return {
    name: name || `Academic Block ${code || 'Campus'}`,
    code: code || 'CAMPUS',
    location: entry.location || 'SVSU Facility Access Point',
    icon: <DoorOpen size={16} color="#94a3b8" />,
    accentColor: '#94a3b8',
  };
}

/**
 * Computes human-friendly duration string (e.g., "42m elapsed", "2h 15m")
 */
function formatDuration(startTime: string, endTime?: string | null): string {
  const start = new Date(startTime).getTime();
  const end = endTime ? new Date(endTime).getTime() : Date.now();
  const diffMinutes = Math.max(1, Math.floor((end - start) / (1000 * 60)));

  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;

  if (hours > 0) {
    return endTime ? `${hours}h ${mins}m` : `${hours}h ${mins}m in session`;
  }
  return endTime ? `${mins}m` : `${mins}m elapsed`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  loadingScreen: { flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: theme.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginTop: 12 },
  scroll: { padding: 16, paddingTop: 24, paddingBottom: 36 },

  header: { marginBottom: 16, gap: 3 },
  headerSub: { color: theme.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { color: theme.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  headerDesc: { color: theme.textMuted, fontSize: 11, lineHeight: 16 },

  // Metrics Ribbon
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#141418',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 10,
    alignItems: 'center',
    gap: 3,
  },
  activeMetricCard: {
    borderColor: 'rgba(34, 197, 94, 0.3)',
    backgroundColor: 'rgba(34, 197, 94, 0.05)',
  },
  metricNumber: {
    color: '#fafafa',
    fontSize: 16,
    fontWeight: '800',
  },
  statusIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricStatusText: {
    fontSize: 13,
    fontWeight: '800',
  },
  metricLabel: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  // Filter Bar
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  filterChipActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3b82f6',
  },
  filterChipText: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: '#93c5fd',
  },
  filterBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  filterBadgeActive: {
    backgroundColor: '#3b82f6',
  },
  filterBadgeText: {
    color: theme.textMuted,
    fontSize: 9,
    fontWeight: '800',
  },
  filterBadgeTextActive: {
    color: '#ffffff',
  },

  // Entry Card
  card: {
    backgroundColor: '#141418',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
    gap: 12,
  },
  activeCard: {
    borderColor: 'rgba(34, 197, 94, 0.35)',
    backgroundColor: '#121914',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  locationIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buildingNameText: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  codeTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  codeTagText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  locationSubtitle: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },

  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusTagInside: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  statusTagCompleted: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  pulseDotGreen: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22c55e',
  },
  statusTagText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // Timing Strip
  timingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  timingCol: {
    alignItems: 'center',
    gap: 2,
  },
  timingLabel: {
    color: theme.textMuted,
    fontSize: 8,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  timingValue: {
    color: '#fafafa',
    fontSize: 11,
    fontWeight: '700',
  },
  timingValueSmall: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '700',
  },
  timingDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  // Card Footer
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.04)',
  },
  footerDateText: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  vehicleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  vehicleBadgeText: {
    color: '#60a5fa',
    fontSize: 9,
    fontWeight: '800',
  },

  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  emptyText: { color: theme.text, fontSize: 13, fontWeight: '700' },
  emptySubText: { color: theme.textMuted, fontSize: 11, textAlign: 'center', marginTop: 4, lineHeight: 16 },
});
