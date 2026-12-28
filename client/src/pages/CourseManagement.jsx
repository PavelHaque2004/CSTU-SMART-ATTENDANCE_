import { useEffect, useState } from "react";
import axios from "axios";

import {
  Plus,
  Search,
  Edit,
  BookOpen,
  Power,
  RefreshCw,
  X,
  GraduationCap
} from "lucide-react";

import "./CourseManagement.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

const emptyForm = {
  courseCode: "",
  courseName: "",
  department: "",
  year: "",
  semester: "",
  batch: "",
  session: "",
  credit: "",
  contactHours: "",
  courseType: "",
  teacher: ""
};

function CourseManagement() {

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [courseCatalog, setCourseCatalog] = useState([]);

  const [form, setForm] = useState(emptyForm);

  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const token = localStorage.getItem("token");

  const config = {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };

  // =====================================
  // LOAD COURSES, TEACHERS AND CATALOG
  // =====================================

  const loadData = async () => {

    try {

      setLoading(true);

      const [
        courseRes,
        teacherRes,
        catalogRes
      ] = await Promise.all([

        axios.get(`${API}/courses`, config),

        axios.get(`${API}/teachers`, config),

        axios.get(`${API}/courses/catalog`, config)

      ]);

      setCourses(courseRes.data.courses || []);

      setTeachers(
        (teacherRes.data.teachers || []).filter(
          teacher => teacher.isActive
        )
      );

      setCourseCatalog(
        catalogRes.data.courses || []
      );

    } catch (error) {

      setMessage(
        error.response?.data?.message ||
        "Unable to load course information."
      );

    } finally {

      setLoading(false);

    }

  };

  useEffect(() => {
    loadData();
  }, []);

  // =====================================
  // FORM INPUT CHANGE
  // =====================================

  const handleChange = (e) => {

    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value
    }));

  };

  // =====================================
  // COURSE NAME SELECT
  // AUTO FILL ALL INFORMATION
  // =====================================

  const handleCourseSelect = (courseCode) => {

    const selected = courseCatalog.find(
      course => course.courseCode === courseCode
    );

    if (!selected) return;

    setForm(prev => ({

      ...prev,

      courseCode: selected.courseCode,

      courseName: selected.courseName,

      department: selected.department,

      year: String(selected.year),

      semester:
        typeof selected.semester === "number"
          ? `${selected.semester === 1 ? "1st" : "2nd"} Semester`
          : selected.semester,

      credit: String(selected.credit),

      contactHours: String(selected.contactHours),

      courseType: selected.courseType,

    }));

  };

  // =====================================
  // OPEN ADD FORM
  // =====================================

  const openAddForm = () => {

    setEditingId(null);

    setForm(emptyForm);

    setShowForm(true);

    setMessage("");

  };

  // =====================================
  // OPEN EDIT FORM
  // =====================================

  const openEditForm = (course) => {

    setEditingId(course._id);

    setForm({

      courseCode: course.courseCode || "",

      courseName: course.courseName || "",

      department: course.department || "",

      year: String(course.year || ""),

      semester: course.semester || "",

      batch: course.batch || "",

      session: course.session || "",

      credit: String(course.credit ?? ""),

      contactHours: String(course.contactHours ?? ""),

      courseType: course.courseType || "",

      teacher: course.teacher?._id || ""

    });

    setShowForm(true);

    setMessage("");

  };

  // =====================================
  // SAVE COURSE
  // =====================================

  const handleSubmit = async (e) => {

    e.preventDefault();

    if (!form.courseCode || !form.courseName) {

      setMessage("Please select a course from the syllabus.");

      return;

    }

    try {

      setLoading(true);

      const payload = {

        ...form,

        year: Number(form.year),

        credit: Number(form.credit),

        contactHours: Number(form.contactHours)

      };

      if (editingId) {

        await axios.put(

          `${API}/courses/${editingId}`,

          payload,

          config

        );

        setMessage("Course updated successfully.");

      } else {

        await axios.post(

          `${API}/courses`,

          payload,

          config

        );

        setMessage("Course created successfully.");

      }

      setShowForm(false);

      setForm(emptyForm);

      setEditingId(null);

      await loadData();

    } catch (error) {

      setMessage(

        error.response?.data?.message ||

        "Unable to save course."

      );

    } finally {

      setLoading(false);

    }

  };

  // =====================================
  // ACTIVATE / DEACTIVATE
  // =====================================

  const toggleCourse = async (course) => {

    const action = course.isActive
      ? "deactivate"
      : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this course?`
    );

    if (!confirmed) return;

    try {

      await axios.patch(

        `${API}/courses/${course._id}/${action}`,

        {},

        config

      );

      setMessage(`Course ${action}d successfully.`);

      await loadData();

    } catch (error) {

      setMessage(

        error.response?.data?.message ||

        "Course status update failed."

      );

    }

  };

  // =====================================
  // SEARCH
  // =====================================

  const filteredCourses = courses.filter(course => {

    const text = search.toLowerCase();

    return (

      course.courseCode?.toLowerCase().includes(text) ||

      course.courseName?.toLowerCase().includes(text) ||

      course.department?.toLowerCase().includes(text) ||

      course.batch?.toLowerCase().includes(text)

    );

  });

  const activeCourses = courses.filter(
    course => course.isActive
  ).length;

  // =====================================
  // AVAILABLE COURSE OPTIONS
  // =====================================

  const availableCatalog = courseCatalog.filter(course => {

    if (!editingId) return true;

    return true;

  });

  // =====================================
  // UI
  // =====================================

  return (

    <div className="course-page">

      {/* HEADER */}

      <div className="course-header">

        <div>

          <h1>Course Management</h1>

          <p>
            Manage CSTU academic courses and teacher assignments.
          </p>

        </div>

        <button
          className="course-add-btn"
          onClick={openAddForm}
        >

          <Plus size={18} />

          Add New Course

        </button>

      </div>

      {/* MESSAGE */}

      {message && (

        <div className="course-message">

          {message}

          <button onClick={() => setMessage("")}>
            <X size={16} />
          </button>

        </div>

      )}

      {/* STATISTICS */}

      <div className="course-stats">

        <div className="course-stat-card">

          <BookOpen />

          <div>

            <h3>{courses.length}</h3>

            <p>Total Courses</p>

          </div>

        </div>

        <div className="course-stat-card">

          <GraduationCap />

          <div>

            <h3>{activeCourses}</h3>

            <p>Active Courses</p>

          </div>

        </div>

        <div className="course-stat-card">

          <Power />

          <div>

            <h3>{courses.length - activeCourses}</h3>

            <p>Inactive Courses</p>

          </div>

        </div>

      </div>

      {/* SEARCH */}

      <div className="course-toolbar">

        <div className="course-search">

          <Search size={19} />

          <input
            type="text"
            placeholder="Search course code, name, department..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

        </div>

        <button
          className="course-refresh"
          onClick={loadData}
        >

          <RefreshCw size={17} />

          Refresh

        </button>

      </div>

      {/* COURSE TABLE */}

      <div className="course-table-wrapper">

        <table className="course-table">

          <thead>

            <tr>

              <th>Course Code</th>

              <th>Course Name</th>

              <th>Department</th>

              <th>Semester</th>

              <th>Batch</th>

              <th>Credit</th>

              <th>Assigned Teacher</th>

              <th>Status</th>

              <th>Actions</th>

            </tr>

          </thead>

          <tbody>

            {loading && courses.length === 0 ? (

              <tr>
                <td colSpan="9">Loading courses...</td>
              </tr>

            ) : filteredCourses.length === 0 ? (

              <tr>
                <td colSpan="9">No courses found.</td>
              </tr>

            ) : (

              filteredCourses.map(course => (

                <tr key={course._id}>

                  <td>
                    <strong>{course.courseCode}</strong>
                  </td>

                  <td>{course.courseName}</td>

                  <td>{course.department}</td>

                  <td>{course.semester}</td>

                  <td>{course.batch}</td>

                  <td>{course.credit}</td>

                  <td>
                    {course.teacher?.fullName || "Not Assigned"}
                  </td>

                  <td>

                    <span
                      className={
                        course.isActive
                          ? "course-status active"
                          : "course-status inactive"
                      }
                    >

                      {course.isActive ? "Active" : "Inactive"}

                    </span>

                  </td>

                  <td>

                    <div className="course-actions">

                      <button
                        className="course-edit-btn"
                        onClick={() => openEditForm(course)}
                        title="Edit"
                      >

                        <Edit size={16} />

                      </button>

                      <button
                        className="course-toggle-btn"
                        onClick={() => toggleCourse(course)}
                        title={course.isActive ? "Deactivate" : "Activate"}
                      >

                        <Power size={16} />

                      </button>

                    </div>

                  </td>

                </tr>

              ))

            )}

          </tbody>

        </table>

      </div>

      {/* ADD / EDIT MODAL */}

      {showForm && (

        <div className="course-modal-overlay">

          <div className="course-modal">

            <div className="course-modal-header">

              <div>

                <h2>
                  {editingId ? "Update Course" : "Create New Course"}
                </h2>

                <p>
                  Select a course from the official CSTU syllabus.
                </p>

              </div>

              <button onClick={() => setShowForm(false)}>
                <X />
              </button>

            </div>

            <form onSubmit={handleSubmit}>

              <div className="course-form-grid">

                {/* COURSE NAME */}

                <div className="course-field">

                  <label>Course Name *</label>

                  <select
                    value={form.courseCode}
                    onChange={e => handleCourseSelect(e.target.value)}
                    required
                  >

                    <option value="">
                      Select Course Name
                    </option>

                    {availableCatalog.map((course, index) => (

                      <option
                        key={`${course.courseCode}-${course.year}-${course.semester}-${index}`}
                        value={course.courseCode}
                      >

                        {course.courseName} ({course.courseCode})

                      </option>

                    ))}

                  </select>

                </div>

                {/* COURSE CODE */}

                <div className="course-field">

                  <label>Course Code</label>

                  <input
                    value={form.courseCode}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* DEPARTMENT */}

                <div className="course-field">

                  <label>Department</label>

                  <input
                    value={form.department}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* YEAR */}

                <div className="course-field">

                  <label>Year</label>

                  <input
                    value={
                      form.year
                        ? `${form.year}${form.year === "1" ? "st" : form.year === "2" ? "nd" : form.year === "3" ? "rd" : "th"} Year`
                        : ""
                    }
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* SEMESTER */}

                <div className="course-field">

                  <label>Semester</label>

                  <input
                    value={form.semester}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* CREDIT */}

                <div className="course-field">

                  <label>Credit</label>

                  <input
                    value={form.credit}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* CONTACT HOURS */}

                <div className="course-field">

                  <label>Contact Hours / Week</label>

                  <input
                    value={form.contactHours}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* COURSE TYPE */}

                <div className="course-field">

                  <label>Course Type</label>

                  <input
                    value={form.courseType}
                    readOnly
                    placeholder="Automatic"
                  />

                </div>

                {/* BATCH */}

                <div className="course-field">

                  <label>Batch *</label>

                  <input
                    name="batch"
                    value={form.batch}
                    onChange={handleChange}
                    placeholder="2023-2024"
                    required
                  />

                </div>

                {/* SESSION */}

                <div className="course-field">

                  <label>Session *</label>

                  <input
                    name="session"
                    value={form.session}
                    onChange={handleChange}
                    placeholder="2023-2024"
                    required
                  />

                </div>

                {/* TEACHER */}

                <div className="course-field">

                  <label>Assign Teacher</label>

                  <select
                    name="teacher"
                    value={form.teacher}
                    onChange={handleChange}
                  >

                    <option value="">
                      No Teacher Assigned
                    </option>

                    {teachers.map(teacher => (

                      <option
                        key={teacher._id}
                        value={teacher._id}
                      >

                        {teacher.fullName} ({teacher.teacherId})

                      </option>

                    ))}

                  </select>

                </div>

              </div>

              {/* ACTIONS */}

              <div className="course-form-actions">

                <button
                  type="button"
                  className="course-cancel-btn"
                  onClick={() => setShowForm(false)}
                >

                  Cancel

                </button>

                <button
                  type="submit"
                  className="course-submit-btn"
                  disabled={loading}
                >

                  {loading
                    ? "Saving..."
                    : editingId
                      ? "Update Course"
                      : "Create Course"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>

  );

}

export default CourseManagement;