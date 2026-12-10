import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Overlay pengukuran performa (FPS, CPU estimasi, RAM) hanya untuk development.
// Tampilkan dengan prop `visible` (default true saat __DEV__). Tidak mengubah
// alur login, autentikasi, atau secure storage.
type PerfStats = {
  fps: number;
  cpu: number; // estimasi % dari frame time vs target 16.67ms (60fps)
  ram: number | null; // MB, hanya tersedia di web (performance.memory)
};

export default function PerformanceMonitor({
  visible = __DEV__,
}: { visible?: boolean }): React.JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<PerfStats>({ fps: 0, cpu: 0, ram: null });
  const frameRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const rafRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    lastTimeRef.current = performance.now();

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const dt = now - lastTimeRef.current;
      lastTimeRef.current = now;
      frameRef.current += 1;
      elapsedRef.current += dt;

      // Hitung FPS tiap ~1 detik.
      if (elapsedRef.current >= 1000) {
        const elapsed = elapsedRef.current;
        const fps = Math.round((frameRef.current * 1000) / elapsed);
        // Estimasi CPU: semakin dekat frame time ke 16.67ms, semakin rendah beban render per-frame.
        const frameMs = elapsed / Math.max(frameRef.current, 1);
        const cpu = Math.min(100, Math.max(0, Math.round((frameMs / 16.67) * 100)));
        let ram: number | null = null;
        if (typeof performance !== 'undefined' && (performance as any).memory) {
          ram = Math.round(((performance as any).memory.usedJSHeapSize / 1048576) * 10) / 10;
        }
        setStats({ fps, cpu, ram });
        frameRef.current = 0;
        elapsedRef.current = 0;
      }

      rafRef.current = setTimeout(tick, 0);
    };

    rafRef.current = setTimeout(tick, 0);
    return () => {
      active = false;
      if (rafRef.current) clearTimeout(rafRef.current);
    };
  }, [visible]);

  if (!visible) return null;

  const ramText = stats.ram == null ? 'n/a' : `${stats.ram} MB`;

  if (!open) {
    return (
      <View style={styles.rootCollapsed} pointerEvents="box-none">
        <Pressable
          style={styles.fab}
          onPress={() => setOpen(true)}
          accessibilityLabel="Buka monitor performa"
          accessibilityRole="button"
        >
          <Ionicons name="speedometer-outline" size={18} color="#22C55E" />
          <Text style={styles.fabText}>{stats.fps || '-'}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>Perf Monitor (dev)</Text>
          <Pressable
            style={styles.closeBtn}
            onPress={() => setOpen(false)}
            accessibilityLabel="Tutup monitor performa"
            accessibilityRole="button"
          >
            <Ionicons name="close-outline" size={16} color="#fff" />
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>FPS</Text>
          <Text style={styles.value}>{stats.fps}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>CPU est.</Text>
          <Text style={styles.value}>{stats.cpu}%</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>RAM</Text>
          <Text style={styles.value}>{ramText}</Text>
        </View>
        <Text style={styles.hint}>
          React DevTools Profiler & Perf Monitor (DevMenu) untuk detail layanan.
        </Text>
      </View>
    </View>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 9999,
    width: Math.min(220, width - 20),
  },
  rootCollapsed: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 9999,
  },
  fab: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: {
    color: '#22C55E',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  value: {
    color: '#22C55E',
    fontSize: 13,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  hint: {
    color: '#6B7280',
    fontSize: 9,
    marginTop: 8,
    lineHeight: 13,
  },
});
