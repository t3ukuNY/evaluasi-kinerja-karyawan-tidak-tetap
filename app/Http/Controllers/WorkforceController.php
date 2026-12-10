<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeImport;
use App\Models\EvaluationImport;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkforceController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('workforce', [
            'employees' => Employee::with('evaluations')->orderBy('id')->get(),
            'today' => now()->toDateString(),
            'archivedPkwt' => $request->user()->can('admin') ? Employee::onlyTrashed()->where('contract_type', 'PKWT')->latest('deleted_at')->get() : [],
            'pkwtImports' => EmployeeImport::latest('id')->get(),
            'pkwtMessage' => session('pkwt_message'),
            'evaluationImports' => EvaluationImport::latest('id')->get(),
            'evaluationMessage' => session('evaluationMessage'),
            'managedUsers' => $request->user()->can('admin') ? User::select('id', 'name', 'email', 'role', 'created_at')->orderBy('id')->get() : [],
            'userMessage' => session('userMessage'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'nik' => 'required|string|max:50|unique:employees,nik',
            'position' => 'required|string|max:100',
            'regional' => ['required', Rule::in(config('workforce.regions'))],
            'estate' => 'required|string|max:100',
            'unit' => 'required|string|max:100',
            'contract_type' => 'required|in:PKWT,PKWTT',
            'contract_start' => 'required|date',
            'contract_end' => 'nullable|required_if:contract_type,PKWT|date|after:contract_start',
        ]);
        if ($data['contract_type'] === 'PKWTT') {
            $data['contract_end'] = null;
        }
        Employee::create($data);

        return back();
    }

    public function export(Request $request): StreamedResponse
    {
        return response()->streamDownload(function () use ($request) {
            $file = fopen('php://output', 'w');
            if ($file === false) {
                throw new \RuntimeException('Tidak dapat membuka stream ekspor.');
            }
            fwrite($file, "\xEF\xBB\xBF");
            fputcsv($file, ['NIK', 'Nama', 'Jabatan', 'Regional', 'Kebun', 'Unit', 'Jenis kontrak', 'Mulai', 'Berakhir', 'Nilai rata-rata']);
            Employee::withAvg('evaluations', 'score')
                ->when($request->query('regional'), fn ($q, $region) => $q->where('regional', $region))
                ->each(function ($e) use ($file) {
                    $row = [$e->nik, $e->name, $e->position, $e->regional, $e->estate, $e->unit, $e->contract_type, $e->contract_start, $e->contract_end, round($e->evaluations_avg_score ?? 0, 1)];
                    fputcsv($file, array_map(fn ($v) => is_string($v) && preg_match('/^[=+@-]/', $v) ? "'".$v : $v, $row));
                });
            fclose($file);
        }, 'laporan-karyawan-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }
}
