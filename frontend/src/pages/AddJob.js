import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import JobForm from "../components/JobForm";
import { createJob, fetchJobs } from "../api/jobs";

function AddJob() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [existingJobs, setExistingJobs] = useState([]);

  useEffect(() => {
    let cancelled = false;

    fetchJobs()
      .then((list) => {
        if (!cancelled) setExistingJobs(list);
      })
      .catch(() => {
        // Duplicate warning is a nice-to-have; saving still works without it.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const addJob = async (job) => {
    setError("");

    try {
      await createJob(job);
      navigate("/");
    } catch (err) {
      setError(err.message || "Could not save the application.");
    }
  };

  return (
    <div>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Add application</h1>
          <p className="page-subtitle">
            Save a role you have applied to and track its status.
          </p>
        </div>
      </div>
      <div className="card">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <JobForm onSubmit={addJob} existingJobs={existingJobs} />
      </div>
    </div>
  );
}

export default AddJob;