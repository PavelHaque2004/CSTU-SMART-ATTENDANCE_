import { useEffect, useState } from "react";
import axios from "axios";

import {
  Users,
  UserPlus,
  Search,
  Edit,
  Trash2,
  RefreshCw,
  X,
  GraduationCap,
  KeyRound,
  Eye,
  EyeOff
} from "lucide-react";

import "./TeacherManagement.css";

const API_URL = "https://cstu-smart-attendance.onrender.com/api/teachers";

const initialForm = {
  teacherId: "",
  fullName: "",
  email: "",
  department: "ICT",
  designation: "",
  password: ""
};

const departments = ["ICT", "CSE", "EEE", "BBA", "English"];

function TeacherManagement() {
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // PASSWORD RESET STATES
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const headers = {
    Authorization: `Bearer ${localStorage.getItem("token")}`
  };

  // FETCH TEACHERS
  const fetchTeachers = async () => {
    try {
      setLoading(true);

      const response = await axios.get(API_URL, { headers });

      setTeachers(response.data.teachers || []);
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to load teachers"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  // HANDLE INPUT
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // ADD TEACHER MODAL
  const openAddModal = () => {
    setEditingId(null);
    setForm(initialForm);
    setShowModal(true);
  };

  // EDIT TEACHER MODAL
  const openEditModal = (teacher) => {
    setEditingId(teacher._id);

    setForm({
      teacherId: teacher.teacherId || "",
      fullName: teacher.fullName || "",
      email: teacher.email || "",
      department: teacher.department || "ICT",
      designation: teacher.designation || "",
      password: ""
    });

    setShowModal(true);
  };

  // SAVE TEACHER
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await axios.put(
          `${API_URL}/${editingId}`,
          {
            fullName: form.fullName,
            department: form.department,
            designation: form.designation
          },
          { headers }
        );

        alert("Teacher updated successfully!");
      } else {
        await axios.post(API_URL, form, { headers });

        alert("Teacher created successfully!");
      }

      setShowModal(false);
      setForm(initialForm);
      setEditingId(null);

      fetchTeachers();
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Something went wrong"
      );
    }
  };

  // OPEN RESET PASSWORD MODAL
  const openPasswordModal = (teacher) => {
    setSelectedTeacher(teacher);
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowPasswordModal(true);
  };

  // RESET TEACHER PASSWORD
  const handlePasswordReset = async (e) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      alert("Password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("Passwords do not match.");
      return;
    }

    try {
      setSavingPassword(true);

      const response = await axios.put(
        `${API_URL}/${selectedTeacher._id}/reset-password`,
        {
          password: newPassword
        },
        { headers }
      );

      alert(
        response.data.message ||
        "Teacher password reset successfully!"
      );

      setShowPasswordModal(false);
      setSelectedTeacher(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to reset teacher password"
      );
    } finally {
      setSavingPassword(false);
    }
  };

  // DELETE / DEACTIVATE TEACHER
  const deleteTeacher = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to deactivate this teacher account?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(`${API_URL}/${id}`, { headers });

      alert("Teacher account deactivated!");

      fetchTeachers();
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to deactivate teacher"
      );
    }
  };

  // SEARCH
  const filteredTeachers = teachers.filter((teacher) => {
    const keyword = search.toLowerCase();

    return (
      teacher.fullName?.toLowerCase().includes(keyword) ||
      teacher.teacherId?.toLowerCase().includes(keyword) ||
      teacher.email?.toLowerCase().includes(keyword) ||
      teacher.department?.toLowerCase().includes(keyword)
    );
  });

  return (
    <div className="teacher-page">

      {/* HEADER */}
      <div className="teacher-header">
        <div>
          <h1>Teacher Management</h1>
          <p>Manage CSTU teachers and their accounts.</p>
        </div>

        <button
          className="teacher-add-btn"
          onClick={openAddModal}
        >
          <UserPlus size={18} />
          Add Teacher
        </button>
      </div>

      {/* STATISTICS */}
      <div className="teacher-stats">
        <div className="teacher-stat-card">
          <div className="teacher-stat-icon">
            <Users />
          </div>

          <div>
            <h3>{teachers.length}</h3>
            <p>Total Teachers</p>
          </div>
        </div>

        <div className="teacher-stat-card">
          <div className="teacher-stat-icon">
            <GraduationCap />
          </div>

          <div>
            <h3>
              {new Set(
                teachers.map((t) => t.department)
              ).size}
            </h3>

            <p>Departments</p>
          </div>
        </div>
      </div>

      {/* TABLE */}
      <div className="teacher-table-container">
        <div className="teacher-table-top">
          <h2>All Teachers</h2>

          <div className="teacher-table-actions">
            <div className="teacher-search">
              <Search size={18} />

              <input
                placeholder="Search teacher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              className="teacher-refresh"
              onClick={fetchTeachers}
              disabled={loading}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        <div className="teacher-table-responsive">
          <table className="teacher-table">
            <thead>
              <tr>
                <th>Teacher ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="teacher-empty">
                    Loading teachers...
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="teacher-empty">
                    No teachers found.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => (
                  <tr key={teacher._id}>
                    <td>{teacher.teacherId}</td>

                    <td className="teacher-name">
                      {teacher.fullName}
                    </td>

                    <td>{teacher.email}</td>

                    <td>
                      <span className="teacher-dept">
                        {teacher.department}
                      </span>
                    </td>

                    <td>{teacher.designation}</td>

                    <td>
                      <span
                        className={
                          teacher.isActive === false
                            ? "teacher-inactive"
                            : "teacher-active"
                        }
                      >
                        {teacher.isActive === false
                          ? "Inactive"
                          : "Active"}
                      </span>
                    </td>

                    <td>
                      <div className="teacher-action-buttons">

                        <button
                          className="teacher-edit"
                          onClick={() => openEditModal(teacher)}
                          title="Edit Teacher"
                        >
                          <Edit size={16} />
                        </button>

                        <button
                          className="teacher-reset-password"
                          onClick={() => openPasswordModal(teacher)}
                          title="Reset Password"
                          disabled={teacher.isActive === false}
                        >
                          <KeyRound size={16} />
                        </button>

                        <button
                          className="teacher-delete"
                          onClick={() => deleteTeacher(teacher._id)}
                          title="Deactivate"
                          disabled={teacher.isActive === false}
                        >
                          <Trash2 size={16} />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="teacher-table-footer">
          Showing {filteredTeachers.length} of {teachers.length} teachers
        </div>
      </div>

      {/* ADD / EDIT MODAL */}
      {showModal && (
        <div className="teacher-modal-overlay">
          <div className="teacher-modal">
            <div className="teacher-modal-header">
              <div>
                <h2>
                  {editingId ? "Edit Teacher" : "Add New Teacher"}
                </h2>

                <p>Enter teacher information.</p>
              </div>

              <button
                className="teacher-modal-close"
                onClick={() => setShowModal(false)}
              >
                <X />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="teacher-form-grid">

                <div className="teacher-form-group">
                  <label>Teacher ID *</label>

                  <input
                    name="teacherId"
                    value={form.teacherId}
                    onChange={handleChange}
                    disabled={!!editingId}
                    required
                  />
                </div>

                <div className="teacher-form-group">
                  <label>Full Name *</label>

                  <input
                    name="fullName"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="teacher-form-group">
                  <label>Email *</label>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    disabled={!!editingId}
                    required
                  />
                </div>

                <div className="teacher-form-group">
                  <label>Department *</label>

                  <select
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    required
                  >
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="teacher-form-group">
                  <label>Designation *</label>

                  <input
                    name="designation"
                    value={form.designation}
                    onChange={handleChange}
                    placeholder="Example: Lecturer"
                    required
                  />
                </div>

                {!editingId && (
                  <div className="teacher-form-group full-width">
                    <label>Login Password *</label>

                    <input
                      type="password"
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      minLength="8"
                      required
                    />
                  </div>
                )}
              </div>

              <div className="teacher-modal-footer">
                <button
                  type="button"
                  className="teacher-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="teacher-save"
                >
                  {editingId ? "Update Teacher" : "Create Teacher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {showPasswordModal && selectedTeacher && (
        <div className="teacher-modal-overlay">
          <div className="teacher-modal teacher-password-modal">

            <div className="teacher-modal-header">
              <div>
                <h2>Reset Teacher Password</h2>

                <p>
                  {selectedTeacher.fullName} — {selectedTeacher.email}
                </p>
              </div>

              <button
                className="teacher-modal-close"
                onClick={() => setShowPasswordModal(false)}
                disabled={savingPassword}
              >
                <X />
              </button>
            </div>

            <form onSubmit={handlePasswordReset}>
              <div className="teacher-form-grid">

                <div className="teacher-form-group full-width">
                  <label>New Password *</label>

                  <div className="teacher-password-input">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      minLength="8"
                      autoComplete="new-password"
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="teacher-form-group full-width">
                  <label>Confirm New Password *</label>

                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    minLength="8"
                    autoComplete="new-password"
                    required
                  />
                </div>

              </div>

              <div className="teacher-modal-footer">
                <button
                  type="button"
                  className="teacher-cancel"
                  onClick={() => setShowPasswordModal(false)}
                  disabled={savingPassword}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="teacher-save"
                  disabled={savingPassword}
                >
                  {savingPassword ? "Updating..." : "Reset Password"}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default TeacherManagement;