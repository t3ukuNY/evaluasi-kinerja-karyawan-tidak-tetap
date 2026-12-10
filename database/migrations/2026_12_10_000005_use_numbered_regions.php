<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'] as $index => $roman) {
            foreach (['employees', 'evaluation_imports'] as $table) {
                DB::table($table)->where('regional', 'Regional '.$roman)->update(['regional' => 'Regional '.($index + 1)]);
            }
        }
    }

    public function down(): void
    {
        foreach (['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'] as $index => $roman) {
            foreach (['employees', 'evaluation_imports'] as $table) {
                DB::table($table)->where('regional', 'Regional '.($index + 1))->update(['regional' => 'Regional '.$roman]);
            }
        }
    }
};
