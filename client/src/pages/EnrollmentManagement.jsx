import { useEffect, useState } from "react";
import axios from "axios";
import {
  UserPlus,
  Users,
  Search,
  RefreshCw,
  Trash2,
  BookOpen
} from "lucide-react";

import "./EnrollmentManagement.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function EnrollmentManagement() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);

  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const headers = {
    Authorization: `Bearer ${localStorage.getItem("token")}`
  };

  const fetchData = async () => {
    try {
      setLoading(true);

      const [studentRes, courseRes, enrollmentRes] =
        await Promise.all([
          axios.get(`${API}/students`, { headers }),
          axios.get(`${API}/courses`, { headers }),
          axios.get(`${API}/enrollments`, { headers })
        ]);

      setStudents(studentRes.data.students || []);

      setCourses(
        (courseRes.data.courses || []).filter(c => c.isActive)
      );

      setEnrollments(enrollmentRes.data.enrollments || []);

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to load enrollment data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleStudent = (id) => {
    setSelectedStudents(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    );
  };

  const selectAll = () => {
    const visibleIds = filteredStudents.map(s => s._id);

    const allSelected = visibleIds.every(
      id => selectedStudents.includes(id)
    );

    if (allSelected) {
      setSelectedStudents(previous =>
        previous.filter(id => !visibleIds.includes(id))
      );
    } else {
      setSelectedStudents(previous =>
        [...new Set([...previous, ...visibleIds])]
      );
    }
  };

  const handleBulkEnroll = async () => {
    if (!selectedCourse || selectedStudents.length === 0) {
      return alert("Select a course and at least one student.");
    }

    if (!window.confirm(
      `Enroll ${selectedStudents.length} students in this course?`
    )) return;

    try {
      const response = await axios.post(
        `${API}/enrollments/bulk`,
        {
          courseId: selectedCourse,
          studentIds: selectedStudents
        },
        { headers }
      );

      alert(
        `${response.data.enrolledOrActivated} students enrolled or activated.`
      );

      setSelectedStudents([]);
      fetchData();

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Bulk enrollment failed."
      );
    }
  };

  const removeEnrollment = async (id) => {
    if (!window.confirm("Remove this enrollment?")) return;

    try {
      await axios.delete(
        `${API}/enrollments/${id}`,
        { headers }
      );

      alert("Enrollment removed successfully.");
      fetchData();

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to remove enrollment."
      );
    }
  };

  const filteredStudents = students.filter(student => {
    const keyword = search.toLowerCase();

    return (
      student.fullName?.toLowerCase().includes(keyword) ||
      student.studentId?.toLowerCase().includes(keyword) ||
      student.department?.toLowerCase().includes(keyword)
    );
  });

  return (
    <div className="enrollment-page">

      <div className="enrollment-header">
        <div>
          <h1>Enrollment Management</h1>
          <p>Assign students to academic courses.</p>
        </div>

        <button onClick={fetchData}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="enrollment-stats">

        <div>
          <Users />
          <section>
            <h2>{students.length}</h2>
            <p>Total Students</p>
          </section>
        </div>

        <div>
          <BookOpen />
          <section>
            <h2>{courses.length}</h2>
            <p>Active Courses</p>
          </section>
        </div>

        <div>
          <UserPlus />
          <section>
            <h2>{enrollments.length}</h2>
            <p>Active Enrollments</p>
          </section>
        </div>

      </div>

      <div className="enrollment-panel">

        <h2>Bulk Student Enrollment</h2>

        <label>Select Course</label>

        <select
          value={selectedCourse}
          onChange={e => setSelectedCourse(e.target.value)}
        >
          <option value="">Choose Course</option>

          {courses.map(course => (
            <option key={course._id} value={course._id}>
              {course.courseCode} - {course.courseName}
            </option>
          ))}
        </select>

        <div className="enrollment-search">
          <Search size={18} />

          <input
            placeholder="Search student by name or ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="enrollment-select-all">
          <label>
            <input
              type="checkbox"
              checked={
                filteredStudents.length > 0 &&
                filteredStudents.every(s =>
                  selectedStudents.includes(s._id)
                )
              }
              onChange={selectAll}
            />
            Select All Visible Students
          </label>

          <span>{selectedStudents.length} Selected</span>
        </div>

        <div className="enrollment-student-list">

          {filteredStudents.map(student => (
            <label
              key={student._id}
              className="enrollment-student"
            >
              <input
                type="checkbox"
                checked={selectedStudents.includes(student._id)}
                onChange={() => toggleStudent(student._id)}
              />

              <div>
                <strong>{student.fullName}</strong>
                <small>
                  {student.studentId} · {student.department}
                </small>
              </div>
            </label>
          ))}

          {!loading && filteredStudents.length === 0 && (
            <p>No students found.</p>
          )}

        </div>

        <button
          className="bulk-enroll-btn"
          onClick={handleBulkEnroll}
          disabled={!selectedCourse || selectedStudents.length === 0}
        >
          <UserPlus size={18} />
          Enroll Selected Students
        </button>

      </div>

      <div className="enrollment-panel">
        <h2>Current Enrollments</h2>

        <div className="enrollment-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Student ID</th>
                <th>Course</th>
                <th>Department</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {enrollments.map(item => (
                <tr key={item._id}>
                  <td>{item.student?.fullName}</td>
                  <td>{item.student?.studentId}</td>
                  <td>
                    {item.course?.courseCode} - {item.course?.courseName}
                  </td>
                  <td>{item.student?.department}</td>
                  <td>
                    <button
                      className="enrollment-delete-btn"
                      onClick={() => removeEnrollment(item._id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}

              {enrollments.length === 0 && (
                <tr>
                  <td colSpan="5">No enrollments available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

export default EnrollmentManagement;