<?php

namespace App\Http\Requests;

class UpdateJobRequest extends JobRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->jobRules();
    }
}
