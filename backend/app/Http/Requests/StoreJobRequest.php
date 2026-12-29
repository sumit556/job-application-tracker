<?php

namespace App\Http\Requests;

class StoreJobRequest extends JobRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->jobRules();
    }
}
