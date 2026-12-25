import React from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  QrCode,
  ClipboardCheck,
  LogOut
} from "lucide-react";

import CSTULogo from "./CSTULogo";

import "./StudentSidebar.css";

function StudentSidebar() {
  const navigate = useNavigate();

  // =====================================
  // LOGOUT
  // =====================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // =====================================
  // SIDEBAR MENU
  // =====================================

  const menuItems = [
    {
      name: "Dashboard",
      path: "/student",
      icon: <LayoutDashboard size={20} />
    },
    {
      name: "My Courses",
      path: "/student/courses",
      icon: <BookOpen size={20} />
    },
    {
      name: "QR Attendance",
      path: "/student/qr-scanner",
      icon: <QrCode size={20} />
    },
    {
      name: "Attendance Analytics",
      path: "/student/attendance-analytics",
      icon: <BarChart3 size={20} />
    },
    {
      name: "Attendance Correction",
      path: "/student/attendance-correction",
      icon: <ClipboardCheck size={20} />
    }
  ];

  // =====================================
  // COMPONENT UI
  // =====================================

  return (
    <aside className="student-sidebar">

      {/* OFFICIAL CSTU BRAND */}

      <div className="student-sidebar-brand">

        <CSTULogo className="student-sidebar-logo" />

        <div className="student-sidebar-brand-text">
          <h2>CSTU</h2>
          <p>SMART ATTENDANCE</p>
        </div>

      </div>

      {/* SIDEBAR NAVIGATION */}

      <nav className="student-sidebar-menu">

        {menuItems.map((item) => (

          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/student"}
            className={({ isActive }) =>
              isActive
                ? "student-menu-link active"
                : "student-menu-link"
            }
          >

            {item.icon}

            <span>{item.name}</span>

          </NavLink>

        ))}

      </nav>

      {/* LOGOUT BUTTON */}

      <button
        type="button"
        className="student-sidebar-logout"
        onClick={handleLogout}
      >

        <LogOut size={20} />

        <span>Logout</span>

      </button>

    </aside>
  );
}

export default StudentSidebar;