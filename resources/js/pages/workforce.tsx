import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    ArrowDown,
    ArrowDownToLine,
    ArrowRight,
    ArrowUpRight,
    Bell,
    Building2,
    CalendarDays,
    ChartNoAxesCombined,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    ClipboardCheck,
    Clock3,
    Ellipsis,
    FileCheck2,
    FileClock,
    FileText,
    LayoutDashboard,
    LogOut,
    Leaf,
    MapPin,
    Menu,
    Plus,
    Search,
    Settings2,
    ShieldCheck,
    SlidersHorizontal,
    Sprout,
    TrendingUp,
    Trophy,
    Users,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import PkwtWorkspace from '@/components/pkwt-workspace';
import EvaluationWorkspace from '@/components/evaluation-workspace';
import UserManagement from '@/components/user-management';
import { useWorkspaceAccess } from '@/hooks/use-workspace-access';
import { useRegionalOptions } from '@/hooks/use-regional-options';

type Evaluation = {
    id: number;
    period: string;
    evaluated_at: string;
    score: number;
    notes: string;
};
type Employee = {
    id: number;
    name: string;
    nik: string;
    position: string;
    regional: string;
    estate: string;
    unit: string;
    contract_type: string;
    contract_start: string;
    contract_end: string | null;
    evaluations: Evaluation[];
};
const regionColors = [
    '#285643',
    '#55836a',
    '#8ca88a',
    '#bdccad',
    '#e0e8d6',
    '#a2b7b0',
    '#899e91',
    '#6e8980',
];
const menus: { name: string; icon: LucideIcon; group?: string }[] = [
    { name: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
    { name: 'Data Karyawan', icon: Users },
    { name: 'Data PKWT', icon: FileText },
    { name: 'Monitoring Kontrak', icon: FileClock },
    { name: 'Evaluasi Kinerja', icon: ClipboardCheck },
    { name: 'Rekomendasi Pengangkatan', icon: Trophy },
    { name: 'Regional & Unit', icon: Building2, group: 'MANAJEMEN' },
    { name: 'Laporan', icon: ChartNoAxesCombined },
    { name: 'Manajemen User', icon: ShieldCheck },
];
const fmt = (n: number) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n);
const date = (s: string) =>
    new Date(s + 'T00:00:00').toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
const score = (e: Employee) =>
    e.evaluations.length
        ? Math.round(
              (e.evaluations.reduce((a, v) => a + v.score, 0) /
                  e.evaluations.length) *
                  10,
          ) / 10
        : 0;
const initials = (s: string) =>
    s
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('');

