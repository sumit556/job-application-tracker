<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Job extends Model
{
    use HasFactory;

    protected $table = 'job_applications';

    protected $fillable = [
        'company',
        'title',
        'status',
        'applied_date',
        'follow_up_date',
        'location',
        'work_mode',
        'salary',
        'job_url',
        'source',
        'tags',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'applied_date' => 'date:Y-m-d',
            'follow_up_date' => 'date:Y-m-d',
            'tags' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(JobActivity::class)
            ->orderBy('created_at')
            ->orderBy('id');
    }
}
