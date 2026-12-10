<?php

namespace Database\Seeders;

use App\Models\Employee;
use Illuminate\Database\Seeder;

class WorkforceSeeder extends Seeder
{
    public function run(): void
    {
        if (Employee::exists()) {
            return;
        }
        $names = ['Ahmad Fauzi', 'Siti Nurhaliza', 'Budi Santoso', 'Dewi Lestari', 'Rizki Pratama', 'Agus Setiawan', 'Sri Wahyuni', 'Dedi Kurniawan', 'Rina Anggraini', 'Hendra Saputra', 'Fitri Handayani', 'Eko Susanto', 'Nur Aisyah', 'Arif Hidayat', 'Wahyu Saputra', 'Putri Amelia'];
        $estates = ['Sei Silau', 'Sei Dadap', 'Gunung Para', 'Rantau Prapat', 'Tanah Raja'];
        for ($i = 0; $i < 248; $i++) {
            $regional = intdiv($i, 31) + 1;
            $employee = Employee::create([
                'name' => $names[$i % 16].($i >= 16 ? ' '.['Putra', 'Utama', 'Wijaya', 'Kusuma', 'Prasetyo'][intdiv($i, 16) % 5] : ''),
                'nik' => 'KNT-'.str_pad((string) ($i + 1), 5, '0', STR_PAD_LEFT),
                'position' => ['Pemanen', 'Administrasi', 'Mandor', 'Pemeliharaan', 'Operator Pabrik'][$i % 5],
                'regional' => 'Regional '.$regional,
                'estate' => $estates[$i % 5],
                'unit' => 'Afdeling '.['I', 'II', 'III'][$i % 3],
                'contract_type' => 'PKWT',
                'contract_start' => now()->subMonths(18 + $i % 12)->toDateString(),
                'contract_end' => now()->addDays($i < 18 ? 5 + $i * 4 : 100 + $i)->toDateString(),
            ]);
            for ($m = 5; $m >= 0; $m--) {
                $employee->evaluations()->create([
                    'period' => 'Bulanan',
                    'evaluated_at' => now()->subMonthsNoOverflow($m)->startOfMonth()->toDateString(),
                    'score' => min(98, 74 + ($i * 7 % 22) - $m * 2),
                    'notes' => 'Evaluasi produktivitas, kedisiplinan, dan kualitas kerja. Data demonstrasi.',
                ]);
            }
        }
    }
}
