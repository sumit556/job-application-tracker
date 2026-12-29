<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'company' => 'Acme',
            'title' => 'Frontend Developer',
            'status' => 'Applied',
            'appliedDate' => '2026-12-29',
            'followUpDate' => '2027-01-05',
            'location' => 'Kathmandu',
            'workMode' => 'Remote',
            'salary' => '$5,000',
            'jobUrl' => 'https://example.com/jobs/1',
            'source' => 'LinkedIn',
            'tags' => ['React', 'Remote', 'React', '  '],
            'notes' => 'Referred by Sam.',
        ], $overrides);
    }

    public function test_a_user_can_create_a_job_application(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/jobs', $this->payload());

        $response->assertCreated()
            ->assertJsonPath('data.company', 'Acme')
            ->assertJsonPath('data.title', 'Frontend Developer')
            ->assertJsonPath('data.status', 'Applied')
            ->assertJsonPath('data.appliedDate', '2026-12-29')
            ->assertJsonPath('data.followUpDate', '2027-01-05')
            ->assertJsonPath('data.workMode', 'Remote')
            ->assertJsonPath('data.jobUrl', 'https://example.com/jobs/1')
            ->assertJsonPath('data.tags', ['React', 'Remote'])
            ->assertJsonPath('data.activity.0.message', 'Application added with status Applied.');

        $this->assertDatabaseHas('job_applications', [
            'user_id' => $user->id,
            'company' => 'Acme',
        ]);
    }

    public function test_creating_a_job_requires_company_title_and_applied_date(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/jobs', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['company', 'title', 'appliedDate']);
    }

    public function test_creating_a_job_rejects_invalid_status_work_mode_and_url(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/jobs', $this->payload([
            'status' => 'Ghosted',
            'workMode' => 'Mars',
            'jobUrl' => 'javascript:alert(1)',
        ]))->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'workMode', 'jobUrl']);
    }

    public function test_a_user_only_sees_their_own_jobs(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/jobs', $this->payload(['company' => 'Mine']))->assertCreated();

        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/jobs', $this->payload(['company' => 'Theirs']))->assertCreated();

        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/jobs')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_a_user_cannot_view_update_or_delete_another_users_job(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $job = $owner->jobs()->create($this->payloadMapped());

        Sanctum::actingAs($other);

        $this->getJson("/api/jobs/{$job->id}")->assertNotFound();
        $this->putJson("/api/jobs/{$job->id}", $this->payload())->assertNotFound();
        $this->deleteJson("/api/jobs/{$job->id}")->assertNotFound();

        $this->assertDatabaseHas('job_applications', ['id' => $job->id]);
    }

    public function test_updating_a_job_logs_status_and_notes_changes(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $jobId = $this->postJson('/api/jobs', $this->payload())->json('data.id');

        $response = $this->putJson("/api/jobs/{$jobId}", $this->payload([
            'status' => 'Interview',
            'notes' => 'Interview scheduled for Friday.',
        ]));

        $response->assertOk()
            ->assertJsonPath('data.status', 'Interview')
            ->assertJsonPath('data.notes', 'Interview scheduled for Friday.');

        $messages = collect($response->json('data.activity'))->pluck('message')->all();

        $this->assertContains('Status changed from Applied to Interview.', $messages);
        $this->assertContains('Notes updated: "Interview scheduled for Friday."', $messages);
        $this->assertCount(3, $messages);
    }

    public function test_clearing_notes_is_logged(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $jobId = $this->postJson('/api/jobs', $this->payload())->json('data.id');

        $response = $this->putJson("/api/jobs/{$jobId}", $this->payload(['notes' => '']));

        $messages = collect($response->json('data.activity'))->pluck('message')->all();
        $this->assertContains('Notes cleared.', $messages);
    }

    public function test_a_user_can_delete_their_own_job(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $jobId = $this->postJson('/api/jobs', $this->payload())->json('data.id');

        $this->deleteJson("/api/jobs/{$jobId}")->assertNoContent();

        $this->assertDatabaseMissing('job_applications', ['id' => $jobId]);
        $this->assertDatabaseCount('job_activities', 0);
    }

    private function payloadMapped(): array
    {
        return [
            'company' => 'Acme',
            'title' => 'Frontend Developer',
            'status' => 'Applied',
            'applied_date' => '2026-12-29',
            'follow_up_date' => '2027-01-05',
            'location' => 'Kathmandu',
            'work_mode' => 'Remote',
            'salary' => '$5,000',
            'job_url' => 'https://example.com/jobs/1',
            'source' => 'LinkedIn',
            'tags' => ['React', 'Remote'],
            'notes' => 'Referred by Sam.',
        ];
    }
}
