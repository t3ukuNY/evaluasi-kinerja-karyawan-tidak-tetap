<?php

use App\Models\Employee;
use App\Models\EvaluationImport;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
});

function employeePayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Karyawan Uji',
        'nik' => 'TEST-001',
        'position' => 'Pemanen',
        'regional' => 'Regional 1',
        'estate' => 'Sei Silau',
        'unit' => 'Afdeling I',
        'contract_type' => 'PKWT',
        'contract_start' => now()->subYear()->toDateString(),
        'contract_end' => now()->addYear()->toDateString(),
    ], $overrides);
}

test('workspace renders employee data and evaluation history', function () {
    $employee = Employee::create(employeePayload());
    $employee->evaluations()->create(['period' => 'Bulanan', 'evaluated_at' => now()->toDateString(), 'score' => 87]);
    $this->get('/')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->component('workforce')
        ->has('employees', 1)
        ->where('employees.0.evaluations.0.score', 87));
});

test('employees are persisted and duplicate identifiers are rejected', function () {
    $this->post('/employees', employeePayload())->assertRedirect();
    $this->assertDatabaseHas('employees', ['nik' => 'TEST-001', 'regional' => 'Regional 1']);
    $this->post('/employees', employeePayload())->assertSessionHasErrors('nik');
});

test('fixed term contracts require a valid end date and indefinite contracts do not', function () {
    $this->post('/employees', employeePayload(['contract_end' => null]))->assertSessionHasErrors('contract_end');
    $this->post('/employees', employeePayload(['contract_end' => now()->subYears(2)->toDateString()]))->assertSessionHasErrors('contract_end');
    $this->post('/employees', employeePayload(['contract_type' => 'PKWTT', 'contract_end' => null]))->assertRedirect()->assertSessionHasNoErrors();
    $this->assertDatabaseHas('employees', ['contract_type' => 'PKWTT', 'contract_end' => null]);
});

test('evaluations validate scores and persist all supported periods', function () {
    $employee = Employee::create(employeePayload());
    foreach (['Harian', 'Bulanan', 'Tahunan'] as $period) {
        $this->post("/employees/{$employee->id}/evaluations", [
            'period' => $period, 'score' => 90, 'evaluated_at' => now()->toDateString(), 'notes' => 'Kinerja baik',
        ])->assertRedirect()->assertSessionHasNoErrors();
    }
    expect($employee->evaluations()->count())->toBe(3);
    $this->post("/employees/{$employee->id}/evaluations", [
        'period' => 'Bulanan', 'score' => 101, 'evaluated_at' => now()->toDateString(),
    ])->assertSessionHasErrors('score');
});

test('report export respects regional filter', function () {
    Employee::create(employeePayload());
    Employee::create(employeePayload(['nik' => 'TEST-002', 'name' => 'Regional Dua', 'regional' => 'Regional 2']));
    $response = $this->get('/reports/export?regional=Regional%201')->assertOk()->assertDownload();
    expect($response->streamedContent())->toContain('TEST-001')->not->toContain('TEST-002');
});

test('all eight numbered regions are available and accepted while old and out of range names are rejected', function () {
    $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page
        ->where('regionalOptions', array_map(fn ($number) => "Regional {$number}", range(1, 8))));
    foreach (range(1, 8) as $number) {
        $this->post('/employees', employeePayload(['nik' => "REG-{$number}", 'regional' => "Regional {$number}"]))
            ->assertSessionHasNoErrors();
    }
    foreach (['Regional I', 'Regional 0', 'Regional 9'] as $invalid) {
        $this->post('/employees', employeePayload(['nik' => 'INVALID', 'regional' => $invalid]))
            ->assertSessionHasErrors('regional');
    }
    $this->post('/pkwt', employeePayload(['nik' => 'PKWT-EIGHT', 'regional' => 'Regional 8']))
        ->assertSessionHasNoErrors();
    $this->get('/evaluations/template?regional=Regional%208&estate=Sei%20Silau')->assertDownload();
});

test('region migration preserves employees archived records and evaluation import history', function () {
    $employee = Employee::create(employeePayload(['regional' => 'Regional VIII']));
    $employee->delete();
    $log = EvaluationImport::create([
        'filename' => 'nilai.csv', 'regional' => 'Regional VIII', 'estate' => 'Sei Silau',
        'period' => 'Bulanan', 'evaluated_at' => now()->toDateString(), 'created_count' => 1, 'updated_count' => 0,
    ]);
    $migration = require database_path('migrations/2026_12_10_000005_use_numbered_regions.php');
    $migration->up();
    expect(Employee::withTrashed()->findOrFail($employee->id)->regional)->toBe('Regional 8');
    $this->assertSoftDeleted($employee);
    expect($log->fresh()->regional)->toBe('Regional 8');
    expect($log->fresh()->created_count)->toBe(1);
});
