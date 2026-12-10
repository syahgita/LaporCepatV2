import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { colors, shadow } from '../constants/theme';
import type { IconName } from '../constants/theme';
import MapPickerModal from '../components/MapPickerModal';
import CameraSheet from '../components/CameraSheet';
import type { Koordinat } from '../components/MapViewLeaflet';
import type { FotoLaporan } from '../components/CameraSheet';
import type { LaporanBaru } from '../services/laporanApi';
import { showToast } from '../utils/toast';
import { waktuRelatif } from '../utils/time';


const KATEGORI: { emoji: string; label: string; icon: IconName; desc: string }[] = [
  { emoji: '💡', label: 'Lampu', icon: 'bulb', desc: 'Penerangan jalan' },
  { emoji: '🕳️', label: 'Jalan', icon: 'construct', desc: 'Lubang / rusak' },
  { emoji: '🌊', label: 'Air', icon: 'water', desc: 'Saluran / banjir' },
  { emoji: '🗑️', label: 'Sampah', icon: 'trash', desc: 'Tumpukan liar' },
];

export default function BuatLaporanScreen({ onBack, onSubmit }: {
  onBack: () => void;
  onSubmit: (laporan: LaporanBaru) => Promise<unknown>;
}): React.JSX.Element {
  const [judul, setJudul] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [koordinat, setKoordinat] = useState<Koordinat | null>(null); // {lat,lng} dari peta (opsional)
  const [petaTerbuka, setPetaTerbuka] = useState(false);
  const [foto, setFoto] = useState<FotoLaporan | null>(null); // bukti visual dari kamera
  const [kameraTerbuka, setKameraTerbuka] = useState(false);
  const [dokumen, setDokumen] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [emoji, setEmoji] = useState(KATEGORI[0].emoji);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const insets = useSafeAreaInsets();
  const aktif = KATEGORI.find((k) => k.emoji === emoji)!;

  const pilihDokumen = async (): Promise<void> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!result.canceled && result.assets.length > 0) {
        setDokumen(result.assets[0]);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        showToast('success', 'Dokumen dipilih', result.assets[0].name);
      }
    } catch (e: any) {
      showToast('error', 'Gagal memilih dokumen', e?.message || 'Tidak dapat membuka pemilih berkas.');
    }
  };

  const kirim = async (): Promise<void> => {
    if (!judul.trim() || !lokasi.trim()) {
      setError('Judul dan lokasi wajib diisi.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    setError('');
    setSending(true);
    try {
      const deskripsiFinal = dokumen
        ? `${deskripsi.trim()}${deskripsi.trim() ? '\n\n' : ''}[Lampiran: ${dokumen.name}]`
        : deskripsi.trim();
      await onSubmit({
        judul: judul.trim(),
        lokasi: lokasi.trim(),
        deskripsi: deskripsiFinal,
        status: 'Dilaporkan',
        emoji,
        ...(foto ? { foto: foto.uri } : {}),
        ...(koordinat ? { lat: koordinat.lat, lng: koordinat.lng } : {}),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) {
      const pesan = e.message || 'Gagal mengirim laporan. Coba lagi.';
      setError(pesan);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      showToast('error', 'Gagal mengirim laporan', pesan);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#8B5CF6', '#4338CA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Kembali">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Buat Laporan</Text>
          <Text style={styles.headerSub}>Lengkapi detail kerusakan di bawah</Text>
        </View>
        <View style={styles.step}><Text style={styles.stepText}>1/1</Text></View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.section}>Pilih Kategori</Text>
        <View style={styles.grid}>
          {KATEGORI.map((k) => {
            const on = k.emoji === emoji;
            return (
              <Pressable
                key={k.label}
                onPress={() => setEmoji(k.emoji)}
                style={[styles.cat, on && styles.catOn, on && shadow.pop]}
                accessibilityRole="button" accessibilityLabel={`Kategori ${k.label}`}
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.catIcon, on && styles.catIconOn]}>
                  <Ionicons name={k.icon} size={22} color={on ? '#fff' : colors.primary} />
                </View>
                <Text style={[styles.catLabel, on && styles.catLabelOn]}>{k.emoji} {k.label}</Text>
                <Text style={[styles.catDesc, on && styles.catDescOn]}>{k.desc}</Text>
                {on && <View style={styles.check}><Ionicons name="checkmark" size={13} color="#fff" /></View>}
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.card, shadow.card]}>
          <Field label="Judul kerusakan" icon="create-outline">
            <TextInput
              style={styles.input} value={judul}
              onChangeText={(t) => { setJudul(t); setError(''); }}
              placeholder="Contoh: Lampu taman mati total"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Judul kerusakan"
            />
          </Field>
          <Field label="Lokasi" icon="location-outline">
            <TextInput
              style={styles.input} value={lokasi}
              onChangeText={(t) => { setLokasi(t); setError(''); }}
              placeholder="Contoh: Jl. Melati No. 5, RT 04, Malang"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Lokasi kerusakan"
            />
            {/* Peta sungguhan: pilih titik koordinat */}
            <Pressable
              style={({ pressed }) => [styles.mapBtn, pressed && { opacity: 0.85 }]}
              onPress={() => setPetaTerbuka(true)}
              accessibilityRole="button"
              accessibilityLabel="Pilih titik lokasi di peta"
            >
              <Ionicons name="navigate-outline" size={17} color={colors.primary} />
              <Text style={styles.mapBtnText}>Pilih titik di Peta</Text>
              {koordinat ? (
                <Text style={styles.mapBtnKoordinat}>
                  {koordinat.lat.toFixed(4)}, {koordinat.lng.toFixed(4)} ✓
                </Text>
              ) : (
                <Text style={styles.mapBtnHint}>Opsional</Text>
              )}
            </Pressable>
          </Field>
          <Field label="Deskripsi (opsional)" icon="document-text-outline" last>
            <TextInput
              style={[styles.input, styles.area]} value={deskripsi}
              onChangeText={setDeskripsi}
              placeholder="Ceritakan kondisi, sejak kapan, dampaknya…"
              placeholderTextColor={colors.placeholder}
              multiline numberOfLines={4} textAlignVertical="top"
              accessibilityLabel="Deskripsi laporan"
            />
          </Field>

          {/* Kamera: ambil foto bukti kerusakan */}
          <Pressable
            style={({ pressed }) => [styles.photo, pressed && { opacity: 0.85 }]}
            onPress={() => setKameraTerbuka(true)}
            accessibilityRole="button"
            accessibilityLabel={foto ? 'Ganti foto bukti' : 'Ambil foto bukti'}
          >
            {foto ? (
              <>
                <Image source={{ uri: foto.uri }} style={styles.photoThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.photoTitle}>Foto Tersimpan</Text>
                  <Text style={styles.photoSub}>Diambil {waktuRelatif(foto.takenAt)}</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [styles.photoRemove, pressed && { opacity: 0.6 }]}
                  onPress={(e) => { e.stopPropagation(); setFoto(null); }}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus foto"
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={17} color={colors.danger} />
                </Pressable>
                <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
              </>
            ) : (
              <>
                <Ionicons name="camera-outline" size={22} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.photoTitle}>Tambah Foto</Text>
                  <Text style={styles.photoSub}>Bukti visual mempercepat verifikasi</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
              </>
            )}
          </Pressable>

          {/* Document Picker: lampirkan berkas pendukung */}
          <Pressable
            style={({ pressed }) => [styles.photo, pressed && { opacity: 0.85 }]}
            onPress={pilihDokumen}
            accessibilityRole="button"
            accessibilityLabel={dokumen ? 'Ganti dokumen lampiran' : 'Lampirkan dokumen'}
          >
            {dokumen ? (
              <>
                <View style={styles.docIcon}>
                  <Ionicons name="document-attach" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.photoTitle} numberOfLines={1}>{dokumen.name}</Text>
                  <Text style={styles.photoSub} numberOfLines={1}>
                    {dokumen.size ? `${(dokumen.size / 1024).toFixed(1)} KB` : 'Ukuran tidak diketahui'} • {dokumen.mimeType || 'Dokumen'}
                  </Text>
                </View>
                <Pressable
                  style={({ pressed }) => [styles.photoRemove, pressed && { opacity: 0.6 }]}
                  onPress={(e) => { e.stopPropagation(); setDokumen(null); }}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus dokumen"
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={17} color={colors.danger} />
                </Pressable>
                <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
              </>
            ) : (
              <>
                <Ionicons name="document-attach-outline" size={22} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.photoTitle}>Lampirkan Dokumen</Text>
                  <Text style={styles.photoSub}>PDF atau berkas pendukung (opsional)</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
              </>
            )}
          </Pressable>
        </View>

        {error ? (
          <View style={styles.err}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errText}>{error}</Text>
          </View>
        ) : null}

        <Pressable onPress={kirim} disabled={sending} accessibilityRole="button" accessibilityLabel="Kirim laporan">
          <LinearGradient
            colors={sending ? ['#A5B4FC', '#A5B4FC'] : ['#8B5CF6', '#4338CA']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.submit}
          >
            {sending
              ? <ActivityIndicator color="#fff" />
              : <><Ionicons name="send" size={18} color="#fff" /><Text style={styles.submitText}>Kirim Laporan • {aktif.label}</Text></>}
          </LinearGradient>
        </Pressable>
        <Text style={styles.hint}>Laporan dikirim ke API dan tampil paling atas di Beranda.</Text>
      </ScrollView>

      {/* PETA SUNGGUHAN untuk pilih titik lokasi */}
      <MapPickerModal
        visible={petaTerbuka}
        onClose={() => setPetaTerbuka(false)}
        onConfirm={setKoordinat}
      />

      {/* KAMERA untuk foto bukti kerusakan */}
      <CameraSheet
        visible={kameraTerbuka}
        onClose={() => setKameraTerbuka(false)}
        onConfirm={(f) => { setFoto(f); setKameraTerbuka(false); showToast('success', 'Foto ditambahkan', 'Bukti visual siap dikirim.'); }}
      />
    </KeyboardAvoidingView>
  );
}

