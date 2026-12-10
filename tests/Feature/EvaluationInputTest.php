<?php

use App\Models\Employee;
use App\Models\User;
use Illuminate\Http\UploadedFile;

beforeEach(function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
});

function evaluationEmployee(array $overrides = []): Employee
{
    return Employee::create(array_merge([
        'nik' => 'EV-001', 'name' => 'Sari Lestari', 'position' => 'Pemanen',
        'regional' => 'Regional 1', 'estate' => 'Sei Silau', 'unit' => 'Afdeling I',
        'contract_type' => 'PKWT', 'contract_start' => '2025-01-01', 'contract_end' => '2027-01-01',
    ], $overrides));
}

function evaluationCsv(array $rows, string $delimiter = ','): UploadedFile
{
    $file = fopen('php://temp', 'r+');
    fwrite($file, "\xEF\xBB\xBF");
    fputcsv($file, ['nik', 'nama', 'nilai', 'catatan'], $delimiter, '"', '');
    foreach ($rows as $row) {
        fputcsv($file, $row, $delimiter, '"', '');
    }
    rewind($file);
    $content = stream_get_contents($file);
    fclose($file);

    return UploadedFile::fake()->createWithContent('penilaian.csv', $content);
}

function evaluationUpload(array $rows, array $overrides = []): array
{
    return array_merge([
        'regional' => 'Regional 1', 'estate' => 'Sei Silau', 'period' => 'Bulanan',
        'evaluated_at' => now()->toDateString(), 'file' => evaluationCsv($rows),
    ], $overrides);
}

test('collective template contains only active employees of the selected regional and estate', function () {
    evaluationEmployee();
    evaluationEmployee(['nik' => 'EV-002', 'regional' => 'Regional 2']);
    evaluationEmployee(['nik' => 'EV-003', 'estate' => 'Sei Dadap']);
    evaluationEmployee(['nik' => 'EV-004'])->delete();
    $content = $this->get('/evaluations/template?regional=Regional%201&estate=Sei%20Silau')->assertDownload()->streamedContent();
    expect($content)->toContain('nik,nama,nilai,catatan')->toContain('EV-001')
        ->not->toContain('EV-002')->not->toContain('EV-003')->not->toContain('EV-004');
    $this->get('/evaluations/template?regional=Regional%205&estate=TidakAda')->assertSessionHasErrors('estate');
});

test('collective upload accepts semicolon CSV and zero scores and records history', function () {
    evaluationEmployee();
    evaluationEmployee(['nik' => 'EV-002', 'name' => 'Budi, Santoso']);
    $rows = [['EV-001', 'Sari Lestari', '0', ''], ['EV-002', 'Budi, Santoso', '92', 'Produktivitas baik']];
    $this->post('/evaluations/import', evaluationUpload($rows, ['file' => evaluationCsv($rows, ';')]))
        ->assertSessionHasNoErrors()->assertSessionHas('evaluationMessage');
    $this->assertDatabaseHas('evaluations', ['score' => 0, 'period' => 'Bulanan']);
    $this->assertDatabaseHas('evaluations', ['score' => 92]);
    $this->assertDatabaseHas('evaluation_imports', ['estate' => 'Sei Silau', 'created_count' => 2, 'updated_count' => 0]);
});

test('one invalid score aborts all collective rows including requested updates', function () {
    $one = evaluationEmployee();
    evaluationEmployee(['nik' => 'EV-002', 'name' => 'Budi Santoso']);
    $one->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->startOfMonth()->toDateString(), 'score' => 70]);
    $this->post('/evaluations/import', evaluationUpload([
        ['EV-001', 'Sari Lestari', '95', ''], ['EV-002', 'Budi Santoso', '101', ''],
    ], ['replace_existing' => true]))->assertSessionHasErrors('file');
    expect(session('errors')->first('file'))->toContain('Baris 3');
    expect($one->evaluations()->first()->score)->toBe(70);
    $this->assertDatabaseCount('evaluations', 1);
    $this->assertDatabaseCount('evaluation_imports', 0);
});

