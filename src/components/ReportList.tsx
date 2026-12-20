import React, { useState, useMemo } from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, Image, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadow, statusStyle, categoryMeta } from '../constants/theme';
import LaporanDetailModal from './LaporanDetailModal';
import type { Laporan, StatusLaporan, UserRole } from '../dummy-data/models';
import type { IconName } from '../constants/theme';
import { waktuRelatif } from '../utils/time';
import { useAuth } from '../context/auth-context';

// Alur status maju satu langkah: Dilaporkan -> Diverifikasi -> Dikerjakan -> Selesai.
const NEXT_STATUS: Partial<Record<StatusLaporan, StatusLaporan>> = {
  Dilaporkan: 'Diverifikasi',
  Diverifikasi: 'Dikerjakan',
  Dikerjakan: 'Selesai',
};

// Label & gaya tombol aksi cepat sesuai status tujuan.
interface AksiStatus { label: string; icon: IconName; bg: string; fg: string }
const AKSI_STATUS: Record<StatusLaporan, AksiStatus> = {
  Diverifikasi: { label: 'Verifikasi', icon: 'checkmark-circle-outline', bg: colors.infoBg, fg: colors.info },
  Dikerjakan: { label: 'Klaim Kerjakan', icon: 'construct-outline', bg: colors.warningBg, fg: colors.warning },
  Selesai: { label: 'Selesaikan', icon: 'flag-outline', bg: colors.successBg, fg: colors.success },
  // Ditolak, Dibatalkan & Dilaporkan tidak punya tombol aksi maju.
  Dilaporkan: { label: '', icon: 'apps', bg: 'transparent', fg: 'transparent' },
  Ditolak: { label: '', icon: 'apps', bg: 'transparent', fg: 'transparent' },
  Dibatalkan: { label: '', icon: 'apps', bg: 'transparent', fg: 'transparent' },
};

export interface ReportListProps {
  /** Kedaluwarsa: jumlah kolom kini dihitung sendiri dari lebar layar (useWindowDimensions). */
  isLayarLebar?: boolean;
  laporan?: Laporan[];
  onDelete?: ((id: string | number | null) => void | Promise<unknown>) | null;
  onDetail?: ((item: Laporan) => void) | null;
  onUpdateStatus?: ((id: string | number | null, status: StatusLaporan) => Promise<unknown>) | null;
  onRequestCancel?: ((id: string | number | null, alasan: string) => Promise<unknown>) | null;
  onResolveCancel?: ((id: string | number | null, setujui: boolean) => Promise<unknown>) | null;
}

export default function ReportList({
  laporan = [],
  onDelete = null,
  onDetail = null,
  onUpdateStatus = null,
  onRequestCancel = null,
  onResolveCancel = null,
}: ReportListProps): React.JSX.Element {
  const { user } = useAuth();
  const role: UserRole = user?.role ?? 'user';
  const [detail, setDetail] = useState<Laporan | null>(null);

  const { width: lebarLayar } = useWindowDimensions();
  const modeKolom: '3' | '2' | '1' = lebarLayar >= 980 ? '3' : lebarLayar >= 640 ? '2' : '1';
  const lebarKartu = modeKolom === '3' ? '31%' : modeKolom === '2' ? '47%' : '100%';

  const detailFresh = detail
    ? (laporan.find((x) => String(x.id) === String(detail.id)) || detail)
    : null;

  if (!laporan.length) {
    return (
      <View>
        <SectionHead count={0} />
        <View style={styles.emptyBox}>
          <View style={styles.emptyIcon}>
            <Ionicons name="file-tray-outline" size={34} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Belum ada laporan</Text>
          <Text style={styles.emptyText}>Jadilah yang pertama melapor di lingkunganmu 🚀</Text>
        </View>
      </View>
    );
  }

  return (
    <View>
      <SectionHead count={laporan.length} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.cardList,
          { flexDirection: modeKolom === '1' ? 'column' : 'row', flexWrap: 'wrap', paddingBottom: 100 },
        ]}
      >
        {laporan.map((item) => (
          <ReportCard
            key={item.id}
            item={item}
            role={role}
            lebarKartu={lebarKartu}
            onUpdateStatus={onUpdateStatus}
            onDelete={role === 'admin' ? onDelete : null}
            onDetail={(selected) => { setDetail(selected); onDetail?.(selected); }}
          />
        ))}
      </ScrollView>

      <LaporanDetailModal
        visible={!!detailFresh}
        laporan={detailFresh}
        role={role}
        onClose={() => setDetail(null)}
        onDelete={role === 'admin' && onDelete ? async (id) => { onDelete(id); setDetail(null); } : null}
        onUpdateStatus={role === 'admin' || role === 'teknisi' ? onUpdateStatus : null}
        onRequestCancel={onRequestCancel}
        onResolveCancel={onResolveCancel}
      />
    </View>
  );
}

