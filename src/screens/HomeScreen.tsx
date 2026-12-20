import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView,
  RefreshControl, ActivityIndicator, useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../components/Header';
import ReportList from '../components/ReportList';
import OfflineBanner from '../components/OfflineBanner';
import { SkeletonLoader, SkeletonCard } from '../components/SkeletonLoader';
import { colors, shadow } from '../constants/theme';
import type { IconName } from '../constants/theme';
import { notify, confirmDialog } from '../utils/dialog';
import { kategoriError, PESAN_API } from '../services/apiClient';
import type { Laporan, StatusLaporan, LaporanBaru } from '../services/laporanApi';
import { getCuaca } from '../services/cuacaApi';
import CuacaCard from '../components/CuacaCard';
import type { CuacaInfo } from '../types/cuaca';
import { useAuth } from '../context/auth-context';

export type AppScreen = 'home' | 'peta' | 'buat' | 'profil' | 'riwayat';

const FILTERS: { id: string; label: string; icon: IconName }[] = [
  { id: 'semua', label: 'Semua', icon: 'apps' },
  { id: '💡', label: 'Lampu', icon: 'bulb' },
  { id: '🕳️', label: 'Jalan', icon: 'construct' },
  { id: '🌊', label: 'Air', icon: 'water' },
  { id: '🗑️', label: 'Sampah', icon: 'trash' },
];

const ERR_META: Record<string, { icon: IconName; bg: string; fg: string }> = {
  offline:  { icon: 'cloud-offline-outline', bg: colors.dangerBg,  fg: colors.danger },
  notfound: { icon: 'search-outline',        bg: colors.warningBg, fg: colors.warning },
  server:   { icon: 'server-outline',        bg: colors.dangerBg,  fg: colors.danger },
  timeout:  { icon: 'time-outline',          bg: colors.warningBg, fg: colors.warning },
};

