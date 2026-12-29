<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'company' => $this->company,
            'title' => $this->title,
            'status' => $this->status,
            'appliedDate' => $this->applied_date?->format('Y-m-d') ?? '',
            'followUpDate' => $this->follow_up_date?->format('Y-m-d') ?? '',
            'location' => $this->location ?? '',
            'workMode' => $this->work_mode ?? '',
            'salary' => $this->salary ?? '',
            'jobUrl' => $this->job_url ?? '',
            'source' => $this->source ?? '',
            'tags' => $this->tags ?? [],
            'notes' => $this->notes ?? '',
            'activity' => JobActivityResource::collection($this->activities),
        ];
    }
}
