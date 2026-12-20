import { API_BASE_URL } from '../constants/config';
import { api, ApiError, PESAN_API } from './apiClient';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { laporanAwal } from '../dummy-data/laporanAwal';
import { Laporan, STATUS_VALID } from '../dummy-data/models';
import type { LaporanProps, StatusLaporan, UserRole } from '../dummy-data/models';
import { delay } from '../utils/delay';

export type { StatusLaporan, UserRole };
import type { IconName } from '../constants/theme';

export { ApiError, Laporan, STATUS_VALID };
export const isSupabaseMode = (): boolean => supabaseConfigured;
export const isMockMode = (): boolean => !supabaseConfigured && !API_BASE_URL;

function lemparSupabaseError(error: { message?: string; code?: string; status?: number }): never {
  const msg = error?.message || PESAN_API.gagal;
  if (/network request failed|failed to fetch|networkerror/i.test(msg)) {
    const e = new ApiError(PESAN_API.offline, 0, { offline: true });
    e.offline = true;
    throw e;
  }
  const status = error?.status ?? (error?.code === 'PGRST116' ? 404 : 500);
  throw new ApiError(msg, status);
}

export interface LaporanBaru {
  judul: string;
  lokasi: string;
  emoji?: string;
  status?: StatusLaporan;
  deskripsi?: string;
  lat?: number | null;
  lng?: number | null;
  foto?: string | null;
  userId?: string | null;
}

export type LaporanId = LaporanProps['id'];

const MOCK_DELAY_MS = 600;

export interface ModeSimulasiItem { id: 'normal' | 'offline' | '404' | '500'; label: string; icon: IconName }

export const MODE_SIMULASI: ModeSimulasiItem[] = [
  { id: 'normal', label: 'Normal (2xx)', icon: 'checkmark-circle' },
  { id: 'offline', label: 'Tanpa Internet', icon: 'cloud-offline-outline' },
  { id: '404', label: 'Client Error 404', icon: 'alert-circle-outline' },
  { id: '500', label: 'Server Error 500', icon: 'server-outline' },
];
let modeSimulasi: ModeSimulasiItem['id'] = 'normal';
export function setSimulasi(m: ModeSimulasiItem['id']): void { modeSimulasi = m; }
export function getSimulasi(): ModeSimulasiItem['id'] { return modeSimulasi; }

function lemparSimulasi(): void {
  if (modeSimulasi === 'offline') {
    const e = new ApiError(PESAN_API.offline, 0, { offline: true });
    e.offline = true;
    throw e;
  }
  if (modeSimulasi === '404') throw new ApiError(PESAN_API.tidakDitemukan, 404);
  if (modeSimulasi === '500') throw new ApiError(PESAN_API.server, 500);
}

let mockDb: Laporan[] = laporanAwal.map((x) => Laporan.fromMock(x));

function validateInput({ judul, lokasi, status }: { judul?: string; lokasi?: string; status?: StatusLaporan }): void {
  const e: Record<string, string> = {};
  if (!String(judul || '').trim()) e.judul = 'Judul wajib diisi.';
  if (!String(lokasi || '').trim()) e.lokasi = 'Lokasi wajib diisi.';
  if (status && !STATUS_VALID.includes(status)) e.status = `Status harus salah satu: ${STATUS_VALID.join(', ')}.`;
  if (Object.keys(e).length) throw new ApiError('Validasi gagal.', 400, e);
}

const TEKNISI_STATUSES: StatusLaporan[] = ['Diverifikasi', 'Dikerjakan', 'Selesai'];

export async function getLaporan(role?: UserRole): Promise<Laporan[]> {
  if (isSupabaseMode()) {
    lemparSimulasi();
    let query = supabase
      .from('laporan')
      .select('*')
      .order('created_at', { ascending: false });
    if (role === 'teknisi') {
      query = query.in('status', TEKNISI_STATUSES);
    }
    const { data, error } = await query;
    if (error) lemparSupabaseError(error);
    return (data ?? []).map((row) => Laporan.fromBackend(row));
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS);
    lemparSimulasi();
    const list = mockDb.map((x) => new Laporan(x.toJSON()));
    return role === 'teknisi' ? list.filter((x) => TEKNISI_STATUSES.includes(x.status)) : list;
  }
  const data = await api.get('/laporan');
  const list: any[] = Array.isArray(data) ? data : data?.data ?? [];
  const mapped = list.map((row) => Laporan.fromBackend(row));
  return role === 'teknisi' ? mapped.filter((x) => TEKNISI_STATUSES.includes(x.status)) : mapped;
}

export async function getLaporanById(id: LaporanId): Promise<Laporan> {
  if (isSupabaseMode()) {
    lemparSimulasi();
    const { data, error } = await supabase
      .from('laporan')
      .select('*')
      .eq('id', id)
      .single();
    if (error) lemparSupabaseError(error);
    return Laporan.fromBackend(data);
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS / 2);
    const found = mockDb.find((x) => String(x.id) === String(id));
    if (!found) throw new ApiError('Laporan tidak ditemukan.', 404);
    return new Laporan(found.toJSON());
  }
  return Laporan.fromBackend(await api.get(`/laporan/${id}`));
}

