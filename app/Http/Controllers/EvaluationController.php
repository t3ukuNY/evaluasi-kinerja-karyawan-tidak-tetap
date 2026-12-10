<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\Evaluation;
use App\Models\EvaluationImport;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EvaluationController extends Controller
{
    /** @return array<string, string> */
    private function periodRules(): array
    {
        return [
            'period' => 'required|in:Harian,Bulanan,Tahunan',
            'evaluated_at' => 'required|date_format:Y-m-d|before_or_equal:today',
            'replace_existing' => 'sometimes|boolean',
        ];
    }

    /** @return array<string, string> */
    private function scoreRules(): array
    {
        return ['score' => 'required|integer|min:0|max:100', 'notes' => 'nullable|string|max:2000'];
    }

    private function existing(Employee $employee, string $period, string $evaluatedAt): ?Evaluation
    {
        $date = Carbon::parse($evaluatedAt);
        $query = $employee->evaluations()->where('period', $period);
        if ($period === 'Bulanan') {
            $query->whereBetween('evaluated_at', [$date->copy()->startOfMonth()->toDateString(), $date->copy()->endOfMonth()->toDateString()]);
        } elseif ($period === 'Tahunan') {
            $query->whereBetween('evaluated_at', [$date->copy()->startOfYear()->toDateString(), $date->copy()->endOfYear()->toDateString()]);
        } else {
            $query->whereDate('evaluated_at', $date->toDateString());
        }

        return $query->orderByDesc('evaluated_at')->orderByDesc('id')->first();
    }

    public function store(Request $request, Employee $employee): RedirectResponse
    {
        abort_if($request->boolean('replace_existing') && ! $request->user()->can('admin'), 403);
        $data = $request->validate([...$this->periodRules(), ...$this->scoreRules()]);
        DB::transaction(function () use ($request, $employee, $data) {
            $existing = $this->existing($employee, $data['period'], $data['evaluated_at']);
            if ($existing && ! $request->boolean('replace_existing')) {
                throw ValidationException::withMessages(['score' => 'Penilaian untuk periode ini sudah ada. Aktifkan opsi perbarui penilaian di menu Evaluasi Kinerja jika ingin menggantinya.']);
            }
            $values = array_intersect_key($data, array_flip(['period', 'evaluated_at', 'score', 'notes']));
            if ($existing) {
                $existing->update($values);
            } else {
                $employee->evaluations()->create($values);
            }
        });

        return back()->with('evaluationMessage', 'Penilaian '.$employee->name.' berhasil disimpan.');
    }

    /** @return Collection<int, Employee> */
    private function scope(Request $request): Collection
    {
        $data = $request->validate(['regional' => ['required', Rule::in(config('workforce.regions'))], 'estate' => 'required|string|max:100']);
        $employees = Employee::where('regional', $data['regional'])->where('estate', $data['estate'])->orderBy('nik')->get();
        if ($employees->isEmpty()) {
            throw ValidationException::withMessages(['estate' => 'Tidak ada karyawan aktif dalam regional dan kebun yang dipilih.']);
        }

        return $employees;
    }

    public function template(Request $request): StreamedResponse
    {
        $employees = $this->scope($request);

        return response()->streamDownload(function () use ($employees) {
            $file = fopen('php://output', 'w');
            if ($file === false) {
                throw new \RuntimeException('Tidak dapat membuka stream ekspor.');
            }
            fwrite($file, "\xEF\xBB\xBF");
            fputcsv($file, ['nik', 'nama', 'nilai', 'catatan'], ',', '"', '');
            foreach ($employees as $employee) {
                $safe = fn ($v) => preg_match('/^[=+@-]/', $v) ? "'".$v : $v;
                fputcsv($file, [$safe($employee->nik), $safe($employee->name), '', ''], ',', '"', '');
            }
            fclose($file);
        }, 'template-penilaian-kebun.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function import(Request $request): RedirectResponse
    {
        abort_if($request->boolean('replace_existing') && ! $request->user()->can('admin'), 403);
        $data = $request->validate([
            ...$this->periodRules(),
            'file' => 'required|file|max:5120|extensions:csv,txt',
        ]);
        $employees = $this->scope($request)->keyBy('nik');
        $file = fopen($request->file('file')->getRealPath(), 'r');
        if ($file === false) {
            throw ValidationException::withMessages(['file' => 'File unggahan tidak dapat dibaca. Unggah ulang file.']);
        }
        $first = fgets($file);
        if ($first === false) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'File kosong. Unduh dan lengkapi template terlebih dahulu.']);
        }
        $delimiter = substr_count($first, ';') > substr_count($first, ',') ? ';' : ',';
        rewind($file);
        $headerRow = fgetcsv($file, 0, $delimiter, '"', '');
        if ($headerRow === false) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'Header CSV tidak dapat dibaca.']);
        }
        $header = array_map(fn ($v) => trim(str_replace("\xEF\xBB\xBF", '', $v ?? '')), $headerRow);
        if ($header !== ['nik', 'nama', 'nilai', 'catatan']) {
            fclose($file);
            throw ValidationException::withMessages(['file' => 'Kolom harus berurutan: nik, nama, nilai, catatan. Gunakan template penilaian kebun.']);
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
                $errors[] = 'Maksimum 10.000 baris per unggahan.';
                break;
            }
            if (count($row) !== 4 || preg_match('//u', implode('', $row)) !== 1) {
                $errors[] = "Baris {$line}: gunakan 4 kolom dengan encoding UTF-8.";

                continue;
            }
            [$nik, $name, $score, $notes] = array_map(fn ($v) => preg_replace("/^'(?=[=+@-])/", '', trim($v ?? '')), $row);
            if (isset($seen[$nik])) {
                $errors[] = "Baris {$line}: NIK {$nik} berulang dalam file.";

                continue;
            }
            $seen[$nik] = true;
            $employee = $employees->get($nik);
            if (! $employee) {
                $errors[] = "Baris {$line}: NIK {$nik} tidak terdaftar pada regional/kebun yang dipilih atau sudah diarsipkan.";

                continue;
            }
            if ($name !== $employee->name) {
                $errors[] = "Baris {$line}: nama tidak sesuai dengan NIK {$nik}. Unduh template terbaru.";

                continue;
            }
            $validator = Validator::make(['score' => $score, 'notes' => $notes], $this->scoreRules(), [
                'score.required' => 'Nilai wajib diisi; gunakan 0 untuk nilai nol.',
                'score.integer' => 'Nilai harus berupa bilangan bulat.',
                'score.min' => 'Nilai minimum 0.',
                'score.max' => 'Nilai maksimum 100.',
                'notes.max' => 'Catatan maksimum 2.000 karakter.',
            ]);
            if ($validator->fails()) {
                $errors[] = "Baris {$line}: ".implode(' ', $validator->errors()->all());

                continue;
            }
            $records[] = ['employee' => $employee, 'values' => $validator->validated(), 'line' => $line];
        }
        fclose($file);
        if (empty($records) && empty($errors)) {
            $errors[] = 'File tidak berisi data penilaian.';
        }
        $result = DB::transaction(function () use ($request, $data, $records, $errors) {
            $ready = [];
            foreach ($records as $record) {
                $existing = $this->existing($record['employee'], $data['period'], $data['evaluated_at']);
                if ($existing && ! $request->boolean('replace_existing')) {
                    $errors[] = "Baris {$record['line']}: NIK {$record['employee']->nik} sudah memiliki penilaian periode ini. Aktifkan opsi perbarui atau keluarkan baris tersebut.";
                }
                $ready[] = [...$record, 'existing' => $existing];
            }
            if ($errors) {
                throw ValidationException::withMessages(['file' => "Unggahan dibatalkan; tidak ada penilaian yang diubah.\n".implode("\n", array_slice($errors, 0, 20)).(count($errors) > 20 ? "\nDan ".(count($errors) - 20).' kesalahan lainnya.' : '')]);
            }
            $created = 0;
            $updated = 0;
            foreach ($ready as $record) {
                $values = [...$record['values'], 'period' => $data['period'], 'evaluated_at' => $data['evaluated_at']];
                if ($record['existing']) {
                    $record['existing']->update($values);
                    $updated++;
                } else {
                    $record['employee']->evaluations()->create($values);
                    $created++;
                }
            }
            EvaluationImport::create([
                'filename' => mb_substr($request->file('file')->getClientOriginalName(), 0, 255),
                'regional' => $request->input('regional'), 'estate' => $request->input('estate'),
                'period' => $data['period'], 'evaluated_at' => $data['evaluated_at'],
                'created_count' => $created, 'updated_count' => $updated,
            ]);

            return "Penilaian kolektif berhasil: {$created} ditambahkan, {$updated} diperbarui.";
        });

        return back()->with('evaluationMessage', $result);
    }
}
