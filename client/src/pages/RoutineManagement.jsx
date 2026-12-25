import { useEffect, useState } from "react";
import {
  CalendarDays,
  Plus,
  Search,
  Edit,
  Trash2,
  RefreshCw,
  X,
  Clock,
  MapPin,
  GraduationCap
} from "lucide-react";

import api from "../services/api";
import "./RoutineManagement.css";

const DAYS = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday"
];

const initialForm = {
  course: "",
  teacher: "",
  department: "",
  batch: "",
  semester: "",
  dayOfWeek: "Saturday",
  startTime: "",
  endTime: "",
  room: ""
};

export default function RoutineManagement() {
  const [routines, setRoutines] = useState([]);
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);

  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const [filters, setFilters] = useState({
    department: "",
    batch: "",
    semester: "",
    day: ""
  });

  const loadData = async () => {
    try {
      setLoading(true);

      const [routineRes, courseRes, teacherRes] =
        await Promise.all([
          api.get("/routines"),
          api.get("/courses"),
          api.get("/teachers")
        ]);

      setRoutines(routineRes.data.routines || []);
      setCourses(courseRes.data.courses || []);
      setTeachers(teacherRes.data.teachers || []);

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to load routine data. Check API."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await api.put(`/routines/${editingId}`, form);
        alert("Routine updated successfully");
      } else {
        await api.post("/routines", form);
        alert("Routine created successfully");
      }

      resetForm();
      loadData();

    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to save routine"
      );
    }
  };

  const handleEdit = (routine) => {
    setForm({
      course: routine.course?._id || routine.course,
      teacher: routine.teacher?._id || routine.teacher,
      department: routine.department,
      batch: routine.batch,
      semester: routine.semester,
      dayOfWeek: routine.dayOfWeek,
      startTime: routine.startTime,
      endTime: routine.endTime,
      room: routine.room
    });

    setEditingId(routine._id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to deactivate this routine?")) {
      return;
    }

    try {
      await api.delete(`/routines/${id}`);
      alert("Routine deleted successfully");
      loadData();
    } catch (error) {
      alert(error.response?.data?.message || "Delete failed");
    }
  };

  const filteredRoutines = routines.filter((routine) => {
    const courseName =
      routine.course?.courseName || routine.course?.courseCode || "";

    const teacherName =
      routine.teacher?.user?.fullName ||
      routine.teacher?.teacherId || "";

    const text = [
      courseName,
      teacherName,
      routine.department,
      routine.batch,
      routine.room
    ].join(" ").toLowerCase();

    return (
      text.includes(search.toLowerCase()) &&
      (!filters.department ||
        routine.department === filters.department) &&
      (!filters.batch || routine.batch === filters.batch) &&
      (!filters.semester || routine.semester === filters.semester) &&
      (!filters.day || routine.dayOfWeek === filters.day)
    );
  });

  const getTeacherName = (teacher) =>
    teacher?.user?.fullName || teacher?.teacherId || "Teacher";

  const getCourseName = (course) =>
    course?.courseCode || course?.courseName || "Course";

  const uniqueValues = (field) => [
    ...new Set(routines.map((r) => r[field]).filter(Boolean))
  ];

  return (
    <div className="routine-page">

      {/* HEADER */}

      <div className="routine-header">
        <div>
          <h1>Class Routine Management</h1>
          <p>Manage university weekly class schedules</p>
        </div>

        <button
          className="routine-add-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add New Routine
        </button>
      </div>

      {/* STATS */}

      <div className="routine-stats">

        <div className="routine-stat">
          <CalendarDays />
          <div>
            <span>Total Classes</span>
            <h2>{routines.length}</h2>
          </div>
        </div>

        <div className="routine-stat">
          <GraduationCap />
          <div>
            <span>Courses</span>
            <h2>{courses.length}</h2>
          </div>
        </div>

        <div className="routine-stat">
          <Clock />
          <div>
            <span>Teachers</span>
            <h2>{teachers.length}</h2>
          </div>
        </div>

        <div className="routine-stat">
          <MapPin />
          <div>
            <span>Departments</span>
            <h2>{uniqueValues("department").length}</h2>
          </div>
        </div>

      </div>

      {/* FILTERS */}

      <div className="routine-filters">

        <div className="routine-search">
          <Search size={18} />
          <input
            placeholder="Search course, teacher, room..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={filters.department}
          onChange={(e) =>
            setFilters({ ...filters, department: e.target.value })
          }
        >
          <option value="">All Departments</option>
          {uniqueValues("department").map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          value={filters.batch}
          onChange={(e) =>
            setFilters({ ...filters, batch: e.target.value })
          }
        >
          <option value="">All Batches</option>
          {uniqueValues("batch").map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          value={filters.semester}
          onChange={(e) =>
            setFilters({ ...filters, semester: e.target.value })
          }
        >
          <option value="">All Semesters</option>
          {uniqueValues("semester").map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          value={filters.day}
          onChange={(e) =>
            setFilters({ ...filters, day: e.target.value })
          }
        >
          <option value="">All Days</option>
          {DAYS.map((day) => (
            <option key={day}>{day}</option>
          ))}
        </select>

        <button onClick={loadData} className="routine-refresh">
          <RefreshCw size={17} />
        </button>

      </div>

      {/* FORM MODAL */}

      {showForm && (
        <div className="routine-modal">

          <form onSubmit={handleSubmit}>

            <div className="routine-modal-header">
              <h2>
                {editingId ? "Edit Class Routine" : "Create Class Routine"}
              </h2>

              <button type="button" onClick={resetForm}>
                <X />
              </button>
            </div>

            <div className="routine-form-grid">

              <div>
                <label>Course</label>
                <select
                  required
                  value={form.course}
                  onChange={(e) =>
                    setForm({ ...form, course: e.target.value })
                  }
                >
                  <option value="">Select Course</option>

                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>
                      {getCourseName(course)} - {course.courseName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Teacher</label>
                <select
                  required
                  value={form.teacher}
                  onChange={(e) =>
                    setForm({ ...form, teacher: e.target.value })
                  }
                >
                  <option value="">Select Teacher</option>

                  {teachers.map((teacher) => (
                    <option key={teacher._id} value={teacher._id}>
                      {getTeacherName(teacher)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Department</label>
                <input
                  required
                  placeholder="ICT"
                  value={form.department}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value })
                  }
                />
              </div>

              <div>
                <label>Batch</label>
                <input
                  required
                  placeholder="2023-2024"
                  value={form.batch}
                  onChange={(e) =>
                    setForm({ ...form, batch: e.target.value })
                  }
                />
              </div>

              <div>
                <label>Semester</label>
                <input
                  required
                  placeholder="2nd Year 2nd Semester"
                  value={form.semester}
                  onChange={(e) =>
                    setForm({ ...form, semester: e.target.value })
                  }
                />
              </div>

              <div>
                <label>Day</label>
                <select
                  value={form.dayOfWeek}
                  onChange={(e) =>
                    setForm({ ...form, dayOfWeek: e.target.value })
                  }
                >
                  {DAYS.map((day) => (
                    <option key={day}>{day}</option>
                  ))}
                </select>
              </div>

              <div>
                <label>Start Time</label>
                <input
                  type="time"
                  required
                  value={form.startTime}
                  onChange={(e) =>
                    setForm({ ...form, startTime: e.target.value })
                  }
                />
              </div>

              <div>
                <label>End Time</label>
                <input
                  type="time"
                  required
                  value={form.endTime}
                  onChange={(e) =>
                    setForm({ ...form, endTime: e.target.value })
                  }
                />
              </div>

              <div className="routine-full-width">
                <label>Classroom</label>
                <input
                  required
                  placeholder="Room 301"
                  value={form.room}
                  onChange={(e) =>
                    setForm({ ...form, room: e.target.value })
                  }
                />
              </div>

            </div>

            <div className="routine-form-actions">
              <button type="button" onClick={resetForm}>
                Cancel
              </button>

              <button type="submit">
                {editingId ? "Update Routine" : "Save Routine"}
              </button>
            </div>

          </form>
        </div>
      )}

      {/* WEEKLY ROUTINE */}

      <div className="routine-table-card">

        <div className="routine-table-heading">
          <div>
            <h2>Weekly Class Schedule</h2>
            <p>Complete weekly routine overview</p>
          </div>

          <span>{filteredRoutines.length} Classes</span>
        </div>

        {loading ? (
          <p>Loading routines...</p>
        ) : (

          <div className="routine-table-wrapper">

            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Course</th>
                  <th>Teacher</th>
                  <th>Department</th>
                  <th>Batch</th>
                  <th>Room</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {filteredRoutines.map((routine) => (

                  <tr key={routine._id}>

                    <td>
                      <strong>{routine.dayOfWeek}</strong>
                    </td>

                    <td>
                      {routine.startTime} - {routine.endTime}
                    </td>

                    <td>
                      {getCourseName(routine.course)}
                    </td>

                    <td>
                      {getTeacherName(routine.teacher)}
                    </td>

                    <td>{routine.department}</td>

                    <td>{routine.batch}</td>

                    <td>{routine.room}</td>

                    <td>
                      <div className="routine-actions">

                        <button
                          onClick={() => handleEdit(routine)}
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>

                        <button
                          onClick={() => handleDelete(routine._id)}
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>

                      </div>
                    </td>

                  </tr>

                ))}

                {filteredRoutines.length === 0 && (
                  <tr>
                    <td colSpan="8" className="routine-empty">
                      No class routines found.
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