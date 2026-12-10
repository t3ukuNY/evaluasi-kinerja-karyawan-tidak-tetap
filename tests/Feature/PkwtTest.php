<?php

use App\Models\Employee;
use App\Models\User;
use Illuminate\Http\UploadedFile;

beforeEach(function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
});

function pkwtData(array $overrides = []): array
{
    return array_merge([
        'nik' => 'PKWT-0001', 'name' => 'Sari Lestari', 'position' => 'Administrasi',
        'regional' => 'Regional 1', 'estate' => 'Sei Silau', 'unit' => 'Afdeling I',
        'contract_start' => '2026-01-01', 'contract_end' => '2027-01-01',
    ], $overrides);
}

function pkwtCsv(array $rows, string $delimiter = ','): UploadedFile
{
    $file = fopen('php://temp', 'r+');
    fwrite($file, "\xEF\xBB\xBF");
    fputcsv($file, ['nik', 'nama', 'jabatan', 'regional', 'kebun', 'unit', 'tanggal_mulai', 'tanggal_berakhir'], $delimiter, '"', '');
    foreach ($rows as $row) {
        fputcsv($file, array_values($row), $delimiter, '"', '');
    }
    rewind($file);
    $content = stream_get_contents($file);
    fclose($file);

    return UploadedFile::fake()->createWithContent('data-pkwt.csv', $content);
}

test('pkwt can be created edited archived and restored with evaluations intact', function () {
    $this->post('/pkwt', pkwtData())->assertSessionHasNoErrors()->assertRedirect();
    $employee = Employee::firstOrFail();
    expect($employee->contract_type)->toBe('PKWT');
    $employee->evaluations()->create(['period' => 'Harian', 'evaluated_at' => now()->toDateString(), 'score' => 88]);
    $this->put("/pkwt/{$employee->id}", pkwtData(['unit' => 'Afdeling II']))->assertSessionHasNoErrors();
    expect($employee->fresh()->unit)->toBe('Afdeling II');
    $this->delete("/pkwt/{$employee->id}")->assertRedirect();
    $this->assertSoftDeleted($employee);
    expect(Employee::count())->toBe(0);
    expect($employee->evaluations()->count())->toBe(1);
    $this->post("/pkwt/{$employee->id}/restore")->assertRedirect();
    expect(Employee::count())->toBe(1);
    expect($employee->fresh()->evaluations()->count())->toBe(1);
});

test('pkwt imports accept BOM quoted fields and semicolon csv and record counts', function () {
    $this->post('/pkwt/import', [
        'file' => pkwtCsv([pkwtData(['name' => 'Sari, Lestari']), pkwtData(['nik' => '00002'])], ';'),
        'mode' => 'create',
    ])->assertSessionHasNoErrors()->assertSessionHas('pkwt_message');
    $this->assertDatabaseHas('employees', ['nik' => '00002', 'contract_type' => 'PKWT']);
    $this->assertDatabaseHas('employees', ['name' => 'Sari, Lestari']);
    $this->assertDatabaseHas('employee_imports', ['created_count' => 2, 'updated_count' => 0]);
});

test('a single invalid row aborts the entire import and reports its row number', function () {
    $this->post('/pkwt/import', [
        'file' => pkwtCsv([pkwtData(), pkwtData(['nik' => 'PKWT-0002', 'contract_end' => '2025-01-01'])]),
        'mode' => 'create',
    ])->assertSessionHasErrors('file');
    expect(session('errors')->first('file'))->toContain('Baris 3');
    $this->assertDatabaseCount('employees', 0);
    $this->assertDatabaseCount('employee_imports', 0);
});

test('import updates by nik only when explicitly enabled and retains evaluations', function () {
    $employee = Employee::create([...pkwtData(), 'contract_type' => 'PKWT']);
    $employee->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->toDateString(), 'score' => 89]);
    $newData = pkwtData(['estate' => 'Tanah Raja']);
    $this->post('/pkwt/import', ['file' => pkwtCsv([$newData]), 'mode' => 'create'])->assertSessionHasErrors('file');
    expect($employee->fresh()->estate)->toBe('Sei Silau');
    $this->post('/pkwt/import', ['file' => pkwtCsv([$newData]), 'mode' => 'update'])->assertSessionHasNoErrors();
    expect($employee->fresh()->estate)->toBe('Tanah Raja');
    expect($employee->evaluations()->count())->toBe(1);
    $this->assertDatabaseHas('employee_imports', ['created_count' => 0, 'updated_count' => 1]);
});

test('duplicate nik within a file archived records and non pkwt records are rejected', function () {
    $this->post('/pkwt/import', ['file' => pkwtCsv([pkwtData(), pkwtData()]), 'mode' => 'update'])->assertSessionHasErrors('file');
    $this->assertDatabaseCount('employees', 0);
    $employee = Employee::create([...pkwtData(), 'contract_type' => 'PKWT']);
    $employee->delete();
    $this->post('/pkwt/import', ['file' => pkwtCsv([pkwtData()]), 'mode' => 'update'])->assertSessionHasErrors('file');
    $employee->restore();
    $employee->update(['contract_type' => 'PKWTT', 'contract_end' => null]);
    $this->post('/pkwt/import', ['file' => pkwtCsv([pkwtData()]), 'mode' => 'update'])->assertSessionHasErrors('file');
    expect($employee->fresh()->contract_type)->toBe('PKWTT');
    $this->put("/pkwt/{$employee->id}", pkwtData())->assertNotFound();
});

test('wrong headers empty files and header-only files are rejected', function () {
    foreach (['', "wrong,header\nvalue,value\n", "nik,nama,jabatan,regional,kebun,unit,tanggal_mulai,tanggal_berakhir\n"] as $content) {
        $this->post('/pkwt/import', ['file' => UploadedFile::fake()->createWithContent('wrong.csv', $content), 'mode' => 'create'])->assertSessionHasErrors('file');
    }
    $this->assertDatabaseCount('employees', 0);
});

test('non UTF-8 input is rejected with an actionable encoding error', function () {
    $this->post('/pkwt/import', [
        'file' => pkwtCsv([pkwtData(['name' => "Andr\xE9"])]),
        'mode' => 'create',
    ])->assertSessionHasErrors('file');
    expect(session('errors')->first('file'))->toContain('UTF-8');
    $this->assertDatabaseCount('employees', 0);
});

test('pkwt csv export can be reimported and respects regional and archive filters', function () {
    $one = Employee::create([...pkwtData(['name' => '=Example']), 'contract_type' => 'PKWT']);
    $two = Employee::create([...pkwtData(['nik' => 'PKWT-0002', 'regional' => 'Regional 2']), 'contract_type' => 'PKWT']);
    $content = $this->get('/pkwt/export?regional=Regional%201')->assertDownload()->streamedContent();
    expect($content)->toContain('PKWT-0001')->toContain("'=Example")->not->toContain('PKWT-0002');
    $this->post('/pkwt/import', ['file' => UploadedFile::fake()->createWithContent('export.csv', $content), 'mode' => 'update'])->assertSessionHasNoErrors();
    expect($one->fresh()->name)->toBe('=Example');
    $two->delete();
    $content = $this->get('/pkwt/export?archived=1')->assertDownload()->streamedContent();
    expect($content)->toContain('PKWT-0002')->not->toContain('PKWT-0001');
    $template = $this->get('/pkwt/template')->assertDownload()->streamedContent();
    expect($template)->toContain('tanggal_berakhir')->toContain('CONTOH-001');
});
