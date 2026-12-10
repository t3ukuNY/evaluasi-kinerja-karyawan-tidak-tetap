import { router, useForm, usePage } from '@inertiajs/react';
import {
    Archive,
    ArrowDownToLine,
    ArrowRight,
    BookOpen,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    FileSpreadsheet,
    History,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    ShieldCheck,
    Upload,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useWorkspaceAccess } from '@/hooks/use-workspace-access';
import { useRegionalOptions } from '@/hooks/use-regional-options';

type PkwtEmployee = {
    id: number;
    nik: string;
    name: string;
    position: string;
    regional: string;
    estate: string;
    unit: string;
    contract_type: string;
    contract_start: string;
    contract_end: string | null;
    deleted_at?: string;
};
type ImportLog = {
    id: number;
    filename: string;
    mode: string;
    created_count: number;
    updated_count: number;
    created_at: string;
};
const tabs = [
    { name: 'Daftar PKWT', icon: Users },
    { name: 'Impor Data', icon: Upload },
    { name: 'Riwayat Impor', icon: History },
    { name: 'Arsip', icon: Archive },
    { name: 'Panduan', icon: BookOpen },
];
const date = (s: string) =>
    new Date(s).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
const columns = [
    [
        'nik',
        'Nomor induk unik; simpan sebagai teks agar angka nol di depan tetap ada.',
    ],
    ['nama', 'Nama lengkap karyawan (maksimum 100 karakter).'],
    ['jabatan', 'Jabatan atau pekerjaan karyawan.'],
    [
        'regional',
        'Regional 1, Regional 2, Regional 3, Regional 4, Regional 5, Regional 6, Regional 7, atau Regional 8.',
    ],
    ['kebun', 'Nama kebun penempatan.'],
    ['unit', 'Unit kerja atau afdeling.'],
    ['tanggal_mulai', 'Tanggal mulai kontrak dalam format YYYY-MM-DD.'],
    ['tanggal_berakhir', 'Tanggal akhir kontrak; harus setelah tanggal mulai.'],
];

