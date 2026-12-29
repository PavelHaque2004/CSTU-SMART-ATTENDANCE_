import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  Plus,
  Search,
  Edit,
  Power,
  PowerOff,
  RefreshCw,
  GraduationCap,
  Building2,
  CheckCircle,
  XCircle,
  X,
  CalendarDays,
  AlertCircle
} from "lucide-react";

import api from "../services/api";
import "./AcademicBatchManagement.css";

// ==========================================
// EXTRACT ARRAY FROM API RESPONSE
// ==========================================

const extractArray = (data, keys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) {
      return data[key];
    }
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
};

// ==========================================
// EXTRACT DEPARTMENT ID
// ==========================================

const getDepartmentId = (department) => {
  if (!department) return "";

  if (typeof department === "string") {
    return department;
  }

  return department._id || "";
};

// ==========================================
// MAIN COMPONENT
// ==========================================

const AcademicBatchManagement = () => {

  // ========================================
  // STATES
  // ========================================

  const [batches, setBatches] = useState([]);

  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [actionLoading, setActionLoading] = useState(null);

  const [search, setSearch] = useState("");

  const [departmentFilter, setDepartmentFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [showModal, setShowModal] = useState(false);

  const [editingBatch, setEditingBatch] = useState(null);

  const [message, setMessage] = useState({
    type: "",
    text: ""
  });

  const messageTimerRef = useRef(null);

  // ========================================
  // FORM STATE
  // ========================================

  const initialFormData = {
    department: "",
    startYear: "",
    endYear: ""
  };

  const [formData, setFormData] =
    useState(initialFormData);

  // ========================================
  // MESSAGE HANDLER
  // ========================================

  const showMessage = useCallback((type, text) => {
    setMessage({ type, text });

    if (messageTimerRef.current) {
      window.clearTimeout(messageTimerRef.current);
    }

    messageTimerRef.current = window.setTimeout(() => {
      setMessage({
        type: "",
        text: ""
      });

      messageTimerRef.current = null;
    }, 5000);

  }, []);

  // ========================================
  // CLEAR MESSAGE TIMER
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
  // LOAD DEPARTMENTS
  // ========================================

  const fetchDepartments = useCallback(async () => {
    try {
      const response = await api.get("/departments");

      const departmentList = extractArray(
        response.data,
        ["departments"]
      );

      setDepartments(departmentList);

    } catch (error) {
      console.error(
        "Department loading error:",
        error
      );

      showMessage(
        "error",
        getErrorMessage(
          error,
          "Failed to load departments."
        )
      );
    }
  }, [showMessage]);

  // ========================================
  // LOAD ACADEMIC BATCHES
  // ========================================

  const fetchBatches = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get(
        "/academic-batches"
      );

      // Backend returns:
      // { success, count, academicBatches }

      const batchList = extractArray(
        response.data,
        ["academicBatches"]
      );

      setBatches(batchList);

    } catch (error) {
      console.error(
        "Academic batch loading error:",
        error
      );

      showMessage(
        "error",
        getErrorMessage(
          error,
          "Failed to load academic batches."
        )
      );

    } finally {
      setLoading(false);
    }
  }, [showMessage]);

  // ========================================
  // INITIAL LOAD
  // ========================================

  useEffect(() => {
    fetchDepartments();
    fetchBatches();
  }, [fetchDepartments, fetchBatches]);

  // ========================================
  // REFRESH ALL DATA
  // ========================================

  const handleRefresh = async () => {
    await Promise.all([
      fetchDepartments(),
      fetchBatches()
    ]);
  };

  // ========================================
  // FORM INPUT HANDLING
  // ========================================

  const handleStartYearChange = (value) => {
    const year = Number(value);

    setFormData((previous) => ({
      ...previous,

      startYear: value,

      endYear:
        value &&
        Number.isInteger(year) &&
        year >= 2000 &&
        year <= 2100
          ? String(year + 1)
          : ""
    }));
  };

  // ========================================
  // RESET FORM
  // ========================================

  const resetForm = () => {
    if (saving) return;

    setFormData(initialFormData);

    setEditingBatch(null);
  };

  // ========================================
  // OPEN CREATE MODAL
  // ========================================

  const openCreateModal = () => {
    if (saving || actionLoading) return;

    resetForm();

    setMessage({
      type: "",
      text: ""
    });

    setShowModal(true);
  };

  // ========================================
  // OPEN EDIT MODAL
  // ========================================

  const openEditModal = (batch) => {
    if (saving || actionLoading) return;

    setEditingBatch(batch);

    setFormData({
      department: getDepartmentId(batch.department),

      startYear: String(batch.startYear ?? ""),

      endYear: String(batch.endYear ?? "")
    });

    setMessage({
      type: "",
      text: ""
    });

    setShowModal(true);
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const closeModal = () => {
    if (saving) return;

    setShowModal(false);

    resetForm();
  };

  // ========================================
  // CREATE / UPDATE BATCH
  // ========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    setMessage({
      type: "",
      text: ""
    });

    const startYear = Number(formData.startYear);

    const endYear = Number(formData.endYear);

    // ========================================
    // VALIDATE DEPARTMENT
    // ========================================

    if (!editingBatch && !formData.department) {
      showMessage(
        "error",
        "Please select a department."
      );

      return;
    }

    // ========================================
    // VALIDATE YEARS
    // ========================================

    if (
      !Number.isInteger(startYear) ||
      !Number.isInteger(endYear) ||
      startYear < 2000 ||
      startYear > 2100 ||
      endYear !== startYear + 1
    ) {
      showMessage(
        "error",
        "Please enter a valid academic batch. Ending year must be one year after starting year."
      );

      return;
    }

    try {
      setSaving(true);

      // Backend generates batchCode automatically.
      // Do not send batchCode from frontend.

      const payload = {
        startYear,
        endYear
      };

      if (editingBatch) {

        // ========================================
        // UPDATE BATCH
        // ========================================

        await api.put(
          `/academic-batches/${editingBatch._id}`,
          payload
        );

        showMessage(
          "success",
          "Academic batch updated successfully."
        );

      } else {

        // ========================================
        // CREATE BATCH
        // ========================================

        await api.post(
          "/academic-batches",
          {
            ...payload,
            department: formData.department
          }
        );

        showMessage(
          "success",
          "Academic batch created successfully."
        );
      }

      setShowModal(false);

      setFormData(initialFormData);

      setEditingBatch(null);

      await fetchBatches();

    } catch (error) {
      console.error(
        "Batch save error:",
        error
      );

      showMessage(
        "error",
        getErrorMessage(
          error,
          "Failed to save academic batch."
        )
      );

    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // ACTIVATE / DEACTIVATE BATCH
  // ========================================

  const handleToggleStatus = async (batch) => {
    if (!batch?._id || actionLoading || saving) {
      return;
    }

    const action = batch.isActive
      ? "deactivate"
      : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} batch ${batch.batchCode}?\n\nExisting student, course and attendance history will be preserved.`
    );

    if (!confirmed) return;

    try {
      setActionLoading(batch._id);

      setMessage({
        type: "",
        text: ""
      });

      await api.patch(
        `/academic-batches/${batch._id}/${action}`
      );

      showMessage(
        "success",
        `Batch ${batch.batchCode} ${action}d successfully.`
      );

      await fetchBatches();

    } catch (error) {
      console.error(
        "Batch status error:",
        error
      );

      showMessage(
        "error",
        getErrorMessage(
          error,
          `Failed to ${action} batch.`
        )
      );

    } finally {
      setActionLoading(null);
    }
  };

  // ========================================
  // FILTER BATCHES
  // ========================================

  const filteredBatches = useMemo(() => {
    const searchText = search
      .trim()
      .toLowerCase();

    return batches.filter((batch) => {

      const departmentName =
        batch.department?.departmentName || "";

      const departmentCode =
        batch.department?.departmentCode || "";

      const batchCode =
        batch.batchCode?.toLowerCase() || "";

      const matchesSearch =
        batchCode.includes(searchText) ||
        departmentName.toLowerCase().includes(searchText) ||
        departmentCode.toLowerCase().includes(searchText);

      const batchDepartmentId =
        getDepartmentId(batch.department);

      const matchesDepartment =
        departmentFilter === "all" ||
        batchDepartmentId === departmentFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (
          statusFilter === "active" &&
          batch.isActive === true
        ) ||
        (
          statusFilter === "inactive" &&
          batch.isActive === false
        );

      return (
        matchesSearch &&
        matchesDepartment &&
        matchesStatus
      );
    });
  }, [
    batches,
    search,
    departmentFilter,
    statusFilter
  ]);

  // ========================================
  // STATISTICS
  // ========================================

  const totalBatches = batches.length;

  const activeBatches = batches.filter(
    (batch) => batch.isActive === true
  ).length;

  const inactiveBatches = batches.filter(
    (batch) => batch.isActive === false
  ).length;

  const activeDepartments = departments.filter(
    (department) => department.isActive === true
  );

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="academic-batch-page">

      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="academic-batch-header">

        <div className="academic-batch-title">

          <GraduationCap size={30} />

          <div>
            <h1>Academic Batch Management</h1>

            <p>
              Manage academic batches across all departments.
            </p>
          </div>

        </div>

        <div className="batch-header-actions">

          <button
            type="button"
            className="batch-refresh-btn"
            onClick={handleRefresh}
            disabled={loading || saving || !!actionLoading}
            title="Refresh"
          >
            <RefreshCw
              size={18}
              className={
                loading
                  ? "batch-spinner"
                  : ""
              }
            />

            Refresh
          </button>

          <button
            type="button"
            className="batch-primary-btn"
            onClick={openCreateModal}
            disabled={saving || !!actionLoading}
          >
            <Plus size={18} />

            Create New Batch
          </button>

        </div>

      </div>

      {/* ==================================
          NOTIFICATION
      ================================== */}

      {message.text && (

        <div
          className={`batch-alert ${
            message.type === "success"
              ? "batch-alert-success"
              : "batch-alert-error"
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
              setMessage({
                type: "",
                text: ""
              })
            }
            aria-label="Close notification"
          >
            <X size={17} />
          </button>

        </div>

      )}

      {/* ==================================
          STATISTICS
      ================================== */}

      <div className="batch-stats-grid">

        <div className="batch-stat-card">

          <div className="batch-stat-icon batch-stat-blue">
            <GraduationCap size={25} />
          </div>

          <div>
            <span>Total Batches</span>
            <h2>{totalBatches}</h2>
          </div>

        </div>

        <div className="batch-stat-card">

          <div className="batch-stat-icon batch-stat-green">
            <CheckCircle size={25} />
          </div>

          <div>
            <span>Active Batches</span>
            <h2>{activeBatches}</h2>
          </div>

        </div>

        <div className="batch-stat-card">

          <div className="batch-stat-icon batch-stat-red">
            <XCircle size={25} />
          </div>

          <div>
            <span>Inactive Batches</span>
            <h2>{inactiveBatches}</h2>
          </div>

        </div>

        <div className="batch-stat-card">

          <div className="batch-stat-icon batch-stat-purple">
            <Building2 size={25} />
          </div>

          <div>
            <span>Departments</span>
            <h2>{departments.length}</h2>
          </div>

        </div>

      </div>

      {/* ==================================
          FILTER SECTION
      ================================== */}

      <div className="batch-filter-card">

        <div className="batch-search-box">

          <Search size={19} />

          <input
            type="text"
            placeholder="Search batch or department..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            aria-label="Search academic batches"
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

        <select
          value={departmentFilter}
          onChange={(event) =>
            setDepartmentFilter(event.target.value)
          }
          aria-label="Filter by department"
        >

          <option value="all">
            All Departments
          </option>

          {departments.map((department) => (

            <option
              key={department._id}
              value={department._id}
            >
              {department.departmentName}
            </option>

          ))}

        </select>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value)
          }
          aria-label="Filter by status"
        >

          <option value="all">
            All Status
          </option>

          <option value="active">
            Active
          </option>

          <option value="inactive">
            Inactive
          </option>

        </select>

      </div>

      {/* ==================================
          BATCH TABLE
      ================================== */}

      <div className="batch-table-card">

        <div className="batch-table-header">

          <div>
            <h2>Academic Batches</h2>

            <p>
              Showing {filteredBatches.length} of {totalBatches} batches
            </p>
          </div>

        </div>

        {loading ? (

          <div className="batch-loading">

            <RefreshCw
              className="batch-spinner"
              size={28}
            />

            <p>
              Loading academic batches...
            </p>

          </div>

        ) : filteredBatches.length === 0 ? (

          <div className="batch-empty">

            <GraduationCap size={45} />

            <h3>
              No Academic Batches Found
            </h3>

            <p>
              Create a new batch or change your filters.
            </p>

          </div>

        ) : (

          <div className="batch-table-wrapper">

            <table className="batch-table">

              <thead>
                <tr>
                  <th>#</th>
                  <th>Batch</th>
                  <th>Department</th>
                  <th>Start Year</th>
                  <th>End Year</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {filteredBatches.map((batch, index) => (

                  <tr key={batch._id}>

                    <td>{index + 1}</td>

                    <td>

                      <div className="batch-code-cell">

                        <CalendarDays size={18} />

                        <strong>
                          {batch.batchCode}
                        </strong>

                      </div>

                    </td>

                    <td>

                      <div className="batch-department-cell">

                        <strong>
                          {batch.department?.departmentName ||
                            "Unknown Department"}
                        </strong>

                        <small>
                          {batch.department?.departmentCode || ""}
                        </small>

                      </div>

                    </td>

                    <td>{batch.startYear}</td>

                    <td>{batch.endYear}</td>

                    <td>

                      <span
                        className={`batch-status ${
                          batch.isActive
                            ? "batch-status-active"
                            : "batch-status-inactive"
                        }`}
                      >
                        {batch.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>

                    </td>

                    <td>

                      <div className="batch-action-buttons">

                        {/* EDIT */}

                        <button
                          type="button"
                          className="batch-edit-btn"
                          onClick={() => openEditModal(batch)}
                          title="Edit Batch"
                          aria-label={`Edit ${batch.batchCode}`}
                          disabled={
                            !!actionLoading ||
                            saving
                          }
                        >
                          <Edit size={17} />
                        </button>

                        {/* ACTIVATE / DEACTIVATE */}

                        <button
                          type="button"
                          className={
                            batch.isActive
                              ? "batch-deactivate-btn"
                              : "batch-activate-btn"
                          }
                          onClick={() =>
                            handleToggleStatus(batch)
                          }
                          title={
                            batch.isActive
                              ? "Deactivate Batch"
                              : "Activate Batch"
                          }
                          aria-label={
                            batch.isActive
                              ? `Deactivate ${batch.batchCode}`
                              : `Activate ${batch.batchCode}`
                          }
                          disabled={
                            !!actionLoading ||
                            saving
                          }
                        >

                          {actionLoading === batch._id ? (

                            <RefreshCw
                              size={17}
                              className="batch-spinner"
                            />

                          ) : batch.isActive ? (

                            <PowerOff size={17} />

                          ) : (

                            <Power size={17} />

                          )}

                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

      {/* ==================================
          CREATE / EDIT MODAL
      ================================== */}

      {showModal && (

        <div
          className="batch-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeModal();
            }
          }}
        >

          <div className="batch-modal">

            {/* MODAL HEADER */}

            <div className="batch-modal-header">

              <div>

                <h2>
                  {editingBatch
                    ? "Edit Academic Batch"
                    : "Create Academic Batch"}
                </h2>

                <p>
                  {editingBatch
                    ? "Update academic batch information."
                    : "Add a new academic batch for a department."}
                </p>

              </div>

              <button
                type="button"
                className="batch-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={21} />
              </button>

            </div>

            {/* MODAL FORM */}

            <form onSubmit={handleSubmit}>

              {/* DEPARTMENT */}

              <div className="batch-form-group">

                <label htmlFor="batchDepartment">
                  Department
                </label>

                <select
                  id="batchDepartment"
                  value={formData.department}
                  onChange={(event) =>
                    setFormData((previous) => ({
                      ...previous,
                      department: event.target.value
                    }))
                  }
                  disabled={
                    Boolean(editingBatch) ||
                    saving
                  }
                  required={!editingBatch}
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

                </select>

                {editingBatch && (
                  <small>
                    Department cannot be changed after batch creation.
                  </small>
                )}

                {!editingBatch &&
                  activeDepartments.length === 0 && (
                    <small>
                      No active departments available. Activate or create a department first.
                    </small>
                  )}

              </div>

              {/* START YEAR */}

              <div className="batch-form-group">

                <label htmlFor="batchStartYear">
                  Starting Year
                </label>

                <input
                  id="batchStartYear"
                  type="number"
                  min="2000"
                  max="2100"
                  placeholder="Example: 2025"
                  value={formData.startYear}
                  onChange={(event) =>
                    handleStartYearChange(event.target.value)
                  }
                  required
                  disabled={saving}
                />

              </div>

              {/* END YEAR */}

              <div className="batch-form-group">

                <label htmlFor="batchEndYear">
                  Ending Year
                </label>

                <input
                  id="batchEndYear"
                  type="number"
                  value={formData.endYear}
                  readOnly
                  required
                />

                <small>
                  Ending year is automatically calculated.
                </small>

              </div>

              {/* BATCH PREVIEW */}

              {formData.startYear &&
                formData.endYear && (

                  <div className="batch-preview">

                    <GraduationCap size={22} />

                    <div>

                      <small>
                        Batch Preview
                      </small>

                      <strong>
                        {formData.startYear}-{formData.endYear}
                      </strong>

                    </div>

                  </div>

                )}

              {/* FORM ACTIONS */}

              <div className="batch-form-actions">

                <button
                  type="button"
                  className="batch-cancel-btn"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="batch-primary-btn"
                  disabled={
                    saving ||
                    (
                      !editingBatch &&
                      activeDepartments.length === 0
                    )
                  }
                >

                  {saving
                    ? "Saving..."
                    : editingBatch
                      ? "Update Batch"
                      : "Create Batch"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
};

export default AcademicBatchManagement;