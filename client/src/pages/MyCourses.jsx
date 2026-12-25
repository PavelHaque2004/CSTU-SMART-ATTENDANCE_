import { useEffect, useState } from "react";
import axios from "axios";
import { BookOpen, User, GraduationCap } from "lucide-react";

import "./MyCourses.css";

function MyCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await axios.get(
          "https://cstu-smart-attendance.onrender.com/api/enrollments/my",
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`
            }
          }
        );

        setCourses(response.data.courses || []);

      } catch (error) {
        alert(
          error.response?.data?.message ||
          "Unable to load your courses."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  if (loading) {
    return <div className="my-courses-page">Loading courses...</div>;
  }

  return (
    <div className="my-courses-page">

      <h1>My Enrolled Courses</h1>
      <p>All courses assigned to your student account.</p>

      <div className="my-courses-grid">

        {courses.map(course => (
          <div className="my-course-card" key={course._id}>

            <div className="my-course-icon">
              <BookOpen size={28} />
            </div>

            <span>{course.courseCode}</span>

            <h2>{course.courseName}</h2>

            <div className="my-course-info">
              <p>
                <GraduationCap size={17} />
                {course.department}
              </p>

              <p>
                <BookOpen size={17} />
                {course.credit} Credits
              </p>

              <p>
                <User size={17} />
                {course.teacher?.fullName || "Teacher not assigned"}
              </p>
            </div>

            <div className="my-course-semester">
              {course.semester}
            </div>

          </div>
        ))}

      </div>

      {courses.length === 0 && (
        <div className="no-courses">
          No enrolled courses found. Please contact your administrator.
        </div>
      )}

    </div>
  );
}

export default MyCourses;