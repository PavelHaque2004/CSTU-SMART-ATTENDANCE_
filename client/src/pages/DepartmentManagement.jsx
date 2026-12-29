import {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";

import {
  Building2,
  Plus,
  Search,
  Edit,
  X,
  RefreshCw,
  Power,
  PowerOff,
  CheckCircle,
  XCircle,
  Layers
} from "lucide-react";

import api from "../services/api";
import "./DepartmentManagement.css";

// ========================================
// DEPARTMENT MANAGEMENT
// ========================================

export default function DepartmentManagement() {

  // ========================================
  // STATES
  // ========================================

  const [departments, setDepartments] = useState([]);

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(false);

  const [saving, setSaving] = useState(false);

  const [actionLoading, setActionLoading] = useState(null);

  const [errorMessage, setErrorMessage] = useState("");

  const [successMessage, setSuccessMessage] = useState("");

  // ========================================
  // FORM STATE
  // ========================================

  const initialForm = {
    departmentName: "",
    departmentCode: ""
  };

  const [form, setForm] = useState(initialForm);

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

  const loadDepartments = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const response = await api.get("/departments");

      const data = response.data;

      const departmentList =
        data?.departments ||
        data?.data?.departments ||
        data?.data ||
        [];

      if (!Array.isArray(departmentList)) {
        throw new Error(
          "Invalid department response received from server."
        );
      }

      setDepartments(departmentList);

    } catch (error) {
      console.error(
        "Department loading error:",
        error
      );

      setErrorMessage(
        getErrorMessage(
          error,
          "Failed to load departments."
        )
      );

    } finally {
      setLoading(false);
    }
  }, []);

  // ========================================
  // INITIAL LOAD
  // ========================================

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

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
    setForm(initialForm);

    setEditingId(null);

    setErrorMessage("");
    setSuccessMessage("");

    setShowForm(true);
  };

  // ========================================
  // HANDLE INPUT CHANGE
  // ========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));

    setErrorMessage("");
  };

  // ========================================
  // CREATE / UPDATE DEPARTMENT
  // ========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving) return;

    setErrorMessage("");
    setSuccessMessage("");

    const normalizedName =
      form.departmentName.trim();

    const normalizedCode =
      form.departmentCode.trim().toUpperCase();

    // ========================================
    // VALIDATE DEPARTMENT NAME
    // ========================================

    if (normalizedName.length < 2) {
      setErrorMessage(
        "Department name must contain at least 2 characters."
      );

      return;
    }

    if (normalizedName.length > 100) {
      setErrorMessage(
        "Department name cannot exceed 100 characters."
      );

      return;
    }

    // ========================================
    // VALIDATE DEPARTMENT CODE
    // ========================================

    if (
      !editingId &&
      !/^[A-Z0-9_-]{2,20}$/.test(normalizedCode)
    ) {
      setErrorMessage(
        "Department code must contain 2 to 20 letters, numbers, underscores or hyphens."
      );

      return;
    }

    try {
      setSaving(true);

      if (editingId) {

        // ========================================
        // UPDATE DEPARTMENT
        // ========================================

        await api.put(
          `/departments/${editingId}`,
          {
            departmentName: normalizedName
          }
        );

        setSuccessMessage(
          "Department updated successfully."
        );

      } else {

        // ========================================
        // CREATE DEPARTMENT
        // ========================================

        await api.post(
          "/departments",
          {
            departmentName: normalizedName,
            departmentCode: normalizedCode
          }
        );

        setSuccessMessage(
          "Department created successfully."
        );
      }

      // ========================================
      // RESET FORM
      // ========================================

      setForm(initialForm);

      setEditingId(null);

      setShowForm(false);

      // ========================================
      // REFRESH DATA
      // ========================================

      await loadDepartments();

    } catch (error) {
      console.error(
        "Department save error:",
        error
      );

      setErrorMessage(
        getErrorMessage(
          error,
          "Department operation failed."
        )
      );

    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // EDIT DEPARTMENT
  // ========================================

  const handleEdit = (department) => {
    if (!department?._id) return;

    setEditingId(department._id);

    setForm({
      departmentName: department.departmentName || "",
      departmentCode: department.departmentCode || ""
    });

    setErrorMessage("");
    setSuccessMessage("");

    setShowForm(true);
  };

  // ========================================
  // DEACTIVATE DEPARTMENT
  // ========================================

  const handleDeactivate = async (department) => {
    if (!department?._id || actionLoading) return;

    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${department.departmentName}?\n\nExisting students, teachers, courses and historical records will be preserved.`
    );

    if (!confirmed) return;

    try {
      setActionLoading(department._id);

      setErrorMessage("");
      setSuccessMessage("");

      await api.patch(
        `/departments/${department._id}/deactivate`
      );

      setSuccessMessage(
        `${department.departmentName} deactivated successfully.`
      );

      await loadDepartments();

    } catch (error) {
      console.error(
        "Department deactivate error:",
        error
      );

      setErrorMessage(
        getErrorMessage(
          error,
          "Failed to deactivate department."
        )
      );

    } finally {
      setActionLoading(null);
    }
  };

  // ========================================
  // ACTIVATE DEPARTMENT
  // ========================================

  const handleActivate = async (department) => {
    if (!department?._id || actionLoading) return;

    const confirmed = window.confirm(
      `Do you want to activate ${department.departmentName} again?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(department._id);

      setErrorMessage("");
      setSuccessMessage("");

      await api.patch(
        `/departments/${department._id}/activate`
      );

      setSuccessMessage(
        `${department.departmentName} activated successfully.`
      );

      await loadDepartments();

    } catch (error) {
      console.error(
        "Department activate error:",
        error
      );

      setErrorMessage(
        getErrorMessage(
          error,
          "Failed to activate department."
        )
      );

    } finally {
      setActionLoading(null);
    }
  };

  // ========================================
  // SEARCH & STATUS FILTER
  // ========================================

  const filteredDepartments = useMemo(() => {
    const searchText = search
      .trim()
      .toLowerCase();

    return departments.filter((department) => {

      const departmentName =
        department.departmentName?.toLowerCase() || "";

      const departmentCode =
        department.departmentCode?.toLowerCase() || "";

      const matchesSearch =
        departmentName.includes(searchText) ||
        departmentCode.includes(searchText);

      const matchesStatus =
        statusFilter === "all" ||
        (
          statusFilter === "active" &&
          department.isActive === true
        ) ||
        (
          statusFilter === "inactive" &&
          department.isActive === false
        );

      return matchesSearch && matchesStatus;
    });
  }, [departments, search, statusFilter]);

  // ========================================
  // STATISTICS
  // ========================================

  const totalDepartments = departments.length;

  const activeDepartments = departments.filter(
    (department) => department.isActive === true
  ).length;

  const inactiveDepartments =
    departments.filter(
      (department) => department.isActive === false
    ).length;

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="department-page">

      {/* ==================================
          HEADER
      ================================== */}

      <div className="department-header">

        <div>
          <h1>Department Management</h1>

          <p>
            Manage CSTU university departments
          </p>
        </div>

        <div className="department-header-actions">

          <button
            type="button"
            className="department-refresh-btn"
            onClick={loadDepartments}
            disabled={loading || saving || !!actionLoading}
          >

            <RefreshCw
              size={17}
              className={
                loading
                  ? "department-spinning"
                  : ""
              }
            />

            Refresh

          </button>

          <button
            type="button"
            className="department-add-btn"
            onClick={openCreateForm}
            disabled={saving || !!actionLoading}
          >

            <Plus size={18} />

            Add Department

          </button>

        </div>

      </div>

      {/* ==================================
          ALERT MESSAGES
      ================================== */}

      {errorMessage && (

        <div
          className="department-alert department-alert-error"
          role="alert"
        >

          <XCircle size={19} />

          <span>{errorMessage}</span>

          <button
            type="button"
            onClick={() => setErrorMessage("")}
            aria-label="Close error message"
          >
            <X size={17} />
          </button>

        </div>

      )}

      {successMessage && (

        <div
          className="department-alert department-alert-success"
          role="status"
        >

          <CheckCircle size={19} />

          <span>{successMessage}</span>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            aria-label="Close success message"
          >
            <X size={17} />
          </button>

        </div>

      )}

      {/* ==================================
          STATISTICS
      ================================== */}

      <div className="department-stats">

        <div className="department-stat-card">

          <div className="department-stat-icon">
            <Building2 size={25} />
          </div>

          <div>
            <span>Total Departments</span>

            <h2>{totalDepartments}</h2>
          </div>

        </div>

        <div className="department-stat-card">

          <div className="department-stat-icon active-icon">
            <CheckCircle size={25} />
          </div>

          <div>
            <span>Active Departments</span>

            <h2>{activeDepartments}</h2>
          </div>

        </div>

        <div className="department-stat-card">

          <div className="department-stat-icon inactive-icon">
            <XCircle size={25} />
          </div>

          <div>
            <span>Inactive Departments</span>

            <h2>{inactiveDepartments}</h2>
          </div>

        </div>

        <div className="department-stat-card">

          <div className="department-stat-icon total-icon">
            <Layers size={25} />
          </div>

          <div>
            <span>Showing Results</span>

            <h2>{filteredDepartments.length}</h2>
          </div>

        </div>

      </div>

      {/* ==================================
          TOOLBAR
      ================================== */}

      <div className="department-toolbar">

        <div className="department-search">

          <Search size={19} />

          <input
            type="text"
            placeholder="Search department name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search departments"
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

        <div className="department-filter">

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter department status"
          >

            <option value="all">
              All Departments
            </option>

            <option value="active">
              Active Only
            </option>

            <option value="inactive">
              Inactive Only
            </option>

          </select>

        </div>

      </div>

      {/* ==================================
          CREATE / EDIT MODAL
      ================================== */}

      {showForm && (

        <div
          className="department-modal"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !saving
            ) {
              resetForm();
            }
          }}
        >

          <form
            className="department-modal-form"
            onSubmit={handleSubmit}
          >

            {/* MODAL HEADER */}

            <div className="department-modal-header">

              <div>

                <h2>
                  {editingId
                    ? "Edit Department"
                    : "Add New Department"}
                </h2>

                <p>
                  {editingId
                    ? "Update department information."
                    : "Create a new university department."}
                </p>

              </div>

              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="department-modal-close"
                aria-label="Close modal"
              >
                <X size={21} />
              </button>

            </div>

            {/* DEPARTMENT NAME */}

            <div className="department-form-group">

              <label htmlFor="departmentName">
                Department Name
                <span>*</span>
              </label>

              <input
                id="departmentName"
                type="text"
                name="departmentName"
                value={form.departmentName}
                onChange={handleChange}
                placeholder="Information and Communication Technology"
                minLength={2}
                maxLength={100}
                required
                disabled={saving}
              />

            </div>

            {/* DEPARTMENT CODE */}

            <div className="department-form-group">

              <label htmlFor="departmentCode">
                Department Code
                <span>*</span>
              </label>

              <input
                id="departmentCode"
                type="text"
                name="departmentCode"
                value={form.departmentCode}
                onChange={handleChange}
                placeholder="ICT"
                minLength={2}
                maxLength={20}
                pattern="[A-Za-z0-9_-]+"
                required
                disabled={Boolean(editingId) || saving}
              />

              {editingId ? (

                <small>
                  Department code cannot be changed after creation.
                </small>

              ) : (

                <small>
                  Example: ICT, CSE, BBA, EEE
                </small>

              )}

            </div>

            {/* MODAL ERROR */}

            {errorMessage && (

              <div
                className="department-alert department-alert-error"
                role="alert"
              >
                <XCircle size={17} />

                <span>{errorMessage}</span>

              </div>

            )}

            {/* FORM ACTIONS */}

            <div className="department-form-actions">

              <button
                type="button"
                className="department-cancel-btn"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="department-save-btn"
                disabled={saving}
              >

                {saving
                  ? "Please wait..."
                  : editingId
                    ? "Update Department"
                    : "Save Department"}

              </button>

            </div>

          </form>

        </div>

      )}

      {/* ==================================
          DEPARTMENT TABLE
      ================================== */}

      <div className="department-table-card">

        <div className="department-table-header">

          <div>

            <h3>All Departments</h3>

            <p>
              {filteredDepartments.length} department(s) found
            </p>

          </div>

        </div>

        {loading ? (

          <div className="department-loading">

            <RefreshCw
              size={25}
              className="department-spinning"
            />

            <p>Loading departments...</p>

          </div>

        ) : (

          <div className="department-table-wrapper">

            <table>

              <thead>

                <tr>
                  <th>#</th>
                  <th>Department Name</th>
                  <th>Department Code</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>

              </thead>

              <tbody>

                {filteredDepartments.map(
                  (department, index) => (

                    <tr key={department._id}>

                      <td>{index + 1}</td>

                      <td>

                        <div className="department-name-cell">

                          <div className="department-table-icon">
                            <Building2 size={19} />
                          </div>

                          <strong>
                            {department.departmentName}
                          </strong>

                        </div>

                      </td>

                      <td>

                        <span className="department-code">
                          {department.departmentCode}
                        </span>

                      </td>

                      <td>

                        <span
                          className={`department-status ${
                            department.isActive
                              ? "status-active"
                              : "status-inactive"
                          }`}
                        >

                          {department.isActive ? (

                            <>
                              <CheckCircle size={14} />
                              Active
                            </>

                          ) : (

                            <>
                              <XCircle size={14} />
                              Inactive
                            </>

                          )}

                        </span>

                      </td>

                      <td>

                        <div className="department-actions">

                          {/* EDIT */}

                          <button
                            type="button"
                            className="department-edit-btn"
                            title="Edit Department"
                            aria-label={`Edit ${department.departmentName}`}
                            onClick={() => handleEdit(department)}
                            disabled={
                              !!actionLoading ||
                              saving
                            }
                          >

                            <Edit size={17} />

                          </button>

                          {/* DEACTIVATE */}

                          {department.isActive ? (

                            <button
                              type="button"
                              className="department-delete-btn"
                              title="Deactivate Department"
                              aria-label={`Deactivate ${department.departmentName}`}
                              onClick={() =>
                                handleDeactivate(department)
                              }
                              disabled={
                                !!actionLoading ||
                                saving
                              }
                            >

                              {actionLoading === department._id ? (

                                <RefreshCw
                                  size={17}
                                  className="department-spinning"
                                />

                              ) : (

                                <PowerOff size={17} />

                              )}

                            </button>

                          ) : (

                            /* ACTIVATE */

                            <button
                              type="button"
                              className="department-activate-btn"
                              title="Activate Department"
                              aria-label={`Activate ${department.departmentName}`}
                              onClick={() =>
                                handleActivate(department)
                              }
                              disabled={
                                !!actionLoading ||
                                saving
                              }
                            >

                              {actionLoading === department._id ? (

                                <RefreshCw
                                  size={17}
                                  className="department-spinning"
                                />

                              ) : (

                                <Power size={17} />

                              )}

                            </button>

                          )}

                        </div>

                      </td>

                    </tr>

                  )
                )}

                {/* EMPTY STATE */}

                {filteredDepartments.length === 0 && (

                  <tr>

                    <td colSpan="5">

                      <div className="department-empty">

                        <Building2 size={35} />

                        <h3>
                          No Departments Found
                        </h3>

                        <p>
                          Try changing your search or status filter.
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