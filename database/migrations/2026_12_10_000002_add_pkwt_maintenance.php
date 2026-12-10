<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', fn (Blueprint $table) => $table->softDeletes());
        Schema::create('employee_imports', function (Blueprint $table) {
            $table->id();
            $table->string('filename');
            $table->string('mode');
            $table->unsignedInteger('created_count');
            $table->unsignedInteger('updated_count');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_imports');
        Schema::table('employees', fn (Blueprint $table) => $table->dropSoftDeletes());
    }
};
