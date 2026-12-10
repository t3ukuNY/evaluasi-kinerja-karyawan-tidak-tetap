import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Eye,
    EyeOff,
    Leaf,
    LockKeyhole,
    ShieldCheck,
    Sprout,
} from 'lucide-react';
import { useState } from 'react';
import PasskeyVerify from '@/components/passkey-verify';

export default function Login({
    status,
    canResetPassword,
}: {
    status?: string;
    canResetPassword: boolean;
}) {
    const form = useForm({ email: '', password: '', remember: false });
    const [visible, setVisible] = useState(false);
    return (
        <div className="workforce login-page">
            <Head title="Masuk · Tumbuh" />
            <aside className="login-story">
                <a href="/login" className="brand">
                    <span className="brand-icon">
                        <Sprout size={27} />
                    </span>
                    tumbuh.
                </a>
                <div className="login-story-copy">
                    <span className="login-eyebrow">
                        HUMAN CAPITAL WORKSPACE
                    </span>
                    <h1>
                        SDM tumbuh,
                        <br />
                        bisnis bertumbuh.
                    </h1>
                    <p>
                        Kelola karyawan, pantau kontrak, dan tumbuhkan potensi
                        terbaik tim Anda dalam satu workspace.
                    </p>
                    <div className="login-story-note">
                        <Leaf size={23} />
                        <span>
                            Keputusan yang lebih baik,
                            <br />
                            dimulai dari data yang tepat.
                        </span>
                    </div>
                </div>
                <div className="login-orbit one" />
                <div className="login-orbit two" />
                <div className="login-story-footer">
                    <ShieldCheck size={16} />
                    Akses sesuai peran, kolaborasi lebih terarah.
                </div>
            </aside>
            <main className="login-form-side">
                <div className="login-form-box">
                    <span className="modal-icon">
                        <LockKeyhole size={24} />
                    </span>
                    <div className="eyebrow">SELAMAT DATANG KEMBALI</div>
                    <h2>Masuk ke workspace</h2>
                    <p>Gunakan akun yang telah diberikan oleh admin.</p>
                    {status && (
                        <div className="pkwt-success" role="status">
                            {status}
                        </div>
                    )}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/login', {
                                onFinish: () => form.reset('password'),
                            });
                        }}
                    >
                        <label htmlFor="email">
                            Alamat email
                            <input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="username"
                                autoFocus
                                required
                                placeholder="nama@perusahaan.com"
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                            />
                        </label>
                        {form.errors.email && (
                            <p className="form-error" role="alert">
                                {form.errors.email}
                            </p>
                        )}
                        <label htmlFor="password">
                            Kata sandi
                            <div className="login-password">
                                <input
                                    id="password"
                                    name="password"
                                    type={visible ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    required
                                    placeholder="Masukkan kata sandi"
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                />
                                <button
                                    type="button"
                                    aria-label={
                                        visible
                                            ? 'Sembunyikan kata sandi'
                                            : 'Tampilkan kata sandi'
                                    }
                                    onClick={() => setVisible(!visible)}
                                >
                                    {visible ? (
                                        <EyeOff size={17} />
                                    ) : (
                                        <Eye size={17} />
                                    )}
                                </button>
                            </div>
                        </label>
                        {form.errors.password && (
                            <p className="form-error">{form.errors.password}</p>
                        )}
                        <div className="login-options">
                            <label>
                                <input
                                    name="remember"
                                    type="checkbox"
                                    checked={form.data.remember}
                                    onChange={(e) =>
                                        form.setData(
                                            'remember',
                                            e.target.checked,
                                        )
                                    }
                                />
                                Ingat saya
                            </label>
                            {canResetPassword && (
                                <Link href="/forgot-password">
                                    Lupa kata sandi?
                                </Link>
                            )}
                        </div>
                        <button
                            data-test="login-button"
                            className="button primary login-submit"
                            disabled={form.processing}
                        >
                            {form.processing
                                ? 'Memproses...'
                                : 'Masuk ke Workspace'}
                            <ArrowRight size={17} />
                        </button>
                    </form>
                    <div className="login-passkey">
                        <PasskeyVerify />
                    </div>
                    <div className="login-access-note">
                        <ShieldCheck size={18} />
                        <span>
                            Belum memiliki akun? Hubungi admin untuk mendapatkan
                            akses sebagai anggota tim.
                        </span>
                    </div>
                </div>
                <footer>
                    © {new Date().getFullYear()} Tumbuh · Human Capital
                    Management
                </footer>
            </main>
        </div>
    );
}
