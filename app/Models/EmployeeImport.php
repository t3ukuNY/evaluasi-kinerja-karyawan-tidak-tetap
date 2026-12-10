<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EmployeeImport extends Model
{
    protected $fillable = ['filename', 'mode', 'created_count', 'updated_count'];
}
