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
  GraduationCap
} from "lucide-react";

import "./StudentManagement.css";

const API_URL = "https://cstu-smart-attendance.onrender.com/api/students";

const departments = ["ICT", "CSE", "EEE", "BBA", "English"];

const initialForm = {
  studentId: "",
  fullName: "",
  email: "",
  phone: "",
  department: "ICT",
  batch: "",
  semester: "",
  session: "",
  password: ""
};

function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const token = localStorage.getItem("token");

  const headers = {
    Authorization: `Bearer ${token}`
  };

  // FETCH STUDENTS
  const fetchStudents = async () => {
    try {
      setLoading(true);

      const response = await axios.get(API_URL, { headers });

      setStudents(response.data.students || []);
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to load students"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  // INPUT CHANGE
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // OPEN ADD MODAL
  const openAddModal = () => {
    setEditingId(null);
    setForm(initialForm);
    setShowModal(true);
  };

  // OPEN EDIT MODAL
  const openEditModal = (student) => {
    setEditingId(student._id);

    setForm({
      studentId: student.studentId || "",
      fullName: student.fullName || "",
      email: student.email || "",
      phone: student.phone || "",
      department: student.department || "ICT",
      batch: student.batch || "",
      semester: student.semester || "",
      session: student.session || "",
      password: ""
    });

    setShowModal(true);
  };

  // SAVE STUDENT
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        const {
          fullName,
          phone,
          department,
          batch,
          semester,
          session
        } = form;

        await axios.put(
          `${API_URL}/${editingId}`,
          {
            fullName,
            phone,
            department,
            batch,
            semester,
            session
          },
          { headers }
        );

        alert("Student updated successfully!");
      } else {
        await axios.post(API_URL, form, { headers });

        alert("Student created successfully!");
      }

      setShowModal(false);
      setForm(initialForm);
      setEditingId(null);

      fetchStudents();

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Something went wrong"
      );
    }
  };

  // DELETE STUDENT
  const deleteStudent = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this student?"
    );

    if (!confirmDelete) return;

    try {
      await axios.delete(`${API_URL}/${id}`, { headers });

      alert("Student deleted successfully!");

      fetchStudents();

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to delete student"
      );
    }
  };

  // SEARCH
  const filteredStudents = students.filter((student) => {
    const keyword = search.toLowerCase();

    return (
      student.fullName?.toLowerCase().includes(keyword) ||
      student.studentId?.toLowerCase().includes(keyword) ||
      student.email?.toLowerCase().includes(keyword) ||
      student.department?.toLowerCase().includes(keyword)
    );
  });

  return (
    <div className="student-page">

      {/* HEADER */}
      <div className="student-header">

        <div>
          <h1>Student Management</h1>
          <p>Manage all CSTU students from one place.</p>
        </div>

        <button
          className="add-student-btn"
          onClick={openAddModal}
        >
          <UserPlus size={18} />
          Add Student
        </button>

      </div>

      {/* STATISTICS */}
      <div className="student-stats">

        <div className="student-stat-card">
          <div className="stat-icon">
            <Users />
          </div>

          <div>
            <h3>{students.length}</h3>
            <p>Total Students</p>
          </div>
        </div>

        <div className="student-stat-card">
          <div className="stat-icon">
            <GraduationCap />
          </div>

          <div>
            <h3>{new Set(students.map(s => s.department)).size}</h3>
            <p>Departments</p>
          </div>
        </div>

      </div>

      {/* STUDENT TABLE */}
      <div className="student-table-container">

        <div className="table-top">

          <h2>All Students</h2>

          <div className="table-actions">

            <div className="student-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search student..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              className="refresh-btn"
              onClick={fetchStudents}
            >
              <RefreshCw size={17} />
            </button>

          </div>

        </div>

        <div className="table-responsive">

          <table className="student-table">

            <thead>
              <tr>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Batch</th>
                <th>Semester</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (

                <tr>
                  <td colSpan="7" className="empty-message">
                    Loading students...
                  </td>
                </tr>

              ) : filteredStudents.length === 0 ? (

                <tr>
                  <td colSpan="7" className="empty-message">
                    No students found.
                  </td>
                </tr>

              ) : (

                filteredStudents.map((student) => (

                  <tr key={student._id}>

                    <td>{student.studentId}</td>

                    <td className="student-name">
                      {student.fullName}
                    </td>

                    <td>{student.email}</td>

                    <td>
                      <span className="department-badge">
                        {student.department}
                      </span>
                    </td>

                    <td>{student.batch}</td>

                    <td>{student.semester}</td>

                    <td>

                      <div className="action-buttons">

                        <button
                          className="edit-btn"
                          onClick={() => openEditModal(student)}
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>

                        <button
                          className="delete-btn"
                          onClick={() => deleteStudent(student._id)}
                          title="Delete"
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

        <div className="table-footer">
          Showing {filteredStudents.length} of {students.length} students
        </div>

      </div>

      {/* ADD / EDIT MODAL */}
      {showModal && (

        <div className="student-modal-overlay">

          <div className="student-modal">

            <div className="modal-header">

              <div>
                <h2>
                  {editingId ? "Edit Student" : "Add New Student"}
                </h2>

                <p>Enter student information below.</p>
              </div>

              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                <X />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              <div className="student-form-grid">

                <div className="form-group">
                  <label>Student ID *</label>

                  <input
                    name="studentId"
                    value={form.studentId}
                    onChange={handleChange}
                    disabled={!!editingId}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Full Name *</label>

                  <input
                    name="fullName"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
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

                <div className="form-group">
                  <label>Phone</label>

                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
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

                <div className="form-group">
                  <label>Batch *</label>

                  <input
                    name="batch"
                    value={form.batch}
                    onChange={handleChange}
                    placeholder="Example: 2023-2024"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Semester</label>

                  <input
                    name="semester"
                    value={form.semester}
                    onChange={handleChange}
                    placeholder="Example: 2nd Year 2nd Semester"
                  />
                </div>

                <div className="form-group">
                  <label>Session</label>

                  <input
                    name="session"
                    value={form.session}
                    onChange={handleChange}
                    placeholder="2023-2024"
                  />
                </div>

                {!editingId && (

                  <div className="form-group full-width">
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

              <div className="modal-footer">

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-student-btn"
                >
                  {editingId ? "Update Student" : "Create Student"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default StudentManagement;