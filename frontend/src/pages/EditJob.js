import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import JobForm from "../components/JobForm";
import { fetchJob, fetchJobs, updateJob as updateJobRequest } from "../api/jobs";

function EditJob() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [existingJobs, setExistingJobs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [single, list] = await Promise.all([fetchJob(id), fetchJobs()]);
        if (cancelled) return;
        setJob(single);
        setExistingJobs(list);
      } catch (err) {
        if (cancelled) return;
        setJob(null);
        if (err.status !== 404) {
          setLoadError(err.message || "Could not load this application.");
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const updateJob = async (updatedJob) => {
    setError("");

    try {
      await updateJobRequest(job.id, updatedJob);
      navigate("/");
    } catch (err) {
      setError(err.message || "Could not update the application.");
    }
  };

  if (!loaded) return <p className="page-status">Loading...</p>;

  if (!job) {
    return (
      <div className="empty-state">
        <h1 className="empty-state__title">
          {loadError
            ? "Could not load this application."
            : "Job application not found."}
        </h1>
        <p className="empty-state__text">
          {loadError || "It may have been deleted, or the link may be incorrect."}
        </p>
        <Link to="/" className="button button-primary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Edit application</h1>
          <p className="page-subtitle">
            Update the company, role, or current status.
          </p>
        </div>
      </div>
      <div className="card">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <JobForm
          onSubmit={updateJob}
          initialData={job}
          existingJobs={existingJobs}
          currentId={job.id}
        />
      </div>
    </div>
  );
}

export default EditJob;