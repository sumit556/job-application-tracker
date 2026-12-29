<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobActivity extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['message'];

    public function job(): BelongsTo
    {
        return $this->belongsTo(Job::class);
    }
}