const ReportCard = React.memo(function ReportCard({
  item,
  role,
  lebarKartu,
  onUpdateStatus,
  onDelete,
  onDetail,
}: {
  item: Laporan;
  role: UserRole;
  lebarKartu: string;
  onUpdateStatus?: ((id: string | number | null, status: StatusLaporan) => Promise<unknown>) | null;
  onDelete?: ((id: string | number | null) => void | Promise<unknown>) | null;
  onDetail?: ((item: Laporan) => void) | null;
}): React.JSX.Element {
  const st = useMemo(() => statusStyle[item.status] || { bg: '#E4E8FE', text: '#4338CA', dot: colors.primary }, [item.status]);
  const cat = useMemo<{ icon?: IconName; bg: string; fg: string }>(() => categoryMeta[item.emoji] || { bg: colors.primaryLight, fg: colors.primary }, [item.emoji]);
  const statusBerikut = useMemo<StatusLaporan | undefined>(() => {
    const next = NEXT_STATUS[item.status];
    if (!next) return undefined;
    if (role === 'admin') return next;
    if (role === 'teknisi' && (next === 'Dikerjakan' || next === 'Selesai')) return next;
    return undefined;
  }, [item.status, role]);
  const aksi = useMemo<AksiStatus | null>(() => (statusBerikut && AKSI_STATUS[statusBerikut]) || null, [statusBerikut]);

  return (
    <View style={[styles.cardWrap, { width: lebarKartu }]}>
      <Pressable
        onPress={() => onDetail?.(item)}
        style={[styles.card, shadow.card]}
        accessibilityLabel={`Laporan: ${item.judul}, lokasi ${item.lokasi}, status ${item.status}`}
      >
        <View style={styles.topRow}>
          <View style={[styles.iconWrap, { backgroundColor: cat.bg }]}>
            {item.foto ? (
              <Image source={{ uri: item.foto }} style={styles.fotoThumb} />
            ) : item.emoji && cat.icon === undefined ? (
              <Text style={styles.emoji}>{item.emoji}</Text>
            ) : (
              <Ionicons name={cat.icon!} size={22} color={cat.fg} />
            )}
          </View>
          <View style={[styles.badge, { backgroundColor: st.bg }]}>
            <View style={[styles.badgeDot, { backgroundColor: st.dot }]} />
            <Text style={[styles.badgeText, { color: st.text }]}>{item.status}</Text>
          </View>
        </View>
        <Text style={styles.title} numberOfLines={2}>{item.judul}</Text>
        <View style={styles.locRow}>
          <Ionicons name="location-outline" size={14} color={colors.muted} />
          <Text style={styles.loc} numberOfLines={1}>{item.lokasi}</Text>
        </View>
        {item.deskripsi ? <Text style={styles.desc} numberOfLines={2}>{item.deskripsi}</Text> : null}
        {item.cancelReason && item.status !== 'Dibatalkan' ? (
          <View style={styles.cancelPill}>
            <Ionicons name="alert-circle-outline" size={13} color={colors.warning} />
            <Text style={styles.cancelPillText} numberOfLines={1}>Pengajuan Batal (Menunggu ACC)</Text>
          </View>
        ) : null}
        <View style={styles.foot}>
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={14} color={colors.placeholder} />
            <Text style={styles.time} numberOfLines={1}>{waktuRelatif(item.createdAt ?? null)}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {/* Aksi cepat: lanjutkan status (mis. Dilaporkan -> Verifikasi) */}
            {onUpdateStatus && aksi && aksi.label ? (
              <Pressable
                style={({ pressed }) => [styles.aksi, { backgroundColor: aksi.bg }, pressed && { opacity: 0.7 }]}
                onPress={(e) => { e.stopPropagation(); onUpdateStatus(item.id, statusBerikut!); }}
                accessibilityRole="button"
                accessibilityLabel={`${aksi.label} laporan ${item.judul}`}
                hitSlop={6}
              >
                <Ionicons name={aksi.icon} size={14} color={aksi.fg} />
                <Text style={[styles.aksiText, { color: aksi.fg }]}>{aksi.label}</Text>
              </Pressable>
            ) : null}
            {onDelete ? (
              <Pressable
                style={({ pressed }) => [styles.del, pressed && { opacity: 0.6 }]}
                onPress={(e) => { e.stopPropagation(); onDelete(item.id); }}
                accessibilityRole="button"
                accessibilityLabel={`Hapus laporan ${item.judul}`}
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
});

function SectionHead({ count }: { count: number }): React.JSX.Element {
  return (
    <View style={styles.head}>
      <Text style={styles.sectionTitle}>Laporan Terkini</Text>
      <View style={styles.countPill}>
        <Text style={styles.countText}>{count} laporan</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: 0.2 },
  countPill: { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: colors.tintBorder, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  countText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  cardList: { gap: 14 },
  cardWrap: { width: '100%' },
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#EAECF7' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  iconWrap: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fotoThumb: { width: 48, height: 48 },
  emoji: { fontSize: 23 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 6, lineHeight: 22 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  loc: { fontSize: 13.5, color: colors.muted, fontWeight: '500', flex: 1 },
  desc: { fontSize: 13, color: colors.muted, lineHeight: 18, marginTop: 4 },
  foot: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', rowGap: 8, // sempit: grup tombol turun ke baris kedua, bukan meluber
    marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1, minWidth: 0 },
  time: { fontSize: 12, color: colors.placeholder, fontWeight: '500', flexShrink: 1 },
  aksi: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, minHeight: 34, borderRadius: 999 },
  aksiText: { fontSize: 12, fontWeight: '800' },
  del: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { backgroundColor: colors.card, borderRadius: 20, padding: 30, borderWidth: 1, borderColor: '#EAECF7', alignItems: 'center', ...shadow.card },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 6 },
  emptyText: { fontSize: 13.5, color: colors.muted, textAlign: 'center', lineHeight: 19 },
  cancelPill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: '#FEF3C7' },
  cancelPillText: { fontSize: 11.5, fontWeight: '700', color: '#B45309' },
});