export default function PkwtWorkspace({
    employees,
    today,
    query,
    onQuery,
}: {
    employees: PkwtEmployee[];
    today: string;
    query: string;
    onQuery: (query: string) => void;
}) {
    const { archivedPkwt, pkwtImports, pkwtMessage } = usePage<{
        archivedPkwt: PkwtEmployee[];
        pkwtImports: ImportLog[];
        pkwtMessage: string | null;
    }>().props;
    const { isAdmin } = useWorkspaceAccess();
    const regions = useRegionalOptions();
    const [tab, setTab] = useState('Daftar PKWT');
    const [region, setRegion] = useState('');
    const [page, setPage] = useState(1);
    const [editing, setEditing] = useState<PkwtEmployee | 'new' | null>(null);
    const [archiving, setArchiving] = useState<PkwtEmployee | null>(null);
    const [busy, setBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const form = useForm({
        nik: '',
        name: '',
        position: '',
        regional: 'Regional 1',
        estate: '',
        unit: '',
        contract_start: today,
        contract_end: '',
    });
    const upload = useForm<{ file: File | null; mode: string }>({
        file: null,
        mode: 'create',
    });
    const pkwt = employees.filter((e) => e.contract_type === 'PKWT');
    const isArchive = tab === 'Arsip';
    const filtered = (isArchive ? archivedPkwt : pkwt).filter(
        (e) =>
            (!region || e.regional === region) &&
            `${e.name} ${e.nik} ${e.estate} ${e.unit} ${e.position}`
                .toLowerCase()
                .includes(query.toLowerCase()),
    );
    const pages = Math.max(1, Math.ceil(filtered.length / 10));
    const current = Math.min(page, pages);
    const shown = filtered.slice((current - 1) * 10, current * 10);
    const exportUrl = `/pkwt/export?${new URLSearchParams({ regional: region, archived: isArchive ? '1' : '0' })}`;
    const upcoming = pkwt.filter(
        (e) =>
            e.contract_end &&
            e.contract_end >= today &&
            e.contract_end <=
                new Date(new Date(today).getTime() + 90 * 86400000)
                    .toISOString()
                    .slice(0, 10),
    ).length;
    const openForm = (employee: PkwtEmployee | 'new') => {
        form.clearErrors();
        form.setData(
            employee === 'new'
                ? {
                      nik: '',
                      name: '',
                      position: '',
                      regional: 'Regional 1',
                      estate: '',
                      unit: '',
                      contract_start: today,
                      contract_end: '',
                  }
                : {
                      nik: employee.nik,
                      name: employee.name,
                      position: employee.position,
                      regional: employee.regional,
                      estate: employee.estate,
                      unit: employee.unit,
                      contract_start: employee.contract_start,
                      contract_end: employee.contract_end || '',
                  },
        );
        setEditing(employee);
    };
    const switchTab = (name: string) => {
        setTab(name);
        setPage(1);
    };
    useEffect(() => {
        const escape = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !form.processing && !busy) {
                setEditing(null);
                setArchiving(null);
            }
        };
        window.addEventListener('keydown', escape);
        return () => window.removeEventListener('keydown', escape);
    }, [form.processing, busy]);
    const success = () => {
        setEditing(null);
        toast.success('Data PKWT berhasil disimpan');
    };

    return (
        <div className="pkwt-workspace">
            <div className="pkwt-intro">
                <div className="pkwt-intro-icon">
                    <FileSpreadsheet size={25} />
                </div>
                <div>
                    <strong>Satu tempat untuk seluruh data PKWT.</strong>
                    <p>
                        Input satu per satu atau unggah data awal sekaligus,
                        lalu kelola dan perbarui sesuai kebutuhan.
                    </p>
                </div>
                <button
                    className="button primary"
                    onClick={() => openForm('new')}
                >
                    <Plus size={16} />
                    Input PKWT
                </button>
            </div>
            {isAdmin ? (
                <div className="pkwt-summary">
                    {[
                        ['Data terdaftar', pkwt.length, Users],
                        ['Berakhir ≤ 90 hari', upcoming, FileSpreadsheet],
                        ['Dalam arsip', archivedPkwt.length, Archive],
                        ['Impor berhasil', pkwtImports.length, CheckCircle2],
                    ].map(([label, value, Icon]) => {
                        const Symbol = Icon as typeof Users;
                        return (
                            <div key={String(label)}>
                                <Symbol size={18} />
                                <span>{String(label)}</span>
                                <strong>
                                    {Number(value).toLocaleString('id-ID')}
                                </strong>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="pkwt-success">
                    <ShieldCheck size={17} />
                    Akses Petugas Input: tambah karyawan dan impor data baru.
                    Perubahan data lama, ekspor, serta arsip dikelola oleh
                    admin.
                </div>
            )}
            {pkwtMessage && (
                <div className="pkwt-success" role="status">
                    <CheckCircle2 size={17} />
                    {pkwtMessage}
                </div>
            )}
            <section className="panel">
                <div
                    className="pkwt-tabs"
                    role="tablist"
                    aria-label="Manajemen PKWT"
                >
                    {tabs
                        .filter((t) => isAdmin || t.name !== 'Arsip')
                        .map((t) => (
                            <button
                                role="tab"
                                aria-selected={tab === t.name}
                                key={t.name}
                                className={tab === t.name ? 'active' : ''}
                                onClick={() => switchTab(t.name)}
                            >
                                <t.icon size={15} />
                                {t.name}
                                {t.name === 'Arsip' &&
                                    archivedPkwt.length > 0 && (
                                        <small>{archivedPkwt.length}</small>
                                    )}
                            </button>
                        ))}
                </div>
                {(tab === 'Daftar PKWT' || isArchive) && (
                    <>
                        <div className="pkwt-list-heading">
                            <div>
                                <h2>
                                    {isArchive
                                        ? 'Arsip Data PKWT'
                                        : 'Database PKWT'}{' '}
                                    <span className="count-pill">
                                        {filtered.length} karyawan
                                    </span>
                                </h2>
                                <p>
                                    {isArchive
                                        ? 'Data dan riwayat evaluasi tetap tersimpan. Pulihkan untuk menampilkan kembali di monitoring.'
                                        : 'Kelola identitas, penempatan, dan periode kontrak karyawan.'}
                                </p>
                            </div>
                            <div className="pkwt-actions">
                                {!isArchive && (
                                    <button
                                        className="button"
                                        onClick={() => switchTab('Impor Data')}
                                    >
                                        <Upload size={14} />
                                        Impor Data
                                    </button>
                                )}
                                {isAdmin && (
                                    <a className="button" href={exportUrl}>
                                        <ArrowDownToLine size={14} />
                                        Ekspor CSV
                                    </a>
                                )}
                            </div>
                        </div>
                        <div className="pkwt-filters">
                            <div className="table-search">
                                <Search size={16} />
                                <input
                                    aria-label="Cari data PKWT"
                                    placeholder="Cari nama, NIK, kebun, atau unit..."
                                    value={query}
                                    onChange={(e) => {
                                        onQuery(e.target.value);
                                        setPage(1);
                                    }}
                                />
                            </div>
                            <select
                                aria-label="Regional PKWT"
                                value={region}
                                onChange={(e) => {
                                    setRegion(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Semua Regional</option>
                                {regions.map((r) => (
                                    <option key={r}>{r}</option>
                                ))}
                            </select>
                            {isAdmin && (
                                <span>
                                    Ekspor mencakup seluruh data{' '}
                                    {region || 'regional'}
                                    {isArchive
                                        ? ' dalam arsip'
                                        : ' pada daftar'}
                                    , tanpa filter pencarian.
                                </span>
                            )}
                        </div>
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Karyawan</th>
                                        <th>Penempatan</th>
                                        <th>Periode Kontrak</th>
                                        <th>
                                            {isArchive
                                                ? 'Diarsipkan'
                                                : 'Status Kontrak'}
                                        </th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {shown.map((e) => (
                                        <tr key={e.id}>
                                            <td>
                                                <div className="employee-cell">
                                                    <span className="employee-avatar avatar-0">
                                                        {e.name
                                                            .split(' ')
                                                            .slice(0, 2)
                                                            .map((n) => n[0])
                                                            .join('')}
                                                    </span>
                                                    <div>
                                                        <strong>
                                                            {e.name}
                                                        </strong>
                                                        <small>
                                                            {e.nik} ·{' '}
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
                                                    {e.estate} · {e.unit}
                                                </small>
                                            </td>
                                            <td>
                                                <strong className="cell-primary">
                                                    {date(e.contract_start)}
                                                </strong>
                                                <small>
                                                    s/d{' '}
                                                    {e.contract_end
                                                        ? date(e.contract_end)
                                                        : '—'}
                                                </small>
                                            </td>
                                            <td>
                                                {isArchive ? (
                                                    <small>
                                                        {e.deleted_at
                                                            ? date(e.deleted_at)
                                                            : '—'}
                                                    </small>
                                                ) : (
                                                    <span
                                                        className={`status-badge ${e.contract_end && e.contract_end < today ? 'expired' : 'healthy'}`}
                                                    >
                                                        <span />
                                                        {e.contract_end &&
                                                        e.contract_end < today
                                                            ? 'Berakhir'
                                                            : 'Aktif'}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {isAdmin ? (
                                                    <div className="pkwt-row-actions">
                                                        {isArchive ? (
                                                            <button
                                                                className="button"
                                                                disabled={busy}
                                                                aria-label={`Pulihkan ${e.nik}`}
                                                                onClick={() => {
                                                                    setBusy(
                                                                        true,
                                                                    );
                                                                    router.post(
                                                                        `/pkwt/${e.id}/restore`,
                                                                        {},
                                                                        {
                                                                            preserveScroll: true,
                                                                            onFinish:
                                                                                () =>
                                                                                    setBusy(
                                                                                        false,
                                                                                    ),
                                                                        },
                                                                    );
                                                                }}
                                                            >
                                                                <RotateCcw
                                                                    size={13}
                                                                />
                                                                Pulihkan
                                                            </button>
                                                        ) : (
                                                            <>
                                                                <button
                                                                    className="icon-button"
                                                                    aria-label={`Edit ${e.nik}`}
                                                                    title="Edit data"
                                                                    onClick={() =>
                                                                        openForm(
                                                                            e,
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil
                                                                        size={
                                                                            16
                                                                        }
                                                                    />
                                                                </button>
                                                                <button
                                                                    className="icon-button"
                                                                    aria-label={`Arsipkan ${e.nik}`}
                                                                    title="Arsipkan data"
                                                                    onClick={() =>
                                                                        setArchiving(
                                                                            e,
                                                                        )
                                                                    }
                                                                >
                                                                    <Archive
                                                                        size={
                                                                            16
                                                                        }
                                                                    />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="cell-primary">
                                                        Input saja
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {!shown.length && (
                                <div className="empty-state">
                                    <Users size={27} />
                                    <h3>
                                        {isArchive
                                            ? 'Belum ada data arsip yang sesuai'
                                            : 'Tidak ada data PKWT yang sesuai'}
                                    </h3>
                                    <p>
                                        Sesuaikan pencarian atau tambahkan data
                                        baru.
                                    </p>
                                </div>
                            )}
                        </div>
                        <div className="table-footer">
                            <span>
                                Menampilkan{' '}
                                {filtered.length ? (current - 1) * 10 + 1 : 0}–
                                {Math.min(current * 10, filtered.length)} dari{' '}
                                {filtered.length} data
                            </span>
                            <div className="pagination">
                                <button
                                    disabled={current <= 1}
                                    aria-label="PKWT halaman sebelumnya"
                                    onClick={() => setPage(current - 1)}
                                >
                                    <ChevronLeft size={15} />
                                </button>
                                <span>
                                    Halaman {current} / {pages}
                                </span>
                                <button
                                    disabled={current >= pages}
                                    aria-label="PKWT halaman berikutnya"
                                    onClick={() => setPage(current + 1)}
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    </>
                )}
                {tab === 'Impor Data' && (
                    <div className="pkwt-import-layout">
                        <div className="pkwt-import-main">
                            <div className="pkwt-section-title">
                                <h2>Impor Data Awal PKWT</h2>
                                <p>
                                    Unggah banyak karyawan sekaligus menggunakan
                                    format yang telah disediakan.
                                </p>
                            </div>
                            <div className="pkwt-template">
                                <span>
                                    <FileSpreadsheet size={24} />
                                </span>
                                <div>
                                    <strong>Template Data PKWT</strong>
                                    <p>
                                        8 kolom · CSV UTF-8 · Dapat dibuka di
                                        Excel
                                    </p>
                                </div>
                                <a className="button" href="/pkwt/template">
                                    <ArrowDownToLine size={14} />
                                    Unduh Template
                                </a>
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    upload.post('/pkwt/import', {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            upload.reset('file');
                                            if (fileRef.current)
                                                fileRef.current.value = '';
                                            toast.success(
                                                'Impor data PKWT berhasil',
                                            );
                                        },
                                        onError: () =>
                                            toast.error(
                                                'Periksa file dan perbaiki baris yang ditandai',
                                            ),
                                    });
                                }}
                            >
                                <label
                                    className={`pkwt-upload ${upload.data.file ? 'has-file' : ''}`}
                                >
                                    <Upload size={30} />
                                    <strong>
                                        {upload.data.file?.name ||
                                            'Pilih file data PKWT Anda'}
                                    </strong>
                                    <span>
                                        {upload.data.file
                                            ? `${(upload.data.file.size / 1024).toFixed(1)} KB · Klik untuk mengganti file`
                                            : 'CSV atau TXT, maksimum 5 MB dan 10.000 baris per unggahan'}
                                    </span>
                                    <input
                                        ref={fileRef}
                                        aria-label="File impor PKWT"
                                        type="file"
                                        accept=".csv,.txt,text/csv,text/plain"
                                        onChange={(e) => {
                                            upload.setData(
                                                'file',
                                                e.target.files?.[0] || null,
                                            );
                                            upload.clearErrors();
                                        }}
                                        disabled={upload.processing}
                                    />
                                </label>
                                <fieldset className="pkwt-import-mode">
                                    <legend>Jika NIK sudah terdaftar</legend>
                                    <label>
                                        <input
                                            type="radio"
                                            name="import-mode"
                                            value="create"
                                            checked={
                                                upload.data.mode === 'create'
                                            }
                                            onChange={() =>
                                                upload.setData('mode', 'create')
                                            }
                                        />
                                        <span>
                                            <strong>
                                                Hanya tambah data baru
                                            </strong>
                                            <small>
                                                Batalkan impor jika terdapat NIK
                                                yang sudah terdaftar.
                                            </small>
                                        </span>
                                    </label>
                                    {isAdmin && (
                                        <label>
                                            <input
                                                type="radio"
                                                name="import-mode"
                                                value="update"
                                                checked={
                                                    upload.data.mode ===
                                                    'update'
                                                }
                                                onChange={() =>
                                                    upload.setData(
                                                        'mode',
                                                        'update',
                                                    )
                                                }
                                            />
                                            <span>
                                                <strong>
                                                    Tambah & perbarui
                                                    berdasarkan NIK
                                                </strong>
                                                <small>
                                                    Perbarui identitas,
                                                    penempatan, dan kontrak;
                                                    riwayat evaluasi tetap
                                                    tersimpan.
                                                </small>
                                            </span>
                                        </label>
                                    )}
                                </fieldset>
                                {Object.values(upload.errors).length > 0 && (
                                    <div
                                        className="pkwt-import-errors"
                                        role="alert"
                                    >
                                        <strong>
                                            File belum dapat diproses
                                        </strong>
                                        {Object.values(upload.errors).map(
                                            (error) => (
                                                <p key={error}>{error}</p>
                                            ),
                                        )}
                                    </div>
                                )}
                                {upload.progress && (
                                    <p className="pkwt-upload-progress">
                                        Mengunggah {upload.progress.percentage}
                                        %...
                                    </p>
                                )}
                                <div className="pkwt-import-footer">
                                    <span>
                                        <ShieldCheck size={15} />
                                        Seluruh baris divalidasi sebelum
                                        disimpan.
                                    </span>
                                    <button
                                        className="button primary"
                                        disabled={
                                            !upload.data.file ||
                                            upload.processing
                                        }
                                    >
                                        <Upload size={15} />
                                        {upload.processing
                                            ? 'Memproses...'
                                            : 'Validasi & Impor Data'}
                                    </button>
                                </div>
                            </form>
                        </div>
                        <aside className="pkwt-import-guide">
                            <span className="modal-icon">
                                <BookOpen size={22} />
                            </span>
                            <h3>Siapkan data dengan mudah</h3>
                            <ol>
                                <li>
                                    <b>Unduh template</b>
                                    <p>
                                        Gunakan format CSV yang tersedia. Jangan
                                        mengubah nama dan urutan kolom.
                                    </p>
                                </li>
                                <li>
                                    <b>Lengkapi data karyawan</b>
                                    <p>
                                        Ganti atau hapus baris CONTOH-001. Semua
                                        kolom wajib diisi.
                                    </p>
                                </li>
                                <li>
                                    <b>Simpan & unggah</b>
                                    <p>
                                        Pilih CSV UTF-8 di Excel. Gunakan
                                        tanggal YYYY-MM-DD dan NIK sebagai teks.
                                    </p>
                                </li>
                                <li>
                                    <b>Tinjau hasil impor</b>
                                    <p>
                                        Kesalahan ditampilkan per baris. Jika
                                        ada kesalahan, seluruh impor dibatalkan.
                                    </p>
                                </li>
                            </ol>
                            <button
                                className="text-link"
                                onClick={() => switchTab('Panduan')}
                            >
                                Lihat panduan format
                                <ArrowRight size={15} />
                            </button>
                        </aside>
                    </div>
                )}
                {tab === 'Riwayat Impor' && (
                    <>
                        <div className="pkwt-list-heading">
                            <div>
                                <h2>Riwayat Impor Berhasil</h2>
                                <p>
                                    Catatan seluruh unggahan yang telah
                                    divalidasi dan disimpan ke database.
                                </p>
                            </div>
                            <button
                                className="button primary"
                                onClick={() => switchTab('Impor Data')}
                            >
                                <Upload size={14} />
                                Impor Baru
                            </button>
                        </div>
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Nama file</th>
                                        <th>Waktu impor</th>
                                        <th>Mode</th>
                                        <th>Ditambahkan</th>
                                        <th>Diperbarui</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pkwtImports.map((log) => (
                                        <tr key={log.id}>
                                            <td>
                                                <strong className="cell-primary">
                                                    {log.filename}
                                                </strong>
                                            </td>
                                            <td>
                                                {new Date(
                                                    log.created_at,
                                                ).toLocaleString('id-ID')}
                                            </td>
                                            <td>
                                                {log.mode === 'create'
                                                    ? 'Tambah baru'
                                                    : 'Tambah & perbarui'}
                                            </td>
                                            <td>{log.created_count}</td>
                                            <td>{log.updated_count}</td>
                                            <td>
                                                <span className="status-badge healthy">
                                                    <span />
                                                    Berhasil
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {!pkwtImports.length && (
                                <div className="empty-state">
                                    <History size={28} />
                                    <h3>Belum ada riwayat impor</h3>
                                    <p>
                                        Hasil unggahan pertama Anda akan tampil
                                        di sini.
                                    </p>
                                </div>
                            )}
                        </div>
                    </>
                )}
                {tab === 'Panduan' && (
                    <div className="pkwt-manual">
                        <div className="pkwt-list-heading">
                            <div>
                                <h2>Panduan Pengelolaan Data PKWT</h2>
                                <p>
                                    Format yang sama untuk input data awal,
                                    pemeliharaan massal, dan ekspor.
                                </p>
                            </div>
                            <a className="button" href="/pkwt/template">
                                <ArrowDownToLine size={14} />
                                Unduh Template
                            </a>
                        </div>
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Kolom CSV</th>
                                        <th>Ketentuan pengisian</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {columns.map(([field, description]) => (
                                        <tr key={field}>
                                            <td>
                                                <code>{field}</code>
                                            </td>
                                            <td>{description}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="pkwt-manual-notes">
                            <h3>Pemeliharaan data massal</h3>
                            <p>
                                Ekspor daftar PKWT, edit file CSV, lalu unggah
                                kembali dengan mode{' '}
                                <b>Tambah & perbarui berdasarkan NIK</b>.
                                Pertahankan NIK yang sama untuk memperbarui
                                karyawan yang sudah ada. Untuk mengganti NIK,
                                gunakan tombol Edit pada daftar.
                            </p>
                            <h3>Arsip dan pemulihan</h3>
                            <p>
                                Arsipkan karyawan yang tidak lagi masuk
                                monitoring. Data dan evaluasinya tetap tersedia
                                di tab Arsip dan dapat dipulihkan kapan saja.
                                NIK di arsip tetap dicadangkan dan tidak dapat
                                diimpor ulang sebelum dipulihkan.
                            </p>
                            <h3>Validasi file</h3>
                            <p>
                                Semua kolom wajib terisi. NIK tidak boleh
                                berulang dalam satu file. Pemisah koma atau
                                titik koma didukung; file harus UTF-8. File
                                Excel (.xlsx) perlu disimpan sebagai CSV UTF-8
                                terlebih dahulu. Maksimum 5 MB dan 10.000 baris
                                per file; data awal yang lebih besar dapat
                                dibagi menjadi beberapa file.
                            </p>
                        </div>
                    </div>
                )}
            </section>
            {editing && (
                <div
                    className="modal-overlay"
                    onClick={() => !form.processing && setEditing(null)}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-label={
                            editing === 'new'
                                ? 'Input data PKWT'
                                : 'Edit data PKWT'
                        }
                        className="wf-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            className="modal-close"
                            aria-label="Tutup form PKWT"
                            disabled={form.processing}
                            onClick={() => setEditing(null)}
                        >
                            <X size={20} />
                        </button>
                        <span className="modal-icon">
                            <FileSpreadsheet size={24} />
                        </span>
                        <h2>
                            {editing === 'new'
                                ? 'Input Data PKWT'
                                : 'Edit Data PKWT'}
                        </h2>
                        <p>
                            Lengkapi identitas, penempatan, dan masa berlaku
                            kontrak.
                        </p>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (editing === 'new')
                                    form.post('/pkwt', {
                                        preserveScroll: true,
                                        onSuccess: success,
                                    });
                                else
                                    form.put(`/pkwt/${editing.id}`, {
                                        preserveScroll: true,
                                        onSuccess: success,
                                    });
                            }}
                        >
                            <div className="form-grid">
                                {(
                                    [
                                        {
                                            key: 'nik',
                                            label: 'Nomor induk karyawan',
                                            type: 'text',
                                        },
                                        {
                                            key: 'name',
                                            label: 'Nama lengkap',
                                            type: 'text',
                                        },
                                        {
                                            key: 'position',
                                            label: 'Jabatan',
                                            type: 'text',
                                        },
                                        {
                                            key: 'estate',
                                            label: 'Kebun',
                                            type: 'text',
                                        },
                                        {
                                            key: 'unit',
                                            label: 'Unit / afdeling',
                                            type: 'text',
                                        },
                                        {
                                            key: 'contract_start',
                                            label: 'Tanggal mulai kontrak',
                                            type: 'date',
                                        },
                                        {
                                            key: 'contract_end',
                                            label: 'Tanggal berakhir kontrak',
                                            type: 'date',
                                        },
                                    ] as const
                                ).map((field) => (
                                    <label key={field.key}>
                                        {field.label}
                                        <input
                                            name={field.key}
                                            required
                                            type={field.type}
                                            value={form.data[field.key]}
                                            onChange={(e) =>
                                                form.setData(
                                                    field.key,
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        {form.errors[field.key] && (
                                            <small className="form-error">
                                                {form.errors[field.key]}
                                            </small>
                                        )}
                                    </label>
                                ))}
                                <label>
                                    Regional
                                    <select
                                        name="regional"
                                        value={form.data.regional}
                                        onChange={(e) =>
                                            form.setData(
                                                'regional',
                                                e.target.value,
                                            )
                                        }
                                    >
                                        {regions.map((r) => (
                                            <option key={r}>{r}</option>
                                        ))}
                                    </select>
                                    {form.errors.regional && (
                                        <small className="form-error">
                                            {form.errors.regional}
                                        </small>
                                    )}
                                </label>
                            </div>
                            <div className="form-note">
                                <ShieldCheck size={16} />
                                Jenis hubungan kerja PKWT. Pembaruan data tidak
                                menghapus riwayat evaluasi.
                            </div>
                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="button"
                                    disabled={form.processing}
                                    onClick={() => setEditing(null)}
                                >
                                    Batal
                                </button>
                                <button
                                    className="button primary"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Data PKWT'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            {archiving && (
                <div className="modal-overlay">
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-label="Konfirmasi arsip PKWT"
                        className="wf-modal"
                    >
                        <span className="modal-icon">
                            <Archive size={24} />
                        </span>
                        <h2>Arsipkan data karyawan?</h2>
                        <p>
                            <b>{archiving.name}</b> ({archiving.nik}) akan
                            dipindahkan dari daftar monitoring ke Arsip. Data
                            dan riwayat evaluasi tetap tersimpan dan dapat
                            dipulihkan.
                        </p>
                        <div className="modal-actions">
                            <button
                                className="button"
                                disabled={busy}
                                onClick={() => setArchiving(null)}
                            >
                                Batal
                            </button>
                            <button
                                className="button primary"
                                disabled={busy}
                                onClick={() => {
                                    setBusy(true);
                                    router.delete(`/pkwt/${archiving.id}`, {
                                        preserveScroll: true,
                                        onSuccess: () => setArchiving(null),
                                        onFinish: () => setBusy(false),
                                    });
                                }}
                            >
                                {busy ? 'Memproses...' : 'Ya, Arsipkan'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
