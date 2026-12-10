<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('evaluation_imports', function (Blueprint $table) {
            $table->id();
            $table->string('filename');
            $table->string('regional');
            $table->string('estate');
            $table->string('period');
            $table->date('evaluated_at');
            $table->unsignedInteger('created_count');
            $table->unsignedInteger('updated_count');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluation_imports');
    }
};
