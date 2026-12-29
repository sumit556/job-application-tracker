<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreJobRequest;
use App\Http\Requests\UpdateJobRequest;
use App\Http\Resources\JobResource;
use App\Models\Job;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class JobController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $jobs = $request->user()
            ->jobs()
            ->with('activities')
            ->orderByDesc('applied_date')
            ->orderByDesc('id')
            ->get();

        return JobResource::collection($jobs);
    }

    public function store(StoreJobRequest $request): JsonResponse
    {
        $job = DB::transaction(function () use ($request) {
            $job = $request->user()->jobs()->create($request->jobAttributes());

            $job->activities()->create([
                'message' => "Application added with status {$job->status}.",
            ]);

            return $job;
        });

        return (new JobResource($job->load('activities')))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, int $id): JobResource
    {
        return new JobResource($this->findOwnedJob($request, $id));
    }

    public function update(UpdateJobRequest $request, int $id): JobResource
    {
        $job = $this->findOwnedJob($request, $id);
        $attributes = $request->jobAttributes();

        DB::transaction(function () use ($job, $attributes) {
            $messages = [];

            if ($job->status !== $attributes['status']) {
                $messages[] = "Status changed from {$job->status} to {$attributes['status']}.";
            }

            if (($job->notes ?? '') !== ($attributes['notes'] ?? '')) {
                $messages[] = $this->notesMessage($attributes['notes'] ?? '');
            }

            $job->update($attributes);

            foreach ($messages as $message) {
                $job->activities()->create(['message' => $message]);
            }
        });

        return new JobResource($job->refresh()->load('activities'));
    }

    public function destroy(Request $request, int $id): Response
    {
        $this->findOwnedJob($request, $id)->delete();

        return response()->noContent();
    }

    private function findOwnedJob(Request $request, int $id): Job
    {
        return $request->user()
            ->jobs()
            ->with('activities')
            ->findOrFail($id);
    }

    private function notesMessage(string $notes): string
    {
        $value = trim(preg_replace('/\s+/', ' ', $notes) ?? '');

        if ($value === '') {
            return 'Notes cleared.';
        }

        $snippet = strlen($value) > 80 ? rtrim(substr($value, 0, 80)).'...' : $value;

        return "Notes updated: \"{$snippet}\"";
    }
}
