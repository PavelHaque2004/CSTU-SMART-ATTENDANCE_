
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  BookOpen,
  Plus,
  Search,
  Edit,
  X,
  RefreshCw,
  Layers,
  Power,
  GraduationCap,
  CheckCircle,
  AlertCircle,
  RotateCcw
} from "lucide-react";

import api from "../services/api";
import "./CurriculumManagement.css";

// ========================================
// INITIAL FORM
// ========================================

const initialForm = {
  department: "",
  curriculumCode: "",
  curriculumName: "",
  version: "1.0",
  effectiveFromBatch: "",
  description: ""
};

// ========================================
// EXTRACT ARRAY FROM API RESPONSE
// ========================================

const extractArray = (data, keys = []) => {
  if (Array.isArray(data)) {
    return data;
  }

  for (const key of keys) {
    if (Array.isArray(data?.[key])) {
      return data[key];
    }

    if (Array.isArray(data?.data?.[key])) {
      return data.data[key];
    }
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
};

// ========================================
// GET REFERENCE ID
// ========================================

const getReferenceId = (value) => {
  if (!value) return "";

  if (typeof value === "object") {
    return value._id ? String(value._id) : "";
  }

  return String(value);
};

// ========================================
// GET DEPARTMENT NAME
// ========================================

const getDepartmentName = (department) => {
  if (!department) return "—";

  if (typeof department === "object") {
    return (
      department.departmentName ||
      department.departmentCode ||
      "Unknown Department"
    );
  }

  return String(department);
};

// ========================================
// GET BATCH NAME
// ========================================

const getBatchName = (batch) => {
  if (!batch) return "—";

  if (typeof batch === "object") {
    return (
      batch.batchCode ||
      (
        batch.startYear && batch.endYear
          ? `${batch.startYear}-${batch.endYear}`
          : "Unknown Batch"
      )
    );
  }

  return String(batch);
};

// ========================================
// MAIN COMPONENT
// ========================================

export default function CurriculumManagement() {
  // ========================================
  // STATES
  // ========================================

  const [curricula, setCurricula] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);

  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  const [form, setForm] = useState(initialForm);

  const [message, setMessage] = useState({
    type: "",
    text: ""
  });

  const messageTimerRef = useRef(null);

  // ========================================
  // MESSAGE HANDLER
  // ========================================

  const showMessage = useCallback((type, text) => {
    setMessage({ type, text });

    if (messageTimerRef.current) {
      window.clearTimeout(messageTimerRef.current);
    }

    messageTimerRef.current = window.setTimeout(() => {
      setMessage({ type: "", text: "" });
      messageTimerRef.current = null;
    }, 5000);
  }, []);

  // ========================================
  // CLEAR TIMER
  // ========================================

  useEffect(() => {
    return () => {
      if (messageTimerRef.current) {
        window.clearTimeout(messageTimerRef.current);
      }
    };
  }, []);

  // ========================================
  // API ERROR HANDLER
  // ========================================

  const getErrorMessage = (error, fallback) => {
    return (
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      fallback
    );
  };

  // ========================================
  // LOAD CURRICULA
  // ========================================

  const loadCurricula = useCallback(async () => {
    try {
      const response = await api.get("/curricula");

      const list = extractArray(
        response.data,
        ["curricula"]
      );

      setCurricula(list);

      return true;
    } catch (error) {
      console.error("Curriculum loading error:", error);

      showMessage(
        "error",
        getErrorMessage(error, "Failed to load curricula.")
      );

      return false;
    }
  }, [showMessage]);

  // ========================================
  // LOAD DEPARTMENTS
  // ========================================

  const loadDepartments = useCallback(async () => {
    try {
      const response = await api.get("/departments");

      const list = extractArray(
        response.data,
        ["departments"]
      );

      setDepartments(list);

      return true;
    } catch (error) {
      console.error("Department loading error:", error);

      showMessage(
        "error",
        getErrorMessage(error, "Failed to load departments.")
      );

      return false;
    }
  }, [showMessage]);

  // ========================================
  // LOAD ACADEMIC BATCHES
  // ========================================

  const loadBatches = useCallback(async () => {
    try {
      const response = await api.get("/academic-batches");

      const list = extractArray(
        response.data,
        ["academicBatches", "batches"]
      );

      setBatches(list);

      return true;
    } catch (error) {
      console.error("Academic batch loading error:", error);

      showMessage(
        "error",
        getErrorMessage(error, "Failed to load academic batches.")
      );

      return false;
    }
  }, [showMessage]);

  // ========================================
  // LOAD ALL DATA
  // ========================================

  const loadAll = useCallback(async () => {
    setLoading(true);

    try {
      await Promise.all([
        loadCurricula(),
        loadDepartments(),
        loadBatches()
      ]);
    } finally {
      setLoading(false);
    }
  }, [
    loadCurricula,
    loadDepartments,
    loadBatches
  ]);

  // ========================================
  // INITIAL LOAD
  // ========================================

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // ========================================
  // ACTIVE DEPARTMENTS
  // ========================================

  const activeDepartments = useMemo(() => {
    return departments.filter(
      (department) => department.isActive === true
    );
  }, [departments]);

  // ========================================
  // ACTIVE BATCHES
  // ========================================

  const activeBatches = useMemo(() => {
    return batches.filter(
      (batch) => batch.isActive === true
    );
  }, [batches]);

  // ========================================
  // DEPARTMENT BATCHES
  // ========================================

  const departmentBatches = useMemo(() => {
    if (!form.department) return [];

    return activeBatches.filter(
      (batch) =>
        getReferenceId(batch.department) === form.department
    );
  }, [activeBatches, form.department]);

  // ========================================
  // CURRENT EDITING CURRICULUM
  // ========================================

  const currentCurriculum = useMemo(() => {
    if (!editingId) return null;

    return (
      curricula.find(
        (item) => item._id === editingId
      ) || null
    );
  }, [curricula, editingId]);

  // ========================================
  // CURRENT BATCH
  // ========================================

  const currentBatch = useMemo(() => {
    if (!form.effectiveFromBatch) return null;

    return (
      batches.find(
        (batch) =>
          batch._id === form.effectiveFromBatch
      ) ||
      (
        getReferenceId(
          currentCurriculum?.effectiveFromBatch
        ) === form.effectiveFromBatch
          ? currentCurriculum.effectiveFromBatch
          : null
      )
    );
  }, [
    batches,
    form.effectiveFromBatch,
    currentCurriculum
  ]);

  // ========================================
  // RESET FORM
  // ========================================

  const resetForm = () => {
    if (saving) return;

    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  };

  // ========================================
  // OPEN CREATE FORM
  // ========================================

  const openCreateForm = () => {
    if (saving || actionLoading) return;

    setForm(initialForm);
    setEditingId(null);

    setMessage({
      type: "",
      text: ""
    });

    setShowForm(true);
  };

  // ========================================
  // OPEN EDIT FORM
  // ========================================

  const handleEdit = (curriculum) => {
    if (
      saving ||
      actionLoading ||
      !curriculum?.isActive
    ) {
      return;
    }

    setEditingId(curriculum._id);

    setForm({
      department: getReferenceId(curriculum.department),
      curriculumCode: curriculum.curriculumCode || "",
      curriculumName: curriculum.curriculumName || "",
      version: curriculum.version || "1.0",
      effectiveFromBatch: getReferenceId(
        curriculum.effectiveFromBatch
      ),
      description: curriculum.description || ""
    });

    setMessage({
      type: "",
      text: ""
    });

    setShowForm(true);
  };

  // ========================================
  // CLOSE FORM
  // ========================================

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setForm(initialForm);
    setEditingId(null);
  };

  // ========================================
  // INPUT CHANGE
  // ========================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,

      ...(name === "department"
        ? { effectiveFromBatch: "" }
        : {})
    }));

    setMessage({
      type: "",
      text: ""
    });
  };

  // ========================================
  // VALIDATE FORM
  // ========================================

  const validateForm = () => {
    const code = form.curriculumCode.trim();
    const name = form.curriculumName.trim();
    const version = form.version.trim();
    const description = form.description.trim();

    if (!form.department) {
      return "Please select a department.";
    }

    if (!form.effectiveFromBatch) {
      return "Please select an effective academic batch.";
    }

    if (!/^[A-Z0-9_-]{2,30}$/i.test(code)) {
      return (
        "Curriculum code must contain 2 to 30 letters, numbers, underscores or hyphens."
      );
    }

    if (name.length < 2 || name.length > 150) {
      return "Curriculum name must contain 2 to 150 characters.";
    }

    if (!version || version.length > 20) {
      return "Please enter a valid curriculum version.";
    }

    if (description.length > 1000) {
      return "Description cannot exceed 1000 characters.";
    }

    // Check selected batch
    const selectedBatch = batches.find(
      (batch) => batch._id === form.effectiveFromBatch
    );

    const selectedBatchDepartment = selectedBatch
      ? getReferenceId(selectedBatch.department)
      : "";

    const batchBelongsToDepartment =
      selectedBatchDepartment === form.department;

    if (editingId) {
      const originalBatchId = getReferenceId(
        currentCurriculum?.effectiveFromBatch
      );

      const batchUnchanged =
        originalBatchId === form.effectiveFromBatch;

      // An existing inactive batch may remain unchanged.
      if (batchUnchanged && currentBatch) {
        return "";
      }
    }

    if (
      !selectedBatch ||
      selectedBatch.isActive !== true ||
      !batchBelongsToDepartment
    ) {
      return "Selected academic batch is invalid or inactive.";
    }

    return "";
  };

  // ========================================
  // CREATE / UPDATE CURRICULUM
  // ========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setMessage({
      type: "",
      text: ""
    });

    const validationError = validateForm();

    if (validationError) {
      showMessage("error", validationError);
      return;
    }

    const commonPayload = {
      curriculumCode: form.curriculumCode
        .trim()
        .toUpperCase(),

      curriculumName: form.curriculumName.trim(),

      version: form.version.trim(),

      effectiveFromBatch: form.effectiveFromBatch,

      description: form.description.trim()
    };

    try {
      setSaving(true);

      if (editingId) {
        // ========================================
        // UPDATE CURRICULUM
        // Department is intentionally omitted.
        // ========================================

        await api.put(
          `/curricula/${editingId}`,
          commonPayload
        );

        showMessage(
          "success",
          "Curriculum updated successfully."
        );
      } else {
        // ========================================
        // CREATE CURRICULUM
        // Department is required.
        // ========================================

        await api.post("/curricula", {
          department: form.department,
          ...commonPayload
        });

        showMessage(
          "success",
          "Curriculum created successfully."
        );
      }

      setShowForm(false);
      setForm(initialForm);
      setEditingId(null);

      await loadCurricula();
    } catch (error) {
      console.error("Curriculum save error:", error);

      showMessage(
        "error",
        getErrorMessage(error, "Curriculum operation failed.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // ACTIVATE / DEACTIVATE CURRICULUM
  // ========================================

  const handleToggleStatus = async (curriculum) => {
    if (
      !curriculum?._id ||
      actionLoading ||
      saving
    ) {
      return;
    }

    const isActive = curriculum.isActive === true;

    const action = isActive
      ? "deactivate"
      : "activate";

    const confirmed = window.confirm(
      isActive
        ? `Are you sure you want to deactivate "${curriculum.curriculumName}"?\n\nExisting courses and historical academic records will be preserved.`
        : `Are you sure you want to activate "${curriculum.curriculumName}"?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(curriculum._id);

      setMessage({
        type: "",
        text: ""
      });

      await api.patch(
        `/curricula/${curriculum._id}/${action}`
      );

      showMessage(
        "success",
        `Curriculum ${action}d successfully.`
      );

      await loadCurricula();
    } catch (error) {
      console.error(
        `Curriculum ${action} error:`,
        error
      );

      showMessage(
        "error",
        getErrorMessage(
          error,
          `Failed to ${action} curriculum.`
        )
      );
    } finally {
      setActionLoading(null);
    }
  };

  // ========================================
  // SEARCH
  // ========================================

  const filteredCurricula = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return curricula.filter((item) => {
      const searchableText = [
        item.curriculumCode,
        item.curriculumName,
        item.version,
        getDepartmentName(item.department),
        getBatchName(item.effectiveFromBatch)
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(searchText);
    });
  }, [curricula, search]);

  // ========================================
  // STATISTICS
  // ========================================

  const activeCount = curricula.filter(
    (item) => item.isActive === true
  ).length;

  const inactiveCount = curricula.filter(
    (item) => item.isActive === false
  ).length;

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="curriculum-page">

      {/* HEADER */}

      <div className="curriculum-header">
        <div>
          <h1>
            <BookOpen size={28} />
            Curriculum Management
          </h1>

          <p>
            Manage department-wise academic curricula and syllabus versions.
          </p>
        </div>

        <button
          type="button"
          className="curriculum-primary-btn"
          onClick={openCreateForm}
          disabled={saving || !!actionLoading}
        >
          <Plus size={18} />
          Add Curriculum
        </button>
      </div>

      {/* NOTIFICATION */}

      {message.text && (
        <div
          className={`curriculum-alert ${
            message.type === "success"
              ? "curriculum-alert-success"
              : "curriculum-alert-error"
          }`}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.type === "success" ? (
            <CheckCircle size={19} />
          ) : (
            <AlertCircle size={19} />
          )}

          <span>{message.text}</span>

          <button
            type="button"
            onClick={() =>
              setMessage({ type: "", text: "" })
            }
            aria-label="Close notification"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <div className="curriculum-stats">
        <div className="curriculum-stat-card">
          <div className="curriculum-stat-icon">
            <Layers size={24} />
          </div>

          <div>
            <span>Total Curricula</span>
            <h2>{curricula.length}</h2>
          </div>
        </div>

        <div className="curriculum-stat-card">
          <div className="curriculum-stat-icon active">
            <BookOpen size={24} />
          </div>

          <div>
            <span>Active Curricula</span>
            <h2>{activeCount}</h2>
          </div>
        </div>

        <div className="curriculum-stat-card">
          <div className="curriculum-stat-icon inactive">
            <GraduationCap size={24} />
          </div>

          <div>
            <span>Inactive Curricula</span>
            <h2>{inactiveCount}</h2>
          </div>
        </div>
      </div>

      {/* TOOLBAR */}

      <div className="curriculum-toolbar">
        <div className="curriculum-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search curriculum, department or batch..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search curricula"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="curriculum-refresh-btn"
          onClick={loadAll}
          disabled={loading || saving || !!actionLoading}
        >
          <RefreshCw
            size={17}
            className={
              loading ? "curriculum-spinning" : ""
            }
          />

          Refresh
        </button>
      </div>

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <div
          className="curriculum-modal"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeForm();
            }
          }}
        >
          <form
            className="curriculum-form"
            onSubmit={handleSubmit}
          >
            {/* MODAL HEADER */}

            <div className="curriculum-modal-header">
              <div>
                <h2>
                  {editingId
                    ? "Edit Curriculum"
                    : "Create New Curriculum"}
                </h2>

                <p>
                  Enter the academic curriculum information.
                </p>
              </div>

              <button
                type="button"
                className="curriculum-close-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={21} />
              </button>
            </div>

            {/* DEPARTMENT */}

            <label htmlFor="curriculumDepartment">
              Department *
            </label>

            <select
              id="curriculumDepartment"
              name="department"
              value={form.department}
              onChange={handleChange}
              required
              disabled={Boolean(editingId) || saving}
            >
              <option value="">
                Select Department
              </option>

              {activeDepartments.map((department) => (
                <option
                  key={department._id}
                  value={department._id}
                >
                  {department.departmentName} (
                  {department.departmentCode})
                </option>
              ))}

              {editingId &&
                form.department &&
                !activeDepartments.some(
                  (department) =>
                    department._id === form.department
                ) && (
                  <option value={form.department}>
                    {getDepartmentName(
                      currentCurriculum?.department
                    )} (Inactive)
                  </option>
                )}
            </select>

            {/* CURRICULUM CODE */}

            <label htmlFor="curriculumCode">
              Curriculum Code *
            </label>

            <input
              id="curriculumCode"
              type="text"
              name="curriculumCode"
              value={form.curriculumCode}
              onChange={handleChange}
              placeholder="Example: ICT-2024"
              minLength={2}
              maxLength={30}
              required
              disabled={saving}
            />

            <small>
              Use letters, numbers, underscores or hyphens.
            </small>

            {/* CURRICULUM NAME */}

            <label htmlFor="curriculumName">
              Curriculum Name *
            </label>

            <input
              id="curriculumName"
              type="text"
              name="curriculumName"
              value={form.curriculumName}
              onChange={handleChange}
              placeholder="Example: ICT Undergraduate Curriculum"
              minLength={2}
              maxLength={150}
              required
              disabled={saving}
            />

            {/* VERSION */}

            <label htmlFor="curriculumVersion">
              Version *
            </label>

            <input
              id="curriculumVersion"
              type="text"
              name="version"
              value={form.version}
              onChange={handleChange}
              placeholder="Example: 1.0"
              maxLength={20}
              required
              disabled={saving}
            />

            {/* EFFECTIVE BATCH */}

            <label htmlFor="effectiveFromBatch">
              Effective From Batch *
            </label>

            <select
              id="effectiveFromBatch"
              name="effectiveFromBatch"
              value={form.effectiveFromBatch}
              onChange={handleChange}
              required
              disabled={!form.department || saving}
            >
              <option value="">
                {form.department
                  ? "Select Academic Batch"
                  : "Select Department First"}
              </option>

              {departmentBatches.map((batch) => (
                <option
                  key={batch._id}
                  value={batch._id}
                >
                  {getBatchName(batch)}
                </option>
              ))}

              {/* Preserve existing inactive batch */}

              {editingId &&
                form.effectiveFromBatch &&
                !departmentBatches.some(
                  (batch) =>
                    batch._id === form.effectiveFromBatch
                ) && (
                  <option value={form.effectiveFromBatch}>
                    {getBatchName(
                      currentCurriculum?.effectiveFromBatch
                    )} (Inactive or unavailable)
                  </option>
                )}
            </select>

            {form.department &&
              departmentBatches.length === 0 && (
                <small className="curriculum-warning">
                  No active academic batches found for this department.
                </small>
              )}

            {/* DESCRIPTION */}

            <label htmlFor="curriculumDescription">
              Description
            </label>

            <textarea
              id="curriculumDescription"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Curriculum description..."
              rows={4}
              maxLength={1000}
              disabled={saving}
            />

            {/* FORM ACTIONS */}

            <div className="curriculum-form-actions">
              <button
                type="button"
                className="curriculum-cancel-btn"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="curriculum-save-btn"
                disabled={
                  saving ||
                  (
                    !editingId &&
                    (
                      activeDepartments.length === 0 ||
                      departmentBatches.length === 0
                    )
                  )
                }
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Curriculum"
                    : "Save Curriculum"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CURRICULUM TABLE */}

      <div className="curriculum-table-card">
        <div className="curriculum-table-heading">
          <div>
            <h3>All Curricula</h3>

            <p>
              Total records: {filteredCurricula.length}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="curriculum-empty">
            <RefreshCw
              size={24}
              className="curriculum-spinning"
            />

            <p>Loading curricula...</p>
          </div>
        ) : (
          <div className="curriculum-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Curriculum</th>
                  <th>Department</th>
                  <th>Version</th>
                  <th>Effective Batch</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCurricula.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div className="curriculum-name-cell">
                        <strong>
                          {item.curriculumName}
                        </strong>

                        <small>
                          {item.curriculumCode}
                        </small>
                      </div>
                    </td>

                    <td>
                      {getDepartmentName(item.department)}
                    </td>

                    <td>
                      <span className="curriculum-version">
                        v{item.version}
                      </span>
                    </td>

                    <td>
                      {getBatchName(item.effectiveFromBatch)}
                    </td>

                    <td>
                      <span
                        className={`curriculum-status ${
                          item.isActive
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {item.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <div className="curriculum-actions">
                        {/* EDIT ACTIVE CURRICULUM ONLY */}

                        {item.isActive && (
                          <button
                            type="button"
                            title="Edit Curriculum"
                            aria-label={`Edit ${item.curriculumName}`}
                            onClick={() => handleEdit(item)}
                            disabled={
                              saving || !!actionLoading
                            }
                          >
                            <Edit size={17} />
                          </button>
                        )}

                        {/* ACTIVATE / DEACTIVATE */}

                        <button
                          type="button"
                          title={
                            item.isActive
                              ? "Deactivate Curriculum"
                              : "Activate Curriculum"
                          }
                          aria-label={
                            item.isActive
                              ? `Deactivate ${item.curriculumName}`
                              : `Activate ${item.curriculumName}`
                          }
                          className={
                            item.isActive
                              ? "deactivate"
                              : "activate"
                          }
                          onClick={() =>
                            handleToggleStatus(item)
                          }
                          disabled={
                            saving || !!actionLoading
                          }
                        >
                          {actionLoading === item._id ? (
                            <RefreshCw
                              size={17}
                              className="curriculum-spinning"
                            />
                          ) : item.isActive ? (
                            <Power size={17} />
                          ) : (
                            <RotateCcw size={17} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredCurricula.length === 0 && (
                  <tr>
                    <td colSpan="6">
                      <div className="curriculum-empty">
                        <BookOpen size={38} />

                        <h3>No Curricula Found</h3>

                        <p>
                          Create a new curriculum or change your search.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
