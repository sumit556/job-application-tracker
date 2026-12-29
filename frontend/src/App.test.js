import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { fetchMe, login, logout, register } from "./api/auth";
import {
  createJob,
  deleteJob,
  fetchJob,
  fetchJobs,
  updateJob,
} from "./api/jobs";

jest.mock("./api/auth", () => ({
  fetchMe: jest.fn(),
  login: jest.fn(),
  logout: jest.fn(),
  register: jest.fn(),
}));

jest.mock("./api/jobs", () => ({
  createJob: jest.fn(),
  deleteJob: jest.fn(),
  fetchJob: jest.fn(),
  fetchJobs: jest.fn(),
  updateJob: jest.fn(),
}));

const TOKEN_KEY = "job-application-tracker-token";

const USER = {
  id: 1,
  name: "Sumit",
  email: "sumit@example.com",
};

const makeJob = (overrides = {}) => ({
  id: 1,
  company: "Acme",
  title: "Engineer",
  status: "Applied",
  appliedDate: "2026-01-15",
  followUpDate: "",
  location: "",
  workMode: "",
  salary: "",
  jobUrl: "",
  source: "",
  tags: [],
  notes: "",
  activity: [],
  ...overrides,
});

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  window.history.pushState({}, "", "/");

  fetchMe.mockResolvedValue(USER);
  login.mockResolvedValue({ user: USER, token: "test-token" });
  register.mockResolvedValue({ user: USER, token: "test-token" });
  logout.mockResolvedValue(undefined);

  fetchJobs.mockResolvedValue([]);
  fetchJob.mockImplementation((id) =>
    Promise.resolve(makeJob({ id: Number(id) }))
  );
  createJob.mockImplementation((job) =>
    Promise.resolve(makeJob({ ...job, id: 99 }))
  );
  updateJob.mockImplementation((id, job) =>
    Promise.resolve(makeJob({ ...job, id }))
  );
  deleteJob.mockResolvedValue(undefined);
});

const renderApp = (path = "/") => {
  window.history.pushState({}, "", path);
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>
  );
};

const signIn = () => {
  localStorage.setItem(TOKEN_KEY, "test-token");
};

const renderSignedIn = async (jobs = []) => {
  signIn();
  fetchJobs.mockResolvedValue(jobs);
  renderApp("/");
  await screen.findByRole("heading", { name: "My applications" });
};

const fillLogin = ({
  email = USER.email,
  password = "password123",
} = {}) => {
  fireEvent.change(screen.getByLabelText(/^email$/i), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText(/^password$/i), {
    target: { value: password },
  });
};

const fillRegistration = ({
  name = "Sumit",
  email = "new@example.com",
  password = "password123",
  confirmation = "password123",
} = {}) => {
  fireEvent.change(screen.getByLabelText(/^name$/i), {
    target: { value: name },
  });
  fireEvent.change(screen.getByLabelText(/^email$/i), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText(/^password$/i), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
    target: { value: confirmation },
  });
};

const fillJobForm = ({
  company = "Acme",
  title = "Engineer",
  status,
  workMode,
  source,
  tags,
} = {}) => {
  fireEvent.change(screen.getByPlaceholderText("Company"), {
    target: { value: company },
  });
  fireEvent.change(screen.getByPlaceholderText("Job Title"), {
    target: { value: title },
  });

  if (status) {
    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: status },
    });
  }

  if (workMode) {
    fireEvent.change(screen.getByLabelText(/^work mode$/i), {
      target: { value: workMode },
    });
  }

  if (source !== undefined) {
    fireEvent.change(screen.getByLabelText(/^source$/i), {
      target: { value: source },
    });
  }

  if (tags !== undefined) {
    fireEvent.change(screen.getByLabelText(/^tags$/i), {
      target: { value: tags },
    });
  }
};

const uploadJson = (content, filename = "backup.json") => {
  const file = new File([content], filename, { type: "application/json" });

  fireEvent.change(screen.getByLabelText(/import json file/i), {
    target: { files: [file] },
  });
};

