import React, { useState, useEffect } from 'react';
import * as Lucide from 'lucide-react';
import { API_BASE, UserRole, getAuthHeaders } from '../config';

interface StaffUser {
  id: number;
  username: string;
  role: UserRole;
}

const ROLE_OPTIONS: { value: UserRole; label: string; desc: string }[] = [
  { value: 'admin', label: 'Administrator', desc: 'Akses penuh sistem, pengguna & pengaturan' },
  { value: 'manager', label: 'Manajer', desc: 'Produksi, akuntansi, laporan & pengaturan gambar' },
  { value: 'operator', label: 'Operator Kilang', desc: 'Timbangan, giling mixing & stok gabah' },
  { value: 'kasir', label: 'Kasir', desc: 'CoreTax Finance, tagihan & logistik' },
];

const ROLE_PILLS: Record<UserRole, string> = {
  admin: 'bg-error-50 text-error-700 border-error-200 dark:bg-error-900/30 dark:text-error-300 dark:border-error-800',
  manager: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800',
  operator: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:border-brand-800',
  kasir: 'bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-900/30 dark:text-warning-300 dark:border-warning-800',
};

export default function UserManagementPanel() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('operator');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/users`, { headers: getAuthHeaders() });
      const data = await res.json().catch(() => []);
      if (res.ok && Array.isArray(data)) {
        setUsers(data);
      } else {
        setFeedback({
          type: 'error',
          text: (data as any)?.error || 'Gagal memuat daftar pengguna.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Tidak dapat terhubung ke server untuk memuat daftar staf.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUser = newUsername.trim();
    if (cleanedUser.length < 3) {
      setFeedback({ type: 'error', text: 'Username minimal 3 karakter.' });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', text: 'Password minimal 8 karakter untuk keamanan akun.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/api/auth/users`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ username: cleanedUser, password: newPassword, role: newRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNewUsername('');
        setNewPassword('');
        setNewRole('operator');
        setFeedback({
          type: 'success',
          text: `Akun staf "${data.username}" (${data.role}) berhasil dibuat.`,
        });
        await loadUsers();
      } else {
        setFeedback({
          type: 'error',
          text: data.error || 'Gagal menambahkan pengguna baru.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Server tidak terjangkau saat membuat pengguna.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    setUpdatingId(userId);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/api/auth/users/${userId}/role`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
        setFeedback({
          type: 'success',
          text: `Peran akun "${data.username}" diubah menjadi ${role}.`,
        });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Gagal memperbarui peran pengguna.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal menghubungi server.' });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-heading-1 font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <Lucide.Users className="w-7 h-7 text-brand-700 dark:text-brand-400" />
            Manajemen Pengguna &amp; Peran
          </h2>
          <p className="text-body text-subtext-color dark:text-slate-400 mt-1">
            Kelola akun staf internal PP Bumi Mas dan batasan akses tiap modul ERP.
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-border dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-caption-bold text-slate-700 dark:text-slate-200 w-fit"
        >
          <Lucide.RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </header>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-caption-bold flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-error-50 border-error-200 text-error-700 dark:bg-error-900/30 dark:border-error-800 dark:text-error-300'
              : 'bg-success-50 border-success-200 text-success-700 dark:bg-success-900/30 dark:border-success-800 dark:text-success-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'error' ? (
              <Lucide.AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Lucide.CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup pesan"
            className="p-0.5 rounded hover:bg-black/5"
          >
            <Lucide.X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Add Staff Form */}
        <form
          onSubmit={handleCreateUser}
          className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-neutral-border dark:border-slate-800 p-6 shadow-sm space-y-4 h-fit"
        >
          <div className="border-b border-neutral-100 dark:border-slate-800 pb-3">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lucide.UserPlus className="w-4 h-4 text-brand-700 dark:text-brand-400" />
              Tambah Akun Staf Baru
            </h3>
            <p className="text-caption text-subtext-color dark:text-slate-400 mt-0.5">
              Password disimpan menggunakan hash terenkripsi di server.
            </p>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Username
              </label>
              <input
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="operator_srono"
                className="w-full h-11 px-3.5 rounded-lg bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Password Awal (Min. 8 Karakter)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? (
                    <Lucide.EyeOff className="w-4 h-4" />
                  ) : (
                    <Lucide.Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-caption-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Peran Akses (Role)
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full h-11 px-3.5 rounded-lg bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.desc}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-brand-800 hover:bg-brand-900 disabled:opacity-60 text-white font-bold text-body-bold flex items-center justify-center gap-2 shadow-sm transition-colors click-squish"
            >
              {submitting ? (
                <Lucide.Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lucide.Plus className="w-4 h-4" />
              )}
              <span>{submitting ? 'Menyimpan...' : 'Buat Akun Staf'}</span>
            </button>
          </div>
        </form>

        {/* Right: Clean Single-Card User List with Hairline Dividers */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-neutral-border dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-heading-3 font-bold text-slate-900 dark:text-white">
              Daftar Akun Aktif
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-slate-800 text-caption-bold text-slate-700 dark:text-slate-300 font-mono">
              {users.length} Staf
            </span>
          </div>

          {loading ? (
            <div className="p-10 flex justify-center">
              <div className="w-7 h-7 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <div className="p-10 text-center text-body text-subtext-color dark:text-slate-400">
              Belum ada data pengguna dari server.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-slate-800">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="px-6 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-brand-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {u.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-body-bold text-slate-900 dark:text-white truncate">
                        {u.username}
                      </p>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${
                          ROLE_PILLS[u.role] || ROLE_PILLS.operator
                        }`}
                      >
                        {u.role}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={u.role}
                      disabled={updatingId === u.id}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                      aria-label={`Ubah peran ${u.username}`}
                      className="h-9 px-3 rounded-lg bg-neutral-50 dark:bg-slate-800 border border-neutral-border dark:border-slate-700 text-caption-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-brand-600 disabled:opacity-60"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {updatingId === u.id && (
                      <Lucide.Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
