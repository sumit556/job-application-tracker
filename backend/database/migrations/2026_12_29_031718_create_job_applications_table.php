<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('company');
            $table->string('title');
            $table->string('status', 20)->default('Applied');
            $table->date('applied_date');
            $table->date('follow_up_date')->nullable();
            $table->string('location')->nullable();
            $table->string('work_mode', 20)->nullable();
            $table->string('salary')->nullable();
            $table->text('job_url')->nullable();
            $table->string('source')->nullable();
            $table->jsonb('tags')->default('[]');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'company']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_applications');
    }
};
