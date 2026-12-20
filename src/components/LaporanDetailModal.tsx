import React, { useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, Modal, TouchableWithoutFeedback,
  ScrollView, ActivityIndicator, Image, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadow, statusStyle, categoryMeta } from '../constants/theme';
import { STATUS_VALID } from '../dummy-data/models';
import type { Laporan, StatusLaporan, UserRole } from '../dummy-data/models';
import { waktuRelatif } from '../utils/time';

export default function LaporanDetailModal({
  visible,
  laporan,
  role = 'user',
  onClose,
  onDelete,
  onEdit,
  onUpdateStatus = null,
  onRequestCancel = null,
  onResolveCancel = null,
}: {
  visible: boolean;
  laporan: Laporan | null;
  role?: UserRole;
  onClose: () => void;
  onDelete?: ((id: string | number | null) => void | Promise<unknown>) | null;
  onEdit?: () => void;
  onUpdateStatus?: ((id: string | number | null, status: StatusLaporan) => Promise<unknown>) | null;
  onRequestCancel?: ((id: string | number | null, alasan: string) => Promise<unknown>) | null;
  onResolveCancel?: ((id: string | number | null, setujui: boolean) => Promise<unknown>) | null;
}): React.JSX.Element | null {
  const [menyimpan, setMenyimpan] = useState(false);
  const [bukaBatal, setBukaBatal] = useState(false);
  const [alasanBatal, setAlasanBatal] = useState('');
  const [errBatal, setErrBatal] = useState('');

  // Sinkron status lokal saat laporan berubah / modal dibuka.
  useEffect(() => {
    setMenyimpan(false);
    setBukaBatal(false);
    setAlasanBatal('');
    setErrBatal('');
  }, [laporan?.id, laporan?.status, visible]);
  if (!laporan) return null;

  const st = statusStyle[laporan.status] || { bg: '#E4E8FE', text: '#4338CA', dot: '#6D5EF8' };
  const cat = categoryMeta[laporan.emoji] || { icon: 'alert-circle' as const, bg: colors.primaryLight, fg: colors.primary };
  const urutanSekarang = STATUS_VALID.indexOf(laporan.status);

  const ubahStatus = async (statusBaru: StatusLaporan): Promise<void> => {
    if (!onUpdateStatus || statusBaru === laporan.status || menyimpan) return;
    setMenyimpan(true);
    try {
      await onUpdateStatus(laporan.id, statusBaru);
    } finally {
      setMenyimpan(false);
    }
  };

  const kirimBatal = async (): Promise<void> => {
    if (!onRequestCancel || menyimpan) return;
    const clean = alasanBatal.trim();
    if (clean.length < 10) {
      setErrBatal('Tuliskan alasan yang kuat (minimal 10 karakter).');
      return;
    }
    setErrBatal('');
    setMenyimpan(true);
    try {
      await onRequestCancel(laporan.id, clean);
      setBukaBatal(false);
      setAlasanBatal('');
    } catch (e: any) {
      setErrBatal(e?.message || 'Gagal mengajukan pembatalan.');
    } finally {
      setMenyimpan(false);
    }
  };

  const tanganiAccBatal = async (setujui: boolean): Promise<void> => {
    if (!onResolveCancel || menyimpan) return;
    setMenyimpan(true);
    try {
      await onResolveCancel(laporan.id, setujui);
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      onRequestClose={() => onClose()}
      animationType="slide"
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
      <View style={styles.container}>
        <View style={styles.card}>
          <Pressable onPress={onClose} style={styles.close} accessibilityLabel="Tutup">
            <Ionicons name="close-outline" size={24} color={colors.muted} />
          </Pressable>
          <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            <View style={[styles.iconWrap, { backgroundColor: cat.bg }]}>
              {cat.icon ? <Ionicons name={cat.icon} size={26} color={cat.fg} /> : <Text style={styles.emoji}>{laporan.emoji}</Text>}
            </View>
            <View style={[styles.badge, { backgroundColor: st.bg }]}>
              <View style={[styles.badgeDot, { backgroundColor: st.dot }]} />
              <Text style={[styles.badgeText, { color: st.text }]}>{laporan.status}</Text>
            </View>
          </View>
          <Text style={styles.title}>{laporan.judul}</Text>
          {laporan.foto ? (
            <View style={styles.fotoBox}>
              <Image source={{ uri: laporan.foto }} style={styles.foto} />
              <View style={styles.fotoBadge}>
                <Ionicons name="camera" size={11} color="#fff" />
                <Text style={styles.fotoBadgeText}>Foto bukti</Text>
              </View>
            </View>
          ) : null}
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={16} color={colors.muted} />
            <Text style={styles.loc}>{laporan.lokasi}</Text>
          </View>

          {/* TIMELINE PROGRES (Ditolak/Dibatalkan bukan tahapan progres) */}
          <Text style={styles.timelineHead}>
            {laporan.status === 'Ditolak'
              ? 'Laporan ditolak'
              : laporan.status === 'Dibatalkan'
                ? 'Laporan dibatalkan (ACC Admin)'
                : `Progres: ${laporan.status} • Tahap ${Math.min(urutanSekarang + 1, 4)}/4`}
          </Text>
          <View style={styles.timeline}>
            {STATUS_VALID.filter((s) => s !== 'Ditolak' && s !== 'Dibatalkan').map((s, i, arr) => {
              const lolos = urutanSekarang >= i && laporan.status !== 'Ditolak' && laporan.status !== 'Dibatalkan';
              return (
                <View key={s} style={styles.timelineItem}>
                  <View style={[styles.timelineDot, lolos && { backgroundColor: colors.primary }]} />
                  {i < arr.length - 1 && (
                    <View style={[styles.timelineLine, lolos && { backgroundColor: colors.primary }]} />
                  )}
                </View>
              );
            })}
          </View>

          {/* INFO & ACC PEMBATALAN */}
          {laporan.cancelReason && laporan.status !== 'Dibatalkan' ? (
            <View style={styles.cancelBox}>
              <View style={styles.statusHead}>
                <Ionicons name="alert-circle" size={16} color={colors.warning} />
                <Text style={[styles.statusHeadText, { color: colors.warning }]}>Pengajuan Pembatalan User</Text>
              </View>
              <Text style={styles.cancelReasonText}>{laporan.cancelReason}</Text>
              {role === 'admin' && onResolveCancel ? (
                <View style={styles.cancelAccRow}>
                  <Pressable
                    style={[styles.cancelAccBtn, { backgroundColor: colors.dangerBg }]}
                    onPress={() => tanganiAccBatal(true)}
                    disabled={menyimpan}
                  >
                    <Text style={[styles.cancelAccText, { color: colors.danger }]}>ACC Batalkan</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.cancelAccBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border }]}
                    onPress={() => tanganiAccBatal(false)}
                    disabled={menyimpan}
                  >
                    <Text style={[styles.cancelAccText, { color: colors.text }]}>Tolak Pengajuan</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.cancelWaitText}>Menunggu persetujuan (ACC) Admin.</Text>
              )}
            </View>
          ) : null}

          {/* UBAH STATUS — ADMIN PENUH */}
          {role === 'admin' && onUpdateStatus ? (
            <View style={styles.statusBox}>
              <View style={styles.statusHead}>
                <Ionicons name="swap-vertical" size={15} color={colors.primary} />
                <Text style={styles.statusHeadText}>Kontrol Status (Admin)</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusChips}>
                {STATUS_VALID.map((s) => {
                  const meta = statusStyle[s];
                  const on = laporan.status === s;
                  return (
                    <Pressable
                      key={s}
                      onPress={() => ubahStatus(s)}
                      disabled={on || menyimpan}
                      style={[
                        styles.statusChip,
                        { backgroundColor: on ? meta.dot : meta.bg },
                        menyimpan && { opacity: 0.55 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Ubah status menjadi ${s}`}
                      accessibilityState={{ selected: on, disabled: menyimpan }}
                    >
                      <View style={[styles.statusDot, { backgroundColor: on ? '#fff' : meta.dot }]} />
                      <Text style={[styles.statusText, on && styles.statusTextOn]}>{s}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {menyimpan && (
                <View style={styles.savingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.savingText}>Menyimpan status…</Text>
                </View>
              )}
            </View>
          ) : null}

          {/* KLAIM & SELESAIKAN — TEKNISI */}
          {role === 'teknisi' && onUpdateStatus ? (
            <View style={styles.statusBox}>
              <View style={styles.statusHead}>
                <Ionicons name="construct-outline" size={15} color={colors.primary} />
                <Text style={styles.statusHeadText}>Aksi Teknisi</Text>
              </View>
              <View style={styles.cancelAccRow}>
                {laporan.status === 'Diverifikasi' && (
                  <Pressable
                    style={[styles.techBtn, { backgroundColor: colors.infoBg }]}
                    onPress={() => ubahStatus('Dikerjakan')}
                    disabled={menyimpan}
                  >
                    <Ionicons name="hand-left-outline" size={16} color={colors.info} />
                    <Text style={[styles.cancelAccText, { color: colors.info }]}>Klaim Kerjakan</Text>
                  </Pressable>
                )}
                {laporan.status === 'Dikerjakan' && (
                  <Pressable
                    style={[styles.techBtn, { backgroundColor: colors.successBg }]}
                    onPress={() => ubahStatus('Selesai')}
                    disabled={menyimpan}
                  >
                    <Ionicons name="checkmark-done" size={16} color={colors.success} />
                    <Text style={[styles.cancelAccText, { color: colors.success }]}>Tandai Selesai</Text>
                  </Pressable>
                )}
                {laporan.status === 'Selesai' && (
                  <Pressable
                    style={[styles.techBtn, { backgroundColor: colors.warningBg }]}
                    onPress={() => ubahStatus('Dikerjakan')}
                    disabled={menyimpan}
                  >
                    <Ionicons name="refresh-outline" size={16} color={colors.warning} />
                    <Text style={[styles.cancelAccText, { color: colors.warning }]}>Belum Selesai</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ) : null}

          {/* PENGAJUAN PEMBATALAN — USER (hanya sebelum diverifikasi admin) */}
          {role === 'user' &&
          onRequestCancel &&
          !laporan.cancelReason &&
          laporan.status === 'Dilaporkan' ? (
            <View style={styles.statusBox}>
              {!bukaBatal ? (
                <Pressable
                  style={styles.requestCancelBtn}
                  onPress={() => setBukaBatal(true)}
                  accessibilityRole="button"
                >
                  <Ionicons name="close-circle-outline" size={18} color={colors.danger} />
                  <Text style={styles.requestCancelText}>Ajukan Pembatalan Laporan (Butuh ACC Admin)</Text>
                </Pressable>
              ) : (
                <View style={{ gap: 8 }}>
                  <Text style={styles.statusHeadText}>Alasan Pembatalan (Min. 10 Karakter)</Text>
                  <TextInput
                    style={styles.cancelInput}
                    value={alasanBatal}
                    onChangeText={(t) => { setAlasanBatal(t); setErrBatal(''); }}
                    placeholder="Contoh: Lampu sudah diperbaiki warga setempat pagi ini"
                    placeholderTextColor={colors.placeholder}
                    multiline
                  />
                  {errBatal ? <Text style={styles.cancelErrText}>{errBatal}</Text> : null}
                  <View style={styles.cancelAccRow}>
                    <Pressable style={[styles.cancelAccBtn, { backgroundColor: colors.danger }]} onPress={kirimBatal} disabled={menyimpan}>
                      <Text style={[styles.cancelAccText, { color: '#fff' }]}>{menyimpan ? 'Mengirim…' : 'Kirim Pengajuan'}</Text>
                    </Pressable>
                    <Pressable style={[styles.cancelAccBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border }]} onPress={() => setBukaBatal(false)}>
                      <Text style={[styles.cancelAccText, { color: colors.text }]}>Batal</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          ) : null}

          {laporan.deskripsi ? (
            <View style={styles.descBox}>
              <Text style={styles.descLabel}>Deskripsi</Text>
              <Text style={styles.desc}>{laporan.deskripsi}</Text>
            </View>
          ) : null}
          <View style={styles.foot}>
            <View style={styles.meta}>
              <Text style={styles.metaLabel}>Kategori</Text>
              <Text style={styles.metaValue}>{laporan.emoji}</Text>
            </View>
            <View style={styles.div} />
            <View style={styles.meta}>
              <Text style={styles.metaLabel}>Dibuat</Text>
              <Text style={styles.metaValue}>{waktuRelatif(laporan.createdAt ?? null)}</Text>
            </View>
          </View>
          <View style={styles.actions}>
            {onEdit ? (
              <Pressable style={[styles.btn, styles.btnOutline]} onPress={onEdit} accessibilityLabel="Edit">
                <Ionicons name="create-outline" size={18} color={colors.primary} />
                <Text style={[styles.btnText, styles.btnOutlineText]}>Edit</Text>
              </Pressable>
            ) : null}
            {role === 'admin' && onDelete ? (
              <Pressable style={styles.btn} onPress={() => onDelete(laporan.id)} accessibilityLabel="Hapus">
                <Ionicons name="trash-outline" size={18} color="#fff" />
                <Text style={styles.btnText}>Hapus</Text>
              </Pressable>
            ) : null}
          </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(15,18,40,0.55)', justifyContent: 'flex-end' },
  container: { flex: 1, justifyContent: 'flex-end' },
  card: {
    backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 34, maxHeight: '85%', ...shadow.card,
  },
  close: { position: 'absolute', top: 12, right: 14, zIndex: 5 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  iconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 24 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 10, lineHeight: 26 },
  fotoBox: { marginBottom: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  foto: { width: '100%', height: 160 },
  fotoBadge: {
    position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999,
  },
  fotoBadgeText: { color: '#fff', fontSize: 10.5, fontWeight: '700' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  loc: { fontSize: 14, color: colors.muted, fontWeight: '500', flex: 1 },
  timeline: { flexDirection: 'row', alignItems: 'center', marginVertical: 10, paddingHorizontal: 6 },
  timelineHead: { fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 10 },
  timelineItem: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.border },
  timelineLine: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border, marginHorizontal: 3 },
  statusBox: { backgroundColor: colors.bg, borderRadius: 16, padding: 12, gap: 10, borderWidth: 1, borderColor: colors.line },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusHeadText: { fontSize: 12, fontWeight: '800', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.8 },
  statusChips: { gap: 8, paddingRight: 4 },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 38, borderRadius: 999 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12.5, fontWeight: '800', color: colors.text },
  statusTextOn: { color: '#fff' },
  savingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savingText: { fontSize: 12.5, color: colors.muted, fontWeight: '600' },
  descBox: { marginTop: 14 },
  descLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  desc: { fontSize: 14, color: colors.text, lineHeight: 20 },
  foot: { flexDirection: 'row', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  meta: { flex: 1, alignItems: 'center' },
  div: { width: 1, backgroundColor: colors.border },
  metaLabel: { fontSize: 11, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  metaValue: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 14, backgroundColor: colors.primary, ...shadow.pop },
  btnOutline: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.primary },
  btnText: { fontWeight: '800', fontSize: 15, color: '#fff' },
  btnOutlineText: { color: colors.primary },
  cancelBox: { backgroundColor: '#FFFBEB', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#FDE68A', marginBottom: 10, gap: 8 },
  cancelReasonText: { fontSize: 13.5, color: colors.text, lineHeight: 19 },
  cancelWaitText: { fontSize: 12, fontWeight: '700', color: colors.warning },
  cancelAccRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cancelAccBtn: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  cancelAccText: { fontSize: 13, fontWeight: '800' },
  techBtn: { flex: 1, flexDirection: 'row', gap: 6, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  requestCancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 42 },
  requestCancelText: { fontSize: 13, fontWeight: '800', color: colors.danger },
  cancelInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, minHeight: 68, fontSize: 13.5, color: colors.text, textAlignVertical: 'top' },
  cancelErrText: { fontSize: 12, fontWeight: '700', color: colors.danger },
});
