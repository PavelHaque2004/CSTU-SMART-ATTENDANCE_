import { useEffect, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  Edit,
  Trash2,
  X,
  RefreshCw
} from "lucide-react";

import api from "../services/api";
import "./DepartmentManagement.css";

export default function DepartmentManagement() {
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    departmentName: "",
    departmentCode: "",
    description: ""
  });

  const loadDepartments = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/departments");
      setDepartments(data.departments || []);
    } catch (error) {
      alert(error.response?.data?.message || "Failed to load departments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const resetForm = () => {
    setForm({
      departmentName: "",
      departmentCode: "",
      description: ""
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await api.put(`/departments/${editingId}`, form);
        alert("Department updated successfully");
      } else {
        await api.post("/departments", form);
        alert("Department created successfully");
      }

      resetForm();
      loadDepartments();
    } catch (error) {
      alert(error.response?.data?.message || "Operation failed");
    }
  };

  const handleEdit = (department) => {
    setEditingId(department._id);

    setForm({
      departmentName: department.departmentName,
      departmentCode: department.departmentCode,
      description: department.description || ""
    });

    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Deactivate this department?")) return;

    try {
      await api.delete(`/departments/${id}`);
      loadDepartments();
    } catch (error) {
      alert(error.response?.data?.message || "Delete failed");
    }
  };

  const filteredDepartments = departments.filter((department) =>
    `${department.departmentName} ${department.departmentCode}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="department-page">

      <div className="department-header">
        <div>
          <h1>Department Management</h1>
          <p>Manage university departments</p>
        </div>

        <button onClick={() => setShowForm(true)}>
          <Plus size={18} />
          Add Department
        </button>
      </div>

      <div className="department-stats">
        <div>
          <Building2 size={25} />
          <span>Total Departments</span>
          <h2>{departments.length}</h2>
        </div>

        <div>
          <Building2 size={25} />
          <span>Active Departments</span>
          <h2>
            {departments.filter((d) => d.isActive).length}
          </h2>
        </div>
      </div>

      <div className="department-toolbar">
        <div className="department-search">
          <Search size={18} />
          <input
            placeholder="Search department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button onClick={loadDepartments}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {showForm && (
        <div className="department-modal">
          <form onSubmit={handleSubmit}>
            <div className="department-modal-header">
              <h2>
                {editingId ? "Edit Department" : "Add Department"}
              </h2>

              <button type="button" onClick={resetForm}>
                <X />
              </button>
            </div>

            <label>Department Name</label>
            <input
              required
              value={form.departmentName}
              onChange={(e) =>
                setForm({ ...form, departmentName: e.target.value })
              }
              placeholder="Information and Communication Technology"
            />

            <label>Department Code</label>
            <input
              required
              value={form.departmentCode}
              onChange={(e) =>
                setForm({ ...form, departmentCode: e.target.value })
              }
              placeholder="ICT"
            />

            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Department description"
            />

            <div className="department-form-actions">
              <button type="button" onClick={resetForm}>
                Cancel
              </button>

              <button type="submit">
                {editingId ? "Update" : "Save Department"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="department-table-card">
        <h3>All Departments</h3>

        {loading ? (
          <p>Loading departments...</p>
        ) : (
          <div className="department-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Code</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredDepartments.map((department) => (
                  <tr key={department._id}>
                    <td>{department.departmentName}</td>
                    <td>
                      <strong>{department.departmentCode}</strong>
                    </td>
                    <td>{department.description || "—"}</td>
                    <td>
                      <span className="department-status">
                        {department.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="department-actions">
                        <button onClick={() => handleEdit(department)}>
                          <Edit size={17} />
                        </button>

                        {department.isActive && (
                          <button
                            onClick={() => handleDelete(department._id)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredDepartments.length === 0 && (
                  <tr>
                    <td colSpan="5">No departments found.</td>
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