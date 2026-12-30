<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'name' => 'Job Application Tracker API',
        'status' => 'ok',
        'health' => '/up',
    ]);
});
