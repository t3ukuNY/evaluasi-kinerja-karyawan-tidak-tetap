import { useForm, usePage } from '@inertiajs/react';
import {
    ArrowDownToLine,
    Building2,
    CheckCircle2,
    ClipboardCheck,
    FileSpreadsheet,
    History,
    MapPin,
    Save,
    Search,
    ShieldCheck,
    Upload,
    UserRound,
    Users,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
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
    evaluations: Evaluation[];
};
type ImportLog = {
    id: number;
    filename: string;
    regional: string;
    estate: string;
    period: string;
    evaluated_at: string;
    created_count: number;
    updated_count: number;
    created_at: string;
};
const date = (s: string) =>
    new Date(s).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
const periods = ['Harian', 'Bulanan', 'Tahunan'];
const periodHelp =
    'Satu penilaian harian per tanggal, bulanan per bulan, dan tahunan per tahun untuk setiap karyawan.';

export default function EvaluationWorkspace({
    employees,
    today,
    query,
    onQuery,
}: {
    employees: Employee[];
    today: string;
    query: string;
    onQuery: (value: string) => void;
}) {
    const { evaluationImports, evaluationMessage } = usePage<{
        evaluationImports: ImportLog[];
        evaluationMessage: string | null;
    }>().props;
    const { isAdmin } = useWorkspaceAccess();
    const [tab, setTab] = useState('individu');
    const [employeeId, setEmployeeId] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const individual = useForm({
        period: 'Bulanan',
        evaluated_at: today,
        score: '',
        notes: '',
        replace_existing: false,
    });
    const collective = useForm<{
        regional: string;
        estate: string;
        period: string;
        evaluated_at: string;
        replace_existing: boolean;
        file: File | null;
    }>({
        regional: '',
        estate: '',
        period: 'Bulanan',
        evaluated_at: today,
        replace_existing: false,
        file: null,
    });
    const regions = useRegionalOptions();
    const estates = [
        ...new Set(
            employees
                .filter(
                    (e) =>
                        !collective.data.regional ||
                        e.regional === collective.data.regional,
                )
                .map((e) => e.estate),
        ),
    ].sort();
    const scoped = employees.filter(
        (e) =>
            (!collective.data.regional ||
                e.regional === collective.data.regional) &&
            (!collective.data.estate || e.estate === collective.data.estate),
    );
    const choices = scoped.filter(
        (e) =>
            `${e.name} ${e.nik}`.toLowerCase().includes(query.toLowerCase()) ||
            String(e.id) === employeeId,
    );
    const selected = scoped.find((e) => String(e.id) === employeeId);
    const ready =
        !!collective.data.regional &&
        !!collective.data.estate &&
        scoped.length > 0;
    const logs = evaluationImports.filter(
        (log) =>
            (!collective.data.regional ||
                log.regional === collective.data.regional) &&
            (!collective.data.estate || log.estate === collective.data.estate),
    );
    const templateUrl = `/evaluations/template?${new URLSearchParams({ regional: collective.data.regional, estate: collective.data.estate })}`;
    const changeScope = (key: 'regional' | 'estate', value: string) => {
        collective.setData((data) => ({
            ...data,
            [key]: value,
            ...(key === 'regional' ? { estate: '' } : {}),
            file: null,
        }));
        collective.clearErrors();
        if (fileRef.current) fileRef.current.value = '';
        setEmployeeId('');
        individual.clearErrors();
    };
    const recent = selected
        ? [...selected.evaluations]
              .sort(
                  (a, b) =>
                      b.evaluated_at.localeCompare(a.evaluated_at) ||
                      b.id - a.id,
              )
              .slice(0, 6)
        : [];
    const evaluatedThisMonth = scoped.filter((e) =>
        e.evaluations.some(
            (v) =>
                v.period === 'Bulanan' &&
                v.evaluated_at.startsWith(today.slice(0, 7)),
        ),
    ).length;

    return (
        <div className="evaluation-workspace">
            <div className="pkwt-intro">
                <div className="pkwt-intro-icon">
                    <ClipboardCheck size={25} />
                </div>
                <div>
                    <strong>
                        Penilaian lebih mudah, individu maupun satu kebun.
                    </strong>
                    <p>
                        Catat kontribusi setiap karyawan secara harian, bulanan,
                        dan tahunan.
                    </p>
                </div>
            </div>
            <div className="evaluation-scope panel">
                <div>
                    <Building2 size={16} />
                    <label>
                        Regional
                        <select
                            aria-label="Regional penilaian"
                            value={collective.data.regional}
                            onChange={(e) =>
                                changeScope('regional', e.target.value)
                            }
                            disabled={collective.processing}
                        >
                            <option value="">Semua regional</option>
                            {regions.map((r) => (
                                <option key={r}>{r}</option>
                            ))}
                        </select>
                    </label>
                </div>
                <div>
                    <MapPin size={16} />
                    <label>
                        Kebun
                        <select
                            aria-label="Kebun penilaian"
                            value={collective.data.estate}
                            onChange={(e) =>
                                changeScope('estate', e.target.value)
                            }
                            disabled={collective.processing}
                        >
                            <option value="">Semua kebun</option>
                            {estates.map((estate) => (
                                <option key={estate}>{estate}</option>
                            ))}
                        </select>
                    </label>
                </div>
                <span>
                    <Users size={16} />
                    <b>{scoped.length}</b> karyawan dalam cakupan
                </span>
                <span className="evaluation-coverage">
                    <CheckCircle2 size={15} />
                    {evaluatedThisMonth}/{scoped.length} dinilai bulanan ·{' '}
                    {new Date(today).toLocaleDateString('id-ID', {
                        month: 'short',
                        year: 'numeric',
                    })}
                </span>
            </div>
            {evaluationMessage && (
                <div className="pkwt-success" role="status">
                    <CheckCircle2 size={18} />
                    {evaluationMessage}
                </div>
            )}
            <section className="panel">
                <div
                    className="pkwt-tabs"
                    role="tablist"
                    aria-label="Input penilaian"
                >
                    {[
                        {
                            key: 'individu',
                            label: 'Penilaian Individu',
                            icon: UserRound,
                        },
                        {
                            key: 'kolektif',
                            label: 'Upload Kolektif',
                            icon: Upload,
                        },
                        {
                            key: 'riwayat',
                            label: 'Riwayat Upload',
                            icon: History,
                        },
                    ].map((item) => (
                        <button
                            key={item.key}
                            role="tab"
                            aria-selected={tab === item.key}
                            className={tab === item.key ? 'active' : ''}
                            disabled={
                                individual.processing || collective.processing
                            }
                            onClick={() => setTab(item.key)}
                        >
                            <item.icon size={16} />
                            {item.label}
                        </button>
                    ))}
                </div>
                {tab === 'individu' && (
                    <div className="pkwt-import-layout">
                        <div className="pkwt-import-main">
                            <div className="pkwt-section-title">
                                <h2>Tambah Penilaian Individu</h2>
                                <p>
                                    Pilih karyawan dan lengkapi hasil penilaian
                                    untuk periode yang sesuai.
                                </p>
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (!selected) return;
                                    individual.post(
                                        `/employees/${selected.id}/evaluations`,
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                individual.reset(
                                                    'score',
                                                    'notes',
                                                    'replace_existing',
                                                );
                                                toast.success(
                                                    'Penilaian individu berhasil disimpan',
                                                );
                                            },
                                        },
                                    );
                                }}
                            >
                                <div className="evaluation-employee-picker">
                                    <label>
                                        Cari karyawan
                                        <div className="table-search">
                                            <Search size={16} />
                                            <input
                                                aria-label="Cari karyawan untuk penilaian"
                                                placeholder="Ketik nama atau NIK..."
                                                value={query}
                                                onChange={(e) => {
                                                    onQuery(e.target.value);
                                                }}
                                            />
                                        </div>
                                    </label>
                                    <label>
                                        Karyawan yang dinilai
                                        <select
                                            required
                                            name="employee_id"
                                            aria-label="Karyawan yang dinilai"
                                            value={employeeId}
                                            onChange={(e) => {
                                                setEmployeeId(e.target.value);
                                                individual.clearErrors();
                                            }}
                                        >
                                            <option value="">
                                                Pilih karyawan ({choices.length}{' '}
                                                tersedia)
                                            </option>
                                            {choices.map((employee) => (
                                                <option
                                                    key={employee.id}
                                                    value={employee.id}
                                                >
                                                    {employee.nik} —{' '}
                                                    {employee.name} ·{' '}
                                                    {employee.estate}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {!choices.length && (
                                        <p className="form-error">
                                            Karyawan tidak ditemukan. Sesuaikan
                                            pencarian atau filter kebun.
                                        </p>
                                    )}
                                </div>
                                <div className="form-grid">
                                    <label>
                                        Periode penilaian
                                        <select
                                            name="period"
                                            value={individual.data.period}
                                            onChange={(e) =>
                                                individual.setData(
                                                    'period',
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            {periods.map((p) => (
                                                <option key={p}>{p}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label>
                                        Tanggal penilaian
                                        <input
                                            required
                                            name="evaluated_at"
                                            type="date"
                                            max={today}
                                            value={individual.data.evaluated_at}
                                            onChange={(e) =>
                                                individual.setData(
                                                    'evaluated_at',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                    <label>
                                        Nilai kinerja (0–100)
                                        <input
                                            required
                                            name="score"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="1"
                                            placeholder="Contoh: 85"
                                            value={individual.data.score}
                                            onChange={(e) =>
                                                individual.setData(
                                                    'score',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                    <label>
                                        Catatan penilaian
                                        <textarea
                                            name="notes"
                                            maxLength={2000}
                                            placeholder="Produktivitas, kedisiplinan, atau kualitas kerja..."
                                            value={individual.data.notes}
                                            onChange={(e) =>
                                                individual.setData(
                                                    'notes',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                                {isAdmin && (
                                    <label className="evaluation-replace">
                                        <input
                                            type="checkbox"
                                            checked={
                                                individual.data.replace_existing
                                            }
                                            onChange={(e) =>
                                                individual.setData(
                                                    'replace_existing',
                                                    e.target.checked,
                                                )
                                            }
                                        />
                                        <span>
                                            <strong>
                                                Perbarui jika penilaian periode
                                                ini sudah ada
                                            </strong>
                                            <small>{periodHelp}</small>
                                        </span>
                                    </label>
                                )}
                                {Object.values(individual.errors).length >
                                    0 && (
                                    <div
                                        className="pkwt-import-errors"
                                        role="alert"
                                    >
                                        {Object.values(individual.errors).map(
                                            (error) => (
                                                <p key={error}>{error}</p>
                                            ),
                                        )}
                                    </div>
                                )}
                                <div className="pkwt-import-footer">
                                    <span>
                                        <ShieldCheck size={15} />
                                        Tersimpan dalam riwayat kinerja
                                        karyawan.
                                    </span>
                                    <button
                                        className="button primary"
                                        disabled={
                                            !selected || individual.processing
                                        }
                                    >
                                        <Save size={15} />
                                        {individual.processing
                                            ? 'Menyimpan...'
                                            : 'Simpan Penilaian'}
                                    </button>
                                </div>
                            </form>
                        </div>
                        <aside className="pkwt-import-guide evaluation-person">
                            {selected ? (
                                <>
                                    <span className="employee-avatar avatar-0">
                                        {selected.name
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((n) => n[0])
                                            .join('')}
                                    </span>
                                    <h3>{selected.name}</h3>
                                    <p>
                                        {selected.nik} · {selected.position}
                                    </p>
                                    <div className="evaluation-person-location">
                                        <Building2 size={15} />
                                        {selected.regional}
                                        <br />
                                        <MapPin size={15} />
                                        {selected.estate} · {selected.unit}
                                    </div>
                                    <h3>Riwayat penilaian terakhir</h3>
                                    <div className="evaluation-history">
                                        {recent.map((v) => (
                                            <div key={v.id}>
                                                <span>
                                                    <strong>{v.period}</strong>
                                                    <small>
                                                        {date(v.evaluated_at)}
                                                    </small>
                                                    <p>
                                                        {v.notes ||
                                                            'Tanpa catatan'}
                                                    </p>
                                                </span>
                                                <b>{v.score}</b>
                                            </div>
                                        ))}
                                        {!recent.length && (
                                            <p>
                                                Belum ada penilaian. Mulai
                                                dengan mengisi form di samping.
                                            </p>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <span className="modal-icon">
                                        <UserRound size={23} />
                                    </span>
                                    <h3>Pilih karyawan terlebih dahulu</h3>
                                    <p>
                                        Identitas, lokasi penempatan, dan
                                        riwayat penilaian terbaru akan muncul di
                                        sini.
                                    </p>
                                    <div className="form-note">
                                        <ShieldCheck size={18} />
                                        {periodHelp} Nilai nol valid; kolom
                                        nilai kosong tidak akan disimpan.
                                    </div>
                                </>
                            )}
                        </aside>
                    </div>
                )}
                {tab === 'kolektif' && (
                    <div className="pkwt-import-layout">
                        <div className="pkwt-import-main">
                            <div className="pkwt-section-title">
                                <h2>Upload Penilaian Kolektif per Kebun</h2>
                                <p>
                                    Satu unggahan untuk banyak karyawan dengan
                                    periode dan tanggal penilaian yang sama.
                                </p>
                            </div>
                            <div className="evaluation-target">
                                <MapPin size={18} />
                                <div>
                                    <strong>
                                        {ready
                                            ? `${collective.data.estate} · ${collective.data.regional}`
                                            : 'Pilih satu regional dan kebun di atas'}
                                    </strong>
                                    <p>
                                        {ready
                                            ? `${scoped.length} karyawan tersedia dalam template kebun ini.`
                                            : 'Template dan unggahan dibatasi pada karyawan kebun yang dipilih.'}
                                    </p>
                                </div>
                            </div>
                            <div className="pkwt-template">
                                <span>
                                    <FileSpreadsheet size={24} />
                                </span>
                                <div>
                                    <strong>Template Penilaian Kebun</strong>
                                    <p>
                                        NIK dan nama terisi · Lengkapi nilai dan
                                        catatan
                                    </p>
                                </div>
                                {ready ? (
                                    <a className="button" href={templateUrl}>
                                        <ArrowDownToLine size={14} />
                                        Unduh Template
                                    </a>
                                ) : (
                                    <button className="button" disabled>
                                        <ArrowDownToLine size={14} />
                                        Unduh Template
                                    </button>
                                )}
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    collective.post('/evaluations/import', {
                                        preserveScroll: true,
                                        onSuccess: () => {
                                            collective.reset(
                                                'file',
                                                'replace_existing',
                                            );
                                            if (fileRef.current)
                                                fileRef.current.value = '';
                                            toast.success(
                                                'Penilaian kolektif berhasil disimpan',
                                            );
                                        },
                                    });
                                }}
                            >
                                <div className="form-grid">
                                    <label>
                                        Periode penilaian
                                        <select
                                            name="period"
                                            value={collective.data.period}
                                            onChange={(e) =>
                                                collective.setData(
                                                    'period',
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            {periods.map((p) => (
                                                <option key={p}>{p}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label>
                                        Tanggal penilaian
                                        <input
                                            required
                                            name="evaluated_at"
                                            type="date"
                                            max={today}
                                            value={collective.data.evaluated_at}
                                            onChange={(e) =>
                                                collective.setData(
                                                    'evaluated_at',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                                <label
                                    className={`pkwt-upload evaluation-upload ${collective.data.file ? 'has-file' : ''}`}
                                >
                                    <Upload size={28} />
                                    <strong>
                                        {collective.data.file?.name ||
                                            'Pilih file penilaian kolektif'}
                                    </strong>
                                    <span>
                                        {collective.data.file
                                            ? `${(collective.data.file.size / 1024).toFixed(1)} KB · Klik untuk mengganti file`
                                            : 'CSV UTF-8 / TXT · Maksimum 5 MB dan 10.000 baris'}
                                    </span>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        aria-label="File penilaian kolektif"
                                        accept=".csv,.txt,text/csv,text/plain"
                                        disabled={
                                            !ready || collective.processing
                                        }
                                        onChange={(e) => {
                                            collective.setData(
                                                'file',
                                                e.target.files?.[0] || null,
                                            );
                                            collective.clearErrors();
                                        }}
                                    />
                                </label>
                                {isAdmin && (
                                    <label className="evaluation-replace">
                                        <input
                                            type="checkbox"
                                            checked={
                                                collective.data.replace_existing
                                            }
                                            onChange={(e) =>
                                                collective.setData(
                                                    'replace_existing',
                                                    e.target.checked,
                                                )
                                            }
                                        />
                                        <span>
                                            <strong>
                                                Perbarui penilaian yang sudah
                                                ada pada periode ini
                                            </strong>
                                            <small>
                                                Tanpa opsi ini, adanya penilaian
                                                periode yang sama akan
                                                membatalkan seluruh unggahan.
                                            </small>
                                        </span>
                                    </label>
                                )}
                                {Object.values(collective.errors).length >
                                    0 && (
                                    <div
                                        className="pkwt-import-errors"
                                        role="alert"
                                    >
                                        <strong>Periksa data unggahan</strong>
                                        {Object.values(collective.errors).map(
                                            (error) => (
                                                <p key={error}>{error}</p>
                                            ),
                                        )}
                                    </div>
                                )}
                                {collective.progress && (
                                    <p className="pkwt-upload-progress">
                                        Mengunggah{' '}
                                        {collective.progress.percentage}%...
                                    </p>
                                )}
                                <div className="pkwt-import-footer">
                                    <span>
                                        <ShieldCheck size={15} />
                                        Validasi seluruh baris sebelum disimpan.
                                    </span>
                                    <button
                                        className="button primary"
                                        disabled={
                                            !ready ||
                                            !collective.data.file ||
                                            collective.processing
                                        }
                                    >
                                        <Upload size={15} />
                                        {collective.processing
                                            ? 'Memproses...'
                                            : 'Validasi & Simpan Penilaian'}
                                    </button>
                                </div>
                            </form>
                        </div>
                        <aside className="pkwt-import-guide">
                            <span className="modal-icon">
                                <Users size={23} />
                            </span>
                            <h3>Alur penilaian satu kebun</h3>
                            <ol>
                                <li>
                                    <b>Pilih regional dan kebun</b>
                                    <p>
                                        Template memuat seluruh karyawan dalam
                                        cakupan tersebut, termasuk unit/afdeling
                                        di kebun yang sama.
                                    </p>
                                </li>
                                <li>
                                    <b>Lengkapi nilai di template</b>
                                    <p>
                                        Kolom: nik, nama, nilai, catatan. Jangan
                                        mengubah NIK dan nama. Isi nilai bulat
                                        0–100; catatan boleh kosong.
                                    </p>
                                </li>
                                <li>
                                    <b>Tentukan periode & unggah</b>
                                    <p>
                                        Simpan file sebagai CSV UTF-8 dari
                                        Excel. Koma dan titik koma didukung.
                                        Semua baris memakai periode dan tanggal
                                        pada form.
                                    </p>
                                </li>
                                <li>
                                    <b>Tinjau hasilnya</b>
                                    <p>
                                        NIK di luar kebun, nama tidak cocok,
                                        duplikat, atau nilai tidak valid akan
                                        membatalkan seluruh unggahan. Kesalahan
                                        ditampilkan per baris.
                                    </p>
                                </li>
                            </ol>
                            <div className="form-note">
                                Untuk sebagian karyawan saja, hapus baris
                                karyawan yang tidak dinilai dari file. Jangan
                                biarkan kolom nilai kosong.
                            </div>
                            <div className="form-note">{periodHelp}</div>
                        </aside>
                    </div>
                )}
                {tab === 'riwayat' && (
                    <>
                        <div className="pkwt-list-heading">
                            <div>
                                <h2>Riwayat Upload Penilaian</h2>
                                <p>
                                    Unggahan kolektif yang berhasil disimpan,
                                    sesuai filter regional dan kebun.
                                </p>
                            </div>
                            <button
                                className="button primary"
                                onClick={() => setTab('kolektif')}
                            >
                                <Upload size={15} />
                                Upload Baru
                            </button>
                        </div>
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th>File & waktu unggah</th>
                                        <th>Kebun</th>
                                        <th>Periode</th>
                                        <th>Ditambahkan</th>
                                        <th>Diperbarui</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.map((log) => (
                                        <tr key={log.id}>
                                            <td>
                                                <strong className="cell-primary">
                                                    {log.filename}
                                                </strong>
                                                <small>
                                                    {new Date(
                                                        log.created_at,
                                                    ).toLocaleString('id-ID')}
                                                </small>
                                            </td>
                                            <td>
                                                <strong className="cell-primary">
                                                    {log.estate}
                                                </strong>
                                                <small>{log.regional}</small>
                                            </td>
                                            <td>
                                                <strong className="cell-primary">
                                                    {log.period}
                                                </strong>
                                                <small>
                                                    {date(log.evaluated_at)}
                                                </small>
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
                            {!logs.length && (
                                <div className="empty-state">
                                    <History size={28} />
                                    <h3>Belum ada unggahan pada cakupan ini</h3>
                                    <p>
                                        Hasil upload penilaian kolektif akan
                                        tercatat di sini.
                                    </p>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </section>
        </div>
    );
}
