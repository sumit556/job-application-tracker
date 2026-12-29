<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

abstract class JobRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (! is_array($this->input('tags'))) {
            return;
        }

        $tags = [];
        $seen = [];

        foreach ($this->input('tags') as $tag) {
            if (! is_string($tag)) {
                continue;
            }

            $tag = trim($tag);
            $key = mb_strtolower($tag);

            if ($tag !== '' && ! isset($seen[$key])) {
                $seen[$key] = true;
                $tags[] = $tag;
            }
        }

        $this->merge(['tags' => $tags]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function jobRules(): array
    {
        return [
            'company' => ['required', 'string', 'max:255'],
            'title' => ['required', 'string', 'max:255'],
            'status' => ['sometimes', 'string', Rule::in(['Applied', 'Interview', 'Offer', 'Rejected'])],
            'appliedDate' => ['required', 'date_format:Y-m-d'],
            'followUpDate' => ['nullable', 'date_format:Y-m-d'],
            'location' => ['nullable', 'string', 'max:255'],
            'workMode' => ['nullable', 'string', Rule::in(['On-site', 'Hybrid', 'Remote'])],
            'salary' => ['nullable', 'string', 'max:255'],
            'jobUrl' => ['nullable', 'string', 'url:http,https', 'max:2048'],
            'source' => ['nullable', 'string', 'max:255'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ];
    }

    public function jobAttributes(): array
    {
        $data = $this->validated();

        return [
            'company' => trim($data['company']),
            'title' => trim($data['title']),
            'status' => $data['status'] ?? 'Applied',
            'applied_date' => $data['appliedDate'],
            'follow_up_date' => $data['followUpDate'] ?? null,
            'location' => $data['location'] ?? '',
            'work_mode' => $data['workMode'] ?? '',
            'salary' => $data['salary'] ?? '',
            'job_url' => $data['jobUrl'] ?? '',
            'source' => trim($data['source'] ?? ''),
            'tags' => array_values($data['tags'] ?? []),
            'notes' => $data['notes'] ?? '',
        ];
    }
}