export async function createLaporan({ judul, lokasi, emoji = '💡', status = 'Dilaporkan', deskripsi = '', lat = null, lng = null, foto = null, userId = null }: LaporanBaru): Promise<Laporan> {
  validateInput({ judul, lokasi, status });
  const baru = new Laporan({ judul, lokasi, emoji, status, deskripsi, lat, lng, foto, userId });
  baru.validate();

  if (isSupabaseMode()) {
    lemparSimulasi();
    const { data: authData } = await supabase.auth.getUser();
    const payload = {
      ...baru.toPayload(),
      ...(authData.user?.id ? { user_id: authData.user.id } : {}),
    };
    const { data, error } = await supabase
      .from('laporan')
      .insert([payload])
      .select()
      .single();
    if (error) lemparSupabaseError(error);
    return Laporan.fromBackend(data);
  }

  if (isMockMode()) {
    await delay(MOCK_DELAY_MS);
    lemparSimulasi();
    const entitas = {
      ...baru.toJSON(),
      id: String(Date.now()),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const model = Laporan.fromMock(entitas);
    mockDb = [model, ...mockDb];
    return model;
  }
  return Laporan.fromBackend(await api.post('/laporan', baru.toPayload()));
}

export async function updateLaporan(id: LaporanId, patch: Partial<LaporanProps>): Promise<Laporan> {
  if (isSupabaseMode()) {
    lemparSimulasi();
    const { data, error } = await supabase
      .from('laporan')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) lemparSupabaseError(error);
    return Laporan.fromBackend(data);
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS / 2);
    lemparSimulasi();
    const i = mockDb.findIndex((x) => String(x.id) === String(id));
    if (i < 0) throw new ApiError('Laporan tidak ditemukan.', 404);
    const gabungan = new Laporan({ ...mockDb[i].toJSON(), ...patch, updatedAt: Date.now() });
    gabungan.validate();
    mockDb[i] = gabungan;
    return gabungan;
  }
  return Laporan.fromBackend(await api.patch(`/laporan/${id}`, patch));
}

export async function deleteLaporan(id: LaporanId): Promise<boolean> {
  if (isSupabaseMode()) {
    lemparSimulasi();
    const { error } = await supabase
      .from('laporan')
      .delete()
      .eq('id', id);
    if (error) lemparSupabaseError(error);
    return true;
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS / 2);
    lemparSimulasi();
    mockDb = mockDb.filter((x) => String(x.id) !== String(id));
    return true;
  }
  await api.del(`/laporan/${id}`);
  return true;
}

export async function requestCancelLaporan(id: LaporanId, reason: string): Promise<Laporan> {
  const clean = String(reason || '').trim();
  if (clean.length < 10) {
    throw new ApiError('Alasan pembatalan harus kuat (minimal 10 karakter).', 400);
  }
  if (isSupabaseMode()) {
    lemparSimulasi();
    const { data: existing, error: fetchErr } = await supabase
      .from('laporan')
      .select('status')
      .eq('id', id)
      .single();
    if (fetchErr) lemparSupabaseError(fetchErr);
    if (existing?.status !== 'Dilaporkan') {
      throw new ApiError('Pembatalan hanya dapat diajukan saat laporan belum diverifikasi Admin.', 400);
    }
    const { data, error } = await supabase
      .from('laporan')
      .update({
        cancel_reason: clean,
        cancel_requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();
    if (error) lemparSupabaseError(error);
    return Laporan.fromBackend(data);
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS / 2);
    lemparSimulasi();
    const i = mockDb.findIndex((x) => String(x.id) === String(id));
    if (i < 0) throw new ApiError('Laporan tidak ditemukan.', 404);
    if (mockDb[i].status !== 'Dilaporkan') {
      throw new ApiError('Pembatalan hanya dapat diajukan saat laporan belum diverifikasi Admin.', 400);
    }
    const updated = new Laporan({
      ...mockDb[i].toJSON(),
      cancelReason: clean,
      cancelRequestedAt: Date.now(),
      updatedAt: Date.now(),
    });
    mockDb[i] = updated;
    return updated;
  }
  return Laporan.fromBackend(await api.patch(`/laporan/${id}`, { cancelReason: clean }));
}

export async function resolveCancelLaporan(id: LaporanId, approve: boolean): Promise<Laporan> {
  if (isSupabaseMode()) {
    lemparSimulasi();
    const patch = approve
      ? { status: 'Dibatalkan', updated_at: new Date().toISOString() }
      : { cancel_reason: null, cancel_requested_at: null, updated_at: new Date().toISOString() };
    const { data, error } = await supabase
      .from('laporan')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) lemparSupabaseError(error);
    return Laporan.fromBackend(data);
  }
  if (isMockMode()) {
    await delay(MOCK_DELAY_MS / 2);
    lemparSimulasi();
    const i = mockDb.findIndex((x) => String(x.id) === String(id));
    if (i < 0) throw new ApiError('Laporan tidak ditemukan.', 404);
    const prev = mockDb[i].toJSON();
    const updated = new Laporan({
      ...prev,
      status: approve ? 'Dibatalkan' : prev.status,
      cancelReason: approve ? prev.cancelReason : null,
      cancelRequestedAt: approve ? prev.cancelRequestedAt : null,
      updatedAt: Date.now(),
    });
    mockDb[i] = updated;
    return updated;
  }
  return Laporan.fromBackend(await api.patch(`/laporan/${id}`, { approveCancel: approve }));
}

export function resetMock(): void {
  mockDb = laporanAwal.map((x) => Laporan.fromMock(x));
}