test("redirects unauthenticated visitors from protected routes to login", async () => {
  renderApp("/add");

  expect(
    await screen.findByRole("heading", { name: "Log in" })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/login");
  expect(fetchMe).not.toHaveBeenCalled();
  expect(fetchJobs).not.toHaveBeenCalled();
});

test("logs in and returns to the originally requested protected page", async () => {
  renderApp("/add");
  await screen.findByRole("heading", { name: "Log in" });

  fillLogin();
  fireEvent.click(screen.getByRole("button", { name: /^log in$/i }));

  await waitFor(() =>
    expect(login).toHaveBeenCalledWith({
      email: USER.email,
      password: "password123",
    })
  );
  expect(
    await screen.findByRole("heading", { name: "Add application" })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/add");
});

test("shows an error when login fails", async () => {
  login.mockRejectedValue(new Error("Invalid credentials."));
  renderApp("/login");
  await screen.findByRole("heading", { name: "Log in" });

  fillLogin({ password: "wrong-password" });
  fireEvent.click(screen.getByRole("button", { name: /^log in$/i }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Invalid credentials."
  );
  expect(window.location.pathname).toBe("/login");
});

test("registers a new account and opens the dashboard", async () => {
  renderApp("/register");
  await screen.findByRole("heading", { name: "Create account" });

  fillRegistration();
  fireEvent.click(screen.getByRole("button", { name: /^create account$/i }));

  expect(
    await screen.findByRole("heading", { name: "My applications" })
  ).toBeInTheDocument();
  expect(register).toHaveBeenCalledWith({
    name: "Sumit",
    email: "new@example.com",
    password: "password123",
    password_confirmation: "password123",
  });
  expect(window.location.pathname).toBe("/");
});

test("blocks registration when passwords do not match", async () => {
  renderApp("/register");
  await screen.findByRole("heading", { name: "Create account" });

  fillRegistration({ confirmation: "different123" });
  fireEvent.click(screen.getByRole("button", { name: /^create account$/i }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Passwords do not match."
  );
  expect(register).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe("/register");
});

test("logs out and returns to the login page", async () => {
  await renderSignedIn();

  fireEvent.click(screen.getByRole("button", { name: "Log out" }));

  await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  expect(
    await screen.findByRole("heading", { name: "Log in" })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/login");
});

test("clears an expired session and asks the user to log in again", async () => {
  signIn();
  fetchMe.mockRejectedValue(
    Object.assign(new Error("Unauthenticated."), { status: 401 })
  );
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: "Log in" })
  ).toBeInTheDocument();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});

test("creates a job application from the add form", async () => {
  signIn();
  renderApp("/add");

  await screen.findByRole("heading", { name: "Add application" });
  fillJobForm({
    status: "Interview",
    workMode: "Remote",
    source: "  LinkedIn  ",
    tags: "Remote-friendly, Startup, remote-friendly",
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(createJob).toHaveBeenCalledTimes(1));
  expect(createJob).toHaveBeenCalledWith(
    expect.objectContaining({
      company: "Acme",
      title: "Engineer",
      status: "Interview",
      workMode: "Remote",
      source: "LinkedIn",
      tags: ["Remote-friendly", "Startup"],
    })
  );
  expect(createJob.mock.calls[0][0].appliedDate).toMatch(
    /^\d{4}-\d{2}-\d{2}$/
  );

  expect(
    await screen.findByRole("heading", { name: "My applications" })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/");
});

test("edits an existing job application", async () => {
  const existing = makeJob({
    id: 7,
    company: "Old Co",
    title: "Developer",
    status: "Applied",
    tags: ["Startup"],
    notes: "First note",
  });

  signIn();
  fetchJob.mockResolvedValue(existing);
  fetchJobs.mockResolvedValue([existing]);
  renderApp("/edit/7");

  expect(
    await screen.findByRole("heading", { name: "Edit application" })
  ).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Company")).toHaveValue("Old Co");

  fireEvent.change(screen.getByPlaceholderText("Company"), {
    target: { value: "New Co" },
  });
  fireEvent.change(screen.getByLabelText(/^status$/i), {
    target: { value: "Interview" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() =>
    expect(updateJob).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        company: "New Co",
        title: "Developer",
        status: "Interview",
        appliedDate: "2026-01-15",
        tags: ["Startup"],
        notes: "First note",
      })
    )
  );

  expect(
    await screen.findByRole("heading", { name: "My applications" })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/");
});

test("deletes a job application and can undo the delete", async () => {
  const first = makeJob({
    id: 1,
    company: "Acme",
    title: "Engineer",
    tags: ["Startup"],
  });
  const second = makeJob({
    id: 2,
    company: "Beta",
    title: "Designer",
    appliedDate: "2026-02-01",
  });

  await renderSignedIn([first, second]);

  const firstCard = screen
    .getByRole("heading", { name: "Acme" })
    .closest("article");
  fireEvent.click(within(firstCard).getByRole("button", { name: "Delete" }));

  const dialog = screen.getByRole("dialog");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Delete application" })
  );

  await waitFor(() => expect(deleteJob).toHaveBeenCalledWith(1));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Application deleted."
  );
  expect(
    screen.queryByRole("heading", { name: "Acme" })
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));

  await waitFor(() =>
    expect(createJob).toHaveBeenCalledWith(
      expect.objectContaining({
        company: "Acme",
        title: "Engineer",
        status: "Applied",
        appliedDate: "2026-01-15",
        tags: ["Startup"],
      })
    )
  );
  expect(
    await screen.findByRole("heading", { name: "Acme" })
  ).toBeInTheDocument();
});

test("imports applications from a JSON backup and replaces current data", async () => {
  const existing = makeJob({ id: 3, company: "Old Co", title: "Developer" });

  await renderSignedIn([existing]);
  uploadJson(
    JSON.stringify([
      {
        company: "Imported Co",
        title: "Frontend Developer",
        status: "Interview",
        appliedDate: "2026-02-01",
        tags: ["Remote-friendly"],
        notes: "From backup",
      },
    ])
  );

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Replace applications?")).toBeInTheDocument();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Replace applications" })
  );

  await waitFor(() => expect(deleteJob).toHaveBeenCalledWith(3));
  await waitFor(() => expect(createJob).toHaveBeenCalledTimes(1));
  expect(createJob).toHaveBeenCalledWith(
    expect.objectContaining({
      company: "Imported Co",
      title: "Frontend Developer",
      status: "Interview",
      appliedDate: "2026-02-01",
      tags: ["Remote-friendly"],
      notes: "From backup",
    })
  );

  expect(
    await screen.findByRole("heading", { name: "Imported Co" })
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Old Co" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Imported 1 application."
  );
});

test("shows an error for an invalid import file", async () => {
  await renderSignedIn([makeJob()]);

  uploadJson("not valid json");

  expect(await screen.findByRole("status")).toHaveTextContent(
    "Could not import that JSON file. Choose a valid JSON export from this app."
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("lists applications and filters by search", async () => {
  await renderSignedIn([
    makeJob({
      id: 1,
      company: "Alpha",
      title: "Frontend Engineer",
      appliedDate: "2026-01-01",
    }),
    makeJob({
      id: 2,
      company: "Beta",
      title: "Backend Engineer",
      appliedDate: "2026-02-01",
    }),
  ]);

  expect(screen.getByRole("heading", { name: "Alpha" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Beta" })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/^search$/i), {
    target: { value: "frontend" },
  });

  expect(screen.getByRole("heading", { name: "Alpha" })).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Beta" })
  ).not.toBeInTheDocument();
});

test("shows a retry state when applications fail to load", async () => {
  signIn();
  fetchJobs
    .mockRejectedValueOnce(new Error("Server error."))
    .mockResolvedValueOnce([]);
  renderApp("/");

  expect(await screen.findByText("Server error.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  expect(
    await screen.findByRole("heading", { name: "My applications" })
  ).toBeInTheDocument();
});
