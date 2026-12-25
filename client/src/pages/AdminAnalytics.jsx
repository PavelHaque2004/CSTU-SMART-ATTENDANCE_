import { useEffect, useState } from "react";
import axios from "axios";

import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

import "./AdminAnalytics.css";

const API = "https://cstu-smart-attendance.onrender.com/api/analytics";

function AdminAnalytics() {
  const [stats, setStats] = useState({});
  const [daily, setDaily] = useState([]);
  const [courses, setCourses] = useState([]);
  const [lowAttendance, setLowAttendance] = useState([]);

  const [loading, setLoading] = useState(true);

  const headers = {
    Authorization: `Bearer ${localStorage.getItem("token")}`
  };

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const [dashboard, dailyData, courseData, lowData] =
          await Promise.all([
            axios.get(`${API}/dashboard`, { headers }),
            axios.get(`${API}/daily?days=7`, { headers }),
            axios.get(`${API}/courses`, { headers }),
            axios.get(`${API}/low-attendance`, { headers })
          ]);

        setStats(dashboard.data);
        setDaily(dailyData.data.data || []);
        setCourses(courseData.data.data || []);
        setLowAttendance(lowData.data.students || []);

      } catch (error) {
        alert(
          error.response?.data?.message ||
          "Unable to load analytics."
        );
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  const attendanceData = [
    { name: "Present", value: stats.present || 0 },
    { name: "Absent", value: stats.absent || 0 },
    { name: "Late", value: stats.late || 0 }
  ];

  if (loading) {
    return <div className="analytics-page">Loading analytics...</div>;
  }

  const cards = [
    {
      title: "Total Students",
      value: stats.totalStudents || 0,
      icon: <Users />
    },
    {
      title: "Total Teachers",
      value: stats.totalTeachers || 0,
      icon: <GraduationCap />
    },
    {
      title: "Active Courses",
      value: stats.totalCourses || 0,
      icon: <BookOpen />
    },
    {
      title: "Class Sessions",
      value: stats.totalSessions || 0,
      icon: <CalendarCheck />
    }
  ];

  return (
    <div className="analytics-page">

      <div className="analytics-header">
        <h1>Attendance Analytics</h1>
        <p>CSTU Smart Attendance Management System</p>
      </div>

      <div className="analytics-stats">
        {cards.map((card, index) => (
          <div className="analytics-card" key={index}>
            <div>{card.icon}</div>
            <section>
              <h2>{card.value}</h2>
              <p>{card.title}</p>
            </section>
          </div>
        ))}
      </div>

      <div className="analytics-summary">
        <h2>Overall Attendance</h2>
        <h1>{stats.attendancePercentage || 0}%</h1>

        <p>
          Present: {stats.present || 0} |
          Absent: {stats.absent || 0} |
          Late: {stats.late || 0}
        </p>
      </div>

      <div className="analytics-chart-grid">

        <div className="analytics-chart">
          <h2>Daily Attendance</h2>

          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="_id" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="present" name="Present" />
              <Bar dataKey="absent" name="Absent" />
              <Bar dataKey="late" name="Late" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="analytics-chart">
          <h2>Attendance Distribution</h2>

          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={attendanceData}
                dataKey="value"
                nameKey="name"
                outerRadius={95}
                label
              >
                {attendanceData.map((item, index) => (
                  <Cell key={index} />
                ))}
              </Pie>

              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

      </div>

      <div className="analytics-table">
        <h2>Low Attendance Students (Below 75%)</h2>

        <div className="analytics-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Name</th>
                <th>Department</th>
                <th>Present</th>
                <th>Total</th>
                <th>Percentage</th>
              </tr>
            </thead>

            <tbody>
              {lowAttendance.map(item => (
                <tr key={item.student._id}>
                  <td>{item.student.studentId}</td>
                  <td>{item.student.fullName}</td>
                  <td>{item.student.department}</td>
                  <td>{item.present}</td>
                  <td>{item.total}</td>
                  <td className="low-percentage">
                    {item.percentage}%
                  </td>
                </tr>
              ))}

              {lowAttendance.length === 0 && (
                <tr>
                  <td colSpan="6">
                    No low attendance students found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

export default AdminAnalytics;