test('out of scope archived unknown mismatched and repeated employees are rejected', function () {
    evaluationEmployee();
    evaluationEmployee(['nik' => 'EV-002', 'regional' => 'Regional 2']);
    evaluationEmployee(['nik' => 'EV-003'])->delete();
    $cases = [
        [['EV-002', 'Sari Lestari', '85', '']],
        [['EV-003', 'Sari Lestari', '85', '']],
        [['UNKNOWN', 'Sari Lestari', '85', '']],
        [['EV-001', 'Nama Salah', '85', '']],
        [['EV-001', 'Sari Lestari', '85', ''], ['EV-001', 'Sari Lestari', '86', '']],
        [['EV-001', 'Sari Lestari', '', '']],
        [['EV-001', 'Sari Lestari', '85.5', '']],
    ];
    foreach ($cases as $rows) {
        $this->post('/evaluations/import', evaluationUpload($rows))->assertSessionHasErrors('file');
    }
    $this->assertDatabaseCount('evaluations', 0);
});

test('monthly duplicate detection spans the month and update mode replaces without adding a duplicate', function () {
    $one = evaluationEmployee();
    $one->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->startOfMonth()->toDateString(), 'score' => 70]);
    $rows = [['EV-001', 'Sari Lestari', '90', 'Perbaikan nilai']];
    $this->post('/evaluations/import', evaluationUpload($rows))->assertSessionHasErrors('file');
    $this->post('/evaluations/import', evaluationUpload($rows, ['replace_existing' => true]))->assertSessionHasNoErrors();
    expect($one->evaluations()->count())->toBe(1);
    expect($one->evaluations()->first()->score)->toBe(90);
    $this->assertDatabaseHas('evaluation_imports', ['created_count' => 0, 'updated_count' => 1]);
});

test('individual evaluations support daily monthly and yearly periods with explicit replacement', function () {
    $one = evaluationEmployee();
    foreach (['Harian', 'Bulanan', 'Tahunan'] as $period) {
        $data = ['period' => $period, 'evaluated_at' => now()->toDateString(), 'score' => 0, 'notes' => 'Nilai awal'];
        $this->post("/employees/{$one->id}/evaluations", $data)->assertSessionHasNoErrors();
        $this->post("/employees/{$one->id}/evaluations", $data)->assertSessionHasErrors('score');
        $this->post("/employees/{$one->id}/evaluations", [...$data, 'score' => 90, 'replace_existing' => true])->assertSessionHasNoErrors();
    }
    expect($one->evaluations()->count())->toBe(3);
    expect($one->evaluations()->where('score', 90)->count())->toBe(3);
    $this->post("/employees/{$one->id}/evaluations", ['period' => 'Harian', 'evaluated_at' => now()->addDay()->toDateString(), 'score' => 80])->assertSessionHasErrors('evaluated_at');
    $one->delete();
    $this->post("/employees/{$one->id}/evaluations", ['period' => 'Harian', 'evaluated_at' => now()->toDateString(), 'score' => 80])->assertNotFound();
});

test('collective upload validates headers empty data and required scope', function () {
    evaluationEmployee();
    foreach (['', "nik,nama,nilai,catatan\n", "nik,nilai\nEV-001,85\n"] as $content) {
        $this->post('/evaluations/import', evaluationUpload([], [
            'file' => UploadedFile::fake()->createWithContent('bad.csv', $content),
        ]))->assertSessionHasErrors('file');
    }
    $this->post('/evaluations/import', evaluationUpload([['EV-001', 'Sari Lestari', '85', '']], ['estate' => '']))->assertSessionHasErrors('estate');
    $this->assertDatabaseCount('evaluations', 0);
});

test('replacement targets the latest legacy evaluation and preserves older history', function () {
    $one = evaluationEmployee();
    $older = $one->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->startOfMonth()->toDateString(), 'score' => 70]);
    $latest = $one->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->toDateString(), 'score' => 80]);
    $this->post("/employees/{$one->id}/evaluations", [
        'period' => 'Bulanan', 'evaluated_at' => now()->toDateString(), 'score' => 90, 'replace_existing' => true,
    ])->assertSessionHasNoErrors();
    expect($older->fresh()->score)->toBe(70);
    expect($latest->fresh()->score)->toBe(90);
    expect($one->evaluations()->count())->toBe(2);
});
