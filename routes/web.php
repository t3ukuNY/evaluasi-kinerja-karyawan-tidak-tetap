<?php

use App\Http\Controllers\EvaluationController;
use App\Http\Controllers\PkwtController;
use App\Http\Controllers\UserManagementController;
use App\Http\Controllers\WorkforceController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/', [WorkforceController::class, 'index'])->name('home');
    Route::post('/employees', [WorkforceController::class, 'store'])->name('employees.store');
    Route::post('/employees/{employee}/evaluations', [EvaluationController::class, 'store'])->name('employees.evaluate');
    Route::get('/evaluations/template', [EvaluationController::class, 'template'])->name('evaluations.template');
    Route::post('/evaluations/import', [EvaluationController::class, 'import'])->name('evaluations.import');
    Route::get('/reports/export', [WorkforceController::class, 'export'])->middleware('can:admin')->name('reports.export');
    Route::get('/pkwt/template', [PkwtController::class, 'template'])->name('pkwt.template');
    Route::get('/pkwt/export', [PkwtController::class, 'export'])->middleware('can:admin')->name('pkwt.export');
    Route::post('/pkwt/import', [PkwtController::class, 'import'])->name('pkwt.import');
    Route::post('/pkwt', [PkwtController::class, 'store'])->name('pkwt.store');
    Route::put('/pkwt/{employee}', [PkwtController::class, 'update'])->middleware('can:admin')->name('pkwt.update');
    Route::delete('/pkwt/{employee}', [PkwtController::class, 'archive'])->middleware('can:admin')->name('pkwt.archive');
    Route::post('/pkwt/{id}/restore', [PkwtController::class, 'restore'])->middleware('can:admin')->name('pkwt.restore');

    Route::get('dashboard', [WorkforceController::class, 'index'])->name('dashboard');
    Route::middleware('can:admin')->group(function () {
        Route::post('/users', [UserManagementController::class, 'store'])->name('users.store');
        Route::put('/users/{user}', [UserManagementController::class, 'update'])->name('users.update');
        Route::delete('/users/{user}', [UserManagementController::class, 'destroy'])->name('users.destroy');
    });
});

require __DIR__.'/settings.php';
