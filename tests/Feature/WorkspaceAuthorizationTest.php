<?php

use App\Models\Employee;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia;

function accessEmployee(): Employee
{
    return Employee::create([
        'nik' => 'ACCESS-001', 'name' => 'Karyawan Akses', 'position' => 'Pemanen',
        'regional' => 'Regional 1', 'estate' => 'Sei Silau', 'unit' => 'Afdeling I',
        'contract_type' => 'PKWT', 'contract_start' => '2025-01-01', 'contract_end' => '2027-12-31',
    ]);
}

test('every workforce data endpoint requires authentication and public registration is disabled', function () {
    $employee = accessEmployee();
    foreach (['/', '/dashboard', '/reports/export', '/pkwt/export', '/pkwt/template', '/evaluations/template'] as $url) {
        $this->get($url)->assertRedirect('/login');
    }
    foreach (['/employees', '/pkwt', '/pkwt/import', '/evaluations/import', "/employees/{$employee->id}/evaluations", '/users'] as $url) {
        $this->post($url)->assertRedirect('/login');
    }
    $this->get('/register')->assertNotFound();
    $this->post('/register', ['role' => 'admin'])->assertNotFound();
});

test('input users receive no user directory or archived records and cannot mutate restricted endpoints', function () {
    $input = User::factory()->create(['role' => 'input']);
    $admin = User::factory()->create(['role' => 'admin']);
    $employee = accessEmployee();
    $this->actingAs($input)->get('/')->assertInertia(fn (AssertableInertia $page) => $page
        ->where('auth.user.role', 'input')->has('managedUsers', 0)->has('archivedPkwt', 0)
        ->missing('auth.user.password'));
    $this->get('/reports/export')->assertForbidden();
    $this->get('/pkwt/export')->assertForbidden();
    $this->put("/pkwt/{$employee->id}", [])->assertForbidden();
    $this->delete("/pkwt/{$employee->id}")->assertForbidden();
    $this->post("/pkwt/{$employee->id}/restore")->assertForbidden();
    $this->post('/users', [])->assertForbidden();
    $this->put("/users/{$admin->id}", ['role' => 'input'])->assertForbidden();
    $this->delete("/users/{$admin->id}")->assertForbidden();
    expect($admin->fresh()->role)->toBe('admin');
    expect($employee->fresh())->not->toBeNull();
});

test('input users can add employees and new evaluations but cannot replace existing data via uploads', function () {
    $input = User::factory()->create(['role' => 'input']);
    $employee = accessEmployee();
    $this->actingAs($input)->post('/pkwt', [
        'nik' => 'ACCESS-002', 'name' => 'Karyawan Baru', 'position' => 'Pemanen', 'regional' => 'Regional 1',
        'estate' => 'Sei Silau', 'unit' => 'Afdeling I', 'contract_start' => '2025-01-01', 'contract_end' => '2027-12-31',
    ])->assertSessionHasNoErrors();
    $values = ['period' => 'Harian', 'evaluated_at' => now()->toDateString(), 'score' => 80];
    $this->post("/employees/{$employee->id}/evaluations", $values)->assertSessionHasNoErrors();
    $this->post("/employees/{$employee->id}/evaluations", [...$values, 'score' => 90, 'replace_existing' => true])->assertForbidden();
    $this->post('/evaluations/import', ['replace_existing' => true])->assertForbidden();
    $this->post('/pkwt/import', ['mode' => 'update'])->assertForbidden();
    expect($employee->evaluations()->first()->score)->toBe(80);
    $this->get('/pkwt/template')->assertDownload();
    $this->get('/evaluations/template?regional=Regional%201&estate=Sei%20Silau')->assertDownload();
    $this->post('/evaluations/import', [
        'regional' => 'Regional 1', 'estate' => 'Sei Silau', 'period' => 'Bulanan', 'evaluated_at' => now()->toDateString(),
        'file' => UploadedFile::fake()->createWithContent('nilai.csv', "nik,nama,nilai,catatan\nACCESS-001,Karyawan Akses,85,Baik\n"),
    ])->assertSessionHasNoErrors();
    $this->post('/pkwt/import', [
        'mode' => 'create', 'file' => UploadedFile::fake()->createWithContent('baru.csv', "nik,nama,jabatan,regional,kebun,unit,tanggal_mulai,tanggal_berakhir\nACCESS-003,Karyawan Tiga,Pemanen,Regional 1,Sei Silau,Afdeling I,2025-01-01,2027-12-31\n"),
    ])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('employees', ['nik' => 'ACCESS-003']);
});

test('admin can create edit reset password and delete a user while keeping employee data', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    accessEmployee();
    $payload = [
        'name' => 'Petugas Baru', 'email' => 'petugas@example.com', 'role' => 'input',
        'password' => 'Strong-Password123!', 'password_confirmation' => 'Strong-Password123!',
    ];
    $this->actingAs($admin)->post('/users', $payload)->assertSessionHasNoErrors();
    $input = User::where('email', 'petugas@example.com')->firstOrFail();
    expect(Hash::check($payload['password'], $input->password))->toBeTrue();
    expect($input->email_verified_at)->not->toBeNull();
    DB::table('sessions')->insert(['id' => 'old-input-session', 'user_id' => $input->id, 'payload' => '', 'last_activity' => time()]);
    $this->put("/users/{$input->id}", [...$payload, 'password' => 'New-Password456!', 'password_confirmation' => 'New-Password456!'])
        ->assertSessionHasNoErrors();
    expect(Hash::check('New-Password456!', $input->fresh()->password))->toBeTrue();
    $this->assertDatabaseMissing('sessions', ['id' => 'old-input-session']);
    $this->delete("/users/{$input->id}")->assertSessionHasNoErrors();
    $this->assertDatabaseMissing('users', ['id' => $input->id]);
    $this->assertDatabaseCount('employees', 1);
});

test('admin cannot delete or demote their own account and user validation rejects weak credentials', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $this->actingAs($admin)->delete("/users/{$admin->id}")->assertSessionHasErrors('user');
    $this->put("/users/{$admin->id}", ['name' => $admin->name, 'email' => $admin->email, 'role' => 'input'])
        ->assertSessionHasErrors('role');
    $this->delete('/settings/profile', ['password' => 'password'])->assertForbidden();
    $this->post('/users', ['name' => 'Weak', 'email' => 'weak@example.com', 'role' => 'root', 'password' => 'short', 'password_confirmation' => 'short'])
        ->assertSessionHasErrors(['role', 'password']);
    expect($admin->fresh()->role)->toBe('admin');
});

test('input users cannot escalate roles through their own profile', function () {
    $input = User::factory()->create(['role' => 'input']);
    $this->actingAs($input)->patch('/settings/profile', [
        'name' => $input->name, 'email' => $input->email, 'role' => 'admin',
    ])->assertSessionHasNoErrors();
    expect($input->fresh()->role)->toBe('input');
});

test('admin and input accounts can login and logout and deleted accounts cannot login', function () {
    foreach (['admin', 'input'] as $role) {
        $user = User::factory()->create(['role' => $role, 'password' => 'Login-Password123!']);
        $this->post('/login', ['email' => $user->email, 'password' => 'Login-Password123!'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->post('/logout')->assertRedirect('/');
        $this->assertGuest();
        $user->delete();
        $this->post('/login', ['email' => $user->email, 'password' => 'Login-Password123!'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }
});
