import { apiRequest } from "./client";

export async function fetchJobs() {
  const result = await apiRequest("/jobs");
  return result.data;
}

export async function fetchJob(id) {
  const result = await apiRequest(`/jobs/${id}`);
  return result.data;
}

export async function createJob(job) {
  const result = await apiRequest("/jobs", { method: "POST", body: job });
  return result.data;
}

export async function updateJob(id, job) {
  const result = await apiRequest(`/jobs/${id}`, { method: "PUT", body: job });
  return result.data;
}

export async function deleteJob(id) {
  await apiRequest(`/jobs/${id}`, { method: "DELETE" });
}