export default function HomeScreen({
  laporan = [], onNavigate = () => {}, loading = false,
  error = '', onRefresh = () => {}, onDelete = async () => {},
  onUpdateStatus = null, onRequestCancel = null, onResolveCancel = null,
}: {
  laporan?: Laporan[];
  onNavigate?: (screen: AppScreen) => void;
  loading?: boolean;
  error?: string | Error | null;
  onRefresh?: () => Promise<unknown> | void;
  onDelete?: (id: string | number | null) => Promise<unknown> | void;
  onUpdateStatus?: ((id: string | number | null, status: StatusLaporan) => Promise<unknown>) | null;
  onRequestCancel?: ((id: string | number | null, alasan: string) => Promise<unknown>) | null;
  onResolveCancel?: ((id: string | number | null, setujui: boolean) => Promise<unknown>) | null;
}): React.JSX.Element {
  const { user } = useAuth();
  const role = user?.role ?? 'user';
  const { width } = useWindowDimensions();
  const isLayarLebar = width >= 600;
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('semua');
  const [mencoba, setMencoba] = useState(false);   // TASK 02: feedback saat retry ditekan


  const [cuaca, setCuaca] = useState<CuacaInfo | null>(null);
  const [cuacaLoading, setCuacaLoading] = useState(true);
  const [cuacaError, setCuacaError] = useState<unknown>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const muatCuaca = (): void => {
    setCuacaLoading(true);
    setCuacaError(null);
    getCuaca()
      .then((data: CuacaInfo) => { if (mounted.current) setCuaca(data); })       // .then(): sukses -> simpan data
      .catch((e: unknown) => { if (mounted.current) setCuacaError(e); })         // .catch(): gagal -> simpan error
      .finally(() => { if (mounted.current) setCuacaLoading(false); });          // .finally(): matikan loading
  };

  // useEffect: ambil cuaca sekali saat layar pertama dibuka.
  useEffect(() => { muatCuaca(); }, []);
  // ============================================================

  // TASK 02: retry — tombol "Coba Lagi" memicu request ulang.
  const cobaLagi = async (): Promise<void> => {
    setMencoba(true);
    try { await onRefresh(); } finally { setMencoba(false); }
  };

  const stats = useMemo(() => ({
    total: laporan.length,
    diverifikasi: laporan.filter((x) => x.status === 'Diverifikasi').length,
    dikerjakan: laporan.filter((x) => x.status === 'Dikerjakan').length,
    selesai: laporan.filter((x) => x.status === 'Selesai').length,
  }), [laporan]);

  const tampil = useMemo(() => {
    const q = query.trim().toLowerCase();
    return laporan.filter((x) => {
      const cocokFilter = filter === 'semua' || x.emoji === filter;
      const cocokQuery = !q || x.judul.toLowerCase().includes(q) || x.lokasi.toLowerCase().includes(q);
      return cocokFilter && cocokQuery;
    });
  }, [laporan, query, filter]);

  return (
    <View style={styles.container}>
      <Header
        onBell={() => notify('Notifikasi', 'Belum ada notifikasi baru. Laporanmu akan muncul di sini.')}
        onAvatar={() => onNavigate('profil')}
      />
      {/* TASK 03: banner otomatis saat internet terputus */}
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={async () => { await onRefresh(); }} tintColor={colors.primary} />}
      >
        {/* MODUL 3 — CUACA MALANG (Open-Meteo): loading / error / data */}
        {cuacaLoading ? (
          <View style={styles.cuacaSkeleton}>
            <SkeletonLoader rows={2} height={18} />
            <SkeletonLoader rows={2} height={14} />
          </View>
        ) : cuacaError ? (() => {
          // Error cuaca: pesan sesuai kategori (offline/404/500/timeout) + Coba Lagi.
          const jenis = kategoriError(cuacaError);
          const meta = ERR_META[jenis] || { icon: 'alert-circle-outline' as IconName, bg: colors.dangerBg, fg: colors.danger };
          return (
            <View style={styles.cuacaError}>
              <View style={[styles.cuacaErrIcon, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={24} color={meta.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cuacaErrTitle}>Cuaca tidak termuat</Text>
                <Text style={styles.cuacaErrText}>
                  {(cuacaError as Error)?.message || PESAN_API.gagal}
                </Text>
              </View>
              <Pressable
                style={styles.cuacaRetry}
                onPress={muatCuaca}
                accessibilityRole="button" accessibilityLabel="Coba lagi cuaca"
              >
                <Ionicons name="refresh" size={15} color="#fff" />
                <Text style={styles.cuacaRetryText}>Coba Lagi</Text>
              </Pressable>
            </View>
          );
        })() : cuaca ? (
          <CuacaCard cuaca={cuaca} />
        ) : null}

        {/* SEARCH */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={19} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari laporan / lokasi…"
            placeholderTextColor={colors.placeholder}
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Cari laporan"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Hapus pencarian">
              <Ionicons name="close-circle" size={19} color={colors.placeholder} />
            </Pressable>
          ) : (
            <Pressable
              style={styles.searchFilter}
              onPress={() => notify('Filter', 'Gunakan chip kategori di bawah untuk memfilter.')}
              accessibilityLabel="Filter pencarian"
            >
              <Ionicons name="options-outline" size={18} color={colors.primary} />
            </Pressable>
          )}
        </View>

        {/* HERO BANNER */}
        <LinearGradient colors={colors.primaryGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroDeco1} />
          <View style={styles.heroDeco2} />
          <View style={{ flex: 1 }}>
            <View style={styles.heroPill}>
              <Ionicons name="flash" size={12} color="#C7BFFF" />
              <Text style={styles.heroPillText}>Respon cepat • Transparan</Text>
            </View>
            <Text style={styles.heroTitle}>Lapor Kerusakan,{'\n'}Pantau Perbaikan</Text>
            <Text style={styles.heroSub}>Foto, laporkan, dan pantau fasilitas umum di lingkunganmu.</Text>
            <View style={styles.heroBtns}>
              {role !== 'teknisi' && (
                <Pressable
                  style={({ pressed }) => [styles.heroPrimary, pressed && { opacity: 0.85 }]}
                  onPress={() => onNavigate('buat')}
                  accessibilityRole="button" accessibilityLabel="Buat laporan baru"
                >
                  <Ionicons name="add-circle" size={19} color={colors.primary} />
                  <Text style={styles.heroPrimaryText}>Buat Laporan</Text>
                </Pressable>
              )}
              <Pressable
                style={styles.heroGhost}
                onPress={onRefresh}
                accessibilityRole="button" accessibilityLabel="Muat ulang laporan"
              >
                <Ionicons name="refresh" size={17} color="#fff" />
              </Pressable>
            </View>
          </View>
          {!isLayarLebar && (
            <View style={styles.heroArt}>
              <View style={styles.heroArtCircle}>
                <Ionicons name="construct" size={44} color="#fff" />
              </View>
              <View style={styles.heroMini}>
                <Ionicons name="checkmark-circle" size={15} color="#4ADE80" />
                <Text style={styles.heroMiniText}>Terverifikasi</Text>
              </View>
            </View>
          )}
        </LinearGradient>

        {/* STATS */}
        <View style={styles.stats}>
          <Stat icon="layers" value={stats.total} label="Total" tint={colors.primaryLight} fg={colors.primary} />
          <Stat icon="shield-checkmark" value={stats.diverifikasi} label="Diverifikasi" tint="#FEF3C7" fg="#B45309" />
          <Stat icon="hammer" value={stats.dikerjakan} label="Dikerjakan" tint="#DBEAFE" fg="#1D4ED8" />
          <Stat icon="flag" value={stats.selesai} label="Selesai" tint="#DCFCE7" fg="#15803D" />
        </View>

        {/* FILTER */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
          {FILTERS.map((f) => {
            const aktif = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.chip, aktif && styles.chipAktif, aktif && shadow.pop]}
                accessibilityRole="button" accessibilityLabel={`Filter ${f.label}`}
                accessibilityState={{ selected: aktif }}
              >
                <Ionicons name={f.icon} size={16} color={aktif ? '#fff' : colors.muted} />
                <Text style={[styles.chipText, aktif && styles.chipTextAktif]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* TASK 01-03: STATE LIST — loading / error / retry */}
        {loading && laporan.length === 0 ? (
          <View style={styles.stateBox}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <Text style={styles.stateText}>
              {mencoba ? 'Mencoba lagi…\nMengambil data terbaru.' : 'Memuat data…\nMohon tunggu sebentar.'}
            </Text>
          </View>
        ) : error && laporan.length === 0 ? (() => {
          // TASK 01: beda tampilan untuk offline / 404 / 5xx / lainnya.
          const jenis = kategoriError(typeof error === 'string' ? null : error);
          const pesan = typeof error === 'string' ? error : error?.message || PESAN_API.gagal;
          const meta = ERR_META[jenis] || { icon: 'alert-circle-outline' as IconName, bg: colors.dangerBg, fg: colors.danger };
          return (
            <View style={styles.stateBox}>
              <View style={[styles.errIcon, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={28} color={meta.fg} />
              </View>
              <Text style={styles.stateText}>{pesan}</Text>
              <Pressable style={styles.retry} onPress={cobaLagi} accessibilityRole="button" accessibilityLabel="Coba lagi">
                <Ionicons name="refresh" size={17} color="#fff" />
                <Text style={styles.retryText}>Coba Lagi</Text>
              </Pressable>
            </View>
          );
        })() : (
          <ReportList
            isLayarLebar={isLayarLebar}
            laporan={tampil}
            onUpdateStatus={role === 'admin' || role === 'teknisi' ? onUpdateStatus : null}
            onDelete={
              role === 'admin'
                ? async (id) => {
                    const ok = await confirmDialog('Hapus laporan?', 'Laporan ini akan dihapus secara permanen.', 'Hapus');
                    if (ok) onDelete(id);
                  }
                : null
            }
            onRequestCancel={onRequestCancel}
            onResolveCancel={onResolveCancel}
            onDetail={null}
          />
        )}
        <View style={{ height: 96 }} />
      </ScrollView>

      {/* BOTTOM NAV */}
      <View style={[styles.nav, { paddingBottom: 10 + insets.bottom }]}>
        <NavItem icon="home" label="Beranda" active onPress={() => {}} />
        <NavItem icon="map-outline" label="Peta" onPress={() => onNavigate('peta')} />
        {role !== 'teknisi' && (
          <View style={styles.fabWrap}>
            <Pressable
              style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}
              onPress={() => onNavigate('buat')}
              accessibilityRole="button" accessibilityLabel="Buat laporan"
            >
              <Ionicons name="add" size={30} color="#fff" />
            </Pressable>
            <Text style={styles.fabLabel}>Lapor</Text>
          </View>
        )}
        <NavItem icon="time-outline" label="Riwayat" onPress={() => onNavigate('riwayat')} />
        <NavItem icon="person-outline" label="Profil" onPress={() => onNavigate('profil')} />
      </View>
    </View>
  );
}

function Stat({ icon, value, label, tint, fg }: {
  icon: IconName; value: string | number; label: string; tint: string; fg: string;
}): React.JSX.Element {
  return (
    <View style={[styles.stat, shadow.card]}>
      <View style={[styles.statIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={19} color={fg} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function NavItem({ icon, label, active, onPress }: {
  icon: IconName; label: string; active?: boolean; onPress?: () => void;
}): React.JSX.Element {
  const nama: IconName = active ? (icon.replace('-outline', '') as IconName) : icon;
  return (
    <Pressable style={styles.navItem} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={nama} size={24} color={active ? colors.primary : '#A6ACC9'} />
      <Text style={[styles.navLabel, active && styles.navLabelAktif]}>{label}</Text>
      {active ? <View style={styles.navDot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 18, paddingBottom: 8 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff',
    borderRadius: 16, paddingHorizontal: 15, minHeight: 52,
    borderWidth: 1, borderColor: '#E7E9F4', ...shadow.card, marginBottom: 16,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 10 },
  searchFilter: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 26, padding: 20, marginBottom: 16, overflow: 'hidden', flexDirection: 'row', gap: 12, minHeight: 196 },
  heroDeco1: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.12)', top: -70, right: -50 },
  heroDeco2: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(0,0,0,0.10)', bottom: -50, left: 60 },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.22)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, marginBottom: 10 },
  heroPillText: { fontSize: 11, fontWeight: '700', color: '#DDD6FE', letterSpacing: 0.3 },
  heroTitle: { fontSize: 23, fontWeight: '900', color: '#fff', lineHeight: 29, marginBottom: 6 },
  heroSub: { fontSize: 13, color: '#DDD6FE', lineHeight: 18, marginBottom: 14, maxWidth: 220 },
  heroBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroPrimary: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', paddingHorizontal: 17, minHeight: 46, borderRadius: 14 },
  heroPrimaryText: { fontSize: 14.5, fontWeight: '800', color: colors.primaryDark },
  heroGhost: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  heroArt: { justifyContent: 'center', alignItems: 'center', width: 104 },
  heroArtCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' },
  heroMini: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fff', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, marginTop: 10 },
  heroMiniText: { fontSize: 11, fontWeight: '800', color: colors.text },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 18, paddingVertical: 13, paddingHorizontal: 8, alignItems: 'center', borderWidth: 1, borderColor: '#EAECF7' },
  statIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { fontSize: 18, fontWeight: '900', color: colors.text },
  statLabel: { fontSize: 10.5, color: colors.muted, fontWeight: '600', marginTop: 1, textAlign: 'center' },
  chipScroll: { marginHorizontal: -18, marginVertical: 12 },
  chips: { paddingHorizontal: 18, gap: 9, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 15, minHeight: 40, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E7E9F4' },
  chipAktif: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13.5, fontWeight: '700', color: colors.muted },
  chipTextAktif: { color: '#fff' },
  stateBox: { alignItems: 'center', paddingVertical: 36, gap: 12 },
  stateText: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  cuacaSkeleton: {
    backgroundColor: '#fff', borderRadius: 22, padding: 18, borderWidth: 1,
    borderColor: '#EAECF7', marginBottom: 14, gap: 12, ...shadow.card,
  },
  cuacaError: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff',
    borderRadius: 22, padding: 16, borderWidth: 1, borderColor: '#EAECF7',
    marginBottom: 14, ...shadow.card,
  },
  cuacaErrIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  cuacaErrTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 2 },
  cuacaErrText: { fontSize: 12.5, color: colors.muted, lineHeight: 17 },
  cuacaRetry: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
  },
  cuacaRetryText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  errIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.primary, paddingHorizontal: 20, minHeight: 46, borderRadius: 13, ...shadow.pop },
  retryText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  nav: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row',
    justifyContent: 'space-around', alignItems: 'flex-end',
    paddingTop: 10, paddingHorizontal: 8, backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#EBEDF7',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 16, elevation: 12,
  },
  navItem: { minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navLabel: { fontSize: 10.5, color: '#A6ACC9', fontWeight: '600' },
  navLabelAktif: { color: colors.primary, fontWeight: '800' },
  navDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary, marginTop: 1 },
  fabWrap: { alignItems: 'center', marginTop: -30, minWidth: 64 },
  fab: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#fff', ...shadow.pop },
  fabLabel: { fontSize: 10.5, fontWeight: '800', color: colors.primary, marginTop: 3 },
});