export default function Workforce({
    employees,
    today,
}: {
    employees: Employee[];
    today: string;
}) {
    const { user, isAdmin } = useWorkspaceAccess();
    const regions = useRegionalOptions();
    const [section, setSection] = useState(isAdmin ? 'Overview' : 'Data PKWT');
    const [accountOpen, setAccountOpen] = useState(false);
    const inputMenus = ['Data Karyawan', 'Data PKWT', 'Evaluasi Kinerja'];
    const [regional, setRegional] = useState('');
    const [query, setQuery] = useState('');
    const [month, setMonth] = useState(today.slice(0, 7));
    const [months, setMonths] = useState(6);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('Semua status');
    const [filterOpen, setFilterOpen] = useState(false);
    const [modal, setModal] = useState<'employee' | 'help' | 'settings' | null>(
        null,
    );
    const [selected, setSelected] = useState<Employee | null>(null);
    const [notifications, setNotifications] = useState(false);
    const [mobile, setMobile] = useState(false);
    const [threshold, setThreshold] = useState(90);
    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
                event.preventDefault();
                document
                    .querySelector<HTMLInputElement>(
                        '[aria-label="Cari karyawan"]',
                    )
                    ?.focus();
            }
            if (event.key === 'Escape') {
                setModal(null);
                setSelected(null);
                setNotifications(false);
                setMobile(false);
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);
    const addForm = useForm({
        name: '',
        nik: '',
        position: 'Pemanen',
        regional: 'Regional 1',
        estate: '',
        unit: '',
        contract_type: 'PKWT',
        contract_start: today,
        contract_end: '',
    });
    const evaluationForm = useForm({
        period: 'Bulanan',
        evaluated_at: today,
        score: 85,
        notes: '',
    });
    const remaining = (e: Employee) =>
        e.contract_end
            ? Math.ceil(
                  (new Date(e.contract_end).getTime() -
                      new Date(today).getTime()) /
                      86400000,
              )
            : Infinity;
    const scoped = useMemo(
        () => employees.filter((e) => !regional || e.regional === regional),
        [employees, regional],
    );
    const expiring = scoped.filter(
        (e) => remaining(e) >= 0 && remaining(e) <= threshold,
    );
    const average = scoped.length
        ? scoped.reduce((a, e) => a + score(e), 0) / scoped.length
        : 0;
    const recommended = scoped.filter(
        (e) => score(e) >= 85 && e.contract_type === 'PKWT',
    );
    const evaluated = scoped.filter((e) =>
        e.evaluations.some((v) => v.evaluated_at.startsWith(month)),
    );
    const filtered = scoped.filter((e) => {
        const match = `${e.name} ${e.nik} ${e.estate} ${e.position}`
            .toLowerCase()
            .includes(query.toLowerCase());
        const statusMatch =
            status === 'Semua status' ||
            (status === 'Segera berakhir' &&
                remaining(e) <= threshold &&
                remaining(e) >= 0) ||
            (status === 'Aktif' && remaining(e) > threshold) ||
            (status === 'Berakhir' && remaining(e) < 0);
        return (
            match &&
            statusMatch &&
            (section !== 'Rekomendasi Pengangkatan' || recommended.includes(e))
        );
    });
    const pageSize = section === 'Overview' ? 5 : 10;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const shown = filtered.slice(
        (Math.min(page, pages) - 1) * pageSize,
        Math.min(page, pages) * pageSize,
    );
    const changeSection = (name: string) => {
        if (!isAdmin && !inputMenus.includes(name)) return;
        setSection(name);
        setPage(1);
        setStatus('Semua status');
        setQuery('');
        setMobile(false);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };
    const exportUrl = `/reports/export${regional ? `?regional=${encodeURIComponent(regional)}` : ''}`;
    const chart = Array.from({ length: months }, (_, i) => {
        const d = new Date(`${month}-01T00:00:00`);
        d.setMonth(d.getMonth() - (months - 1 - i));
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const values = scoped.flatMap((e) =>
            e.evaluations.filter((v) => v.evaluated_at.startsWith(key)),
        );
        return {
            label: d.toLocaleDateString('id-ID', { month: 'short' }),
            value: values.length
                ? values.reduce((a, v) => a + v.score, 0) / values.length
                : 0,
        };
    });
    const points = chart.map((v, i) => [
        44 + i * (524 / (months - 1)),
        172 - v.value * 1.325,
    ]);
    const line = points
        .map((p, i) =>
            i === 0
                ? `M ${p[0]} ${p[1]}`
                : `C ${points[i - 1][0] + 35} ${points[i - 1][1]}, ${p[0] - 35} ${p[1]}, ${p[0]} ${p[1]}`,
        )
        .join(' ');
    const close = () => {
        setModal(null);
        setSelected(null);
        addForm.clearErrors();
        evaluationForm.clearErrors();
    };
    const stats: {
        title: string;
        value: string;
        icon: LucideIcon;
        label: string;
        note: string;
        color: string;
    }[] = [
        {
            title: 'Total Karyawan',
            value: fmt(scoped.length),
            icon: Users,
            label: `${regional ? 1 : regions.length} regional`,
            note: 'terhubung dalam satu sistem',
            color: 'green',
        },
        {
            title: 'Kontrak Segera Berakhir',
            value: fmt(expiring.length),
            icon: FileClock,
            label: `${threshold} hari ke depan`,
            note: 'perlu ditindaklanjuti',
            color: 'orange',
        },
        {
            title: 'Rata-rata Nilai Kinerja',
            value: fmt(average),
            icon: ChartNoAxesCombined,
            label: 'Kinerja baik',
            note: 'dari skala penilaian 100',
            color: 'purple',
        },
        {
            title: 'Kandidat Karyawan Tetap',
            value: fmt(recommended.length),
            icon: FileCheck2,
            label: 'Memenuhi kriteria nilai',
            note: 'siap untuk ditinjau',
            color: 'blue',
        },
    ];

    return (
        <div className="workforce">
            <Head title={`${section} · Tumbuh`} />
            {mobile && (
                <div
                    className="sidebar-scrim"
                    onClick={() => setMobile(false)}
                />
            )}
            <aside className={`wf-sidebar ${mobile ? 'is-open' : ''}`}>
                <a className="brand" href="/">
                    <span className="brand-icon">
                        <Sprout size={25} />
                    </span>
                    tumbuh<span className="brand-dot">.</span>
                </a>
                <div className="workspace-switch">
                    <span className="org-icon">
                        <Building2 size={20} />
                    </span>
                    <div>
                        <strong>Perkebunan Nusantara</strong>
                        <small>Human Capital Workspace</small>
                    </div>
                    <ChevronDown size={14} />
                </div>
                <nav>
                    {menus
                        .filter(
                            (item) => isAdmin || inputMenus.includes(item.name),
                        )
                        .map((item) => (
                            <div key={item.name}>
                                {item.group && (
                                    <div className="nav-label">
                                        {item.group}
                                    </div>
                                )}
                                <button
                                    className={`nav-item ${section === item.name ? 'active' : ''}`}
                                    onClick={() => changeSection(item.name)}
                                >
                                    <item.icon size={18} />
                                    <span>{item.name}</span>
                                    {item.name === 'Monitoring Kontrak' && (
                                        <b className="nav-count">
                                            {expiring.length}
                                        </b>
                                    )}
                                    {section === item.name && (
                                        <span className="active-dot" />
                                    )}
                                </button>
                            </div>
                        ))}
                </nav>
                <div className="sidebar-bottom">
                    <div className="growth-card">
                        <span className="growth-symbol">
                            <Leaf size={21} />
                        </span>
                        <strong>
                            SDM tumbuh,
                            <br />
                            bisnis bertumbuh.
                        </strong>
                        <p>
                            Keputusan yang lebih baik,
                            <br />
                            dimulai dari data yang tepat.
                        </p>
                        <span className="growth-leaf one" />
                        <span className="growth-leaf two" />
                        <span className="growth-leaf three" />
                    </div>
                    <button
                        className="nav-item"
                        onClick={() => setModal('help')}
                    >
                        <CircleHelp size={18} />
                        Pusat Bantuan
                        <ArrowUpRight size={15} className="push-right" />
                    </button>
                    {isAdmin && (
                        <button
                            className="nav-item"
                            onClick={() => setModal('settings')}
                        >
                            <Settings2 size={18} />
                            Pengaturan
                        </button>
                    )}
                    <button
                        className="nav-item"
                        onClick={() => router.post('/logout')}
                    >
                        <LogOut size={18} />
                        Keluar / Logout
                    </button>
                    <div className="sidebar-foot">
                        <span className="live-dot" />
                        Semua sistem beroperasi<span>v.1.0</span>
                    </div>
                </div>
            </aside>
            <div className="wf-shell">
                <header className="wf-header">
                    <div className="breadcrumb">
                        <button
                            className="mobile-menu"
                            onClick={() => setMobile(true)}
                            aria-label="Buka menu"
                        >
                            <Menu size={20} />
                        </button>
                        <span>Workspace</span>
                        <ChevronRight size={14} />
                        <strong>{section}</strong>
                    </div>
                    <div className="header-actions">
                        <div className="global-search">
                            <Search size={16} />
                            <input
                                aria-label="Cari karyawan"
                                placeholder="Cari di workspace..."
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setPage(1);
                                }}
                            />
                            <kbd>⌘ K</kbd>
                        </div>
                        {isAdmin && (
                            <div className="notification-wrap">
                                <button
                                    className="bell-button"
                                    aria-label="Notifikasi"
                                    onClick={() =>
                                        setNotifications(!notifications)
                                    }
                                >
                                    <Bell size={19} />
                                    <i />
                                </button>
                                {notifications && (
                                    <div className="notification-popover">
                                        <strong>Notifikasi terbaru</strong>
                                        <p>
                                            {expiring.length} kontrak berakhir
                                            dalam {threshold} hari.
                                        </p>
                                        <p>
                                            {scoped.length - evaluated.length}{' '}
                                            karyawan belum dievaluasi bulan ini.
                                        </p>
                                        <button
                                            onClick={() => {
                                                changeSection(
                                                    'Monitoring Kontrak',
                                                );
                                                setStatus('Segera berakhir');
                                                setNotifications(false);
                                            }}
                                        >
                                            Lihat monitoring{' '}
                                            <ArrowRight size={14} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                        <span className="header-divider" />
                        <div className="account-menu-wrap">
                            <button
                                className="profile"
                                aria-label="Menu akun"
                                aria-expanded={accountOpen}
                                onClick={() => setAccountOpen(!accountOpen)}
                            >
                                <span className="user-avatar">
                                    {initials(user.name)}
                                </span>
                                <span>
                                    <strong>{user.name}</strong>
                                    <small>
                                        {isAdmin ? 'Admin' : 'Petugas Input'}
                                    </small>
                                </span>
                                <ChevronDown size={14} />
                            </button>
                            {accountOpen && (
                                <div className="account-dropdown">
                                    <strong>{user.name}</strong>
                                    <small>{user.email}</small>
                                    <span className="count-pill">
                                        {isAdmin
                                            ? 'Admin · Akses penuh'
                                            : 'Petugas Input · Input data baru'}
                                    </span>
                                    <Link href="/settings/profile">
                                        Profil & kata sandi
                                    </Link>
                                    {isAdmin && (
                                        <button
                                            onClick={() => {
                                                changeSection('Manajemen User');
                                                setAccountOpen(false);
                                            }}
                                        >
                                            Manajemen User
                                        </button>
                                    )}
                                    <button
                                        onClick={() => router.post('/logout')}
                                    >
                                        <LogOut size={15} />
                                        Keluar / Logout
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>
                <main className="wf-main">
                    <div className="page-heading">
                        <div>
                            <div className="eyebrow">
                                <span /> HUMAN CAPITAL MANAGEMENT
                            </div>
                            <h1>
                                {section === 'Overview'
                                    ? 'Overview Karyawan'
                                    : section}
                            </h1>
                            <p>
                                {section === 'Overview'
                                    ? 'Pantau karyawan, kelola kontrak, dan tumbuhkan potensi terbaik.'
                                    : section === 'Monitoring Kontrak'
                                      ? 'Pastikan setiap masa kerja terpantau dan ditindaklanjuti tepat waktu.'
                                      : section === 'Evaluasi Kinerja'
                                        ? 'Catat pencapaian, ukur kontribusi, dan dukung perkembangan karyawan.'
                                        : section === 'Rekomendasi Pengangkatan'
                                          ? 'Kandidat dengan nilai rata-rata ≥ 85 untuk pertimbangan pengangkatan.'
                                          : 'Data terintegrasi untuk pengelolaan sumber daya manusia yang lebih baik.'}
                            </p>
                        </div>
                        {![
                            'Data PKWT',
                            'Evaluasi Kinerja',
                            'Manajemen User',
                        ].includes(section) && (
                            <button
                                className="button primary"
                                onClick={() => {
                                    addForm.reset();
                                    setModal('employee');
                                }}
                            >
                                <Plus size={17} />
                                Tambah Karyawan
                            </button>
                        )}
                    </div>
                    {isAdmin &&
                        ![
                            'Data PKWT',
                            'Evaluasi Kinerja',
                            'Manajemen User',
                        ].includes(section) && (
                            <>
                                <div className="toolbar">
                                    <div className="toolbar-left">
                                        <div className="select-wrap">
                                            <Building2 size={16} />
                                            <select
                                                aria-label="Filter regional"
                                                value={regional}
                                                onChange={(e) => {
                                                    setRegional(e.target.value);
                                                    setPage(1);
                                                }}
                                            >
                                                <option value="">
                                                    Semua Regional
                                                </option>
                                                {regions.map((r) => (
                                                    <option key={r}>{r}</option>
                                                ))}
                                            </select>
                                            <ChevronDown size={14} />
                                        </div>
                                        <div className="month-select">
                                            <CalendarDays size={16} />
                                            <input
                                                type="month"
                                                aria-label="Periode evaluasi"
                                                value={month}
                                                onChange={(e) =>
                                                    e.target.value &&
                                                    setMonth(e.target.value)
                                                }
                                            />
                                        </div>
                                    </div>
                                    <a
                                        className="button export-button"
                                        href={exportUrl}
                                    >
                                        <ArrowDownToLine size={16} />
                                        Ekspor Laporan
                                    </a>
                                </div>
                                <div className="stat-grid">
                                    {stats.map((stat, i) => (
                                        <button
                                            className={`stat-card ${stat.color}`}
                                            key={stat.title}
                                            onClick={() => {
                                                changeSection(
                                                    [
                                                        'Data Karyawan',
                                                        'Monitoring Kontrak',
                                                        'Evaluasi Kinerja',
                                                        'Rekomendasi Pengangkatan',
                                                    ][i],
                                                );
                                                if (i === 1)
                                                    setStatus(
                                                        'Segera berakhir',
                                                    );
                                            }}
                                        >
                                            <div className="stat-top">
                                                <span>{stat.title}</span>
                                                <span className="stat-icon">
                                                    <stat.icon size={19} />
                                                </span>
                                            </div>
                                            <div className="stat-number">
                                                {stat.value}
                                                {i === 2 && (
                                                    <small>/ 100</small>
                                                )}
                                                <ArrowUpRight size={18} />
                                            </div>
                                            <div className="stat-bottom">
                                                <span>
                                                    {i === 0 ? (
                                                        <ArrowUpRight
                                                            size={12}
                                                        />
                                                    ) : i === 1 ? (
                                                        <Clock3 size={12} />
                                                    ) : (
                                                        <Check size={12} />
                                                    )}
                                                    {stat.label}
                                                </span>
                                                <small>{stat.note}</small>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    {section === 'Overview' && (
                        <>
                            <div className="chart-grid">
                                <section className="panel performance-panel">
                                    <div className="panel-heading">
                                        <div>
                                            <h2>Tren Kinerja Karyawan</h2>
                                            <p>
                                                Perkembangan rata-rata nilai
                                                kinerja karyawan
                                            </p>
                                        </div>
                                        <select
                                            aria-label="Rentang grafik"
                                            className="small-select"
                                            value={months}
                                            onChange={(e) =>
                                                setMonths(
                                                    Number(e.target.value),
                                                )
                                            }
                                        >
                                            <option value={6}>
                                                6 bulan terakhir
                                            </option>
                                            <option value={3}>
                                                3 bulan terakhir
                                            </option>
                                        </select>
                                    </div>
                                    <div className="chart-legend">
                                        <span className="legend-dot" />
                                        Rata-rata kinerja{' '}
                                        <span className="target-line" />
                                        Target nilai 85
                                    </div>
                                    <div className="line-chart">
                                        <svg
                                            viewBox="0 0 600 218"
                                            role="img"
                                            aria-label="Grafik rata-rata kinerja bulanan"
                                        >
                                            <defs>
                                                <linearGradient
                                                    id="chart-fill"
                                                    x1="0"
                                                    y1="0"
                                                    x2="0"
                                                    y2="1"
                                                >
                                                    <stop
                                                        offset="0%"
                                                        stopColor="#398268"
                                                        stopOpacity=".18"
                                                    />
                                                    <stop
                                                        offset="100%"
                                                        stopColor="#398268"
                                                        stopOpacity=".015"
                                                    />
                                                </linearGradient>
                                            </defs>
                                            {[0, 20, 40, 60, 80, 100].map(
                                                (v) => (
                                                    <g key={v}>
                                                        <text
                                                            x="7"
                                                            y={176 - v * 1.325}
                                                        >
                                                            {v}
                                                        </text>
                                                        <line
                                                            x1="42"
                                                            x2="574"
                                                            y1={172 - v * 1.325}
                                                            y2={172 - v * 1.325}
                                                            stroke="#edf0ed"
                                                            strokeDasharray="3 4"
                                                        />
                                                    </g>
                                                ),
                                            )}
                                            <line
                                                x1="42"
                                                x2="574"
                                                y1="59.375"
                                                y2="59.375"
                                                stroke="#d1aa6e"
                                                strokeDasharray="5 5"
                                            />
                                            <path
                                                d={`${line} L 568 173 L 44 173 Z`}
                                                fill="url(#chart-fill)"
                                            />
                                            <path
                                                d={line}
                                                fill="none"
                                                stroke="#367c61"
                                                strokeWidth="2.8"
                                            />
                                            {points.map((p, i) => (
                                                <g key={i}>
                                                    <circle
                                                        cx={p[0]}
                                                        cy={p[1]}
                                                        r="4"
                                                        fill="white"
                                                        stroke="#367c61"
                                                        strokeWidth="2"
                                                    >
                                                        <title>
                                                            {chart[i].label}:{' '}
                                                            {fmt(
                                                                chart[i].value,
                                                            )}
                                                        </title>
                                                    </circle>
                                                    <text
                                                        textAnchor="middle"
                                                        x={p[0]}
                                                        y="202"
                                                    >
                                                        {chart[i].label}
                                                    </text>
                                                </g>
                                            ))}
                                        </svg>
                                    </div>
                                    <div className="chart-foot">
                                        <TrendingUp size={15} />
                                        <span>
                                            Terus bertumbuh, bersama kinerja
                                            yang lebih baik.
                                        </span>
                                        <span className="muted">
                                            Skala 0–100
                                        </span>
                                    </div>
                                </section>
                                <section className="panel region-panel">
                                    <div className="panel-heading">
                                        <div>
                                            <h2>Sebaran Karyawan</h2>
                                            <p>
                                                Distribusi karyawan per regional
                                            </p>
                                        </div>
                                        <button
                                            className="icon-button"
                                            aria-label="Lihat semua regional"
                                            onClick={() =>
                                                changeSection('Regional & Unit')
                                            }
                                        >
                                            <Ellipsis size={20} />
                                        </button>
                                    </div>
                                    <div className="distribution-total">
                                        <strong>{fmt(scoped.length)}</strong>
                                        <span>
                                            karyawan ·{' '}
                                            <b>
                                                {regional ? 1 : regions.length}{' '}
                                                regional
                                            </b>
                                        </span>
                                    </div>
                                    <div className="stacked-bar">
                                        {regions.map((r, i) => (
                                            <div
                                                key={r}
                                                style={{
                                                    width: `${(scoped.filter((e) => e.regional === r).length / (scoped.length || 1)) * 100}%`,
                                                    background: regionColors[i],
                                                }}
                                                title={r}
                                            />
                                        ))}
                                    </div>
                                    <div className="region-list">
                                        {regions.map((r, i) => {
                                            const n = scoped.filter(
                                                (e) => e.regional === r,
                                            ).length;
                                            return (
                                                <button
                                                    key={r}
                                                    onClick={() => {
                                                        setRegional(r);
                                                        changeSection(
                                                            'Data Karyawan',
                                                        );
                                                    }}
                                                >
                                                    <span
                                                        className="region-dot"
                                                        style={{
                                                            background:
                                                                regionColors[i],
                                                        }}
                                                    />
                                                    <span>{r}</span>
                                                    <strong>{fmt(n)}</strong>
                                                    <span className="region-percent">
                                                        {Math.round(
                                                            (n /
                                                                (scoped.length ||
                                                                    1)) *
                                                                100,
                                                        )}
                                                        %
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <button
                                        className="region-link"
                                        onClick={() =>
                                            changeSection('Regional & Unit')
                                        }
                                    >
                                        Lihat detail regional
                                        <ArrowRight size={15} />
                                    </button>
                                </section>
                            </div>
                            <div className="attention-banner">
                                <span className="attention-icon">
                                    <ShieldCheck size={21} />
                                </span>
                                <div>
                                    <strong>
                                        Selangkah lebih awal, tetap patuh
                                        regulasi.
                                    </strong>
                                    <p>
                                        <b>{expiring.length} kontrak</b> akan
                                        berakhir dalam {threshold} hari ke
                                        depan. Tinjau dan rencanakan tindak
                                        lanjut sekarang.
                                    </p>
                                </div>
                                <button
                                    onClick={() => {
                                        changeSection('Monitoring Kontrak');
                                        setStatus('Segera berakhir');
                                    }}
                                >
                                    Tinjau Kontrak
                                    <ArrowRight size={15} />
                                </button>
                            </div>
                        </>
                    )}
                    {section === 'Manajemen User' && isAdmin ? (
                        <UserManagement />
                    ) : section === 'Data PKWT' ? (
                        <PkwtWorkspace
                            employees={employees}
                            today={today}
                            query={query}
                            onQuery={setQuery}
                        />
                    ) : section === 'Evaluasi Kinerja' ? (
                        <EvaluationWorkspace
                            employees={employees}
                            today={today}
                            query={query}
                            onQuery={setQuery}
                        />
                    ) : section === 'Regional & Unit' ? (
                        <div className="regional-cards">
                            {regions
                                .filter((r) => !regional || regional === r)
                                .map((r) => (
                                    <section
                                        className="panel regional-detail"
                                        key={r}
                                    >
                                        <span className="regional-building">
                                            <Building2 size={24} />
                                        </span>
                                        <h2>{r}</h2>
                                        <p>
                                            {
                                                employees.filter(
                                                    (e) => e.regional === r,
                                                ).length
                                            }{' '}
                                            karyawan terdaftar
                                        </p>
                                        {[
                                            ...new Set(
                                                employees
                                                    .filter(
                                                        (e) => e.regional === r,
                                                    )
                                                    .map((e) => e.estate),
                                            ),
                                        ].map((estate) => (
                                            <div
                                                className="estate-line"
                                                key={estate}
                                            >
                                                <MapPin size={15} />
                                                <span>Kebun {estate}</span>
                                                <strong>
                                                    {
                                                        employees.filter(
                                                            (e) =>
                                                                e.regional ===
                                                                    r &&
                                                                e.estate ===
                                                                    estate,
                                                        ).length
                                                    }
                                                </strong>
                                            </div>
                                        ))}
                                        <button
                                            className="region-link"
                                            onClick={() => {
                                                setRegional(r);
                                                changeSection('Data Karyawan');
                                            }}
                                        >
                                            Lihat karyawan
                                            <ArrowRight size={15} />
                                        </button>
                                    </section>
                                ))}
                        </div>
                    ) : section === 'Laporan' ? (
                        <section className="panel reports-panel">
                            <span className="regional-building">
                                <FileText size={28} />
                            </span>
                            <h2>Laporan Sumber Daya Manusia</h2>
                            <p>
                                Ekspor data karyawan, penempatan, masa kontrak,
                                dan nilai rata-rata kinerja dalam format CSV.
                            </p>
                            <div className="report-summary">
                                <span>
                                    Cakupan{' '}
                                    <b>{regional || 'Seluruh regional'}</b>
                                </span>
                                <span>
                                    Jumlah data <b>{scoped.length} karyawan</b>
                                </span>
                                <span>
                                    Diperbarui <b>{date(today)}</b>
                                </span>
                            </div>
                            <a className="button primary" href={exportUrl}>
                                <ArrowDownToLine size={16} />
                                Unduh Laporan CSV
                            </a>
                        </section>
                    ) : (
                        <section className="panel employee-panel">
                            <div className="panel-heading">
                                <div>
                                    <h2>
                                        {section === 'Overview'
                                            ? 'Monitoring Karyawan'
                                            : section === 'Monitoring Kontrak'
                                              ? 'Daftar Kontrak Karyawan'
                                              : section === 'Evaluasi Kinerja'
                                                ? 'Penilaian Kinerja'
                                                : section ===
                                                    'Rekomendasi Pengangkatan'
                                                  ? 'Kandidat Pengangkatan'
                                                  : 'Database Karyawan'}
                                        <span className="count-pill">
                                            {filtered.length} karyawan
                                        </span>
                                    </h2>
                                    <p>
                                        {section === 'Evaluasi Kinerja'
                                            ? `${evaluated.length} dari ${scoped.length} karyawan telah dievaluasi pada periode ini. Klik karyawan untuk menambahkan evaluasi.`
                                            : 'Informasi terkini karyawan dan status kontrak dalam satu tampilan.'}
                                    </p>
                                </div>
                                {section === 'Overview' && (
                                    <button
                                        className="text-link"
                                        onClick={() =>
                                            changeSection('Data Karyawan')
                                        }
                                    >
                                        Lihat semua
                                        <ArrowRight size={15} />
                                    </button>
                                )}
                            </div>
                            <div className="table-toolbar">
                                <div className="table-tabs">
                                    {[
                                        'Semua Karyawan',
                                        'Segera Berakhir',
                                        'Kinerja Terbaik',
                                    ]
                                        .filter(
                                            (t) =>
                                                isAdmin ||
                                                t !== 'Kinerja Terbaik',
                                        )
                                        .map((t, i) => (
                                            <button
                                                key={t}
                                                className={
                                                    (i === 0 &&
                                                        status ===
                                                            'Semua status' &&
                                                        section !==
                                                            'Rekomendasi Pengangkatan') ||
                                                    (i === 1 &&
                                                        status ===
                                                            'Segera berakhir') ||
                                                    (i === 2 &&
                                                        section ===
                                                            'Rekomendasi Pengangkatan')
                                                        ? 'selected'
                                                        : ''
                                                }
                                                onClick={() => {
                                                    setPage(1);
                                                    if (i === 2) {
                                                        changeSection(
                                                            'Rekomendasi Pengangkatan',
                                                        );
                                                    } else {
                                                        if (
                                                            section ===
                                                            'Rekomendasi Pengangkatan'
                                                        )
                                                            setSection(
                                                                'Data Karyawan',
                                                            );
                                                        setStatus(
                                                            i === 1
                                                                ? 'Segera berakhir'
                                                                : 'Semua status',
                                                        );
                                                    }
                                                }}
                                            >
                                                {t}
                                                {i === 1 && (
                                                    <span>
                                                        {expiring.length}
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                </div>
                                <div className="table-controls">
                                    <div className="table-search">
                                        <Search size={15} />
                                        <input
                                            placeholder="Cari nama atau NIK..."
                                            aria-label="Cari nama atau NIK"
                                            value={query}
                                            onChange={(e) => {
                                                setQuery(e.target.value);
                                                setPage(1);
                                            }}
                                        />
                                    </div>
                                    <button
                                        className={`button filter-button ${filterOpen ? 'filter-active' : ''}`}
                                        onClick={() =>
                                            setFilterOpen(!filterOpen)
                                        }
                                    >
                                        <SlidersHorizontal size={15} />
                                        Filter
                                    </button>
                                </div>
                            </div>
                            {filterOpen && (
                                <div className="filter-row">
                                    <label>
                                        Status kontrak{' '}
                                        <select
                                            value={status}
                                            onChange={(e) => {
                                                setStatus(e.target.value);
                                                setPage(1);
                                            }}
                                        >
                                            {[
                                                'Semua status',
                                                'Aktif',
                                                'Segera berakhir',
                                                'Berakhir',
                                            ].map((s) => (
                                                <option key={s}>{s}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <button
                                        onClick={() => {
                                            setStatus('Semua status');
                                            setQuery('');
                                            setRegional('');
                                        }}
                                    >
                                        Reset filter
                                    </button>
                                </div>
                            )}
                            <div className="table-scroll">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>
                                                Karyawan <ArrowDown size={12} />
                                            </th>
                                            <th>Penempatan</th>
                                            <th>Periode Kontrak</th>
                                            <th>Status Kontrak</th>
                                            <th>Nilai Kinerja</th>
                                            <th />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {shown.map((e, i) => (
                                            <tr
                                                key={e.id}
                                                onClick={() => {
                                                    setSelected(e);
                                                    evaluationForm.reset();
                                                }}
                                            >
                                                <td>
                                                    <div className="employee-cell">
                                                        <span
                                                            className={`employee-avatar avatar-${i % 5}`}
                                                        >
                                                            {initials(e.name)}
                                                        </span>
                                                        <div>
                                                            <strong>
                                                                {e.name}
                                                            </strong>
                                                            <small>
                                                                {e.nik}
                                                                <span>·</span>
                                                                {e.position}
                                                            </small>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <strong className="cell-primary">
                                                        {e.regional}
                                                    </strong>
                                                    <small>
                                                        Kebun {e.estate}{' '}
                                                        <span>·</span> {e.unit}
                                                    </small>
                                                </td>
                                                <td>
                                                    <strong className="cell-primary">
                                                        {date(e.contract_start)}{' '}
                                                        –
                                                    </strong>
                                                    <small>
                                                        {e.contract_end
                                                            ? date(
                                                                  e.contract_end,
                                                              )
                                                            : 'Tidak terbatas'}
                                                        <span className="contract-label">
                                                            {e.contract_type}
                                                        </span>
                                                    </small>
                                                </td>
                                                <td>
                                                    <span
                                                        className={`status-badge ${remaining(e) < 0 ? 'expired' : remaining(e) <= threshold ? 'warning' : 'healthy'}`}
                                                    >
                                                        <span />
                                                        {remaining(e) < 0
                                                            ? 'Berakhir'
                                                            : remaining(e) <=
                                                                threshold
                                                              ? 'Segera berakhir'
                                                              : 'Aktif'}
                                                    </span>
                                                    {remaining(e) <=
                                                        threshold && (
                                                        <small className="remaining">
                                                            {remaining(e) < 0
                                                                ? `${Math.abs(remaining(e))} hari lalu`
                                                                : `${remaining(e)} hari tersisa`}
                                                        </small>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="score-cell">
                                                        <strong>
                                                            {e.evaluations
                                                                .length
                                                                ? fmt(score(e))
                                                                : '—'}
                                                        </strong>
                                                        <span
                                                            className={
                                                                score(e) >= 85
                                                                    ? 'score-high'
                                                                    : 'score-good'
                                                            }
                                                        >
                                                            {!e.evaluations
                                                                .length
                                                                ? 'Belum dinilai'
                                                                : score(e) >= 85
                                                                  ? 'Sangat Baik'
                                                                  : score(e) >=
                                                                      70
                                                                    ? 'Baik'
                                                                    : 'Perlu Evaluasi'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <button
                                                        className="icon-button"
                                                        aria-label={`Detail ${e.name}`}
                                                    >
                                                        <ChevronRight
                                                            size={17}
                                                        />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {!shown.length && (
                                    <div className="empty-state">
                                        <Search size={26} />
                                        <h3>Tidak ada karyawan ditemukan</h3>
                                        <p>
                                            Coba kata kunci lain atau sesuaikan
                                            filter Anda.
                                        </p>
                                    </div>
                                )}
                            </div>
                            <div className="table-footer">
                                <span>
                                    Menampilkan{' '}
                                    <b>
                                        {filtered.length
                                            ? (Math.min(page, pages) - 1) *
                                                  pageSize +
                                              1
                                            : 0}
                                        –
                                        {Math.min(
                                            Math.min(page, pages) * pageSize,
                                            filtered.length,
                                        )}
                                    </b>{' '}
                                    dari <b>{fmt(filtered.length)}</b> karyawan
                                </span>
                                <div className="pagination">
                                    <button
                                        aria-label="Halaman sebelumnya"
                                        disabled={page <= 1}
                                        onClick={() => setPage(page - 1)}
                                    >
                                        <ChevronLeft size={15} />
                                    </button>
                                    {Array.from(
                                        { length: Math.min(3, pages) },
                                        (_, i) => i + 1,
                                    ).map((n) => (
                                        <button
                                            key={n}
                                            className={
                                                page === n ? 'current' : ''
                                            }
                                            onClick={() => setPage(n)}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                    {pages > 3 && (
                                        <>
                                            <span>…</span>
                                            <button
                                                className={
                                                    page > 3 ? 'current' : ''
                                                }
                                                onClick={() => setPage(pages)}
                                            >
                                                {page > 3 ? page : pages}
                                            </button>
                                        </>
                                    )}
                                    <button
                                        aria-label="Halaman berikutnya"
                                        disabled={page >= pages}
                                        onClick={() => setPage(page + 1)}
                                    >
                                        <ChevronRight size={15} />
                                    </button>
                                </div>
                            </div>
                        </section>
                    )}
                    <footer className="main-footer">
                        <span>
                            © {new Date(today).getFullYear()} Tumbuh. Mengelola
                            manusia, menumbuhkan masa depan.
                        </span>
                        <span>
                            <ShieldCheck size={13} />
                            Data demonstrasi · Workspace Human Capital
                        </span>
                    </footer>
                </main>
            </div>
            {(modal || selected) && (
                <div className="modal-overlay" onClick={close}>
                    <section
                        className={`wf-modal ${selected ? 'detail-modal' : ''}`}
                        role="dialog"
                        aria-modal="true"
                        aria-label={
                            selected ? 'Detail karyawan' : 'Form workspace'
                        }
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            className="modal-close"
                            onClick={close}
                            aria-label="Tutup"
                        >
                            <X size={20} />
                        </button>
                        {modal === 'employee' && (
                            <>
                                <span className="modal-icon">
                                    <Users size={24} />
                                </span>
                                <h2>Tambah Karyawan</h2>
                                <p>
                                    Lengkapi informasi karyawan dan penempatan
                                    kerja.
                                </p>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        addForm.post('/employees', {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                close();
                                                toast.success(
                                                    'Karyawan berhasil ditambahkan',
                                                );
                                            },
                                        });
                                    }}
                                >
                                    <div className="form-grid">
                                        {(
                                            [
                                                {
                                                    key: 'name',
                                                    label: 'Nama lengkap',
                                                },
                                                {
                                                    key: 'nik',
                                                    label: 'Nomor induk karyawan',
                                                },
                                                {
                                                    key: 'position',
                                                    label: 'Jabatan',
                                                },
                                                {
                                                    key: 'estate',
                                                    label: 'Kebun',
                                                },
                                                {
                                                    key: 'unit',
                                                    label: 'Unit / afdeling',
                                                },
                                            ] as const
                                        ).map((f) => (
                                            <label key={f.key}>
                                                {f.label}
                                                <input
                                                    required
                                                    value={addForm.data[f.key]}
                                                    onChange={(e) =>
                                                        addForm.setData(
                                                            f.key,
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {addForm.errors[f.key] && (
                                                    <small className="form-error">
                                                        {addForm.errors[f.key]}
                                                    </small>
                                                )}
                                            </label>
                                        ))}
                                        <label>
                                            Regional
                                            <select
                                                value={addForm.data.regional}
                                                onChange={(e) =>
                                                    addForm.setData(
                                                        'regional',
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                {regions.map((r) => (
                                                    <option key={r}>{r}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            Jenis hubungan kerja
                                            <select
                                                value={
                                                    addForm.data.contract_type
                                                }
                                                onChange={(e) =>
                                                    addForm.setData(
                                                        'contract_type',
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option>PKWT</option>
                                                <option>PKWTT</option>
                                            </select>
                                        </label>
                                        <label>
                                            Tanggal mulai
                                            <input
                                                required
                                                type="date"
                                                value={
                                                    addForm.data.contract_start
                                                }
                                                onChange={(e) =>
                                                    addForm.setData(
                                                        'contract_start',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </label>
                                        {addForm.data.contract_type ===
                                            'PKWT' && (
                                            <label>
                                                Tanggal berakhir
                                                <input
                                                    required
                                                    type="date"
                                                    min={
                                                        addForm.data
                                                            .contract_start
                                                    }
                                                    value={
                                                        addForm.data
                                                            .contract_end
                                                    }
                                                    onChange={(e) =>
                                                        addForm.setData(
                                                            'contract_end',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {addForm.errors
                                                    .contract_end && (
                                                    <small className="form-error">
                                                        {
                                                            addForm.errors
                                                                .contract_end
                                                        }
                                                    </small>
                                                )}
                                            </label>
                                        )}
                                    </div>
                                    <div className="form-note">
                                        <ShieldCheck size={16} />
                                        PKWT memiliki batas waktu. PKWTT tidak
                                        memiliki tanggal berakhir.
                                    </div>
                                    {Object.entries(addForm.errors)
                                        .filter(
                                            ([k]) =>
                                                ![
                                                    'name',
                                                    'nik',
                                                    'position',
                                                    'estate',
                                                    'unit',
                                                    'contract_end',
                                                ].includes(k),
                                        )
                                        .map(([k, v]) => (
                                            <p className="form-error" key={k}>
                                                {v}
                                            </p>
                                        ))}
                                    <div className="modal-actions">
                                        <button
                                            type="button"
                                            className="button"
                                            onClick={close}
                                        >
                                            Batal
                                        </button>
                                        <button
                                            disabled={addForm.processing}
                                            className="button primary"
                                        >
                                            {addForm.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Karyawan'}
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}
                        {selected && (
                            <>
                                <div className="detail-heading">
                                    <span className="employee-avatar avatar-0">
                                        {initials(selected.name)}
                                    </span>
                                    <div>
                                        <h2>{selected.name}</h2>
                                        <p>
                                            {selected.nik} · {selected.position}
                                        </p>
                                    </div>
                                </div>
                                <div className="detail-info">
                                    <div>
                                        <small>Penempatan</small>
                                        <strong>
                                            {selected.regional} · Kebun{' '}
                                            {selected.estate}
                                        </strong>
                                        <span>{selected.unit}</span>
                                    </div>
                                    <div>
                                        <small>
                                            Kontrak {selected.contract_type}
                                        </small>
                                        <strong>
                                            {date(selected.contract_start)}
                                        </strong>
                                        <span>
                                            s/d{' '}
                                            {selected.contract_end
                                                ? date(selected.contract_end)
                                                : 'Tidak terbatas'}
                                        </span>
                                    </div>
                                    <div>
                                        <small>Rata-rata kinerja</small>
                                        <strong className="detail-score">
                                            {fmt(score(selected))}
                                            <small> / 100</small>
                                        </strong>
                                    </div>
                                </div>
                                <h3>Tambah Evaluasi Kinerja</h3>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        evaluationForm.post(
                                            `/employees/${selected.id}/evaluations`,
                                            {
                                                preserveScroll: true,
                                                onSuccess: () => {
                                                    close();
                                                    toast.success(
                                                        'Evaluasi kinerja berhasil disimpan',
                                                    );
                                                },
                                            },
                                        );
                                    }}
                                >
                                    <div className="form-grid">
                                        <label>
                                            Periode
                                            <select
                                                value={
                                                    evaluationForm.data.period
                                                }
                                                onChange={(e) =>
                                                    evaluationForm.setData(
                                                        'period',
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                {[
                                                    'Harian',
                                                    'Bulanan',
                                                    'Tahunan',
                                                ].map((p) => (
                                                    <option key={p}>{p}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            Tanggal evaluasi
                                            <input
                                                type="date"
                                                required
                                                max={today}
                                                value={
                                                    evaluationForm.data
                                                        .evaluated_at
                                                }
                                                onChange={(e) =>
                                                    evaluationForm.setData(
                                                        'evaluated_at',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </label>
                                        <label>
                                            Nilai kinerja (0–100)
                                            <input
                                                type="number"
                                                required
                                                min="0"
                                                max="100"
                                                value={
                                                    evaluationForm.data.score
                                                }
                                                onChange={(e) =>
                                                    evaluationForm.setData(
                                                        'score',
                                                        Number(e.target.value),
                                                    )
                                                }
                                            />
                                        </label>
                                        <label>
                                            Catatan penilaian
                                            <textarea
                                                value={
                                                    evaluationForm.data.notes
                                                }
                                                onChange={(e) =>
                                                    evaluationForm.setData(
                                                        'notes',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Produktivitas, disiplin, kualitas kerja..."
                                            />
                                        </label>
                                    </div>
                                    {Object.values(evaluationForm.errors).map(
                                        (v) => (
                                            <p className="form-error" key={v}>
                                                {v}
                                            </p>
                                        ),
                                    )}
                                    <div className="modal-actions">
                                        <button
                                            className="button primary"
                                            disabled={evaluationForm.processing}
                                        >
                                            Simpan Evaluasi
                                        </button>
                                    </div>
                                </form>
                                <h3>Riwayat Evaluasi</h3>
                                <div className="evaluation-history">
                                    {[...selected.evaluations]
                                        .reverse()
                                        .map((v) => (
                                            <div key={v.id}>
                                                <span>
                                                    <strong>{v.period}</strong>
                                                    <small>
                                                        {date(v.evaluated_at)}
                                                    </small>
                                                </span>
                                                <p>{v.notes}</p>
                                                <b>{v.score}</b>
                                            </div>
                                        ))}
                                    {!selected.evaluations.length && (
                                        <p>Belum ada evaluasi.</p>
                                    )}
                                </div>
                            </>
                        )}
                        {modal === 'help' && (
                            <>
                                <span className="modal-icon">
                                    <CircleHelp size={24} />
                                </span>
                                <h2>Pusat Bantuan</h2>
                                <p>Kenali workspace Tumbuh Anda.</p>
                                <div className="help-items">
                                    <div>
                                        <Users size={20} />
                                        <span>
                                            <strong>
                                                Kelola database karyawan
                                            </strong>
                                            <p>
                                                Tambahkan karyawan, tentukan
                                                regional, kebun, dan unit. Klik
                                                baris karyawan untuk membuka
                                                detail.
                                            </p>
                                        </span>
                                    </div>
                                    <div>
                                        <FileClock size={20} />
                                        <span>
                                            <strong>
                                                Monitor masa kontrak
                                            </strong>
                                            <p>
                                                Filter “Segera Berakhir” untuk
                                                memprioritaskan kontrak yang
                                                mendekati akhir. PKWTT tidak
                                                memiliki batas tanggal kontrak.
                                            </p>
                                        </span>
                                    </div>
                                    <div>
                                        <Activity size={20} />
                                        <span>
                                            <strong>
                                                Evaluasi secara berkala
                                            </strong>
                                            <p>
                                                Buka detail karyawan untuk
                                                mengisi penilaian harian,
                                                bulanan, atau tahunan. Nilai
                                                rata-rata ≥ 85 menjadi indikator
                                                awal rekomendasi.
                                            </p>
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}
                        {modal === 'settings' && (
                            <>
                                <span className="modal-icon">
                                    <Settings2 size={24} />
                                </span>
                                <h2>Pengaturan Monitoring</h2>
                                <p>
                                    Sesuaikan batas pengingat untuk sesi
                                    workspace ini.
                                </p>
                                <label className="setting-label">
                                    Pengingat kontrak berakhir
                                    <select
                                        value={threshold}
                                        onChange={(e) =>
                                            setThreshold(Number(e.target.value))
                                        }
                                    >
                                        <option value={30}>
                                            30 hari sebelum berakhir
                                        </option>
                                        <option value={60}>
                                            60 hari sebelum berakhir
                                        </option>
                                        <option value={90}>
                                            90 hari sebelum berakhir
                                        </option>
                                    </select>
                                </label>
                                <div className="form-note">
                                    <ShieldCheck size={18} />
                                    Pengingat membantu peninjauan kontrak.
                                    Verifikasi ketentuan regulasi dan riwayat
                                    perpanjangan sebelum mengambil keputusan.
                                </div>
                                <div className="modal-actions">
                                    <button
                                        className="button primary"
                                        onClick={() => {
                                            close();
                                            toast.success(
                                                'Pengaturan sesi diperbarui',
                                            );
                                        }}
                                    >
                                        Simpan Pengaturan
                                    </button>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}
