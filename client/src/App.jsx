import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

// ========================================
// AUTH
// ========================================

import RoleLogin from "./pages/RoleLogin";
import Registration from "./pages/Registration";
import ProtectedRoute from "./components/ProtectedRoute";

// ========================================
// COMMON PAGES
// ========================================

import NotFound from "./pages/NotFound";

// ========================================
// ADMIN PAGES
// ========================================

import AdminDashboard from "./pages/AdminDashboard";
import StudentManagement from "./pages/StudentManagement";
import TeacherManagement from "./pages/TeacherManagement";
import CourseManagement from "./pages/CourseManagement";
import EnrollmentManagement from "./pages/EnrollmentManagement";
import AdminAnalytics from "./pages/AdminAnalytics";
import DepartmentManagement from "./pages/DepartmentManagement";
import CurriculumManagement from "./pages/CurriculumManagement";
import AcademicBatchManagement from "./pages/AcademicBatchManagement";
import AttendanceReports from "./pages/AttendanceReports";
import RoutineManagement from "./pages/RoutineManagement";
import RegistrationApprovals from "./pages/RegistrationApprovals";
import AdminAttendanceCorrections from "./pages/AdminAttendanceCorrections";
import LowAttendanceStudents from "./pages/LowAttendanceStudents";
import AdminNotifications from "./pages/AdminNotifications";

// ========================================
// TEACHER PAGES
// ========================================

import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherQRAttendance from "./pages/TeacherQRAttendance";
import TeacherAttendanceReport from "./pages/TeacherAttendanceReport";

// ========================================
// STUDENT PAGES
// ========================================

import StudentDashboard from "./pages/StudentDashboard";
import MyCourses from "./pages/MyCourses";
import StudentQRAttendance from "./pages/StudentQRAttendance";
import StudentQRScanner from "./pages/StudentQRScanner";
import StudentAttendanceAnalytics from "./pages/StudentAttendanceAnalytics";
import StudentAttendanceCorrection from "./pages/StudentAttendanceCorrection";

// ========================================
// MAIN APP
// ========================================

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ========================================
            DEFAULT ROUTE
        ======================================== */}

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* ========================================
            AUTH ROUTES
        ======================================== */}

        <Route
          path="/login"
          element={<RoleLogin />}
        />

        <Route
          path="/register"
          element={<Registration />}
        />

        {/* ========================================
            ADMIN ROUTES
        ======================================== */}

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/notifications"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminNotifications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/approvals"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <RegistrationApprovals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/attendance-corrections"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminAttendanceCorrections />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/students"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <StudentManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/teachers"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <TeacherManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/courses"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <CourseManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/enrollments"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <EnrollmentManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminAnalytics />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <DepartmentManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/curricula"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <CurriculumManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/academic-batches"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AcademicBatchManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AttendanceReports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/routines"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <RoutineManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/low-attendance"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <LowAttendanceStudents />
            </ProtectedRoute>
          }
        />

        {/* ========================================
            TEACHER ROUTES
        ======================================== */}

        <Route
          path="/teacher"
          element={
            <ProtectedRoute allowedRoles={["teacher"]}>
              <TeacherDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/teacher/attendance"
          element={
            <ProtectedRoute allowedRoles={["teacher"]}>
              <TeacherQRAttendance />
            </ProtectedRoute>
          }
        />

        <Route
          path="/teacher/attendance-report"
          element={
            <ProtectedRoute allowedRoles={["teacher"]}>
              <TeacherAttendanceReport />
            </ProtectedRoute>
          }
        />

        {/* ========================================
            STUDENT ROUTES
        ======================================== */}

        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/courses"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <MyCourses />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/qr-attendance"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentQRAttendance />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/qr-scanner"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentQRScanner />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/attendance-analytics"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentAttendanceAnalytics />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/attendance-correction"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <StudentAttendanceCorrection />
            </ProtectedRoute>
          }
        />

        {/* ========================================
            404 NOT FOUND
        ======================================== */}

        <Route
          path="*"
          element={<NotFound />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;