import { useForm, usePage } from '@inertiajs/react';
import {
    KeyRound,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    UserRound,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { useWorkspaceAccess } from '@/hooks/use-workspace-access';
type ManagedUser = {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'input';
    created_at: string;
};

export default function UserManagement() {
    const { user } = useWorkspaceAccess();
    const { managedUsers, userMessage } = usePage<{
        managedUsers: ManagedUser[];
        userMessage: string | null;
    }>().props;
    const [query, setQuery] = useState('');
    const [editing, setEditing] = useState<ManagedUser | 'new' | null>(null);
    const [deleting, setDeleting] = useState<ManagedUser | null>(null);
    const form = useForm({
        name: '',
        email: '',
        role: 'input',
        password: '',
        password_confirmation: '',
    });
    const remove = useForm({});
    const users = managedUsers.filter((u) =>
        `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase()),
    );
    const open = (u: ManagedUser | 'new') => {
        form.clearErrors();
        form.setData({
            name: u === 'new' ? '' : u.name,
            email: u === 'new' ? '' : u.email,
            role: u === 'new' ? 'input' : u.role,
            password: '',
            password_confirmation: '',
        });
        setEditing(u);
    };
    const close = () => {
        if (!form.processing) {
            setEditing(null);
            form.reset('password', 'password_confirmation');
        }
    };
    return (
        <div className="user-management">
            <div className="pkwt-intro">
                <span className="pkwt-intro-icon">
                    <ShieldCheck size={25} />
                </span>
                <div>
                    <strong>Akses yang tepat untuk setiap anggota tim.</strong>
                    <p>
                        Admin mengelola workspace. Petugas Input membantu
                        pencatatan karyawan dan penilaian.
                    </p>
                </div>
                <button className="button primary" onClick={() => open('new')}>
                    <Plus size={16} />
                    Tambah User
                </button>
            </div>
            <div className="role-cards">
                <section className="panel">
                    <ShieldCheck size={21} />
                    <h3>
                        Admin{' '}
                        <span>
                            {
                                managedUsers.filter((u) => u.role === 'admin')
                                    .length
                            }{' '}
                            akun
                        </span>
                    </h3>
                    <p>
                        Akses penuh: kelola pengguna, input dan edit data,
                        impor/pembaruan, penilaian, ekspor, arsip, dan
                        pengaturan.
                    </p>
                </section>
                <section className="panel">
                    <UserRound size={21} />
                    <h3>
                        Petugas Input{' '}
                        <span>
                            {
                                managedUsers.filter((u) => u.role === 'input')
                                    .length
                            }{' '}
                            akun
                        </span>
                    </h3>
                    <p>
                        Input karyawan dan nilai baru, unggah data baru, serta
                        unduh template. Tanpa edit data lama, ekspor laporan,
                        arsip, atau pengelolaan pengguna.
                    </p>
                </section>
            </div>
            {userMessage && (
                <div className="pkwt-success" role="status">
                    <ShieldCheck size={17} />
                    {userMessage}
                </div>
            )}
            <section className="panel">
                <div className="pkwt-list-heading">
                    <div>
                        <h2>
                            Daftar Pengguna{' '}
                            <span className="count-pill">
                                {managedUsers.length} akun
                            </span>
                        </h2>
                        <p>
                            Akun dibuat oleh admin; pendaftaran mandiri
                            dinonaktifkan.
                        </p>
                    </div>
                    <div className="table-search">
                        <Search size={15} />
                        <input
                            placeholder="Cari nama atau email..."
                            aria-label="Cari pengguna"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>
                </div>
                <div className="table-scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>Pengguna</th>
                                <th>Email login</th>
                                <th>Peran</th>
                                <th>Dibuat</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => (
                                <tr key={u.id}>
                                    <td>
                                        <div className="employee-cell">
                                            <span className="employee-avatar avatar-0">
                                                {u.name
                                                    .split(' ')
                                                    .slice(0, 2)
                                                    .map((n) => n[0])
                                                    .join('')}
                                            </span>
                                            <strong>
                                                {u.name}
                                                {u.id === user.id && (
                                                    <span className="count-pill">
                                                        Anda
                                                    </span>
                                                )}
                                            </strong>
                                        </div>
                                    </td>
                                    <td>{u.email}</td>
                                    <td>
                                        <span
                                            className={`status-badge ${u.role === 'admin' ? 'healthy' : 'warning'}`}
                                        >
                                            {u.role === 'admin' ? (
                                                <ShieldCheck size={12} />
                                            ) : (
                                                <UserRound size={12} />
                                            )}
                                            {u.role === 'admin'
                                                ? 'Admin'
                                                : 'Petugas Input'}
                                        </span>
                                    </td>
                                    <td>
                                        {new Date(
                                            u.created_at,
                                        ).toLocaleDateString('id-ID')}
                                    </td>
                                    <td>
                                        <div className="pkwt-row-actions">
                                            <button
                                                className="icon-button"
                                                title="Edit pengguna / reset password"
                                                aria-label={`Edit user ${u.email}`}
                                                onClick={() => open(u)}
                                            >
                                                <Pencil size={16} />
                                            </button>
                                            <button
                                                className="icon-button"
                                                title={
                                                    u.id === user.id
                                                        ? 'Akun sendiri tidak dapat dihapus'
                                                        : 'Hapus pengguna'
                                                }
                                                aria-label={`Hapus user ${u.email}`}
                                                disabled={u.id === user.id}
                                                onClick={() => {
                                                    remove.clearErrors();
                                                    setDeleting(u);
                                                }}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!users.length && (
                        <div className="empty-state">
                            <Users size={25} />
                            <h3>Tidak ada pengguna yang sesuai</h3>
                        </div>
                    )}
                </div>
            </section>
            {editing && (
                <div className="modal-overlay" onClick={close}>
                    <section
                        className="wf-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Kelola pengguna"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            className="modal-close"
                            aria-label="Tutup form user"
                            disabled={form.processing}
                            onClick={close}
                        >
                            <X size={20} />
                        </button>
                        <span className="modal-icon">
                            <Users size={25} />
                        </span>
                        <h2>
                            {editing === 'new'
                                ? 'Tambah User'
                                : 'Edit Pengguna'}
                        </h2>
                        <p>
                            {editing === 'new'
                                ? 'Buat akun untuk anggota tim dan tentukan batas aksesnya.'
                                : 'Perbarui identitas, peran, atau reset kata sandi pengguna.'}
                        </p>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const options = {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setEditing(null);
                                        form.reset();
                                    },
                                };
                                if (editing === 'new')
                                    form.post('/users', options);
                                else form.put(`/users/${editing.id}`, options);
                            }}
                        >
                            <div className="form-grid">
                                <label>
                                    Nama lengkap
                                    <input
                                        name="name"
                                        required
                                        maxLength={100}
                                        value={form.data.name}
                                        onChange={(e) =>
                                            form.setData('name', e.target.value)
                                        }
                                    />
                                </label>
                                <label>
                                    Email login
                                    <input
                                        type="email"
                                        name="email"
                                        required
                                        value={form.data.email}
                                        onChange={(e) =>
                                            form.setData(
                                                'email',
                                                e.target.value.toLowerCase(),
                                            )
                                        }
                                    />
                                </label>
                                <label>
                                    Peran pengguna
                                    <select
                                        name="role"
                                        value={form.data.role}
                                        disabled={
                                            editing !== 'new' &&
                                            editing.id === user.id
                                        }
                                        onChange={(e) =>
                                            form.setData('role', e.target.value)
                                        }
                                    >
                                        <option value="input">
                                            Petugas Input
                                        </option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </label>
                                <div className="role-description">
                                    {form.data.role === 'admin'
                                        ? 'Akses penuh, termasuk pengelolaan akun dan penghapusan data.'
                                        : 'Hanya input data dan penilaian baru. Tidak dapat mengubah atau menghapus data lama.'}
                                </div>
                                <label>
                                    {editing === 'new'
                                        ? 'Kata sandi'
                                        : 'Kata sandi baru (opsional)'}
                                    <input
                                        type="password"
                                        name="password"
                                        autoComplete="new-password"
                                        required={editing === 'new'}
                                        minLength={12}
                                        value={form.data.password}
                                        onChange={(e) =>
                                            form.setData(
                                                'password',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                                <label>
                                    Konfirmasi kata sandi
                                    <input
                                        type="password"
                                        name="password_confirmation"
                                        autoComplete="new-password"
                                        required={!!form.data.password}
                                        value={form.data.password_confirmation}
                                        onChange={(e) =>
                                            form.setData(
                                                'password_confirmation',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                            <div className="form-note">
                                <KeyRound size={17} />
                                Minimal 12 karakter: huruf besar, kecil, angka,
                                dan simbol.{' '}
                                {editing !== 'new' &&
                                    'Kosongkan kata sandi jika tidak diubah. Perubahan akses mencabut sesi login lain pengguna.'}
                            </div>
                            {Object.values(form.errors).length > 0 && (
                                <div
                                    className="pkwt-import-errors"
                                    role="alert"
                                >
                                    {Object.values(form.errors).map((error) => (
                                        <p key={error}>{error}</p>
                                    ))}
                                </div>
                            )}
                            <div className="modal-actions">
                                <button
                                    className="button"
                                    type="button"
                                    onClick={close}
                                    disabled={form.processing}
                                >
                                    Batal
                                </button>
                                <button
                                    className="button primary"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Pengguna'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            {deleting && (
                <div className="modal-overlay">
                    <section
                        className="wf-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Hapus pengguna"
                    >
                        <span className="modal-icon">
                            <Trash2 size={24} />
                        </span>
                        <h2>Hapus pengguna?</h2>
                        <p>
                            Akun <b>{deleting.name}</b> ({deleting.email}) akan
                            dihapus dan akses login dicabut. Data karyawan dan
                            penilaian tetap tersimpan.
                        </p>
                        {Object.values(remove.errors).map((error) => (
                            <p className="form-error" key={String(error)}>
                                {String(error)}
                            </p>
                        ))}
                        <div className="modal-actions">
                            <button
                                className="button"
                                disabled={remove.processing}
                                onClick={() => setDeleting(null)}
                            >
                                Batal
                            </button>
                            <button
                                className="button danger"
                                disabled={remove.processing}
                                onClick={() =>
                                    remove.delete(`/users/${deleting.id}`, {
                                        preserveScroll: true,
                                        onSuccess: () => setDeleting(null),
                                    })
                                }
                            >
                                {remove.processing
                                    ? 'Menghapus...'
                                    : 'Ya, Hapus User'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
