<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class CreateWorkspaceUser extends Command
{
    protected $signature = 'workspace:create-user {email} {--name=Petugas Input} {--role=input}';

    protected $description = 'Membuat akun workspace dengan kata sandi acak dan peran admin atau input';

    public function handle(): int
    {
        $email = Str::lower($this->argument('email'));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || User::where('email', $email)->exists() || ! in_array($this->option('role'), ['admin', 'input'])) {
            $this->error('Email tidak valid atau sudah terdaftar. Tidak ada akun yang diubah.');

            return self::FAILURE;
        }
        $password = Str::password(18);
        $user = new User(['name' => $this->option('name'), 'email' => $email, 'password' => $password]);
        $user->role = $this->option('role');
        $user->email_verified_at = Carbon::now();
        $user->save();
        $this->info('Pengguna berhasil dibuat: '.$user->role);
        $this->line('Email: '.$email);
        $this->line('Password: '.$password);

        return self::SUCCESS;
    }
}
