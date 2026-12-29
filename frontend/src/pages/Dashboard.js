import { useCallback, useEffect, useMemo, useState } from "react";
import { createJob, deleteJob, fetchJobs } from "../api/jobs";
import JobList from "../components/JobList";
import JobToolbar from "../components/JobToolbar";
import StatsOverview from "../components/StatsOverview";
import FollowUpReminders from "../components/FollowUpReminders";
import ConfirmDialog from "../components/ConfirmDialog";
import DataControls from "../components/DataControls";
import Toast from "../components/Toast";

const toJobPayload = (job) => ({
  company: job.company,
  title: job.title,
  status: job.status,
  appliedDate: job.appliedDate,
  followUpDate: job.followUpDate || "",
  location: job.location || "",
  workMode: job.workMode || "",
  salary: job.salary || "",
  jobUrl: job.jobUrl || "",
  source: job.source || "",
  tags: job.tags || [],
  notes: job.notes || "",
});

function Dashboard() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [tagFilter, setTagFilter] = useState("All");
  const [sort, setSort] = useState("newest");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [lastDeleted, setLastDeleted] = useState(null);
  const [toast, setToast] = useState(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      setJobs(await fetchJobs());
    } catch (err) {
      setLoadError(err.message || "Could not load your applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!toast) return undefined;

    const timer = setTimeout(() => {
      setToast(null);
      setLastDeleted(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [toast]);

  const sources = useMemo(
    () =>
      [...new Set(jobs.map((job) => job.source).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      ),
    [jobs]
  );

  const tags = useMemo(
    () =>
      [...new Set(jobs.flatMap((job) => job.tags || []))].sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      ),
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    const result = jobs.filter((job) => {
      const matchesStatus =
        statusFilter === "All" || job.status === statusFilter;
      const matchesSource =
        sourceFilter === "All" || job.source === sourceFilter;
      const matchesTag =
        tagFilter === "All" || (job.tags || []).includes(tagFilter);
      const matchesSearch =
        query === "" ||
        `${job.company} ${job.title}`.toLowerCase().includes(query);

      return matchesStatus && matchesSource && matchesTag && matchesSearch;
    });

    return [...result].sort((a, b) => {
      if (sort === "company") {
        return (
          a.company.localeCompare(b.company, undefined, {
            sensitivity: "base",
          }) ||
          a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
        );
      }

      if (sort === "oldest") {
        return (
          (a.appliedDate || "").localeCompare(b.appliedDate || "") ||
          a.id - b.id
        );
      }

      return (
        (b.appliedDate || "").localeCompare(a.appliedDate || "") || b.id - a.id
      );
    });
  }, [jobs, search, statusFilter, sourceFilter, tagFilter, sort]);

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    sourceFilter !== "All" ||
    tagFilter !== "All" ||
    sort !== "newest";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setSourceFilter("All");
    setTagFilter("All");
    setSort("newest");
  };

  const requestDelete = (job) => {
    setPendingDelete(job);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    const target = pendingDelete;
    const index = jobs.findIndex((job) => job.id === target.id);
    setPendingDelete(null);

    try {
      await deleteJob(target.id);
      setJobs((current) => current.filter((job) => job.id !== target.id));
      setLastDeleted(index >= 0 ? { job: target, index } : null);
      setToast({ message: "Application deleted.", undo: true });
    } catch (err) {
      setToast({ message: err.message || "Could not delete the application." });
    }
  };

  const undoDelete = async () => {
    if (!lastDeleted) return;

    try {
      const restored = await createJob(toJobPayload(lastDeleted.job));
      setJobs((current) => {
        const next = [...current];
        next.splice(Math.min(lastDeleted.index, next.length), 0, restored);
        return next;
      });
      setLastDeleted(null);
      setToast(null);
    } catch (err) {
      setLastDeleted(null);
      setToast({ message: err.message || "Could not restore the application." });
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;

    const imported = pendingImport;
    setPendingImport(null);

    try {
      await Promise.all(jobs.map((job) => deleteJob(job.id)));

      const created = [];
      for (const job of imported) {
        created.push(await createJob(toJobPayload(job)));
      }

      setJobs(created);
      setLastDeleted(null);
      setToast({
        message: `Imported ${created.length} application${
          created.length === 1 ? "" : "s"
        }.`,
      });
    } catch (err) {
      try {
        setJobs(await fetchJobs());
      } catch {
        // Keep the current list if the refresh also fails.
      }
      setToast({
        message: err.message || "Could not import applications. Please try again.",
      });
    }
  };

  const dismissToast = () => {
    setToast(null);
    setLastDeleted(null);
  };

  if (loading) {
    return <p className="page-status">Loading applications...</p>;
  }

  if (loadError) {
    return (
      <div className="empty-state">
        <h1 className="empty-state__title">Could not load applications.</h1>
        <p className="empty-state__text">{loadError}</p>
        <button type="button" className="button button-primary" onClick={loadJobs}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <h1 className="page-title">My applications</h1>
          <p className="page-subtitle">
            {jobs.length === 0
              ? "Keep track of every role you apply to."
              : `${jobs.length} application${jobs.length === 1 ? "" : "s"} tracked.`}
          </p>
        </div>
        <DataControls
          jobs={jobs}
          onImport={setPendingImport}
          onError={(message) => setToast({ message })}
        />
      </div>

      <StatsOverview jobs={jobs} />
      <FollowUpReminders jobs={jobs} />

      {jobs.length > 0 && (
        <JobToolbar
          search={search}
          onSearchChange={setSearch}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          source={sourceFilter}
          onSourceChange={setSourceFilter}
          sources={sources}
          tag={tagFilter}
          onTagChange={setTagFilter}
          tags={tags}
          sort={sort}
          onSortChange={setSort}
          resultCount={filteredJobs.length}
          totalCount={jobs.length}
          hasFilters={hasFilters}
          onClear={clearFilters}
        />
      )}

      {jobs.length === 0 ? (
        <JobList jobs={[]} onRequestDelete={requestDelete} />
      ) : filteredJobs.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state__title">
            No applications match your filters.
          </h2>
          <p className="empty-state__text">
            Try a different search term or status.
          </p>
          <button
            type="button"
            className="button button-secondary"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <JobList jobs={filteredJobs} onRequestDelete={requestDelete} />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete application?"
          description={
            <>
              This will remove <strong>{pendingDelete.company}</strong> (
              {pendingDelete.title}) from your tracker.
            </>
          }
          confirmLabel="Delete application"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {pendingImport && (
        <ConfirmDialog
          title="Replace applications?"
          danger={false}
          description={`This will replace your ${jobs.length} current application${
            jobs.length === 1 ? "" : "s"
          } with ${pendingImport.length} imported application${
            pendingImport.length === 1 ? "" : "s"
          }.`}
          confirmLabel="Replace applications"
          onConfirm={confirmImport}
          onCancel={() => setPendingImport(null)}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.undo ? "Undo" : undefined}
          onAction={toast.undo ? undoDelete : undefined}
          onDismiss={dismissToast}
        />
      )}
    </div>
  );
}

export default Dashboard;