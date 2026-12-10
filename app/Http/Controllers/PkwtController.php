<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeImport;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PkwtController extends Controller
{
    private const COLUMNS = [
        'nik' => 'nik', 'nama' => 'name', 'jabatan' => 'position', 'regional' => 'regional',
        'kebun' => 'estate', 'unit' => 'unit', 'tanggal_mulai' => 'contract_start', 'tanggal_berakhir' => 'contract_end',
    ];

    /** @return array<string, mixed> */
    private function rules(?Employee $employee = null): array
    {
        return [
            'nik' => ['required', 'string', 'max:50', Rule::unique('employees')->ignore($employee?->id)],
            'name' => 'required|string|max:100',
            'position' => 'required|string|max:100',
            'regional' => ['required', Rule::in(config('workforce.regions'))],
            'estate' => 'required|string|max:100',
            'unit' => 'required|string|max:100',
            'contract_start' => 'required|date_format:Y-m-d',
            'contract_end' => 'required|date_format:Y-m-d|after:contract_start',
        ];
    }

    public function store(Request $request): RedirectResponse
    {
        Employee::create([...$request->validate($this->rules()), 'contract_type' => 'PKWT']);

        return back()->with('pkwt_message', 'Data PKWT berhasil ditambahkan.');
    }

    public function update(Request $request, Employee $employee): RedirectResponse
    {
        abort_unless($employee->contract_type === 'PKWT', 404);
        $employee->update($request->validate($this->rules($employee)));

        return back()->with('pkwt_message', 'Data PKWT berhasil diperbarui.');
    }

    public function archive(Employee $employee): RedirectResponse
    {
        abort_unless($employee->contract_type === 'PKWT', 404);
        $employee->delete();

        return back()->with('pkwt_message', 'Data dipindahkan ke arsip. Riwayat evaluasi tetap tersimpan.');
    }

    public function restore(int $id): RedirectResponse
    {
        Employee::onlyTrashed()->where('contract_type', 'PKWT')->findOrFail($id)->restore();

        return back()->with('pkwt_message', 'Data PKWT berhasil dipulihkan dari arsip.');
    }

    public function template(): StreamedResponse
    {
        return $this->csv('template-data-pkwt.csv', [
            ['CONTOH-001', 'Nama Karyawan', 'Pemanen', 'Regional 1', 'Sei Silau', 'Afdeling I', now()->format('Y-m-d'), now()->addYear()->format('Y-m-d')],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = Employee::query()->where('contract_type', 'PKWT');
        if ($request->boolean('archived')) {
            $query->onlyTrashed();
        }
        $query->when($request->query('regional'), fn ($q, $region) => $q->where('regional', $region));
        $rows = $query->orderBy('id')->get()->map(fn ($employee) => array_map(fn ($field) => $employee->{$field}, array_values(self::COLUMNS)));

        return $this->csv('data-pkwt-'.now()->format('Y-m-d').'.csv', $rows);
    }

    /** @param iterable<array<array-key, mixed>> $rows */
    private function csv(string $filename, iterable $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($rows) {
            $file = fopen('php://output', 'w');
            if ($file === false) {
                throw new \RuntimeException('Tidak dapat membuka stream ekspor.');
            }
            fwrite($file, "\xEF\xBB\xBF");
            fputcsv($file, array_keys(self::COLUMNS), ',', '"', '');
            foreach ($rows as $row) {
                fputcsv($file, array_map(fn ($v) => is_string($v) && preg_match('/^[=+@-]/', $v) ? "'".$v : $v, $row), ',', '"', '');
            }
            fclose($file);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function import(Request $request): RedirectResponse
    {
        abort_if($request->input('mode') === 'update' && ! $request->user()->can('admin'), 403);
        $request->validate([
            'file' => 'required|file|max:5120|extensions:csv,txt',
            'mode' => 'required|in:create,update',
        ]);
        $file = fopen($request->file('file')->getRealPath(), 'r');
        if ($file === false) {
            throw ValidationException::withMessages(['file' => 'File unggahan tidak dapat dibaca. Unggah ulang file.']);
        }
        $firstLine = fgets($file);
        if ($firstLine === false) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'File kosong. Gunakan template yang tersedia.']);
        }
        $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
        rewind($file);
        $headers = fgetcsv($file, 0, $delimiter, '"', '');
        if ($headers === false) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'Header CSV tidak dapat dibaca.']);
        }
        $headers = array_map(fn ($v) => trim(str_replace("\xEF\xBB\xBF", '', $v ?? '')), $headers);
        if ($headers !== array_keys(self::COLUMNS)) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'Header atau urutan kolom tidak sesuai. Unduh template CSV dan jangan ubah baris judul.']);
        }
        $records = [];
        $errors = [];
        $seen = [];
        $line = 1;
        while (($row = fgetcsv($file, 0, $delimiter, '"', '')) !== false) {
            $line++;
            if ($row === [null] || count(array_filter($row, fn ($v) => trim($v ?? '') !== '')) === 0) {
                continue;
            }
            if ($line > 10001) {
                $errors[] = 'Maksimum 10.000 baris per impor.';
                break;
            }
            if (count($row) !== count(self::COLUMNS)) {
                $errors[] = "Baris {$line}: jumlah kolom tidak sesuai.";

                continue;
            }
            if (preg_match('//u', implode('', $row)) !== 1) {
                $errors[] = "Baris {$line}: encoding bukan UTF-8. Simpan ulang file sebagai CSV UTF-8.";

                continue;
            }
            $row = array_map(fn ($v) => preg_replace("/^'(?=[=+@-])/", '', trim($v ?? '')), $row);
            $data = array_combine(array_values(self::COLUMNS), $row);
            $nik = $data['nik'];
            if (isset($seen[$nik])) {
                $errors[] = "Baris {$line}: NIK {$nik} muncul lebih dari sekali dalam file.";

                continue;
            }
            $seen[$nik] = true;
            $existing = Employee::withTrashed()->where('nik', $nik)->first();
            if ($existing && ($existing->trashed() || $existing->contract_type !== 'PKWT')) {
                $errors[] = "Baris {$line}: NIK {$nik} ada di arsip atau bukan PKWT. Pulihkan arsip atau periksa NIK.";

                continue;
            }
            $validator = Validator::make($data, $this->rules($request->input('mode') === 'update' ? $existing : null), [
                'required' => ':attribute wajib diisi.',
                'unique' => 'NIK sudah terdaftar. Pilih mode tambah & perbarui untuk memperbarui data.',
                'date_format' => ':attribute harus berformat YYYY-MM-DD.',
                'after' => 'Tanggal berakhir harus setelah tanggal mulai.',
                'in' => 'Regional harus Regional 1 sampai Regional 8.',
            ], array_flip(self::COLUMNS));
            if ($validator->fails()) {
                $errors[] = "Baris {$line}: ".implode(' ', $validator->errors()->all());

                continue;
            }
            $records[] = ['data' => $validator->validated(), 'employee' => $existing];
        }
        fclose($file);
        if ($errors !== []) {
            $message = implode("\n", array_slice($errors, 0, 20));
            if (count($errors) > 20) {
                $message .= "\nDan ".(count($errors) - 20).' kesalahan lainnya.';
            }
            throw ValidationException::withMessages(['file' => "Impor dibatalkan; tidak ada data yang diubah.\n".$message]);
        }
        if ($records === []) {
            throw ValidationException::withMessages(['file' => 'Tidak ada baris data. Isi template sebelum mengunggah.']);
        }
        $result = DB::transaction(function () use ($records, $request) {
            $created = 0;
            $updated = 0;
            foreach ($records as $record) {
                if ($record['employee']) {
                    $record['employee']->update($record['data']);
                    $updated++;
                } else {
                    Employee::create([...$record['data'], 'contract_type' => 'PKWT']);
                    $created++;
                }
            }
            EmployeeImport::create([
                'filename' => mb_substr($request->file('file')->getClientOriginalName(), 0, 255),
                'mode' => $request->input('mode'),
                'created_count' => $created,
                'updated_count' => $updated,
            ]);

            return "Impor berhasil: {$created} data ditambahkan, {$updated} data diperbarui.";
        });

        return back()->with('pkwt_message', $result);
    }
}
