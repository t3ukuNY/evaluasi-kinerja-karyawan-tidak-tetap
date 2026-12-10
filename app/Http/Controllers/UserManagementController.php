<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class UserManagementController extends Controller
{
    /** @return array<string, mixed> */
    private function rules(?User $user = null): array
    {
        return [
            'name' => 'required|string|max:100',
            'email' => ['required', 'email', 'max:255', 'lowercase', Rule::unique('users')->ignore($user?->id)],
            'role' => ['required', Rule::in(['admin', 'input'])],
            'password' => [$user ? 'nullable' : 'required', 'confirmed', Password::min(12)->letters()->mixedCase()->numbers()->symbols()],
        ];
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate($this->rules());
        $user = new User;
        $user->fill(collect($data)->only(['name', 'email', 'password'])->all());
        $user->role = $data['role'];
        $user->email_verified_at = Carbon::now();
        $user->save();

        return back()->with('userMessage', 'Pengguna berhasil ditambahkan. Akun sudah dapat digunakan untuk login.');
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate($this->rules($user));
        if ($request->user()->is($user) && $data['role'] !== $user->role) {
            throw ValidationException::withMessages(['role' => 'Anda tidak dapat mengubah peran akun sendiri.']);
        }
        DB::transaction(function () use ($request, $data, $user) {
            $this->protectLastAdmin($user, $data['role'] !== 'admin');
            $changedAccess = $user->role !== $data['role'] || ! empty($data['password']) || $user->email !== $data['email'];
            $user->fill(collect($data)->only(['name', 'email'])->all());
            $user->role = $data['role'];
            if (! empty($data['password'])) {
                $user->password = $data['password'];
            }
            if ($changedAccess) {
                $user->remember_token = null;
                DB::table('sessions')->where('user_id', $user->id)
                    ->when($request->user()->is($user), fn ($q) => $q->where('id', '!=', $request->session()->getId()))
                    ->delete();
            }
            $user->email_verified_at = Carbon::now();
            $user->save();
        });

        return back()->with('userMessage', 'Pengguna berhasil diperbarui.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($request->user()->is($user)) {
            throw ValidationException::withMessages(['user' => 'Anda tidak dapat menghapus akun sendiri.']);
        }
        DB::transaction(function () use ($user) {
            $this->protectLastAdmin($user, true);
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $user->delete();
        });

        return back()->with('userMessage', 'Pengguna dihapus dan akses login dicabut.');
    }

    private function protectLastAdmin(User $user, bool $removingAdmin): void
    {
        if ($removingAdmin && $user->role === 'admin' && User::where('role', 'admin')->lockForUpdate()->count() <= 1) {
            throw ValidationException::withMessages(['role' => 'Minimal satu akun admin harus tetap tersedia.']);
        }
    }
}
