<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EvaluationImport extends Model
{
    protected $fillable = ['filename', 'regional', 'estate', 'period', 'evaluated_at', 'created_count', 'updated_count'];
}