function Field({ label, icon, children, last }: {
  label: string; icon: IconName; children: React.ReactNode; last?: boolean;
}): React.JSX.Element {
  return (
    <View style={[styles.field, !last && styles.fieldGap]}>
      <View style={styles.labelRow}>
        <Ionicons name={icon} size={15} color={colors.primary} />
        <Text style={styles.label}>{label}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  back: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '900', color: '#fff' },
  headerSub: { fontSize: 12.5, color: '#DDD6FE', marginTop: 2 },
  step: { backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  stepText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  content: { padding: 18, paddingBottom: 36 },
  section: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  cat: { width: '47.5%', backgroundColor: '#fff', borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: '#E2E5F3', position: 'relative' },
  catOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  catIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  catIconOn: { backgroundColor: 'rgba(255,255,255,0.22)' },
  catLabel: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  catLabelOn: { color: '#fff' },
  catDesc: { fontSize: 12, color: colors.muted, marginTop: 2 },
  catDescOn: { color: '#DDD6FE' },
  check: { position: 'absolute', top: 10, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#EAECF7', marginBottom: 14 },
  fieldGap: { marginBottom: 14 },
  field: {},
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  label: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  input: { backgroundColor: '#F5F6FC', borderWidth: 1, borderColor: '#DFE2F0', borderRadius: 13, paddingHorizontal: 13, minHeight: 50, fontSize: 15, color: colors.text },
  mapBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 8, backgroundColor: colors.primaryLight,
    borderWidth: 1.5, borderColor: colors.tintBorder, borderStyle: 'dashed',
    borderRadius: 12, paddingHorizontal: 12, minHeight: 42,
  },
  mapBtnText: { fontSize: 13, fontWeight: '800', color: colors.primaryDark, flex: 1 },
  mapBtnKoordinat: { fontSize: 11.5, fontWeight: '800', color: '#15803D' },
  mapBtnHint: { fontSize: 11, color: colors.placeholder, fontWeight: '600' },
  area: { minHeight: 96, paddingVertical: 12, lineHeight: 20 },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, backgroundColor: colors.primaryLight, borderWidth: 1.5, borderColor: colors.tintBorder, borderStyle: 'dashed', borderRadius: 14, padding: 13 },
  photoThumb: { width: 54, height: 54, borderRadius: 12 },
  docIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.tintBorder },
  photoRemove: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' },
  photoTitle: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  photoSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  err: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.dangerBg, borderRadius: 13, padding: 12, marginBottom: 12 },
  errText: { flex: 1, color: colors.danger, fontSize: 13.5, fontWeight: '600' },
  submit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 56, borderRadius: 16, ...shadow.pop },
  submitText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  hint: { textAlign: 'center', fontSize: 12, color: colors.placeholder, marginTop: 12 },
});
